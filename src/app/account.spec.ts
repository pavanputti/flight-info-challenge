import { TestBed } from '@angular/core/testing';
import {
  provideRouter,
  Router,
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Account } from './account';
import { Session, requireGuest } from './session';
import * as axe from 'axe-core';
describe('Email account access', () => {
  const session = {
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
        provideRouter(
          ['signup', 'forgot-password', 'verify-email'].map((path) => ({
            path,
            component: Account,
          })),
        ),
        { provide: Session, useValue: session },
      ],
    });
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
