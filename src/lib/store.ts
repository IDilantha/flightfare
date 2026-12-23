import type { Offer, Trip } from './engine.ts';
import { unpackOneWay, unpackReturns } from './pack.ts';

/**
 * Real fares that have been loaded so far. The engine reads from here first and
 * estimates only what is missing. In sample mode the store stays empty.
 */
export type Mode = 'sample' | 'live';
export type Way = 'ow' | 'rt';

interface Live {
  mode: Mode;
  version: number;
  /** When the price files were made, as an ISO time. */
  updated: string | null;
  oneWay: Map<string, Offer[]>;
  returns: Map<string, Trip[]>;
}
export const live: Live = { mode: 'sample', version: 0, updated: null, oneWay: new Map(), returns: new Map() };

export const routeKey = (from: string, to: string, month: string) => `${from}-${to}-${month}`;

const listeners = new Set<() => void>();
export const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
export const version = () => live.version;
export const changed = () => {
  live.version++;
  listeners.forEach((f) => f());
};

export function putOneWay(offers: Offer[]) {
  for (const o of offers) {
    const key = routeKey(o.from, o.to, o.date.slice(0, 7));
    const list = live.oneWay.get(key) ?? [];
    if (!list.some((x) => x.k === o.k && x.date === o.date && x.dep === o.dep && x.price === o.price)) list.push(o);
    live.oneWay.set(key, list);
  }
}
export function putReturns(trips: Trip[]) {
  for (const t of trips) {
    const a = t.legs[0], key = routeKey(a.from, a.to, a.date.slice(0, 7));
    const list = live.returns.get(key) ?? [];
    if (!list.some((x) => x.id === t.id)) list.push(t);
    live.returns.set(key, list);
  }
}
export function reset(mode: Mode) {
  live.mode = mode;
  live.oneWay.clear();
  live.returns.clear();
  changed();
}

/* ---------- price files, saved beside the site by the daily GitHub job ---------- */
export interface Need { from: string; to: string; month: string; way: Way }
export interface Index { updated: string; files: string[] }
/** One file holds every destination from one city for one month. */
export const fileName = (way: Way, from: string, month: string) => `${way}-${from}-${month}`;

let files = new Set<string>();
const asked = new Map<string, Promise<void>>();

async function read(name: string) {
  const r = await fetch(`data/${name}.json?v=${encodeURIComponent(live.updated ?? '')}`);
  if (!r.ok) throw new Error(String(r.status));
  const body = await r.json();
  if (name.startsWith('ow')) putOneWay(unpackOneWay(name, body));
  else putReturns(unpackReturns(name, body));
}

/** Loads the price files a page needs, each one once. Null when there is nothing to load. */
export function ensure(needs: Need[]): Promise<void> | null {
  if (live.mode !== 'live') return null;
  const names = [...new Set(needs.map((n) => fileName(n.way, n.from, n.month)))].filter((n) => files.has(n));
  const isNew = names.some((n) => !asked.has(n));
  for (const n of names) if (!asked.has(n)) asked.set(n, read(n).catch(() => void asked.delete(n)));
  return names.length ? Promise.all(names.map((n) => asked.get(n))).then(() => (isNew ? changed() : undefined)) : null;
}

export async function connect(): Promise<void> {
  if ('claude' in window) return;
  try {
    const r = await fetch('data/index.json', { cache: 'no-cache' });
    if (!r.ok) return;
    const index = (await r.json()) as Index;
    if (!Array.isArray(index.files) || !index.files.length) return;
    files = new Set(index.files);
    asked.clear();
    live.updated = index.updated;
    reset('live');
  } catch {
    /* no price files: the site stays on sample fares */
  }
}
