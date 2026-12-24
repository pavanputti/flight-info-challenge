import { nextGuide } from './destinations';
import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Language } from './language';
import { Itineraries } from './itineraries';

@Component({
  selector: 'app-trip-detail',
  imports: [RouterLink],
  styleUrl: './flight.scss',
  template: ` <article>
    <a routerLink="/itineraries"
      >←
      {{
        t('Back to list of itineraries', 'Volver a la lista de itinerarios')
      }}</a
    >
    @if (trip(); as row) {
      <h1>{{ t('Itinerary details', 'Datos del itinerario') }}</h1>
      @if (saved) {
        <p role="status">
          {{
            t('Changes saved to your copy.', 'Cambios guardados en tu copia.')
          }}
        </p>
      }
      <div class="split">
        <section [attr.aria-label]="t('Flight details', 'Datos del vuelo')">
          <dl>
            <dt>{{ t('Airline', 'Aerolínea') }}</dt>
            <dd>{{ row.airline }}</dd>
            <dt>{{ t('Flight number', 'Número de vuelo') }}</dt>
            <dd>{{ row.flightNumber }}</dd>
            <dt>{{ t('Arrival date', 'Fecha de llegada') }}</dt>
            <dd>{{ lang.date(row.arrivalDate) }}</dd>
            <dt>{{ t('Arrival time (local)', 'Hora de llegada (local)') }}</dt>
            <dd>{{ lang.time(row.arrivalTime) }}</dd>
            <dt>{{ t('Guests', 'Huéspedes') }}</dt>
            <dd>{{ row.numOfGuests }}</dd>
            <dt>{{ t('Comments', 'Comentarios') }}</dt>
            <dd>{{ row.comments || '—' }}</dd>
          </dl>
          <div class="actions">
            <a class="cancel" routerLink="/itineraries">{{
              t('Cancel', 'Cancelar')
            }}</a><a
              class="primary"
              [routerLink]="['/itineraries', row.id, 'edit']"
              [queryParams]="{ from: 'details' }"
              >{{ t('Edit', 'Editar') }}</a
            >
          </div>
        </section>
        <aside aria-labelledby="inspiration">
          <div class="guide-top">
            <span id="inspiration">{{
              t('Travel inspiration', 'Ideas de viaje')
            }}</span>
            <svg
              width="56"
              height="56"
              viewBox="0 0 60 60"
              fill="none"
              stroke="currentColor"
              aria-hidden="true"
            >
              <circle cx="30" cy="30" r="24" />
              <path d="M30 1v10m0 38v10M1 30h10m38 0h10" />
              <path d="M44 16L35 35 16 44 25 25Z" />
              <path fill="currentColor" d="M44 16L35 35 25 25Z" />
            </svg>
          </div>
          <h2>{{ guide.city[lang.es() ? 1 : 0] }}</h2>
          <ol>
            @for (stop of guide.stops; track $index) {
              <li>{{ stop[lang.es() ? 1 : 0] }}</li>
            }
          </ol>
        </aside>
      </div>
    } @else {
      <h1>{{ t('Itinerary unavailable', 'Itinerario no disponible') }}</h1>
    }
  </article>`,
  styles: `
    article {
      max-width: 1080px;
    }
    .split {
      display: grid;
      grid-template-columns: 1.15fr 1fr;
      gap: clamp(24px, 5vw, 72px);
      margin-top: 28px;
      align-items: start;
    }
    section {
      min-width: 0;
    }
    dl {
      margin: 0;
    }
    aside {
      background: #16493f;
      color: #fffaf0;
      padding: clamp(22px, 3vw, 40px);
      border-radius: 6px;
    }
    .guide-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      color: #f4d5a2;
      font-size: 13px;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      font-weight: 600;
    }
    h2 {
      margin: 24px 0;
      font: normal clamp(32px, 3.4vw, 46px)/1.1 Georgia;
      letter-spacing: -0.03em;
    }
    ol {
      margin: 0;
      padding: 0;
      list-style: decimal-leading-zero inside;
    }
    li {
      padding: 18px 0;
      line-height: 1.65;
      border-top: 1px solid #ffffff45;
    }
    li::marker {
      color: #f4d5a2;
      font-weight: 600;
    }
    @media (max-width: 760px) {
      .split {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    h1 {
      margin-top: 22px;
    }
    dt {
      color: var(--muted);
      font-size: 14px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
    dd {
      margin: 3px 0 14px;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .actions .primary {
      color: var(--on-action);
      text-decoration: none;
    }
  `,
})
export class TripDetail {
  readonly guide = nextGuide();
  readonly lang = inject(Language);
  readonly t = this.lang.text;
  private readonly params = toSignal(inject(ActivatedRoute).paramMap);
  private readonly store = inject(Itineraries);
  readonly trip = computed(() =>
    this.store.list().find((item) => item.id === this.params()?.get('id')),
  );
  readonly saved = history.state?.saved === true;
}
