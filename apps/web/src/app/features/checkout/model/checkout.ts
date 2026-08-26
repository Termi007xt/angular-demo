/**
 * The checkout form's model.
 *
 * IMPORTANT SHIFT IN THINKING: in Signal Forms, THIS is the source of truth.
 * You hold it in a `signal`, and `form()` wraps it in a field tree whose
 * validity, errors, touched state and values are all derived signals.
 *
 * That is the inverse of Reactive Forms, where the FormGroup owned the value
 * and you extracted it with `.value` (typed loosely, and only sometimes what
 * you expected). It is much closer to react-hook-form's `defaultValues` plus
 * `watch()`, or to a plain `useState` object that you validate separately.
 *
 * The practical consequences:
 *   · you can `this.model.set(...)` to prefill the whole form
 *   · you can read `this.model()` to submit, with full type safety
 *   · dynamic lists are just arrays in here — there is NO FormArray
 */
export interface Address {
  readonly line1: string;
  readonly city: string;
  readonly postcode: string;
  readonly country: CountryCode;
}

/**
 * A union rather than free text, so the cross-field postcode rule can switch
 * on it exhaustively.
 */
export type CountryCode = 'US' | 'UK' | 'DE';

export const COUNTRIES: readonly { readonly code: CountryCode; readonly label: string }[] = [
  { code: 'US', label: 'United States' },
  { code: 'UK', label: 'United Kingdom' },
  { code: 'DE', label: 'Germany' },
];

export interface CheckoutModel {
  readonly customerName: string;
  readonly email: string;
  readonly address: Address;
  readonly giftWrap: boolean;
  readonly giftMessage: string;
}

export const EMPTY_CHECKOUT: CheckoutModel = {
  customerName: '',
  email: '',
  address: {
    line1: '',
    city: '',
    postcode: '',
    country: 'US',
  },
  giftWrap: false,
  giftMessage: '',
};

/** Postcode shape per country — used by the cross-field validator. */
export const POSTCODE_RULES: Readonly<
  Record<CountryCode, { readonly pattern: RegExp; readonly hint: string }>
> = {
  US: { pattern: /^\d{5}(-\d{4})?$/, hint: 'US ZIP codes are 5 digits, optionally +4.' },
  UK: {
    pattern: /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i,
    hint: 'UK postcodes look like SW1A 1AA.',
  },
  DE: { pattern: /^\d{5}$/, hint: 'German postal codes are 5 digits.' },
};
