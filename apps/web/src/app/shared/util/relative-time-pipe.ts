import { Pipe, PipeTransform } from '@angular/core';

const DIVISIONS: readonly { readonly amount: number; readonly unit: Intl.RelativeTimeFormatUnit }[] = [
  { amount: 60, unit: 'seconds' },
  { amount: 60, unit: 'minutes' },
  { amount: 24, unit: 'hours' },
  { amount: 7, unit: 'days' },
  { amount: 4.34524, unit: 'weeks' },
  { amount: 12, unit: 'months' },
  { amount: Number.POSITIVE_INFINITY, unit: 'years' },
];

const relativeFormatter = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' });

/**
 * `{{ order.placedAt | relativeTime }}` → "3 days ago"
 *
 * A SECOND PIPE, to make one point: this one takes a `Date`, and the domain
 * model gives it a real `Date` because the MAPPER converted the API's ISO
 * string. If we had skipped the mapper and passed the raw string through,
 * this pipe would need to parse on every call, and `strictTemplates` would
 * have let us pass a string where a Date was expected only because we would
 * have typed it loosely to make it work.
 *
 * That chain — no mapper → loose types → the compiler stops helping — is how
 * typed frontends quietly degrade into untyped ones.
 */
@Pipe({ name: 'relativeTime' })
export class RelativeTimePipe implements PipeTransform {
  transform(value: Date | null | undefined): string {
    if (value === null || value === undefined) {
      return '—';
    }

    let duration = (value.getTime() - Date.now()) / 1000;

    for (const division of DIVISIONS) {
      if (Math.abs(duration) < division.amount) {
        return relativeFormatter.format(Math.round(duration), division.unit);
      }
      duration /= division.amount;
    }

    return value.toLocaleDateString('en-US');
  }
}
