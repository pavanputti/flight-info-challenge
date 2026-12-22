import { Injectable, inject } from '@angular/core';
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
  private pending?: ReturnType<typeof startAuth>;

  private auth() {
    return (this.pending ??= startAuth()
      .then((auth) => {
        onAuthStateChanged(auth, (user) => {
          if (!user && this.router.url === '/flight')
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
    await signInWithPopup(await this.auth(), provider);
    await this.router.navigateByUrl('/flight', { replaceUrl: true });
  }

  async login(email: string, password: string) {
    await signInWithEmailAndPassword(await this.auth(), email.trim(), password);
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
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}

export const requireGuest: CanActivateFn = async () => {
  const router = inject(Router);
  return (await inject(Session).authenticated()) || router.parseUrl('/login');
};
