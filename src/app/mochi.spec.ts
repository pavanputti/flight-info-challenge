import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import * as axe from 'axe-core';
import { Mochi } from './mochi';
import { Session } from './session';

describe('Mochi', () => {
  let fixture: ComponentFixture<Mochi>;
  let chat: Mochi;
  let el: HTMLElement;
  const user = signal<{ uid: string } | null>(null);
  const trip = {
    airline: 'Delta Air Lines',
    flightNumber: 'DL 204',
    arrivalDate: '2099-01-05',
    arrivalTime: '12:05',
    numOfGuests: 2,
    comments: 'Two bags',
  };
  beforeEach(() => {
    user.set({ uid: 'reviewer' });
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Session, useValue: { user } }],
    });
    fixture = TestBed.createComponent(Mochi);
    chat = fixture.componentInstance;
    el = fixture.nativeElement;
    chat.store.select('reviewer');
    chat.store.record('reviewer', trip);
    chat.store.record('reviewer', {
      ...trip,
      flightNumber: 'DL 101',
      arrivalTime: '12:30',
    });
    chat.sound.set(false);
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('.launch')!.click();
    fixture.detectChanges();
  });
  it('lets the greeting receive focus without a box around the text', () => {
    const greeting = el.querySelector<HTMLElement>('#welcome')!;
    greeting.focus();
    expect(document.activeElement).toBe(greeting);
    expect(getComputedStyle(greeting).outlineStyle).toBe('none');
  });
  afterEach(() => {
    chat.close();
    chat.store.select();
  });
  it('keeps search actions on a single line below each field in both languages', () => {
    const panel = el.querySelector('dialog')!;
    const original = chat.lang.es();
    try {
      for (const spanish of [false, true]) {
        chat.lang.es.set(spanish);
        for (const mode of [
          'airline',
          'flightNumber',
          'arrivalDate',
        ] as const) {
          chat.select(mode);
          fixture.detectChanges();
          const field = panel.querySelector<HTMLInputElement>('#lookup')!;
          const button = panel.querySelector<HTMLButtonElement>('form button')!;
          expect(button.innerText.trim()).toBe(
            spanish ? 'Buscar vuelos' : 'Find flights',
          );
          // Dialog widths at 679px and 320px viewports.
          for (const width of [386, 296]) {
            panel.style.width = width + 'px';
            const label = document.createRange();
            label.selectNodeContents(button);
            expect(label.getClientRects().length).toBe(1);
            expect(button.offsetWidth).toBe(field.offsetWidth);
            expect(button.getBoundingClientRect().top).toBeGreaterThan(
              field.getBoundingClientRect().bottom,
            );
            expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
          }
        }
      }
    } finally {
      chat.lang.es.set(original);
    }
  });
  it('keeps the assistant accessible in dark mode', async () => {
    const root = document.documentElement;
    const saved = root.dataset['theme'];
    try {
      root.dataset['theme'] = 'dark';
      await audit();
    } finally {
      if (saved) root.dataset['theme'] = saved;
      else delete root.dataset['theme'];
    }
  });

  async function audit() {
    fixture.detectChanges();
    const report = await axe.run(el.querySelector('dialog')!, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
      },
    });
    expect(
      report.violations.map((v) => [v.id, ...v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  }
  it('offers five choices, shows the last added record and accepts optional feedback', async () => {
    expect(el.querySelectorAll('.option').length).toBe(5);
    await audit();
    chat.select('recent');
    await audit();
    expect(chat.results().map((r) => r.flightNumber)).toEqual(['DL 101']);
    expect(el.querySelector('article')!.textContent).toContain('Two bags');
    el.querySelector<HTMLButtonElement>('.score')!.click();
    fixture.detectChanges();
    expect(chat.rating()).toBe(1);
    chat.select(null);
    chat.select('support');
    await audit();
    expect(el.querySelector('textarea')).toBeTruthy();
    chat.finish();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('.close')!.click();
    expect(el.querySelector('dialog')!.open).toBeFalse();
  });
  it('matches airline, flight number and date and handles no matches', async () => {
    chat.select('airline');
    chat.find('delta');
    expect(chat.results().length).toBe(2);
    chat.select('flightNumber');
    chat.find('dl-204');
    expect(chat.results().length).toBe(1);
    chat.find('101');
    expect(chat.results()[0].flightNumber).toBe('DL 101');
    chat.select('arrivalDate');
    chat.find(trip.arrivalDate);
    expect(chat.results().length).toBe(2);
    await audit();
    chat.find('2099-02-06');
    expect(chat.results()).toEqual([]);
  });
  it('closes on sign-out and never shows signed-out users cached trips', () => {
    chat.select('recent');
    fixture.detectChanges();
    user.set(null);
    fixture.detectChanges();
    expect(el.querySelector('dialog')!.open).toBeFalse();
    chat.open();
    chat.select('recent');
    fixture.detectChanges();
    expect(chat.results()).toEqual([]);
    expect(el.querySelector('article')).toBeNull();
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/login');
  });
});
