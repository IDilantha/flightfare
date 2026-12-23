import { beforeEach, describe, expect, it } from 'vitest';
import { AIRPORTS } from '../src/lib/airports';
import { ask } from '../src/lib/ask';
import { add, isDate, nights, offset } from '../src/lib/dates';
import { bestCard, findDeals, HOLIDAYS, longWeekends, type CardOffer } from '../src/lib/deals';
import { arrival, lowest, offers, trips } from '../src/lib/engine';
import { calendarFile, moneyManagerCsv, splitMeCsv } from '../src/lib/files';
import { monthsNeeded, routeValue, schedule, solve, type Plan, type Stop } from '../src/lib/multi';
import { nearby, splitTickets, stopovers } from '../src/lib/savers';
import { live, putOneWay, putReturns, reset } from '../src/lib/store';

const NOW = '2026-12-23';
const stop = (c: string, n: number, a = '', b = ''): Stop => ({ c, n, mode: a ? 'dates' : 'nights', a, b });
const plan = (stops: Stop[], extra: Partial<Plan> = {}): Plan => ({ start: 'CMB', end: 'start', dep: '2027-02-12', flex: 0, by: '', stops, ...extra });
beforeEach(() => reset('sample'));

describe('dates', () => {
  it('counts across months, leap days and time zones', () => {
    expect(add('2028-02-28', 1)).toBe('2028-02-29');
    expect(nights('2027-02-26', '2027-03-03')).toBe(5);
    expect(isDate('2027-02-30')).toBe(false);
    expect(offset('Asia/Colombo', '2027-02-12')).toBe(330);
    expect(offset('Europe/London', '2027-07-01')).toBe(60);
    expect(offset('Australia/Melbourne', '2027-02-12')).toBe(660);
  });
});

describe('fares', () => {
  it('finds a way from Colombo to every airport on the list', () => {
    const missing = AIRPORTS.filter((a) => a.code !== 'CMB' && !offers('CMB', a.code, '2027-02-12').length).map((a) => a.code);
    expect(missing).toEqual([]);
  });
  it('is sorted, positive and repeatable', () => {
    const a = trips('CMB', 'BKK', '2027-02-12', '2027-02-19');
    expect(a.length).toBeGreaterThan(4);
    expect(a.map((t) => t.price)).toEqual([...a.map((t) => t.price)].sort((x, y) => x - y));
    expect(a.every((t) => t.price > 0 && t.dur > 0)).toBe(true);
    reset('sample');
    expect(trips('CMB', 'BKK', '2027-02-12', '2027-02-19')[0].price).toBe(a[0].price);
  });
  it('works out local arrival times', () => {
    const o = offers('CMB', 'SIN', '2027-02-12').find((x) => !x.stops)!;
    expect(arrival(o)).toBe(o.dep + o.dur + 150);
  });
  it('uses live fares when there are some and never mixes in estimates on that day', () => {
    reset('live');
    putOneWay([{ k: 'UL', from: 'CMB', to: 'SIN', date: '2027-02-12', dep: 480, dur: 235, stops: 0, price: 41000, bag: null, src: 'live' }]);
    live.version++;
    expect(offers('CMB', 'SIN', '2027-02-12').map((o) => o.src)).toEqual(['live']);
    expect(offers('CMB', 'SIN', '2027-02-13').every((o) => o.src === 'estimate')).toBe(true);
    const leg = (from: string, to: string, date: string) => ({ k: 'UL', from, to, date, dep: 480, dur: 235, stops: 0, price: 0, bag: null, src: 'live' as const });
    putReturns([{ id: 'x', legs: [leg('CMB', 'SIN', '2027-02-12'), leg('SIN', 'CMB', '2027-02-15')], price: 70000, dur: 470, stops: 0, score: 1, src: 'live' }]);
    live.version++;
    expect(lowest('CMB', 'SIN', '2027-02-12', '2027-02-15')).toBe(70000);
  });
});

