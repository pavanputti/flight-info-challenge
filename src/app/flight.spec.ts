import * as axe from 'axe-core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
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
  let fixture: ComponentFixture<Flight>;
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
        {
          provide: Session,
          useValue: {
            user: () => ({ uid: 'guest1' }),
            authenticated: async () => signedIn,
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Flight);
    flight = fixture.componentInstance;
    flight.trips.select('guest1');
    flight.trips.list.set([]);
    flight.form.setValue(trip);
  });
  afterEach(() => {
    flight.trips.select();
    http.verify();
  });

  it('blocks yesterday in the picker and rechecks the date after midnight', async () => {
    jasmine.clock().install();
    try {
      jasmine.clock().mockDate(new Date(2030, 0, 1, 23, 59));
      fixture.detectChanges();
      const input: HTMLInputElement =
        fixture.nativeElement.querySelector('#arrivalDate');
      input.focus();
      fixture.detectChanges();
      expect(input.min).toBe('2030-01-01');
      flight.c.arrivalDate.setValue('2029-12-31');
      expect(input.validity.rangeUnderflow).toBeTrue();
      expect(flight.form.invalid).toBeTrue();
      flight.c.arrivalDate.setValue('2030-01-01');
      expect(flight.form.valid).toBeTrue();
      jasmine.clock().mockDate(new Date(2030, 0, 2));
      await flight.submit();
      fixture.detectChanges();
      expect(flight.issues).toEqual(['arrivalDate']);
      expect(input.min).toBe('2030-01-02');
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it('lets the guest review, retry, or restore manual details without posting', () => {
    flight.prefill({ flightNumber: 'AA 210', arrivalTime: '09:15' });
    expect(flight.c.airline.value).toBe('');
    expect(flight.c.flightNumber.value).toBe('AA 210');
    flight.prefill({ flightNumber: 'BA 22' });
    expect(flight.c.arrivalTime.value).toBe('');
    flight.prefill(null);
    expect(flight.form.getRawValue()).toEqual(trip);
  });

  async function audit() {
    fixture.detectChanges();
    const report = await axe.run(fixture.nativeElement as HTMLElement, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
      },
    });
    expect(
      report.violations.map((v) => [v.id, ...v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  }
  it('waits for submission, then connects errors to the right fields', async () => {
    flight.form.reset();
    flight.c.airline.markAsTouched();
    await audit();
    const el = fixture.nativeElement;
    expect(el.querySelectorAll('input[required]').length).toBe(5);
    expect(el.querySelector('#issues')).toBeNull();
    expect(el.querySelector('[aria-invalid="true"]')).toBeNull();
    await flight.submit();
    await audit();
    expect(el.querySelectorAll('#issues button').length).toBe(4);
    expect(el.querySelector('#airline').getAttribute('aria-describedby')).toBe(
      'airline-error',
    );
    el.querySelector('#issues button').click();
    expect(document.activeElement).toBe(el.querySelector('#airline'));
    flight.c.airline.setValue('Delta');
    fixture.detectChanges();
    expect(el.querySelector('#airline-error')).toBeNull();
    expect(
      el.querySelector('#airline').hasAttribute('aria-invalid'),
    ).toBeFalse();
    flight.form.setValue(trip);
    fixture.detectChanges();
    expect(el.querySelector('#issues')).toBeNull();
  });
  it('starts a clean form after confirmation without losing history', async () => {
    fixture.detectChanges();
    const pending = flight.submit();
    await Promise.resolve();
    http.expectOne((r) => r.method === 'POST').flush(true);
    await pending;
    await audit();
    expect(fixture.nativeElement.querySelector('#receipt-title')).toBeTruthy();
    fixture.nativeElement.querySelector('.actions .primary').click();
    fixture.detectChanges();
    expect(flight.receipt()).toBeNull();
    expect(flight.form.pristine).toBeTrue();
    expect(flight.c.airline.value).toBe('');
    expect(flight.c.numOfGuests.value).toBe(1);
    expect(flight.trips.list().length).toBe(1);
    expect(fixture.nativeElement.querySelector('#issues')).toBeNull();
  });
  it('clears history on account changes and ignores late responses', () => {
    flight.trips.record('guest1', trip);
    expect(flight.trips.list().length).toBe(1);
    flight.trips.select('guest2');
    flight.trips.record('guest1', trip);
    expect(flight.trips.list()).toEqual([]);
    flight.trips.record('guest2', trip);
    flight.trips.select();
    expect(flight.trips.list()).toEqual([]);
  });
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
    expect(flight.trips.list().length).toBe(1);
    expect('comments' in flight.trips.list()[0]).toBeFalse();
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
      expect(flight.trips.list()).toEqual([]);
      expect(flight.error()).toBeTruthy();
      expect(flight.busy()).toBeFalse();
      expect(flight.c.comments.value).toBe('Late arrival');
    });
  }
});
