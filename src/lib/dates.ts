export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Dates are plain YYYY-MM-DD strings, so no time zone can shift them. */
export const toDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => iso(new Date());
export const add = (s: string, n: number) => {
  const d = toDate(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
export const nights = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 864e5);
export const monthOf = (s: string) => s.slice(0, 7);
export const addMonth = (m: string, n: number) => {
  const [y, k] = m.split('-').map(Number);
  return iso(new Date(y, k - 1 + n, 1)).slice(0, 7);
};
export const daysIn = (m: string) => {
  const [y, k] = m.split('-').map(Number);
  return Array.from({ length: new Date(y, k, 0).getDate() }, (_, i) => `${m}-${String(i + 1).padStart(2, '0')}`);
};
export const monthName = (m: string) => `${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
export const fmt = (s: string, weekday = true) => {
  const d = toDate(s);
  return `${weekday ? DAYS[d.getDay()] + ' ' : ''}${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
};
export const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(toDate(s)) === s;

/** Minutes after midnight to 08:05. */
export const clock = (n: number) => {
  const m = ((n % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
export const length = (n: number) => `${Math.floor(n / 60)}h${n % 60 ? ` ${n % 60}m` : ''}`;

const zones = new Map<string, number>();
/** UTC offset of a time zone on a date, in minutes. */
export function offset(tz: string, date: string): number {
  const key = tz + date;
  let v = zones.get(key);
  if (v === undefined) {
    const [y, m, d] = date.split('-').map(Number);
    const part = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(new Date(Date.UTC(y, m - 1, d, 12))).find((p) => p.type === 'timeZoneName')!.value;
    const t = part.match(/([+-])(\d\d):(\d\d)/);
    zones.set(key, (v = t ? (t[1] === '-' ? -1 : 1) * (+t[2] * 60 + +t[3]) : 0));
  }
  return v;
}
