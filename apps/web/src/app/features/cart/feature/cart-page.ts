import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_CONFIG } from '../../../core/config/app-config';
import { EmptyState } from '../../../shared/ui/empty-state';
import { QuantityStepper } from '../../../shared/ui/quantity-stepper';
import { MoneyPipe } from '../../../shared/util/money-pipe';
import { Money, addMoney, money } from '../../../shared/util/money';
import { CartStore } from '../data-access/cart-store';

/**
 * ============================================================================
 * The cart — reading a shared store, and NOT prop-drilling
 * ============================================================================
 *
 * This component holds NO cart state. It injects `CartStore` and reads
 * signals. So does the header's cart badge, in a completely different part of
 * the tree. Neither knows about the other, and there is no provider wrapping
 * anything.
 *
 * THAT IS THE PART WORTH SITTING WITH. In React, sharing this state between
 * the header and this page requires one of:
 *
 *   · Context — a provider component near the root, and every consumer
 *     re-renders when ANY part of the context value changes (unless you split
 *     into multiple contexts, or memoise the value object by hand)
 *   · Redux/Zustand — a store singleton plus a hook, which is closer to this,
 *     but still a library and still a <Provider> for Redux
 *   · Lifting state to App and drilling it down — which is what teams do first
 *     and regret by the third level
 *
 * With DI, `inject(CartStore)` from anywhere returns the same instance because
 * it is `providedIn: 'root'`. And because the state is signals, only the
 * bindings that read a CHANGED signal update — the header badge re-renders
 * when `count()` changes, and this page's subtotal does not re-render just
 * because the badge did.
 *
 * ---------------------------------------------------------------------------
 * WHEN WOULD YOU *NOT* USE `providedIn: 'root'`?
 * ---------------------------------------------------------------------------
 * When the state should DIE with a feature. Provide the service in the route's
 * `providers: []` array instead, and every component under that route shares
 * one instance which is destroyed on navigation away. That is React Context's
 * scoping behaviour without the provider pyramid — and there is no React
 * equivalent for "scoped to a route" other than mounting a provider inside
 * the route element.
 *
 * The checkout route in app.routes.ts uses exactly that, so compare the two.
 */
@Component({
  selector: 'app-cart-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MoneyPipe, EmptyState, QuantityStepper, NgOptimizedImage],
  templateUrl: './cart-page.html',
  styleUrl: './cart-page.css',
})
export class CartPage {
  private readonly config = inject(APP_CONFIG);

  protected readonly cart = inject(CartStore);

  /**
   * Line items with their line totals precomputed.
   *
   * ⚠️ WHY THIS EXISTS — a mistake caught while writing this file.
   *
   * The template originally did the arithmetic inline:
   *
   *   {{ { amountCents: item.unitPrice.amountCents * item.quantity,
   *        currency: item.unitPrice.currency } | money }}
   *
   * That allocates a NEW OBJECT on every change detection cycle. A pure pipe
   * caches on input REFERENCE, so a fresh object every time means the cache
   * never hits and `formatMoney` re-runs constantly — for every row. Worse,
   * the same mistake passed to a child component's input would defeat that
   * child's OnPush entirely, because its input reference changes every check.
   *
   * "Never create objects or arrays inline in a binding" is one of the habits
   * in the migration guide (§9.7). This is what obeying it looks like: the
   * derivation moves into a `computed`, which recomputes only when
   * `cart.items()` actually changes.
   */
  protected readonly lines = computed(() =>
    this.cart.items().map((item) => ({
      ...item,
      lineTotal: money(item.unitPrice.amountCents * item.quantity, item.unitPrice.currency),
    })),
  );

  protected readonly shipping = computed<Money>(() => {
    const subtotal = this.cart.subtotal();
    if (subtotal.amountCents === 0 || subtotal.amountCents >= 5_000) {
      return money(0, subtotal.currency);
    }
    return money(699, subtotal.currency);
  });

  protected readonly total = computed<Money>(() =>
    addMoney(this.cart.subtotal(), this.shipping()),
  );

  protected readonly freeShippingRemaining = computed<Money | null>(() => {
    const subtotal = this.cart.subtotal();
    if (subtotal.amountCents === 0 || subtotal.amountCents >= 5_000) {
      return null;
    }
    return money(5_000 - subtotal.amountCents, subtotal.currency);
  });

  protected readonly currency = this.config.currency;

  /**
   * Note this takes the new quantity as an argument rather than reading it
   * from an event. The stepper emits a typed number through `[(value)]`, so
   * there is no `$event.target.value` string to parse and no `Number()` call
   * that could produce NaN.
   */
  protected setQuantity(productId: string, quantity: number): void {
    this.cart.setQuantity(productId, quantity);
  }
}
