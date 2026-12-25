import { SupportForm } from './support-form';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  NgZone,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Language } from './language';
import { Session } from './session';
import { Itineraries } from './itineraries';

type Lookup = 'airline' | 'flightNumber' | 'arrivalDate';
type Choice = Lookup | 'recent' | 'support';
const normalize = (value: string) => value.toLowerCase().replace(/[\s-]/g, '');

@Component({
  selector: 'app-mochi',
  imports: [RouterLink, SupportForm],
  templateUrl: './mochi.html',
  styleUrl: './mochi.scss',
})
export class Mochi {
  readonly staff = input(false);
  readonly opened = output<void>();
  readonly lang = inject(Language);
  readonly t = this.lang.text;
  readonly session = inject(Session);
  readonly store = inject(Itineraries);
  private readonly injector = inject(Injector);
  private readonly panel =
    viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  readonly greeting = signal(false);
  private readonly launcher =
    viewChild.required<ElementRef<HTMLButtonElement>>('launcher');
  readonly sound = signal(true);
  readonly choice = signal<Choice | null>(null);
  readonly query = signal('');
  readonly invalid = signal(false);
  readonly rating = signal<number | null>(null);
  readonly done = signal(false);
  readonly supportPreview = signal(false);
  private audio?: AudioContext;
  readonly options = computed(() => ({
    recent: this.t(
      'Show my most recent itinerary',
      'Ver mi itinerario más reciente',
    ),
    airline: this.t('Find by airline name', 'Buscar por aerolínea'),
    flightNumber: this.t('Find by flight number', 'Buscar por número de vuelo'),
    arrivalDate: this.t('Find by arrival date', 'Buscar por fecha de llegada'),
    support: this.t(
      'I need help with something else',
      'Necesito ayuda con otra cosa',
    ),
  }));
  readonly keys: Choice[] = [
    'recent',
    'airline',
    'flightNumber',
    'arrivalDate',
    'support',
  ];
  readonly results = computed(() => {
    if (!this.session.user()) return [];
    const list = this.store.list();
    const key = this.choice();
    if (key === 'recent') return list.slice(0, 1);
    if (!key || key === 'support' || !this.query()) return [];
    const term = normalize(this.query());
    return list.filter((row) => {
      if (key === 'arrivalDate') return row.arrivalDate === this.query();
      const value = normalize(row[key]);
      return key === 'airline'
        ? value.includes(term)
        : value === term ||
            (/^\d+$/.test(term) && value.replace(/^[a-z]{2,3}/, '') === term);
    });
  });
  constructor() {
    const zone = inject(NgZone);
    const destroy = inject(DestroyRef);
    afterNextRender(() =>
      zone.runOutsideAngular(() => {
        let show: number | undefined;
        let hide: number | undefined;
        const pause = () => {
          clearTimeout(show);
          clearTimeout(hide);
          this.greeting.set(false);
        };
        const greet = () => {
          if (
            !document.hidden &&
            !document.querySelector(
              'dialog[open], form :focus, fieldset:disabled',
            )
          ) {
            this.greeting.set(true);
            hide = window.setTimeout(() => this.greeting.set(false), 15000);
          }
          show = window.setTimeout(greet, 60000);
        };
        const observer = new IntersectionObserver(
          ([entry]) => {
            pause();
            if (entry.intersectionRatio >= 0.75)
              show = window.setTimeout(greet, 3000);
          },
          { threshold: 0.75 },
        );
        observer.observe(this.launcher().nativeElement);
        destroy.onDestroy(() => {
          observer.disconnect();
          pause();
        });
      }),
    );
    destroy.onDestroy(() => {
      void this.audio?.close();
    });
    const uid = computed(() => this.session.user()?.uid);
    effect(() => {
      uid();
      this.reset();
      this.panel().nativeElement.close();
    });
  }
  private chime(reply: boolean) {
    if (!this.sound() || !window.AudioContext) return;
    try {
      const ctx = (this.audio ??= new AudioContext());
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      for (const [index, hz] of (reply ? [440, 660] : [440]).entries()) {
        const osc = ctx.createOscillator(),
          gain = ctx.createGain();
        const start = ctx.currentTime + index * 0.12;
        osc.frequency.value = hz;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.035, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.14);
      }
    } catch {
      /* Audio is optional. */
    }
  }
  private focus(selector: string) {
    afterNextRender(
      () =>
        this.panel()
          .nativeElement.querySelector<HTMLElement>(selector)
          ?.focus(),
      { injector: this.injector },
    );
  }
  reset() {
    this.choice.set(null);
    this.query.set('');
    this.invalid.set(false);
    this.rating.set(null);
    this.done.set(false);
    this.supportPreview.set(false);
  }
  open() {
    this.opened.emit();
    this.greeting.set(false);
    this.reset();
    this.panel().nativeElement.showModal();
    this.chime(true);
    this.focus('#welcome');
  }
  close() {
    this.panel().nativeElement.close();
    this.reset();
  }
  select(key: Choice | null) {
    this.reset();
    this.choice.set(key);
    this.chime(true);
    this.focus('#lookup, #reply, #matches, #welcome');
  }
  find(value: string) {
    if (!normalize(value)) {
      this.invalid.set(true);
      this.focus('#lookup');
      return;
    }
    this.query.set(value.trim());
    this.invalid.set(false);
    this.chime(true);
    this.focus('#matches');
  }
  rate(score: number) {
    this.rating.set(score);
    this.chime(false);
    this.focus('#thanks');
  }
  finish() {
    this.done.set(true);
    this.chime(true);
    this.focus('#bye');
  }
  previewReply() {
    this.supportPreview.set(true);
    this.chime(true);
    this.focus('#reply');
  }
}
