import { inRegions, REGIONS, type Region } from './airports.ts';

export type Cabin = 'E' | 'P' | 'B' | 'F';
export const CABINS: Record<Cabin, { name: string; factor: number }> = {
  E: { name: 'Economy', factor: 1 },
  P: { name: 'Premium economy', factor: 1.65 },
  B: { name: 'Business', factor: 3.2 },
  F: { name: 'First', factor: 5.4 },
};

export interface Airline {
  code: string;
  name: string;
  /** Official website, without https://www. */
  site: string;
  colour: string;
  /** The rest is only used to estimate fares when no live price is known. */
  hubs: string[];
  serves: Set<string>;
  level: number;
  cabins: string;
  /** Checked bag in the cheapest economy fare, in kg. 0 means cabin bag only. */
  bag: number;
}

const net = (s: string) =>
  new Set(
    s.split(' ').flatMap((t) => (t.startsWith('@') ? inRegions(REGIONS.find((r) => r.replace(/[ -]/g, '') === t.slice(1)) as Region) : [t])).filter(Boolean),
  );

type Row = [code: string, name: string, site: string, colour: string, hubs: string, serves: string, level: number, cabins: string, bag: number];

const ROWS: Row[] = [
  ['UL', 'SriLankan Airlines', 'srilankan.com', '#0a6480', 'CMB', 'MAA BOM DEL BLR HYD COK TRV MLE DAC KTM KHI LHE SIN KUL BKK CGK DXB AUH DOH RUH KWI LHR CDG FRA NRT ICN CAN MEL SYD', 1, 'EB', 30],
  ['8D', 'FitsAir', 'fitsair.com', '#a34a08', 'CMB', 'MAA DXB MLE DAC KUL', 0.74, 'E', 0],
  ['6E', 'IndiGo', 'goindigo.in', '#17308f', 'MAA BOM DEL BLR HYD', 'CMB JAF SIN BKK KUL HKT DPS PEN LGK DXB AUH SHJ DOH RUH JED KWI BAH MCT MLE DAC KTM IST CGK HAN SGN CCU COK TRV', 0.82, 'E', 15],
  ['AI', 'Air India', 'airindia.com', '#a5122a', 'DEL BOM', 'CMB @India KTM DAC MLE SIN BKK KUL HKT DPS HKG ICN NRT DXB RUH JED LHR CDG FRA ZRH VIE MXP AMS MEL SYD JFK SFO YYZ', 0.95, 'EPBF', 23],
  ['SQ', 'Singapore Airlines', 'singaporeair.com', '#14305c', 'SIN', 'CMB @India MLE DAC KTM @SouthEastAsia @EastAsia DXB IST LHR MAN CDG AMS FRA MUC ZRH MXP FCO BCN JNB @Oceania JFK LAX SFO', 1.24, 'EPBF', 25],
  ['TR', 'Scoot', 'flyscoot.com', '#7a5b00', 'SIN', 'BKK HKT CNX KUL PEN LGK CGK DPS MNL SGN HAN HKG TPE CAN ICN NRT KIX PER SYD MEL MAA TRV', 0.72, 'E', 0],
  ['MH', 'Malaysia Airlines', 'malaysiaairlines.com', '#1d3f94', 'KUL', 'CMB @India MLE DAC KTM @SouthEastAsia @EastAsia DOH JED LHR CDG @Oceania', 0.96, 'EB', 20],
  ['AK', 'AirAsia', 'airasia.com', '#c8102e', 'KUL', 'CMB MAA BLR HYD COK TRV CCU MLE SIN PEN LGK BKK HKT CNX DPS CGK MNL SGN HAN PNH HKG CAN', 0.75, 'E', 0],
  ['TG', 'Thai Airways', 'thaiairways.com', '#5b2a86', 'BKK', 'CMB MAA BOM DEL BLR HYD CCU DAC KTM KHI LHE @SouthEastAsia @EastAsia IST LHR CDG FRA MUC ZRH MXP PER MEL SYD', 1.07, 'EB', 25],
  ['VZ', 'Thai Vietjet Air', 'vietjetair.com', '#b01c2e', 'BKK', 'HKT CNX SIN SGN HAN PNH TPE KIX DPS', 0.7, 'E', 0],
  ['VN', 'Vietnam Airlines', 'vietnamairlines.com', '#0b5a72', 'SGN HAN', 'SIN KUL BKK PNH CGK DPS MNL HKG TPE CAN PVG ICN NRT KIX DEL BOM LHR CDG FRA MUC SYD MEL', 0.95, 'EPB', 23],
  ['GA', 'Garuda Indonesia', 'garuda-indonesia.com', '#0d5c63', 'CGK DPS', 'SIN KUL BKK HKG PVG ICN NRT JED DOH AMS SYD MEL', 1.02, 'EBF', 20],
  ['CX', 'Cathay Pacific', 'cathaypacific.com', '#0b5f5c', 'HKG', 'SIN KUL PEN BKK HKT DPS CGK MNL SGN HAN PNH TPE PVG PEK ICN NRT KIX DEL BOM MAA BLR HYD DAC DXB RUH LHR MAN CDG FRA MUC ZRH MXP AMS MAD BCN FCO PER MEL SYD BNE AKL JFK LAX SFO YYZ', 1.2, 'EPBF', 23],
  ['CZ', 'China Southern', 'csair.com', '#0a5fa5', 'CAN', 'DAC KTM DEL @SouthEastAsia PVG PEK ICN NRT KIX DXB RUH IST LHR CDG AMS FCO NBO @Oceania LAX SFO JFK YYZ', 0.8, 'EPB', 23],
  ['KE', 'Korean Air', 'koreanair.com', '#0b4a8f', 'ICN', 'SIN KUL PEN BKK HKT CNX DPS CGK MNL SGN HAN PNH HKG TPE CAN PVG PEK NRT KIX DEL KTM DXB IST LHR CDG FRA AMS ZRH VIE FCO MXP MAD BCN SYD BNE AKL JFK LAX SFO YYZ', 1.18, 'EBF', 23],
  ['NH', 'ANA', 'ana.co.jp', '#13448f', 'NRT', 'SIN KUL BKK CGK MNL SGN HAN HKG TPE CAN PVG PEK ICN DEL BOM MAA LHR CDG FRA MUC VIE PER SYD JFK LAX SFO', 1.2, 'EPBF', 46],
  ['EK', 'Emirates', 'emirates.com', '#a3101f', 'DXB', 'CMB @India MLE DAC KHI LHE @SouthEastAsia @EastAsia BAH KWI RUH JED @Europe @Africa @Oceania @NorthAmerica', 1.15, 'EPBF', 25],
  ['FZ', 'flydubai', 'flydubai.com', '#8a4a00', 'DXB', 'CMB HYD CCU MLE DAC KTM KHI LHE DOH MCT BAH KWI RUH JED IST KUL LGK PEN ADD', 0.83, 'EB', 20],
  ['EY', 'Etihad Airways', 'etihad.com', '#6d5520', 'AUH', 'CMB @India MLE DAC KTM KHI LHE SIN KUL BKK HKT CGK DPS MNL HAN HKG TPE PVG PEK ICN NRT DOH BAH KWI RUH JED IST LHR MAN CDG AMS FRA MUC ZRH VIE MXP FCO MAD BCN CAI ADD NBO JNB SEZ MEL SYD JFK YYZ', 1.08, 'EBF', 25],
  ['G9', 'Air Arabia', 'airarabia.com', '#a81a20', 'SHJ', 'CMB @India DAC KTM KHI LHE KUL BKK HKT DOH MCT BAH KWI RUH JED CAI NBO ADD VIE MXP', 0.77, 'E', 0],
  ['QR', 'Qatar Airways', 'qatarairways.com', '#661638', 'DOH', 'CMB @India MLE DAC KTM KHI LHE @SouthEastAsia @EastAsia DXB AUH SHJ MCT BAH KWI RUH JED @Europe @Africa @Oceania @NorthAmerica', 1.12, 'EBF', 25],
  ['WY', 'Oman Air', 'omanair.com', '#7b5a1e', 'MCT', 'CMB MAA BOM DEL BLR HYD COK TRV MLE DAC KTM KHI KUL BKK HKT CGK MNL DXB DOH KWI BAH RUH JED LHR CDG FRA MUC ZRH MXP FCO AMS IST CAI', 0.92, 'EB', 23],
  ['GF', 'Gulf Air', 'gulfair.com', '#7a4d16', 'BAH', 'CMB MAA BOM DEL HYD BLR COK MLE DAC KHI LHE BKK SIN MNL PVG CAN DXB AUH DOH KWI RUH JED LHR MAN CDG FRA MUC MXP FCO IST CAI NBO', 0.88, 'EB', 23],
  ['KU', 'Kuwait Airways', 'kuwaitairways.com', '#0a4d8c', 'KWI', 'CMB MAA BOM DEL HYD COK TRV DAC KTM KHI LHE BKK MNL DXB DOH RUH JED CAI IST LHR CDG FRA MUC MXP FCO MAD JFK', 0.86, 'EB', 23],
  ['SV', 'Saudia', 'saudia.com', '#1f5a3a', 'JED RUH', 'CMB @India DAC KHI LHE MLE KUL SIN BKK CGK MNL CAN DXB AUH DOH KWI BAH MCT CAI ADD NBO JNB MRU IST LHR MAN CDG AMS FRA MUC ZRH VIE MXP FCO MAD BCN JFK LAX YYZ', 0.9, 'EB', 23],
  ['TK', 'Turkish Airlines', 'turkishairlines.com', '#b01224', 'IST', 'CMB MLE DEL BOM DAC KTM KHI LHE SIN KUL BKK HKT DPS CGK MNL SGN HAN HKG TPE CAN PVG PEK ICN NRT KIX @MiddleEast @Europe @Africa MEL SYD @NorthAmerica', 1.1, 'EB', 25],
  ['LH', 'Lufthansa', 'lufthansa.com', '#0b2a55', 'FRA MUC', 'DEL BOM BLR MAA HYD SIN BKK HKG PVG PEK ICN NRT KIX DXB RUH CAI ADD JNB @Europe @NorthAmerica', 1.16, 'EPBF', 23],
  ['BA', 'British Airways', 'britishairways.com', '#0b2f6b', 'LHR', 'DEL BOM MAA BLR HYD MLE SIN KUL BKK HKG PVG NRT DXB DOH RUH JED BAH CAI NBO JNB MRU SYD @Europe @NorthAmerica', 1.17, 'EPBF', 23],
  ['AF', 'Air France', 'airfrance.com', '#0a2a66', 'CDG', 'DEL BOM BLR SIN BKK HKT MNL SGN HKG TPE PVG PEK ICN NRT KIX DXB RUH CAI NBO JNB MRU @Europe @NorthAmerica', 1.14, 'EPB', 23],
  ['KL', 'KLM', 'klm.com', '#0a6fa8', 'AMS', 'DEL BOM BLR HYD SIN KUL DPS CGK MNL HKG TPE PVG PEK ICN NRT KIX DXB CAI NBO JNB @Europe @NorthAmerica', 1.12, 'EPB', 23],
  ['ET', 'Ethiopian Airlines', 'ethiopianairlines.com', '#1d6a35', 'ADD', 'DEL BOM MAA BLR HYD KHI DAC BKK SIN KUL CGK MNL HKG CAN PVG PEK ICN NRT @MiddleEast LHR MAN CDG FRA VIE ZRH MXP FCO MAD IST CAI NBO JNB SEZ JFK YYZ', 0.88, 'EB', 46],
  ['QF', 'Qantas', 'qantas.com', '#b3122b', 'SYD MEL BNE PER', 'SIN BKK DPS CGK MNL HKG NRT DEL BLR LHR CDG JNB AKL LAX SFO JFK SYD MEL BNE PER', 1.2, 'EPBF', 30],
];

