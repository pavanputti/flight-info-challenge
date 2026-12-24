import { Component, ElementRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Language } from './language';
import { Session } from './session';

@Component({
  selector: 'app-profile-name',
  imports: [FormsModule],
  template: `
    @if (editing()) {
      <form (ngSubmit)="save()" (keydown.escape)="toggle(false)">
        <input
          id="profile-name"
          name="name"
          autocomplete="name"
          maxlength="100"
          [attr.aria-label]="t('Full name', 'Nombre completo')"
          required
          [(ngModel)]="name"
          [disabled]="busy()"
          aria-describedby="name-error"
        />
        <div role="alert" id="name-error" class="error">{{ error() }}</div>
        <div class="actions">
          <button
            type="button"
            class="link"
            (click)="toggle(false)"
            [disabled]="busy()"
          >
            {{ t('Cancel', 'Cancelar') }}
          </button>
          <button type="submit" class="primary" [disabled]="busy()">
            {{
              busy()
                ? t('Saving…', 'Guardando…')
                : t('Save name', 'Guardar nombre')
            }}
          </button>
        </div>
      </form>
    } @else {
      <div class="row">
        <span>{{
          session.user()?.displayName || t('No name added', 'Sin nombre')
        }}</span>
        <button type="button" class="link" (click)="toggle(true)">
          {{
            session.user()?.displayName
              ? t('Edit name', 'Editar nombre')
              : t('Add name', 'Añadir nombre')
          }}
        </button>
      </div>
    }
    <div role="status">
      {{ saved() ? t('Name saved.', 'Nombre guardado.') : '' }}
    </div>
  `,
  styles: `
    .row,
    .actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      justify-content: space-between;
    }
    .actions {
      justify-content: flex-end;
      margin-top: 8px;
    }
    .primary {
      width: auto;
      margin: 0;
    }
    .row span {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    [role='status'] {
      font-size: 14px;
      color: var(--accent);
    }
  `,
})
export class ProfileName {
  readonly session = inject(Session);
  readonly t = inject(Language).text;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  name = '';
  readonly editing = signal(false);
  readonly busy = signal(false);
  readonly saved = signal(false);
  readonly error = signal('');

  toggle(editing: boolean) {
    if (this.busy()) return;
    this.name = this.session.user()?.displayName ?? '';
    this.saved.set(false);
    this.error.set('');
    this.editing.set(editing);
    requestAnimationFrame(() =>
      this.host.nativeElement
        .querySelector<HTMLElement>(editing ? 'input' : 'button')
        ?.focus(),
    );
  }

  async save() {
    if (this.busy()) return;
    if (!/\p{L}/u.test(this.name)) {
      this.error.set(this.t('Enter your name.', 'Escribe tu nombre.'));
      this.host.nativeElement.querySelector('input')?.focus();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.session.rename(this.name.trim());
    } catch {
      this.error.set(
        this.t(
          'Couldn’t save your name. Try again.',
          'No se pudo guardar tu nombre. Inténtalo de nuevo.',
        ),
      );
      return;
    } finally {
      this.busy.set(false);
    }
    this.toggle(false);
    this.saved.set(true);
  }
}
