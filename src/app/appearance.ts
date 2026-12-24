import { Injectable, signal } from '@angular/core';

export type Theme = 'system' | 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class Appearance {
  readonly choice = signal<Theme>('system');

  constructor() {
    try {
      this.apply(localStorage.getItem('cala.theme'));
    } catch {
      this.apply(null);
    }
  }

  apply(value: string | null) {
    const theme = value === 'light' || value === 'dark' ? value : 'system';
    this.choice.set(theme);
    document.documentElement.dataset['theme'] = theme;
  }

  select(theme: Theme) {
    this.apply(theme);
    try {
      localStorage.setItem('cala.theme', theme);
    } catch {
      // The current tab still works when browser storage is disabled.
    }
  }
}
