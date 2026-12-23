import type { AbstractControl, ValidationErrors } from '@angular/forms';

export function airlineName({
  value,
}: AbstractControl): ValidationErrors | null {
  const name = value.trim();
  if (!name) return { required: true };
  if (!/[\p{L}\p{N}]/u.test(name)) return { symbolsOnly: true };
  if (!/^[\p{L}\p{N}]/u.test(name)) return { leadingSymbol: true };
  const symbol = name.match(/[^\p{L}\p{M}\p{N} .&'’‐‑-]/gu);
  if (symbol) return { symbol: [...new Set(symbol)] };
  return /\p{L}/u.test(name) ? null : { noLetters: true };
}

export function flightNumber({
  value,
}: AbstractControl): ValidationErrors | null {
  const number = value.trim();
  if (!number) return { required: true };
  if (!/[\p{L}\p{N}]/u.test(number)) return { symbolsOnly: true };
  const symbol = number.match(/[^a-z0-9 -]/giu);
  if (symbol) return { symbol: [...new Set(symbol)] };
  if (/-.*-/.test(number)) return { hyphens: true };
  // Two-character carriers may include a digit (B6, 6E). Three-letter codes are alphabetic.
  const prefix = /^(?:[a-z]{3}|[a-z][a-z0-9]|\d[a-z]) *(?:- *)?/i;
  if (/^\d{1,4}[a-z]?$/i.test(number)) return null;
  const digits = number.replace(prefix, '');
  if (!digits || /^[a-z]$/i.test(number)) return { incomplete: true };
  if (/^\d{5,}[a-z]?$/i.test(digits)) return { tooManyDigits: true };
  return /^\d{1,4}[a-z]?$/i.test(digits) ? null : { format: true };
}

export function arrivalDate(
  value: string,
  today: string,
): ValidationErrors | null {
  if (!value) return { required: true };
  const date = new Date(value);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(+date) ||
    date.toISOString().slice(0, 10) !== value
  )
    return { calendar: true };
  return value < today ? { past: true } : null;
}
