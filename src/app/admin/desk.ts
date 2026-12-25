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
import { dateInCancun } from './manifest';
import { Reservation, Change, Row, project } from './reservations';
@Injectable({ providedIn: 'root' })
export class Desk {
  private http = inject(HttpClient);
  now = signal(Date.now());
  today = computed(() => dateInCancun(new Date(this.now())));
  data = signal<Reservation[] | null>(null);
  failed = signal(false);
  private changes = signal<Change[]>([]);
  private get key() {
    return 'monster.demo.events.' + this.today();
  }
  rows = computed(() =>
    project(this.data() || [], this.today(), this.changes()),
  );
  constructor() {
    this.restore();
    this.load();
    fromEvent<StorageEvent>(window, 'storage')
      .pipe(takeUntilDestroyed())
      .subscribe((e) => {
        if (!e.key || e.key === this.key) this.restore();
      });
    const tick = () => {
      const old = this.today();
      this.now.set(Date.now());
      if (old !== this.today()) this.restore();
    };
    const id = setInterval(tick, 60000);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
    fromEvent(document, 'visibilitychange')
      .pipe(takeUntilDestroyed())
      .subscribe(tick);
  }
  load() {
    this.failed.set(false);
    this.http.get<Reservation[]>('/dummy.json').subscribe({
      next: (data) => {
        if (
          Array.isArray(data) &&
          data.length &&
          data.every(
            (r) => r?.id && r.name && r.resort && Number.isInteger(r.day),
          )
        )
          this.data.set(data);
        else this.failed.set(true);
      },
      error: () => this.failed.set(true),
    });
  }
  private restore() {
    try {
      const events = JSON.parse(localStorage.getItem(this.key) || '[]');
      this.changes.set(
        Array.isArray(events)
          ? events.filter((e) => e?.id && Number.isFinite(e.at))
          : [],
      );
    } catch {
      this.changes.set([]);
    }
  }
  private save(events: Change[]) {
    this.changes.set(events);
    try {
      localStorage.setItem(this.key, JSON.stringify(events));
    } catch {}
  }
  apply(row: Row) {
    const fresh = this.rows().find((r) => r.id === row.id);
    if (!fresh?.action || fresh.action !== row.action) return;
    this.save([
      { id: row.id, action: fresh.action, at: Date.now() },
      ...this.changes(),
    ]);
  }
  reset() {
    this.save([]);
  }
}
