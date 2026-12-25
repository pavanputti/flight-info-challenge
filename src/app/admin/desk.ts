import {
  Injectable,
  computed,
  signal,
  inject,
  DestroyRef,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { fromEvent } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Manifest, Row, Simulation, arrivals, dateInCancun } from './manifest';

@Injectable({ providedIn: 'root' })
export class Desk {
  private http = inject(HttpClient);
  private todayKey = signal(dateInCancun());
  readonly today = this.todayKey.asReadonly();
  readonly data = signal<Manifest | null>(null);
  readonly failed = signal(false);
  private readonly changes = signal<Record<string, Simulation>>({});
  private get key() {
    return 'cala.demo.desk.' + this.today();
  }
  readonly rows = computed(() => {
    const data = this.data();
    return data ? arrivals(data, this.today(), this.changes()) : [];
  });
  constructor() {
    this.restore();
    this.load();
    fromEvent<StorageEvent>(window, 'storage')
      .pipe(takeUntilDestroyed())
      .subscribe((e) => {
        if (!e.key || e.key === this.key) this.restore();
      });
    const refresh = () => {
      const now = dateInCancun();
      if (now !== this.today()) {
        this.todayKey.set(now);
        this.restore();
      }
    };
    const timer = window.setInterval(refresh, 60000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    fromEvent(document, 'visibilitychange')
      .pipe(takeUntilDestroyed())
      .subscribe(refresh);
  }
  load() {
    this.failed.set(false);
    this.http.get<Manifest>('/dummy.json').subscribe({
      next: (data) => {
        if (
          !Array.isArray(data?.guests) ||
          !Array.isArray(data?.trips) ||
          !data.trips.every(
            (t) =>
              data.guests.some((g) => g.id === t.guest) &&
              typeof t.time === 'string',
          )
        ) {
          this.failed.set(true);
          return;
        }
        this.data.set(data);
      },
      error: () => this.failed.set(true),
    });
  }
  private restore() {
    try {
      this.changes.set(
        JSON.parse(localStorage.getItem(this.key) || '{}') ?? {},
      );
    } catch {
      this.changes.set({});
    }
  }
  change(row: Row, patch: Partial<Simulation>) {
    const { status, driver, stage } = row;
    this.changes.update((old) => ({
      ...old,
      [row.id]: { status, driver, stage, ...patch, changed: Date.now() },
    }));
    try {
      localStorage.setItem(this.key, JSON.stringify(this.changes()));
    } catch {}
  }
  reset() {
    this.changes.set({});
    try {
      localStorage.removeItem(this.key);
    } catch {}
  }
}
