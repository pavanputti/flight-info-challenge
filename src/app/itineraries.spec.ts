import { TestBed } from '@angular/core/testing';
import { Itineraries } from './itineraries';

describe('Itinerary storage across tabs', () => {
  const trip = {
    airline: 'Air Canada', flightNumber: 'AC 204A',
    arrivalDate: '2099-03-10', arrivalTime: '16:20', numOfGuests: 1,
  };
  const openTab = () => TestBed.runInInjectionContext(() => new Itineraries());
  const uid = 'test-' + crypto.randomUUID();
  const key = 'cala.arrivals.' + uid;
  const sync = () => window.dispatchEvent(new StorageEvent('storage', { key }));

  afterEach(() => localStorage.removeItem(key));

  it('shares additions, edits and deletions and rejects stale edits', () => {
    const a = openTab();
    const b = openTab();
    a.select(uid);
    a.record(uid, trip);
    b.select(uid);
    const id = b.list()[0].id;
    b.update(id, { ...trip, numOfGuests: 3 });
    sync();
    expect(a.list()[0].numOfGuests).toBe(3);
    a.remove(id);
    expect(b.update(id, trip)).toBeFalse();
    sync();
    expect(b.list()).toEqual([]);
    a.record(uid, trip);
    sync();
    expect(b.list()).toEqual(a.list());
    a.select();
    sync();
    expect(b.list()).toEqual([]);
    expect(localStorage.getItem(key)).toBeNull();
  });

  it('isolates accounts and clears the previous copy on account change', () => {
    const a = openTab();
    const b = openTab();
    a.select(uid);
    a.record(uid, trip);
    b.select(uid + '-other');
    sync();
    expect(b.list()).toEqual([]);
    a.select(uid + '-other');
    expect(a.list()).toEqual([]);
    expect(localStorage.getItem(key)).toBeNull();
  });
});
