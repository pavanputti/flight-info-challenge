import { NgTemplateOutlet } from '@angular/common';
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
  imports: [RouterLink, NgTemplateOutlet],
  templateUrl: './trip-list.html',
  styleUrl: './trip-list.scss',
})
export class TripList {
  readonly store = inject(Itineraries);
  readonly sorting = this.store.sorting;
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
    const { key, descending } = this.sorting();
    const compare = new Intl.Collator(this.t('en', 'es'), {
      numeric: true,
      sensitivity: 'base',
    });
    return this.store
      .list()
      .slice()
      .sort((a, b) => {
        const order =
          compare.compare(a[key], b[key]) ||
          (key === 'arrivalDate'
            ? a.arrivalTime.localeCompare(b.arrivalTime)
            : 0);
        return descending ? -order : order;
      });
  });
  chooseSort(value: string) {
    const [key, order] = value.split(':');
    const column = this.columns().find((c) => c.key === key);
    if (column)
      this.sorting.set({ key: column.key, descending: order === 'desc' });
  }
  sort(key: SortKey) {
    this.sorting.update((f) => ({
      ...f,
      key,
      descending: f.key === key && !f.descending,
    }));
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