describe('multi-city', () => {
  const four = [stop('SIN', 3), stop('BKK', 4), stop('KUL', 2), stop('DPS', 4)];
  it('finds the true cheapest order', () => {
    const p = plan(four), got = solve(p, 'E', NOW).options.find((o) => o.goal === 'low')!.route;
    let best = Infinity;
    const walk = (left: Stop[], at: string, day: string, sum: number) => {
      if (!left.length) best = Math.min(best, sum + offers(at, 'CMB', day)[0].price);
      left.forEach((s, i) => walk(left.filter((_, j) => j !== i), s.c, add(day, s.n), sum + offers(at, s.c, day)[0].price));
    };
    walk(four, 'CMB', p.dep, 0);
    expect(got.price).toBe(best);
    expect(got.legs.reduce((s, l) => s + l.offer.price, 0)).toBe(got.price);
  });
  it('gives each goal a route that no other option beats on that goal', () => {
    const a = solve(plan(four, { flex: 1 }), 'E', NOW);
    expect(a.options.map((o) => o.goal)).toEqual(['best', 'low', 'bag', 'quick', 'stops', 'comfort', 'mine']);
    for (const { goal, route } of a.options.filter((o) => o.goal !== 'mine')) for (const other of a.options) expect(routeValue[goal](route)).toBeLessThanOrEqual(routeValue[goal](other.route));
    expect(a.orders.length).toBe(24);
  });
  it('keeps fixed dates and stretches only what it must', () => {
    const p = plan([stop('SIN', 3), stop('BKK', 0, '2027-02-20', '2027-02-24'), stop('KUL', 2)]);
    const a = solve(p, 'E', NOW);
    expect(a.problem).toBeNull();
    for (const { route } of a.options.filter((o) => o.goal !== 'mine')) {
      const v = route.visits.find((x) => x.c === 'BKK')!;
      expect([v.arrive, v.leave]).toEqual(['2027-02-20', '2027-02-24']);
      expect(route.extra).toBe(3);
      route.visits.slice(1).forEach((x, i) => expect(x.arrive).toBe(route.visits[i].leave));
    }
  });
  it('says so when fixed dates cannot work', () => {
    const p = plan([stop('SIN', 0, '2027-02-12', '2027-02-16'), stop('BKK', 0, '2027-02-14', '2027-02-18')]);
    expect(solve(p, 'E', NOW).problem).toMatch(/fixed dates/);
    expect(schedule(p, p.stops, p.dep)).toBeNull();
    expect(solve(plan([stop('SIN', 9)], { by: '2027-02-15' }), 'E', NOW).problem).toMatch(/return date/);
  });
  it('can end somewhere else', () => {
    const ends = (end: string) => solve(plan([stop('SIN', 3), stop('BKK', 3)], { end }), 'E', NOW).options[0].route.legs;
    expect(ends('last').length).toBe(2);
    expect(ends('DXB').at(-1)!.to).toBe('DXB');
    expect(ends('BKK').length).toBeGreaterThan(1);
  });
  it('handles six cities quickly', () => {
    const t = performance.now();
    const a = solve(plan([...four, stop('HKG', 2), stop('HAN', 2)], { flex: 3 }), 'E', NOW);
    expect(a.orders.length).toBe(720);
    expect(performance.now() - t).toBeLessThan(4000);
  });
  it('asks only for months it can use', () => {
    const need = monthsNeeded(plan(four));
    expect(need.length).toBe(4 + 12 + 4);
    expect(new Set(need.map((n) => n.month))).toEqual(new Set(['2027-02']));
  });
});

