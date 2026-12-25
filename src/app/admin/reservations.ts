import { relativeDate } from './manifest';
export type Status = 'missing' | 'ready' | 'failed' | 'delivered';
export interface Reservation {
  id: string;
  name: string;
  email: string;
  resort: string;
  day: number;
  status: Status;
  airline?: string;
  flight?: string;
  time?: string;
  count?: number;
  comments?: string;
}
export interface Change {
  id: string;
  action: 'reminder' | 'forward' | 'retry';
  at: number;
}
export function actionFor(status: Status): Change['action'] | null {
  switch (status) {
    case 'missing':
      return 'reminder';
    case 'failed':
      return 'retry';
    case 'ready':
      return 'forward';
    default:
      return null;
  }
}
export function project(data: Reservation[], today: string, changes: Change[]) {
  return data
    .map((item) => {
      const events = changes
        .filter((c) => c.id === item.id && c.action === actionFor(item.status))
        .slice(0, 1);
      const status: Status =
        events.length && item.status !== 'missing' ? 'delivered' : item.status;
      return {
        ...item,
        status,
        date: relativeDate(today, item.day),
        events,
        action: events.length ? null : actionFor(status),
      };
    })
    .sort(
      (a, b) => a.day - b.day || (a.time || '99').localeCompare(b.time || '99'),
    );
}
export type Row = ReturnType<typeof project>[number];
export function matches(r: Row, key: string, now: number) {
  switch (key) {
    case 'today':
      return r.day === 0;
    case 'tomorrow':
      return r.day === 1;
    case 'week':
      return r.day >= 0 && r.day < 7;
    case 'received':
      return r.status !== 'missing';
    case 'reminders':
      return r.action === 'reminder';
    case 'soon': {
      // Missing flights have a reservation date only. Include dates overlapping the window.
      const start = Date.parse(r.date + 'T00:00:00-05:00');
      const arrival = Date.parse(
        r.date + 'T' + (r.time || '00:00') + ':00-05:00',
      );
      return (
        (r.time ? arrival >= now : start + 86400000 > now) &&
        arrival <= now + 172800000
      );
    }
    default:
      return key === 'all' || r.status === key;
  }
}
