import { airlineCode, airlines, flightDigits } from './airlines';
import { TimePicker } from './time-picker';
import { airlineName, flightNumber, arrivalDate } from './flight-validation';
import { FlightImport } from './flight-import';
import type { Extracted } from './confirmation';
import { Title } from '@angular/platform-browser';
import { Language } from './language';
import { Itineraries } from './itineraries';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  Router,
  NavigationSkipped,
  RouterLink,
} from '@angular/router';
import { AbstractControl } from '@angular/forms';
import {
  Component,
  viewChild,
  inject,
  signal,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
} from '@angular/core';
import {
  ReactiveFormsModule,
  NonNullableFormBuilder,
  Validators,
} from '@angular/forms';
import { formatDate, UpperCasePipe } from '@angular/common';
import { FlightService, FlightInfoPayload } from './flight.service';
import { Session } from './session';

@Component({
  selector: 'app-flight',
  imports: [
    TimePicker,
    FlightImport,
    ReactiveFormsModule,
    RouterLink,
    UpperCasePipe,
  ],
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
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  editId: string | null = null;

  get cancelLink() {
    if (!this.editId) return ['/'];
    return this.route.snapshot.queryParamMap.get('from') === 'details'
      ? ['/itineraries', this.editId]
      : ['/itineraries'];
  }

  get editing() {
    return this.trips.list().find((item) => item.id === this.editId);
  }
  minArrivalDate = this.today();

  private today() {
    return formatDate(new Date(), 'yyyy-MM-dd', 'en-US');
  }

  refreshDateLimit() {
    this.minArrivalDate = this.today();
    this.c.arrivalDate.updateValueAndValidity({ emitEvent: false });
  }

  readonly airlines = airlines;
  get prefix(): string {
    return this.custom ? '' : airlineCode(this.c.airline.value);
  }

  private custom = false;
  get customAirline() {
    const name = this.c.airline.value;
    return this.custom || (!!name && !this.airlines.includes(name));
  }
  keepCustomAirline() {
    this.custom = true;
  }
  chooseAirline(value: string) {
    this.custom = value === 'other';
    this.c.airline.setValue(this.custom ? '' : value);
    if (this.custom) {
      this.c.airline.markAsPristine();
      this.c.airline.markAsUntouched();
      this.focusAfterRender('custom-airline');
    } else this.c.airline.markAsDirty();
  }
  showError(key: (typeof this.requiredFields)[number]) {
    const control = this.c[key];
    if (!control.invalid) return false;
    if (this.attempted()) return true;
    if (control.hasError('incomplete') && this.activeFlightNumber) return false;
    return (
      control.dirty ||
      (control.touched && (key !== 'airline' || this.customAirline)) ||
      (!!control.value &&
        (key === 'arrivalDate' || !!this.beforeImport || !!this.editId))
    );
  }
  activeFlightNumber = false;

  private readonly importer = viewChild(FlightImport);
  readonly reading = signal(false);
  beforeImport?: ReturnType<Flight['form']['getRawValue']>;
  prefill(draft: Extracted | null) {
    this.attempted.set(false);
    this.custom = false;
    if (draft) {
      this.beforeImport ??= this.form.getRawValue();
      this.form.patchValue({
        airline: '',
        flightNumber: '',
        arrivalDate: '',
        arrivalTime: '',
        numOfGuests: this.beforeImport.numOfGuests,
        ...draft,
      });
    } else {
      if (this.beforeImport) {
        const { comments, ...fields } = this.beforeImport;
        this.form.patchValue(fields);
      }
      this.beforeImport = undefined;
      this.focus('airline');
    }
  }

  readonly busy = signal(false);
  readonly error = signal('');
  readonly receipt = signal<FlightInfoPayload | null>(null);
  readonly maxGuests = 15;
  readonly form = inject(NonNullableFormBuilder).group({
    airline: ['', [Validators.required, airlineName]],
    flightNumber: [
      '',
      [
        Validators.required,
        (control: AbstractControl<string>) => {
          const error = flightNumber(control);
          if (error || !this.prefix) return error;
          return /^\d{1,4}[a-z]?$/i.test(
            flightDigits(this.prefix, control.value.trim()),
          )
            ? null
            : { carrierMismatch: true };
        },
      ],
    ],
    arrivalDate: [
      '',
      [
        Validators.required,
        (c: AbstractControl) => arrivalDate(c.value, this.today()),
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
        Validators.max(this.maxGuests),
        (c: AbstractControl) =>
          Number.isSafeInteger(c.value) ? null : { integer: true },
      ],
    ],
    comments: [''],
  });
  readonly c = this.form.controls;
  private readonly injector = inject(Injector);
  private readonly title = inject(Title);
  readonly attempted = signal(false);
  readonly requiredFields = [
    'airline',
    'flightNumber',
    'arrivalDate',
    'arrivalTime',
    'numOfGuests',
  ] as const;
  get issues() {
    return this.attempted()
      ? this.requiredFields.filter((key) => this.c[key].invalid)
      : [];
  }
  get missing() {
    return this.issues.some(
      (key) =>
        this.c[key].hasError('required') ||
        !String(this.c[key].value ?? '').trim(),
    );
  }
  message(key: (typeof this.requiredFields)[number]) {
    const field = this.c[key];
    const symbols: string[] | null = field.getError('symbol');
    if (symbols && symbols.length > 1)
      return this.t(
        'Remove the unsupported characters ' + symbols.join(', ') + '.',
        'Quita los caracteres no permitidos ' + symbols.join(', ') + '.',
      );
    if (symbols)
      return this.t(
        'Remove the unsupported character “' + symbols[0] + '”.',
        'Quita el carácter no permitido «' + symbols[0] + '».',
      );
    switch (key) {
      case 'airline':
        if (!this.customAirline)
          return this.t('Select an airline.', 'Selecciona una aerolínea.');
        if (field.hasError('required'))
          return this.t(
            'Airline name is required.',
            'El nombre de la aerolínea es obligatorio.',
          );
        if (field.hasError('symbolsOnly'))
          return this.t(
            'Airline name cannot contain only special characters.',
            'El nombre de la aerolínea no puede contener solo caracteres especiales.',
          );
        if (field.hasError('leadingSymbol'))
          return this.t(
            'Airline name cannot start with a special character.',
            'El nombre de la aerolínea no puede empezar con un carácter especial.',
          );
        if (/^[\p{N}\s]+$/u.test(this.c.airline.value))
          return this.t(
            'An airline name cannot contain only numbers.',
            'El nombre de la aerolínea no puede tener solo números.',
          );
        return this.t(
          'Enter an airline name with at least one letter.',
          'Escribe un nombre de aerolínea con al menos una letra.',
        );
      case 'flightNumber':
        if (field.hasError('carrierMismatch'))
          return this.t(
            `This airline uses ${this.prefix}. Enter the flight digits or change the airline.`,
            `Esta aerolínea usa ${this.prefix}. Ingresa los dígitos del vuelo o cambia de aerolínea.`,
          );
        if (field.hasError('required'))
          return this.t(
            'Flight number is required.',
            'El número de vuelo es obligatorio.',
          );
        if (this.prefix)
          return this.t(
            'Enter 1–4 digits, optionally followed by one letter, such as 204 or 204A.',
            'Ingresa de 1 a 4 dígitos y, si corresponde, una letra al final, como 204 o 204A.',
          );
        if (field.hasError('symbolsOnly'))
          return this.t(
            'Enter a valid flight number, such as DL 204.',
            'Ingresa un número de vuelo válido, como DL 204.',
          );
        if (field.hasError('hyphens'))
          return this.t(
            'Use only one hyphen between the airline code and flight number.',
            'Usa un solo guion entre el código de la aerolínea y el número de vuelo.',
          );
        if (field.hasError('incomplete'))
          return this.t(
            'Add the flight digits, for example DL 204.',
            'Añade los dígitos del vuelo, por ejemplo DL 204.',
          );
        if (field.hasError('tooManyDigits'))
          return this.t(
            'Use one to four flight digits, for example 204 or DL 204.',
            'Usa de uno a cuatro dígitos, por ejemplo 204 o DL 204.',
          );
        return this.t(
          'Check the flight number. Try DL 204, DL-204 or 204.',
          'Revisa el número de vuelo. Prueba DL 204, DL-204 o 204.',
        );
      case 'arrivalDate':
        if (field.hasError('past'))
          return this.t(
            'Arrival date cannot be in the past. Choose today or a later date.',
            'La fecha de llegada no puede estar en el pasado. Elige hoy o una fecha posterior.',
          );
        if (field.hasError('calendar') || this.badInput(key))
          return this.t(
            'Enter a valid calendar date.',
            'Escribe una fecha válida.',
          );
        return this.t(
          'Arrival date is required.',
          'La fecha de llegada es obligatoria.',
        );
      case 'arrivalTime':
        if (field.hasError('pattern') || this.badInput(key))
          return this.t(
            'Enter a valid arrival time.',
            'Escribe una hora de llegada válida.',
          );
        return this.t(
          'Arrival time is required.',
          'La hora de llegada es obligatoria.',
        );
      case 'numOfGuests':
        return this.t(
          'Choose between 1 and 15 guests, including yourself.',
          'Selecciona entre 1 y 15 huéspedes, incluyéndote.',
        );
    }
  }
  private badInput(id: string) {
    return this.host.nativeElement.querySelector<HTMLInputElement>('#' + id)
      ?.validity.badInput;
  }
  focus(id: string) {
    if (id === 'airline' && this.customAirline) id = 'custom-airline';
    this.host.nativeElement.querySelector<HTMLElement>('#' + id)?.focus();
  }
  private focusAfterRender(id: string) {
    afterNextRender(() => this.focus(id), { injector: this.injector });
  }
  resetForm() {
    this.importer()?.reset();
    this.custom = false;
    this.beforeImport = undefined;
    this.attempted.set(false);
    this.form.reset();
    this.error.set('');
    this.receipt.set(null);
    this.focusAfterRender('entry-title');
    window.scrollTo(0, 0);
  }
  constructor() {
    const number = this.c.flightNumber;
    const stripCode = () => {
      const value = number.value.trim();
      const digits = flightDigits(this.prefix, value);
      if (digits !== value) number.setValue(digits, { emitEvent: false });
    };
    number.valueChanges.pipe(takeUntilDestroyed()).subscribe(stripCode);
    this.c.airline.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      stripCode();
      number.updateValueAndValidity({ emitEvent: false, onlySelf: true });
    });
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.editId = params.get('id');
      if (this.editId) {
        this.attempted.set(false);
        this.form.reset(this.editing ?? {});
      }
    });
    effect(() =>
      this.title.setTitle(
        (this.receipt()
          ? this.t('Itinerary received', 'Itinerario recibido')
          : this.editId
            ? this.t('Edit itinerary', 'Editar itinerario')
            : this.t('Add itinerary', 'Añadir itinerario')) + ' | Monster',
      ),
    );
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.form.valid) this.attempted.set(false);
      this.error.set('');
    });
    // The receipt and the entry form share /flight.
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (
          event instanceof NavigationSkipped &&
          event.url === '/flight' &&
          this.receipt()
        ) {
          this.resetForm();
        }
      });
  }
  changeGuests(delta: number) {
    this.c.numOfGuests.setValue(
      Math.min(
        this.maxGuests,
        Math.max(1, Math.floor(this.c.numOfGuests.value || 0) + delta),
      ),
    );
  }
  async submit() {
    if (this.reading() || this.busy() || this.receipt()) return;
    this.error.set('');
    this.refreshDateLimit();
    if (this.form.invalid) {
      this.attempted.set(true);
      this.focusAfterRender('issues');
      return;
    }
    this.attempted.set(false);
    const details = this.form.getRawValue();
    details.airline = details.airline.trim();
    details.flightNumber = [
      this.prefix,
      flightDigits(this.prefix, details.flightNumber.trim().toUpperCase()),
    ]
      .filter(Boolean)
      .join(' ');
    this.busy.set(true);
    try {
      if (!(await this.session.authenticated())) {
        await this.session.logout();
        return;
      }
      const uid = this.session.user()?.uid;
      if (this.editId) {
        if (this.trips.update(this.editId, details)) {
          await this.router.navigate(['/itineraries', this.editId], {
            state: { saved: true },
            replaceUrl: true,
          });
        }
        return;
      }
      const accepted = await this.api.send(details);
      if (accepted === true) {
        this.trips.record(uid, details);
        this.receipt.set(details);
        this.focusAfterRender('receipt-title');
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
      if (this.error()) this.focusAfterRender('delivery-error');
    }
  }
}
