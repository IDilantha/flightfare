import { add, nights } from './dates.ts';
import { offers, scoreOf, troubles, type Offer } from './engine.ts';
import type { Cabin } from './airlines.ts';

/** A city to visit, either for a number of nights or on fixed dates. */
export interface Stop { c: string; mode: 'nights' | 'dates'; n: number; a: string; b: string }
export interface Plan {
  start: string;
  /** 'start' flies back, 'last' stops in the last city, anything else is an airport code. */
  end: string;
  dep: string;
  /** The first flight may move by this many days either way. */
  flex: number;
  /** Be back by this date, or empty. */
  by: string;
  stops: Stop[];
}
export const MAX_STOPS = 6;
export const BAG = 6500;

export interface Visit { c: string; arrive: string; leave: string; nights: number; extra: number }
export interface Leg { from: string; to: string; date: string; offer: Offer }
export interface Route {
  id: string;
  visits: Visit[];
  legs: Leg[];
  price: number;
  /** Price plus about Rs 6,500 a flight where no checked bag is included. */
  withBag: number;
  dur: number;
  stops: number;
  troubles: number;
  score: number;
  /** Nights added so that fixed dates fit. */
  extra: number;
  /** Days the trip starts later than asked, to meet a fixed date. */
  late: number;
  estimated: number;
}
export type Goal = 'best' | 'low' | 'bag' | 'quick' | 'stops' | 'comfort' | 'mine';
export const GOALS: Record<Goal, [name: string, note: string]> = {
  best: ['Best route', 'The best balance of price, time and changes'],
  low: ['Lowest price', 'The cheapest total, whatever the times'],
  bag: ['Best price with a bag', 'Cheapest once a checked bag is counted on every flight'],
  quick: ['Quickest', 'The least time in the air and in airports'],
  stops: ['Fewest changes', 'As many nonstop flights as possible'],
  comfort: ['Easy times', 'Avoids night departures, late arrivals and tight changes'],
  mine: ['My order', 'Your cities in the order you typed them, lowest price'],
};

interface Skeleton { visits: Visit[]; legs: { from: string; to: string; date: string }[]; extra: number; late: number }

/** Lays an order of cities on the calendar. Null when fixed dates or the return date cannot be met. */
export function schedule(plan: Plan, order: Stop[], dep: string): Skeleton | null {
  const visits: Visit[] = [], legs: Skeleton['legs'] = [];
  let at = plan.start, day = dep, extra = 0, late = 0;
  for (const s of order) {
    if (s.mode === 'dates') {
      if (day > s.a) return null;
      if (day < s.a) {
        const last = visits.at(-1);
        if (last) {
          const gap = nights(day, s.a);
          last.leave = s.a;
          last.nights += gap;
          last.extra += gap;
          extra += gap;
        } else late = nights(day, s.a);
        day = s.a;
      }
    }
    const leave = s.mode === 'dates' ? s.b : add(day, s.n);
    legs.push({ from: at, to: s.c, date: day });
    visits.push({ c: s.c, arrive: day, leave, nights: nights(day, leave), extra: 0 });
    at = s.c;
    day = leave;
  }
  const end = plan.end === 'start' ? plan.start : plan.end === 'last' ? at : plan.end;
  if (end !== at) legs.push({ from: at, to: end, date: day });
  return plan.by && day > plan.by ? null : { visits, legs, extra, late };
}

