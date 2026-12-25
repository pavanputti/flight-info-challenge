import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { Session, requireAdmin, requireGuest } from './session';

describe('Demo access', () => {
  for (const role of ['guest', 'admin', 'signed out']) {
    it('checks both route groups for ' + role, async () => {
      const session = {
        authenticated: async () => role !== 'signed out',
        admin: () => role === 'admin',
        home: () => '/admin/dashboard',
        entryRoute: () => '/login',
      };
      TestBed.configureTestingModule({
        providers: [provideRouter([]), { provide: Session, useValue: session }],
      });
      const check = (guard: typeof requireAdmin) =>
        TestBed.runInInjectionContext(() =>
          guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
        );
      const router = TestBed.inject(Router);
      expect(await check(requireAdmin)).toEqual(
        role === 'admin'
          ? true
          : router.parseUrl(role === 'guest' ? '/' : '/login'),
      );
      expect(await check(requireGuest)).toEqual(
        role === 'guest'
          ? true
          : router.parseUrl(role === 'admin' ? '/admin/dashboard' : '/login'),
      );
    });
  }
});
