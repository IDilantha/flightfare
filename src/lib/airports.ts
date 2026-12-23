export type Region = 'Sri Lanka' | 'India' | 'South Asia' | 'South-East Asia' | 'East Asia' | 'Middle East' | 'Europe' | 'Africa' | 'Oceania' | 'North America';

export interface Airport {
  code: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  tz: string;
  region: Region;
  /** City code used by price feeds when a city has several airports. */
  metro?: string;
}

type Row = [code: string, city: string, country: string, lat: number, lon: number, tz: string, metro?: string];

const ROWS: Record<Region, Row[]> = {
  'Sri Lanka': [
    ['CMB', 'Colombo', 'Sri Lanka', 7.18, 79.88, 'Asia/Colombo'],
    ['JAF', 'Jaffna', 'Sri Lanka', 9.79, 80.07, 'Asia/Colombo'],
  ],
  India: [
    ['MAA', 'Chennai', 'India', 12.99, 80.17, 'Asia/Kolkata'],
    ['BLR', 'Bengaluru', 'India', 13.2, 77.71, 'Asia/Kolkata'],
    ['HYD', 'Hyderabad', 'India', 17.24, 78.43, 'Asia/Kolkata'],
    ['COK', 'Kochi', 'India', 10.15, 76.4, 'Asia/Kolkata'],
    ['TRV', 'Thiruvananthapuram', 'India', 8.48, 76.92, 'Asia/Kolkata'],
    ['BOM', 'Mumbai', 'India', 19.09, 72.87, 'Asia/Kolkata'],
    ['DEL', 'Delhi', 'India', 28.56, 77.1, 'Asia/Kolkata'],
    ['CCU', 'Kolkata', 'India', 22.65, 88.45, 'Asia/Kolkata'],
  ],
  'South Asia': [
    ['MLE', 'Malé', 'Maldives', 4.19, 73.53, 'Indian/Maldives'],
    ['DAC', 'Dhaka', 'Bangladesh', 23.84, 90.4, 'Asia/Dhaka'],
    ['KTM', 'Kathmandu', 'Nepal', 27.7, 85.36, 'Asia/Kathmandu'],
    ['KHI', 'Karachi', 'Pakistan', 24.91, 67.16, 'Asia/Karachi'],
    ['LHE', 'Lahore', 'Pakistan', 31.52, 74.4, 'Asia/Karachi'],
  ],
  'South-East Asia': [
    ['SIN', 'Singapore', 'Singapore', 1.36, 103.99, 'Asia/Singapore'],
    ['KUL', 'Kuala Lumpur', 'Malaysia', 2.75, 101.71, 'Asia/Kuala_Lumpur'],
    ['PEN', 'Penang', 'Malaysia', 5.3, 100.28, 'Asia/Kuala_Lumpur'],
    ['LGK', 'Langkawi', 'Malaysia', 6.33, 99.73, 'Asia/Kuala_Lumpur'],
    ['BKK', 'Bangkok', 'Thailand', 13.69, 100.75, 'Asia/Bangkok'],
    ['HKT', 'Phuket', 'Thailand', 8.11, 98.32, 'Asia/Bangkok'],
    ['CNX', 'Chiang Mai', 'Thailand', 18.77, 98.96, 'Asia/Bangkok'],
    ['DPS', 'Bali', 'Indonesia', -8.75, 115.17, 'Asia/Makassar'],
    ['CGK', 'Jakarta', 'Indonesia', -6.13, 106.66, 'Asia/Jakarta', 'JKT'],
    ['MNL', 'Manila', 'Philippines', 14.51, 121.02, 'Asia/Manila'],
    ['SGN', 'Ho Chi Minh City', 'Vietnam', 10.82, 106.66, 'Asia/Ho_Chi_Minh'],
    ['HAN', 'Hanoi', 'Vietnam', 21.22, 105.81, 'Asia/Ho_Chi_Minh'],
    ['PNH', 'Phnom Penh', 'Cambodia', 11.36, 104.92, 'Asia/Phnom_Penh'],
  ],
  'East Asia': [
    ['HKG', 'Hong Kong', 'Hong Kong', 22.31, 113.91, 'Asia/Hong_Kong'],
    ['TPE', 'Taipei', 'Taiwan', 25.08, 121.23, 'Asia/Taipei'],
    ['CAN', 'Guangzhou', 'China', 23.39, 113.3, 'Asia/Shanghai'],
    ['PVG', 'Shanghai', 'China', 31.14, 121.81, 'Asia/Shanghai', 'SHA'],
    ['PEK', 'Beijing', 'China', 40.08, 116.6, 'Asia/Shanghai', 'BJS'],
    ['ICN', 'Seoul', 'South Korea', 37.46, 126.44, 'Asia/Seoul', 'SEL'],
    ['NRT', 'Tokyo', 'Japan', 35.77, 140.39, 'Asia/Tokyo', 'TYO'],
    ['KIX', 'Osaka', 'Japan', 34.43, 135.24, 'Asia/Tokyo', 'OSA'],
  ],
  'Middle East': [
    ['DXB', 'Dubai', 'UAE', 25.25, 55.36, 'Asia/Dubai'],
    ['AUH', 'Abu Dhabi', 'UAE', 24.43, 54.65, 'Asia/Dubai'],
    ['SHJ', 'Sharjah', 'UAE', 25.33, 55.52, 'Asia/Dubai'],
    ['DOH', 'Doha', 'Qatar', 25.27, 51.61, 'Asia/Qatar'],
    ['MCT', 'Muscat', 'Oman', 23.59, 58.28, 'Asia/Muscat'],
    ['BAH', 'Bahrain', 'Bahrain', 26.27, 50.63, 'Asia/Bahrain'],
    ['KWI', 'Kuwait City', 'Kuwait', 29.23, 47.97, 'Asia/Kuwait'],
    ['RUH', 'Riyadh', 'Saudi Arabia', 24.96, 46.7, 'Asia/Riyadh'],
    ['JED', 'Jeddah', 'Saudi Arabia', 21.68, 39.16, 'Asia/Riyadh'],
  ],
  Europe: [
    ['IST', 'Istanbul', 'Türkiye', 41.28, 28.75, 'Europe/Istanbul'],
    ['LHR', 'London', 'United Kingdom', 51.47, -0.45, 'Europe/London', 'LON'],
    ['MAN', 'Manchester', 'United Kingdom', 53.36, -2.27, 'Europe/London'],
    ['CDG', 'Paris', 'France', 49.01, 2.55, 'Europe/Paris', 'PAR'],
    ['AMS', 'Amsterdam', 'Netherlands', 52.31, 4.76, 'Europe/Amsterdam'],
    ['FRA', 'Frankfurt', 'Germany', 50.03, 8.57, 'Europe/Berlin'],
    ['MUC', 'Munich', 'Germany', 48.35, 11.79, 'Europe/Berlin'],
    ['ZRH', 'Zurich', 'Switzerland', 47.46, 8.55, 'Europe/Zurich'],
    ['VIE', 'Vienna', 'Austria', 48.11, 16.57, 'Europe/Vienna'],
    ['MXP', 'Milan', 'Italy', 45.63, 8.72, 'Europe/Rome', 'MIL'],
    ['FCO', 'Rome', 'Italy', 41.8, 12.24, 'Europe/Rome', 'ROM'],
    ['MAD', 'Madrid', 'Spain', 40.47, -3.56, 'Europe/Madrid'],
    ['BCN', 'Barcelona', 'Spain', 41.3, 2.08, 'Europe/Madrid'],
  ],
  Africa: [
    ['CAI', 'Cairo', 'Egypt', 30.12, 31.41, 'Africa/Cairo'],
    ['ADD', 'Addis Ababa', 'Ethiopia', 8.98, 38.8, 'Africa/Addis_Ababa'],
    ['NBO', 'Nairobi', 'Kenya', -1.32, 36.93, 'Africa/Nairobi'],
    ['JNB', 'Johannesburg', 'South Africa', -26.14, 28.24, 'Africa/Johannesburg'],
    ['MRU', 'Mauritius', 'Mauritius', -20.43, 57.68, 'Indian/Mauritius'],
    ['SEZ', 'Seychelles', 'Seychelles', -4.67, 55.52, 'Indian/Mahe'],
  ],
  Oceania: [
    ['PER', 'Perth', 'Australia', -31.94, 115.97, 'Australia/Perth'],
    ['MEL', 'Melbourne', 'Australia', -37.67, 144.84, 'Australia/Melbourne'],
    ['SYD', 'Sydney', 'Australia', -33.95, 151.18, 'Australia/Sydney'],
    ['BNE', 'Brisbane', 'Australia', -27.38, 153.12, 'Australia/Brisbane'],
    ['AKL', 'Auckland', 'New Zealand', -37.01, 174.79, 'Pacific/Auckland'],
  ],
  'North America': [
    ['JFK', 'New York', 'United States', 40.64, -73.78, 'America/New_York', 'NYC'],
    ['LAX', 'Los Angeles', 'United States', 33.94, -118.41, 'America/Los_Angeles'],
    ['SFO', 'San Francisco', 'United States', 37.62, -122.38, 'America/Los_Angeles'],
    ['YYZ', 'Toronto', 'Canada', 43.68, -79.63, 'America/Toronto', 'YTO'],
  ],
};

