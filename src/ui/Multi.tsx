import { useDeferredValue, useMemo, useState } from 'react';
import { airline } from '../lib/airlines.ts';
import { AIRPORTS, city } from '../lib/airports.ts';
import { add, clock, fmt, length, nights, today } from '../lib/dates.ts';
import { offers, scoreOf, troubles, type Offer } from '../lib/engine.ts';
import { legText } from '../lib/files.ts';
import { googleFlights, kayak, official, whatsapp } from '../lib/links.ts';
import { bagFee, GOALS, MAX_STOPS, monthsNeeded, solve, type Plan, type Route, type Stop } from '../lib/multi.ts';
import { version } from '../lib/store.ts';
import { arc, at, bagText, CabinField, Check, CityPicker, DateField, Estimate, Field, Icon, Land, Seg, Stepper, Tile, Travellers, useMode, useNeeds } from './bits.tsx';
import { Transit } from './Flight.tsx';
import { copy, get, money, set, toast, useApp } from './state.ts';

export function RouteMap({ route, typed, start }: { route: Route; typed: Route | null; start: string }) {
  const codes = [start, ...route.legs.map((l) => l.to)], stops = [...new Set(codes)], ratio = 760 / 320;
  const pts = stops.map(at), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const w = Math.max((Math.max(...xs) - Math.min(...xs)) * 1.35, (Math.max(...ys) - Math.min(...ys)) * 1.7 * ratio, 40), h = w / ratio;
  const x = (Math.max(...xs) + Math.min(...xs)) / 2 - w / 2, y = (Math.max(...ys) + Math.min(...ys)) / 2 - h / 2, u = w / 760;
  return (
    <div className="mp">
      <svg viewBox={[x, y, w, h].map((n) => n.toFixed(2)).join(' ')} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`Map: ${codes.map(city).join(', ')}`}>
        <Land />
        {typed && typed.id !== route.id && typed.legs.map((l) => <path key={l.from + l.to} d={arc(l.from, l.to)} fill="none" stroke="var(--ink)" strokeOpacity=".45" strokeWidth={1.6 * u} strokeDasharray={5 * u} />)}
        {route.legs.map((l) => <path key={l.from + l.to} d={arc(l.from, l.to)} fill="none" stroke="var(--b)" strokeWidth={4 * u} strokeLinecap="round" />)}
        {stops.map((c, i) => {
          const [p, q] = pts[i], low = pts.some((o, j) => j !== i && Math.abs(o[0] - p) < 66 * u && o[1] < q && q - o[1] < 48 * u), n = codes.indexOf(c), t = n > 0 ? `${n}. ${c}` : c, bw = (n > 0 ? 66 : 48) * u, ty = low ? q + 11 * u : q - 35 * u;
          return <g key={c}><circle cx={p} cy={q} r={6 * u} fill="#fff" stroke="#0a2336" strokeWidth={2.6 * u} /><rect x={p - bw / 2} y={ty} width={bw} height={24 * u} rx={7 * u} fill="#0a2336" /><text x={p} y={ty + 17 * u} fontSize={15 * u} fontWeight="700" fill="#fff" textAnchor="middle" fontFamily="Gabarito, sans-serif">{t}</text></g>;
        })}
      </svg>
    </div>
  );
}

