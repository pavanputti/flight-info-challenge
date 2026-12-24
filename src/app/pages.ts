import { ProfileName } from './profile-name';
import { SignInMethods } from './sign-in-methods';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Session } from './session';
import { Language } from './language';

@Component({
  selector: 'app-page',
  imports: [RouterLink, SignInMethods, ProfileName],
  templateUrl: './pages.html',
  styles: `
    .hero {
      position: relative;
      isolation: isolate;
      background: #082e29;
      color: white;
      min-height: clamp(400px, 59vh, 670px);
      display: flex;
      align-items: center;
      padding: 6%;
    }
    .hero video,
    .hero::before {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
    .hero video {
      object-fit: cover;
      object-position: center 85%;
      z-index: -2;
    }
    .hero::before {
      content: '';
      z-index: -1;
      background: linear-gradient(
        90deg,
        #052a26e6,
        #052a26a8 42%,
        transparent 88%
      );
    }
    .motion {
      position: absolute;
      right: 18px;
      bottom: 18px;
      width: 44px;
      display: grid;
      place-items: center;
      border-radius: 50%;
      border: 1px solid #ffffffbf;
      background: #082e29cf;
      color: white;
    }
    .motion:hover {
      background: #082e29;
    }
    .motion:focus-visible {
      outline: 3px solid white;
      box-shadow: 0 0 0 7px #082e29;
    }
    .hero div {
      max-width: 460px;
    }
    .hero h1 {
      overflow-wrap: anywhere;
      font-size: clamp(44px, 5.4vw, 78px);
      letter-spacing: -0.045em;
    }
    .hero p {
      color: white;
      font-size: 18px;
      max-width: 360px;
    }
    .primary {
      width: auto;
      display: inline-block;
      margin-top: 6px;
      text-decoration: none;
    }
    .hero .primary {
      background: #fff;
      color: #163d34;
    }
    .primary:hover {
      box-shadow: 0 0 0 3px #b7ba96;
    }
    article {
      background: var(--surface);
      max-width: 780px;
      margin: auto;
      padding: clamp(22px, 5vw, 65px);
      overflow-wrap: anywhere;
    }
    h2 {
      font: 26px Georgia;
      margin: 32px 0 8px;
    }
    a:not(.primary) {
      color: var(--accent);
    }
    details,
    dt {
      border-top: 1px solid var(--line);
      padding: 18px 0;
    }
    dt {
      padding-bottom: 3px;
      color: var(--muted);
      font-size: 14px;
    }
    dd {
      margin: 0 0 16px;
    }
    summary {
      cursor: pointer;
      font-weight: 600;
    }
    details p {
      margin-bottom: 0;
    }
    @media (max-width: 520px) {
      .hero {
        align-items: flex-start;
        padding-bottom: 118px;
      }
    }
    @media (max-width: 960px) {
      .hero::before {
        background: linear-gradient(
          100deg,
          #052a26e0,
          #052a26a8 70%,
          #052a2640
        );
      }
    }
  `,
})
export class Page {
  readonly page = inject(ActivatedRoute).snapshot.routeConfig?.path;
  readonly session = inject(Session);
  readonly layout = signal('wide');
  readonly playing = signal(false);
  readonly failed = signal(false);
  readonly autoplay = signal(false);

  constructor() {
    if (this.page !== '') return;
    const narrow = window.matchMedia('(max-width: 520px)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const setLayout = () => {
      this.layout.set(narrow.matches ? 'tall' : 'wide');
      this.failed.set(false);
    };
    setLayout();
    this.autoplay.set(!reduced.matches);
    narrow.addEventListener('change', setLayout);
    inject(DestroyRef).onDestroy(() =>
      narrow.removeEventListener('change', setLayout),
    );
  }

  toggleVideo(video: HTMLVideoElement) {
    if (!video.paused) {
      video.pause();
      this.autoplay.set(false);
      return;
    }
    void video.play().catch(() => this.playing.set(false));
  }

  readonly lang = inject(Language);
  readonly t = this.lang.text;
}
