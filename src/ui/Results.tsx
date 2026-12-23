import { useMemo, useState } from 'react';
import { airline, CABINS } from '../lib/airlines.ts';
import { city } from '../lib/airports.ts';
import { add, fmt, length, monthOf, nights, today } from '../lib/dates.ts';
import { bagIncluded, lowest, troubles, trips, type Trip } from '../lib/engine.ts';
import { googleFlights, kayak } from '../lib/links.ts';
import { nearby, shiftDates, splitTickets, stopovers } from '../lib/savers.ts';
import { version } from '../lib/store.ts';
import { bagText, Check, Estimate, Icon, Line, Tile, useMode, useNeeds } from './bits.tsx';
import { get, go, money, NO_FILTERS, search, set, short, toast, useApp, type Query, type Sort } from './state.ts';

export function track(q: Query, price: number) {
  const ret = q.trip === 'ret' ? q.ret : null, id = [q.from, q.to, q.dep, ret, q.cabin].join();
  if (get().saved.some((w) => w.id === id)) return toast('This trip is already saved');
  set((s) => ({ saved: [{ id, from: q.from, to: q.to, dep: q.dep, ret, pax: q.pax, cabin: q.cabin, price, on: today() }, ...s.saved] }));
  toast('Saved. Open Saved to see price changes');
}

export function TripCard({ t, best }: { t: Trip; best: boolean }) {
  const s = useApp(), bad = [...new Set(t.legs.flatMap(troubles))];
  return (
    <article className={`f1${best ? ' w' : ''}`}>
      <div className="lgs">
        {t.legs.map((l) => <div className="lg" key={l.from + l.date}><Tile k={l.k} /><span><b>{airline(l.k).name}</b><small>{bagText(l)}</small></span><Line o={l} /></div>)}
        {bad.length > 0 && <small>{bad.join('. ')}.</small>}
      </div>
      <div className="pr">
        <span>{best && <span className="tag">Lowest</span>} {t.two && <span className="tag q">Two tickets</span>} <Estimate src={t.src} /><span className="n" style={{ display: 'block' }}>{money(s, t.price * s.q.pax)}</span><small>{t.legs.length > 1 ? 'return' : 'one way'}{s.q.pax > 1 ? ` for ${s.q.pax}` : ''}</small></span>
        <button type="button" className="bt" onClick={() => (set({ sel: t }), go('flight'))}>View</button>
      </div>
    </article>
  );
}

