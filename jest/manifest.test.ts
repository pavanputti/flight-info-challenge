import {
  arrivals,
  dateInCancun,
  relativeDate,
  matches,
  total,
  includesText,
  Manifest,
} from '../src/app/admin/manifest';
const data: Manifest = require('./fixtures/pickups.json');
const rows = arrivals(data, '2026-12-31', {});
describe('Monster Reservations sample arrivals', () => {
  it('rolls over in Cancún including leap days', () => {
    expect(dateInCancun(new Date('2027-01-01T04:59:00Z'))).toBe('2026-12-31');
    expect(relativeDate('2024-03-01', -1)).toBe('2024-02-29');
    expect(
      rows.filter((r) => matches(r, 'tomorrow')).map((r) => r.date),
    ).toEqual(Array(3).fill('2027-01-01'));
  });
  it('keeps missed flights visible without counting absent passengers', () => {
    expect(new Set(rows.map((r) => r.guest)).size).toBe(4);
    expect(new Set(rows.map((r) => r.id)).size).toBe(15);
    expect(rows.filter((r) => matches(r, 'today'))).toHaveLength(4);
    expect(total(rows)).toBe(9);
    expect(rows.find((r) => r.status === 'missed')?.pickupTime).toBeNull();
    expect(rows.filter((r) => matches(r, 'week'))).toHaveLength(9);
    expect(rows.filter((r) => matches(r, 'pending'))).toHaveLength(2);
  });
  it('applies one delay and a 45 minute transfer buffer', () => {
    const row = rows.find((r) => r.status === 'delayed')!;
    expect(row.estimate).toBe('16:10');
    expect(row.pickupTime).toBe('16:55');
    expect(includesText(row.flight, 'ua-785')).toBe(true);
    const changed = arrivals(data, '2026-12-31', {
      [row.id]: {
        status: 'scheduled',
        stage: 'waiting',
        driver: 'Rosa',
        changed: 1,
      },
    });
    expect(changed.find((r) => r.id === row.id)?.pickupTime).toBe('16:10');
    expect(changed.filter((r) => r.pending)).toHaveLength(1);
  });
});
