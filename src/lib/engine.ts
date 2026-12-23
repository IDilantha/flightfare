import { airport, AIRPORTS, isAirport, km } from './airports.ts';
import { AIRLINES, airline, CABINS, type Airline, type Cabin } from './airlines.ts';
import { add, daysIn, monthOf, nights, offset, toDate } from './dates.ts';
import { live, routeKey } from './store.ts';

export interface Segment { from: string; to: string; dep: number; dur: number }

/** One flight, direct or with a change, in one direction. Prices are LKR for one adult. */
export interface Offer {
  k: string;
  from: string;
  to: string;
  date: string;
  /** Local departure, minutes after midnight. */
  dep: number;
  dur: number;
  stops: number;
  via?: string;
  /** Minutes on the ground at the change. */
  wait?: number;
  segs?: Segment[];
  price: number;
  /** Checked bag in kg, or null when the feed does not say. */
  bag: number | null;
  /** What this airline usually charges here, used for discounts. */
  usual?: number;
  src: 'live' | 'estimate';
  link?: string;
}
export interface Trip {
  id: string;
  legs: Offer[];
  price: number;
  dur: number;
  stops: number;
  score: number;
  /** Two one-way tickets from different airlines. */
  two?: boolean;
  src: Offer['src'];
  link?: string;
}

/* ---------- small helpers ---------- */
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 13), 1540483477);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
const five = (n: number) => Math.round(n / 5) * 5;
const hundred = (n: number) => Math.round(n / 100) * 100;
export const median = (a: number[]) => {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Local arrival, in minutes after midnight on the departure date. */
export const arrival = (o: Offer) => o.dep + o.dur + offset(airport(o.to).tz, o.date) - offset(airport(o.from).tz, o.date);

/** Balances money against time: an hour is worth about Rs 3,300, a change about Rs 4,000. */
export const scoreOf = (price: number, dur: number, stops: number) => price + dur * 55 + stops * 4000;

/* ---------- estimated fares ---------- */
const WEEKDAY = [1.07, 0.96, 0.9, 0.92, 0.99, 1.11, 1.05];
const season = (date: string) => {
  const d = toDate(date), m = d.getMonth(), n = d.getDate();
  if ((m === 11 && n > 14) || (m === 0 && n < 6)) return 1.32;
  if (m === 3 && n > 7 && n < 19) return 1.2;
  return m === 6 || m === 7 ? 1.1 : 1;
};
const dayFactor = (a: string, b: string, date: string) => WEEKDAY[toDate(date).getDay()] * season(date) * (0.88 + 0.26 * hash(a + b + date));
const flightTime = (a: string, b: string) => five(35 + km(a, b) / 13.4);
const flies = (A: Airline, hub: string, x: string) => A.serves.has(x) && (x !== 'JAF' || hub === 'MAA');
const nonstop = (A: Airline, a: string, b: string) => A.hubs.some((h) => (h === a && flies(A, h, b)) || (h === b && flies(A, h, a)));
/** Some airline, route and week combinations go on sale. Sample data only. */
const sale = (k: string, a: string, b: string, date: string) => {
  const week = Math.floor(toDate(date).getTime() / 6048e5), h = hash(k + a + b + week + 'sale');
  return h > 0.93 ? 0.68 + (h - 0.93) * 2 : 1;
};

let memoVersion = -1;
let offerMemo = new Map<string, Offer[]>();
let tripMemo = new Map<string, Trip[]>();
const fresh = () => {
  if (memoVersion !== live.version || offerMemo.size > 60000) {
    offerMemo = new Map();
    tripMemo = new Map();
    memoVersion = live.version;
  }
};

function estimate(a: string, b: string, date: string, cabin: Cabin, detour = 1500): Offer[] {
  const out: Offer[] = [];
  const direct = km(a, b), route = 0.88 + 0.28 * hash(a + '>' + b), day = dayFactor(a, b, date);
  const base = (9000 + 15 * direct) * route;
  const usualBase = base * season(date);
  for (const A of AIRLINES) {
    if (!A.cabins.includes(cabin)) continue;
    const level = A.level * CABINS[cabin].factor, off = live.mode === 'live' ? 1 : sale(A.code, a, b, date);
    const common = { k: A.code, from: a, to: b, date, bag: cabin === 'E' ? A.bag : Math.max(A.bag, 30), src: 'estimate' as const };
    if (nonstop(A, a, b)) {
      const n = hash(A.code + a + b) > 0.55 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const dep = five(90 + hash(A.code + a + b + i) * 1260), dur = flightTime(a, b);
        out.push({ ...common, dep, dur, stops: 0, segs: [{ from: a, to: b, dep, dur }], price: hundred(base * day * level * off * (0.97 + 0.12 * hash(i + A.code + date + a))), usual: hundred(usualBase * level * 1.03) });
      }
      continue;
    }
    for (const h of A.hubs) {
      if (h === a || h === b || !flies(A, h, a) || !flies(A, h, b)) continue;
      const total = km(a, h) + km(h, b);
      if (total > Math.max(direct * 1.75, direct + detour)) continue;
      const dep = five(60 + hash(A.code + h + a + b) * 1290), d1 = flightTime(a, h), d2 = flightTime(h, b), wait = five(60 + hash(A.code + h + b + a) * 330);
      const shift = offset(airport(h).tz, date) - offset(airport(a).tz, date);
      const price = (d: number) => (base * 0.45 + (9000 + 15 * total) * 0.38) * d * level * 0.97;
      out.push({
        ...common, dep, dur: d1 + wait + d2, stops: 1, via: h, wait,
        segs: [{ from: a, to: h, dep, dur: d1 }, { from: h, to: b, dep: dep + d1 + shift + wait, dur: d2 }],
        price: hundred(price(day) * off), usual: hundred(price(season(date))),
      });
    }
  }
  return out.length || detour > 1500 ? out : estimate(a, b, date, cabin, 7000);
}

