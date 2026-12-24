import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { Account } from '../src/app/account';
import { Session } from '../src/app/session';

jest.mock('../src/app/session', () => ({ Session: class {} }));

describe('Guest account forms', () => {
  const session = {
    register: jest.fn(),
    resetPassword: jest.fn(),
    user: () => null,
    cooldown: () => 60,
    sendVerification: jest.fn(),
    checkVerification: jest.fn(),
  };
  function page(path: string) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: Session, useValue: session },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { routeConfig: { path } } },
        },
      ],
    });
    return TestBed.createComponent(Account).componentInstance;
  }
  beforeEach(() => jest.clearAllMocks());
  const details = {
    name: '李 明',
    email: 'guest@example.test',
    password: 'example123',
    confirm: 'example123',
  };
  it.each([
    { name: '  ' },
    { name: '1234' },
    { email: 'invalid' },
    { password: '1234567', confirm: '1234567' },
    { confirm: 'different' },
  ])('blocks invalid registration %o', async (change) => {
    const account = page('signup');
    account.form.setValue({ ...details, ...change });
    await account.run('submit');
    expect(account.form.invalid).toBe(true);
    expect(session.register).not.toHaveBeenCalled();
  });
  it('accepts international names and prevents repeated submissions', async () => {
    const account = page('signup');
    account.form.setValue(details);
    await Promise.all([account.run('submit'), account.run('submit')]);
    expect(session.register).toHaveBeenCalledTimes(1);
  });
  it('clears a duplicate registration error as soon as the address changes', async () => {
    const account = page('signup');
    account.form.setValue(details);
    session.register.mockRejectedValueOnce({
      code: 'auth/email-already-in-use',
    });
    await account.run('submit');
    expect(account.issue('email')).toContain('already registered');
    account.fields.email.setValue('other@example.test');
    expect(account.issue('email')).toBe('');
  });
  it('requests a reset without requiring a password', async () => {
    const account = page('forgot-password');
    account.fields.email.setValue(details.email);
    await account.run('submit');
    expect(account.sent()).toBe(true);
    expect(session.resetPassword).toHaveBeenCalledWith(details.email);
  });
  it('blocks resends during cooldown and explains pending verification', async () => {
    const account = page('verify-email');
    await account.run('resend');
    expect(session.sendVerification).not.toHaveBeenCalled();
    await account.run('check');
    expect(account.error()).toContain('Open the link');
  });
});
