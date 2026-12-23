/**
 * Fetches recent fares and saves them in data/, which the website reads.
 * GitHub runs it every day. On your own computer: npm run fares
 *   --if-old   do nothing when the saved prices are less than 36 hours old
 */
import { appendFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { FeedError, fetchMonth, hasToken } from '../src/feed/travelpayouts.ts';
import { city, isAirport } from '../src/lib/airports.ts';
import { addMonth, fmt, monthOf, today } from '../src/lib/dates.ts';
import type { Offer, Trip } from '../src/lib/engine.ts';
import { googleFlights } from '../src/lib/links.ts';
import { packOneWay, packReturns } from '../src/lib/pack.ts';
import { fileName, type Index, type Way } from '../src/lib/store.ts';

const root = fileURLToPath(new URL('..', import.meta.url)), dir = `${root}data`;
const PER_SECOND = Number(process.env.FARES_PER_SECOND) || 4;
const TEST = ['MAA', 'BLR', 'BOM', 'DEL', 'MLE', 'SIN', 'KUL', 'BKK', 'DPS', 'HKG', 'ICN', 'NRT', 'DXB', 'DOH', 'RUH', 'IST', 'LHR', 'CDG', 'MEL', 'SYD'];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const output = async (name: string, value: string) => void (process.env.GITHUB_OUTPUT && (await appendFile(process.env.GITHUB_OUTPUT, `${name}=${value}\n`)));
const summary = async (text: string) => void (process.env.GITHUB_STEP_SUMMARY && (await appendFile(process.env.GITHUB_STEP_SUMMARY, text + '\n')));
const stop = async (text: string): Promise<never> => {
  console.error(`\n${text}`);
  await summary(`### Prices were not updated\n${text}`);
  process.exit(1);
};

if (!hasToken()) {
  await rm(dir, { recursive: true, force: true });
  console.log('No TRAVELPAYOUTS_TOKEN yet, so the site will show sample fares.');
  await summary('### Sample fares\nAdd the `TRAVELPAYOUTS_TOKEN` secret, then run this again to get real prices.');
  process.exit(0);
}
if (process.argv.includes('--if-old')) {
  const old = await readFile(`${dir}/index.json`, 'utf8').then((t) => JSON.parse(t) as Index, () => null);
  if (old && Date.now() - Date.parse(old.updated) < 36 * 3600e3) {
    console.log(`Using the prices saved on ${old.updated}.`);
    process.exit(0);
  }
}

const config = JSON.parse(await readFile(`${root}fares.config.json`, 'utf8')) as { homes: string[]; months: number; popular: string[]; multiCity: string[]; multiCityMonths: number };
const unknown = [...config.homes, ...config.popular, ...config.multiCity].filter((c) => !isAirport(c));
if (unknown.length) await stop(`fares.config.json has airports FlightFare does not know: ${unknown.join(', ')}. Add them to src/lib/airports.ts or remove them.`);

/* What to ask for. ANY returns the cheapest fares to every destination in one request. */
interface Job { from: string; to: string; month: string; way: Way }
const jobs = new Map<string, Job>();
const want = (from: string, to: string, month: string, way: Way) => void (from !== to && jobs.set([way, from, to, month].join(), { from, to, month, way }));
const months = Array.from({ length: config.months }, (_, i) => addMonth(monthOf(today()), i));
for (const home of config.homes)
  for (const m of months) {
    want(home, 'ANY', m, 'rt');
    want(home, 'ANY', m, 'ow');
    for (const c of new Set([...config.popular, ...config.multiCity])) (want(home, c, m, 'rt'), want(home, c, m, 'ow'), want(c, home, m, 'ow'));
  }
for (const m of months.slice(0, config.multiCityMonths)) for (const a of config.multiCity) for (const b of config.multiCity) want(a, b, m, 'ow');

const found = { ow: new Map<string, Offer[]>(), rt: new Map<string, Trip[]>() };
let done = 0, failed = 0, lastError = '';
async function run(j: Job) {
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetchMonth(j.from, j.to, j.month, j.way);
      const key = fileName(j.way, j.from, j.month);
      if (j.way === 'ow') found.ow.set(key, [...(found.ow.get(key) ?? []), ...r.offers.filter((o) => o.date.startsWith(j.month))]);
      else found.rt.set(key, [...(found.rt.get(key) ?? []), ...r.trips.filter((t) => t.legs[0].date.startsWith(j.month))]);
      break;
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
      const status = e instanceof FeedError ? e.status : 0;
      if (status === 401 || status === 403) await stop(`Travelpayouts refused the token (${status}). Check the TRAVELPAYOUTS_TOKEN secret, and that you have joined the Aviasales programme.`);
      if (attempt === 3 || (status >= 400 && status < 500 && status !== 429)) {
        failed++;
        break;
      }
      await sleep(e instanceof FeedError && e.wait ? Math.min(e.wait, 90) * 1000 : status === 429 ? 30000 : 3000 * attempt);
    }
  }
  if (++done % 200 === 0) console.log(`${done} of ${jobs.size} lookups done`);
}

