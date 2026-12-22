import { Injectable, signal } from '@angular/core';
import type { FlightInfoPayload } from './flight.service';

type Arrival = Omit<FlightInfoPayload, 'comments'>;
@Injectable({ providedIn: 'root' })
export class Itineraries {
  private owner?: string;
  private key = 'cala.arrivals';
  readonly list = signal<Arrival[]>([]);
  select(uid?: string) {
    if (uid && this.owner === uid) return;
    this.owner = uid;
    this.list.set([]);
    try {
      const saved = JSON.parse(sessionStorage.getItem(this.key) ?? 'null');
      if (uid && saved?.owner === uid && Array.isArray(saved.list))
        this.list.set(saved.list);
      else sessionStorage.removeItem(this.key);
    } catch {}
  }
  record(uid: string | undefined, trip: FlightInfoPayload) {
    if (!uid || uid !== this.owner) return;
    const { comments, ...arrival } = trip;
    this.list.update((list) => [arrival, ...list]);
    try {
      sessionStorage.setItem(
        this.key,
        JSON.stringify({ owner: uid, list: this.list() }),
      );
    } catch {}
  }
}
