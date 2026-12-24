import {
  available,
  change,
  details,
  initialPickups,
  readPickups,
  updateFlight,
} from '../src/app/demo-pickups';

import {
  MockFlightTrackingService,
  FlightState,
} from '../src/app/flight-tracking';

function simulate(
  rows: ReturnType<typeof initialPickups>,
  status: FlightState,
) {
  const service = new MockFlightTrackingService();
  let result = rows;
  const sub = service.updates$.subscribe(
    (event) => (result = updateFlight(rows, event)),
  );
  service.simulate(details(rows[0], 0), status);
  sub.unsubscribe();
  return result;
}

describe('Airport pickup simulation', () => {
  it('adjusts the pickup once and keeps the originally scheduled time', () => {
    const rows = initialPickups();
    const late = simulate(rows, 'delayed');
    const original = details(rows[0], 0);
    const updated = details(late[0], 0);
    expect(updated.scheduled).toBe(original.scheduled);
    expect(updated.pickup).toBe(15 * 60 + 40);
    expect(simulate(late, 'delayed')).toBe(late);
    expect(change(simulate(late, 'scheduled'), 0, 'ack')).toEqual(rows);
  });
  it.each(['cancelled', 'missed', 'diverted'] as const)(
    'holds a %s pickup until a replacement is provided',
    (reason) => {
      const driving = change(initialPickups(), 0, 'advance');
      const rows =
        reason === 'missed'
          ? change(driving, 0, reason)
          : simulate(driving, reason);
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
  it('keeps the last acknowledged time until the driver clears the alert', () => {
    const late = simulate(initialPickups(), 'delayed');
    const early = simulate(late, 'early');
    expect(early[0].alert?.previous).toBe(14 * 60 + 55);
    expect(details(early[0], 0).pickup).toBe(14 * 60 + 35);
    const acknowledged = change(early, 0, 'ack');
    expect(acknowledged[0].alert).toBeNull();
    const landed = simulate(acknowledged, 'landed');
    expect(landed[0].alert?.previous).toBe(14 * 60 + 35);
    expect(details(landed[0], 0).arrival).toBe(13 * 60 + 50);
    expect(readPickups(JSON.stringify(landed))).toEqual(landed);
  });
  it('ignores updates on a missed or replaced flight and tracks its replacement', () => {
    const missed = change(initialPickups(), 0, 'missed');
    expect(simulate(missed, 'landed')).toBe(missed);
    const replacement = change(missed, 0, 'rebooked');
    expect(
      updateFlight(replacement, {
        tripId: 0,
        flight: 'AA 204',
        status: 'cancelled',
        offsetMinutes: 0,
      }),
    ).toBe(replacement);
    const late = details(simulate(replacement, 'delayed')[0], 0);
    expect(late.flight).toBe('DL 618');
    expect(late.pickup).toBe(22 * 60 + 35);
  });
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
