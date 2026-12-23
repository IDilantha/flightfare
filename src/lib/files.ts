import { airline } from './airlines.ts';
import { airport, city } from './airports.ts';
import { add, clock, fmt, offset } from './dates.ts';
import { arrival, type Offer } from './engine.ts';

/* Files for the owner's other apps and for calendars. */
const cell = (v: string | number) => (/[",\r\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const csv = (rows: (string | number)[][]) => rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';

export interface Booking { legs: Offer[]; total: number; pax: number; bought: string }
const route = (b: Booking) => [city(b.legs[0].from), ...b.legs.map((l) => city(l.to))].join(' to ');
const airlines = (b: Booking) => [...new Set(b.legs.map((l) => airline(l.k).name))].join(', ');

/** The same columns Money Manager exports, so its "Import a file" button accepts it. */
export const moneyManagerCsv = (b: Booking, account = 'Cash') =>
  csv([
    ['Date', 'Time', 'Type', 'Amount', 'Currency', 'Category', 'Sub-category', 'Account', 'To account', 'Amount received', 'Fee', 'Note', 'Description'],
    [b.bought, '', 'Expense', b.total, 'LKR', 'Travel', '', account, '', '', '', `Flights: ${route(b)}`, `FlightFare: ${airlines(b)}, ${b.pax} traveller${b.pax > 1 ? 's' : ''}, ${b.legs.map((l) => fmt(l.date)).join(', ')}`],
  ]);

/** For SplitMe's "Import trip bills (CSV)". */
export const splitMeCsv = (b: Booking) => csv([['Date', 'Description', 'Category', 'Amount', 'Currency'], [b.bought, `Flights: ${route(b)}`.slice(0, 60), 'Transport', b.total, 'LKR']]);

const utc = (date: string, minutes: number, tz: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 0, minutes - offset(tz, date))).toISOString().replace(/[-:]|\.\d{3}/g, '');
};
const ics = (s: string) => s.replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
/** Opens in Google Calendar, Samsung Calendar and Apple Calendar. */
export const calendarFile = (legs: Offer[]) =>
  [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FlightFare//Isuru Dilantha//EN',
    ...legs.flatMap((l) => {
      const start = utc(l.date, l.dep, airport(l.from).tz), end = utc(l.date, l.dep + l.dur, airport(l.from).tz);
      return ['BEGIN:VEVENT', `UID:${l.from}${l.to}${start}@flightfare`, `DTSTAMP:${start}`, `DTSTART:${start}`, `DTEND:${end}`, `SUMMARY:${ics(`Flight ${city(l.from)} to ${city(l.to)}`)}`, `LOCATION:${ics(`${city(l.from)} (${l.from})`)}`, `DESCRIPTION:${ics(`${airline(l.k).name}${l.via ? `, change in ${city(l.via)}` : ', nonstop'}`)}`, 'END:VEVENT'];
    }),
    'END:VCALENDAR', '',
  ].join('\r\n');

export const legText = (l: Offer) => {
  const end = arrival(l), days = Math.floor(end / 1440);
  return `${fmt(l.date)}: ${city(l.from)} ${clock(l.dep)} to ${city(l.to)} ${clock(end)}${days ? ` (${fmt(add(l.date, days))})` : ''}, ${airline(l.k).name}, ${l.via ? `1 change in ${city(l.via)}` : l.stops ? `${l.stops} change${l.stops > 1 ? 's' : ''}` : 'nonstop'}`;
};
