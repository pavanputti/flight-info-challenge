import type { FlightInfoPayload } from './flight.service';

export type Extracted = Partial<Omit<FlightInfoPayload, 'comments'>>;

const carriers: Record<string, string> = {
  AA: 'American Airlines',
  AC: 'Air Canada',
  AS: 'Alaska Airlines',
  BA: 'British Airways',
  B6: 'JetBlue',
  DL: 'Delta Air Lines',
  UA: 'United Airlines',
  WN: 'Southwest Airlines',
  WS: 'WestJet',
  NK: 'Spirit Airlines',
  F9: 'Frontier Airlines',
  LH: 'Lufthansa',
  AF: 'Air France',
  EK: 'Emirates',
  AI: 'Air India',
  IB: 'Iberia',
  AM: 'Aeroméxico',
  KL: 'KLM',
  QR: 'Qatar Airways',
};
const months = [
  'jan ene',
  'feb',
  'mar',
  'apr abr',
  'may',
  'jun',
  'jul',
  'aug ago',
  'sep',
  'oct',
  'nov',
  'dec dic',
];
const pad = (n: number) => String(n).padStart(2, '0');

function calendarDate(text: string) {
  const iso = text.match(/\b(20\d\d)-(\d{1,2})-(\d{1,2})\b/);
  const written = text.match(
    /\b(?:(\d{1,2})\s*(?:de\s+|-)?([a-z]{3,10})|([a-z]{3,10})\s+(\d{1,2}))(?:,?\s+(?:de\s+)?|-)(20\d\d)\b/i,
  );
  const numeric = text.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d\d)\b/);
  let year, month, day;
  if (iso) [year, month, day] = iso.slice(1).map(Number);
  else if (written) {
    year = +written[5];
    day = +(written[1] || written[4]);
    const name = (written[2] || written[3]).slice(0, 3).toLowerCase();
    month = 1 + months.findIndex((m) => m.split(' ').includes(name));
  } else if (
    numeric &&
    (+numeric[1] > 12 || +numeric[2] > 12 || +numeric[1] === +numeric[2])
  ) {
    year = +numeric[3];
    day = Math.max(+numeric[1], +numeric[2]);
    month = Math.min(+numeric[1], +numeric[2]);
  } else return;
  const value = year + '-' + pad(month) + '-' + pad(day);
  const parsed = new Date(value);
  if (Number.isFinite(+parsed) && parsed.toISOString().startsWith(value))
    return value;
  return undefined;
}

export function extractFlight(raw: string): Extracted {
  const text = raw
    .replace(/\r/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .trim();
  const result: Extracted = {};
  const matches = [
    ...text
      .toUpperCase()
      .matchAll(/\b([A-Z][A-Z0-9]|\d[A-Z])[ -]?(\d{1,4}[A-Z]?)\b/g),
  ].filter(
    (m) =>
      carriers[m[1]] ||
      /(?:flight|vuelo)(?: number| no\.?)?[: #\s-]*$/i.test(
        text.slice(0, m.index),
      ),
  );
  const flights = [...new Set(matches.map((m) => m[1] + ' ' + m[2]))];
  const arrivals = [
    ...text.matchAll(/\b(?:arriv(?:al|es?|ing)|arr|llegada|llega)\b/gi),
  ];
  // Avoid combining one segment's flight number with another's arrival.
  if (flights.length > 1) throw new Error('segments');
  const airline = text
    .match(
      /(?:^|\n)\s*(?:airline|carrier|aerolínea)\s*[:\-]\s*([^\n|]{2,65})/i,
    )?.[1]
    ?.split(/\s+(?:flight|vuelo|arrival)\b/i)[0]
    .trim();
  if (matches.length) {
    result.flightNumber = flights[0];
    const name = carriers[matches[0][1]];
    if (name) result.airline = name;
  }
  if (airline) result.airline = airline;
  const number = text.match(
    /\b(?:flight(?: number| no\.?)?|vuelo)[: #\s-]+(\d{1,4})\b(?![:/])/i,
  );
  if (!result.flightNumber && number) result.flightNumber = number[1];
  const arrival = arrivals
    .map((m) => {
      const start = m.index! + m[0].length;
      return text
        .slice(start, start + 100)
        .split(
          /\b(?:depart\w*|salida|arriv\w*|llegada|duration|boarding|embarque|booking|purchase|reserv\w*)\b/i,
        )[0];
    })
    .join('\n');
  const date = calendarDate(arrival);
  if (date) result.arrivalDate = date;
  const time = arrival.match(/\b(\d{1,2}):([0-5]\d)\s*([ap]\.?m\.?)?/i);
  if (time) {
    let h = +time[1];
    if (time[3] && h >= 1 && h <= 12)
      h = (h % 12) + (time[3][0].toLowerCase() === 'p' ? 12 : 0);
    else if (time[3]) h = 99;
    if (h < 24) result.arrivalTime = pad(h) + ':' + time[2];
  }
  const guests = text.match(
    /(?:guests|passengers|travelers|pasajeros|huéspedes)\s*[:\-]?\s*([1-9]\d?)\b/i,
  );
  if (guests) result.numOfGuests = +guests[1];
  return result;
}
