import { useSyncExternalStore } from 'react';
import type { Cabin } from '../lib/airlines.ts';
import { isAirport } from '../lib/airports.ts';
import { add, addMonth, isDate, monthOf, today } from '../lib/dates.ts';
import type { CardOffer, Holiday } from '../lib/deals.ts';
import type { Trip } from '../lib/engine.ts';
import type { Goal, Plan } from '../lib/multi.ts';
import { subscribe as onFares, version } from '../lib/store.ts';

export const SCREENS = ['search', 'results', 'flight', 'multi', 'dates', 'explore', 'discounts', 'saved', 'options'] as const;
export type Screen = (typeof SCREENS)[number];
export const THEMES = [['sky', 'Sky'], ['ocean', 'Ocean'], ['leaf', 'Leaf'], ['sunset', 'Sunset'], ['berry', 'Berry'], ['grape', 'Grape'], ['lemon', 'Lemon'], ['slate', 'Slate']] as const;
/** Rupees for one unit. Approximate starting values that people can change. */
export const RATES: Record<string, [symbol: string, rate: number]> = { LKR: ['Rs ', 1], USD: ['$', 300], EUR: ['€', 350], GBP: ['£', 400], INR: ['₹', 3.5], AED: ['AED ', 82], SGD: ['S$', 235], MYR: ['RM ', 72], THB: ['฿', 9.3], AUD: ['A$', 200] };

export interface Query { trip: 'one' | 'ret'; from: string; to: string; dep: string; ret: string; pax: number; cabin: Cabin }
export interface Watch { id: string; from: string; to: string; dep: string; ret: string | null; pax: number; cabin: Cabin; price: number; on: string }
export interface Filters { nonstop: boolean; oneStop: boolean; bag: boolean; calm: boolean; hide: string[]; after: number; before: number }
export type Sort = 'best' | 'low' | 'quick' | 'early';

export interface State {
  home: string; cur: string; rate: Record<string, number>; theme: string; mode: 'auto' | 'light' | 'dark'; passport: 'LK' | 'other'; bagFee: boolean; seatFee: boolean;
  q: Query; f: Filters; sort: Sort; sel: Trip | null; plan: Plan; goal: Goal;
  cal: { month: string; a: string; b: string; min: number; max: number; next: boolean };
  ex: { month: string; stay: number; budget: number; view: string; direct: boolean };
  dis: { tab: string; when: string; stay: number; region: string; direct: boolean; airline: string; oneWay: boolean };
  cards: CardOffer[]; saved: Watch[]; recent: Query[]; holidays: Holiday[]; asked: string;
}
export const NO_FILTERS: Filters = { nonstop: true, oneStop: true, bag: false, calm: false, hide: [], after: 0, before: 24 };

export function initial(): State {
  const now = today(), dep = add(now, 45), next = addMonth(monthOf(now), 1);
  return {
    home: 'CMB', cur: 'LKR', rate: {}, theme: 'sky', mode: 'auto', passport: 'LK', bagFee: false, seatFee: false,
    q: { trip: 'ret', from: 'CMB', to: 'BKK', dep, ret: add(dep, 7), pax: 1, cabin: 'E' }, f: NO_FILTERS, sort: 'best', sel: null,
    plan: { start: 'CMB', end: 'start', dep, flex: 0, by: '', stops: [{ c: 'SIN', mode: 'nights', n: 3, a: '', b: '' }, { c: 'BKK', mode: 'nights', n: 4, a: '', b: '' }, { c: 'KUL', mode: 'nights', n: 2, a: '', b: '' }] }, goal: 'best',
    cal: { month: monthOf(dep), a: add(dep, -7), b: add(dep, 20), min: 5, max: 7, next: false },
    ex: { month: next, stay: 5, budget: 120000, view: 'Asia', direct: false },
    dis: { tab: 'top', when: next, stay: 5, region: 'All', direct: false, airline: '', oneWay: false },
    cards: [], saved: [], recent: [], holidays: [], asked: '',
  };
}

const KEY = 'flightfare.v1';
let state: State = initial();
const subs = new Set<() => void>();
const say = () => subs.forEach((f) => f());

