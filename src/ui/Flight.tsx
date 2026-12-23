import { Fragment, useState } from 'react';
import { airline, CABINS } from '../lib/airlines.ts';
import { city } from '../lib/airports.ts';
import { clock, fmt, length, today } from '../lib/dates.ts';
import { bestCard } from '../lib/deals.ts';
import { arrival, troubles, trips, type Offer } from '../lib/engine.ts';
import { calendarFile, legText, moneyManagerCsv, splitMeCsv } from '../lib/files.ts';
import { googleFlights, kayak, official, skyscanner, whatsapp } from '../lib/links.ts';
import { BAG } from '../lib/multi.ts';
import { REVIEWED, transit } from '../lib/visa.ts';
import { bagText, Check, Day, Icon, Tile, useMode } from './bits.tsx';
import { track } from './Results.tsx';
import { copy, go, linkOf, money, rateOf, RATES, saveFile, set, toast, useApp } from './state.ts';

const SEAT = 1800;

export function Transit({ code, separate }: { code: string; separate: boolean }) {
  const { passport } = useApp(), t = transit(code, separate, passport);
  return <div className={`note${t.level === 'visa' ? ' w' : ''}`} style={{ marginTop: 6 }}><b>{t.level === 'visa' ? 'Transit visa' : t.level === 'check' ? 'Check the transit rule' : 'Transit'}:</b> {t.text} <a href={t.link} target="_blank" rel="noopener">Official rule</a></div>;
}

export function LegDetail({ o, title, cabin }: { o: Offer; title: string; cabin: string }) {
  const segs = o.segs ?? [{ from: o.from, to: o.to, dep: o.dep, dur: o.dur }];
  return (
    <>
      <h3>{title}, {fmt(o.date)}, {length(o.dur)}</h3>
      {segs.map((g, i) => {
        const end = arrival({ ...o, ...g });
        return (
          <Fragment key={g.from}>
            {i > 0 && <div className="ly"><b>{length(o.wait ?? 0)} in {city(g.from)}</b><Transit code={g.from} separate={false} /></div>}
            <div className="sg"><p><span className="n">{clock(g.dep)}<Day n={g.dep} /></span>{city(g.from)} ({g.from})</p><p className="md"><Tile k={o.k} /><span>{airline(o.k).name}, {length(g.dur)}<br />{cabin}, {bagText(o)}</span></p><p><span className="n">{clock(end)}<Day n={end} /></span>{city(g.to)} ({g.to})</p></div>
          </Fragment>
        );
      })}
      {!o.segs && o.stops > 0 && <p className="note" style={{ marginTop: 10 }}>{o.stops} change{o.stops > 1 ? 's' : ''} on the way. The booking page shows where, so check the transit visa rule there.</p>}
      {troubles(o).length > 0 && <p className="sm" style={{ marginTop: 8 }}>{troubles(o).join('. ')}.</p>}
    </>
  );
}

