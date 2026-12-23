import { airport } from './airports.ts';

/**
 * Transit notes for a Sri Lankan passport, as far as known in October 2026.
 * They are a warning to check, never a promise: the page always links to a search
 * for the official rule. Review them before a public launch.
 */
export const REVIEWED = 'October 2026';
type Level = 'ok' | 'check' | 'visa';
interface Rule { stay: [Level, string]; enter: [Level, string] }

const EU: Rule = {
  stay: ['visa', 'An airport transit visa is usually needed, even without leaving the airport. Some visas and residence permits exempt you.'],
  enter: ['visa', 'A Schengen visa is needed to collect bags and check in again.'],
};
const RULES: Record<string, Rule> = {
  Singapore: { stay: ['ok', 'No visa is needed in the transit area.'], enter: ['ok', 'Short visits need no visa, but allow time for immigration and bags.'] },
  Malaysia: { stay: ['ok', 'No visa is needed in the transit area.'], enter: ['visa', 'A Malaysian visa is needed to leave the transit area.'] },
  Thailand: { stay: ['ok', 'No visa is needed in the transit area.'], enter: ['check', 'Short visits have been visa-free. Check the current rule.'] },
  UAE: { stay: ['ok', 'No visa is needed in the transit area.'], enter: ['visa', 'A UAE visa is needed to leave the transit area.'] },
  Qatar: { stay: ['ok', 'No visa is needed in the transit area.'], enter: ['check', 'Entry rules for Qatar change often. Check before you book two tickets.'] },
  Oman: { stay: ['ok', 'No visa is needed in the transit area.'], enter: ['visa', 'A visa is needed to enter Oman.'] },
  Bahrain: { stay: ['ok', 'No visa is needed in the transit area.'], enter: ['visa', 'A visa is needed to enter Bahrain.'] },
  Kuwait: { stay: ['ok', 'No visa is needed in the transit area.'], enter: ['visa', 'A visa is needed to enter Kuwait.'] },
  'Saudi Arabia': { stay: ['ok', 'No visa is usually needed in the transit area.'], enter: ['visa', 'A visa is needed to enter Saudi Arabia.'] },
  India: { stay: ['check', 'Usually fine if you stay in the transit area on one ticket. Check the rule for a change of terminal.'], enter: ['visa', 'An Indian visa or e-Visa is needed to collect bags and check in again.'] },
  Maldives: { stay: ['ok', 'No visa is needed.'], enter: ['ok', 'A free visa is given on arrival.'] },
  'Hong Kong': { stay: ['ok', 'No visa is usually needed in the transit area.'], enter: ['visa', 'A visa is needed to enter Hong Kong.'] },
  China: { stay: ['check', 'Short transits are often visa-free. Check the rule for your airport.'], enter: ['check', 'Depends on the length of stay and your next country.'] },
  Vietnam: { stay: ['ok', 'No visa is usually needed in the transit area.'], enter: ['visa', 'An e-visa is needed to enter Vietnam.'] },
  Indonesia: { stay: ['check', 'Check if your airport has an international transit area.'], enter: ['visa', 'A visa is needed to enter Indonesia.'] },
  Japan: { stay: ['ok', 'No visa is needed in the transit area.'], enter: ['visa', 'A Japanese visa is needed to leave the transit area.'] },
  'South Korea': { stay: ['ok', 'No visa is needed in the transit area.'], enter: ['visa', 'A Korean visa is needed to leave the transit area.'] },
  'Türkiye': { stay: ['ok', 'No visa is needed in the transit area.'], enter: ['visa', 'A visa is needed to enter Türkiye.'] },
  Ethiopia: { stay: ['ok', 'No visa is usually needed in the transit area.'], enter: ['check', 'Check the e-visa rule.'] },
  France: EU, Germany: EU, Netherlands: EU, Switzerland: EU, Austria: EU, Italy: EU, Spain: EU,
  'United Kingdom': { stay: ['visa', 'A transit visa is usually needed, even without passing border control.'], enter: ['visa', 'A UK visa is needed to collect bags and check in again.'] },
  Australia: { stay: ['check', 'A free transit visa may be needed. Check before you book.'], enter: ['visa', 'An Australian visa is needed.'] },
  'United States': { stay: ['visa', 'A US visa is needed. Everyone passes through immigration.'], enter: ['visa', 'A US visa is needed.'] },
  Canada: { stay: ['visa', 'A Canadian transit visa is usually needed.'], enter: ['visa', 'A Canadian visa is needed.'] },
};

export interface TransitNote { level: Level; text: string; country: string; link: string }
/** `separate` means two tickets, so you must enter the country between them. */
export function transit(code: string, separate: boolean, passport: 'LK' | 'other'): TransitNote {
  const { country } = airport(code);
  const link = `https://www.google.com/search?q=${encodeURIComponent(`${country} transit visa ${passport === 'LK' ? 'Sri Lankan passport ' : ''}official government site`)}`;
  if (passport !== 'LK') return { level: 'check', text: 'Check the transit rule for your passport.', country, link };
  const r = RULES[country];
  const [level, text] = r ? (separate ? r.enter : r.stay) : (['check', 'Check the transit rule before you book.'] as const);
  return { level, text, country, link };
}
