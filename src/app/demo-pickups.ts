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
export const replacement = {
  flight: 'DL 618',
  hour: 21,
  minute: 5,
  terminal: 3,
};
export const scenarios = [
  'scheduled',
  'delayed',
  'missed',
  'cancelled',
  'rebooked',
] as const;
export const stages = [
  'waiting',
  'driving',
  'arrived',
  'picked',
  'complete',
] as const;
export type Scenario = (typeof scenarios)[number];
export type Stage = (typeof stages)[number];
export interface Pickup {
  scenario: Scenario;
  stage: Stage;
}
export type Action = Scenario | 'advance' | 'add';
export function initialPickups(): Pickup[] {
  return [
    { scenario: 'scheduled', stage: 'waiting' },
    { scenario: 'delayed', stage: 'waiting' },
    { scenario: 'cancelled', stage: 'waiting' },
  ];
}
export function readPickups(json: string | null): Pickup[] {
  try {
    const rows = JSON.parse(json ?? 'null');
    if (
      Array.isArray(rows) &&
      (rows.length === 3 || rows.length === 4) &&
      rows.every(
        (row) =>
          scenarios.includes(row?.scenario) &&
          stages.includes(row?.stage) &&
          (!held(row) || row.stage === 'waiting'),
      )
    ) {
      return rows.map(({ scenario, stage }) => ({ scenario, stage }));
    }
  } catch {
    /* Discard an incomplete local demo. */
  }
  return initialPickups();
}
export function held(row: Pickup) {
  return row.scenario === 'missed' || row.scenario === 'cancelled';
}
export function available(row: Pickup): Action[] {
  if (row.stage === 'complete') return [];
  if (held(row)) return ['rebooked'];
  if (row.stage === 'picked') return ['advance'];
  const actions: Action[] = ['advance', 'missed', 'cancelled'];
  if (row.scenario === 'scheduled') actions.push('delayed');
  if (row.scenario === 'delayed') actions.push('scheduled');
  return actions;
}
export function change(rows: Pickup[], i: number, action: Action): Pickup[] {
  if (action === 'add')
    return rows.length < samples.length
      ? [...rows, { scenario: 'scheduled', stage: 'waiting' }]
      : rows;
  if (!rows[i] || !available(rows[i]).includes(action)) return rows;
  const row = rows[i];
  const next: Pickup =
    action === 'advance'
      ? { ...row, stage: stages[stages.indexOf(row.stage) + 1] }
      : {
          scenario: action,
          stage:
            action === 'missed' || action === 'cancelled'
              ? 'waiting'
              : row.stage,
        };
  return rows.map((old, index) => (index === i ? next : old));
}
export function details(row: Pickup, i: number) {
  const guest = samples[i];
  const flight = row.scenario === 'rebooked' ? replacement : guest;
  const scheduled = flight.hour * 60 + flight.minute;
  const arrival = scheduled + (row.scenario === 'delayed' ? 45 : 0);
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
