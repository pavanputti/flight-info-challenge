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
  home = false;
  menu = '';
  constructor() {
    const injector = inject(Injector);
    const host = inject(ElementRef<HTMLElement>);
    void this.session.authenticated();
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((e) => {
        if (e instanceof NavigationEnd) {
          this.home = e.urlAfterRedirects.split(/[?#]/)[0] === '/';
          this.menu = '';
          window.scrollTo(0, 0);
          if (e.urlAfterRedirects !== '/flight') {
            afterNextRender(
              () =>
                host.nativeElement
                  .querySelector('main')
                  ?.focus({ preventScroll: true }),
              { injector },
            );
          }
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
