import { Injectable, inject, signal } from '@angular/core';
import { Itineraries } from './itineraries';
import type { User } from 'firebase/auth';
import { CanActivateFn, Router } from '@angular/router';
import { initializeApp } from 'firebase/app';
import {
  initializeAuth,
  GoogleAuthProvider,
  signInWithPopup,
  browserPopupRedirectResolver,
  browserSessionPersistence,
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
    persistence: browserSessionPersistence,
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
  private trips = inject(Itineraries);
  private update(user: User | null) {
    this.trips.select(user?.uid);
    this.user.set(user);
  }
  private pending?: ReturnType<typeof startAuth>;

  private auth() {
    return (this.pending ??= startAuth()
      .then((auth) => {
        this.update(auth.currentUser);
        onAuthStateChanged(auth, (user) => {
          this.update(user);
          if (
            !user &&
            /^\/(flight|profile|itineraries)(?:[/?#]|$)/.test(this.router.url)
          )
            void this.router.navigateByUrl('/login', { replaceUrl: true });
        });
        return auth;
      })
      .catch((error) => {
        this.pending = undefined;
        throw error;
      }));
  }

  async googleLogin() {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    this.update((await signInWithPopup(await this.auth(), provider)).user);
    await this.router.navigateByUrl('/flight', { replaceUrl: true });
  }

  async login(email: string, password: string) {
    this.update(
      (
        await signInWithEmailAndPassword(
          await this.auth(),
          email.trim(),
          password,
        )
      ).user,
    );
    await this.router.navigateByUrl('/flight', { replaceUrl: true });
  }
  async authenticated() {
    try {
      return !!(await this.auth()).currentUser;
    } catch {
      return false;
    }
  }
  async logout() {
    await signOut(await this.auth());
    this.update(null);
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}

export const requireGuest: CanActivateFn = async () => {
  const router = inject(Router);
  return (await inject(Session).authenticated()) || router.parseUrl('/login');
};
