import { Injectable, inject, signal } from '@angular/core';
import { Itineraries } from './itineraries';
import { Language } from './language';
import type { User } from 'firebase/auth';
import { CanActivateFn, Router } from '@angular/router';
import { initializeApp } from 'firebase/app';
import {
  initializeAuth,
  EmailAuthProvider,
  linkWithCredential,
  linkWithPopup,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
  reload,
  GoogleAuthProvider,
  signInWithPopup,
  browserPopupRedirectResolver,
  browserLocalPersistence,
  connectAuthEmulator,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';

async function startAuth() {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const config = local
    ? {
        projectId: 'demo-cala',
        authDomain: 'demo-cala.firebaseapp.com',
        apiKey: 'demo-cala',
      }
    : await fetch('/__/firebase/init.json').then((r) => r.json());
  const auth = initializeAuth(initializeApp(config), {
    popupRedirectResolver: browserPopupRedirectResolver,
    persistence: browserLocalPersistence,
  });
  if (local)
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', {
      disableWarnings: true,
    });
  await auth.authStateReady();
  return auth;
}

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly router = inject(Router);
  readonly user = signal<User | null>(null);
  private readonly language = inject(Language);
  readonly pendingEmail = signal('');
  readonly verificationFailed = signal(false);
  readonly profileFailed = signal(false);
  private trips = inject(Itineraries);
  private update(user: User | null) {
    const verified = user?.emailVerified ? user : null;
    this.pendingEmail.set(verified ? '' : (user?.email ?? ''));
    this.trips.select(verified?.uid);
    this.user.set(verified);
  }
  private pending?: ReturnType<typeof startAuth>;

  private auth() {
    return (this.pending ??= startAuth()
      .then((auth) => {
        this.update(auth.currentUser);
        onAuthStateChanged(auth, (user) => {
          const previous = this.user()?.uid;
          this.update(user);
          // Discard any open draft if another tab switches accounts.
          if (previous && user?.emailVerified && previous !== user.uid) {
            void this.router.navigateByUrl('/', { replaceUrl: true });
            return;
          }
          if (
            !user?.emailVerified &&
            /^\/(flight|profile|itineraries)(?:[/?#]|$)/.test(this.router.url)
          )
            void this.router.navigateByUrl(this.entryRoute(), {
              replaceUrl: true,
            });
        });
        return auth;
      })
      .catch((error) => {
        this.pending = undefined;
        throw error;
      }));
  }

  entryRoute() {
    return this.pendingEmail() ? '/verify-email' : '/login';
  }

  private async finishLogin(user: User) {
    this.update(user);
    await this.router.navigateByUrl(
      user.emailVerified ? '/' : '/verify-email',
      { replaceUrl: true },
    );
  }

  async register(name: string, email: string, password: string) {
    const auth = await this.auth();
    const { user } = await createUserWithEmailAndPassword(
      auth,
      email.trim(),
      password,
    );
    this.update(user);
    this.profileFailed.set(false);
    this.verificationFailed.set(false);
    try {
      await updateProfile(user, { displayName: name.trim() });
    } catch {
      this.profileFailed.set(true);
    }
    // The account already exists if mail delivery fails. Offer a resend instead of another signup.
    try {
      await this.sendVerification();
    } catch {
      this.verificationFailed.set(true);
    }
    await this.router.navigateByUrl('/verify-email', { replaceUrl: true });
  }

  cooldown() {
    const email = this.pendingEmail();
    if (!email) return 0;
    try {
      const stamp = Number(sessionStorage.getItem('cala.verify.' + email));
      if (stamp) return Math.max(0, Math.ceil((stamp - Date.now()) / 1000));
    } catch {}
    return Math.max(0, Math.ceil((this.retryAt - Date.now()) / 1000));
  }

  private retryAt = 0;

  async sendVerification() {
    const auth = await this.auth();
    const user = auth.currentUser;
    if (!user || user.emailVerified || this.cooldown()) return;
    auth.languageCode = this.language.es() ? 'es' : 'en';
    await sendEmailVerification(user);
    this.verificationFailed.set(false);
    this.retryAt = Date.now() + 60000;
    try {
      sessionStorage.setItem('cala.verify.' + user.email, String(this.retryAt));
    } catch {}
  }

  async checkVerification() {
    const user = (await this.auth()).currentUser;
    if (!user) {
      await this.logout();
      return false;
    }
    await reload(user);
    if (!user.emailVerified) return false;
    await user.getIdToken(true);
    await this.finishLogin(user);
    return true;
  }

  async resetPassword(email: string) {
    const auth = await this.auth();
    auth.languageCode = this.language.es() ? 'es' : 'en';
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (error) {
      if ((error as { code?: string }).code !== 'auth/user-not-found')
        throw error;
    }
  }

  async rename(name: string) {
    const user = this.user();
    if (!user || !name.trim()) throw new Error('Missing profile');
    await updateProfile(user, { displayName: name.trim() });
    this.profileFailed.set(false);
  }

  async connect(method: 'google' | 'password', password: string) {
    const user = this.user();
    if (!user?.email || !user.emailVerified)
      throw new Error('Missing verified email');
    const name = user.displayName;
    const google = new GoogleAuthProvider();
    google.setCustomParameters({ login_hint: user.email });
    const credential = EmailAuthProvider.credential(user.email, password);
    if (method === 'google') {
      await reauthenticateWithCredential(user, credential);
      await linkWithPopup(user, google);
    } else {
      await reauthenticateWithPopup(user, google);
      await linkWithCredential(user, credential);
    }
    if (name && user.displayName !== name)
      await updateProfile(user, { displayName: name });
    await reload(user);
  }

  async googleLogin() {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await this.finishLogin(
      (await signInWithPopup(await this.auth(), provider)).user,
    );
  }

  async login(email: string, password: string) {
    const result = await signInWithEmailAndPassword(
      await this.auth(),
      email.trim(),
      password,
    );
    await this.finishLogin(result.user);
  }
  async authenticated() {
    try {
      return (await this.auth()).currentUser?.emailVerified === true;
    } catch {
      return false;
    }
  }
  async logout() {
    await signOut(await this.auth());
    this.retryAt = 0;
    this.verificationFailed.set(false);
    this.profileFailed.set(false);
    this.update(null);
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}

export const requireGuest: CanActivateFn = async () => {
  const router = inject(Router);
  const session = inject(Session);
  return (
    (await session.authenticated()) || router.parseUrl(session.entryRoute())
  );
};

export const requirePending: CanActivateFn = async () => {
  const router = inject(Router);
  const session = inject(Session);
  if (await session.authenticated()) return router.parseUrl('/');
  return !!session.pendingEmail() || router.parseUrl('/login');
};
