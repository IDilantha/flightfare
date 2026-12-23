import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fetchMonth, toOffer, toTrip, type Item } from '../src/feed/travelpayouts';
import { packOneWay, packReturns, unpackOneWay, unpackReturns } from '../src/lib/pack';

const item: Item = { origin: 'CMB', destination: 'LON', origin_airport: 'CMB', destination_airport: 'LGW', price: 500, airline: 'UL', departure_at: '2027-02-12T13:05:00+05:30', return_at: '2027-02-20T20:30:00Z', transfers: 0, return_transfers: 1, duration_to: 660, duration_back: 780, link: '/search/CMB1202LON20021?t=abc' };
let server: Server, asked: URL[] = [], token: string | undefined;
beforeAll(async () => {
  server = createServer((req, res) => {
    const u = new URL(req.url!, 'http://x');
    asked.push(u);
    token = req.headers['x-access-token'] as string;
    const bad = u.searchParams.get('currency') === 'lkr';
    res.writeHead(bad ? 400 : 200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(bad ? { success: false, error: 'unknown currency' } : { success: true, data: [item, { price: 1 }, { ...item, airline: undefined }] }));
  });
  await new Promise<void>((r) => server.listen(0, r));
  Object.assign(process.env, { TRAVELPAYOUTS_API_URL: `http://localhost:${(server.address() as { port: number }).port}`, TRAVELPAYOUTS_TOKEN: 'secret', TRAVELPAYOUTS_MARKER: '12345', USD_LKR: '310' });
});
afterAll(() => void server.close());

describe('Travelpayouts', () => {
  it('reads an item in local time and drops broken ones', () => {
    expect(toOffer(item)).toMatchObject({ from: 'CMB', to: 'LHR', date: '2027-02-12', dep: 785, dur: 660, price: 500, src: 'live' });
    expect(toTrip(item)!.legs[1]).toMatchObject({ from: 'LHR', to: 'CMB', date: '2027-02-20', dep: 1230, stops: 1 });
    expect(toOffer({ price: 1 })).toBeNull();
    expect(toOffer({ ...item, link: '//evil.example/x' })!.link).toBeUndefined();
  });
  it('falls back to dollars, converts, keeps the token in a header and adds the partner ID', async () => {
    const r = await fetchMonth('CMB', 'LHR', '2027-02', 'rt');
    expect(r.trips.map((t) => t.price)).toEqual([155000]);
    expect(r.trips[0].link).toContain('marker=12345');
    expect(asked.map((u) => u.searchParams.get('currency'))).toEqual(['lkr', 'usd']);
    expect(asked[0].searchParams.get('destination')).toBe('LON');
    expect(token).toBe('secret');
    expect(asked.every((u) => !u.href.includes('secret'))).toBe(true);
  });
  it('packs fares into small files and gets the same fares back', () => {
    const t = toTrip(item)!, o = toOffer({ ...item, return_at: undefined })!;
    const trips = unpackReturns('rt-CMB-2027-02', JSON.parse(JSON.stringify(packReturns([t]))));
    expect(trips).toEqual([{ ...t, legs: [t.legs[0], { ...t.legs[1], link: undefined }] }]);
    expect(unpackOneWay('ow-CMB-2027-02', packOneWay([o]))).toEqual([o]);
    expect(unpackOneWay('ow-CMB-2027-02', { SIN: [['UL', 3, 60, 200, 0, 1000, '//evil.example']] })[0].link).toBeUndefined();
  });
  it('keeps the cheapest fares of every day', () => {
    const o = toOffer(item)!, many = [5, 3, 9, 1, 7].map((price) => ({ ...o, price }));
    expect(packOneWay(many).LHR.map((r) => r[5])).toEqual([1, 3, 5]);
    const t = toTrip(item)!, trips = Array.from({ length: 80 }, (_, i) => ({ ...t, id: String(i), price: 100 + i, legs: [{ ...t.legs[0], date: i < 78 ? '2027-02-12' : `2027-02-1${i - 72}` }, t.legs[1]] }));
    const rows = packReturns(trips).LHR;
    expect(rows.length).toBe(50);
    expect(new Set(rows.map((r) => r[1])).size).toBe(3);
  });
});