function StopRow({ stop, i, plan, visit }: { stop: Stop; i: number; plan: Plan; visit?: { arrive: string; leave: string } }) {
  const put = (x: Partial<Stop>) => set({ plan: { ...plan, stops: plan.stops.map((s, j) => (j === i ? { ...s, ...x } : s)) } });
  const move = (d: number) => {
    const stops = [...plan.stops];
    [stops[i], stops[i + d]] = [stops[i + d], stops[i]];
    set({ plan: { ...plan, stops } });
  };
  const toDates = () => {
    const a = visit?.arrive ?? add(plan.dep, plan.stops.slice(0, i).reduce((t, s) => t + s.n, 0));
    put({ mode: 'dates', a, b: visit?.leave ?? add(a, stop.n) });
  };
  return (
    <li className="ct">
      <div className="hd">
        <CityPicker label={`City ${i + 1}`} value={stop.c} not={plan.stops.filter((_, j) => j !== i).map((s) => s.c).concat(plan.start)} onChange={(c) => put({ c })} />
        <button type="button" className="ib" aria-label={`Move ${city(stop.c)} up`} disabled={!i} onClick={() => move(-1)}><Icon n="up" /></button>
        <button type="button" className="ib" aria-label={`Remove ${city(stop.c)}`} onClick={() => set({ plan: { ...plan, stops: plan.stops.filter((_, j) => j !== i) } })}><Icon n="x" /></button>
      </div>
      <div className="ln2">
        <Seg label={`How to plan ${city(stop.c)}`} value={stop.mode} options={[['nights', 'Nights'], ['dates', 'Exact dates']]} onChange={(m) => (m === stop.mode ? null : m === 'dates' ? toDates() : put({ mode: 'nights', n: Math.max(1, nights(stop.a, stop.b)) }))} />
        {stop.mode === 'nights' ? <Stepper label={`Nights in ${city(stop.c)}`} value={stop.n} max={30} unit="night" onChange={(n) => put({ n })} /> : <span className="sm">{nights(stop.a, stop.b)} nights</span>}
        {stop.mode === 'dates' && <div className="two"><DateField label="Arrive" value={stop.a} min={plan.dep < today() ? today() : plan.dep} onChange={(a) => put({ a, b: stop.b <= a ? add(a, Math.max(1, nights(stop.a, stop.b))) : stop.b })} /><DateField label="Leave" value={stop.b} min={add(stop.a, 1)} onChange={(b) => put({ b })} /></div>}
      </div>
    </li>
  );
}

const routeText = (r: Route, start: string) => [start, ...r.legs.map((l) => l.to)].map(city).join(', ');
/** Applies flights the person picked by hand. */
const withPicks = (r: Route, picks: Record<string, Offer>): Route => {
  const legs = r.legs.map((l) => ({ ...l, offer: picks[l.from + l.to + l.date] ?? l.offer })), sum = (f: (o: Offer) => number) => legs.reduce((t, l) => t + f(l.offer), 0);
  const price = sum((o) => o.price), dur = sum((o) => o.dur), stops = sum((o) => o.stops);
  return { ...r, legs, price, dur, stops, withBag: price + sum(bagFee), troubles: sum((o) => troubles(o).length), score: scoreOf(price, dur, stops), estimated: legs.filter((l) => l.offer.src === 'estimate').length };
};

