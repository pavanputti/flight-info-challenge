import {
  Component,
  computed,
  inject,
  signal,
  viewChild,
  ElementRef,
  ChangeDetectorRef,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { NgTemplateOutlet } from '@angular/common';
import { Language } from '../language';
import { Session } from '../session';
import { Desk } from './desk';
import { Row, includesText, matches, total } from './manifest';
import { Mochi } from '../mochi';

type Sort =
  | 'name'
  | 'airline'
  | 'flight'
  | 'sortTime'
  | 'count'
  | 'status'
  | 'pickup'
  | 'driver';
@Component({
  imports: [RouterLink, NgTemplateOutlet, Mochi],
  templateUrl: './admin.html',
  styleUrls: ['./admin.scss', './admin-dialog.scss'],
})
export class Admin {
  readonly session = inject(Session);
  readonly lang = inject(Language);
  readonly t = this.lang.text;
  readonly desk = inject(Desk);
  private route = inject(ActivatedRoute);
  private params = toSignal(this.route.paramMap, { requireSync: true });
  readonly page = this.route.snapshot.url[1].path;
  readonly transport = this.page === 'transportation';
  readonly rows = this.desk.rows;
  readonly period = signal(
    this.route.snapshot.queryParamMap.get('filter') ||
      (this.transport ? 'today' : 'all'),
  );
  readonly term = signal('');
  readonly tab = signal('overview');
  readonly order = signal<Sort>('sortTime');
  readonly reverse = signal(false);
  readonly selected = signal('');
  readonly current = computed(() =>
    this.rows().find((r) => r.id === this.selected()),
  );
  readonly drawer = viewChild.required<ElementRef<HTMLDialogElement>>('drawer');
  private cd = inject(ChangeDetectorRef);
  readonly labels = computed<Record<string, string>>(() => ({
    dashboard: this.t('Dashboard', 'Panel'),
    arrivals: this.t('Arrivals', 'Llegadas'),
    guests: this.t('Guests', 'Huéspedes'),
    transportation: this.t('Transportation', 'Transporte'),
    profile: this.t('Admin profile', 'Perfil de administración'),
    today: this.t('Today', 'Hoy'),
    tomorrow: this.t('Tomorrow', 'Mañana'),
    week: this.t('Next 7 days', 'Próximos 7 días'),
    all: this.t('All arrivals', 'Todas las llegadas'),
    people: this.t('Guests expected today', 'Huéspedes previstos hoy'),
    delayed: this.t('Delayed', 'Con retraso'),
    pending: this.t('Pending', 'Pendiente'),
    scheduled: this.t('On time', 'A tiempo'),
    missed: this.t('Missed', 'Perdido'),
    landed: this.t('Landed', 'Aterrizó'),
    hold: this.t('On hold', 'En pausa'),
    assigned: this.t('Assigned', 'Asignado'),
    driving: this.t('En route', 'En camino'),
    arrived: this.t('At airport', 'En aeropuerto'),
    picked: this.t('Picked up', 'Recogido'),
    complete: this.t('Completed', 'Completado'),
    overview: this.t('Overview', 'Resumen'),
    upcoming: this.t('Upcoming itineraries', 'Próximos itinerarios'),
    past: this.t('Past itineraries', 'Itinerarios anteriores'),
    name: this.t('Guest', 'Huésped'),
    airline: this.t('Airline', 'Aerolínea'),
    flight: this.t('Flight', 'Vuelo'),
    sortTime: this.t('Arrival', 'Llegada'),
    count: this.t('Party', 'Personas'),
    status: this.t('Flight status', 'Estado del vuelo'),
    pickup: this.t('Pickup', 'Recogida'),
    driver: this.t('Driver', 'Conductor'),
  }));
  readonly metrics = computed(() =>
    [
      ['today', this.t('Arrivals today', 'Llegadas hoy')],
      ['people', this.labels()['people']],
      ['delayed', this.t('Delayed flights', 'Vuelos con retraso')],
      ['pending', this.t('Pending pickups', 'Recogidas pendientes')],
    ].map(([key, label]) => ({
      key,
      label,
      value:
        key === 'people'
          ? total(this.rows())
          : this.rows().filter((r) => matches(r, key)).length,
    })),
  );
  readonly attention = computed(() =>
    this.rows().filter(
      (r) => r.pending || r.status === 'missed' || r.status === 'delayed',
    ),
  );
  readonly upcoming = computed(() =>
    this.rows()
      .filter((r) => r.day >= 0 && ['scheduled', 'delayed'].includes(r.status))
      .slice(0, 5),
  );
  readonly recent = computed(() =>
    this.rows()
      .filter((r) => r.changed || (r.day === 0 && r.status !== 'scheduled'))
      .sort(
        (a, b) => b.changed - a.changed || b.sortTime.localeCompare(a.sortTime),
      )
      .slice(0, 4),
  );
  readonly columns: Sort[] = this.transport
    ? ['name', 'flight', 'sortTime', 'driver', 'status', 'pickup']
    : ['name', 'airline', 'flight', 'sortTime', 'count', 'status', 'pickup'];
  readonly filtered = computed(() => {
    const key = this.order(),
      sign = this.reverse() ? -1 : 1;
    return this.rows()
      .filter(
        (r) =>
          matches(r, this.period()) &&
          [r.name, r.person.email, r.flight].some((v) =>
            includesText(v, this.term()),
          ),
      )
      .sort(
        (a, b) =>
          sign *
          String(a[key]).localeCompare(String(b[key]), undefined, {
            numeric: true,
          }),
      );
  });
  readonly guests = computed(
    () =>
      this.desk.data()?.guests.map((person) => {
        const trips = this.rows().filter((r) => r.guest === person.id);
        const upcoming = trips.filter(
          (r) => r.day >= 0 && ['scheduled', 'delayed'].includes(r.status),
        );
        const past = trips.filter((r) => !upcoming.includes(r)).reverse();
        return {
          ...person,
          trips,
          upcoming,
          past,
          next: upcoming[0],
          last: past.find((r) => r.status === 'landed'),
        };
      }) ?? [],
  );
  readonly guest = computed(() =>
    this.guests().find((g) => g.id === this.params().get('id')),
  );
  readonly guestId = computed(() => this.params().get('id'));
  readonly directory = computed(() =>
    this.guests().filter(
      (g) =>
        includesText(g.name, this.term()) || includesText(g.email, this.term()),
    ),
  );
  sort(key: Sort) {
    this.reverse.set(this.order() === key && !this.reverse());
    this.order.set(key);
  }
  clear() {
    this.period.set('all');
    this.term.set('');
    this.order.set('sortTime');
    this.reverse.set(false);
  }
  show(r: Row) {
    this.selected.set(r.id);
    this.cd.detectChanges();
    const dialog = this.drawer().nativeElement;
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  readonly questions = computed(() => [
    ['today', this.t('Who is arriving today?', '¿Quién llega hoy?')],
    ['tomorrow', this.t('Who is arriving tomorrow?', '¿Quién llega mañana?')],
    [
      'date',
      this.t('Find guests by arrival date', 'Buscar por fecha de llegada'),
    ],
    ['name', this.t('Find a guest by name', 'Buscar por nombre')],
    [
      'flight',
      this.t('Find a guest by flight number', 'Buscar por número de vuelo'),
    ],
    ['delayed', this.t('Show delayed flights', 'Ver vuelos con retraso')],
    ['pending', this.t('Show pending pickups', 'Ver recogidas pendientes')],
    [
      'requests',
      this.t('Show guests with special requests', 'Ver solicitudes especiales'),
    ],
    [
      'people',
      this.t(
        'How many guests are arriving today?',
        '¿Cuántos huéspedes llegan hoy?',
      ),
    ],
  ]);
  readonly question = signal('');
  readonly query = signal('');
  readonly prompt = computed(
    () => this.questions().find((q) => q[0] === this.question())?.[1],
  );
  readonly lookup = computed(() =>
    ['name', 'flight', 'date'].includes(this.question()),
  );
  readonly results = computed(() =>
    this.rows().filter((row) => {
      const key = this.question();
      if (key === 'date') return row.date === this.query();
      if (key === 'name' || key === 'flight')
        return !!this.query().trim() && includesText(row[key], this.query());
      if (key === 'today' || key === 'tomorrow') return row.status !== 'missed' && matches(row, key);
      return matches(row, key);
    }),
  );
  readonly passengers = computed(() => total(this.rows()));
  ask(key: string) {
    this.question.set(key);
    this.query.set('');
    this.cd.detectChanges();
    this.chatBody()
      .nativeElement.querySelector<HTMLElement>('input, #welcome')
      ?.focus();
  }
  readonly chatBody = viewChild.required<ElementRef<HTMLElement>>('chatBody');
}
