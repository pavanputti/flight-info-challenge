import { Component, inject, input, output, signal } from '@angular/core';
import { Language } from './language';
import type { Extracted } from './confirmation';

@Component({
  selector: 'app-flight-import',
  template: ` <section
    (dragover)="$event.preventDefault(); hover = true"
    (dragleave)="hover = false"
    (drop)="
      $event.preventDefault(); hover = false; read($event.dataTransfer?.files)
    "
    [class.hover]="hover"
  >
    <input
      hidden
      type="file"
      #picker
      accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
      (change)="read(picker.files); picker.value = ''"
    />
    <div class="intro">
      <svg
        width="26"
        height="26"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path
          d="M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"
        />
      </svg>
      <strong>{{
        t(
          'Fill from a flight confirmation',
          'Completar con una confirmación de vuelo'
        )
      }}</strong>
    </div>
    <div>
      {{
        t(
          'Drop a file here or choose one. It stays on this device.',
          'Arrastra o elige un archivo. Se queda en este dispositivo.'
        )
      }}
    </div>
    <small>{{
      t(
        'PDF (first 3 pages), DOCX, TXT, JPG/JPEG, PNG or WebP · 10 MB max',
        'PDF (primeras 3 páginas), DOCX, TXT, JPG/JPEG, PNG o WebP · Máx. 10 MB'
      )
    }}</small>
    <div role="status">
      @if (reading()) {
        {{ t('Reading your confirmation…', 'Leyendo la confirmación…') }}
      } @else if (error()) {
        <div class="error">{{ error() }}</div>
      } @else if (count()) {
        <div class="review">
          {{
            t(
              'Review the prefilled fields below. Check the arrival date, local time and guest count before confirming.',
              'Revisa los campos completados. Comprueba la fecha, la hora local y el número de huéspedes antes de confirmar.'
            )
          }}
        </div>
      }
    </div>
    <div class="tools">
      @if (!reading()) {
        <button type="button" [disabled]="disabled()" (click)="picker.click()">
          {{
            count() || error()
              ? t('Try another file', 'Probar otro archivo')
              : t('Choose file', 'Elegir archivo')
          }}
        </button>
      }
      <button
        type="button"
        class="link"
        [disabled]="disabled()"
        (click)="manual()"
      >
        {{ t('Enter manually', 'Introducir manualmente') }}
      </button>
    </div>
  </section>`,
  styles: `
    section {
      margin-top: 20px;
      border: 1px dashed var(--edge-color);
      border-radius: 10px;
      padding: 16px;
      background: var(--soft);
      font-size: 14px;
    }
    .hover {
      background: var(--selected);
      border-style: solid;
    }
    .intro,
    .tools {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .intro {
      font-size: 16px;
      margin-bottom: 6px;
    }
    svg {
      flex: none;
    }
    small {
      display: block;
      color: var(--muted);
      font-size: 13px;
      margin-top: 4px;
    }
    .tools {
      flex-wrap: wrap;
      margin-top: 12px;
    }
    button:not(.link) {
      background: var(--surface);
      border: 1px solid var(--accent);
      border-radius: 6px;
      padding: 8px 14px;
      font-weight: 600;
    }
    .review {
      margin-top: 10px;
      font-weight: 600;
    }
  `,
})
export class FlightImport {
  readonly t = inject(Language).text;
  readonly disabled = input(false);
  readonly loading = output<boolean>();
  readonly prefill = output<Extracted | null>();
  readonly reading = signal(false);
  readonly error = signal('');
  readonly count = signal(0);
  hover = false;
  private job?: AbortController;
  ngOnDestroy() {
    this.job?.abort();
  }
  reset() {
    this.job?.abort();
    this.reading.set(false);
    this.loading.emit(false);
    this.error.set('');
    this.count.set(0);
  }
  manual() {
    this.reset();
    this.prefill.emit(null);
  }
  private fileError(error: unknown): string {
    if (error instanceof Error && error.name === 'PasswordException') {
      return this.t(
        'This PDF is password protected. Choose an unlocked copy or a screenshot.',
        'Este PDF está protegido con contraseña. Elige una copia sin contraseña o una captura de pantalla.',
      );
    }
    switch (error instanceof Error ? error.message : '') {
      case 'unsupported':
        return this.t(
          'Unsupported file type. Choose a PDF, DOCX, TXT, JPG, JPEG, PNG or WebP file.',
          'Tipo de archivo no admitido. Elige un archivo PDF, DOCX, TXT, JPG, JPEG, PNG o WebP.',
        );
      case 'blank':
        return this.t(
          'This file is empty. Choose a file with your flight details.',
          'El archivo está vacío. Elige un archivo con los datos de tu vuelo.',
        );
      case 'size':
        return this.t(
          'This file is too large. Choose a file of 10 MB or less.',
          'El archivo es demasiado grande. Elige uno de 10 MB o menos.',
        );
      case 'invalid':
        return this.t(
          'This file may be damaged or have the wrong extension. Export a new copy or try a screenshot.',
          'El archivo puede estar dañado o tener una extensión incorrecta. Exporta otra copia o prueba con una captura de pantalla.',
        );
      case 'empty':
        return this.t(
          'No flight details found. Try a clearer confirmation or enter the details manually.',
          'No encontramos datos del vuelo. Prueba con una confirmación más clara o introduce los datos manualmente.',
        );
      case 'segments':
        return this.t(
          'Several flights found. Choose a screenshot of just your final flight.',
          'Hay varios vuelos. Elige una captura del último vuelo.',
        );
      default:
        return this.t(
          'We couldn’t read this file. Try another copy or enter your details manually.',
          'No pudimos leer este archivo. Prueba otra copia o introduce los datos manualmente.',
        );
    }
  }
  async read(files?: FileList | null) {
    if (this.disabled() || this.reading() || !files?.length) return;
    this.error.set('');
    if (files.length !== 1) {
      this.error.set(
        this.t('Choose one file at a time.', 'Elige un solo archivo.'),
      );
      return;
    }
    const file = files[0];
    const job = (this.job = new AbortController());
    this.reading.set(true);
    this.loading.emit(true);
    const timeout = window.setTimeout(() => {
      job.abort();
      this.reading.set(false);
      this.loading.emit(false);
      this.error.set(
        this.t(
          'Reading took too long. Try a smaller file.',
          'La lectura tardó demasiado. Prueba un archivo más pequeño.',
        ),
      );
    }, 60000);
    job.signal.addEventListener('abort', () => clearTimeout(timeout));
    try {
      const { readConfirmation } = await import('./read-confirmation');
      const draft = await readConfirmation(file, job.signal);
      if (job.signal.aborted) return;
      this.count.set(Object.keys(draft).length);
      this.prefill.emit(draft);
    } catch (e) {
      if (job.signal.aborted) return;
      this.error.set(this.fileError(e));
    } finally {
      clearTimeout(timeout);
      if (!job.signal.aborted) {
        this.reading.set(false);
        this.loading.emit(false);
      }
    }
  }
}
