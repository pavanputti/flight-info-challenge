export const carriers: Record<string, string> = {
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

export const airlines = Object.values(carriers).sort((a, b) =>
  a.localeCompare(b, 'en'),
);
const codes = new Map(
  Object.entries(carriers).map(([code, name]) => [name, code]),
);

export function airlineCode(name: string) {
  return codes.get(name) ?? '';
}

// Strip a matching carrier only from a complete flight number.
export function flightDigits(code: string, value: string) {
  if (!code || value.slice(0, 2).toUpperCase() !== code) return value;
  const match = value.slice(2).match(/^ *-? *(\d+[a-z]?)$/i);
  return match ? match[1] : value;
}
