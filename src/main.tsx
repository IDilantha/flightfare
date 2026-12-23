import { createRoot } from 'react-dom/client';
import App from './ui/App.tsx';
import { get } from './ui/state.ts';

/* Claude's page viewer can hand back what was on screen before an update. Everywhere else this is skipped. */
interface Hot { snapshot?(f: () => unknown): void; ready?(f: (d: { s?: object }) => void): void }
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;
let started = false;
const start = (d?: { s?: object }) => {
  if (started) return;
  started = true;
  if (d?.s) (window as unknown as { __state?: object }).__state = d.s;
  createRoot(document.getElementById('app')!).render(<App />);
};
hot?.snapshot?.(() => ({ s: JSON.parse(JSON.stringify(get())) }));
if (hot?.ready) hot.ready(start);
else start();
