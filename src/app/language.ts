import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Language {
  readonly es = signal(false);
  constructor() {
    try {
      this.es.set(localStorage.getItem('cala.language') === 'es');
    } catch {}
    document.documentElement.lang = this.es() ? 'es' : 'en';
  }
  set(spanish: boolean) {
    this.es.set(spanish);
    const lang = spanish ? 'es' : 'en';
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('cala.language', lang);
    } catch {}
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
