import { FirebaseError } from 'firebase/app';
import { Component, inject, signal } from '@angular/core';
import { Session } from './session';

@Component({
  selector: 'app-login',
  template: `
    <div class="welcome">
      <div class="coast" aria-hidden="true"></div>
      <section>
        <h1>Welcome to Cala</h1>
        <p>Sign in to let the resort know when your flight arrives.</p>
        <button
          type="button"
          class="google"
          [disabled]="busy()"
          (click)="googleLogin()"
        >
          {{
            method() === 'google' ? 'Opening Google…' : 'Continue with Google'
          }}
        </button>
        <div class="divider">or sign in with email</div>
        <form
          ngNativeValidate
          (submit)="login($event, email.value, password.value)"
        >
          <label for="email">Email address</label>
          <input
            #email
            id="email"
            name="email"
            type="email"
            required
            autocomplete="username"
          />
          <label for="password">Password</label>
          <div class="password">
            <input
              #password
              id="password"
              name="password"
              [type]="visible ? 'text' : 'password'"
              required
              autocomplete="current-password"
            />
            <button
              class="link"
              type="button"
              (click)="visible = !visible"
              [attr.aria-label]="visible ? 'Hide password' : 'Show password'"
            >
              {{ visible ? 'Hide' : 'Show' }}
            </button>
          </div>
          @if (error()) {
            <p role="alert">{{ error() }}</p>
          }
          <button class="primary" [disabled]="busy()">
            {{ method() === 'email' ? 'Signing in…' : 'Sign in' }}
          </button>
        </form>
      </section>
    </div>
  `,
  styles: `
    .welcome {
      display: grid;
      grid-template-columns: 54% 46%;
      background: white;
      align-items: center;
    }
    .coast {
      background: url('/cala.jpg') 16% center/cover;
      min-height: clamp(520px, 70vh, 800px);
      align-self: stretch;
    }
    section {
      padding: clamp(28px, 5vw, 82px);
    }
    .google {
      background: #fff;
      color: #1f1f1f;
      border: 1px solid #747775;
      width: 100%;
      border-radius: 5px;
      padding: 12px;
      font-weight: 500;
    }
    .google:hover {
      background: #f4f6f3;
    }
    .divider {
      display: flex;
      align-items: center;
      gap: 12px;
      color: #52615d;
      font-size: 14px;
      margin-top: 22px;
    }
    .divider::before,
    .divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: #dbe1dd;
    }
    .password {
      position: relative;
    }
    .password input {
      padding-right: 74px;
    }
    .password button {
      position: absolute;
      right: 6px;
      bottom: 3px;
    }
    @media (max-width: 740px) {
      .welcome {
        display: block;
      }
      .coast {
        min-height: 190px;
        background-position: center 82%;
      }
    }
  `,
})
export class Login {
  private readonly session = inject(Session);
  visible = false;
  method = signal<'email' | 'google' | null>(null);
  busy = () => this.method() !== null;
  error = signal('');
  async login(event: Event, email: string, password: string) {
    event.preventDefault();
    await this.authenticate('email', () => this.session.login(email, password));
  }
  async googleLogin() {
    await this.authenticate('google', () => this.session.googleLogin());
  }
  private async authenticate(
    method: 'email' | 'google',
    action: () => Promise<void>,
  ) {
    if (this.busy()) return;
    this.method.set(method);
    this.error.set('');
    try {
      await action();
    } catch (error: unknown) {
      const code = error instanceof FirebaseError ? error.code : '';
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      )
        return;
      if (method === 'google') {
        this.error.set(
          code === 'auth/popup-blocked'
            ? 'Allow pop-ups for this site or sign in with email.'
            : 'Google sign-in didn’t finish. Try again or use email.',
        );
        return;
      }
      this.error.set(
        [
          'auth/invalid-credential',
          'auth/wrong-password',
          'auth/user-not-found',
          'auth/invalid-email',
        ].includes(code)
          ? 'Check your email and password and try again.'
          : 'Sign-in is unavailable right now. Please try again shortly.',
      );
    } finally {
      this.method.set(null);
    }
  }
}
