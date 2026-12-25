import { project, matches, Reservation } from '../src/app/admin/reservations';
const data: Reservation[] = require('../public/dummy.json');
const day = '2026-12-31';
const rows = project(data, day, []);
const now = Date.parse(day + 'T12:00:00-05:00');
test('sample dashboard totals and unique reservations', () => {
  expect(new Set(rows.map((r) => r.id)).size).toBe(24);
  expect(new Set(rows.map((r) => r.resort)).size).toBe(3);
  expect(
    ['received', 'missing', 'failed'].map(
      (key) => rows.filter((r) => matches(r, key, now)).length,
    ),
  ).toEqual([18, 6, 2]);
  expect(rows.find((r) => r.day === 1)?.date).toBe('2027-01-01');
});
test('a reminder leaves the submission outstanding and cannot be sent twice', () => {
  const r = rows.find((r) => r.action === 'reminder')!;
  const changed = project(data, day, [
    { id: r.id, at: now, action: 'reminder' },
  ]).find((x) => x.id === r.id)!;
  expect(changed.action).toBeNull();
  expect(changed.status).toBe('missing');
  expect(matches(changed, 'reminders', now)).toBe(false);
});
test('retry and forward each deliver one reservation and leave other rows alone', () => {
  for (const action of ['retry', 'forward'] as const) {
    const r = rows.find((r) => r.action === action)!;
    const updated = project(data, day, [{ id: r.id, at: now, action }]);
    expect(updated.find((x) => x.id === r.id)).toMatchObject({
      status: 'delivered',
      action: null,
    });
    expect(updated.filter((x) => x.status === 'delivered')).toHaveLength(15);
  }
});
test('48 hour window excludes elapsed flights and includes date-only overlaps', () => {
  const r = rows[0];
  expect(matches({ ...r, date: day, time: '11:59' }, 'soon', now)).toBe(false);
  expect(
    matches({ ...r, date: '2027-01-02', time: '12:00' }, 'soon', now),
  ).toBe(true);
  expect(
    matches({ ...r, date: '2027-01-02', time: '12:01' }, 'soon', now),
  ).toBe(false);
  expect(
    matches({ ...r, date: '2027-01-02', time: undefined }, 'soon', now),
  ).toBe(true);
});
