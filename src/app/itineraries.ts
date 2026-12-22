import { Injectable, signal } from '@angular/core';
import { FlightInfoPayload, normalizeFlight } from './flight.service';

export type Arrival = FlightInfoPayload & { id: string };
export type SortKey =
  'airline' | 'flightNumber' | 'arrivalDate' | 'arrivalTime';
const defaults = {
  search: '',
  date: '',
  time: '',
  key: 'arrivalDate' as SortKey,
  descending: false,
};
@Injectable({ providedIn: 'root' })
export class Itineraries {
  readonly filters = signal({ ...defaults });
  resetFilters() {
    this.filters.set({ ...defaults });
  }
  private owner?: string;
  private key = 'cala.arrivals';
  readonly list = signal<Arrival[]>([]);
  select(uid?: string) {
    if (uid && this.owner === uid) return;
    this.owner = uid;
    this.resetFilters();
    this.list.set([]);
    try {
      const saved = JSON.parse(sessionStorage.getItem(this.key) ?? 'null');
      if (uid && saved?.owner === uid && Array.isArray(saved.list))
        this.save(
          saved.list.map((trip: Arrival) => ({
            ...trip,
            id: trip.id || crypto.randomUUID(),
          })),
        );
      else sessionStorage.removeItem(this.key);
    } catch {}
  }
  record(uid: string | undefined, trip: FlightInfoPayload) {
    if (!uid || uid !== this.owner) return;
    this.resetFilters();
    this.save([
      { ...normalizeFlight(trip), id: crypto.randomUUID() },
      ...this.list(),
    ]);
  }
  update(id: string, trip: FlightInfoPayload) {
    if (!this.owner || !this.list().some((item) => item.id === id))
      return false;
    this.save(
      this.list().map((item) =>
        item.id === id ? { ...normalizeFlight(trip), id } : item,
      ),
    );
    return true;
  }
  remove(id: string) {
    if (this.owner) this.save(this.list().filter((item) => item.id !== id));
  }
  private save(list: Arrival[]) {
    this.list.set(list);
    try {
      sessionStorage.setItem(
        this.key,
        JSON.stringify({ owner: this.owner, list }),
      );
    } catch {}
  }
}
