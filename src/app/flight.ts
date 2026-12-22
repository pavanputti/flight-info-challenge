import { AbstractControl } from '@angular/forms';
import { Component, inject, signal, ElementRef } from '@angular/core';
import {
  ReactiveFormsModule,
  NonNullableFormBuilder,
  Validators,
} from '@angular/forms';
import { DatePipe, UpperCasePipe } from '@angular/common';
import { FlightService, FlightInfoPayload } from './flight.service';
import { Session } from './session';

@Component({
  selector: 'app-flight',
  imports: [ReactiveFormsModule, DatePipe, UpperCasePipe],
  templateUrl: './flight.html',
  styleUrl: './flight.scss',
})
export class Flight {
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
      const accepted = await this.api.send(details);
      if (accepted === true) {
        this.receipt.set(details);
        window.scrollTo(0, 0);
      } else
        this.error.set(
          'Your flight details weren’t accepted. Check your entries and try again.',
        );
    } catch {
      this.error.set(
        'We couldn’t confirm delivery. Your entries are still here. Check your connection before trying again.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
