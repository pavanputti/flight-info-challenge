import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { FlightInfoPayload, normalizeFlight } from './flight.service';

export type Arrival = FlightInfoPayload & { id: string };
export type SortKey =
  'airline' | 'flightNumber' | 'arrivalDate' | 'arrivalTime';
const defaults = {
  key: 'arrivalDate' as SortKey,
  descending: false,
};
@Injectable({ providedIn: 'root' })
export class Itineraries {
  readonly sorting = signal({ ...defaults });
  resetSorting() {
    this.sorting.set({ ...defaults });
  }
  private owner?: string;
  private get key() {
    return 'cala.arrivals.' + this.owner;
  }
  readonly list = signal<Arrival[]>([]);

  constructor() {
    const sync = (event: StorageEvent) => {
      if (this.owner && (event.key === this.key || event.key === null))
        this.refresh();
    };
    window.addEventListener('storage', sync);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', sync));
  }

  select(uid?: string) {
    if (this.owner === uid) return;
    if (this.owner) {
      try {
        localStorage.removeItem(this.key);
      } catch {}
    }
    this.owner = uid;
    this.resetSorting();
    this.list.set([]);
    if (uid) this.refresh();
  }

  // Read the latest copy before writing, even if a storage event is queued.
  private refresh() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.key) ?? '[]');
      this.list.set(Array.isArray(saved) ? saved : []);
    } catch {
      // Keep this tab usable when browser storage is unavailable.
    }
  }

  record(uid: string | undefined, trip: FlightInfoPayload) {
    if (!uid || uid !== this.owner) return;
    this.refresh();
    this.resetSorting();
    this.save([
      { ...normalizeFlight(trip), id: crypto.randomUUID() },
      ...this.list(),
    ]);
  }
  update(id: string, trip: FlightInfoPayload) {
    if (!this.owner) return false;
    this.refresh();
    if (!this.list().some((item) => item.id === id))
      return false;
    this.save(
      this.list().map((item) =>
        item.id === id ? { ...normalizeFlight(trip), id } : item,
      ),
    );
    return true;
  }
  remove(id: string) {
    if (!this.owner) return;
    this.refresh();
    this.save(this.list().filter((item) => item.id !== id));
  }
  private save(list: Arrival[]) {
    this.list.set(list);
    try {
      localStorage.setItem(this.key, JSON.stringify(list));
    } catch {}
  }
}
