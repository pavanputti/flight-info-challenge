import { TestBed } from '@angular/core/testing';
import { NavigationEnd, provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { filter, firstValueFrom } from 'rxjs';
import { Flight } from '../src/app/flight';
import { FlightService } from '../src/app/flight.service';
import { Itineraries } from '../src/app/itineraries';
import { Session } from '../src/app/session';
import { TripDetail } from '../src/app/trip-detail';
import { TripList } from '../src/app/trip-list';

jest.mock('../src/app/session', () => ({ Session: class {} }));

describe('Cancel itinerary changes', () => {
  const trip = {
    id: 'trip-1',
    airline: 'Delta',
    flightNumber: 'DL 204',
    arrivalDate: '2099-05-02',
    arrivalTime: '13:02',
    numOfGuests: 2,
    comments: 'Meet at gate B',
  };
  let harness: RouterTestingHarness;
  let router: Router;
  let store: Itineraries;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', pathMatch: 'full', children: [] },
          { path: 'flight', component: Flight },
          { path: 'itineraries', component: TripList },
          { path: 'itineraries/:id/edit', component: Flight },
          { path: 'itineraries/:id', component: TripDetail },
        ]),
        { provide: Session, useValue: {} },
        { provide: FlightService, useValue: { send: jest.fn() } },
      ],
    });
    router = TestBed.inject(Router);
    store = TestBed.inject(Itineraries);
    store.list.set([{ ...trip }]);
    jest.spyOn(store, 'update');
    harness = await RouterTestingHarness.create();
  });

  async function clickControl(selector: string) {
    const control = harness.routeNativeElement!.querySelector<HTMLElement>(selector);
    expect(control).not.toBeNull();
    const navigation = firstValueFrom(
      router.events.pipe(filter(event => event instanceof NavigationEnd)),
    );
    control!.click();
    await navigation;
    harness.detectChanges();
  }

  it.each([
    ['/itineraries', 'tbody'],
    ['/itineraries/trip-1', 'article'],
  ])('returns to %s without saving the draft', async (origin, container) => {
    await harness.navigateByUrl(origin);
    await clickControl(container + ' a[href*="/edit"]');
    expect(router.url.split('?')[0]).toBe('/itineraries/trip-1/edit');

    const notes = harness.routeNativeElement!.querySelector<HTMLTextAreaElement>('#notes')!;
    expect(notes.value).toBe(trip.comments);
    notes.value = 'Unsaved change';
    notes.dispatchEvent(new Event('input'));
    await clickControl('form button.cancel');

    expect(router.url).toBe(origin);
    expect(store.update).not.toHaveBeenCalled();
    expect(store.list()).toEqual([trip]);
    expect(TestBed.inject(FlightService).send).not.toHaveBeenCalled();
  });

  it('returns home when canceling a new itinerary', async () => {
    await harness.navigateByUrl('/flight', Flight);
    await clickControl('form button.cancel');
    expect(router.url).toBe('/');
    expect(TestBed.inject(FlightService).send).not.toHaveBeenCalled();
  });
});