export const AIRLINES: Airline[] = ROWS.map(([code, name, site, colour, hubs, serves, level, cabins, bag]) => ({
  code, name, site, colour, hubs: hubs.split(' '), serves: net(serves), level, cabins, bag,
}));

/** Airlines a live price may name that FlightFare does not estimate. */
const MORE: [string, string, string][] = [
  ['IX', 'Air India Express', 'airindiaexpress.com'], ['BG', 'Biman Bangladesh', 'biman-airlines.com'], ['PK', 'PIA', 'piac.com.pk'],
  ['RA', 'Nepal Airlines', 'nepalairlines.com.np'], ['OD', 'Batik Air Malaysia', 'batikair.com.my'], ['FD', 'Thai AirAsia', 'airasia.com'],
  ['PG', 'Bangkok Airways', 'bangkokair.com'], ['VJ', 'Vietjet Air', 'vietjetair.com'], ['PR', 'Philippine Airlines', 'philippineairlines.com'],
  ['5J', 'Cebu Pacific', 'cebupacificair.com'], ['CI', 'China Airlines', 'china-airlines.com'], ['BR', 'EVA Air', 'evaair.com'],
  ['CA', 'Air China', 'airchina.com'], ['MU', 'China Eastern', 'ceair.com'], ['OZ', 'Asiana Airlines', 'flyasiana.com'], ['JL', 'Japan Airlines', 'jal.co.jp'],
  ['J9', 'Jazeera Airways', 'jazeeraairways.com'], ['XY', 'flynas', 'flynas.com'], ['LX', 'Swiss', 'swiss.com'], ['OS', 'Austrian Airlines', 'austrian.com'],
  ['VS', 'Virgin Atlantic', 'virginatlantic.com'], ['JQ', 'Jetstar', 'jetstar.com'], ['NZ', 'Air New Zealand', 'airnewzealand.com'], ['MK', 'Air Mauritius', 'airmauritius.com'],
];

export interface AirlineInfo { code: string; name: string; site: string | null; colour: string; bag: number | null }
const INFO = new Map<string, AirlineInfo>([
  ...AIRLINES.map((a): [string, AirlineInfo] => [a.code, a]),
  ...MORE.map(([code, name, site]): [string, AirlineInfo] => [code, { code, name, site, colour: '#3f5566', bag: null }]),
]);
export const airline = (code: string): AirlineInfo => INFO.get(code) ?? { code, name: `Airline ${code}`, site: null, colour: '#3f5566', bag: null };
export const allAirlines = () => [...INFO.values()].filter((a) => a.site).sort((a, b) => a.name.localeCompare(b.name));