export function Multi() {
  const s = useApp(), { plan, goal, q } = s, now = today(), mode = useMode(), pax = q.pax;
  const [picks, setPicks] = useState<Record<string, Offer>>({}), [open, setOpen] = useState(''), [order, setOrder] = useState<string | null>(null);
  const busy = useNeeds(monthsNeeded(plan).map((n) => ({ ...n, way: 'ow' as const })));
  const late = useDeferredValue(plan), v = version();
  const a = useMemo(() => solve(late, q.cabin, now), [late, q.cabin, now, v]);
  const chosen = a.options.find((o) => o.goal === goal) ?? a.options[0], base = (order && a.orders.find((r) => r.id === order)) || chosen?.route, typed = a.options.find((o) => o.goal === 'mine')?.route ?? null;
  const r = base && withPicks(base, picks), changed = !!r && r.legs.some((l) => picks[l.from + l.to + l.date]);
  const bags = !order && chosen?.goal === 'bag' && !!r && r.withBag > r.price, shownPrice = r ? (bags ? r.withBag : r.price) : 0;
  const put = (x: Partial<Plan>) => (setOrder(null), set({ plan: { ...plan, ...x } }));
  const used = [plan.start, ...plan.stops.map((x) => x.c)];
  const visitOf = (c: string) => base?.visits.find((x) => x.c === c);
  const every = (m: Stop['mode']) => put({ stops: plan.stops.map((x) => { if (x.mode === m) return x; const w = visitOf(x.c); return m === 'nights' ? { ...x, mode: m, n: Math.max(1, nights(x.a, x.b)) } : { ...x, mode: m, a: w?.arrive ?? plan.dep, b: w?.leave ?? add(plan.dep, x.n) }; }) });
  const save = typed && r ? typed.price - r.price : 0;

  return (
    <div className="wrap">
      <section className="sec" style={{ marginTop: 26 }}><h1>Multi-city trip</h1><p className="mute">Add your cities, by nights or by exact dates. FlightFare tries every order.</p></section>
      <div className="mu">
        <div className="form">
          <div className="two"><CityPicker label="Start from" value={plan.start} not={plan.stops.map((x) => x.c)} homeStar onChange={(start) => put({ start })} /><DateField label="Leave on" value={plan.dep} onChange={(dep) => put({ dep })} /></div>
          <div className="ck" style={{ justifyContent: 'space-between', flexWrap: 'wrap', cursor: 'default' }}><b>Cities</b><span style={{ display: 'flex', gap: 8 }}><button type="button" className="bt s" onClick={() => every('nights')}>All by nights</button><button type="button" className="bt s" disabled={!base} onClick={() => every('dates')}>All by dates</button></span></div>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>{plan.stops.map((x, i) => <StopRow key={i} stop={x} i={i} plan={plan} visit={visitOf(x.c)} />)}</ol>
          {plan.stops.length < MAX_STOPS ? <button type="button" className="bt s" onClick={() => put({ stops: [...plan.stops, { c: ['SIN', 'BKK', 'KUL', 'DPS', 'HKG', 'DXB', 'NRT', 'MLE', 'IST', 'MAA'].find((c) => !used.includes(c)) ?? AIRPORTS.find((x) => !used.includes(x.code))!.code, mode: 'nights', n: 2, a: '', b: '' }] })}><Icon n="plus" />Add a city</button> : <p className="sm">Six cities is the most for one trip.</p>}
          <div className="two">
            <Field label="Finish in"><select value={plan.end} onChange={(e) => put({ end: e.target.value })}><option value="start">{city(plan.start)} (start)</option><option value="last">My last city</option>{AIRPORTS.filter((x) => !used.includes(x.code)).map((x) => <option key={x.code} value={x.code}>{x.city}</option>)}</select></Field>
            <Field label="First flight can move"><select value={plan.flex} onChange={(e) => put({ flex: +e.target.value })}><option value="0">No, exact date</option><option value="1">1 day either way</option><option value="2">2 days either way</option><option value="3">3 days either way</option></select></Field>
          </div>
          <Check on={!!plan.by} set={(on) => put({ by: on ? add(plan.dep, plan.stops.reduce((t, x) => t + (x.mode === 'dates' ? nights(x.a, x.b) : x.n), 0) + 1) : '' })}>I must be back by a date</Check>
          {plan.by && <DateField label="Back by" value={plan.by} min={plan.dep} onChange={(by) => put({ by })} />}
          <div className="two"><Travellers /><CabinField /></div>
        </div>

        <div aria-live="polite">
          {busy && <p className="note" style={{ marginBottom: 12 }}>Checking prices for every leg…</p>}
          {a.problem && <p className="note w">{a.problem}</p>}
          {a.options.length > 0 && r && (
            <>
              <div className="gs">{a.options.map((o) => <button type="button" key={o.goal} aria-pressed={!order && o.goal === chosen?.goal} title={GOALS[o.goal][1]} onClick={() => (setOrder(null), setPicks({}), set({ goal: o.goal }))}><b>{GOALS[o.goal][0]}</b><span className="n">{money(s, (o.goal === 'bag' ? o.route.withBag : o.route.price) * pax)}</span><small>{length(o.route.dur)}, {o.route.stops ? `${o.route.stops} stop${o.route.stops > 1 ? 's' : ''}` : 'all nonstop'}</small></button>)}</div>
              <RouteMap route={r} typed={typed} start={plan.start} />
              <header style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 18px', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}><h2>{routeText(r, plan.start)}</h2><span className="n" style={{ fontSize: 30 }}>{money(s, shownPrice * pax)}</span></header>
              <p className="mute">{bags ? `Includes about ${money(s, (r!.withBag - r!.price) * pax)} for checked bags. ` : ''}{changed ? 'With the flights you picked. ' : order ? 'The lowest price for this order. ' : `${GOALS[chosen!.goal][1]}. `}{save > 0 ? `${money(s, save * pax)} less than your own order.` : ''} {a.compared.toLocaleString('en-US')} route{a.compared > 1 ? 's' : ''} compared.{r.late ? ` Leaves ${r.late} day${r.late > 1 ? 's' : ''} later to meet your fixed dates.` : ''}</p>
              {mode === 'live' && r.estimated > 0 && <p className="note w" style={{ marginTop: 10 }}>{r.estimated} of {r.legs.length} flights had no recent price, so {r.estimated > 1 ? 'those are' : 'that one is'} estimated. Use Check live before you decide.</p>}
              <div style={{ marginTop: 14 }}>
                {r.legs.map((l, i) => {
                  const o = l.offer, id = l.from + l.to + l.date, w = r.visits[i], site = airline(o.k).site, bad = troubles(o);
                  return (
                    <div className="leg" key={id}>
                      <div className="lr"><Tile k={o.k} /><span><b>{city(l.from)} to {city(l.to)}</b> <Estimate src={o.src} /><small>{fmt(l.date)}, {clock(o.dep)}, {length(o.dur)}, {o.stops ? `1 stop${o.via ? ` in ${city(o.via)}` : ''}` : 'nonstop'}. {airline(o.k).name}, {bagText(o).toLowerCase()}{bad.length ? `. ${bad.join('. ')}` : ''}</small></span><span className="n">{money(s, o.price * pax)}</span></div>
                      <div className="ac">
                        {site && <a className="bt s" href={official(site)} target="_blank" rel="noopener">Official site</a>}
                        <a className="bt s" href={googleFlights({ from: l.from, to: l.to, dep: l.date, ret: null, pax, cabin: q.cabin })} target="_blank" rel="noopener">Check live</a>
                        <button type="button" className="bt s" aria-expanded={open === id} onClick={() => setOpen(open === id ? '' : id)}>Other flights</button>
                      </div>
                      {open === id && <div className="alt">{offers(l.from, l.to, l.date, q.cabin).slice(0, 7).map((x, j) => <button type="button" key={j} aria-pressed={x === o} onClick={() => (setPicks({ ...picks, [id]: x }), setOpen(''))}><span>{airline(x.k).name}, {clock(x.dep)}, {length(x.dur)}, {x.stops ? `1 stop${x.via ? ` in ${city(x.via)}` : ''}` : 'nonstop'}</span><span className="n">{money(s, x.price * pax)}</span></button>)}</div>}
                      {o.via && <div className="stay" style={{ background: 'none', padding: 0 }}><Transit code={o.via} separate={false} /></div>}
                      {w && <p className="stay"><b>{city(w.c)}</b>, {fmt(w.arrive)} to {fmt(w.leave)}, {w.nights} night{w.nights > 1 ? 's' : ''}{w.extra ? ` (${w.extra} added to fit your fixed dates)` : ''}</p>}
                    </div>
                  );
                })}
              </div>
              <div className="row">
                <a className="bt" href={kayak(r.legs, null, pax, q.cabin)} target="_blank" rel="noopener">Open the whole route on KAYAK</a>
                <a className="bt s" style={{ minHeight: 48 }} href={whatsapp(`${routeText(r, plan.start)}, about ${money(s, r.price * pax)}${mode === 'sample' ? ' (sample fare)' : ''}\n${r.legs.map((l) => legText(l.offer)).join('\n')}`)} target="_blank" rel="noopener"><Icon n="share" />WhatsApp</a>
                <button type="button" className="bt s" style={{ minHeight: 48 }} onClick={() => copy(r.legs.map((l) => legText(l.offer)).join('\n'), 'Route copied')}>Copy route</button>
              </div>
              {a.orders.length > 1 && <details className="more"><summary>Compare {a.orders.length} orders of these cities</summary><table className="tb"><thead><tr><th>Order</th><th>Travel time</th><th>Price</th><th></th></tr></thead><tbody>{a.orders.slice(0, 12).map((x) => <tr key={x.id}><td>{x.visits.map((w) => city(w.c)).join(', ')}</td><td>{length(x.dur)}</td><td><b>{money(s, x.price * pax)}</b></td><td><button type="button" className="bt s" aria-pressed={order === x.id} onClick={() => (setPicks({}), setOrder(x.id), toast('Showing this order'))}>Show</button></td></tr>)}</tbody></table></details>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
export const openMulti = (plan: Partial<Plan>) => set({ plan: { ...get().plan, ...plan } });
