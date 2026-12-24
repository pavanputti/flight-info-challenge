import { flightStates, FlightState, FlightUpdate } from './flight-tracking';
// All identities, flight times and assignments are fictional. Only scenario
// choices and progress are shared, never the guest's submitted itineraries.
export const samples = [
  {
    name: 'Alex Rivera',
    flight: 'AA 204',
    hour: 14,
    minute: 10,
    terminal: 3,
    guests: 2,
  },
  {
    name: 'Maya Chen',
    flight: 'UA 785',
    hour: 15,
    minute: 25,
    terminal: 3,
    guests: 3,
  },
  {
    name: 'Sam Ortiz',
    flight: 'DL 312',
    hour: 17,
    minute: 15,
    terminal: 2,
    guests: 1,
  },
  {
    name: 'Jamie Lee',
    flight: 'AC 410',
    hour: 18,
    minute: 40,
    terminal: 4,
    guests: 4,
  },
] as const;
export const replacements = [
  {
    flight: 'DL 618',
    hour: 21,
    minute: 5,
    terminal: 3,
  },
  { flight: 'AA 905', hour: 22, minute: 15, terminal: 3 },
];
export const stages = [
  'waiting',
  'driving',
  'arrived',
  'picked',
  'complete',
] as const;
export type Stage = (typeof stages)[number];
export interface Pickup {
  status: FlightState;
  offsetMinutes: number;
  stage: Stage;
  missed: boolean;
  replacement: number;
  // One pending alert per trip, retaining the pickup before the first unseen change.
  alert: {
    previous: number | null;
    reason: 'flight' | 'missed' | 'replacement' | 'added';
  } | null;
}
export type Action = 'advance' | 'add' | 'missed' | 'rebooked' | 'ack';
function sample(status: FlightState = 'scheduled', offsetMinutes = 0): Pickup {
  return {
    status,
    offsetMinutes,
    stage: 'waiting',
    missed: false,
    replacement: 0,
    alert: null,
  };
}
export function initialPickups(): Pickup[] {
  return [sample(), sample('delayed', 45), sample('cancelled')];
}
function validOffset(n: number) {
  return Number.isInteger(n) && Math.abs(n) <= 1440;
}
export function readPickups(json: string | null): Pickup[] {
  try {
    const rows = JSON.parse(json ?? 'null');
    if (
      Array.isArray(rows) &&
      (rows.length === 3 || rows.length === 4) &&
      rows.every(
        ({ status, stage, offsetMinutes, missed, replacement, alert }) =>
          flightStates.includes(status) &&
          stages.includes(stage) &&
          validOffset(offsetMinutes) &&
          typeof missed === 'boolean' &&
          [0, 1, 2].includes(replacement) &&
          (alert === null ||
            (['flight', 'missed', 'replacement', 'added'].includes(
              alert.reason,
            ) &&
              (alert.previous === null || Number.isInteger(alert.previous)))),
      )
    ) {
      return rows.map(
        ({ status, stage, offsetMinutes, missed, replacement, alert }) => ({
          status,
          offsetMinutes,
          stage,
          missed,
          replacement,
          alert: alert && { reason: alert.reason, previous: alert.previous },
        }),
      );
    }
  } catch {
    /* Reset incomplete browser data. */
  }
  return initialPickups();
}
export function held(row: Pickup) {
  return row.missed || row.status === 'cancelled' || row.status === 'diverted';
}
export function finished(row: Pickup) {
  return row.stage === 'picked' || row.stage === 'complete';
}
export function available(row: Pickup): Action[] {
  if (row.stage === 'complete') return [];
  if (row.stage === 'picked') return ['advance'];
  if (held(row)) return ['rebooked'];
  return ['advance', 'missed', 'rebooked'];
}
export function details(row: Pickup, i: number) {
  const guest = samples[i];
  const flight = replacements[row.replacement - 1] ?? guest;
  const scheduled = flight.hour * 60 + flight.minute;
  const arrival = scheduled + row.offsetMinutes;
  return {
    ...guest,
    ...flight,
    ...row,
    id: i,
    scheduled,
    arrival: held(row) ? null : arrival,
    pickup: held(row) ? null : arrival + 45,
  };
}
function notify(
  rows: Pickup[],
  i: number,
  next: Pickup,
  reason: NonNullable<Pickup['alert']>['reason'],
) {
  const row = rows[i];
  const previous = row.alert ? row.alert.previous : details(row, i).pickup;
  return rows.map((old, index) =>
    index === i ? { ...next, alert: { previous, reason } } : old,
  );
}
export function updateFlight(rows: Pickup[], event: FlightUpdate): Pickup[] {
  const i = event.tripId;
  const row = rows[i];
  if (
    !row ||
    row.missed ||
    finished(row) ||
    details(row, i).flight !== event.flight ||
    !validOffset(event.offsetMinutes) ||
    (row.status === event.status && row.offsetMinutes === event.offsetMinutes)
  )
    return rows;
  const next = {
    ...row,
    status: event.status,
    offsetMinutes: event.offsetMinutes,
  };
  if (held(next)) next.stage = 'waiting';
  return notify(rows, i, next, 'flight');
}
export function change(rows: Pickup[], i: number, action: Action): Pickup[] {
  if (action === 'add')
    return rows.length < samples.length
      ? [...rows, { ...sample(), alert: { previous: null, reason: 'added' } }]
      : rows;
  const row = rows[i];
  if (!row) return rows;
  if (action === 'ack')
    return rows.map((old, index) =>
      index === i ? { ...old, alert: null } : old,
    );
  if (!available(row).includes(action)) return rows;
  if (action === 'missed')
    return notify(
      rows,
      i,
      { ...row, missed: true, stage: 'waiting' },
      'missed',
    );
  if (action === 'rebooked')
    return notify(
      rows,
      i,
      { ...sample(), replacement: row.replacement === 1 ? 2 : 1 },
      'replacement',
    );
  return rows.map((old, index) =>
    index === i
      ? { ...row, stage: stages[stages.indexOf(row.stage) + 1] }
      : old,
  );
}
