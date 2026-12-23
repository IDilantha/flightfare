import { AIRPORTS, type Region } from './airports.ts';
import type { Cabin } from './airlines.ts';
import { add, addMonth, iso, MONTHS, monthOf } from './dates.ts';

export interface Asked {
  from: string | null;
  to: string[];
  month: string;
  date: string | null;
  stay: number;
  oneWay: boolean;
  budget: number | null;
  pax: number | null;
  cabin: Cabin | null;
  direct: boolean;
  theme: string | null;
  /** What was understood, to show back. */
  words: string[];
}
const NAMES: [string, string][] = [
  ...AIRPORTS.map((a): [string, string] => [a.city.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), a.code]),
  ['bangalore', 'BLR'], ['trivandrum', 'TRV'], ['cochin', 'COK'], ['madras', 'MAA'], ['bombay', 'BOM'], ['kl', 'KUL'], ['saigon', 'SGN'], ['denpasar', 'DPS'], ['nyc', 'JFK'], ['maldives', 'MLE'], ['japan', 'NRT'], ['korea', 'ICN'], ['nepal', 'KTM'],
];
const THEMES: [RegExp, string, string[]][] = [
  [/\b(beach|sea|island|swim)/, 'beach', ['MLE', 'DPS', 'HKT', 'LGK', 'MRU', 'SEZ', 'PEN']],
  [/\b(snow|cold|ski|winter)/, 'cold weather', ['NRT', 'ICN', 'IST', 'ZRH', 'VIE', 'MUC', 'KTM']],
  [/\b(shop|shopping|city break)/, 'shopping', ['BKK', 'SIN', 'KUL', 'DXB', 'HKG', 'CAN']],
  [/\b(temple|culture|history)/, 'culture', ['CNX', 'KTM', 'NRT', 'IST', 'CAI', 'FCO', 'DEL']],
];
const REGION_WORDS: [RegExp, Region[]][] = [
  [/\beurope\b/, ['Europe']], [/\bindia\b/, ['India']], [/\b(gulf|middle east)\b/, ['Middle East']], [/\baustralia\b/, ['Oceania']], [/\bafrica\b/, ['Africa']], [/\b(asia)\b/, ['South-East Asia', 'East Asia']],
];

/** Reads a trip written in plain words. It only uses rules, so nothing is sent anywhere. */
export function ask(text: string, now: string): Asked {
  const s = ' ' + text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[,.!?]+(?!\d)/g, ' ') + ' ';
  const words: string[] = [];
  const found = NAMES.map(([n, c]) => ({ c, i: s.search(new RegExp(`\\b${n}\\b`)), n })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i);
  const from = found.find((x) => /\bfrom\s+$/.test(s.slice(0, x.i)))?.c ?? (found.length > 1 && new RegExp(`^\\s*(fly\\s+)?${found[0].n}\\s+to\\b`).test(s) ? found[0].c : null);
  let to = [...new Set(found.filter((x) => x.c !== from).map((x) => x.c))];
  let theme: string | null = null;
  if (!to.length) {
    const t = THEMES.find(([re]) => re.test(s)), r = REGION_WORDS.find(([re]) => re.test(s));
    if (t) [theme, to] = [t[1], t[2]];
    if (r) {
      const inside = AIRPORTS.filter((a) => r[1].includes(a.region)).map((a) => a.code), both = to.filter((c) => inside.includes(c));
      to = both.length ? both : inside;
      theme ??= s.match(r[0])![0].trim();
    }
  }

  let m = s.match(/(\d+|a|one|two|three)\s*(night|day|week)/), stay = 5;
  if (m) {
    const n = { a: 1, one: 1, two: 2, three: 3 }[m[1]] ?? +m[1];
    stay = Math.min(30, Math.max(1, m[2] === 'week' ? n * 7 : m[2] === 'day' ? n - 1 : n));
  } else if (/\bweekend\b/.test(s)) stay = 2;

  let month = addMonth(monthOf(now), 1), date: string | null = null;
  const k = MONTHS.findIndex((x) => new RegExp(`\\b(${x.toLowerCase()}|${x.slice(0, 3).toLowerCase()})\\b`).test(s) && !(x === 'May' && /\bmay (be|i|we)\b/.test(s)));
  if (k >= 0) {
    const year = +now.slice(0, 4) + (k < +now.slice(5, 7) - 1 ? 1 : 0);
    month = `${year}-${String(k + 1).padStart(2, '0')}`;
    m = s.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTHS[k].slice(0, 3).toLowerCase()}|${MONTHS[k].slice(0, 3).toLowerCase()}[a-z]*\\s+(\\d{1,2})\\b`));
    const d = m && +(m[1] ?? m[2]);
    if (d && d <= new Date(year, k + 1, 0).getDate()) {
      date = iso(new Date(year, k, d));
      if (date < now) date = iso(new Date(year + 1, k, d));
      month = monthOf(date);
    }
  } else if (/\btomorrow\b/.test(s)) [date, month] = [add(now, 1), monthOf(add(now, 1))];
  else if (/\bthis month\b/.test(s)) month = monthOf(now);

  m = s.match(/(?:under|below|less than|max(?:imum)?|within|up to|budget(?: of)?)\s*(?:rs\.?|lkr)?\s*([\d,.]+)\s*(k\b|lakhs?|million)?/);
  const budget = m ? Math.round(parseFloat(m[1].replace(/,/g, '')) * (!m[2] ? 1 : m[2] === 'k' ? 1e3 : m[2] === 'million' ? 1e6 : 1e5)) : null;
  m = s.match(/(?:for|we are)\s+(\d|two|three|four|five|six)\b(?!\s*(?:night|day|week|k\b))/) ?? s.match(/\b(\d)\s*(?:people|adults|persons|of us|friends)/);
  const pax = m ? Math.min(9, Math.max(1, { two: 2, three: 3, four: 4, five: 5, six: 6 }[m[1]] ?? +m[1])) : null;
  const cabin: Cabin | null = /\bpremium\b/.test(s) ? 'P' : /\bbusiness( class)?\b/.test(s) ? 'B' : /\bfirst class\b/.test(s) ? 'F' : null;
  const direct = /\b(direct|non-?stop)\b/.test(s), oneWay = /\bone[- ]way\b/.test(s);

  if (theme) words.push(theme);
  words.push(oneWay ? 'one way' : `${stay} night${stay > 1 ? 's' : ''}`);
  if (pax && pax > 1) words.push(`${pax} people`);
  if (direct) words.push('nonstop only');
  return { from, to, month, date, stay, oneWay, budget, pax, cabin, direct, theme, words };
}
