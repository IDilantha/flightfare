import { useMemo, useState } from 'react';
import { airline, AIRLINES, allAirlines } from '../lib/airlines.ts';
import { city, REGIONS, type Region } from '../lib/airports.ts';
import { add, addMonth, fmt, monthName, monthOf, today } from '../lib/dates.ts';
import { bestPer, findDeals, type CardOffer, type Deal } from '../lib/deals.ts';
import { official, officialOffers } from '../lib/links.ts';
import { version } from '../lib/store.ts';
import { Check, CityPicker, Field, Seg, Stepper, Tile, useMode, useNeeds } from './bits.tsx';
import { openTrip } from './Search.tsx';
import { money, rateOf, RATES, set, toast, useApp } from './state.ts';

export function DealCard({ d }: { d: Deal }) {
  const s = useApp(), a = airline(d.trip.legs[0].k);
  return (
    <article className="dc">
      <div className="ofx"><span className="n">{Math.round(d.off * 100)}%</span>off</div>
      <div className="in">
        <b>{city(d.from)} to {city(d.to)}</b>
        <span><span className="n">{money(s, d.trip.price)}</span> <s>{money(s, d.usual)}</s></span>
        <small>{a.name}, {fmt(d.dep)}{d.ret ? ` to ${fmt(d.ret)}` : ', one way'}, {d.trip.stops ? 'with a stop' : 'nonstop'}</small>
        <div className="ac"><button type="button" className="bt s" onClick={() => openTrip(d.trip)}>See flights</button>{a.site && <a className="bt s" href={official(a.site)} target="_blank" rel="noopener">Official site</a>}</div>
      </div>
    </article>
  );
}

const TABS = [['top', 'Biggest discounts'], ['airline', 'By airline'], ['soon', 'Last minute'], ['cards', 'My card offers'], ['sites', 'Airline offer pages']] as const;

function Cards() {
  const s = useApp(), now = today(), cur = RATES[s.cur][0].trim(), blank = { name: '', pct: '', max: '', min: '', until: '', airline: '', code: '' };
  const [f, setF] = useState(blank), up = (k: keyof typeof blank) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const lkr = (v: string) => Math.max(0, Math.round((parseFloat(v.replace(/[^\d.]/g, '')) || 0) * rateOf(s)));
  const save = () => {
    const pct = parseFloat(f.pct);
    if (!f.name.trim() || !(pct > 0 && pct <= 100)) return toast('Add a name and a discount between 1 and 100%');
    set({ cards: [...s.cards, { id: `${now}-${s.cards.length}-${f.name}`, name: f.name.trim().slice(0, 50), pct, max: lkr(f.max), min: lkr(f.min), until: f.until, airline: f.airline, code: f.code.trim().slice(0, 30) }] });
    setF(blank);
    toast('Offer saved. It now shows on every flight it fits');
  };
  const row = (c: CardOffer) => (
    <article className="dc" key={c.id} style={c.until && c.until < now ? { opacity: 0.55 } : undefined}>
      <div className="ofx"><span className="n">{c.pct}%</span>off</div>
      <div className="in"><b>{c.name}</b><small>{c.airline ? airline(c.airline).name : 'Any airline'}{c.max ? `, up to ${money(s, c.max)}` : ''}{c.min ? `, on ${money(s, c.min)} or more` : ''}{c.until ? `, ${c.until < now ? 'ended' : 'until'} ${fmt(c.until)}` : ''}{c.code ? `. Code ${c.code}` : ''}</small><div className="ac"><button type="button" className="bt s" onClick={() => set({ cards: s.cards.filter((x) => x.id !== c.id) })}>Remove</button></div></div>
    </article>
  );
  return (
    <>
      <p className="mute" style={{ marginBottom: 14, maxWidth: '70ch' }}>Add the travel offers from your bank cards or promo codes. FlightFare applies the best one to each flight and shows the price after it. Offers stay in this browser. Never type a card number.</p>
      {s.cards.length > 0 && <div className="dg" style={{ marginBottom: 20 }}>{s.cards.map(row)}</div>}
      <form className="of" onSubmit={(e) => (e.preventDefault(), save())}>
        <Field label="Card or code name"><input value={f.name} onChange={up('name')} placeholder="My bank Visa" maxLength={50} /></Field><Field label="Discount (%)"><input inputMode="decimal" value={f.pct} onChange={up('pct')} placeholder="15" /></Field><Field label={`Most it takes off (${cur})`}><input inputMode="decimal" value={f.max} onChange={up('max')} placeholder="No limit" /></Field><Field label={`Smallest booking (${cur})`}><input inputMode="decimal" value={f.min} onChange={up('min')} placeholder="Any" /></Field>
        <Field label="Last day"><input type="date" value={f.until} min={now} onChange={up('until')} /></Field><Field label="Airline"><select value={f.airline} onChange={up('airline')}><option value="">Any airline</option>{allAirlines().map((a) => <option key={a.code} value={a.code}>{a.name}</option>)}</select></Field><Field label="Promo code"><input value={f.code} onChange={up('code')} placeholder="If any" maxLength={30} /></Field><button className="bt" style={{ minHeight: 60 }}>Save offer</button>
      </form>
    </>
  );
}

