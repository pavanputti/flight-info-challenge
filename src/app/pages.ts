import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Session } from './session';
import { Language } from './language';
import { Itineraries } from './itineraries';

@Component({
  selector: 'app-page',
  imports: [RouterLink],
  templateUrl: './pages.html',
  styles: `
    .hero {
      background:
        linear-gradient(90deg, #082e29cd, transparent 95%),
        url('/cala.jpg') center 72% / cover;
      color: white;
      min-height: clamp(400px, 59vh, 670px);
      display: flex;
      align-items: center;
      padding: 6%;
    }
    .hero div {
      max-width: 460px;
    }
    .hero h1 {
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
      background: white;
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
      color: #19584a;
    }
    ul {
      list-style: none;
      padding: 0;
    }
    li,
    details,
    dt {
      border-top: 1px solid #d4ddd7;
      padding: 18px 0;
    }
    li {
      display: grid;
      gap: 4px;
    }
    li strong {
      font-size: 19px;
    }
    dt {
      padding-bottom: 3px;
      color: #53665e;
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
    @media (max-width: 620px) {
      .hero {
        background-image:
          linear-gradient(#082e2960, #082e29a6), url('/cala.jpg');
        background-position: 20% center;
      }
    }
  `,
})
export class Page {
  readonly page = inject(ActivatedRoute).snapshot.routeConfig?.path;
  readonly session = inject(Session);
  readonly trips = inject(Itineraries);
  readonly lang = inject(Language);
  readonly t = this.lang.text;
}
