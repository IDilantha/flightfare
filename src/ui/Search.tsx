import { useMemo, useState } from 'react';
import { city } from '../lib/airports.ts';
import { ask, type Asked } from '../lib/ask.ts';
import { add, addMonth, fmt, monthName, monthOf, nights, today } from '../lib/dates.ts';
import { bestPer, findDeals } from '../lib/deals.ts';
import { cheapestInMonth, type Trip } from '../lib/engine.ts';
import { version } from '../lib/store.ts';
import { CabinField, CityPicker, DateField, Estimate, Icon, Land, Seg, Stepper, Travellers, useMode, useNeeds } from './bits.tsx';
import { DealCard } from './Discounts.tsx';
import { get, go, money, search, set, toast, useApp } from './state.ts';

const POPULAR = ['MAA', 'MLE', 'BLR', 'COK', 'SIN', 'KUL', 'BKK', 'HKT', 'DPS', 'DEL', 'BOM', 'DXB', 'DOH', 'HKG', 'KTM', 'HAN', 'IST', 'NRT', 'ICN', 'LHR', 'CDG', 'MEL', 'SYD', 'CMB'];
export const openTrip = (t: Trip, pax = get().q.pax) => {
  const [a, b] = t.legs;
  search({ trip: b ? 'ret' : 'one', from: a.from, to: a.to, dep: a.date, ...(b ? { ret: b.date } : {}), pax }, 'low');
};

export function PriceRow({ t }: { t: Trip }) {
  const s = useApp(), [a, b] = t.legs;
  return (
    <button type="button" onClick={() => openTrip(t)}>
      <span className="cd">{a.to}</span>
      <span><b>{city(a.to)}</b> <Estimate src={t.src} /><small>{fmt(a.date)}{b ? ` to ${fmt(b.date)}` : ', one way'}</small></span>
      <span className="n">{money(s, t.price)}</span>
    </button>
  );
}

function Suggestions({ a }: { a: Asked }) {
  const s = useApp(), from = a.from ?? s.home, now = today();
  const busy = useNeeds([{ from, to: 'ANY', month: a.month, way: 'rt' }]);
  const list = useMemo(
    () => a.to.filter((c) => c !== from).map((c) => cheapestInMonth(from, c, a.month, a.stay, a.stay, add(now, 1), a.cabin ?? 'E', (t) => !a.direct || !t.stops)).filter((t): t is Trip => !!t && (!a.budget || t.price <= a.budget)).sort((x, y) => x.price - y.price).slice(0, 6),
    [a, from, version()],
  );
  return (
    <div className="box" style={{ marginTop: 12 }} aria-live="polite">
      <p><b>{monthName(a.month)}</b>, {a.words.join(', ')}{a.budget ? `, up to ${money(s, a.budget)}` : ''}, from {city(from)}</p>
      {busy ? <p className="mute">Checking prices…</p> : list.length ? <div className="dl" style={{ marginTop: 8 }}>{list.map((t) => <PriceRow key={t.id} t={t} />)}</div> : <p className="mute">Nothing fits that budget. Try a higher amount or another month.</p>}
    </div>
  );
}

