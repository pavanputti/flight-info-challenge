import { TestBed } from '@angular/core/testing';
import {
  provideRouter,
  Router,
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Login } from './login';
import { Account } from './account';
import { Session, requireGuest } from './session';
import * as axe from 'axe-core';
describe('Email account access', () => {
  const session = {
    register: async () => {
      throw { code: 'auth/email-already-in-use' };
    },
    user: () => null,
    authenticated: async () => false,
    pendingEmail: () => 'guest@example.test',
    entryRoute: () => '/verify-email',
    cooldown: () => 0,
    verificationFailed: () => false,
    profileFailed: () => false,
  };
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'login', component: Login },
          ...['signup', 'forgot-password', 'verify-email'].map((path) => ({
            path,
            component: Account,
          })),
        ]),
        { provide: Session, useValue: session },
      ],
    });
  });
  it('shows the duplicate next to the email and carries only the address to login', async () => {
    const harness = await RouterTestingHarness.create();
    const page = await harness.navigateByUrl('/signup', Account);
    const email = 'guest@example.test';
    page.form.setValue({
      name: 'Guest',
      email,
      password: 'example123',
      confirm: 'example123',
    });
    await page.run('submit');
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.querySelector('#email-error')?.textContent).toContain(
      'already registered',
    );
    expect(root.querySelector('a[href="/forgot-password"]')).toBeNull();
    root.querySelector<HTMLAnchorElement>('#email-error a')!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/login');
    expect(
      harness.routeNativeElement!.querySelector<HTMLInputElement>('#email')
        ?.value,
    ).toBe(email);
    expect(
      harness.routeNativeElement!.querySelector<HTMLInputElement>('#password')
        ?.value,
    ).toBe('');
    expect(
      harness.routeNativeElement!.querySelector('a[href="/forgot-password"]'),
    ).toBeTruthy();
  });
  it('redirects an unverified guest to verification', async () => {
    const target = await TestBed.runInInjectionContext(() =>
      requireGuest({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );
    expect(target).toEqual(TestBed.inject(Router).parseUrl('/verify-email'));
  });
  for (const path of ['signup', 'forgot-password', 'verify-email']) {
    it('labels controls on ' + path, async () => {
      const harness = await RouterTestingHarness.create('/' + path);
      const root = harness.routeNativeElement!;
      expect(root.querySelector('h1')).toBeTruthy();
      const result = await axe.run(root, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] },
      });
      expect(result.violations.map((v) => v.id)).toEqual([]);
    });
  }
});
