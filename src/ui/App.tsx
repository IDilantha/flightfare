import { useEffect, useState, type ReactNode } from 'react';
import { city } from '../lib/airports.ts';
import { fmt, iso, nights, today } from '../lib/dates.ts';
import { connect, live } from '../lib/store.ts';
import { Icon, Logo, useMode } from './bits.tsx';
import { Dates } from './Dates.tsx';
import { Discounts } from './Discounts.tsx';
import { Explore } from './Explore.tsx';
import { Flight } from './Flight.tsx';
import { Multi } from './Multi.tsx';
import { Options } from './Options.tsx';
import { Results } from './Results.tsx';
import { Saved } from './Saved.tsx';
import { Search } from './Search.tsx';
import { go, load, onToast, openLink, useApp, useScreen, type Screen } from './state.ts';

const PAGES: Record<Screen, () => ReactNode> = { search: Search, results: Results, flight: Flight, multi: Multi, dates: Dates, explore: Explore, discounts: Discounts, saved: Saved, options: Options };
const NAV = [['search', 'Search'], ['multi', 'Multi-city'], ['dates', 'Dates'], ['explore', 'Explore'], ['discounts', 'Discounts']] as const;

export default function App() {
  const [ready, setReady] = useState(false), [note, setNote] = useState('');
  const s = useApp(), screen = useScreen(), mode = useMode(), Page = PAGES[screen], tab = screen === 'results' || screen === 'flight' ? 'search' : screen;
  useEffect(() => {
    const link = () => openLink(location.hash) && go('results');
    load((window as unknown as { __state?: object }).__state);
    link();
    addEventListener('hashchange', link);
    void connect();
    setReady(true);
    let timer: ReturnType<typeof setTimeout>;
    onToast((t) => {
      setNote(t);
      clearTimeout(timer);
      timer = setTimeout(() => setNote(''), 3200);
    });
    return () => removeEventListener('hashchange', link);
  }, []);
  useEffect(() => {
    scrollTo(0, 0);
    document.title = screen === 'search' ? 'FlightFare' : `${screen === 'results' ? `${city(s.q.from)} to ${city(s.q.to)}` : screen === 'multi' ? 'Multi-city' : screen[0].toUpperCase() + screen.slice(1)} | FlightFare`;
  }, [screen]);
  const seen = live.updated ? iso(new Date(live.updated)) : today(), old = nights(seen, today()) > 3;
  const links = NAV.map(([k, t]) => <a key={k} href={`#${k}`} aria-current={tab === k ? 'page' : undefined}><Icon n={k} />{t}</a>);
  return (
    <>
      <header className="top"><div className="wrap">
        <a className="logo" href="#search"><Logo />FlightFare</a>
        <nav className="nav" aria-label="Main">{NAV.map(([k, t]) => <a key={k} href={`#${k}`} aria-current={tab === k ? 'page' : undefined}>{t}</a>)}</nav>
        {ready && <span className={`tag${mode === 'live' ? '' : ' q'} hide`}>{mode === 'sample' ? 'Sample fares' : old ? `Prices from ${fmt(seen, false)}` : 'Real prices'}</span>}
        <a className="pill hide" href="#options" title="Home city and options"><Icon n="home" />{ready ? city(s.home) : 'Home'}</a>
        <a className="ib" href="#saved" aria-label="Saved trips" style={{ color: 'inherit' }}><Icon n="saved" /></a>
        <a className="ib" href="#options" aria-label="Options" style={{ color: 'inherit' }}><Icon n="options" /></a>
      </div></header>
      <main>{ready ? <Page key={screen} /> : <div className="sky"><div className="wrap"><h1>Find the lowest fare</h1></div></div>}</main>
      <footer className="foot"><div className="wrap"><p><b>Created by Isuru Dilantha.</b> {mode === 'live' ? `Prices were last updated on ${fmt(seen)}. They are the lowest seen in recent days and can change when you book. FlightFare may earn a commission from booking links. It never changes the price or the order of results.` : 'Fares, times and discounts on this site are samples. Use the live links to see real prices.'} Airline names belong to their owners. FlightFare is not connected to them.</p></div></footer>
      <nav className="tabs" aria-label="Main">{links}</nav>
      {note && <div className="toast" role="status">{note}</div>}
    </>
  );
}