export function Flight() {
  const s = useApp(), { q } = s, mode = useMode(), ret = q.trip === 'ret' ? q.ret : null, now = today();
  const t = s.sel ?? trips(q.from, q.to, q.dep, ret, q.cabin)[0];
  const [paid, setPaid] = useState('');
  if (!t) return <div className="wrap"><section className="sec"><h1>No flight chosen</h1><p className="mute">Search first, then open a flight.</p><a className="bt" href="#search">Search flights</a></section></div>;
  const legs = t.legs, ways = legs.length, from = legs[0].from, to = legs[0].to, lines = [...new Set(legs.map((l) => l.k))], back = legs[1]?.date ?? null;
  const noBag = legs.filter((l) => (l.bag ?? airline(l.k).bag) === 0).length, unsure = legs.some((l) => l.bag === null && airline(l.k).bag === null);
  const bag = s.bagFee ? noBag * BAG * q.pax : 0, seat = s.seatFee ? ways * SEAT * q.pax : 0, total = t.price * q.pax + bag + seat, card = bestCard(s.cards, total, lines, now);
  const ask = { from, to, dep: legs[0].date, ret: back, pax: q.pax, cabin: q.cabin };
  const text = `${city(from)} to ${city(to)}, ${fmt(legs[0].date)}${back ? ` to ${fmt(back)}` : ''}, about ${money(s, total)}${q.pax > 1 ? ` for ${q.pax}` : ''}${mode === 'sample' ? ' (sample fare)' : ''}\n${legs.map(legText).join('\n')}\n${'claude' in window ? googleFlights(ask) : `${location.origin}${location.pathname}#${linkOf({ ...q, from, to, dep: legs[0].date, ret: back ?? q.ret, trip: back ? 'ret' : 'one' })}`}`;
  const amount = Math.round((Number(paid.replace(/[^\d.]/g, '')) || 0) * rateOf(s)) || total - (card?.saves ?? 0), booking = { legs, total: amount, pax: q.pax, bought: now }, name = `FlightFare ${from}-${to} ${legs[0].date}`;
  return (
    <>
      <div className="bar"><div className="wrap"><button type="button" className="bt s" onClick={() => go('results')}>Back to results</button><h1>{city(from)} to {city(to)}</h1><span className="mute">{lines.map((k) => airline(k).name).join(' and ')}</span></div></div>
      <div className="wrap dt">
        <div>
          {legs.map((l, i) => <LegDetail key={i} o={l} title={i ? 'Return' : 'Outbound'} cabin={CABINS[q.cabin].name} />)}
          <p className="sm" style={{ marginTop: 14 }}>{s.passport === 'LK' ? `Transit notes are for a Sri Lankan passport, last reviewed ${REVIEWED}. Rules change, so confirm before you pay.` : 'Set your passport in Options.'}</p>
        </div>
        <aside className="bk">
          <div className="tot"><span>Real total{q.pax > 1 ? ` for ${q.pax}` : ''}</span><span className="n">{money(s, total)}</span></div>
          <Check on={s.bagFee || (!noBag && !unsure)} disabled={!noBag && !unsure} set={(bagFee) => set({ bagFee })} end={noBag ? `about ${money(s, noBag * BAG * q.pax)}` : unsure ? 'check' : 'included'}>Checked bag</Check>
          <Check on={s.seatFee} set={(seatFee) => set({ seatFee })} end={`about ${money(s, ways * SEAT * q.pax)}`}>Choose my seat</Check>
          {card ? <div className="note w" style={{ marginTop: 6 }}><b>{money(s, total - card.saves)} with {card.card.name}</b><br />Your offer takes off {money(s, card.saves)}.{card.card.code && ` Code ${card.card.code}.`}</div> : <p className="sm"><a href="#discounts" onClick={() => set((x) => ({ dis: { ...x.dis, tab: 'cards' } }))}>Add a bank card offer</a> to see your price with it.</p>}
          {t.two && <div className="note w" style={{ marginTop: 8 }}>Two separate tickets, one from each airline. Book both on the same day.</div>}
          <h4>Book on the official site</h4>
          {lines.map((k) => { const a = airline(k); return a.site ? <a key={k} className="bt full" href={official(a.site)} target="_blank" rel="noopener">{a.name}</a> : <a key={k} className="bt full" href={`https://www.google.com/search?q=${encodeURIComponent(`airline ${k} official website`)}`} target="_blank" rel="noopener">Find airline {k}</a>; })}
          {t.link && <a className="bt s full" href={t.link} target="_blank" rel="noopener sponsored">Book through Aviasales</a>}
          <h4>Check this search live</h4>
          <a className="lk" href={googleFlights(ask)} target="_blank" rel="noopener">Google Flights<span>Open</span></a>
          <a className="lk" href={skyscanner(ask)} target="_blank" rel="noopener">Skyscanner<span>Open</span></a>
          <a className="lk" href={kayak([{ from, to, date: legs[0].date }], back, q.pax, q.cabin)} target="_blank" rel="noopener">KAYAK<span>Open</span></a>
          <p className="sm" style={{ marginTop: 6 }}>{mode === 'live' ? 'Prices were seen in the last days and can change when you book.' : 'Prices here are samples. These links show the real ones.'}</p>
          <div className="two" style={{ marginTop: 6 }}><button type="button" className="bt s" onClick={() => track({ ...q, from, to, dep: legs[0].date, ret: back ?? q.ret, trip: back ? 'ret' : 'one' }, t.price)}><Icon n="saved" />Save</button><a className="bt s" href={whatsapp(text)} target="_blank" rel="noopener" onClick={() => toast('Opening WhatsApp')}><Icon n="share" />WhatsApp</a></div>
        </aside>
      </div>
      <div className="wrap">
        <section className="sec" id="after">
        <header><div><h2>After you book</h2><p>Nothing is sent until you press a button</p></div></header>
        <label className="fd" style={{ maxWidth: 300 }}><span>What you paid in total ({RATES[s.cur][0].trim()})</span><input inputMode="decimal" placeholder={Math.round((total - (card?.saves ?? 0)) / rateOf(s)).toLocaleString('en-US')} value={paid} onChange={(e) => setPaid(e.target.value)} /></label>
        <div className="apps">
          <button type="button" className="bt s" onClick={() => saveFile(`${name} Money Manager.csv`, moneyManagerCsv(booking), 'text/csv')}>Money Manager</button>
          <button type="button" className="bt s" onClick={() => saveFile(`${name} SplitMe.csv`, splitMeCsv(booking), 'text/csv')}>SplitMe</button>
          <button type="button" className="bt s" onClick={() => copy(legs.map(legText).join('\n'), 'Flight details copied. Paste them into your TripMe trip')}>TripMe</button>
          <button type="button" className="bt s" onClick={() => saveFile(`${name}.ics`, calendarFile(legs), 'text/calendar')}>Calendar</button>
        </div>
        <p className="sm" style={{ marginTop: 10 }}>Money Manager: Settings, Import a file. SplitMe: Account, Import trip bills (CSV). TripMe: paste the copied text.</p>
      </section>
      </div>
    </>
  );
}
