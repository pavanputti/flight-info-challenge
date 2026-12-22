import {
  Component,
  input,
  inject,
  signal,
  OnChanges,
  OnDestroy,
} from '@angular/core';
import { Language } from './language';

type Translator = {
  translate(text: string): Promise<string>;
  destroy(): void;
};
type TranslatorApi = {
  create(options: {
    sourceLanguage: string;
    targetLanguage: string;
    signal: AbortSignal;
  }): Promise<Translator>;
};

@Component({
  selector: 'app-comment-translation',
  template: `
    @if (original().trim()) {
      <div class="tools">
        <label for="direction">{{
          t('Translate for the resort', 'Traducir para el hotel')
        }}</label>
        <select id="direction" [value]="target" (change)="change($event)">
          <option value="en">
            {{ t('Spanish to English', 'Español a inglés') }}
          </option>
          <option value="es">
            {{ t('English to Spanish', 'Inglés a español') }}
          </option>
        </select>
        <button type="button" (click)="translate()" [disabled]="working()">
          {{ t('Translate', 'Traducir') }}
        </button>
      </div>
      <small role="status">
        @if (working()) {
          {{ t('Preparing translation…', 'Preparando la traducción…') }}
        } @else if (failed()) {
          {{
            t(
              'Translation is unavailable here. Enter your own below or send only the original.',
              'Traducción no disponible. Escribe tu traducción o envía solo el original.'
            )
          }}
        } @else {
          {{
            t(
              'Your original stays unchanged. Your browser may download a language pack.',
              'El original se conserva. El navegador puede descargar un paquete de idioma.'
            )
          }}
        }
      </small>
      @if (ready()) {
        <label for="translated"
          >{{ t('Review translation', 'Revisar traducción') }} ·
          {{ target === 'en' ? 'English' : 'Español' }}</label
        >
        <textarea
          id="translated"
          [attr.lang]="target"
          rows="2"
          [value]="draft()"
          (input)="edit($event)"
        ></textarea>
        <label class="include"
          ><input
            type="checkbox"
            [disabled]="!draft().trim()"
            [checked]="include()"
            (change)="include.set(!include())"
          />
          {{
            t(
              'Include translation with my original comment',
              'Incluir la traducción con mi comentario original'
            )
          }}</label
        >
      }
    }
  `,
  styles: `
    .tools,
    .include {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
      margin-top: 10px;
    }
    .tools label {
      margin: 0;
    }
    button,
    select {
      font: inherit;
      font-size: 14px;
      min-height: 44px;
      border-radius: 6px;
      color: #174e43;
      padding: 6px 10px;
      border: 1px solid #617971;
      background: white;
      max-width: 100%;
    }
    button {
      background: #edf4ef;
      font-weight: 600;
    }
    small {
      display: block;
      color: #445951;
      margin-top: 6px;
    }
    .include {
      flex-wrap: nowrap;
      min-height: 44px;
      cursor: pointer;
    }
    input {
      width: 20px;
      height: 20px;
      margin: 0;
      flex: none;
      accent-color: #174e43;
    }
  `,
})
export class CommentTranslation implements OnChanges, OnDestroy {
  readonly t = inject(Language).text;
  readonly original = input.required<string>();
  target = 'es';
  readonly draft = signal('');
  readonly working = signal(false);
  readonly include = signal(false);
  readonly failed = signal(false);
  readonly ready = signal(false);
  private task?: AbortController;
  private source = '';
  ngOnChanges() {
    this.clear();
  }
  ngOnDestroy() {
    this.task?.abort();
  }
  private clear() {
    this.task?.abort();
    this.failed.set(false);
    this.working.set(false);
    this.ready.set(false);
    this.draft.set('');
    this.include.set(false);
  }
  change(event: Event) {
    this.target = (event.target as HTMLSelectElement).value;
    this.clear();
  }
  edit(event: Event) {
    this.draft.set((event.target as HTMLTextAreaElement).value);
    this.include.set(false);
  }
  async translate() {
    this.clear();
    this.source = this.original();
    const task = (this.task = new AbortController());
    this.working.set(true);
    let translator: Translator | undefined;
    try {
      const api = (window as Window & { Translator?: TranslatorApi })
        .Translator;
      if (!api) throw new Error();
      translator = await api.create({
        sourceLanguage: this.target === 'en' ? 'es' : 'en',
        targetLanguage: this.target,
        signal: task.signal,
      });
      const result = await translator.translate(this.source);
      if (!task.signal.aborted) this.draft.set(result);
    } catch {
      if (!task.signal.aborted) this.failed.set(true);
    } finally {
      translator?.destroy();
      if (!task.signal.aborted) {
        this.working.set(false);
        this.ready.set(true);
      }
    }
  }
  forSubmission(original: string) {
    if (!this.include() || !this.draft().trim() || original !== this.source)
      return original;
    return (
      original.trim() +
      '\n\n' +
      (this.target === 'en' ? 'English translation' : 'Traducción al español') +
      ': ' +
      this.draft().trim()
    );
  }
}