export function Discounts() {
  const s = useApp(), { dis: d, home } = s, now = today(), v = version(), mode = useMode();
  const put = (x: Partial<typeof d>) => set({ dis: { ...d, ...x } });
  const soon = d.tab === 'soon', when = soon ? 'soon' : d.when, months = soon ? [...new Set([monthOf(add(now, 1)), monthOf(add(now, 14))])] : [d.when];
  const busy = useNeeds(months.map((month) => ({ from: home, to: 'ANY', month, way: d.oneWay ? ('ow' as const) : ('rt' as const) })));
  const all = useMemo(() => (d.tab === 'cards' || d.tab === 'sites' ? [] : findDeals({ from: home, when, stay: d.stay, oneWay: d.oneWay, region: d.region as Region | 'All', direct: d.direct, airline: d.airline || undefined }, now)), [home, when, d, v, now]);
  const list = d.tab === 'airline' ? bestPer(all, (x) => x.trip.legs[0].k) : bestPer(all, (x) => x.to), prices = !['cards', 'sites'].includes(d.tab);
  return (
    <div className="wrap">
      <section className="sec" style={{ marginTop: 26 }}><h1>Discounts</h1><p className="mute">Fares from {city(home)} that are well below what the same airline usually charges on that route</p></section>
      <div className="chips" style={{ margin: '14px 0' }}><Seg label="Discount type" value={d.tab as (typeof TABS)[number][0]} options={TABS} onChange={(tab) => put({ tab })} /></div>
      {prices && (
        <>
          <div className="g4">
            <CityPicker label="Home city" value={home} onChange={(home) => set({ home })} />
            {soon ? <div className="fd"><span>Leaving</span><b style={{ lineHeight: '28px' }}>{fmt(add(now, 1), false)} to {fmt(add(now, 14), false)}</b></div> : <Field label="Month"><select value={d.when} onChange={(e) => put({ when: e.target.value })}>{Array.from({ length: 11 }, (_, i) => addMonth(monthOf(now), i)).map((m) => <option key={m} value={m}>{monthName(m)}</option>)}</select></Field>}
            <Field label="Going to"><select value={d.region} onChange={(e) => put({ region: e.target.value })}><option value="All">Anywhere</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
            <Field label="Airline"><select value={d.airline} onChange={(e) => put({ airline: e.target.value })}><option value="">All airlines</option>{[...AIRLINES].sort((a, b) => a.name.localeCompare(b.name)).map((a) => <option key={a.code} value={a.code}>{a.name}</option>)}</select></Field>
          </div>
          <div className="row" style={{ alignItems: 'center', gap: 18, marginBottom: 18 }}><Seg label="Trip type" value={d.oneWay ? 'one' : 'ret'} options={[['ret', 'Return'], ['one', 'One way']]} onChange={(x) => put({ oneWay: x === 'one' })} />{!d.oneWay && <Stepper label="Length of stay" value={d.stay} max={21} unit="night" onChange={(stay) => put({ stay })} />}<Check on={d.direct} set={(direct) => put({ direct })}>Nonstop only</Check></div>
          {busy && <p className="mute" style={{ marginBottom: 10 }}>Checking prices…</p>}
          <div className="dg">{list.slice(0, 24).map((x) => <DealCard key={x.trip.id} d={x} />)}</div>
          {!list.length && !busy && <p className="note">No fare is 5% or more below usual for this choice. Try another month, or remove a filter.</p>}
          <p className="sm" style={{ marginTop: 16 }}>{mode === 'live' ? 'Usual means the middle price seen on that route for the month.' : 'Sample discounts, to show how this page works. Real ones appear once a price feed is connected. For today\u2019s real offers, open Airline offer pages.'}</p>
        </>
      )}
      {d.tab === 'cards' && <Cards />}
      {d.tab === 'sites' && <><p className="mute" style={{ marginBottom: 10 }}>Go straight to an airline's official website, or search it for current offers.</p><ul className="air">{allAirlines().map((a) => <li key={a.code}><Tile k={a.code} /><a href={official(a.site!)} target="_blank" rel="noopener">{a.name}<small>{a.site}</small></a><a className="bt s" href={officialOffers(a.site!)} target="_blank" rel="noopener">Find offers</a></li>)}</ul></>}
    </div>
  );
}