console.log(`Asking for ${jobs.size} route months, about ${Math.ceil(jobs.size / PER_SECOND / 60)} minutes`);
const queue = [...jobs.values()];
await run(queue.shift()!);
if (failed) await stop(`The first lookup failed: ${lastError}`);
const active = new Set<Promise<void>>();
for (const j of queue) {
  while (active.size >= 8) await Promise.race(active);
  const p: Promise<void> = run(j).finally(() => active.delete(p));
  active.add(p);
  if (done > 40 && failed > done / 2) await stop(`More than half of the lookups failed. Last error: ${lastError}`);
  await sleep(1000 / PER_SECOND);
}
await Promise.all(active);

/* Save, dropping repeats that came from both ANY and a named route. */
const unique = <T,>(list: T[], key: (x: T) => string) => [...new Map(list.map((x) => [key(x), x])).values()];
await rm(dir, { recursive: true, force: true });
await mkdir(dir, { recursive: true });
const files: string[] = [];
const save = async (name: string, data: object) => {
  if (!Object.keys(data).length) return;
  files.push(name);
  await writeFile(`${dir}/${name}.json`, JSON.stringify(data));
};
for (const [name, list] of found.ow) await save(name, packOneWay(unique(list, (o) => [o.k, o.to, o.date, o.dep, o.price].join())));
for (const [name, list] of found.rt) await save(name, packReturns(unique(list, (t) => t.id)));
if (!files.length) await stop('Travelpayouts answered, but had no fares for these routes.');
const index: Index = { updated: new Date().toISOString(), files };
await writeFile(`${dir}/index.json`, JSON.stringify(index));
await output('fetched', 'true');

/* The price test: compare these with Google Flights. */
const home = config.homes[0], month = months[2] ?? months[0], lowest = (to: string) => (found.rt.get(fileName('rt', home, month)) ?? []).filter((t) => t.legs[0].to === to).sort((a, b) => a.price - b.price)[0];
const rows = TEST.filter((c) => c !== home).map((c) => ({ c, t: lowest(c) })), ok = rows.filter((r) => r.t).length;
const total = [...found.ow.values(), ...found.rt.values()].reduce((s, l) => s + l.length, 0);
console.log(`\nSaved ${total} fares in ${files.length} files. ${failed} lookups failed.\n\nPrice test, ${month}:`);
for (const { c, t } of rows) console.log(t ? `${city(c).padEnd(16)} Rs ${t.price.toLocaleString('en-US').padStart(9)}  ${t.legs[0].k}  ${fmt(t.legs[0].date)} to ${fmt(t.legs[1].date)}` : `${city(c).padEnd(16)} no recent price`);
console.log(`\n${ok} of ${rows.length} routes have a price.`);
await summary(`### Prices updated\n${total.toLocaleString('en-US')} fares saved. ${failed} of ${jobs.size} lookups failed.\n\n**Price test:** ${ok} of ${rows.length} routes from ${city(home)} have a price in ${month}. Open the links and compare. The source is good enough when 15 or more are within 10%.\n\n| To | Lowest return | Airline | Dates | Compare |\n| --- | ---: | --- | --- | --- |\n${rows.map(({ c, t }) => (t ? `| ${city(c)} | Rs ${t.price.toLocaleString('en-US')} | ${t.legs[0].k} | ${fmt(t.legs[0].date)} to ${fmt(t.legs[1].date)} | [Google Flights](${googleFlights({ from: home, to: c, dep: t.legs[0].date, ret: t.legs[1].date, pax: 1, cabin: 'E' })}) |` : `| ${city(c)} | no recent price | | | |`)).join('\n')}`);
