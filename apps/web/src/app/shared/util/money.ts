/**
 * Money as an integer number of minor units (cents), plus a currency.
 *
 * WHY NOT A `number` OF DOLLARS
 * `0.1 + 0.2 === 0.30000000000000004`. Floating point cannot represent most
 * decimal fractions exactly, and money is the one domain where "close enough"
 * produces support tickets. Every serious system stores minor units as
 * integers. The API sends `price_cents` for exactly this reason.
 *
 * WHY A TYPE AND NOT JUST A NUMBER
 * `subtotal: number` tells you nothing about whether it is cents or dollars.
 * Two developers will eventually disagree, and the bug is a 100x error in a
 * customer's total. `Money` makes the unit part of the type.
 */
export interface Money {
  readonly amountCents: number;
  readonly currency: string;
}

export function money(amountCents: number, currency: string): Money {
  return { amountCents, currency };
}

export function addMoney(a: Money, b: Money): Money {
  if (a.currency !== b.currency) {
    // Mixing currencies is a programming error, not a user error.
    throw new Error(`Cannot add ${a.currency} to ${b.currency}.`);
  }
  return { amountCents: a.amountCents + b.amountCents, currency: a.currency };
}

export function multiplyMoney(m: Money, factor: number): Money {
  return { amountCents: Math.round(m.amountCents * factor), currency: m.currency };
}

export const ZERO_USD: Money = { amountCents: 0, currency: 'USD' };

/**
 * Format for display. Uses `Intl.NumberFormat`, which is built into every
 * browser and handles locale-specific symbols, separators and placement.
 *
 * `Intl.NumberFormat` construction is not free, so formatters are cached by
 * currency. This is a real (if small) performance habit: it is the kind of
 * thing `useMemo` would have done for you in React, and here it is just a
 * module-level Map because there is no render to memoise against.
 */
const formatters = new Map<string, Intl.NumberFormat>();

export function formatMoney(m: Money, locale = 'en-US'): string {
  const key = `${locale}:${m.currency}`;
  let formatter = formatters.get(key);

  if (formatter === undefined) {
    formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: m.currency,
    });
    formatters.set(key, formatter);
  }

  return formatter.format(m.amountCents / 100);
}