export const REGIONS = Object.keys(ROWS) as Region[];

export const AIRPORTS: Airport[] = REGIONS.flatMap((region) =>
  ROWS[region].map(([code, city, country, lat, lon, tz, metro]) => ({ code, city, country, lat, lon, tz, metro, region })),
);

const BY_CODE = new Map(AIRPORTS.map((a) => [a.code, a]));
const BY_METRO = new Map(AIRPORTS.filter((a) => a.metro).map((a) => [a.metro!, a.code]));

export const airport = (code: string): Airport => {
  const a = BY_CODE.get(code);
  if (!a) throw new Error(`Unknown airport ${code}`);
  return a;
};
export const isAirport = (code: string) => BY_CODE.has(code);
export const city = (code: string) => BY_CODE.get(code)?.city ?? code;
/** Turns a feed's airport or city code into one of ours, or null. */
export const toOurCode = (code: string) => (BY_CODE.has(code) ? code : (BY_METRO.get(code) ?? null));
export const inRegions = (...r: Region[]) => AIRPORTS.filter((a) => r.includes(a.region)).map((a) => a.code);

const kmMemo = new Map<string, number>();
export function km(a: string, b: string): number {
  const key = a < b ? a + b : b + a;
  let v = kmMemo.get(key);
  if (v === undefined) {
    const r = Math.PI / 180, p = airport(a), q = airport(b);
    const x = Math.sin(((q.lat - p.lat) * r) / 2) ** 2 + Math.cos(p.lat * r) * Math.cos(q.lat * r) * Math.sin(((q.lon - p.lon) * r) / 2) ** 2;
    kmMemo.set(key, (v = 12742 * Math.asin(Math.sqrt(x))));
  }
  return v;
}

