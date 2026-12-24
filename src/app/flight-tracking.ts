import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';

export const flightStates = [
  'scheduled',
  'delayed',
  'early',
  'cancelled',
  'diverted',
  'landed',
] as const;
export type FlightState = (typeof flightStates)[number];

// A provider resolves the flight instance before publishing its new arrival.
export interface FlightUpdate {
  tripId: number;
  flight: string;
  status: FlightState;
  offsetMinutes: number;
}
export abstract class FlightTrackingService {
  abstract readonly updates$: Observable<FlightUpdate>;
}

@Injectable()
export class MockFlightTrackingService extends FlightTrackingService {
  private readonly events = new Subject<FlightUpdate>();
  readonly updates$ = this.events.asObservable();

  simulate(
    trip: { id: number; flight: string; offsetMinutes: number },
    status: FlightState,
  ) {
    const offsetMinutes =
      status === 'delayed'
        ? 45
        : status === 'early'
          ? -20
          : status === 'landed'
            ? trip.offsetMinutes
            : 0;
    this.events.next({
      tripId: trip.id,
      flight: trip.flight,
      status,
      offsetMinutes,
    });
  }
}