/** Fills gaps from the defaults and moves past dates forward, so an old saved state still opens. */
export function repair(x: Partial<State>): State {
  const d = initial(), now = today(), s = { ...d, ...x } as State;
  for (const k of ['q', 'f', 'plan', 'cal', 'ex', 'dis'] as const) (s as unknown as Record<string, unknown>)[k] = { ...d[k], ...(x[k] as object) };
  if (!isAirport(s.home)) s.home = d.home;
  if (!isAirport(s.q.from) || !isAirport(s.q.to) || !isDate(s.q.dep) || !isDate(s.q.ret) || s.q.dep < now) s.q = { ...s.q, ...(isAirport(s.q.from) && isAirport(s.q.to) ? {} : { from: d.q.from, to: d.q.to }), dep: d.q.dep, ret: d.q.ret };
  if (!isDate(s.plan.dep) || s.plan.dep < now || !s.plan.stops.every((p) => isAirport(p.c))) s.plan = d.plan;
  if (s.cal.a < now) s.cal = d.cal;
  if (s.ex.month < monthOf(now)) s.ex.month = d.ex.month;
  if (s.dis.when !== 'soon' && s.dis.when < monthOf(now)) s.dis.when = d.dis.when;
  if (!THEMES.some((t) => t[0] === s.theme)) s.theme = d.theme;
  if (!RATES[s.cur]) s.cur = d.cur;
  s.saved = (Array.isArray(s.saved) ? s.saved : []).filter((w) => isAirport(w.from) && isAirport(w.to));
  s.recent = (Array.isArray(s.recent) ? s.recent : []).filter((w) => isAirport(w.from) && isAirport(w.to) && w.dep >= now);
  s.cards = Array.isArray(s.cards) ? s.cards : [];
  s.holidays = (Array.isArray(s.holidays) ? s.holidays : []).filter((h) => isDate(h.date));
  if (s.sel && s.sel.legs[0].date < now) s.sel = null;
  return s;
}
export const get = () => state;
export function set(patch: Partial<State> | ((s: State) => Partial<State>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private window or storage switched off: the site still works for this visit */
  }
  paint();
  say();
}
export function load(from?: Partial<State>) {
  let x = from;
  if (!x)
    try {
      x = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? undefined;
    } catch {
      /* unreadable: start fresh */
    }
  state = x ? repair(x) : initial();
  paint();
  say();
}
function paint() {
  const r = document.documentElement;
  r.dataset.c = state.theme;
  if (state.mode === 'auto') delete r.dataset.mode;
  else r.dataset.mode = state.mode;
}
export const useApp = () => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), get, get);
export const useFares = () => useSyncExternalStore(onFares, version, version);

/* ---------- money ---------- */
export const rateOf = (s: State) => s.rate[s.cur] || RATES[s.cur][1];
export const money = (s: State, lkr: number) => {
  const [symbol] = RATES[s.cur], v = lkr / rateOf(s);
  return `${lkr < 0 ? '−' : ''}${symbol.replace(' ', '\u00a0')}${Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
};
export const short = (s: State, lkr: number) => {
  const v = lkr / rateOf(s);
  return v >= 1e6 ? `${(v / 1e6).toFixed(1)}m` : v >= 10000 ? `${Math.round(v / 1000)}k` : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v));
};

/* ---------- pages, in the address after # ---------- */
const page = (): Screen => {
  const h = location.hash.slice(1);
  return (SCREENS as readonly string[]).includes(h) ? (h as Screen) : 'search';
};
const onHash = (f: () => void) => {
  addEventListener('hashchange', f);
  return () => removeEventListener('hashchange', f);
};
export const useScreen = () => useSyncExternalStore(onHash, page, () => 'search' as Screen);
export const go = (s: Screen) => {
  if (page() === s && location.hash) scrollTo(0, 0);
  else location.hash = s;
};

/* Shared links look like #t-cmb-bkk-20270212-20270219-2-e */
export const linkOf = (q: Query) => ['t', q.from, q.to, q.dep.replace(/-/g, ''), q.trip === 'ret' ? q.ret.replace(/-/g, '') : 'x', q.pax, q.cabin].join('-').toLowerCase();
export function openLink(hash: string): boolean {
  const m = hash.toUpperCase().match(/^#T-([A-Z]{3})-([A-Z]{3})-(\d{8})-(\d{8}|X)-(\d)-([EPBF])$/);
  if (!m) return false;
  const d = (x: string) => `${x.slice(0, 4)}-${x.slice(4, 6)}-${x.slice(6)}`, dep = d(m[3]), ret = m[4] === 'X' ? null : d(m[4]);
  if (!isAirport(m[1]) || !isAirport(m[2]) || m[1] === m[2] || !isDate(dep) || dep < today() || (ret && (!isDate(ret) || ret < dep))) return false;
  set((s) => ({ q: { trip: ret ? 'ret' : 'one', from: m[1], to: m[2], dep, ret: ret ?? add(dep, 7), pax: Math.max(1, +m[5]), cabin: m[6] as Cabin }, f: NO_FILTERS, recent: s.recent }));
  return true;
}

/* ---------- actions used on several pages ---------- */
export function search(q: Partial<Query>, sort: Sort = 'best') {
  set((s) => {
    const next = { ...s.q, ...q }, id = linkOf(next);
    return { q: next, f: NO_FILTERS, sort, recent: [next, ...s.recent.filter((r) => linkOf(r) !== id)].slice(0, 6) };
  });
  go('results');
}
let note: (t: string) => void = () => {};
export const onToast = (f: (t: string) => void) => void (note = f);
export const toast = (t: string) => note(t);

export async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    toast('Copying is blocked in this browser');
  }
}
interface Host { use(name: 'downloads'): Promise<{ save(f: { filename: string; data: string | Blob }): Promise<unknown> } | null> }
/** Saves a file. Inside Claude's page viewer it uses the viewer's own save dialog. */
export async function saveFile(filename: string, data: string, type: string) {
  const host = (window as unknown as { claude?: Host }).claude;
  try {
    if (host?.use) {
      const d = await host.use('downloads');
      if (!d) return void (await copy(data, 'Saving files is not available here, so it was copied instead'));
      await d.save({ filename, data: new Blob([data], { type }) });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type }));
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
    toast(`Saved ${filename}`);
  } catch {
    toast('The file was not saved');
  }
}
