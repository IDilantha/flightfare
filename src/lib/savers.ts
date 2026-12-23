import { add, nights, offset } from './dates.ts';
import { airport, GROUND, km } from './airports.ts';
import type { Cabin } from './airlines.ts';
import { arrival, lowest, offers, trips, type Offer } from './engine.ts';

export interface Split { hub: string; first: Offer; second: Offer; price: number; saves: number; wait: number }

const HUBS = ['MAA', 'BLR', 'BOM', 'DEL', 'MLE', 'SIN', 'KUL', 'BKK', 'HKG', 'DXB', 'AUH', 'DOH', 'MCT', 'IST'];

/** Two separate one-way tickets through a hub, with at least four hours to collect bags and check in again. */
export function splitTickets(a: string, b: string, date: string, cabin: Cabin): Split[] {
  const whole = offers(a, b, date, cabin)[0]?.price ?? Infinity;
  const out: Split[] = [];
  for (const hub of HUBS) {
    if (hub === a || hub === b || km(a, hub) + km(hub, b) > Math.max(km(a, b) * 1.6, km(a, b) + 1200)) continue;
    let best: Split | null = null;
    for (const first of offers(a, hub, date, cabin).filter((o) => !o.stops).slice(0, 4)) {
      const land = arrival(first);
      for (const shift of [0, 1])
        for (const second of offers(hub, b, add(date, shift), cabin).filter((o) => !o.stops && o.k !== first.k).slice(0, 4)) {
          const wait = second.dep + shift * 1440 - land, price = first.price + second.price;
          if (wait >= 240 && wait <= 960 && (!best || price < best.price)) best = { hub, first, second, price, saves: whole - price, wait };
        }
    }
    if (best && best.saves > 1000) out.push(best);
  }
  return out.sort((x, y) => x.price - y.price);
}

export interface Nearby { from: string; to: string; price: number; ground: number; hours: number; by: string; saves: number; where: string }

/** Cheaper trips from or to a neighbouring airport, with the ground journey counted. */
export function nearby(a: string, b: string, dep: string, ret: string | null, cabin: Cabin): Nearby[] {
  const usual = lowest(a, b, dep, ret, cabin), ways = ret ? 2 : 1;
  const near = (c: string) => GROUND.filter((g) => g.a === c || g.b === c).map((g) => ({ ...g, other: g.a === c ? g.b : g.a }));
  return [
    ...near(a).map((g) => ({ g, from: g.other, to: b, where: a })),
    ...near(b).map((g) => ({ g, from: a, to: g.other, where: b })),
  ]
    .filter((x) => x.from !== x.to)
    .map(({ g, from, to, where }) => {
      const price = lowest(from, to, dep, ret, cabin), ground = g.cost * ways;
      return { from, to, where, price, ground, hours: g.hours * ways, by: g.by, saves: usual - price - ground };
    })
    .filter((x) => Number.isFinite(x.price))
    .sort((x, y) => y.saves - x.saves);
}

export interface Stopover { hub: string; price: number; extra: number }

/** Breaks a one-way trip for some nights in a city where planes change. */
export function stopovers(a: string, b: string, date: string, stay: number, cabin: Cabin): Stopover[] {
  const base = offers(a, b, date, cabin)[0]?.price ?? Infinity;
  return HUBS.filter((h) => h !== a && h !== b && km(a, h) > 600 && km(a, h) + km(h, b) <= Math.max(km(a, b) * 1.45, km(a, b) + 900))
    .map((hub) => {
      const price = (offers(a, hub, date, cabin)[0]?.price ?? Infinity) + (offers(hub, b, add(date, stay), cabin)[0]?.price ?? Infinity);
      return { hub, price, extra: price - base };
    })
    .filter((x) => Number.isFinite(x.price))
    .sort((x, y) => x.price - y.price);
}

/** Cheaper dates close to the ones chosen, with the same length of stay. */
export function shiftDates(a: string, b: string, dep: string, ret: string | null, cabin: Cabin, now: string, span = 4) {
  const base = lowest(a, b, dep, ret, cabin), n = ret ? nights(dep, ret) : 0;
  return Array.from({ length: span * 2 + 1 }, (_, i) => add(dep, i - span))
    .filter((d) => d !== dep && d >= now)
    .map((d) => {
      const back = ret && add(d, n), price = lowest(a, b, d, back, cabin);
      return { dep: d, ret: back, price, saves: base - price };
    })
    .sort((x, y) => x.price - y.price);
}

export const localOffset = (code: string, date: string) => offset(airport(code).tz, date);
export { trips };
