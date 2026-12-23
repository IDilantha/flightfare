import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { airline, CABINS, type Cabin } from '../lib/airlines.ts';
import { airport, AIRPORTS, city } from '../lib/airports.ts';
import { clock, length, today } from '../lib/dates.ts';
import { arrival, type Offer } from '../lib/engine.ts';
import { LAND } from '../lib/land.ts';
import { ensure, live, type Need } from '../lib/store.ts';
import { set, toast, useApp, useFares } from './state.ts';

const PATHS = {
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13M15.5 15.500 20 20', multi: 'M6 19a2 2 0 1 0 0-.1M18 5a2 2 0 1 0 0-.1M8 19h7a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h7', dates: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  explore: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M15.500 8.500l-2 5-5 2 2-5z', discounts: 'M12.500 3.500H20V11l-9 9-7.500-7.500zM16.500 7.500h.01', saved: 'M6 4h12v16l-6-4-6 4z', options: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', swap: 'M4 9h14l-3-3M20 15H6l3 3',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', up: 'M12 19V5M6 11l6-6 6 6', x: 'M6 6l12 12M18 6 6 18', plus: 'M12 5v14M5 12h14', share: 'M4 12v7h16v-7M12 15V4M8 8l4-4 4 4',
};
export const Icon = ({ n }: { n: keyof typeof PATHS }) => <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[n]} /></svg>;
export const Logo = () => (
  <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M5 34 21 5a4 4 0 0 1 3.500-2H34a2 2 0 0 1 2 2.400L31 34z" fill="var(--ink)" /><path d="M14 28h12M17.500 21.500h9.500" stroke="var(--h)" strokeWidth="3.400" strokeLinecap="round" /></svg>
);
export const Tile = ({ k }: { k: string }) => <span className="al" style={{ background: airline(k).colour }} title={airline(k).name}>{k}</span>;

export const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="fd"><span>{label}</span>{children}</label>;
export const DateField = ({ label, value, min, onChange }: { label: string; value: string; min?: string; onChange: (v: string) => void }) => (
  <Field label={label}><input type="date" value={value} min={min ?? today()} onChange={(e) => e.target.value && onChange(e.target.value)} /></Field>
);
export const Check = ({ on, set: put, children, end, disabled }: { on: boolean; set: (v: boolean) => void; children: ReactNode; end?: ReactNode; disabled?: boolean }) => (
  <label className="ck"><input type="checkbox" checked={on} disabled={disabled} onChange={(e) => put(e.target.checked)} /><span>{children}</span>{end !== undefined && <span>{end}</span>}</label>
);
export const Stepper = ({ value, min = 1, max = 30, unit, label, onChange }: { value: number; min?: number; max?: number; unit: string; label: string; onChange: (n: number) => void }) => (
  <span className="stp" role="group" aria-label={label}>
    <button type="button" aria-label="Less" disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
    <span>{value} {unit}{value === 1 ? '' : 's'}</span>
    <button type="button" aria-label="More" disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
  </span>
);
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; label: string }) {
  return <span className="seg" role="group" aria-label={label}>{options.map(([v, t]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}</span>;
}
export const Travellers = () => {
  const { q } = useApp();
  return <Field label="Travellers"><select value={q.pax} onChange={(e) => set({ q: { ...q, pax: +e.target.value } })}>{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={n}>{n} adult{n > 1 ? 's' : ''}</option>)}</select></Field>;
};
export const CabinField = () => {
  const { q } = useApp();
  return <Field label="Class"><select value={q.cabin} onChange={(e) => set({ q: { ...q, cabin: e.target.value as Cabin } })}>{Object.entries(CABINS).map(([k, c]) => <option key={k} value={k}>{c.name}</option>)}</select></Field>;
};

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** A city button that opens a searchable list. */
export function CityPicker({ label, value, not = [], onChange, homeStar }: { label: string; value: string; not?: string[]; onChange: (code: string) => void; homeStar?: boolean }) {
  const [open, setOpen] = useState(false), [text, setText] = useState(''), [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null), id = useId(), { home } = useApp();
  const list = useMemo(() => {
    const t = plain(text.trim());
    const hit = AIRPORTS.filter((a) => !not.includes(a.code) && (!t || a.code.toLowerCase() === t || plain(a.city).includes(t) || plain(a.country).includes(t) || plain(a.region).includes(t)));
    return t ? hit.sort((a, b) => +plain(b.city).startsWith(t) - +plain(a.city).startsWith(t)) : hit;
  }, [text, not.join()]);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', out);
    return () => document.removeEventListener('pointerdown', out);
  }, [open]);
  useEffect(() => void (open && document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: 'nearest' })), [at, open]);
  const close = () => (setOpen(false), btn.current?.focus());
  const choose = (c: string) => (onChange(c), setText(''), close());
  return (
    <div className="pick" ref={box}>
      <button type="button" className="fd" ref={btn} aria-haspopup="listbox" aria-expanded={open} onClick={() => (setOpen(!open), setText(''), setAt(0))}>
        <span>{label}</span><b>{city(value)} ({value})</b>
      </button>
      {open && (
        <div className="pop" onKeyDown={(e) => {
          if (e.key === 'Escape') close();
          else if (e.key === 'ArrowDown') (e.preventDefault(), setAt(Math.min(list.length - 1, at + 1)));
          else if (e.key === 'ArrowUp') (e.preventDefault(), setAt(Math.max(0, at - 1)));
          else if (e.key === 'Enter' && list[at]) (e.preventDefault(), choose(list[at].code));
        }}>
          <input autoFocus role="combobox" aria-expanded="true" aria-controls={id} aria-activedescendant={`${id}-${at}`} aria-label={`${label}: search city, country or code`} placeholder="City, country or code" value={text} onChange={(e) => (setText(e.target.value), setAt(0))} />
          <ul role="listbox" id={id}>
            {list.map((a, i) => (
              <li key={a.code} id={`${id}-${i}`} role="option" aria-selected={i === at} onPointerMove={() => i !== at && setAt(i)} onClick={() => choose(a.code)}>
                <span className="cd">{a.code}</span><span><b>{a.city}</b><small>{a.country}</small></span>{a.code === home && <span className="tag q">Home</span>}
              </li>
            ))}
            {!list.length && <li className="mute">No city found</li>}
          </ul>
          {homeStar && value !== home && <button type="button" className="bt s full" style={{ marginTop: 8 }} onClick={() => (set({ home: value }), toast(`${city(value)} is now your home city`), close())}><Icon n="home" />Make {city(value)} my home city</button>}
        </div>
      )}
    </div>
  );
}

