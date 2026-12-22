import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Session } from './session';
import { AppComponent } from './app.component';

import { signal } from '@angular/core';
describe('AppComponent', () => {
  it('places routed content inside the main landmark', () => {
    const user = signal<{ uid: string } | null>(null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: Session,
          useValue: { user, authenticated: async () => false },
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
    expect(page.querySelector('main .launch')?.textContent).toContain('Mochi');
    fixture.componentInstance.home = true;
    fixture.detectChanges();
    const launch = page.querySelector<HTMLElement>('main .launch')!;
    expect(getComputedStyle(launch).position).toBe('absolute');
    const bubble = launch.querySelector('.greeting')!.getBoundingClientRect();
    const icon = launch.querySelector('svg')!.getBoundingClientRect();
    expect(bubble.height).toBeGreaterThan(0);
    expect(bubble.bottom).toBeLessThan(icon.top);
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
