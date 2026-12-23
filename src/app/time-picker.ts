import { Component, ElementRef, inject, input, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Language } from './language';

const pad = (n: number) => String(n).padStart(2, '0');

@Component({
  selector: 'app-time-picker',
  host: {
    '(document:click)': 'dismissOutside($event)',
    '(document:focusin)': 'dismissOutside($event)',
    '(window:resize)': 'positionPanel()',
    '(keydown.escape)': 'close()',
  },
  imports: [ReactiveFormsModule],
  templateUrl: './time-picker.html',
  styleUrl: './time-picker.scss',
})
export class TimePicker {
  readonly control = input.required<FormControl<string>>();
  readonly invalid = input.required<boolean>();
  readonly t = inject(Language).text;
  readonly columns = [
    Array.from({ length: 12 }, (_, i) => pad(i + 1)),
    Array.from({ length: 60 }, (_, i) => pad(i)),
    ['AM', 'PM'],
  ];
  private readonly panel =
    viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  selected = [0, 0, 0];

  label(i: number) {
    return [this.t('Hour', 'Hora'), this.t('Minute', 'Minuto'), 'AM/PM'][i];
  }

  open() {
    const now = new Date();
    const value = this.control().value;
    const [hour, minute] =
      value && this.control().valid
        ? value.split(':').map(Number)
        : [now.getHours(), now.getMinutes()];
    this.selected = [(hour + 11) % 12, minute, Number(hour >= 12)];
    const panel = this.panel().nativeElement;
    if (panel.open) {
      this.close();
      return;
    }
    this.positionPanel();
    panel.show();
    panel
      .querySelector<HTMLElement>('[role=spinbutton]')!
      .focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  positionPanel() {
    const panel = this.panel().nativeElement;
    const field = panel.parentElement!.getBoundingClientRect();
    const below =
      (window.visualViewport?.height ?? window.innerHeight) - field.bottom;
    // Pick a side before show() moves focus and potentially scrolls the page.
    const height = panel.offsetHeight || 152;
    panel.classList.toggle('above', below < height + 6 && field.top > below);
  }

  dismissOutside(event: Event) {
    const panel = this.panel().nativeElement;
    if (panel.open && !panel.parentElement!.contains(event.target as Node))
      panel.close();
  }

  close() {
    const panel = this.panel().nativeElement;
    if (!panel.open) return;
    panel.close();
    panel
      .parentElement!.querySelector<HTMLButtonElement>('.clock')!
      .focus({ preventScroll: true });
  }

  select(column: number, index: number) {
    const count = this.columns[column].length;
    this.selected[column] = (index + count) % count;
  }

  onKey(event: KeyboardEvent, column: number) {
    const current = this.selected[column];
    switch (event.key) {
      case 'ArrowUp':
        this.select(column, current + 1);
        break;
      case 'ArrowDown':
        this.select(column, current - 1);
        break;
      case 'Home':
        this.select(column, 0);
        break;
      case 'End':
        this.select(column, -1);
        break;
      case 'ArrowRight':
      case 'ArrowLeft': {
        const next = (column + (event.key === 'ArrowRight' ? 1 : 2)) % 3;
        this.panel()
          .nativeElement.querySelectorAll<HTMLElement>('[role=spinbutton]')
          [next].focus();
        break;
      }
      case 'Enter':
        this.apply();
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  apply() {
    const [hour, minute, period] = this.selected;
    const control = this.control();
    control.setValue(pad(((hour + 1) % 12) + period * 12) + ':' + pad(minute));
    control.markAsDirty();
    control.markAsTouched();
    this.close();
  }
}