export const Day = ({ n }: { n: number }) => (n >= 1440 ? <sup>+{Math.floor(n / 1440)}</sup> : n < 0 ? <sup>−1</sup> : null);
export function Line({ o }: { o: Offer }) {
  const end = arrival(o);
  return (
    <div className="tm">
      <span className="n">{clock(o.dep)}<small>{o.from}</small></span>
      <span className="ln">{length(o.dur)}<i>{o.stops > 0 && <u />}</i>{o.stops ? `${o.stops} stop${o.stops > 1 ? 's' : ''}${o.via ? `, ${o.via}` : ''}` : 'Nonstop'}</span>
      <span className="n">{clock(end)}<Day n={end} /><small>{o.to}</small></span>
    </div>
  );
}
export const bagText = (o: Offer) => {
  const kg = o.bag ?? airline(o.k).bag;
  return kg === null ? 'Check the bag rule' : kg ? `${kg} kg bag${o.bag === null ? ' is usual' : ''}` : 'Cabin bag only';
};
export const Estimate = ({ src }: { src: Offer['src'] }) => (useMode() === 'live' && src === 'estimate' ? <span className="tag q">Estimate</span> : null);

/** Loads the live fares a page needs. Returns true while waiting. */
export function useNeeds(needs: Need[]): boolean {
  const [busy, setBusy] = useState(false), mode = useMode(), key = mode + needs.map((n) => Object.values(n).join('')).join();
  useEffect(() => {
    const job = ensure(needs);
    if (!job) return;
    let here = true;
    setBusy(true);
    job.finally(() => here && setBusy(false));
    return () => void (here = false);
  }, [key]);
  return busy;
}
export const useMode = () => (useFares(), live.mode);

/* ---------- maps ---------- */
export const px = (lon: number) => (lon + 180) / 0.36, py = (lat: number) => (80 - lat) / 0.36;
export const at = (code: string): [number, number] => [px(airport(code).lon), py(airport(code).lat)];
export const arc = (a: string, b: string) => {
  const [p, q] = at(a), [u, v] = at(b);
  return `M${p.toFixed(2)} ${q.toFixed(2)}Q${((p + u) / 2 + (v - q) * 0.13).toFixed(2)} ${((q + v) / 2 - (u - p) * 0.13).toFixed(2)} ${u.toFixed(2)} ${v.toFixed(2)}`;
};
export const Land = () => <path d={LAND} fill="light-dark(#fff, color-mix(in srgb, var(--h) 70%, #fff))" fillOpacity="var(--land, 1)" />;
