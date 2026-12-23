import { useMemo, useState } from 'react';
import { city } from '../lib/airports.ts';
import { add, addMonth, daysIn, fmt, monthName, monthOf, nights, today, toDate } from '../lib/dates.ts';
import { HOLIDAYS, longWeekends } from '../lib/deals.ts';
import { lowest } from '../lib/engine.ts';
import { version } from '../lib/store.ts';
import { CabinField, CityPicker, Seg, Stepper, useNeeds } from './bits.tsx';
import { money, search, set, short, useApp } from './state.ts';

export function Dates() {
  const s = useApp(), { q, cal: c } = s, now = today(), one = q.trip === 'one', v = version();
  const [hol, setHol] = useState('');
  const put = (x: Partial<typeof c>) => set({ cal: { ...c, ...x } });
  const months = [c.month, addMonth(c.month, 1)], winMonths: string[] = [];
  for (let m = monthOf(c.a); m <= monthOf(c.b); m = addMonth(m, 1)) winMonths.push(m);
  const need = [...new Set([...months, ...winMonths])];
  const busy = useNeeds([...need.map((month) => ({ from: q.from, to: q.to, month, way: 'ow' as const })), ...(one ? [] : [...need.map((month) => ({ from: q.from, to: q.to, month, way: 'rt' as const })), ...[...need, addMonth(need.sort().at(-1)!, 1)].map((month) => ({ from: q.to, to: q.from, month, way: 'ow' as const }))])]);

  const pairs = useMemo(() => {
    const out: { d: string; r: string | null; p: number }[] = [];
    for (let d = c.a < now ? now : c.a; d <= c.b; d = add(d, 1)) {
      if (one) out.push({ d, r: null, p: lowest(q.from, q.to, d, null, q.cabin) });
      else for (let n = c.min; n <= c.max; n++) { const r = add(d, n); if (r <= c.b) out.push({ d, r, p: lowest(q.from, q.to, d, r, q.cabin) }); }
    }
    return out.filter((x) => x.p < Infinity).sort((x, y) => x.p - y.p);
  }, [q, c, v, now]);
  const best = pairs[0];
  const cell = (d: string) => (one ? lowest(q.from, q.to, d, null, q.cabin) : Math.min(...Array.from({ length: c.max - c.min + 1 }, (_, i) => lowest(q.from, q.to, d, add(d, c.min + i), q.cabin))));
  const grids = useMemo(() => months.map((m) => { const ds = daysIn(m).map((d) => ({ d, p: d < now ? Infinity : cell(d) })); return { m, ds, sorted: ds.map((x) => x.p).filter(Number.isFinite).sort((a, b) => a - b) }; }), [q, c.month, c.min, c.max, v, now]);
  const tap = (d: string) => (!c.next || d <= c.a ? put({ a: d, b: add(d, Math.max(c.max, 7)), next: true }) : put({ b: d, next: false }));
  const stay = (k: 'min' | 'max', n: number) => put(k === 'min' ? { min: n, max: Math.min(n + 7, Math.max(n, c.max)) } : { max: n, min: Math.max(n - 7, Math.min(n, c.min)) });
  const weekends = useMemo(() => longWeekends([...HOLIDAYS, ...s.holidays], now).map((w) => ({ w, p: q.from === q.to ? Infinity : lowest(q.from, q.to, w.from, w.to, q.cabin) })), [s.holidays, q, v, now]);

  return (
    <div className="wrap">
      <section className="sec" style={{ marginTop: 26 }}><h1>Cheapest dates</h1></section>
      <div className="g4" style={{ marginTop: 14 }}>
        <CityPicker label="From" value={q.from} not={[q.to]} homeStar onChange={(from) => set({ q: { ...q, from } })} /><CityPicker label="To" value={q.to} not={[q.from]} onChange={(to) => set({ q: { ...q, to } })} /><CabinField />
        <span style={{ alignSelf: 'center' }}><Seg label="Trip type" value={q.trip} options={[['ret', 'Return'], ['one', 'One way']]} onChange={(trip) => set({ q: { ...q, trip } })} /></span>
      </div>
      <div className="cw">
        <div>
          <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}><p className="mute">{c.next ? 'Now tap the last day of your window.' : 'Tap a day to start a new travel window.'}</p><span style={{ display: 'flex', gap: 8 }}><button type="button" className="bt s" disabled={c.month <= monthOf(now)} onClick={() => put({ month: addMonth(c.month, -1) })}>Earlier</button><button type="button" className="bt s" disabled={c.month >= addMonth(monthOf(now), 10)} onClick={() => put({ month: addMonth(c.month, 1) })}>Later</button></span></header>
          <div className="ms" style={{ marginTop: 12 }}>
            {grids.map(({ m, ds, sorted }) => (
              <div key={m}><h3>{monthName(m)}</h3>
                <div className="mo">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x) => <span key={x}>{x}</span>)}{Array.from({ length: (toDate(ds[0].d).getDay() + 6) % 7 }, (_, i) => <i key={i} />)}
                  {ds.map(({ d, p }) => { const k = sorted.indexOf(p) / sorted.length, pick = best && (d === best.d || d === best.r); return <button type="button" key={d} disabled={d < now} style={{ ['--q' as string]: `${p === Infinity ? 0 : k < 0.15 ? 95 : k < 0.4 ? 58 : k < 0.7 ? 26 : 7}%` }} className={pick ? 'pk' : d === c.a || d === c.b ? 'ed' : d > c.a && d < c.b ? 'in' : ''} aria-label={`${fmt(d)}${p < Infinity ? `, from ${money(s, p)}` : ''}`} onClick={() => tap(d)}><b>{+d.slice(8)}</b>{p < Infinity ? short(s, p) : ''}</button>; })}
                </div>
              </div>
            ))}
          </div>
          <p className="sm" style={{ marginTop: 12 }}>Each day shows the lowest {one ? 'one-way' : 'return'} fare if you leave then. Stronger colour means cheaper. The outline is your window, and the filled days are the best {one ? 'day' : 'pair'}.</p>
        </div>
        <div>
          <h3>{fmt(c.a)} to {fmt(c.b)}</h3>
          {!one && <><div className="ck" style={{ justifyContent: 'space-between', cursor: 'default', marginTop: 8 }}><span>Shortest stay</span><Stepper label="Shortest stay" value={c.min} max={30} unit="night" onChange={(n) => stay('min', n)} /></div><div className="ck" style={{ justifyContent: 'space-between', cursor: 'default', marginTop: 6 }}><span>Longest stay</span><Stepper label="Longest stay" value={c.max} max={30} unit="night" onChange={(n) => stay('max', n)} /></div></>}
          <h3 style={{ margin: '22px 0 6px' }}>Lowest in your window</h3>
          {busy && <p className="mute">Checking prices…</p>}
          <ul className="pb">{pairs.slice(0, 6).map((x) => <li key={x.d + x.r}><button type="button" onClick={() => search({ dep: x.d, ...(x.r ? { ret: x.r } : {}) }, 'low')}><span><b>{fmt(x.d)}{x.r ? ` to ${fmt(x.r)}` : ''}</b>{x.r && <small>{nights(x.d, x.r)} nights</small>}</span><span className="n">{money(s, x.p)}</span></button></li>)}</ul>
          {!pairs.length && <p className="note">The window is shorter than your stay. Tap a later last day, or choose a shorter stay.</p>}
          {pairs.length > 1 && <p className="sm" style={{ marginTop: 8 }}>The dearest choice in this window is {money(s, pairs.at(-1)!.p)}, so the right dates save {money(s, pairs.at(-1)!.p - best.p)}.</p>}
        </div>
      </div>
      <section className="sec">
        <header><div><h2>Long weekends in Sri Lanka</h2><p>Three days or more with at most one day of leave, priced to {city(q.to)}</p></div></header>
        <div className="dl">{weekends.map(({ w, p }) => <button type="button" key={w.from + w.to} disabled={p === Infinity} onClick={() => search({ trip: 'ret', dep: w.from, ret: w.to }, 'low')}><span className="cd">{w.days} days</span><span><b>{w.names.join(', ')}</b><small>{fmt(w.from)} to {fmt(w.to)}. {w.leave.length ? `Take ${fmt(w.leave[0])} off` : 'No leave needed'}</small></span><span className="n">{p < Infinity ? money(s, p) : ''}</span></button>)}</div>
        <form className="row" style={{ alignItems: 'end' }} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget), date = hol, name = String(f.get('name') || 'Holiday').slice(0, 40); if (date) (set({ holidays: [...s.holidays.filter((h) => h.date !== date), { date, name }] }), setHol('')); }}>
          <label className="fd"><span>Add a Poya or other holiday</span><input type="date" value={hol} min={now} onChange={(e) => setHol(e.target.value)} /></label><label className="fd"><span>Name</span><input name="name" placeholder="Poya Day" maxLength={40} /></label><button className="bt s" style={{ minHeight: 60 }}>Add holiday</button>
        </form>
        {s.holidays.length > 0 && <div className="chips" style={{ marginTop: 8 }}>{s.holidays.map((h) => <button type="button" key={h.date} className="bt s" onClick={() => set({ holidays: s.holidays.filter((x) => x !== h) })}>{h.name}, {fmt(h.date)} <Icon0 /></button>)}</div>}
        <p className="sm" style={{ marginTop: 8 }}>Poya and religious holidays move every year. Add them from the official list so the dates are right.</p>
      </section>
    </div>
  );
}
const Icon0 = () => <svg className="i" viewBox="0 0 24 24" aria-label="Remove"><path d="M6 6l12 12M18 6 6 18" /></svg>;
