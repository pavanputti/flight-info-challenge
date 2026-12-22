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
            {{ busy() ? 'Signing in…' : 'Sign in' }}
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
  busy = signal(false);
  error = signal('');
  async login(event: Event, email: string, password: string) {
    event.preventDefault();
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.session.login(email, password);
    } catch (e: any) {
      this.error.set(
        [
          'auth/invalid-credential',
          'auth/wrong-password',
          'auth/user-not-found',
          'auth/invalid-email',
        ].includes(e?.code)
          ? 'Check your email and password and try again.'
          : 'Sign-in is unavailable right now. Please try again shortly.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