/** Short trips on the ground that make a neighbouring airport worth checking. Costs are rough, in LKR. */
export const GROUND: { a: string; b: string; by: string; cost: number; hours: number }[] = [
  { a: 'CMB', b: 'JAF', by: 'train or bus', cost: 3000, hours: 8 },
  { a: 'SIN', b: 'KUL', by: 'bus', cost: 6500, hours: 6 },
  { a: 'KUL', b: 'PEN', by: 'train', cost: 5500, hours: 5 },
  { a: 'DXB', b: 'SHJ', by: 'taxi', cost: 5000, hours: 1 },
  { a: 'DXB', b: 'AUH', by: 'bus', cost: 3000, hours: 2 },
  { a: 'MAA', b: 'BLR', by: 'train', cost: 3500, hours: 5 },
  { a: 'COK', b: 'TRV', by: 'train', cost: 1500, hours: 4 },
  { a: 'CAN', b: 'HKG', by: 'train', cost: 9000, hours: 2 },
  { a: 'LHR', b: 'MAN', by: 'train', cost: 20000, hours: 3 },
  { a: 'FRA', b: 'MUC', by: 'train', cost: 18000, hours: 4 },
  { a: 'MXP', b: 'ZRH', by: 'train', cost: 20000, hours: 4 },
  { a: 'MXP', b: 'FCO', by: 'train', cost: 18000, hours: 4 },
  { a: 'NRT', b: 'KIX', by: 'bullet train', cost: 32000, hours: 4 },
];
