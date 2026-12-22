import {
  Component,
  computed,
  inject,
  signal,
  afterNextRender,
  Injector,
  ElementRef,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Itineraries, Arrival, SortKey } from './itineraries';
import { Language } from './language';

@Component({
  selector: 'app-trip-list',
  imports: [RouterLink],
  templateUrl: './trip-list.html',
  styleUrl: './trip-list.scss',
})
export class TripList {
  readonly store = inject(Itineraries);
  readonly filters = this.store.filters;
  readonly lang = inject(Language);
  readonly t = this.lang.text;
  readonly pending = signal<Arrival | null>(null);
  readonly deleted = signal('');
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly columns = computed(
    () =>
      [
        { key: 'airline', label: this.t('Airline', 'Aerolínea') },
        { key: 'flightNumber', label: this.t('Flight no.', 'N.º de vuelo') },
        {
          key: 'arrivalDate',
          label: this.t('Arrival date', 'Fecha de llegada'),
        },
        {
          key: 'arrivalTime',
          label: this.t('Arrival time', 'Hora de llegada'),
        },
      ] as const,
  );
  readonly rows = computed(() => {
    const { search, date, time, key, descending } = this.filters();
    const query = search.toLowerCase().replace(/\s/g, '');
    const compare = new Intl.Collator(this.t('en', 'es'), {
      numeric: true,
      sensitivity: 'base',
    });
    return this.store
      .list()
      .filter(
        (row) =>
          (!date || row.arrivalDate === date) &&
          (!time || row.arrivalTime === time) &&
          [row.airline, row.flightNumber].some((value) =>
            value.toLowerCase().replace(/\s/g, '').includes(query),
          ),
      )
      .sort((a, b) => {
        const order =
          compare.compare(a[key], b[key]) ||
          (key === 'arrivalDate'
            ? a.arrivalTime.localeCompare(b.arrivalTime)
            : 0);
        return descending ? -order : order;
      });
  });
  sort(key: SortKey) {
    this.filters.update((f) => ({
      ...f,
      key,
      descending: f.key === key && !f.descending,
    }));
  }
  filter(field: 'search' | 'date' | 'time', value: string) {
    this.filters.update((f) => ({ ...f, [field]: value }));
    this.deleted.set('');
  }
  ask(row: Arrival, dialog: HTMLDialogElement) {
    this.pending.set(row);
    afterNextRender(() => dialog.showModal(), { injector: this.injector });
  }
  confirm(dialog: HTMLDialogElement) {
    const row = this.pending();
    if (!row) return;
    dialog.close();
    this.store.remove(row.id);
    this.deleted.set(row.flightNumber);
    afterNextRender(
      () =>
        this.host.nativeElement.querySelector<HTMLElement>('#result')?.focus(),
      { injector: this.injector },
    );
  }
}
