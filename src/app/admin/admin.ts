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
import { NgTemplateOutlet } from '@angular/common';
import { Language } from '../language';
import { Session } from '../session';
import { Desk } from './desk';
import { includesText, relativeDate } from './manifest';
import { Row, matches } from './reservations';
import { Mochi } from '../mochi';

@Component({
  imports: [RouterLink, NgTemplateOutlet, Mochi],
  templateUrl: './admin.html',
  styleUrls: ['./admin.scss', './admin-dialog.scss'],
})
export class Admin {
  session = inject(Session);
  lang = inject(Language);
  t = this.lang.text;
  desk = inject(Desk);
  private route = inject(ActivatedRoute).snapshot;
  page = this.route.url[1].path;
  rows = this.desk.rows;
  filter = signal<string>(this.route.queryParams['filter'] || 'all');
  resort = signal<string>(this.route.queryParams['resort'] || '');
  term = signal('');
  date = signal('');
  event = signal('');
  order = signal<'name' | 'resort' | 'date' | 'status'>('date');
  reverse = signal(false);
  selected = signal('');
  current = computed(() => this.rows().find((r) => r.id === this.selected()));
  drawer = viewChild.required<ElementRef<HTMLDialogElement>>('drawer');
  cd = inject(ChangeDetectorRef);
  labels = computed<Record<string, string>>(() => {
    const t = this.t;
    return {
      dashboard: t('Welcome, Admin!', '¡Hola, Admin!'),
      reservations: t('Reservations', 'Reservas'),
      partners: t('Resort Partners', 'Hoteles asociados'),
      activity: t('Activity Log', 'Registro de actividad'),
      profile: t('Admin profile', 'Perfil de administración'),
      all: t('All reservations', 'Todas las reservas'),
      received: t('Flight details received', 'Datos recibidos'),
      missing: t('Awaiting details', 'Faltan datos'),
      failed: t('Delivery failed', 'Error de entrega'),
      delivered: t('Delivered', 'Entregado'),
      ready: t('Ready to forward', 'Listo para enviar'),
      today: t('Today', 'Hoy'),
      tomorrow: t('Tomorrow', 'Mañana'),
      week: t('Next 7 days', 'Próximos 7 días'),
      soon: t('Within 48 hours', 'Próximas 48 horas'),
      reminders: t('Needs reminder', 'Requiere recordatorio'),
      name: t('Guest', 'Huésped'),
      resort: t('Resort', 'Hotel'),
      date: t('Arrival', 'Llegada'),
      status: t('Delivery status', 'Estado del envío'),
      reminder: t('Send reminder', 'Enviar recordatorio'),
      forward: t('Forward to resort', 'Enviar al hotel'),
      retry: t('Retry delivery', 'Reintentar envío'),
      invited: t('Invitation sent', 'Invitación enviada'),
      reminded: t('Reminder sent', 'Recordatorio enviado'),
      retried: t('Retry successful', 'Reintento exitoso'),
      empty: t('No matching records', 'Sin resultados'),
      demo: t('Simulated', 'Simulación'),
    };
  });
  keys = ['all', 'received', 'missing', 'failed'];
  filters = [
    'all',
    'today',
    'tomorrow',
    'week',
    'soon',
    'received',
    'missing',
    'failed',
    'ready',
    'delivered',
    'reminders',
  ];
  partners = ['Cala Resort', 'Azure Resort', 'Palma Resort'];
  locations = [
    'Cancún, México',
    'Punta Cana, República Dominicana',
    'Montego Bay, Jamaica',
  ];
  match = (r: Row, k: string) => matches(r, k, this.desk.now());
  count(key: string, resort = '') {
    return this.rows().filter(
      (r) => (!resort || r.resort === resort) && this.match(r, key),
    ).length;
  }
  attention = computed(() =>
    this.rows().filter(
      (r) =>
        r.status === 'failed' ||
        (r.status === 'missing' && this.match(r, 'soon')) ||
        r.action === 'reminder',
    ),
  );
  upcoming = computed(() =>
    this.rows()
      .filter((r) => r.day >= 0)
      .slice(0, 6),
  );
  fits(r: Row) {
    return (
      (!this.resort() || r.resort === this.resort()) &&
      [r.name, r.email, r.id, r.flight || ''].some((x) =>
        includesText(x, this.term()),
      )
    );
  }
  filtered = computed(() =>
    this.rows()
      .filter((r) => this.fits(r) && this.match(r, this.filter()))
      .sort(
        (a, b) =>
          a[this.order()].localeCompare(b[this.order()]) *
          (this.reverse() ? -1 : 1),
      ),
  );
  log = computed(() =>
    this.rows()
      .flatMap((row, i) => {
        const base = relativeDate(this.desk.today(), -1);
        const steps = ['invited'];
        if (row.status !== 'missing') steps.push('received');
        if (row.events[0]?.action === 'retry' || row.status === 'failed')
          steps.push('failed');
        else if (row.status === 'delivered' && !row.events.length)
          steps.push('delivered');
        return [
          ...row.events.map((e) => ({
            row,
            kind:
              e.action === 'retry'
                ? 'retried'
                : e.action === 'reminder'
                  ? 'reminded'
                  : 'delivered',
            at: e.at,
          })),
          ...steps.map((kind, j) => ({
            row,
            kind,
            at:
              Date.parse(base + 'T18:00:00-05:00') -
              i * 600000 +
              j * 60000 -
              Math.max(0, -row.day) * 86400000,
          })),
        ];
      })
      .sort((a, b) => b.at - a.at),
  );
  history = computed(() =>
    this.log().filter((e) => e.row.id === this.selected()),
  );
  entries = computed(() =>
    this.log().filter(
      (e) =>
        this.fits(e.row) &&
        (!this.event() || this.event() === e.kind) &&
        (!this.date() ||
          this.date() === new Date(e.at - 18000000).toISOString().slice(0, 10)),
    ),
  );
  stamp(at: number) {
    const iso = new Date(at - 18000000).toISOString();
    return (
      this.lang.date(iso.slice(0, 10)) +
      ' · ' +
      this.lang.time(iso.slice(11, 16))
    );
  }
  resetFilters() {
    this.filter.set('all');
    this.resort.set('');
    this.date.set('');
    this.event.set('');
    this.term.set('');
  }
  show(r: Row) {
    this.selected.set(r.id);
    this.cd.detectChanges();
    const el = this.drawer().nativeElement;
    el.showModal();
    el.scrollTop = 0;
  }
  question = signal('');
  query = signal('');
  questions = computed(() => {
    const t = this.t;
    return [
      ['today', t('Who is arriving today?', '¿Quién llega hoy?')],
      ['tomorrow', t('Who is arriving tomorrow?', '¿Quién llega mañana?')],
      [
        'missing',
        t(
          'Who hasn’t submitted flight details?',
          '¿Quién no ha enviado los datos?',
        ),
      ],
      [
        'reminders',
        t('Who needs a reminder?', '¿Quién necesita un recordatorio?'),
      ],
      ['failed', t('Show failed deliveries', 'Ver envíos fallidos')],
      ['name', t('Find a guest by name', 'Buscar por nombre')],
      ['id', t('Find a reservation by ID', 'Buscar por código de reserva')],
      ['resort', t('Find reservations by resort', 'Buscar por hotel')],
      [
        'soon',
        t(
          'Who arrives within 48 hours?',
          '¿Quién llega en las próximas 48 horas?',
        ),
      ],
    ];
  });
  lookup = computed(() => ['name', 'id', 'resort'].includes(this.question()));
  prompt = computed(
    () => this.questions().find((q) => q[0] === this.question())?.[1],
  );
  results = computed(() =>
    this.rows().filter((r) => {
      const k = this.question();
      return this.lookup()
        ? !!this.query().trim() &&
            includesText(
              k === 'id' ? r.id : k === 'resort' ? r.resort : r.name,
              this.query(),
            )
        : this.match(r, k);
    }),
  );
  chatBody = viewChild.required<ElementRef<HTMLElement>>('chatBody');
  ask(key: string) {
    this.question.set(key);
    this.query.set('');
    this.cd.detectChanges();
    this.chatBody()
      .nativeElement.querySelector<HTMLElement>('input, #welcome')
      ?.focus();
  }
}