function WaysToSave({ q, base }: { q: Query; base: number }) {
  const s = useApp(), ret = q.trip === 'ret' ? q.ret : null, now = today(), v = version();
  const w = useMemo(() => ({
    split: splitTickets(q.from, q.to, q.dep, q.cabin)[0], near: nearby(q.from, q.to, q.dep, ret, q.cabin).find((n) => n.saves > 1000),
    shift: shiftDates(q.from, q.to, q.dep, ret, q.cabin, now).find((d) => d.saves > 1000), stop: stopovers(q.from, q.to, q.dep, 2, q.cabin).filter((x) => x.extra < base * 0.4).slice(0, 3),
  }), [q.from, q.to, q.dep, ret, q.cabin, base, v, now]);
  const one = { from: q.from, to: q.to, dep: q.dep, ret, cabin: q.cabin };
  return (
    <section className="sec">
      <header><div><h2>Ways to pay less</h2><p>Checked for this trip</p></div></header>
      <div className="ways">
        {w.shift && <div className="way"><h3>Move your dates</h3><p>{fmt(w.shift.dep)}{w.shift.ret ? ` to ${fmt(w.shift.ret)}` : ''}</p><p className="n">Save {money(s, w.shift.saves * q.pax)}</p><button type="button" className="bt s" onClick={() => search({ dep: w.shift!.dep, ...(w.shift!.ret ? { ret: w.shift!.ret } : {}) }, 'low')}>Use these dates</button></div>}
        {w.near && <div className="way"><h3>Use a nearby airport</h3><p>Fly {w.near.where === q.from ? 'from' : 'to'} {city(w.near.where === q.from ? w.near.from : w.near.to)}, then a {w.near.by}. About {money(s, w.near.ground)} and {w.near.hours} hours more on the ground, already counted.</p><p className="n">Save {money(s, w.near.saves * q.pax)}</p><button type="button" className="bt s" onClick={() => search({ from: w.near!.from, to: w.near!.to }, 'low')}>See these flights</button></div>}
        {w.split && <div className="way"><h3>Book two separate tickets</h3><p>{city(q.from)} to {city(w.split.hub)} with {airline(w.split.first.k).name}, then {airline(w.split.second.k).name} after {length(w.split.wait)}. {ret ? 'Outbound only.' : ''}</p><p className="n">Save {money(s, w.split.saves * q.pax)}</p><small>If the first flight is late, the second airline owes you nothing. You also enter the country, so check the visa rule.</small><button type="button" className="bt s" onClick={() => {
          const h = w.split!.hub;
          set((x) => ({ plan: { ...x.plan, start: q.from, end: 'last', dep: q.dep, flex: 0, by: '', stops: [{ c: h, mode: 'dates', n: 1, a: q.dep, b: w.split!.second.date === q.dep ? add(q.dep, 1) : w.split!.second.date }, { c: q.to, mode: 'nights', n: 1, a: '', b: '' }] }, goal: 'mine' }));
          go('multi');
        }}>Open in Multi-city</button></div>}
        {w.stop.length > 0 && <div className="way"><h3>Add a stopover</h3><p>Two nights on the way, one way to {city(q.to)}:</p><ul>{w.stop.map((x) => <li key={x.hub}>{city(x.hub)}: <b>{x.extra >= 0 ? '+' : ''}{money(s, x.extra * q.pax)}</b></li>)}</ul><button type="button" className="bt s" onClick={() => {
          set((x) => ({ plan: { ...x.plan, start: q.from, end: ret ? 'start' : 'last', dep: q.dep, flex: 0, by: '', stops: [{ c: w.stop[0].hub, mode: 'nights', n: 2, a: '', b: '' }, { c: q.to, mode: 'nights', n: ret ? Math.max(1, nights(q.dep, ret)) : 1, a: '', b: '' }] }, goal: 'mine' }));
          go('multi');
        }}>Plan it with {city(w.stop[0].hub)}</button></div>}
        {q.pax > 2 && <div className="way"><h3>Book in smaller groups</h3><p>If only a few seats are left at the low price, an airline often charges all {q.pax} of you the higher one. Compare the price per person:</p><p style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{[1, 2, q.pax].map((n) => <a key={n} className="bt s" target="_blank" rel="noopener" href={kayak([{ from: q.from, to: q.to, date: q.dep }], ret, n, q.cabin)}>For {n}</a>)}</p></div>}
        <div className="way"><h3>Check live prices</h3><p>Opens this exact search on another site.</p><a className="bt s" target="_blank" rel="noopener" href={googleFlights({ ...one, pax: q.pax })}>Google Flights</a></div>
      </div>
    </section>
  );
}

