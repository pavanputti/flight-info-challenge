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
  onIdTokenChanged,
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
  private readonly demoRole = signal(false);
  readonly admin = this.demoRole.asReadonly();
  home() {
    return this.admin() ? '/admin/dashboard' : '/';
  }
  private update(user: User | null, admin = false) {
    const allowed = user?.emailVerified || admin ? user : null;
    this.demoRole.set(admin);
    this.pendingEmail.set(allowed ? '' : (user?.email ?? ''));
    this.trips.select(admin ? undefined : allowed?.uid);
    this.user.set(allowed);
  }
  private pending?: ReturnType<typeof startAuth>;

  private async resolveUser(
    auth: Awaited<ReturnType<typeof startAuth>>,
    user: User | null,
  ) {
    const token = await user?.getIdTokenResult();
    if (auth.currentUser !== user) return;
    // A server-issued claim grants access to the fictional demo only.
    this.update(user, token?.claims['calaDemoAdmin'] === true);
  }

  private auth() {
    return (this.pending ??= startAuth()
      .then(async (auth) => {
        await this.resolveUser(auth, auth.currentUser);
        onIdTokenChanged(auth, async (user) => {
          const previous = this.user()?.uid;
          const wasAdmin = this.admin();
          try {
            await this.resolveUser(auth, user);
          } catch {
            if (auth.currentUser === user) this.update(null);
          }
          if (auth.currentUser !== user) return;
          if (
            previous &&
            this.user() &&
            (previous !== user?.uid || wasAdmin !== this.admin())
          ) {
            void this.router.navigateByUrl(this.home(), { replaceUrl: true });
          } else if (
            !this.user() &&
            /^\/(admin|flight|profile|itineraries)(?:[/?#]|$)/.test(
              this.router.url,
            )
          ) {
            void this.router.navigateByUrl(this.entryRoute(), {
              replaceUrl: true,
            });
          }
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
    await this.resolveUser(await this.auth(), user);
    await this.router.navigateByUrl(
      this.user() ? (this.admin() ? this.home() : '/flight') : this.entryRoute(),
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
      const auth = await this.auth();
      if (auth.currentUser !== this.user())
        await this.resolveUser(auth, auth.currentUser);
      return !!this.user() && this.user() === auth.currentUser;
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
  if (!(await session.authenticated()))
    return router.parseUrl(session.entryRoute());
  return session.admin() ? router.parseUrl(session.home()) : true;
};

export const requireAdmin: CanActivateFn = async () => {
  const session = inject(Session);
  const router = inject(Router);
  if (!(await session.authenticated()))
    return router.parseUrl(session.entryRoute());
  return session.admin() || router.parseUrl('/');
};

export const redirectAdmin: CanActivateFn = async () => {
  const session = inject(Session);
  const router = inject(Router);
  return (await session.authenticated()) && session.admin()
    ? router.parseUrl(session.home())
    : true;
};

export const requirePending: CanActivateFn = async () => {
  const router = inject(Router);
  const session = inject(Session);
  if (await session.authenticated()) return router.parseUrl('/');
  return !!session.pendingEmail() || router.parseUrl('/login');
};
