import {
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Language } from './language';
import { Session } from './session';

@Component({
  selector: 'app-account',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './account.html',
  styleUrl: './auth.scss',
})
export class Account {
  readonly session = inject(Session);
  readonly t = inject(Language).text;
  readonly page = inject(ActivatedRoute).snapshot.routeConfig?.path;
  readonly signup = this.page === 'signup';
  private host: ElementRef<HTMLElement> = inject(ElementRef);
  readonly form = new FormGroup(
    {
      name: new FormControl('', {
        nonNullable: true,
        validators: this.signup
          ? [
              Validators.required,
              Validators.pattern(/\p{L}/u),
              Validators.maxLength(100),
            ]
          : [],
      }),
      email: new FormControl(
        this.signup ? '' : (this.session.user()?.email ?? ''),
        {
          nonNullable: true,
          validators: [Validators.required, Validators.email],
        },
      ),
      password: new FormControl('', {
        nonNullable: true,
        validators: this.signup
          ? [Validators.required, Validators.minLength(8)]
          : [],
      }),
      confirm: new FormControl('', {
        nonNullable: true,
        validators: this.signup ? [Validators.required] : [],
      }),
    },
    {
      validators: (group) =>
        group.value.password === group.value.confirm
          ? null
          : { mismatch: true },
    },
  );
  readonly fields = this.form.controls;
  readonly keys = ['password', 'confirm'] as const;
  visible = { password: false, confirm: false };
  busy = signal(false);
  sent = signal(false);
  remaining = signal(0);
  message = signal('');
  error = signal('');
  duplicate = signal(false);
  constructor() {
    const changes = this.fields.email.valueChanges.subscribe(() =>
      this.duplicate.set(false),
    );
    inject(DestroyRef).onDestroy(() => changes.unsubscribe());
    if (this.page === 'verify-email') {
      const tick = () => this.remaining.set(this.session.cooldown());
      tick();
      const id = setInterval(tick, 1000);
      inject(DestroyRef).onDestroy(() => clearInterval(id));
    }
  }
  issue(key: keyof typeof this.fields) {
    const c = this.fields[key];
    if (key === 'email' && this.duplicate())
      return this.t(
        'This email is already registered.',
        'Este correo ya está registrado.',
      );
    if (!c.dirty && !c.touched) return '';
    if (c.hasError('required'))
      return this.t('This field is required.', 'Este campo es obligatorio.');
    if (key === 'confirm' && this.form.hasError('mismatch'))
      return this.t('Passwords do not match.', 'Las contraseñas no coinciden.');
    if (c.valid) return '';
    if (key === 'name')
      return this.t(
        'Enter a name with at least one letter.',
        'Escribe un nombre con al menos una letra.',
      );
    if (key === 'email')
      return this.t(
        'Enter a valid email address.',
        'Escribe un correo electrónico válido.',
      );
    return this.t('Use at least 8 characters.', 'Usa al menos 8 caracteres.');
  }
  async run(action: 'submit' | 'check' | 'resend' | 'logout') {
    if (this.busy() || this.sent()) return;
    this.error.set('');
    this.message.set('');
    if (action === 'submit' && this.form.invalid) {
      this.form.markAllAsTouched();
      const key = (
        Object.keys(this.fields) as (keyof typeof this.fields)[]
      ).find((k) => this.issue(k));
      this.host.nativeElement
        .querySelector<HTMLInputElement>('#' + key)
        ?.focus();
      return;
    }
    this.busy.set(true);
    try {
      if (action === 'logout') return await this.session.logout();
      if (action === 'check') {
        if (!(await this.session.checkVerification()))
          this.error.set(
            this.t(
              'Open the link in your email first, then try again.',
              'Abre el enlace de tu correo y vuelve a intentarlo.',
            ),
          );
      } else if (action === 'resend') {
        if (this.session.cooldown()) return;
        await this.session.sendVerification();
        this.remaining.set(this.session.cooldown());
        this.message.set(
          this.t('Verification email sent.', 'Correo de verificación enviado.'),
        );
      } else {
        const { name, email, password } = this.form.getRawValue();
        if (this.signup) await this.session.register(name, email, password);
        else {
          await this.session.resetPassword(email);
          this.sent.set(true);
        }
      }
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (this.signup && code === 'auth/email-already-in-use') {
        this.duplicate.set(true);
        return;
      }
      this.error.set(
        code === 'auth/too-many-requests'
          ? this.t(
              'Please wait a few minutes and try again.',
              'Espera unos minutos y vuelve a intentarlo.',
            )
          : this.t(
              'We couldn’t finish that step. Check your connection and try again.',
              'No pudimos completar este paso. Comprueba tu conexión e inténtalo de nuevo.',
            ),
      );
    } finally {
      this.busy.set(false);
      if (this.duplicate()) {
        // Wait for Angular to re-enable the fieldset before moving focus.
        requestAnimationFrame(() =>
          this.host.nativeElement
            .querySelector<HTMLInputElement>('#email')
            ?.focus(),
        );
      }
    }
  }
}