export function Search() {
  const s = useApp(), { q } = s, now = today(), months = Array.from({ length: 7 }, (_, i) => addMonth(monthOf(now), i));
  const [text, setText] = useState(s.asked), [asked, setAsked] = useState<Asked | null>(null), [month, setMonth] = useState(addMonth(monthOf(now), 1)), [stay, setStay] = useState(5);
  const mode = useMode();
  const put = (x: Partial<typeof q>) => set({ q: { ...q, ...x } });

  const run = () => {
    const a = ask(text, now);
    set({ asked: text });
    if (!text.trim()) return toast('Type a trip first, such as "Bangkok in March for 5 nights"');
    const from = a.from ?? s.home;
    if (a.to.length > 1 && !a.theme) {
      set((x) => ({ plan: { ...x.plan, start: from, dep: a.date ?? add(`${a.month}-01`, 10) , stops: a.to.slice(0, 6).map((c) => ({ c, mode: 'nights', n: Math.max(1, Math.round(a.stay / a.to.length)), a: '', b: '' })) }, goal: 'best', q: { ...x.q, pax: a.pax ?? x.q.pax, cabin: a.cabin ?? x.q.cabin } }));
      return go('multi');
    }
    if (a.to.length === 1 && a.date) return search({ trip: a.oneWay ? 'one' : 'ret', from, to: a.to[0], dep: a.date, ret: add(a.date, a.stay), pax: a.pax ?? q.pax, cabin: a.cabin ?? 'E' });
    if (a.pax) put({ pax: a.pax });
    setAsked({ ...a, to: a.to.length ? a.to : POPULAR });
  };

  const waiting = useNeeds([{ from: s.home, to: 'ANY', month, way: 'rt' }]);
  const v = version();
  const list = useMemo(() => POPULAR.filter((c) => c !== s.home).map((c) => cheapestInMonth(s.home, c, month, stay, stay, add(now, 1))).filter((t): t is Trip => !!t).sort((a, b) => a.price - b.price).slice(0, 12), [s.home, month, stay, v, now]);
  const deals = useMemo(() => bestPer(findDeals({ from: s.home, when: month, stay }, now), (d) => d.to).slice(0, 3), [s.home, month, stay, v, now]);

  return (
    <>
      <div className="sky">
        <svg viewBox="560 90 340 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><Land /></svg>
        <div className="wrap">
          <h1>Find the lowest fare</h1>
          <form className="box" onSubmit={(e) => (e.preventDefault(), search({}))}>
            <div style={{ marginBottom: 12 }}><Seg label="Trip type" value={q.trip as string} options={[['ret', 'Return'], ['one', 'One way'], ['multi', 'Multi-city']]} onChange={(x) => (x === 'multi' ? go('multi') : put({ trip: x as 'one' | 'ret' }))} /></div>
            <div className="g4">
              <div style={{ position: 'relative' }}>
                <CityPicker label={q.from === s.home ? 'From (home)' : 'From'} value={q.from} not={[q.to]} homeStar onChange={(from) => put({ from })} />
                <button type="button" className="sw" aria-label="Swap cities" onClick={() => put({ from: q.to, to: q.from })}><Icon n="swap" /></button>
              </div>
              <CityPicker label="To" value={q.to} not={[q.from]} onChange={(to) => put({ to })} />
              <div className="dd">
                <DateField label="Depart" value={q.dep} onChange={(dep) => put({ dep, ret: q.ret <= dep ? add(dep, Math.max(1, nights(q.dep, q.ret))) : q.ret })} />
                {q.trip === 'ret' ? <DateField label="Return" value={q.ret} min={q.dep} onChange={(ret) => put({ ret: ret < q.dep ? q.dep : ret })} /> : <button type="button" className="fd" onClick={() => put({ trip: 'ret' })}><span>Return</span><b className="mute">Add a return</b></button>}
              </div>
            </div>
            <div className="row"><Travellers /><CabinField /><button type="button" className="bt s" onClick={() => go('dates')}><Icon n="dates" />My dates are flexible</button><button className="bt">Search flights</button></div>
          </form>
          <form className="ask" onSubmit={(e) => (e.preventDefault(), run())}>
            <input aria-label="Or describe your trip" placeholder="Or say it your way: 5 nights by the beach in February under Rs 90,000" value={text} onChange={(e) => setText(e.target.value)} />
            <button className="bt">Find it</button>
          </form>
          {asked && <Suggestions a={asked} />}
        </div>
      </div>
      <div className="wrap">
        <section className="sec">
          <header><div><h2>Lowest returns from {city(s.home)}</h2><p>{mode === 'live' ? 'Lowest fares seen in the last days' : 'Sample fares'}, one adult. <a href="#options">Change home city</a></p></div><Stepper label="Length of stay" value={stay} max={21} unit="night" onChange={setStay} /></header>
          <div className="chips" style={{ marginBottom: 10 }}>{months.map((m) => <button type="button" key={m} className="bt s" aria-pressed={m === month} onClick={() => setMonth(m)}>{monthName(m).replace(/ \d+/, m.endsWith('-01') ? ' ' + m.slice(0, 4) : '')}</button>)}</div>
          {waiting && <p className="mute">Checking prices…</p>}
          <div className="dl">{list.map((t) => <PriceRow key={t.legs[0].to} t={t} />)}</div>
          {!list.length && <p className="note">No fares are left in {monthName(month)}. Pick a later month.</p>}
        </section>
        {deals.length > 0 && <section className="sec"><header><div><h2>Biggest discounts right now</h2><p>Compared with what the same airline usually charges</p></div><a className="bt s" href="#discounts">See all discounts</a></header><div className="dg">{deals.map((d) => <DealCard key={d.to + d.trip.id} d={d} />)}</div></section>}
        {s.recent.length > 0 && <section className="sec"><header><h2>Recent searches</h2></header><div className="chips">{s.recent.map((r) => <button type="button" className="bt s" key={r.from + r.to + r.dep + r.ret + r.trip + r.cabin + r.pax} onClick={() => search(r)}>{city(r.from)} to {city(r.to)}, {fmt(r.dep, false)}{r.trip === 'ret' ? ` to ${fmt(r.ret, false)}` : ''}</button>)}</div></section>}
      </div>
    </>
  );
}
