import { AIRPORTS, type Region } from './airports.ts';
import { add, daysIn, monthOf, nights } from './dates.ts';
import { median, trips, type Trip } from './engine.ts';
import { live, routeKey } from './store.ts';

export interface Deal { from: string; to: string; dep: string; ret: string | null; trip: Trip; usual: number; off: number }
export interface DealQuery {
  from: string;
  /** YYYY-MM, or 'soon' for the next 14 days. */
  when: string;
  stay: number;
  oneWay?: boolean;
  region?: Region | 'All';
  direct?: boolean;
  airline?: string;
  max?: number;
}

const usualOf = (t: Trip) => {
  const u = t.legs.reduce((s, l) => s + (l.usual ?? NaN), 0);
  return t.legs.length === 2 && !t.two ? u * 0.93 : u;
};

/** The biggest discount on each route and airline: this price against what the same airline usually charges there. */
export function findDeals(q: DealQuery, now: string): Deal[] {
  const days = (q.when === 'soon' ? Array.from({ length: 14 }, (_, i) => add(now, i + 1)) : daysIn(q.when)).filter((d) => d > now);
  const out: Deal[] = [];
  for (const { code: to, region } of AIRPORTS) {
    if (to === q.from || (q.region && q.region !== 'All' && region !== q.region)) continue;
    let list: Trip[];
    if (live.mode === 'live') {
      const months = [...new Set(days.map(monthOf))];
      list = q.oneWay
        ? months.flatMap((m) => live.oneWay.get(routeKey(q.from, to, m)) ?? []).flatMap((o) => trips(q.from, to, o.date, null).filter((t) => t.src === 'live'))
        : months.flatMap((m) => live.returns.get(routeKey(q.from, to, m)) ?? []);
      list = list.filter((t) => days.includes(t.legs[0].date));
    } else list = days.flatMap((d) => trips(q.from, to, d, q.oneWay ? null : add(d, q.stay)).filter((t) => !t.two));
    if (!list.length) continue;
    const mid = median(list.map((t) => t.price)), best = new Map<string, Deal>();
    for (const t of list) {
      const k = t.legs[0].k;
      if ((q.direct && t.stops) || (q.airline && k !== q.airline) || (q.max && t.price > q.max)) continue;
      const u = usualOf(t), usual = Math.round((Number.isFinite(u) ? u : mid) / 100) * 100, off = 1 - t.price / usual;
      const old = best.get(k);
      if (!old || off > old.off) best.set(k, { from: q.from, to, dep: t.legs[0].date, ret: t.legs[1]?.date ?? null, trip: t, usual, off });
    }
    out.push(...best.values());
  }
  return out.filter((d) => d.off >= 0.05).sort((a, b) => b.off - a.off);
}

/** Keeps the best deal for each value of a key, for example each airline. */
export function bestPer(deals: Deal[], key: (d: Deal) => string): Deal[] {
  const seen = new Set<string>();
  return deals.filter((d) => !seen.has(key(d)) && seen.add(key(d)));
}

/* ---------- your own card offers and promo codes ---------- */
export interface CardOffer {
  id: string;
  name: string;
  pct: number;
  /** Most it can take off, in LKR. 0 means no limit. */
  max: number;
  /** Smallest booking it works on, in LKR. */
  min: number;
  until: string;
  /** Airline code, or empty for any airline. */
  airline: string;
  code: string;
}
export const cardSaving = (o: CardOffer, total: number, airlines: string[], now: string) =>
  (o.until && o.until < now) || total < o.min || (o.airline && !airlines.every((a) => a === o.airline)) ? 0 : Math.round(Math.min((total * o.pct) / 100, o.max || Infinity));
export function bestCard(cards: CardOffer[], total: number, airlines: string[], now: string) {
  let best: { card: CardOffer; saves: number } | null = null;
  for (const card of cards) {
    const saves = cardSaving(card, total, airlines, now);
    if (saves > (best?.saves ?? 0)) best = { card, saves };
  }
  return best;
}

/* ---------- long weekends ---------- */
export interface Holiday { date: string; name: string }
/** Sri Lankan holidays on fixed dates. Poya and religious holidays move every year, so people add those from the official list. */
export const HOLIDAYS: Holiday[] = [
  { date: '2026-12-25', name: 'Christmas Day' },
  { date: '2027-01-15', name: 'Tamil Thai Pongal Day' },
  { date: '2027-02-04', name: 'Independence Day' },
  { date: '2027-04-13', name: 'Sinhala and Tamil New Year' },
  { date: '2027-04-14', name: 'Sinhala and Tamil New Year' },
  { date: '2027-05-01', name: 'May Day' },
  { date: '2027-12-25', name: 'Christmas Day' },
];
export interface LongWeekend { from: string; to: string; days: number; leave: string[]; names: string[] }

/** Breaks of three days or more around a holiday that need at most one day of leave. */
export function longWeekends(list: Holiday[], now: string): LongWeekend[] {
  const hol = new Map(list.map((h) => [h.date, h.name])), out = new Map<string, LongWeekend>();
  const weekend = (d: string) => [0, 6].includes(new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8)).getDay());
  const free = (d: string) => weekend(d) || hol.has(d);
  for (const h of list) {
    let best: LongWeekend | null = null;
    for (const skip of [null, -4, -3, -2, -1, 1, 2, 3, 4]) {
      const leave = skip === null ? null : add(h.date, skip);
      if (leave && free(leave)) continue;
      const ok = (d: string) => free(d) || d === leave;
      let a = h.date, b = h.date;
      while (ok(add(a, -1))) a = add(a, -1);
      while (ok(add(b, 1))) b = add(b, 1);
      const used = leave !== null && leave >= a && leave <= b, days = nights(a, b) + 1;
      if (leave && !used) continue;
      const names = [...new Set([...hol].filter(([d]) => d >= a && d <= b).map(([, n]) => n))];
      const w = { from: a, to: b, days, leave: leave ? [leave] : [], names };
      if (days >= 3 && (!best || days - w.leave.length * 1.5 > best.days - best.leave.length * 1.5)) best = w;
    }
    if (best && best.from > now) out.set(best.from + best.to, best);
  }
  return [...out.values()].sort((x, y) => x.from.localeCompare(y.from));
}
