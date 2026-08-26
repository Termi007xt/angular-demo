import { Pipe, PipeTransform } from '@angular/core';
import { Money, formatMoney } from './money';

/**
 * ============================================================================
 * A PIPE — the Angular concept with no React equivalent
 * ============================================================================
 *
 * USAGE:  {{ product.price | money }}
 *
 * WHAT YOU WOULD HAVE WRITTEN IN REACT:
 *
 *   <span>{formatMoney(product.price)}</span>
 *
 * ...and that is genuinely simpler. So why does Angular have pipes at all?
 *
 * BECAUSE ANGULAR TEMPLATES ARE NOT JAVASCRIPT. You cannot call an arbitrary
 * imported function from a template — the template only has access to the
 * component's own members. Your options are:
 *
 *   a) put a method on the component and call `{{ formatPrice(p) }}`
 *      ← BAD. Template method calls re-run on EVERY change detection cycle,
 *        because Angular has no way to know whether the result changed.
 *        See `/learn` demo 4 to watch the call count climb.
 *
 *   b) a `computed()` on the component
 *      ← good for one value, useless inside an `@for` over 200 rows
 *
 *   c) a PURE PIPE  ← this
 *
 * WHY A PURE PIPE IS FAST
 * "Pure" (the default) means Angular caches the result and only re-runs
 * `transform` when the INPUT REFERENCE changes. In a list of 200 products,
 * scrolling and re-checking does not re-format 200 prices — they are all
 * cached. It is memoisation, built into the template compiler, with no
 * dependency array to get wrong.
 *
 * WHEN TO REACH FOR EACH — the rule this repo uses:
 *   formatting a value for display, used in more than one place → pipe
 *   deriving a value used by this component's logic             → computed()
 *   anything at all                                             → NOT a method call
 *
 * `standalone` is not written below because it is the default in modern
 * Angular, and `strictStandalone` in tsconfig makes non-standalone a compile
 * error. If you see `standalone: true` written out in a tutorial, that
 * tutorial predates v19.
 */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(value: Money | null | undefined): string {
    if (value === null || value === undefined) {
      return '—';
    }
    return formatMoney(value);
  }
}
