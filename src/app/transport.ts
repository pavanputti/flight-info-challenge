import {
  Component,
  computed,
  inject,
  signal,
  DestroyRef,
  HostListener,
  ElementRef,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FlightTrackingService,
  MockFlightTrackingService,
  FlightState,
  flightStates,
} from './flight-tracking';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Language } from './language';
import {
  Action,
  Pickup,
  available,
  change,
  details,
  held,
  initialPickups,
  readPickups,
  samples,
  stages,
  finished,
  replacements,
  updateFlight,
} from './demo-pickups';

function samePickup(a: Pickup | undefined, b: Pickup | undefined) {
  return (
    !!a &&
    !!b &&
    a.status === b.status &&
    a.stage === b.stage &&
    a.offsetMinutes === b.offsetMinutes &&
    a.missed === b.missed &&
    a.replacement === b.replacement &&
    a.alert?.reason === b.alert?.reason &&
    a.alert?.previous === b.alert?.previous
  );
}

const key = 'cala.transport-demo.v2';
// Preserve demo progress on same-tab route changes if storage is disabled.
let memory: Pickup[] | undefined;

@Component({
  imports: [RouterLink],
  providers: [
    MockFlightTrackingService,
    { provide: FlightTrackingService, useExisting: MockFlightTrackingService },
  ],
  templateUrl: './transport.html',
  styleUrl: './transport.scss',
})
export class Transport {
  readonly sound = signal(true);
  readonly blocked = signal(false);
  private readonly tone = viewChild<ElementRef<HTMLAudioElement>>('delayTone');

  toggleSound() {
    this.sound.update((enabled) => !enabled);
    this.blocked.set(false);
    if (this.sound()) this.playTone();
    else this.tone()?.nativeElement.pause();
  }

  playTone() {
    const audio = this.tone()?.nativeElement;
    if (!audio) return;
    audio.currentTime = 0;
    void audio.play().catch((error) => {
      if (error.name !== 'AbortError' && this.sound()) this.blocked.set(true);
    });
  }

  readonly events = flightStates;
  readonly simulation = inject(MockFlightTrackingService);
  readonly alertsOpen = signal(false);
  readonly later = signal<number | null>(null);
  readonly pending = computed(() => this.list().filter((item) => item.alert));
  readonly finished = finished;
  readonly lang = inject(Language);
  readonly t = this.lang.text;
  readonly driver =
    inject(ActivatedRoute).snapshot.routeConfig?.path === 'transport';
  readonly other = this.driver ? '/transport/guest' : '/transport';
  readonly localOnly = signal(false);
  readonly rows = signal(this.read());
  readonly selected = signal(
    Number(inject(ActivatedRoute).snapshot.queryParamMap.get('trip')) || 0,
  );
  readonly list = computed(() => this.rows().map(details));
  readonly current = computed(
    () => this.list()[this.selected()] ?? this.list()[0],
  );
  readonly canAdd = computed(() => this.rows().length < samples.length);
  readonly actions = computed(() =>
    available(this.current()).filter((a) => a !== 'advance'),
  );
  readonly held = held;
  listOriginal(i: number) {
    return samples[i].flight;
  }
  readonly message = signal('');
  readonly resetPending = signal(false);
  private channel?: BroadcastChannel;