describe('ways to save', () => {
  it('leaves four hours or more between separate tickets', () => {
    const s = AIRPORTS.flatMap((a) => (a.code === 'CMB' ? [] : splitTickets('CMB', a.code, '2027-02-12', 'E')));
    expect(s.length).toBeGreaterThan(0);
    for (const x of s) expect(x.second.dep + (x.second.date === x.first.date ? 0 : 1440) - arrival(x.first)).toBeGreaterThanOrEqual(240);
  });
  it('counts the ground journey', () => {
    for (const n of nearby('CMB', 'KUL', '2027-02-12', '2027-02-19', 'E')) expect(n.saves).toBe(lowest('CMB', 'KUL', '2027-02-12', '2027-02-19') - n.price - n.ground);
    expect(stopovers('CMB', 'NRT', '2027-02-12', 2, 'E').length).toBeGreaterThan(1);
  });
  it('finds discounts with honest percentages', () => {
    const d = findDeals({ from: 'CMB', when: '2027-02', stay: 5 }, NOW);
    expect(d.length).toBeGreaterThan(20);
    for (const x of d) expect(x.off).toBeCloseTo(1 - x.trip.price / x.usual, 6);
    expect(findDeals({ from: 'CMB', when: '2027-02', stay: 5, airline: 'UL' }, NOW).every((x) => x.trip.legs[0].k === 'UL')).toBe(true);
  });
  it('applies card limits', () => {
    const c = (o: Partial<CardOffer>): CardOffer => ({ id: '1', name: 'Card', pct: 15, max: 10000, min: 0, until: '2027-02-28', airline: '', code: '', ...o });
    expect(bestCard([c({})], 82000, ['UL'], NOW)!.saves).toBe(10000);
    expect(bestCard([c({ until: '2026-12-01' }), c({ min: 90000 }), c({ airline: 'EK' })], 82000, ['UL'], NOW)).toBeNull();
  });
  it('finds long weekends', () => {
    const w = longWeekends(HOLIDAYS, NOW);
    expect(w.find((x) => x.names.includes('Independence Day'))).toMatchObject({ from: '2027-02-04', to: '2027-02-07', days: 4, leave: ['2027-02-05'] });
    expect(w.find((x) => x.names.includes('Sinhala and Tamil New Year'))).toMatchObject({ from: '2027-04-10', to: '2027-04-14', days: 5, leave: ['2027-04-12'] });
    expect(w.find((x) => x.names.includes('Tamil Thai Pongal Day'))).toMatchObject({ days: 3, leave: [] });
  });
});

describe('plain words', () => {
  it('reads a budget, month, length and theme', () => {
    expect(ask('5 nights by the beach in February under Rs 90,000', NOW)).toMatchObject({ stay: 5, month: '2027-02', budget: 90000, theme: 'beach', from: null });
    expect(ask('Bangkok 12 March for 4 days, 2 people, direct', NOW)).toMatchObject({ to: ['BKK'], date: '2027-03-12', stay: 3, pax: 2, direct: true });
    expect(ask('colombo to tokyo one way in april under 1.2 lakh', NOW)).toMatchObject({ from: 'CMB', to: ['NRT'], oneWay: true, budget: 120000, month: '2027-04' });
    expect(ask('business class from Chennai to London next year', NOW)).toMatchObject({ from: 'MAA', to: ['LHR'], cabin: 'B' });
    expect(ask('singapore then bali 1 week', NOW)).toMatchObject({ to: ['SIN', 'DPS'], stay: 7 });
  });
});

describe('files', () => {
  const legs = trips('CMB', 'SIN', '2027-02-12', '2027-02-19')[0].legs;
  it('writes the columns the other apps expect', () => {
    const b = { legs, total: 71300, pax: 2, bought: NOW };
    expect(moneyManagerCsv(b).split('\r\n')[0]).toBe('Date,Time,Type,Amount,Currency,Category,Sub-category,Account,To account,Amount received,Fee,Note,Description');
    expect(splitMeCsv(b).split('\r\n')[1]).toContain('71300,LKR');
  });
  it('writes a calendar in UTC', () => {
    const f = calendarFile([{ ...legs[0], from: 'CMB', to: 'SIN', date: '2027-02-12', dep: 480, dur: 235 }]);
    expect(f).toContain('DTSTART:20270212T023000Z');
    expect(f).toContain('DTEND:20270212T062500Z');
  });
});