/** Brings estimates to the level of the live fares seen on the same route. */
function calibration(a: string, b: string, month: string): number {
  const seen = live.oneWay.get(routeKey(a, b, month));
  if (!seen?.length) return 1;
  const est = median(seen.map((o) => estimate(a, b, o.date, 'E').reduce((m, x) => Math.min(m, x.price), Infinity)).filter(Number.isFinite));
  const real = median(seen.map((o) => o.price));
  return est ? Math.min(3, Math.max(0.33, real / est)) : 1;
}

/** Every known way to fly one direction on one day, cheapest first. */
export function offers(a: string, b: string, date: string, cabin: Cabin = 'E'): Offer[] {
  fresh();
  const key = a + b + date + cabin;
  let list = offerMemo.get(key);
  if (!list) {
    const real = cabin === 'E' ? (live.oneWay.get(routeKey(a, b, monthOf(date))) ?? []).filter((o) => o.date === date) : [];
    if (real.length) list = [...real];
    else {
      const c = live.mode === 'live' ? calibration(a, b, monthOf(date)) : 1;
      list = estimate(a, b, date, cabin).map((o) => (c === 1 ? o : { ...o, price: hundred(o.price * c), usual: undefined }));
    }
    offerMemo.set(key, list.sort((x, y) => x.price - y.price));
  }
  return list;
}

export const makeTrip = (id: string, legs: Offer[], price: number, extra: Partial<Trip> = {}): Trip => {
  const dur = legs.reduce((s, l) => s + l.dur, 0), stops = legs.reduce((s, l) => s + l.stops, 0);
  return { id, legs, price, dur, stops, score: scoreOf(price, dur, stops), src: legs.some((l) => l.src === 'estimate') ? 'estimate' : 'live', ...extra };
};

/** One-way or return trips, cheapest first. */
export function trips(a: string, b: string, dep: string, ret: string | null, cabin: Cabin = 'E'): Trip[] {
  fresh();
  const key = a + b + dep + (ret ?? '') + cabin;
  let list = tripMemo.get(key);
  if (!list) {
    const out = offers(a, b, dep, cabin);
    if (!ret) list = out.map((o, i) => makeTrip(key + i, [o], o.price, { link: o.link }));
    else {
      const back = offers(b, a, ret, cabin);
      list = cabin === 'E' ? (live.returns.get(routeKey(a, b, monthOf(dep))) ?? []).filter((t) => t.legs[0].date === dep && t.legs[1].date === ret) : [];
      list = [...list];
      const haveLive = list.length > 0;
      if (!haveLive) out.forEach((o, i) => {
        const y = back.find((z) => z.k === o.k && z.src === o.src);
        if (y) list!.push(makeTrip(key + i, [o, y], o.src === 'live' ? o.price + y.price : hundred((o.price + y.price) * 0.93), o.src === 'live' ? { two: true } : {}));
      });
      const x = out[0], y = back[0];
      if (x && y && x.k !== y.k && (!haveLive || (x.src === 'live' && y.src === 'live'))) list.push(makeTrip(key + 'x', [x, y], x.price + y.price, { two: true }));
    }
    tripMemo.set(key, list.sort((p, q) => p.price - q.price));
  }
  return list;
}

export const lowest = (a: string, b: string, dep: string, ret: string | null, cabin: Cabin = 'E') => trips(a, b, dep, ret, cabin)[0]?.price ?? Infinity;

/** The cheapest trip that leaves in a month and stays a number of nights. */
export function cheapestInMonth(a: string, b: string, month: string, min: number, max: number, from: string, cabin: Cabin = 'E', ok: (t: Trip) => boolean = () => true): Trip | null {
  let best: Trip | null = null;
  if (live.mode === 'live' && cabin === 'E') {
    for (const t of live.returns.get(routeKey(a, b, month)) ?? []) {
      const n = nights(t.legs[0].date, t.legs[1].date);
      if (n >= min && n <= max && t.legs[0].date >= from && ok(t) && (!best || t.price < best.price)) best = t;
    }
    if (best) return best;
  }
  for (const d of daysIn(month)) {
    if (d < from) continue;
    for (let n = min; n <= max; n++) {
      const t = trips(a, b, d, add(d, n), cabin).find(ok);
      if (t && (!best || t.price < best.price)) best = t;
    }
  }
  return best;
}

/** What makes a flight uncomfortable, in words. */
export function troubles(o: Offer): string[] {
  const out: string[] = [], arr = ((arrival(o) % 1440) + 1440) % 1440;
  if (o.dep < 300) out.push('Leaves in the middle of the night');
  if (arr >= 1410 || arr < 270) out.push('Arrives after midnight');
  if (o.stops > 0 && o.wait !== undefined) {
    if (o.wait < 70) out.push(`Only ${o.wait} minutes to change planes`);
    if (o.wait > 300) out.push('Long wait between flights');
  }
  return out;
}

export const bagIncluded = (t: Trip) => t.legs.every((l) => (l.bag ?? airline(l.k).bag ?? 0) > 0);
export const destinations = (from: string) => AIRPORTS.map((a) => a.code).filter((c) => c !== from && isAirport(c));