  constructor() {
    if (!this.rows()[this.selected()]) this.selected.set(0);
    inject(FlightTrackingService)
      .updates$.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        const rows = this.localOnly() ? this.rows() : this.read();
        const next = updateFlight(rows, event);
        if (next === rows) {
          this.refresh();
          return;
        }
        this.persist(next);
        this.message.set(this.summary(event.tripId));
      });
    try {
      this.channel = new BroadcastChannel(key);
      this.channel.onmessage = () => this.refresh();
      inject(DestroyRef).onDestroy(() => this.channel?.close());
    } catch {
      /* The storage event also synchronizes browser tabs. */
    }
  }
  private read() {
    try {
      return readPickups(localStorage.getItem(key));
    } catch {
      this.localOnly.set(true);
      return memory ?? initialPickups();
    }
  }
  @HostListener('window:storage', ['$event'])
  storage(event: StorageEvent) {
    if (event.key === key || event.key === null) this.refresh();
  }
  private displayRows(rows: Pickup[]) {
    const previous = this.rows();
    this.rows.set(rows);
    if (!this.driver || !this.sound()) return;
    const newDelay = rows.some(
      (row, i) =>
        row.status === 'delayed' &&
        row.alert?.reason === 'flight' &&
        (previous[i]?.status !== 'delayed' ||
          previous[i].offsetMinutes !== row.offsetMinutes ||
          previous[i].replacement !== row.replacement),
    );
    if (newDelay) this.playTone();
  }

  private refresh() {
    if (this.localOnly()) return;
    const rows = this.read();
    const previous = this.rows();
    const i = rows.findIndex((row, index) => !samePickup(row, previous[index]));
    if (i < 0 && rows.length === previous.length) return;
    this.displayRows(rows);
    if (!rows[this.selected()]) this.selected.set(0);
    if (i === previous.length) this.selected.set(i);
    this.message.set(
      i < 0 ? this.t('Demo reset.', 'Demo reiniciada.') : this.summary(i),
    );
  }
  private summary(i: number) {
    const item = this.list()[i];
    return (
      item.name +
      ' · ' +
      item.flight +
      ' · ' +
      this.status(item) +
      ' · ' +
      this.progress(item)
    );
  }
  private persist(rows: Pickup[]) {
    this.displayRows(rows);
    memory = rows;
    try {
      localStorage.setItem(key, JSON.stringify(rows));
    } catch {
      this.localOnly.set(true);
      return;
    }
    this.channel?.postMessage('refresh');
  }
  reset() {
    this.later.set(null);
    this.alertsOpen.set(false);
    this.selected.set(0);
    this.persist(initialPickups());
    this.message.set(this.t('Demo reset.', 'Demo reiniciada.'));
    this.resetPending.set(false);
  }
  select(i: number) {
    this.selected.set(i);
    this.message.set('');
  }
  apply(action: Action, i = this.current().id) {
    const latest = this.localOnly() ? this.rows() : this.read();
    const before = this.rows()[i];
    if (action !== 'add' && !samePickup(latest[i], before)) {
      this.refresh();
      return;
    }
    const next = change(latest, i, action);
    if (next === latest) {
      this.refresh();
      return;
    }
    this.persist(next);
    if (action === 'ack') {
      this.message.set(this.t('Update acknowledged.', 'Aviso confirmado.'));
      return;
    }
    this.later.set(null);
    if (action === 'add') this.selected.set(next.length - 1);
    this.message.set(this.summary(this.selected()));
  }
  time(minutes: number | null) {
    if (minutes === null) return '—';
    const clock = (minutes + 1440) % 1440;
    return (
      this.lang.time(Math.floor(clock / 60) + ':' + (clock % 60)) +
      (minutes >= 1440 ? ' (+1)' : minutes < 0 ? ' (−1)' : '')
    );
  }
  status(row: Pickup) {
    if (row.missed) return this.t('Missed flight', 'Vuelo perdido');
    const n = Math.abs(row.offsetMinutes);
    return {
      scheduled: this.t('On time', 'A tiempo'),
      delayed: this.t(n + ' min late', n + ' min de retraso'),
      early: this.t(n + ' min early', n + ' min de adelanto'),
      landed: this.t('Landed', 'Aterrizó'),
      diverted: this.t('Diverted', 'Desviado'),
      cancelled: this.t('Cancelled', 'Cancelado'),
    }[row.status];
  }
  eventLabel(state: FlightState) {
    return {
      scheduled: this.t('On time', 'A tiempo'),
      delayed: this.t('45 min delay', 'Retraso de 45 min'),
      early: this.t('20 min early', '20 min de adelanto'),
      landed: this.t('Landed', 'Aterrizó'),
      diverted: this.t('Diverted', 'Desviado'),
      cancelled: this.t('Cancelled', 'Cancelado'),
    }[state];
  }
  alertTitle(row: Pickup) {
    if (row.alert?.reason === 'added')
      return this.t('New pickup', 'Nueva recogida');
    if (row.alert?.reason === 'replacement')
      return this.t('Replacement flight', 'Vuelo alternativo');
    return this.status(row);
  }
  progress(row: Pickup) {
    if (held(row)) return this.t('On hold', 'En pausa');
    return {
      waiting: this.t('Scheduled', 'Programado'),
      driving: this.t('Driver en route', 'En camino'),
      arrived: this.t('Driver at airport', 'En el aeropuerto'),
      picked: this.t('Guest picked up', 'Pasajero a bordo'),
      complete: this.t('At Cala', 'En Cala'),
    }[row.stage];
  }
  next(row: Pickup) {
    return [
      this.t('Start drive', 'Iniciar viaje'),
      this.t('Arrived at airport', 'Llegué al aeropuerto'),
      this.t('Guest picked up', 'Recogí al pasajero'),
      this.t('Dropped off at Cala', 'Llegamos a Cala'),
    ][stages.indexOf(row.stage)];
  }
  label(action: Action) {
    if (action === 'missed')
      return this.t('I missed my flight', 'Perdí mi vuelo');
    if (action === 'add')
      return this.t('Add sample itinerary', 'Añadir itinerario de ejemplo');
    const flight =
      replacements[this.current().replacement === 1 ? 1 : 0].flight;
    return (
      this.t('Use replacement flight ', 'Usar vuelo alternativo ') + flight
    );
  }
}
