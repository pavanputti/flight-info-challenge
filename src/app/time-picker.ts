import { Component, ElementRef, inject, input, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Language } from './language';

const pad = (n: number) => String(n).padStart(2, '0');

@Component({
  selector: 'app-time-picker',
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
    const field = panel.parentElement!.getBoundingClientRect();
    panel.showModal();
    const { width, height } = panel.getBoundingClientRect();
    const top =
      field.bottom + height + 12 <= window.innerHeight
        ? field.bottom + 6
        : field.top - height - 6;
    panel.style.top =
      Math.max(6, Math.min(top, window.innerHeight - height - 6)) + 'px';
    panel.style.left =
      Math.max(6, Math.min(field.left, window.innerWidth - width - 6)) + 'px';
    this.selected.forEach((index, column) =>
      this.select(column, index, column === 0),
    );
  }

  select(column: number, index: number, focus = false) {
    const count = this.columns[column].length;
    const next = (index + count) % count;
    this.selected[column] = next;
    const list =
      this.panel().nativeElement.querySelectorAll<HTMLElement>(
        '[role=listbox]',
      )[column];
    const item = list.children[next] as HTMLElement;
    if (focus) item.focus({ preventScroll: true });
    list.scrollTop =
      item.offsetTop - (list.clientHeight - item.offsetHeight) / 2;
  }

  onKey(event: KeyboardEvent, column: number) {
    const current = this.selected[column];
    switch (event.key) {
      case 'ArrowUp':
        this.select(column, current - 1, true);
        break;
      case 'ArrowDown':
        this.select(column, current + 1, true);
        break;
      case 'Home':
        this.select(column, 0, true);
        break;
      case 'End':
        this.select(column, -1, true);
        break;
      case 'ArrowRight':
      case 'ArrowLeft': {
        const next = (column + (event.key === 'ArrowRight' ? 1 : 2)) % 3;
        this.select(next, this.selected[next], true);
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
    this.panel().nativeElement.close();
  }
}
