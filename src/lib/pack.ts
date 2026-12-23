import { add, nights } from './dates.ts';
import { scoreOf, type Offer, type Trip } from './engine.ts';

/**
 * Compact price files. A file such as ow-CMB-2027-02 maps each destination to rows of plain
 * values, so a month of fares from one city stays small enough for a phone.
 */
export type OneWayRow = [airline: string, day: number, dep: number, dur: number, stops: number, price: number, link: string];
export type ReturnRow = [airline: string, day: number, dep: number, dur: number, stops: number, stay: number, dep2: number, dur2: number, stops2: number, price: number, link: string];

const HOST = 'https://www.aviasales.com';
const shortLink = (l?: string) => (l?.startsWith(HOST + '/') ? l.slice(HOST.length) : '');
const fullLink = (l: unknown) => (typeof l === 'string' && /^\/(?!\/)/.test(l) ? HOST + l : undefined);
const parts = (name: string) => ({ from: name.slice(3, 6), month: name.slice(7) });
const date = (month: string, day: number) => `${month}-${String(day).padStart(2, '0')}`;

/** Keeps the cheapest fares: up to `each` for every day. */
export function packOneWay(offers: Offer[], each = 3): Record<string, OneWayRow[]> {
  const out: Record<string, OneWayRow[]> = {}, count = new Map<string, number>();
  for (const o of [...offers].sort((a, b) => a.price - b.price)) {
    const key = o.to + o.date, n = count.get(key) ?? 0;
    if (n >= each) continue;
    count.set(key, n + 1);
    (out[o.to] ??= []).push([o.k, +o.date.slice(8), o.dep, o.dur, o.stops, o.price, shortLink(o.link)]);
  }
  return out;
}
/** Keeps the cheapest return for every leaving day, then the next cheapest up to `max` for each city. */
export function packReturns(trips: Trip[], max = 50): Record<string, ReturnRow[]> {
  const out: Record<string, ReturnRow[]> = {}, sorted = [...trips].sort((a, b) => a.price - b.price), days = new Set<string>(), used = new Set<string>();
  const row = (t: Trip): ReturnRow => {
    const [a, b] = t.legs;
    return [a.k, +a.date.slice(8), a.dep, a.dur, a.stops, nights(a.date, b.date), b.dep, b.dur, b.stops, t.price, shortLink(t.link)];
  };
  for (const first of [true, false])
    for (const t of sorted) {
      const { to, date: d } = t.legs[0], day = to + d;
      if (used.has(t.id) || (first ? days.has(day) : (out[to]?.length ?? 0) >= max)) continue;
      used.add(t.id);
      days.add(day);
      (out[to] ??= []).push(row(t));
    }
  return out;
}

export function unpackOneWay(name: string, data: Record<string, OneWayRow[]>): Offer[] {
  const { from, month } = parts(name);
  return Object.entries(data).flatMap(([to, rows]) =>
    rows.map(([k, day, dep, dur, stops, price, link]): Offer => ({ k, from, to, date: date(month, day), dep, dur, stops, price, bag: null, src: 'live', link: fullLink(link) })),
  );
}
export function unpackReturns(name: string, data: Record<string, ReturnRow[]>): Trip[] {
  const { from, month } = parts(name);
  return Object.entries(data).flatMap(([to, rows]) =>
    rows.map(([k, day, dep, dur, stops, stay, dep2, dur2, stops2, price, link]): Trip => {
      const d = date(month, day), common = { k, bag: null, src: 'live' as const }, url = fullLink(link);
      const legs: Offer[] = [{ ...common, from, to, date: d, dep, dur, stops, price, link: url }, { ...common, from: to, to: from, date: add(d, stay), dep: dep2, dur: dur2, stops: stops2, price: 0 }];
      return { id: [k, from, to, d, dep, legs[1].date, dep2, price].join('-'), legs, price, dur: dur + dur2, stops: stops + stops2, score: scoreOf(price, dur + dur2, stops + stops2), src: 'live', link: url };
    }),
  );
}
