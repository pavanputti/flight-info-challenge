import * as axe from 'axe-core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { Appearance } from './appearance';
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
            entryRoute: () => '/login',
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
  it('uses matching error borders and focus offsets for date and time', () => {
    flight.form.patchValue({ arrivalDate: '', arrivalTime: '' });
    flight.form.markAllAsTouched();
    fixture.detectChanges();
    const styles = ['arrivalDate', 'arrivalTime'].map((id) => {
      const input = fixture.nativeElement.querySelector('#' + id);
      expect(input.getAttribute('aria-invalid')).toBe('true');
      input.focus();
      const { borderColor, boxShadow, outlineOffset } = getComputedStyle(input);
      return { borderColor, boxShadow, outlineOffset };
    });
    expect(styles[1]).toEqual(styles[0]);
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

  it('preserves an invalid draft and accessible feedback in dark mode', async () => {
    const appearance = TestBed.inject(Appearance);
    const original = appearance.choice();
    try {
      flight.c.arrivalTime.setValue('');
      flight.c.arrivalTime.markAsTouched();
      fixture.detectChanges();
      const draft = flight.form.getRawValue();
      const input = fixture.nativeElement.querySelector('#arrivalTime');
      appearance.apply('dark');
      await audit();
      expect(flight.form.getRawValue()).toEqual(draft);
      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(getComputedStyle(input).colorScheme).toBe('dark');
      expect(fixture.nativeElement.querySelector('#arrivalTime')).toBe(input);
    } finally {
      appearance.apply(original);
    }
  });

  it('displays a fixed code, accepts a pasted flight and submits the prefix once', async () => {
    flight.chooseAirline('Delta Air Lines');
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const input = el.querySelector<HTMLInputElement>('#flightNumber')!;
    expect(el.querySelector('#carrier-code')?.textContent).toBe('DL');
    expect(input.value).toBe('204');
    flight.chooseAirline('JetBlue');
    fixture.detectChanges();
    expect(el.querySelector('#carrier-code')?.textContent).toBe('B6');
    expect(input.value).toBe('204');
    input.value = 'b6-0012a';
    input.dispatchEvent(new Event('input'));
    await audit();
    expect(input.value).toBe('0012a');
    const pending = flight.submit();
    await Promise.resolve();
    const req = http.expectOne((r) => r.method === 'POST');
    expect(req.request.body.flightNumber).toBe('B6 0012A');
    req.flush(true);
    await pending;
    expect(flight.receipt()?.flightNumber).toBe('B6 0012A');
  });

  it('explains optional flight suffixes when an airline is selected', () => {
    flight.chooseAirline('Air Canada');
    for (const value of ['1', '204A', '1234z', 'AC 204']) {
      flight.c.flightNumber.setValue(value);
      expect(flight.c.flightNumber.valid).withContext(value).toBeTrue();
    }
    for (const value of ['ABC', '12AB', '12345', '@123']) {
      flight.c.flightNumber.setValue(value);
      expect(flight.c.flightNumber.invalid).withContext(value).toBeTrue();
      expect(flight.message('flightNumber')).toContain(
        value === '@123' ? 'unsupported character “@”' : '1–4 digits',
      );
    }
  });

  it('blocks conflicting imported codes until the user corrects the airline', async () => {
    flight.prefill({
      ...trip,
      airline: 'American Airlines',
      flightNumber: 'UA 123',
    });
    fixture.detectChanges();
    expect(flight.c.flightNumber.hasError('carrierMismatch')).toBeTrue();
    expect(
      fixture.nativeElement.querySelector('#flightNumber-error').textContent,
    ).toContain('AA');
    await flight.submit();
    http.expectNone((r) => r.method === 'POST');
    flight.chooseAirline('United Airlines');
    expect(flight.c.flightNumber.value).toBe('123');
    expect(flight.c.flightNumber.valid).toBeTrue();
    flight.chooseAirline('other');
    flight.c.airline.setValue('Island Air');
    flight.c.flightNumber.setValue('XY 222');
    expect(flight.prefix).toBe('');
    expect(flight.c.flightNumber.valid).toBeTrue();
    flight.resetForm();
    expect(flight.prefix).toBe('');
    expect(flight.c.flightNumber.value).toBe('');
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
  it('shows field errors immediately and clears them when corrected', () => {
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const type = (id: string, value: string) => {
      const input = el.querySelector<HTMLInputElement>('#' + id)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    type('arrivalDate', '2000-01-01');
    expect(el.querySelector('#arrivalDate-error')?.textContent).toContain(
      'cannot be in the past',
    );
    type('arrivalDate', '2099-01-01');
    expect(el.querySelector('#arrivalDate-error')).toBeNull();
    type('flightNumber', 'DL???');
    expect(el.querySelector('#flightNumber-error')).toBeTruthy();
    type('flightNumber', 'DL 204');
    expect(el.querySelector('#flightNumber-error')).toBeNull();
    expect(el.querySelector('#issues')).toBeNull();
    flight.prefill({ arrivalDate: '2000-01-01' });
    fixture.detectChanges();
    expect(el.querySelector('#arrivalDate-error')).toBeTruthy();
  });

  it('distinguishes empty, invalid and unfinished input before submission', () => {
    flight.form.reset();
    fixture.detectChanges();
    flight.chooseAirline('other');
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const name = host.querySelector<HTMLInputElement>('#custom-airline')!;
    const number = host.querySelector<HTMLInputElement>('#flightNumber')!;
    const enter = (input: HTMLInputElement, value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    name.focus();
    name.blur();
    fixture.detectChanges();
    expect(host.querySelector('#airline-error')?.textContent).toContain(
      'Airline name is required',
    );
    enter(name, '#a');
    expect(host.querySelector('#airline-error')?.textContent).toContain(
      'cannot start',
    );
    enter(name, '!@#@!@#$#@');
    expect(host.querySelector('#airline-error')?.textContent).toContain(
      'only special characters',
    );
    enter(name, 'Delta@#$@Air');
    expect(host.querySelector('#airline-error')?.textContent).toContain(
      'Remove the unsupported characters @, #, $.',
    );
    enter(name, 'Delta@@@Air');
    expect(host.querySelector('#airline-error')?.textContent).toContain('“@”');
    enter(name, '12-34');
    expect(host.querySelector('#airline-error')?.textContent).toContain(
      'at least one letter',
    );
    enter(name, '9');
    expect(host.querySelector('#airline-error')?.textContent).toContain(
      'An airline name cannot contain only numbers.',
    );
    enter(name, '9 Air');
    expect(host.querySelector('#airline-error')).toBeNull();
    number.focus();
    enter(number, 'DL');
    expect(host.querySelector('#flightNumber-error')).toBeNull();
    number.blur();
    fixture.detectChanges();
    expect(host.querySelector('#flightNumber-error')?.textContent).toContain(
      'digits',
    );
    number.focus();
    enter(number, '!@#@!@#$#@');
    expect(host.querySelector('#flightNumber-error')?.textContent).toContain(
      'Enter a valid flight number',
    );
    enter(number, 'DL@#$@204');
    expect(host.querySelector('#flightNumber-error')?.textContent).toContain(
      'Remove the unsupported characters @, #, $.',
    );
    enter(number, 'DL--204');
    expect(host.querySelector('#flightNumber-error')?.textContent).toContain(
      'only one hyphen',
    );
    enter(number, 'DL#');
    expect(host.querySelector('#flightNumber-error')?.textContent).toContain(
      '“#”',
    );
    enter(number, 'DL 204');
    expect(host.querySelector('#flightNumber-error')).toBeNull();
  });

  it('allows a custom airline and changes guest count only with buttons', async () => {
    flight.form.reset();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const select = el.querySelector<HTMLSelectElement>('#airline')!;
    const choose = (value: string) => {
      select.value = value;
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };
    choose('other');
    const custom = el.querySelector<HTMLInputElement>('#custom-airline')!;
    custom.value = 'Island Air';
    custom.dispatchEvent(new Event('input'));
    await audit();
    expect(flight.c.airline.value).toBe('Island Air');
    choose('United Airlines');
    expect(el.querySelector('#custom-airline')).toBeNull();
    expect(flight.c.airline.value).toBe('United Airlines');
    expect(el.querySelector('input#numOfGuests')).toBeNull();
    const buttons = el.querySelectorAll<HTMLButtonElement>('.step button');
    expect(buttons[0].disabled).toBeTrue();
    buttons[1].click();
    fixture.detectChanges();
    expect(el.querySelector('output#numOfGuests')?.textContent?.trim()).toBe(
      '2',
    );
    buttons[0].click();
    fixture.detectChanges();
    expect(flight.c.numOfGuests.value).toBe(1);
    flight.prefill({ airline: 'Air Canada' });
    fixture.detectChanges();
    expect(select.value).toBe('Air Canada');
  });

  it('keeps untouched fields clean and connects the submit summary to invalid fields', async () => {
    flight.form.reset();
    flight.c.airline.markAsTouched();
    await audit();
    const el = fixture.nativeElement;
    expect(
      el.querySelectorAll('input[required], select[required]').length,
    ).toBe(4);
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
  it('clears the draft, import and errors without submitting or changing history', async () => {
    flight.trips.record('guest1', trip);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const transfer = new DataTransfer();
    transfer.items.add(new File(['Flight AA 123'], 'sample.txt'));
    const input = host.querySelector<HTMLInputElement>('input[type=file]')!;
    input.files = transfer.files;
    input.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(flight.beforeImport).toBeDefined();
    flight.c.comments.setValue('Draft');
    await flight.submit();
    fixture.detectChanges();
    expect(host.querySelector('#issues')).toBeTruthy();
    host.querySelector<HTMLButtonElement>('button.clear')!.click();
    fixture.detectChanges();
    expect(flight.form.getRawValue()).toEqual({
      airline: '',
      flightNumber: '',
      arrivalDate: '',
      arrivalTime: '',
      numOfGuests: 1,
      comments: '',
    });
    expect(flight.form.pristine).toBeTrue();
    expect(flight.form.untouched).toBeTrue();
    expect(flight.beforeImport).toBeUndefined();
    expect(host.querySelector('#issues, .review, .error')).toBeNull();
    expect(flight.trips.list().length).toBe(1);
    http.expectNone((r) => r.method === 'POST');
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
  it('caps the counter at 15 and blocks larger imported groups', async () => {
    flight.c.numOfGuests.setValue(14);
    fixture.detectChanges();
    const add = fixture.nativeElement.querySelector('.step button:last-child');
    add.click();
    fixture.detectChanges();
    expect(add.disabled).toBeTrue();
    flight.changeGuests(1);
    expect(flight.c.numOfGuests.value).toBe(15);
    expect(flight.c.numOfGuests.valid).toBeTrue();
    flight.prefill({ ...trip, numOfGuests: 16 });
    expect(flight.c.numOfGuests.hasError('max')).toBeTrue();
    await flight.submit();
    http.expectNone((req) => req.method === 'POST');
  });

  it('keeps all six arrows inside the time picker and applies only on Done', () => {
    flight.c.arrivalTime.setValue('15:31');
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const clock = host.querySelector<HTMLButtonElement>('.clock')!;
    const panel = host.querySelector<HTMLDialogElement>(
      'app-time-picker dialog',
    )!;
    expect(panel.open).toBeFalse();
    expect(host.querySelector('.time-tools')).toBeNull();
    clock.click();
    fixture.detectChanges();
    expect(panel.open).toBeTrue();
    expect(
      Array.from(panel.querySelectorAll('[role=spinbutton]'), (el) =>
        el.textContent?.trim(),
      ),
    ).toEqual(['03', '31', 'PM']);
    const columns = panel.querySelectorAll('.column');
    expect(columns.length).toBe(3);
    columns.forEach((column) => {
      const list = column
        .querySelector('[role=spinbutton]')!
        .getBoundingClientRect();
      expect(
        column.querySelector('.up')!.getBoundingClientRect().bottom,
      ).toBeLessThanOrEqual(list.top);
      expect(
        column.querySelector('.down')!.getBoundingClientRect().top,
      ).toBeGreaterThanOrEqual(list.bottom);
    });
    columns[0].querySelector<HTMLButtonElement>('.down')!.click();
    columns[1].querySelector<HTMLButtonElement>('.up')!.click();
    columns[2].querySelector<HTMLButtonElement>('.down')!.click();
    expect(flight.c.arrivalTime.value).toBe('15:31');
    panel.querySelector<HTMLButtonElement>('.apply')!.click();
    expect(flight.c.arrivalTime.value).toBe('02:32');
    expect(panel.open).toBeFalse();
    clock.click();
    columns[0].querySelector<HTMLButtonElement>('.down')!.click();
    panel.querySelector<HTMLButtonElement>('.actions button')!.click();
    expect(flight.c.arrivalTime.value).toBe('02:32');
  });

  it('anchors the time overlay without moving the guest controls', () => {
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const clock = host.querySelector<HTMLButtonElement>('.clock')!;
    const panel = host.querySelector<HTMLDialogElement>(
      'app-time-picker dialog',
    )!;
    const time = host.querySelector('#arrivalTime')!;
    const guests = host.querySelector('.guests')!;
    const gap = () =>
      guests.getBoundingClientRect().top - time.getBoundingClientRect().bottom;
    for (const width of [300, 620, 950]) {
      host.style.display = 'block';
      host.style.width = width + 'px';
      const before = gap();
      clock.click();
      fixture.detectChanges();
      const field = time.getBoundingClientRect();
      const rect = panel.getBoundingClientRect();
      expect(panel.open).toBeTrue();
      expect(gap()).toBeCloseTo(before, 1);
      expect(rect.right).toBeCloseTo(field.right, 1);
      expect(
        Math.min(
          Math.abs(rect.top - field.bottom),
          Math.abs(field.top - rect.bottom),
        ),
      ).toBeCloseTo(6, 1);
      expect(rect.width).toBeLessThanOrEqual(field.width);
      expect(rect.height).toBeLessThan(170);
      panel.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
      expect(panel.open).toBeFalse();
    }
  });

  it('flips above the field near the bottom and dismisses on outside click', () => {
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const field = host.querySelector<HTMLElement>('app-time-picker .field')!;
    const panel = field.querySelector('dialog')!;
    const bounds = spyOn(field, 'getBoundingClientRect');
    bounds.and.returnValue(new DOMRect(0, window.innerHeight - 60, 240, 50));
    field.querySelector<HTMLButtonElement>('.clock')!.click();
    expect(panel.classList.contains('above')).toBeTrue();
    bounds.and.returnValue(new DOMRect(0, 10, 240, 50));
    window.dispatchEvent(new Event('resize'));
    expect(panel.classList.contains('above')).toBeFalse();
    host.querySelector<HTMLElement>('.guests')!.click();
    expect(panel.open).toBeFalse();
  });

  it('switches midnight to noon without changing the minute or date', () => {
    flight.c.arrivalTime.setValue('00:59');
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    host.querySelector<HTMLButtonElement>('.clock')!.click();
    fixture.detectChanges();
    const lists = host.querySelectorAll('[role=spinbutton]');
    lists[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    host.querySelector<HTMLButtonElement>('app-time-picker .apply')!.click();
    expect(flight.c.arrivalTime.value).toBe('12:59');
    expect(flight.c.arrivalDate.value).toBe(trip.arrivalDate);
  });

  it('shows evening arrivals with PM while preserving the submitted time', async () => {
    flight.c.arrivalTime.setValue('19:32');
    fixture.detectChanges();
    const pending = flight.submit();
    await Promise.resolve();
    const req = http.expectOne((r) => r.method === 'POST');
    expect(req.request.body.arrivalTime).toBe('19:32');
    req.flush(true);
    await pending;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.summary').textContent).toMatch(
      /7:32\s*PM/,
    );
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