export function Results() {
  const s = useApp(), { q, f, sort } = s, ret = q.trip === 'ret' ? q.ret : null, now = today(), mode = useMode(), [more, setMore] = useState(false), [panel, setPanel] = useState(false);
  const n = ret ? nights(q.dep, ret) : 0, week = [-3, -2, -1, 0, 1, 2, 3].map((i) => add(q.dep, i)).filter((d) => d >= now);
  const months = [...new Set(week.map(monthOf))], back = [...new Set(week.map((d) => monthOf(add(d, n))))];
  const busy = useNeeds([...months.map((month) => ({ from: q.from, to: q.to, month, way: 'ow' as const })), ...(ret ? [...months.map((month) => ({ from: q.from, to: q.to, month, way: 'rt' as const })), ...back.map((month) => ({ from: q.to, to: q.from, month, way: 'ow' as const }))] : [])]);
  const v = version(), all = trips(q.from, q.to, q.dep, ret, q.cabin);
  const strip = useMemo(() => week.map((d) => ({ d, p: lowest(q.from, q.to, d, ret && add(d, n), q.cabin) })), [q, v, now]);
  const min = Math.min(...strip.map((x) => x.p));
  const ok = (t: Trip) => (t.legs.some((l) => l.stops) ? f.oneStop : f.nonstop) && !t.legs.some((l) => f.hide.includes(l.k)) && (!f.bag || bagIncluded(t)) && (!f.calm || !t.legs.some((l) => troubles(l).length)) && t.legs[0].dep >= f.after * 60 && t.legs[0].dep <= f.before * 60;
  const list = all.filter(ok), by: Record<Sort, (a: Trip, b: Trip) => number> = { best: (a, b) => a.score - b.score, low: (a, b) => a.price - b.price, quick: (a, b) => a.dur - b.dur, early: (a, b) => a.legs[0].dep - b.legs[0].dep };
  const top = (k: Sort) => [...list].sort(by[k])[0], shown = [...list].sort(by[sort]), cheapest = top('low');
  const price = (g: (t: Trip) => boolean) => {
    const t = all.find(g);
    return t ? short(s, t.price) : 'none';
  };
  const put = (x: Partial<typeof f>) => set({ f: { ...f, ...x } });
  const lines = [...new Set(all.flatMap((t) => t.legs.map((l) => l.k)))];
  return (
    <>
      <div className="bar"><div className="wrap">
        <h1>{city(q.from)} to {city(q.to)}</h1><span className="mute">{fmt(q.dep)}{ret ? ` to ${fmt(ret)}` : ', one way'}, {q.pax} adult{q.pax > 1 ? 's' : ''}, {CABINS[q.cabin].name.toLowerCase()}</span><span className="sp" />
        {cheapest && <button type="button" className="bt s" onClick={() => track(q, cheapest.price)}><Icon n="saved" />Save</button>}<a className="bt s" href="#search">Edit</a>
      </div></div>
      <div className="wrap">
        <div className="wk">{strip.map(({ d, p }) => <button type="button" key={d} className={p === min ? 'lo' : ''} aria-pressed={d === q.dep} onClick={() => set({ q: { ...q, dep: d, ret: add(d, n || 7) } })}>{fmt(d)}<span className="n">{p < Infinity ? short(s, p) : 'none'}</span></button>)}</div>
        <div className="rs">
          <div>
            <button type="button" className="bt s fb" aria-expanded={panel} onClick={() => setPanel(!panel)}>{panel ? 'Hide filters' : 'Filters'}</button>
            <div className={`fl${panel ? ' on' : ''}`}>
              <h4>Stops</h4>
              <Check on={f.nonstop} set={(nonstop) => put({ nonstop })} end={price((t) => !t.stops)}>Nonstop</Check>
              <Check on={f.oneStop} set={(oneStop) => put({ oneStop })} end={price((t) => t.stops > 0)}>With a stop</Check>
              <h4>Comfort</h4>
              <Check on={f.bag} set={(bag) => put({ bag })}>Checked bag included</Check>
              <Check on={f.calm} set={(calm) => put({ calm })}>Avoid bad connections and night flights</Check>
              <h4>Leave between</h4>
              <label className="sm">{f.after}:00 or later<input type="range" min="0" max="20" step="2" value={f.after} onChange={(e) => put({ after: +e.target.value, before: Math.max(f.before, +e.target.value + 2) })} /></label>
              <label className="sm">{f.before === 24 ? 'any time' : `${f.before}:00`} at the latest<input type="range" min="2" max="24" step="2" value={f.before} onChange={(e) => put({ before: +e.target.value, after: Math.min(f.after, +e.target.value - 2) })} /></label>
              <h4>Airlines</h4>
              {(more ? lines : lines.slice(0, 7)).map((k) => <Check key={k} on={!f.hide.includes(k)} set={(on) => put({ hide: on ? f.hide.filter((x) => x !== k) : [...f.hide, k] })} end={price((t) => t.legs.some((l) => l.k === k))}>{airline(k).name}</Check>)}
              {lines.length > 7 && <button type="button" className="bt s" onClick={() => setMore(!more)}>{more ? 'Show fewer' : `Show all ${lines.length}`}</button>}
            </div>
          </div>
          <div>
            {busy && <p className="note" style={{ marginBottom: 12 }}>Checking prices…</p>}
            {mode === 'live' && !busy && all.length > 0 && all.every((t) => t.src === 'estimate') && <p className="note w" style={{ marginBottom: 12 }}><b>No recent price for these dates.</b> The fares below are estimates. Use Google Flights below to see today's price.</p>}
            {cheapest && <div className="so">{([['best', 'Best'], ['low', 'Lowest price'], ['quick', 'Quickest'], ['early', 'Earliest']] as [Sort, string][]).map(([k, t]) => { const x = top(k); return <button type="button" key={k} aria-pressed={sort === k} onClick={() => set({ sort: k })}>{t}<span className="n">{money(s, x.price)}</span>{length(Math.round(x.dur / x.legs.length))}{ret ? ' each way' : ''}</button>; })}</div>}
            {shown.slice(0, 14).map((t) => <TripCard key={t.id} t={t} best={t === cheapest} />)}
            {!shown.length && <div className="note"><b>{all.length ? 'No flight matches these filters.' : 'No flights found.'}</b> {all.length ? <button type="button" className="bt s" style={{ marginLeft: 8 }} onClick={() => set({ f: NO_FILTERS })}>Clear filters</button> : 'Try another class, a nearby city or another date.'}</div>}
          </div>
        </div>
        {all.length > 0 && <WaysToSave q={q} base={all[0].price} />}
      </div>
    </>
  );
}
