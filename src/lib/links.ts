import { CABINS, type Cabin } from './airlines.ts';

export interface Search { from: string; to: string; dep: string; ret: string | null; pax: number; cabin: Cabin }

/* Links that open other sites with the search filled in. */
export const googleFlights = (s: Search) =>
  'https://www.google.com/travel/flights?q=' +
  encodeURIComponent(`Flights from ${s.from} to ${s.to} on ${s.dep}${s.ret ? ` through ${s.ret}` : ' one way'}${s.pax > 1 ? ` for ${s.pax} adults` : ''}${s.cabin === 'E' ? '' : ` ${CABINS[s.cabin].name.toLowerCase()} class`}`);

const KAYAK_CABIN: Record<Cabin, string> = { E: '', P: '/premium', B: '/business', F: '/first' };
export const kayak = (legs: { from: string; to: string; date: string }[], ret: string | null, pax: number, cabin: Cabin) =>
  `https://www.kayak.com/flights/${legs.map((l) => `${l.from}-${l.to}/${l.date}`).join('/')}${ret ? '/' + ret : ''}${KAYAK_CABIN[cabin]}${pax > 1 ? `/${pax}adults` : ''}?sort=price_a`;

const SKY_CABIN: Record<Cabin, string> = { E: 'economy', P: 'premiumeconomy', B: 'business', F: 'first' };
const short = (d: string) => d.slice(2).replace(/-/g, '');
export const skyscanner = (s: Search) =>
  `https://www.skyscanner.net/transport/flights/${s.from.toLowerCase()}/${s.to.toLowerCase()}/${short(s.dep)}/${s.ret ? short(s.ret) + '/' : ''}?adultsv2=${s.pax}&cabinclass=${SKY_CABIN[s.cabin]}`;

export const official = (site: string) => `https://www.${site}`;
/** Finds the current offers page on an airline's own site, which often moves. */
export const officialOffers = (site: string) => `https://www.google.com/search?q=${encodeURIComponent(`site:${site} flight offers`)}`;
export const whatsapp = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
