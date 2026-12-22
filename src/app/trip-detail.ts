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
        }}</a
        ><a class="primary" [routerLink]="['/itineraries', row.id, 'edit']">{{
          t('Edit', 'Editar')
        }}</a>
      </div>
    } @else {
      <h1>{{ t('Itinerary unavailable', 'Itinerario no disponible') }}</h1>
    }
  </article>`,
  styles: `
    h1 {
      margin-top: 22px;
    }
    dt {
      color: #52655f;
      font-size: 14px;
      padding-top: 12px;
      border-top: 1px solid #d4ddd7;
    }
    dd {
      margin: 3px 0 14px;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .actions .primary {
      color: white;
      text-decoration: none;
    }
  `,
})
export class TripDetail {
  readonly lang = inject(Language);
  readonly t = this.lang.text;
  private readonly params = toSignal(inject(ActivatedRoute).paramMap);
  private readonly store = inject(Itineraries);
  readonly trip = computed(() =>
    this.store.list().find((item) => item.id === this.params()?.get('id')),
  );
  readonly saved = history.state?.saved === true;
}
