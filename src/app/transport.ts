import {
  Component,
  computed,
  inject,
  signal,
  DestroyRef,
  HostListener,
} from '@angular/core';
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
} from './demo-pickups';

const key = 'cala.transport-demo.v1';
// Preserve demo progress on same-tab route changes if storage is disabled.
let memory: Pickup[] | undefined;

@Component({
  imports: [RouterLink],
  templateUrl: './transport.html',
  styleUrl: './transport.scss',
})
export class Transport {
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
  private refresh() {
    if (this.localOnly()) return;
    const rows = this.read();
    const previous = this.rows();
    const i = rows.findIndex(
      (row, index) =>
        row.scenario !== previous[index]?.scenario ||
        row.stage !== previous[index]?.stage,
    );
    if (i < 0 && rows.length === previous.length) return;
    this.rows.set(rows);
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
    this.rows.set(rows);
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
    this.selected.set(0);
    this.persist(initialPickups());
    this.message.set(this.t('Demo reset.', 'Demo reiniciada.'));
    this.resetPending.set(false);
  }
  select(i: number) {
    this.selected.set(i);
    this.message.set('');
  }
  apply(action: Action) {
    const i = this.current().id;
    const latest = this.localOnly() ? this.rows() : this.read();
    const before = this.rows()[i];
    if (
      action !== 'add' &&
      (latest[i]?.scenario !== before.scenario ||
        latest[i]?.stage !== before.stage)
    ) {
      this.refresh();
      return;
    }
    const next = change(latest, i, action);
    if (next === latest) {
      this.refresh();
      return;
    }
    this.persist(next);
    if (action === 'add') this.selected.set(next.length - 1);
    this.message.set(this.summary(this.selected()));
  }
  time(minutes: number | null) {
    if (minutes === null) return '—';
    return this.lang.time(Math.floor(minutes / 60) + ':' + (minutes % 60));
  }
  status(row: Pickup) {
    return {
      scheduled: this.t('On time', 'A tiempo'),
      delayed: this.t('45 min late', '45 min de retraso'),
      cancelled: this.t('Cancelled', 'Cancelado'),
      missed: this.t('Missed connection', 'Conexión perdida'),
      rebooked: this.t('Rebooked', 'Nuevo vuelo'),
    }[row.scenario];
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
    return {
      scheduled: this.t('Restore original time', 'Restaurar horario'),
      delayed: this.t('Simulate 45 min delay', 'Simular 45 min de retraso'),
      missed: this.t('I missed my connection', 'Perdí mi conexión'),
      cancelled: this.t('Simulate cancellation', 'Simular cancelación'),
      rebooked: this.t(
        'Use replacement flight DL 618',
        'Usar vuelo alternativo DL 618',
      ),
      add: this.t('Add sample itinerary', 'Añadir itinerario de ejemplo'),
      advance: '',
    }[action];
  }
}
