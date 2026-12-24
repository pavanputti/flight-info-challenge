import {
  available,
  change,
  details,
  initialPickups,
  readPickups,
} from '../src/app/demo-pickups';

describe('Airport pickup simulation', () => {
  it('adjusts the pickup once and keeps the originally scheduled time', () => {
    const rows = initialPickups();
    const late = change(rows, 0, 'delayed');
    const original = details(rows[0], 0);
    const updated = details(late[0], 0);
    expect(updated.scheduled).toBe(original.scheduled);
    expect(updated.pickup).toBe(15 * 60 + 40);
    expect(change(late, 0, 'delayed')).toBe(late);
    expect(change(late, 0, 'scheduled')).toEqual(rows);
  });
  it.each(['cancelled', 'missed'] as const)(
    'holds a %s pickup until a replacement is provided',
    (reason) => {
      const rows = change(change(initialPickups(), 0, 'advance'), 0, reason);
      expect(details(rows[0], 0).pickup).toBeNull();
      expect(change(rows, 0, 'advance')).toBe(rows);
      expect(available(rows[0])).toEqual(['rebooked']);
      const updated = change(rows, 0, 'rebooked');
      expect(updated).toHaveLength(3);
      expect(details(updated[0], 0)).toMatchObject({
        flight: 'DL 618',
        name: 'Alex Rivera',
        stage: 'waiting',
        pickup: 21 * 60 + 50,
      });
      expect(updated[1]).toEqual(rows[1]);
    },
  );
  it('locks flight changes at pickup and stops after drop-off', () => {
    let rows = initialPickups();
    for (const stage of ['driving', 'arrived', 'picked', 'complete']) {
      rows = change(rows, 0, 'advance');
      expect(rows[0].stage).toBe(stage);
      if (stage === 'picked') expect(change(rows, 0, 'missed')).toBe(rows);
    }
    expect(available(rows[0])).toEqual([]);
  });
  it('shares only the demo state and accepts the extra example once', () => {
    const rows = change(initialPickups(), 0, 'add');
    expect(rows).toHaveLength(4);
    expect(change(rows, 0, 'add')).toBe(rows);
    expect(
      readPickups(
        JSON.stringify(rows.map((r) => ({ ...r, name: 'Untrusted' }))),
      ),
    ).toEqual(rows);
    expect(readPickups('bad')).toEqual(initialPickups());
  });
});
