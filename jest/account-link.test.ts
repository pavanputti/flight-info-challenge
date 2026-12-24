import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Session } from '../src/app/session';
import {
  User,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  linkWithPopup,
  linkWithCredential,
  updateProfile,
} from 'firebase/auth';
jest.mock('firebase/auth', () => ({
  GoogleAuthProvider: class {
    setCustomParameters() {}
  },
  EmailAuthProvider: {
    credential: () => ({ providerId: 'password' }),
  },
  reauthenticateWithCredential: jest.fn(),
  reauthenticateWithPopup: jest.fn(),
  linkWithPopup: jest.fn(),
  linkWithCredential: jest.fn(),
  updateProfile: jest.fn(),
  reload: jest.fn(),
}));
describe('Linking sign-in methods', () => {
  let session: Session;
  beforeEach(() => {
    jest.resetAllMocks();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    session = TestBed.inject(Session);
    session.user.set({
      uid: 'original',
      email: 'guest@example.test',
      emailVerified: true,
      displayName: 'Alex Rivera',
    } as User);
  });
  it('stops before linking when the current password is wrong', async () => {
    (reauthenticateWithCredential as jest.Mock).mockRejectedValue(
      new Error('wrong password'),
    );
    await expect(session.connect('google', 'incorrect')).rejects.toThrow();
    expect(linkWithPopup).not.toHaveBeenCalled();
  });
  it('restores the Cala name when the Google name differs', async () => {
    (linkWithPopup as jest.Mock).mockImplementation((user) => {
      user.displayName = 'Alex R.';
    });
    await session.connect('google', 'test-only');
    expect(updateProfile).toHaveBeenCalledWith(session.user(), {
      displayName: 'Alex Rivera',
    });
    expect(session.user()?.uid).toBe('original');
  });
  it('does not add a password if Google reauthentication fails', async () => {
    (reauthenticateWithPopup as jest.Mock).mockRejectedValue(
      new Error('cancelled'),
    );
    await expect(session.connect('password', 'test-only')).rejects.toThrow();
    expect(linkWithCredential).not.toHaveBeenCalled();
  });
  it('adds a password to the signed-in account', async () => {
    await session.connect('password', 'test-only');
    expect(reauthenticateWithPopup).toHaveBeenCalled();
    expect(linkWithCredential).toHaveBeenCalledWith(session.user(), {
      providerId: 'password',
    });
  });
});
