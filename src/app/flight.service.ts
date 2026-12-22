import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';

export interface FlightInfoPayload {
  airline: string;
  flightNumber: string;
  arrivalDate: string;
  arrivalTime: string;
  numOfGuests: number;
  comments?: string;
}

@Injectable({ providedIn: 'root' })
export class FlightService {
  private readonly http = inject(HttpClient);
  send(input: FlightInfoPayload) {
    const body = normalizeFlight(input);
    return firstValueFrom(
      this.http
        .post<boolean>(
          'https://us-central1-crm-sdk.cloudfunctions.net/flightInfoChallenge',
          body,
          {
            headers: {
              candidate: 'Siva Venkata Naga Pavan Putti',
              token:
                'WW91IG11c3QgYmUgdGhlIGN1cmlvdXMgdHlwZS4gIEJyaW5nIHRoaXMgdXAgYXQgdGhlIGludGVydmlldyBmb3IgYm9udXMgcG9pbnRzICEh',
            },
          },
        )
        .pipe(timeout(20000)),
    );
  }
}

export function normalizeFlight(input: FlightInfoPayload): FlightInfoPayload {
  const comments = input.comments?.trim();
  return {
    airline: input.airline.trim(),
    flightNumber: input.flightNumber.trim().toUpperCase(),
    arrivalDate: input.arrivalDate,
    arrivalTime: input.arrivalTime,
    numOfGuests: input.numOfGuests,
    ...(comments ? { comments } : {}),
  };
}
