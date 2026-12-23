import { useRef } from 'react';
import { city } from '../lib/airports.ts';
import { live } from '../lib/store.ts';
import { today } from '../lib/dates.ts';
import { Check, CityPicker, Field, Icon, Seg, useMode } from './bits.tsx';
import { get, initial, load, money, RATES, rateOf, saveFile, set, THEMES, toast, useApp } from './state.ts';

export const VERSION = '1.0.2';

export function Options() {
  const s = useApp(), mode = useMode(), file = useRef<HTMLInputElement>(null);
  const restore = async (f?: File) => {
    if (!f) return;
    try {
      const x = JSON.parse(await f.text());
      if (x?.app !== 'FlightFare' || typeof x.data !== 'object') throw new Error();
      load(x.data);
      set({});
      toast('Backup restored');
    } catch {
      toast('That is not a FlightFare backup file');
    }
  };
  return (
    <div className="wrap">
      <section className="sec" style={{ marginTop: 26 }}><h1>Options</h1></section>
      <div className="op">
        <section><h2>Home city</h2><p>Used for the lowest fares, Explore and Discounts, and as the start of new trips.</p><div style={{ maxWidth: 340 }}><CityPicker label="Home city" value={s.home} onChange={(home) => (set({ home, q: { ...s.q, from: home, to: s.q.to === home ? s.home : s.q.to }, plan: { ...s.plan, start: home, stops: s.plan.stops.filter((x) => x.c !== home) } }), toast(`Prices now start from ${city(home)}`))} /></div></section>
        <section><h2>Colour</h2><p>Eight themes, each in light and dark.</p>
          <div className="th">{THEMES.map(([k, n]) => <button type="button" key={k} data-c={k} aria-pressed={s.theme === k} onClick={() => set({ theme: k })}><i />{n}</button>)}</div>
          <div style={{ marginTop: 12 }}><Seg label="Brightness" value={s.mode} options={[['auto', 'Same as device'], ['light', 'Light'], ['dark', 'Dark']]} onChange={(m) => set({ mode: m })} /></div>
        </section>
        <section><h2>Currency</h2><p>Fares are kept in rupees and converted for display. The rates are approximate, so change yours to today's rate.</p><div className="two" style={{ maxWidth: 420 }}><Field label="Show prices in"><select value={s.cur} onChange={(e) => set({ cur: e.target.value })}>{Object.keys(RATES).map((c) => <option key={c}>{c}</option>)}</select></Field>{s.cur !== 'LKR' && <Field label={`Rupees for 1 ${s.cur}`}><input type="number" min="0.01" step="any" value={rateOf(s)} onChange={(e) => +e.target.value > 0 && set({ rate: { ...s.rate, [s.cur]: +e.target.value } })} /></Field>}</div>{s.cur !== 'LKR' && <p className="sm" style={{ marginTop: 8 }}>Rs 100,000 is {money(s, 100000)}.</p>}</section>
        <section><h2>Passport and extras</h2><p>The passport is used for transit visa notes. Nothing else is stored about it.</p><div style={{ maxWidth: 340 }}><Field label="Passport"><select value={s.passport} onChange={(e) => set({ passport: e.target.value as 'LK' | 'other' })}><option value="LK">Sri Lanka</option><option value="other">Another country</option></select></Field></div><Check on={s.bagFee} set={(bagFee) => set({ bagFee })}>Always add a checked bag to the real total</Check><Check on={s.seatFee} set={(seatFee) => set({ seatFee })}>Always add seat choice</Check></section>
        <section><h2>Your data</h2><p>Saved trips, card offers and options stay in this browser. Use a backup file to move them between PC and phone.</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}><button type="button" className="bt s" onClick={() => saveFile(`FlightFare backup ${today()}.json`, JSON.stringify({ app: 'FlightFare', version: VERSION, data: get() }, null, 1), 'application/json')}>Save a backup</button><button type="button" className="bt s" onClick={() => file.current?.click()}>Restore a backup</button><button type="button" className="bt s" onClick={() => (set(initial()), toast('Everything is back to the start'))}>Reset</button><input ref={file} type="file" accept=".json,application/json" className="sr" aria-label="Backup file" onChange={(e) => (void restore(e.target.files?.[0]), (e.target.value = ''))} /></div>
        </section>
        <section><h2>About FlightFare</h2><p>Version {VERSION}. Created by <b style={{ color: 'var(--ink)' }}>Isuru Dilantha</b>.</p><p>{mode === 'live' ? `Real prices are on.  ${live.returns.size + live.oneWay.size} route months loaded in this visit. ${live.updated ? `Updated ${new Date(live.updated).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}.` : ''}` : 'Sample fares are on. Real prices start after the daily GitHub job has run with a Travelpayouts token.'}</p><a className="bt s" href="#saved"><Icon n="saved" />Saved trips</a></section>
      </div>
    </div>
  );
}
