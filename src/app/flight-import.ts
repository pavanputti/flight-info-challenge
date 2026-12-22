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
        'PDF (first 3 pages), DOCX, TXT, JPG, PNG or WebP · 10 MB max',
        'PDF (primeras 3 páginas), DOCX, TXT, JPG, PNG o WebP · Máx. 10 MB'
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
      border: 1px dashed #63857b;
      border-radius: 10px;
      padding: 16px;
      background: #f6faf7;
      font-size: 14px;
    }
    .hover {
      background: #dcefe4;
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
      color: #445951;
      font-size: 13px;
      margin-top: 4px;
    }
    .tools {
      flex-wrap: wrap;
      margin-top: 12px;
    }
    button:not(.link) {
      background: white;
      border: 1px solid #22614d;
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
  manual() {
    this.job?.abort();
    this.reading.set(false);
    this.loading.emit(false);
    this.error.set('');
    this.count.set(0);
    this.prefill.emit(null);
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
      const code = e instanceof Error ? e.message : '';
      this.error.set(
        code === 'segments'
          ? this.t(
              'Several flights found. Choose a screenshot of just your final flight.',
              'Hay varios vuelos. Elige una captura del último vuelo.',
            )
          : code === 'size'
            ? this.t(
                'Choose a nonempty file up to 10 MB.',
                'Elige un archivo no vacío de hasta 10 MB.',
              )
            : this.t(
                'We couldn’t read this file. Try a clearer copy or enter details manually.',
                'No pudimos leer el archivo. Prueba una copia más clara o introduce los datos.',
              ),
      );
    } finally {
      clearTimeout(timeout);
      if (!job.signal.aborted) {
        this.reading.set(false);
        this.loading.emit(false);
      }
    }
  }
}
