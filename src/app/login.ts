import { Language } from './language';
import { FirebaseError } from 'firebase/app';
import { Component, inject, signal } from '@angular/core';
import { Session } from './session';

@Component({
  selector: 'app-login',
  template: `
    <div class="welcome">
      <div class="poolside" aria-hidden="true"></div>
      <section>
        <h1>{{ t('Welcome to Cala', 'Te damos la bienvenida a Cala') }}</h1>
        <p>
          {{
            t(
              'Sign in to let the resort know when your flight arrives.',
              'Accede para informar al hotel de la llegada de tu vuelo.'
            )
          }}
        </p>
        <button
          type="button"
          class="google"
          [disabled]="busy()"
          (click)="googleLogin()"
        >
          {{
            method() === 'google'
              ? t('Opening Google…', 'Abriendo Google…')
              : t('Continue with Google', 'Continuar con Google')
          }}
        </button>
        <div class="divider">
          {{ t('or sign in with email', 'o accede con tu correo') }}
        </div>
        <form
          ngNativeValidate
          (submit)="login($event, email.value, password.value)"
        >
          <label for="email">{{
            t('Email address', 'Correo electrónico')
          }}</label>
          <input
            #email
            id="email"
            name="email"
            type="email"
            required
            autocomplete="username"
          />
          <label for="password">{{ t('Password', 'Contraseña') }}</label>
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
              [attr.aria-label]="
                visible
                  ? t('Hide password', 'Ocultar contraseña')
                  : t('Show password', 'Mostrar contraseña')
              "
            >
              {{ visible ? t('Hide', 'Ocultar') : t('Show', 'Mostrar') }}
            </button>
          </div>
          @if (error()) {
            <p role="alert">{{ error() }}</p>
          }
          <button class="primary" [disabled]="busy()">
            {{
              method() === 'email'
                ? t('Signing in…', 'Accediendo…')
                : t('Sign in', 'Acceder')
            }}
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
    .poolside {
      background: url('/poolside.webp') center 54% / cover;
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
      .poolside {
        min-height: 190px;
        aspect-ratio: 2.2;
        background-position: center 55%;
      }
    }
  `,
})
export class Login {
  private readonly session = inject(Session);
  readonly t = inject(Language).text;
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
            ? this.t(
                'Allow pop-ups for this site or sign in with email.',
                'Permite las ventanas emergentes o accede con tu correo.',
              )
            : this.t(
                'Google sign-in didn’t finish. Try again or use email.',
                'No se completó el acceso con Google. Vuelve a intentarlo o usa tu correo.',
              ),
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
          ? this.t(
              'Check your email and password and try again.',
              'Comprueba el correo y la contraseña e inténtalo de nuevo.',
            )
          : this.t(
              'Sign-in is unavailable right now. Please try again shortly.',
              'El acceso no está disponible. Inténtalo de nuevo en unos minutos.',
            ),
      );
    } finally {
      this.method.set(null);
    }
  }
}
