import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { Flight } from './flight';
import { Session, requireGuest } from './session';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';

describe('Guest arrivals', () => {
  const trip = {
    airline: 'Delta',
    flightNumber: 'dl 204',
    arrivalDate: '2099-01-01',
    arrivalTime: '00:05',
    numOfGuests: 2,
    comments: '  ',
  };
  let flight: Flight;
  let http: HttpTestingController;
  let signedIn: boolean;
  beforeEach(() => {
    signedIn = true;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Session, useValue: { authenticated: async () => signedIn } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    flight = TestBed.createComponent(Flight).componentInstance;
    flight.form.setValue(trip);
  });
  afterEach(() => http.verify());
  it('redirects a signed-out guest before opening the form', async () => {
    signedIn = false;
    const result = await TestBed.runInInjectionContext(() =>
      requireGuest({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );
    expect(result).toEqual(TestBed.inject(Router).parseUrl('/login'));
  });
  it('blocks fractional guest counts and empty airline names', async () => {
    flight.form.patchValue({ numOfGuests: 1.5, airline: ' ' });
    await flight.submit();
    expect(flight.c.airline.invalid).toBeTrue();
    expect(flight.c.numOfGuests.invalid).toBeTrue();
  });
  it('sends a single request, preserving local time and omitting blank comments', async () => {
    const pending = flight.submit();
    await flight.submit();
    const req = http.expectOne(
      'https://us-central1-crm-sdk.cloudfunctions.net/flightInfoChallenge',
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('candidate')).toBe(
      'Siva Venkata Naga Pavan Putti',
    );
    expect(req.request.headers.get('token')).toBeTruthy();
    expect(req.request.body).toEqual({
      airline: 'Delta',
      flightNumber: 'DL 204',
      arrivalDate: '2099-01-01',
      arrivalTime: '00:05',
      numOfGuests: 2,
    });
    req.flush(true);
    await pending;
    expect(flight.receipt()).toBeTruthy();
  });
  for (const failure of ['false', 'http error']) {
    it('retains comments on ' + failure, async () => {
      flight.c.comments.setValue('Late arrival');
      const pending = flight.submit();
      await Promise.resolve();
      const req = http.expectOne((r) => r.method === 'POST');
      expect(req.request.body.comments).toBe('Late arrival');
      if (failure === 'false') req.flush(false);
      else req.flush('Unavailable', { status: 503, statusText: 'Unavailable' });
      await pending;
      expect(flight.receipt()).toBeNull();
      expect(flight.error()).toBeTruthy();
      expect(flight.busy()).toBeFalse();
      expect(flight.c.comments.value).toBe('Late arrival');
    });
  }
});
