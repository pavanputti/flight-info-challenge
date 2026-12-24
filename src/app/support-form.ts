import { Component, ElementRef, inject, output, signal } from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Language } from './language';

@Component({
  selector: 'app-support-form',
  imports: [ReactiveFormsModule],
  templateUrl: './support-form.html',
  styles: `
    label {
      margin: 12px 0 0;
    }
    input,
    textarea {
      border-color: var(--edge-color);
      font-size: 16px;
      scroll-margin-top: 86px;
    }
    textarea {
      resize: vertical;
    }
    [aria-invalid='true'] {
      border-color: var(--error);
    }
    small {
      display: block;
      margin: 4px 0 0;
    }
    .primary {
      margin: 14px 0 4px;
      padding: 10px;
    }
    fieldset {
      border: 0;
      padding: 0;
      margin: 0;
      min-width: 0;
    }
  `,
})
export class SupportForm {
  readonly t = inject(Language).text;
  readonly submitted = output<void>();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly attempted = signal(false);
  readonly form = inject(NonNullableFormBuilder).group({
    name: [
      '',
      [
        Validators.required,
        Validators.pattern(/\S/),
        Validators.maxLength(100),
      ],
    ],
    phone: [
      '',
      [
        Validators.pattern(/^(?=(?:\D*\d){7,15}\D*$)\+?[\d ().-]+$/),
        Validators.maxLength(32),
      ],
    ],
    email: [
      '',
      [Validators.required, Validators.email, Validators.maxLength(254)],
    ],
    description: [
      '',
      [
        Validators.required,
        Validators.pattern(/\S/),
        Validators.maxLength(1500),
      ],
    ],
  });
  readonly fields = ['name', 'phone', 'email', 'description'] as const;
  readonly labels = {
    name: () => this.t('Name', 'Nombre'),
    phone: () => this.t('Phone number (optional)', 'Teléfono (opcional)'),
    email: () => this.t('Email', 'Correo electrónico'),
    description: () => this.t('Description', 'Descripción'),
  };
  readonly errors = {
    name: () => this.t('Enter your name.', 'Escribe tu nombre.'),
    phone: () =>
      this.t(
        'Use 7 to 15 digits, including the country code.',
        'Usa de 7 a 15 dígitos, incluido el código de país.',
      ),
    email: () =>
      this.t(
        'Enter a valid email address.',
        'Escribe un correo electrónico válido.',
      ),
    description: () =>
      this.t('Tell us how we can help.', 'Cuéntanos cómo podemos ayudarte.'),
  };

  submit() {
    this.attempted.set(true);
    if (this.form.invalid) {
      const first = this.fields.find(
        (field) => this.form.controls[field].invalid,
      );
      this.host.nativeElement
        .querySelector<HTMLElement>('#support-' + first)
        ?.focus();
      return;
    }
    this.submitted.emit();
  }
}
