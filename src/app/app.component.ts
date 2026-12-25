import { Appearance } from './appearance';
import { Mochi } from './mochi';
import {
  Component,
  HostListener,
  inject,
  Injector,
  afterNextRender,
  ElementRef,
} from '@angular/core';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Session } from './session';
import { Language } from './language';

@Component({
  selector: 'app-root',
  imports: [Mochi, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  readonly session = inject(Session);
  readonly lang = inject(Language);
  readonly t = this.lang.text;
  readonly appearance = inject(Appearance);
  readonly themes = ['system', 'light', 'dark'] as const;
  menu = '';

  @HostListener('window:storage', ['$event'])
  syncPreferences(event: StorageEvent) {
    this.lang.sync(event);
    if (event.key === 'cala.theme' || event.key === null) {
      this.appearance.apply(event.newValue);
    }
  }

  @HostListener('window:pageshow', ['$event'])
  onPageShow(event: PageTransitionEvent) {
    if (event.persisted) this.lang.restore();
  }

  constructor() {
    const injector = inject(Injector);
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    void this.session.authenticated();
    let initialLoad = true;
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((e) => {
        if (e instanceof NavigationEnd) {
          this.menu = '';
          if (initialLoad) {
            initialLoad = false;
            return;
          }
          window.scrollTo(0, 0);
          afterNextRender(() => {
            const main = host.nativeElement.querySelector('main');
            const target = main?.querySelector<HTMLElement>('#entry-title') ?? main;
            target?.focus({ preventScroll: true });
          }, { injector });
        }
      });
  }
  toggle(key: string) {
    this.menu = this.menu === key ? '' : key;
  }
  @HostListener('document:keydown.escape')
  close() {
    if (this.menu) document.getElementById(this.menu)?.focus();
    this.menu = '';
  }
  @HostListener('document:click', ['$event'])
  @HostListener('document:focusin', ['$event'])
  outside(event: Event) {
    if (!(event.target as Element)?.closest?.('.dropdown')) this.menu = '';
  }
}
