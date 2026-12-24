import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Session } from './session';
import { Language } from './language';

@Component({
  selector: 'app-sign-in-methods',
  imports: [RouterLink, FormsModule],
  template: `
    @if (session.user(); as user) {
      <button
        type="button"
        class="link"
        (click)="start('name')"
        [disabled]="busy()"
      >
        {{ t('Edit name', 'Editar nombre') }}
      </button>
      <h2>{{ t('Sign-in methods', 'Métodos de acceso') }}</h2>
      <div class="method">
        <strong>Google</strong>
        @if (has('google.com')) {
          {{ t('Connected', 'Conectado') }}
        } @else {
          <button class="link" (click)="start('google')" [disabled]="busy()">
            {{ t('Connect Google', 'Conectar Google') }}
          </button>
        }
      </div>
      <div class="method">
        <strong>{{ t('Password', 'Contraseña') }}</strong>
        @if (has('password')) {
          <a routerLink="/forgot-password">{{
            t('Reset password', 'Restablecer contraseña')
          }}</a>
        } @else {
          <button class="link" (click)="start('password')" [disabled]="busy()">
            {{ t('Set password', 'Crear contraseña') }}
          </button>
        }
      </div>
      @if (mode) {
        <form (ngSubmit)="save()">
          @if (mode === 'name') {
            <label for="profile-name">{{
              t('Full name', 'Nombre completo')
            }}</label>
            <input
              id="profile-name"
              name="name"
              [(ngModel)]="name"
              autocomplete="name"
              maxlength="100"
              required
            />
          } @else {
            <p>
              {{
                mode === 'google'
                  ? t(
                      'Confirm your Cala password, then choose the Google account for',
                      'Confirma tu contraseña de Cala y elige la cuenta de Google de'
                    )
                  : t(
                      'Choose at least 8 characters, then confirm your Google account for',
                      'Usa al menos 8 caracteres y confirma tu cuenta de Google de'
                    )
              }}
              {{ user.email }}.
            </p>
            <label for="link-password">{{
              mode === 'google'
                ? t('Current password', 'Contraseña actual')
                : t('New password', 'Nueva contraseña')
            }}</label>
            <input
              type="password"
              id="link-password"
              name="password"
              [(ngModel)]="password"
              [attr.autocomplete]="
                mode === 'google' ? 'current-password' : 'new-password'
              "
              required
            />
            @if (mode === 'password') {
              <label for="confirm-link">{{
                t('Confirm password', 'Confirmar contraseña')
              }}</label>
              <input
                id="confirm-link"
                name="confirm"
                type="password"
                [(ngModel)]="confirm"
                autocomplete="new-password"
                required
              />
            }
          }
          <button type="submit" class="primary" [disabled]="busy()">
            {{
              busy()
                ? t('Please wait…', 'Espera…')
                : mode === 'name'
                  ? t('Save name', 'Guardar nombre')
                  : t('Continue with Google', 'Continuar con Google')
            }}
          </button>
          <button
            type="button"
            class="link"
            (click)="start(null)"
            [disabled]="busy()"
          >
            {{ t('Cancel', 'Cancelar') }}
          </button>
        </form>
      }
      @if (error()) {
        <p role="alert">{{ error() }}</p>
      }
      <p role="status">{{ notice() }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
      margin-bottom: 24px;
      overflow-wrap: anywhere;
    }
    h2 {
      font: 26px Georgia;
    }
    .method {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-height: 48px;
      flex-wrap: wrap;
      border-bottom: 1px solid #dbe1dd;
    }
    a {
      color: inherit;
    }
    form {
      max-width: 420px;
    }
  `,
})
export class SignInMethods {
  readonly session = inject(Session);
  readonly t = inject(Language).text;
  busy = signal(false);
  error = signal('');
  notice = signal('');
  mode: 'name' | 'password' | 'google' | null = null;
  name = '';
  password = '';
  confirm = '';
  has(id: string) {
    return this.session.user()?.providerData?.some((p) => p.providerId === id);
  }
  start(mode: typeof this.mode) {
    this.mode = mode;
    this.password = this.confirm = '';
    this.name = this.session.user()?.displayName ?? '';
    this.error.set('');
    this.notice.set('');
  }
  async save() {
    const mode = this.mode;
    if (this.busy() || !mode) return;
    if (mode === 'name' && !/\p{L}/u.test(this.name))
      return this.error.set(this.t('Enter your name.', 'Escribe tu nombre.'));
    if (mode === 'password' && this.password.length < 8)
      return this.error.set(
        this.t('Use at least 8 characters.', 'Usa al menos 8 caracteres.'),
      );
    if (mode === 'password' && this.confirm !== this.password)
      return this.error.set(
        this.t('Passwords do not match.', 'Las contraseñas no coinciden.'),
      );
    if (mode === 'google' && !this.password)
      return this.error.set(
        this.t('Enter your password.', 'Escribe tu contraseña.'),
      );
    this.busy.set(true);
    this.error.set('');
    try {
      if (mode === 'name') await this.session.rename(this.name);
      else await this.session.connect(mode, this.password);
      this.start(null);
      this.notice.set(
        mode === 'name'
          ? this.t('Name saved.', 'Nombre guardado.')
          : this.t('Sign-in method connected.', 'Método conectado.'),
      );
    } catch (e) {
      const code = (e as { code?: string }).code;
      this.error.set(
        code === 'auth/credential-already-in-use' ||
          code === 'auth/email-already-in-use'
          ? this.t(
              'That sign-in belongs to another account. No accounts were merged.',
              'Ese acceso pertenece a otra cuenta. No se combinaron las cuentas.',
            )
          : this.t(
              'Couldn’t save the change. Check your details and try again.',
              'No se pudo guardar el cambio. Revisa tus datos e inténtalo de nuevo.',
            ),
      );
    } finally {
      this.busy.set(false);
    }
  }
}