const permutations = <T,>(a: T[]): T[][] => (a.length < 2 ? [a] : a.flatMap((x, i) => permutations([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));

export const bagFee = (o: Offer) => (o.bag ? 0 : BAG);
const offerScore = (o: Offer) => scoreOf(o.price, o.dur, o.stops);
/** Lower is better. The price breaks ties. */
const legValue: Record<Goal, (o: Offer) => number> = {
  best: offerScore,
  low: (o) => o.price,
  mine: (o) => o.price,
  bag: (o) => o.price + bagFee(o),
  quick: (o) => o.dur * 1e7 + o.price,
  stops: (o) => o.stops * 1e9 + o.price,
  comfort: (o) => troubles(o).length * 1e9 + offerScore(o),
};
export const routeValue: Record<Goal, (r: Route) => number> = {
  best: (r) => r.score,
  low: (r) => r.price,
  mine: (r) => r.price,
  bag: (r) => r.withBag,
  quick: (r) => r.dur * 1e7 + r.price,
  stops: (r) => r.stops * 1e9 + r.price,
  comfort: (r) => r.troubles * 1e9 + r.score,
};

export function build(s: Skeleton, choose: (from: string, to: string, date: string) => Offer | undefined): Route | null {
  const legs: Leg[] = [];
  for (const l of s.legs) {
    const offer = choose(l.from, l.to, l.date);
    if (!offer) return null;
    legs.push({ ...l, offer });
  }
  const sum = (f: (o: Offer) => number) => legs.reduce((t, l) => t + f(l.offer), 0);
  const price = sum((o) => o.price), dur = sum((o) => o.dur), stops = sum((o) => o.stops);
  return {
    id: s.legs.map((l) => l.to).join('-') + '@' + s.legs[0]?.date,
    visits: s.visits, legs, price, dur, stops, extra: s.extra, late: s.late,
    withBag: price + sum(bagFee), troubles: sum((o) => troubles(o).length), score: scoreOf(price, dur, stops),
    estimated: legs.filter((l) => l.offer.src === 'estimate').length,
  };
}

export interface Answer {
  options: { goal: Goal; route: Route }[];
  /** Best route of each order of cities, cheapest first. */
  orders: Route[];
  compared: number;
  problem: string | null;
}

export function solve(plan: Plan, cabin: Cabin, now: string): Answer {
  const none = (problem: string): Answer => ({ options: [], orders: [], compared: 0, problem });
  if (!plan.stops.length) return none('Add at least one city to visit.');
  const wrong = plan.stops.find((s) => s.mode === 'dates' && s.b <= s.a);
  if (wrong) return none('A city has a leaving date that is not after its arrival date.');

  const memo = new Map<string, Offer | undefined>();
  const pick = (goal: Goal) => (from: string, to: string, date: string) => {
    const key = goal + from + to + date;
    if (!memo.has(key)) {
      const f = legValue[goal];
      let best: Offer | undefined, v = Infinity;
      for (const o of offers(from, to, date, cabin)) if (f(o) < v) [best, v] = [o, f(o)];
      memo.set(key, best);
    }
    return memo.get(key);
  };

  const starts = Array.from({ length: plan.flex * 2 + 1 }, (_, i) => add(plan.dep, i - plan.flex)).filter((d) => d >= now);
  const all: { order: string; s: Skeleton }[] = [], seen = new Set<string>();
  const orders = permutations(plan.stops);
  for (const o of orders)
    for (const d of starts) {
      const s = schedule(plan, o, d);
      const id = s && s.legs.map((l) => l.to + l.date).join();
      if (s && !seen.has(id!)) {
        seen.add(id!);
        all.push({ order: o.map((x) => x.c).join('-'), s });
      }
    }
  if (!all.length) return none(plan.by ? 'No order of these cities fits your fixed dates and your return date. Move a date or remove a city.' : 'No order of these cities fits your fixed dates. Move a date or switch a city to nights.');
  const least = Math.min(...all.map((x) => x.s.extra + x.s.late));
  const fit = all.filter((x) => x.s.extra + x.s.late === least);

  const options: Answer['options'] = [];
  for (const goal of ['best', 'low', 'bag', 'quick', 'stops', 'comfort'] as Goal[]) {
    let best: Route | null = null;
    for (const x of fit) {
      const r = build(x.s, pick(goal));
      if (r && (!best || routeValue[goal](r) < routeValue[goal](best))) best = r;
    }
    if (best) options.push({ goal, route: best });
  }
  let mine: Route | null = null;
  for (const d of starts) {
    const s = schedule(plan, plan.stops, d), r = s && build(s, pick('low'));
    if (r && (!mine || r.price < mine.price)) mine = r;
  }
  if (mine) options.push({ goal: 'mine', route: mine });

  const byOrder = new Map<string, Route>();
  for (const x of fit) {
    const r = build(x.s, pick('low'));
    if (r && r.price < (byOrder.get(x.order)?.price ?? Infinity)) byOrder.set(x.order, r);
  }
  return {
    options, orders: [...byOrder.values()].sort((a, b) => a.price - b.price), compared: fit.length,
    problem: options.length ? null : 'No flights were found between some of these cities. Try another city nearby.',
  };
}

/** Every route and month the optimiser may look at, so live fares can be fetched first. */
export function monthsNeeded(plan: Plan): { from: string; to: string; month: string }[] {
  if (!plan.stops.length) return [];
  const cs = plan.stops.map((s) => s.c), end = plan.end === 'start' ? plan.start : plan.end === 'last' ? null : plan.end;
  const total = plan.stops.reduce((t, s) => t + (s.mode === 'dates' ? nights(s.a, s.b) : s.n), 0);
  const first = add(plan.dep, -plan.flex), last = [add(plan.dep, plan.flex + total), ...plan.stops.filter((s) => s.mode === 'dates').map((s) => s.b)].sort().at(-1)!;
  const months: string[] = [];
  for (let m = first.slice(0, 7); m <= last.slice(0, 7) && months.length < 4; m = add(m + '-28', 5).slice(0, 7)) months.push(m);
  const pairs = [...cs.map((c) => [plan.start, c]), ...cs.flatMap((a) => cs.filter((b) => b !== a).map((b) => [a, b])), ...(end ? cs.map((c) => [c, end]) : [])].filter(([a, b]) => a !== b);
  return pairs.flatMap(([from, to]) => months.map((month) => ({ from, to, month })));
}
