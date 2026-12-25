import { destinations } from './destinations';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import {
  provideHttpClientTesting,
  HttpTestingController,
} from '@angular/common/http/testing';
import * as axe from 'axe-core';
import { routes } from './app.routes';
import { Session } from './session';
import { Flight } from './flight';
import { TripDetail } from './trip-detail';
import { TripList } from './trip-list';
import { Itineraries } from './itineraries';

describe('Itinerary management', () => {
  let store: Itineraries;
  let harness: RouterTestingHarness;
  const trip = {
    airline: 'Delta',
    flightNumber: 'DL 10',
    arrivalDate: '2099-05-02',
    arrivalTime: '13:02',
    numOfGuests: 2,
    comments: 'Meet at gate B',
  };
  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: Session,
          useValue: {
            authenticated: async () => true,
            admin: () => false,
            user: () => ({ uid: 'guest' }),
          },
        },
      ],
    });
    store = TestBed.inject(Itineraries);
    store.select('guest');
    store.record('guest', trip);
    store.record('guest', {
      ...trip,
      airline: 'Air Canada',
      flightNumber: 'DL 2',
      arrivalDate: '2099-05-04',
      arrivalTime: '00:01',
    });
    harness = await RouterTestingHarness.create();
  });
  afterEach(() => {
    store.select();
    TestBed.inject(HttpTestingController).verify();
  });
  async function audit() {
    harness.detectChanges();
    const report = await axe.run(harness.routeNativeElement!, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
      },
    });
    expect(
      report.violations.map((v) => [v.id, ...v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  }
  it('sorts each column in both directions without a filter bar', async () => {
    const list = await harness.navigateByUrl('/itineraries', TripList);
    await audit();
    expect(list.rows()[0].flightNumber).toBe('DL 10');
    for (const key of [
      'airline',
      'flightNumber',
      'arrivalTime',
      'arrivalDate',
    ] as const) {
      list.sort(key);
      expect(list.rows()[0].flightNumber).toBe(
        key === 'arrivalDate' ? 'DL 10' : 'DL 2',
      );
      list.sort(key);
      expect(list.rows()[0].flightNumber).toBe(
        key === 'arrivalDate' ? 'DL 2' : 'DL 10',
      );
    }
    expect(harness.routeNativeElement!.querySelector('input')).toBeNull();
    expect(list.rows().length).toBe(2);
  });
  it('shows compact cards with working sort controls at small widths', async () => {
    const list = await harness.navigateByUrl('/itineraries', TripList);
    const host = harness.routeNativeElement!;
    for (const width of [640, 304]) {
      host.style.width = width + 'px';
      expect(host.querySelector('table')!.offsetWidth).toBe(0);
      expect(host.querySelectorAll('.compact article').length).toBe(2);
      expect(host.scrollWidth).toBeLessThanOrEqual(width);
    }
    const order = host.querySelector('select')!;
    order.value = 'arrivalDate:desc';
    order.dispatchEvent(new Event('change'));
    harness.detectChanges();
    expect(list.rows()[0].flightNumber).toBe('DL 2');
    expect(host.querySelector('.flight')!.textContent).toContain('DL 2');
    expect(host.querySelector('article a[href$="/edit"]')).toBeTruthy();
    await audit();
  });
  it('rotates inspiration between visits without changing the flight', async () => {
    expect(Object.keys(destinations).length).toBe(10);
    const path = '/itineraries/' + store.list()[1].id;
    const first = await harness.navigateByUrl(path, TripDetail);
    const city = first.guide.city;
    expect(
      harness.routeNativeElement!.querySelectorAll('aside li').length,
    ).toBe(2);
    first.lang.set(true);
    harness.detectChanges();
    expect(
      harness.routeNativeElement!.querySelector('aside h2')!.textContent,
    ).toContain(city[1]);
    first.lang.set(false);
    await harness.navigateByUrl('/itineraries', TripList);
    const second = await harness.navigateByUrl(path, TripDetail);
    expect(second.guide.city).not.toEqual(city);
    expect(second.trip()?.flightNumber).toBe(trip.flightNumber);
  });
  it('shows read-only comments, edits a single copy and preserves exact minutes without a POST', async () => {
    const id = store.list()[1].id;
    const path = '/itineraries/' + id;
    await harness.navigateByUrl(path, TripDetail);
    expect(harness.routeNativeElement!.querySelector('input')).toBeNull();
    expect(harness.routeNativeElement!.textContent).toContain(trip.comments);
    await audit();
    const editor = await harness.navigateByUrl(path + '/edit', Flight);
    expect(editor.form.getRawValue()).toEqual(trip);
    const time =
      harness.routeNativeElement!.querySelector<HTMLInputElement>(
        '#arrivalTime',
      )!;
    time.value = '12:57';
    time.dispatchEvent(new Event('input'));
    expect(editor.c.arrivalTime.value).toBe('12:57');
    editor.c.comments.setValue('Changed');
    await audit();
    await editor.submit();
    harness.detectChanges();
    expect(store.list()[1].comments).toBe('Changed');
    expect(store.list()[0].comments).toBe(trip.comments);
    expect(harness.routeNativeElement!.textContent).toContain('Changed');
    const restored = TestBed.runInInjectionContext(() => new Itineraries());
    restored.select('guest');
    expect(restored.list()).toEqual(store.list());
  });
  it('only deletes after confirmation and handles stale links', async () => {
    await harness.navigateByUrl('/itineraries', TripList);
    const el = harness.routeNativeElement!;
    const dialog = el.querySelector('dialog')!;
    const open = () => {
      el.querySelector<HTMLButtonElement>('tbody button.danger')!.click();
      harness.detectChanges();
      expect(dialog.open).toBeTrue();
    };
    open();
    await audit();
    dialog.querySelector('button')!.click();
    expect(store.list().length).toBe(2);
    const id = store.list()[1].id;
    open();
    dialog.querySelector<HTMLButtonElement>('button.danger')!.click();
    harness.detectChanges();
    expect(store.list().length).toBe(1);
    expect(store.list()[0].flightNumber).toBe('DL 2');
    await harness.navigateByUrl('/itineraries/' + id + '/edit', Flight);
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
  });
});
