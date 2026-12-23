import { AIRPORTS, toOurCode } from '../lib/airports.ts';
import { isDate } from '../lib/dates.ts';
import { scoreOf, type Offer, type Trip } from '../lib/engine.ts';

/**
 * Travelpayouts (Aviasales) Data API: the lowest fares other people found in the last days.
 * Used only by scripts/fetch-fares.ts, so the token never reaches the website.
 */
const BASE = () => process.env.TRAVELPAYOUTS_API_URL ?? 'https://api.travelpayouts.com';
export const hasToken = () => Boolean(process.env.TRAVELPAYOUTS_TOKEN);

export interface Item {
  origin?: string; destination?: string; origin_airport?: string; destination_airport?: string;
  price?: number; airline?: string; departure_at?: string; return_at?: string;
  transfers?: number; return_transfers?: number; duration?: number; duration_to?: number; duration_back?: number; link?: string;
}
interface Reply { success?: boolean; data?: Item[]; error?: string }

const feedCode = (code: string) => AIRPORTS.find((a) => a.code === code)?.metro ?? code;

export class FeedError extends Error {
  status: number;
  /** Seconds the feed asked us to wait. */
  wait: number;
  constructor(message: string, status: number, wait: number) {
    super(message);
    this.status = status;
    this.wait = wait;
  }
}

async function call(params: Record<string, string>): Promise<Item[]> {
  const url = `${BASE()}/aviasales/v3/prices_for_dates?${new URLSearchParams(params)}`;
  const res = await fetch(url, { headers: { 'X-Access-Token': process.env.TRAVELPAYOUTS_TOKEN ?? '', Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
  const body = (await res.json().catch(() => ({}))) as Reply;
  if (!res.ok || body.success === false) throw new FeedError(`Travelpayouts ${res.status}: ${body.error ?? 'no details'}`, res.status, Number(res.headers.get('retry-after')) || 0);
  return Array.isArray(body.data) ? body.data : [];
}

let noRupees = false;
/** Asks in rupees. If the feed refuses LKR, asks in US dollars and converts. */
async function prices(params: Record<string, string>): Promise<{ items: Item[]; rate: number }> {
  const dollars = async () => ({ items: await call({ ...params, currency: 'usd' }), rate: Number(process.env.USD_LKR) || 300 });
  if (noRupees) return dollars();
  try {
    return { items: await call({ ...params, currency: 'lkr' }), rate: 1 };
  } catch (e) {
    if (!(e instanceof FeedError) || ![400, 422].includes(e.status)) throw e;
    const answer = await dollars();
    noRupees = true;
    return answer;
  }
}

function bookingLink(path?: string): string | undefined {
  if (!path?.startsWith('/')) return undefined;
  const url = new URL(path, 'https://www.aviasales.com');
  if (url.hostname !== 'www.aviasales.com') return undefined;
  if (process.env.TRAVELPAYOUTS_MARKER) url.searchParams.set('marker', process.env.TRAVELPAYOUTS_MARKER);
  return url.href;
}

/** The feed gives local times such as 2027-02-12T08:10:00+05:30, so the clock part is used as it is. */
const local = (s?: string) => {
  const m = s?.match(/^(\d{4}-\d\d-\d\d)T(\d\d):(\d\d)/);
  return m && isDate(m[1]) ? { date: m[1], dep: +m[2] * 60 + +m[3] } : null;
};
const code = (airport?: string, city?: string) => toOurCode(airport ?? '') ?? toOurCode(city ?? '');

export function toOffer(x: Item, rate = 1): Offer | null {
  const t = local(x.departure_at), from = code(x.origin_airport, x.origin), to = code(x.destination_airport, x.destination), dur = x.duration_to || x.duration;
  if (!t || !from || !to || from === to || !x.airline || !dur || !(Number(x.price) > 0)) return null;
  return { k: x.airline, from, to, ...t, dur, stops: x.transfers ?? 0, price: Math.round(Number(x.price) * rate), bag: null, src: 'live', link: bookingLink(x.link) };
}
export function toTrip(x: Item, rate = 1): Trip | null {
  const a = toOffer(x, rate), back = local(x.return_at);
  if (!a || !back || back.date < a.date) return null;
  const b: Offer = { ...a, from: a.to, to: a.from, ...back, dur: x.duration_back || a.dur, stops: x.return_transfers ?? a.stops, price: 0 };
  const dur = a.dur + b.dur, stops = a.stops + b.stops;
  return { id: [a.k, a.from, a.to, a.date, a.dep, b.date, b.dep, a.price].join('-'), legs: [{ ...a, price: a.price }, b], price: a.price, dur, stops, score: scoreOf(a.price, dur, stops), src: 'live', link: a.link };
}

export async function fetchMonth(from: string, to: string, month: string, way: 'ow' | 'rt'): Promise<{ offers: Offer[]; trips: Trip[] }> {
  const params: Record<string, string> = { origin: feedCode(from), departure_at: month, one_way: String(way === 'ow'), sorting: 'price', direct: 'false', limit: '1000', page: '1' };
  if (to !== 'ANY') params.destination = feedCode(to);
  const { items, rate } = await prices(params);
  const mine = (o: Offer | undefined) => o?.from === from && (to === 'ANY' || o.to === to);
  return way === 'ow'
    ? { offers: items.map((x) => toOffer(x, rate)).filter((o): o is Offer => o !== null && mine(o)), trips: [] }
    : { offers: [], trips: items.map((x) => toTrip(x, rate)).filter((t): t is Trip => t !== null && mine(t.legs[0])) };
}
