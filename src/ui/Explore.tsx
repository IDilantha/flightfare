import { useEffect, useMemo, useRef } from 'react';
import { AIRPORTS, city, type Region } from '../lib/airports.ts';
import { add, addMonth, fmt, monthName, monthOf, today } from '../lib/dates.ts';
import { cheapestInMonth, type Trip } from '../lib/engine.ts';
import { version } from '../lib/store.ts';
import { arc, at, Check, CityPicker, Field, Land, px, py, Seg, Stepper, useNeeds } from './bits.tsx';
import { openTrip, PriceRow } from './Search.tsx';
import { money, set, short, useApp } from './state.ts';

/** Map windows: west edge, north edge and width in degrees. The shape is always 1000 to 600. */
const VIEWS: Record<string, { box: [number, number, number]; regions: Region[] }> = {
  Asia: { box: [60, 45, 96], regions: ['Sri Lanka', 'India', 'South Asia', 'South-East Asia', 'East Asia'] },
  'Middle East and Africa': { box: [18, 48, 92], regions: ['Sri Lanka', 'India', 'Middle East', 'Africa'] },
  Europe: { box: [-20, 64, 108], regions: ['Sri Lanka', 'Europe', 'Middle East'] },
  World: { box: [-130, 78, 310], regions: ['Sri Lanka', 'India', 'South Asia', 'South-East Asia', 'East Asia', 'Middle East', 'Europe', 'Africa', 'Oceania', 'North America'] },
};
interface Pin { c: string; x: number; y: number; px: number; py: number; dot: boolean }
/**
 * Places price labels in order, cheapest first. A label may sit right on its city or just beside it.
 * When there is no free spot the city becomes a dot, so no label ever drifts to the wrong place.
 */
function label(items: { c: string; x: number; y: number }[]): Pin[] {
  const w = 8.6, h = 6, done: Pin[] = [];
  const spots = [[0, 0], [0, -h], [0, h], [w * 0.62, 0], [-w * 0.62, 0], [w * 0.55, -h], [-w * 0.55, -h], [w * 0.55, h], [-w * 0.55, h]];
  for (const i of items) {
    const free = spots.map(([a, b]) => ({ px: i.x + a, py: i.y + b })).find((q) => q.px > w / 2 && q.px < 100 - w / 2 && q.py > h / 2 && q.py < 100 - h / 2 && !done.some((d) => !d.dot && Math.abs(d.px - q.px) < w && Math.abs(d.py - q.py) < h));
    done.push(free ? { ...i, ...free, dot: false } : { ...i, px: i.x, py: i.y, dot: true });
  }
  return done;
}

export function Explore() {
  const s = useApp(), { ex, home } = s, now = today(), v = version(), sc = useRef<HTMLDivElement>(null);
  const put = (x: Partial<typeof ex>) => set({ ex: { ...ex, ...x } });
  const view = VIEWS[ex.view] ?? VIEWS.Asia, [lon, lat, deg] = view.box, x0 = px(lon), y0 = py(lat), w = deg / 0.36, h = w * 0.6;
  const busy = useNeeds([{ from: home, to: 'ANY', month: ex.month, way: 'rt' }]);
  const all = useMemo(() => AIRPORTS.filter((a) => a.code !== home && view.regions.includes(a.region)).map((a) => cheapestInMonth(home, a.code, ex.month, ex.stay, ex.stay, add(now, 1), 'E', (t) => !ex.direct || !t.stops)).filter((t): t is Trip => !!t).sort((a, b) => a.price - b.price), [home, ex.month, ex.stay, ex.direct, ex.view, v, now]);
  const list = all.filter((t) => t.price <= ex.budget);
  const place = (c: string) => { const [x, y] = at(c); return { c, x: ((x - x0) / w) * 100, y: ((y - y0) / h) * 100 }; };
  const pins = label([place(home), ...list.map((t) => place(t.legs[0].to))].filter((p) => p.x > 0 && p.x < 100 && p.y > 0 && p.y < 100));
  const homeX = place(home).x;
  useEffect(() => void (sc.current && (sc.current.scrollLeft = (sc.current.scrollWidth * homeX) / 100 - sc.current.clientWidth / 2)), [ex.view, home]);
  const byCode = new Map(list.map((t) => [t.legs[0].to, t]));
  return (
    <div className="wrap">
      <section className="sec" style={{ marginTop: 26 }}><h1>Where can you go from {city(home)}?</h1></section>
      <div className="g4" style={{ marginTop: 14 }}>
        <CityPicker label="Home city" value={home} onChange={(home) => set({ home })} />
        <Field label="Month"><select value={ex.month} onChange={(e) => put({ month: e.target.value })}>{Array.from({ length: 11 }, (_, i) => addMonth(monthOf(now), i)).map((m) => <option key={m} value={m}>{monthName(m)}</option>)}</select></Field>
        <label className="fd"><span>Budget for a return: <b style={{ color: 'var(--ink)' }}>{money(s, ex.budget)}</b></span><input type="range" min="20000" max="600000" step="5000" value={ex.budget} onChange={(e) => put({ budget: +e.target.value })} /></label>
        <div style={{ display: 'grid', alignContent: 'center' }}><Stepper label="Length of stay" value={ex.stay} max={21} unit="night" onChange={(stay) => put({ stay })} /></div>
      </div>
      <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between' }}><div className="chips"><Seg label="Map area" value={ex.view} options={Object.keys(VIEWS).map((k) => [k, k] as const)} onChange={(view) => put({ view })} /></div><Check on={ex.direct} set={(direct) => put({ direct })}>Nonstop flights only</Check></div>
      {busy && <p className="mute">Checking prices…</p>}
      <div className="ex">
        <div className="sc" ref={sc}><div className="em">
          <svg viewBox={`${x0} ${y0} ${w} ${h}`} aria-hidden="true"><Land />{list.map((t, i) => <path key={t.id} d={arc(home, t.legs[0].to)} fill="none" stroke={i ? 'var(--ink)' : 'var(--b)'} strokeOpacity={i ? 0.3 : 1} strokeWidth={(i ? 1 : 3) * (w / 850)} />)}</svg>
          {pins.map((p) => { const t = byCode.get(p.c), st = { left: `${p.px}%`, top: `${p.py}%` }; if (t && p.dot) return <button type="button" key={p.c} className="pin dot" style={st} title={`${city(p.c)}, ${money(s, t.price)}`} aria-label={`${city(p.c)}, ${money(s, t.price)}`} onClick={() => openTrip(t)} />; return t ? <button type="button" key={p.c} className={`pin${t === list[0] ? ' lo' : ''}`} style={st} title={`${city(p.c)}, ${fmt(t.legs[0].date)}`} aria-label={`${city(p.c)}, ${money(s, t.price)}`} onClick={() => openTrip(t)}>{p.c} {short(s, t.price)}</button> : <span key={p.c} className="pin me" style={st}>{p.c}</span>; })}
        </div></div>
        <div className="dl">{list.map((t) => <PriceRow key={t.legs[0].to} t={t} />)}{!list.length && <p style={{ padding: '14px 0' }}>{all.length ? `The lowest fare here is ${money(s, all[0].price)}. Raise the budget to see it.` : 'No fares in this month. Pick a later one.'}</p>}</div>
      </div>
    </div>
  );
}
