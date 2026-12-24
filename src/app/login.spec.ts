import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { FirebaseError } from 'firebase/app';
import { Login } from './login';
import { Session } from './session';

describe('Guest sign-in', () => {
  let session: jasmine.SpyObj<Session>;
  let login: Login;
  beforeEach(() => {
    session = jasmine.createSpyObj<Session>('Session', [
      'googleLogin',
      'login',
    ]);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Session, useValue: session }],
    });
    login = TestBed.createComponent(Login).componentInstance;
  });
  it('keeps email available after a guest closes Google sign-in', async () => {
    session.googleLogin.and.rejectWith(
      new FirebaseError('auth/popup-closed-by-user', 'cancel'),
    );
    await login.googleLogin();
    expect(login.error()).toBe('');
    await login.login(new Event('submit'), 'guest@example.com', 'test-only');
    expect(session.login).toHaveBeenCalledTimes(1);
  });
  it('explains how to proceed when popups are blocked', async () => {
    session.googleLogin.and.rejectWith(
      new FirebaseError('auth/popup-blocked', 'blocked'),
    );
    await login.googleLogin();
    expect(login.error()).toContain('Allow pop-ups');
    expect(login.busy()).toBeFalse();
  });
  it('does not launch two sign-in flows together', async () => {
    session.googleLogin.and.resolveTo();
    await Promise.all([login.googleLogin(), login.googleLogin()]);
    expect(session.googleLogin).toHaveBeenCalledTimes(1);
  });
});
