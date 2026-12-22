import { Language } from './language';
import { Itineraries } from './itineraries';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, NavigationSkipped, RouterLink } from '@angular/router';
import { AbstractControl } from '@angular/forms';
import { Component, inject, signal, ElementRef } from '@angular/core';
import {
  ReactiveFormsModule,
  NonNullableFormBuilder,
  Validators,
} from '@angular/forms';
import { UpperCasePipe } from '@angular/common';
import { FlightService, FlightInfoPayload } from './flight.service';
import { Session } from './session';

@Component({
  selector: 'app-flight',
  imports: [ReactiveFormsModule, RouterLink, UpperCasePipe],
  templateUrl: './flight.html',
  styleUrl: './flight.scss',
})
export class Flight {
  readonly lang = inject(Language);
  readonly t = this.lang.text;
  readonly trips = inject(Itineraries);
  readonly session = inject(Session);
  private readonly api = inject(FlightService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly receipt = signal<FlightInfoPayload | null>(null);
  readonly form = inject(NonNullableFormBuilder).group({
    airline: ['', [Validators.required, Validators.pattern(/\p{L}/u)]],
    flightNumber: [
      '',
      [
        Validators.required,
        Validators.pattern(/^\s*(?:[a-z0-9]{2,3}\s*-?\s*)?\d{1,4}[a-z]?\s*$/i),
      ],
    ],
    arrivalDate: [
      '',
      [
        Validators.required,
        (c: AbstractControl) => {
          const date = Date.parse(c.value);
          // A guest's device can already be a day ahead of the destination.
          return Number.isFinite(date) && date >= Date.now() - 48 * 3600000
            ? null
            : { date: true };
        },
      ],
    ],
    arrivalTime: [
      '',
      [Validators.required, Validators.pattern(/^([01]\d|2[0-3]):[0-5]\d$/)],
    ],
    numOfGuests: [
      1,
      [
        Validators.required,
        Validators.min(1),
        (c: AbstractControl) =>
          Number.isSafeInteger(c.value) ? null : { integer: true },
      ],
    ],
    comments: [''],
  });
  readonly c = this.form.controls;
  constructor() {
    // The receipt and the entry form share /flight.
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (
          event instanceof NavigationSkipped &&
          event.url === '/flight' &&
          this.receipt()
        ) {
          this.form.reset();
          this.receipt.set(null);
          window.scrollTo(0, 0);
        }
      });
  }
  changeGuests(delta: number) {
    this.c.numOfGuests.setValue(
      Math.max(1, Math.floor(this.c.numOfGuests.value || 0) + delta),
    );
  }
  async submit() {
    if (this.busy() || this.receipt()) return;
    this.error.set('');
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.host.nativeElement
        .querySelector<HTMLInputElement>('input.ng-invalid')
        ?.focus();
      return;
    }
    const details = this.form.getRawValue();
    this.busy.set(true);
    try {
      if (!(await this.session.authenticated())) {
        await this.session.logout();
        return;
      }
      const uid = this.session.user()?.uid;
      const accepted = await this.api.send(details);
      if (accepted === true) {
        this.trips.record(uid, details);
        this.receipt.set(details);
        window.scrollTo(0, 0);
      } else
        this.error.set(
          this.t(
            'Your flight details weren’t accepted. Check your entries and try again.',
            'No se aceptaron los datos del vuelo. Revísalos e inténtalo de nuevo.',
          ),
        );
    } catch {
      this.error.set(
        this.t(
          'We couldn’t confirm delivery. Your entries are still here. Check your connection before trying again.',
          'No pudimos confirmar el envío. Tus datos siguen aquí. Comprueba tu conexión antes de volver a intentarlo.',
        ),
      );
    } finally {
      this.busy.set(false);
    }
  }
}
