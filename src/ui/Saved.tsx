import { CABINS } from '../lib/airlines.ts';
import { city } from '../lib/airports.ts';
import { fmt, monthOf, today } from '../lib/dates.ts';
import { lowest } from '../lib/engine.ts';
import { version } from '../lib/store.ts';
import { useNeeds } from './bits.tsx';
import { money, search, set, useApp } from './state.ts';

export function Saved() {
  const s = useApp(), now = today(), open = s.saved.filter((w) => w.dep >= now);
  const busy = useNeeds(open.flatMap((w) => (w.ret ? [{ from: w.from, to: w.to, month: monthOf(w.dep), way: 'rt' as const }, { from: w.from, to: w.to, month: monthOf(w.dep), way: 'ow' as const }, { from: w.to, to: w.from, month: monthOf(w.ret), way: 'ow' as const }] : [{ from: w.from, to: w.to, month: monthOf(w.dep), way: 'ow' as const }])));
  version();
  return (
    <div className="wrap">
      <section className="sec" style={{ marginTop: 26 }}><h1>Saved trips</h1><p className="mute">The price today against the day you saved it</p></section>
      {busy && <p className="mute">Checking prices…</p>}
      <div className="dl" style={{ marginTop: 16, gridTemplateColumns: 'minmax(0,1fr)' }}>
        {s.saved.map((w) => {
          const past = w.dep < now, p = past ? Infinity : lowest(w.from, w.to, w.dep, w.ret, w.cabin), diff = p - w.price;
          return (
            <div key={w.id} className="leg"><div className="lr" style={{ gridTemplateColumns: '48px minmax(0,1fr) auto' }}><span className="cd">{w.to}</span><span><b>{city(w.from)} to {city(w.to)}</b><small>{fmt(w.dep)}{w.ret ? ` to ${fmt(w.ret)}` : ', one way'}, {CABINS[w.cabin].name.toLowerCase()}. Saved {fmt(w.on)} at {money(s, w.price)}</small></span><span style={{ textAlign: 'right' }}><span className="n">{past ? 'Past' : p < Infinity ? money(s, p) : 'No price'}</span>{!past && p < Infinity && <small>{Math.abs(diff) < 100 ? 'No change' : diff < 0 ? <span className="tag">{money(s, -diff)} lower</span> : `${money(s, diff)} higher`}</small>}</span></div>
              <div className="ac"><button type="button" className="bt s" disabled={past} onClick={() => search({ trip: w.ret ? 'ret' : 'one', from: w.from, to: w.to, dep: w.dep, ...(w.ret ? { ret: w.ret } : {}), pax: w.pax, cabin: w.cabin })}>Open</button><button type="button" className="bt s" onClick={() => set({ saved: s.saved.filter((x) => x.id !== w.id) })}>Remove</button></div></div>
          );
        })}
      </div>
      {!s.saved.length && <div className="note"><b>No saved trips yet.</b> Search for a flight and press Save. <a href="#search">Search flights</a></div>}
      <p className="sm" style={{ marginTop: 18 }}>Saved trips stay in this browser. Alerts by email come in version 1.1, with sign-in.</p>
    </div>
  );
}
