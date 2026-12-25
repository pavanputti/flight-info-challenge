import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Session } from './session';
import { AppComponent } from './app.component';

import { By } from '@angular/platform-browser';
import { Mochi } from './mochi';
import { signal } from '@angular/core';
describe('AppComponent', () => {
  it('places routed content inside the main landmark', () => {
    const user = signal<{ uid: string } | null>(null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: Session,
          useValue: {
            user,
            home: () => '/',
            admin: () => false,
            authenticated: async () => false,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('main router-outlet'),
    ).toBeTruthy();
    const page: HTMLElement = fixture.nativeElement;
    const links = () =>
      page.querySelectorAll(
        'header a[href="/itineraries"],header a[href="/flight"]',
      );
    expect(links().length).toBe(0);
    const mochi: Mochi = fixture.debugElement.query(
      By.directive(Mochi),
    ).componentInstance;
    const greeting = page.querySelector<HTMLElement>('.greeting')!;
    expect(getComputedStyle(greeting).display).toBe('none');
    mochi.greeting.set(true);
    fixture.detectChanges();
    const launch = page.querySelector<HTMLElement>('main .launch')!;
    expect(getComputedStyle(launch).position).toBe('absolute');
    const bubble = launch.querySelector('.greeting')!.getBoundingClientRect();
    const icon = launch.querySelector('svg')!.getBoundingClientRect();
    expect(bubble.height).toBeGreaterThan(0);
    expect(bubble.right).toBeLessThan(icon.left);
    expect(icon.width).toBe(68);
    expect(icon.height).toBe(68);
    const main = page.querySelector('main')!;
    main.focus();
    expect(getComputedStyle(main).outlineStyle).toBe('none');
    for (const width of [304, 625, 1160]) {
      main.style.width = width + 'px';
      const button = launch.getBoundingClientRect();
      expect(button.top).toBeGreaterThan(main.getBoundingClientRect().bottom);
      expect(launch.querySelector('svg')!.getBoundingClientRect().width).toBe(
        68,
      );
      expect(button.left).toBeGreaterThanOrEqual(
        main.getBoundingClientRect().left,
      );
    }
    main.style.width = '';
    mochi.greeting.set(false);
    fixture.detectChanges();
    expect(getComputedStyle(greeting).display).toBe('none');
    launch.focus();
    expect(getComputedStyle(greeting).display).toBe('block');
    launch.blur();
    expect(icon.right).toBeCloseTo(
      page.querySelector('main')!.getBoundingClientRect().right,
      0,
    );
    user.set({ uid: 'guest' });
    fixture.detectChanges();
    expect(links().length).toBe(2);
    user.set(null);
    fixture.detectChanges();
    expect(links().length).toBe(0);
  });
});
