import { finished, held, Pickup, stages } from '../demo-pickups';

export interface Guest {
  id: string;
  name: string;
  email: string;
}
export interface Booking {
  id: string;
  guest: string;
  day: number;
  airline: string;
  flight: string;
  time: string;
  count: number;
  status: 'scheduled' | 'delayed' | 'missed' | 'landed';
  driver: string;
  comments: string;
  terminal: number;
}
export interface Manifest {
  guests: Guest[];
  trips: Booking[];
}
export interface Simulation {
  status: Booking['status'];
  driver: string;
  stage: Pickup['stage'];
  changed: number;
}
export const dateInCancun = (now = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Cancun' }).format(now);
export function relativeDate(today: string, offset: number) {
  const date = new Date(today + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
export function clock(minutes: number) {
  return [Math.floor(minutes / 60) % 24, minutes % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':');
}

export function arrivals(
  data: Manifest,
  today: string,
  changes: Record<string, Simulation>,
) {
  return data.trips
    .map((trip) => {
      const guest = data.guests.find((g) => g.id === trip.guest)!;
      const state = changes[trip.id] ?? {
        status: trip.status,
        driver: trip.driver,
        stage: trip.status === 'landed' ? 'complete' : 'waiting',
        changed: 0,
      };
      const pickup: Pickup = {
        missed: state.status === 'missed',
        status: state.status === 'missed' ? 'scheduled' : state.status,
        offsetMinutes: state.status === 'delayed' ? 45 : 0,
        stage: state.stage,
        replacement: 0,
        alert: null,
      };
      const [h, m] = trip.time.split(':').map(Number);
      const minutes = h * 60 + m + pickup.offsetMinutes;
      const pending = !held(pickup) && !finished(pickup) && !state.driver;
      const date = relativeDate(today, trip.day);
      return {
        ...trip,
        ...state,
        person: guest,
        name: guest.name,
        date,
        pending,
        pickup: held(pickup)
          ? 'hold'
          : pending
            ? 'pending'
            : state.stage === 'waiting'
              ? 'assigned'
              : state.stage,
        estimate: clock(minutes),
        pickupTime: held(pickup) ? null : clock(minutes + 45),
        sortTime: date + trip.time,
        nextStage: stages[stages.indexOf(state.stage) + 1],
      };
    })
    .sort((a, b) => a.sortTime.localeCompare(b.sortTime));
}
export type Row = ReturnType<typeof arrivals>[number];
export function matches(row: Row, filter: string) {
  switch (filter) {
    case 'today':
      return row.day === 0;
    case 'people':
      return row.day === 0 && row.status !== 'missed';
    case 'tomorrow':
      return row.day === 1;
    case 'week':
      return row.day >= 0 && row.day < 7;
    case 'delayed':
      return row.status === 'delayed';
    case 'pending':
      return row.pending;
    case 'requests':
      return row.day >= 0 && !!row.comments;
    default:
      return true;
  }
}
export function includesText(value: string, query: string) {
  const clean = (v: string) =>
    v
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f\s-]/g, '');
  return clean(value).includes(clean(query));
}
export function total(rows: Row[]) {
  return rows
    .filter((r) => matches(r, 'people'))
    .reduce((sum, r) => sum + r.count, 0);
}
