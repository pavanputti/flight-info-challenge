import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Language {
  readonly es = signal(false);
  private readonly key = 'cala.language';

  constructor() {
    this.restore();
  }

  restore() {
    try {
      this.apply(localStorage.getItem(this.key) === 'es');
    } catch {
      this.apply(this.es());
    }
  }

  sync(event: StorageEvent) {
    // Read the latest choice without echoing the change to other tabs.
    if (event.key === this.key || event.key === null) this.restore();
  }

  private apply(spanish: boolean) {
    this.es.set(spanish);
    document.documentElement.lang = spanish ? 'es' : 'en';
  }

  set(spanish: boolean) {
    this.apply(spanish);
    try {
      localStorage.setItem(this.key, spanish ? 'es' : 'en');
    } catch {
      // Language switching still works in this tab without storage.
    }
  }

  text = (english: string, spanish: string) => (this.es() ? spanish : english);
  time(value: string) {
    const [h, m] = value.split(':').map(Number);
    return new Intl.DateTimeFormat(this.es() ? 'es-ES' : 'en-US', {
      hour: 'numeric',
      hour12: true,
      minute: '2-digit',
      timeZone: 'UTC',
    }).format(Date.UTC(2000, 0, 1, h, m));
  }
  date(value: string) {
    return new Intl.DateTimeFormat(this.es() ? 'es-ES' : 'en-US', {
      dateStyle: 'long',
    }).format(new Date(value + 'T12:00:00'));
  }
}
