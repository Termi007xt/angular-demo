import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { SignalInspector } from '../../../core/learning/signal-inspector';
import { Money, ZERO_USD, money } from '../../../shared/util/money';
import { Product } from '../../catalog/model/product';

export interface CartItem {
  readonly productId: string;
  readonly name: string;
  readonly imageUrl: string;
  readonly unitPrice: Money;
  readonly quantity: number;
}

const STORAGE_KEY = 'bean-and-brew.cart';
const MAX_QUANTITY = 99;

/**
 * ============================================================================
 * CartStore — the state pattern you should copy for everything
 * ============================================================================
 *
 * This is the most important file in the repo for a React developer, because
 * it is where "resist the Redux reflex" becomes concrete.
 *
 * WHAT YOU WOULD HAVE REACHED FOR IN REACT
 *
 *   Redux Toolkit:  a slice, reducers, actions, a store, <Provider>,
 *                   useSelector, useDispatch, and reselect for derived values
 *   Zustand:        create((set, get) => ({ items: [], add: … })) + a hook
 *   Context:        a provider component, a reducer, and a re-render whenever
 *                   ANY part of the value changes
 *
 * WHAT THIS IS INSTEAD: a class with signals in it. No store, no actions, no
 * reducers, no provider, no selectors, no middleware.
 *
 * It is genuinely enough for the large majority of real applications. The
 * migration guide's escalation ladder (§6) says to only climb when you can
 * write down why:
 *
 *   1. component signals              ← most components stop here
 *   2. a signal service like this     ← most APPLICATIONS stop here
 *   3. httpResource for server state  ← see catalog-page.ts
 *   4. NgRx SignalStore               ← entity collections, devtools, 10+ devs
 *   5. full NgRx Store                ← event-sourced, audited domains
 *
 * ---------------------------------------------------------------------------
 * THE THREE RULES THIS FILE DEMONSTRATES
 * ---------------------------------------------------------------------------
 *
 * 1. PRIVATE WRITE, PUBLIC READ.
 *    `_items` is a WritableSignal and private. `items` is its `asReadonly()`
 *    view. A component calling `cart.items.set([])` does not compile. The
 *    "who mutated this?" question disappears structurally rather than by
 *    convention.
 *
 * 2. DERIVE, NEVER DUPLICATE.
 *    `count`, `subtotal` and `isEmpty` are `computed`. If they were separate
 *    signals kept in sync by hand, they would eventually disagree — that is
 *    not pessimism, it is the single most common state bug there is.
 *
 * 3. IMMUTABLE UPDATES, ALWAYS.
 *    Signals compare by REFERENCE. `_items().push(x)` mutates the array in
 *    place, the reference is unchanged, and Angular correctly concludes that
 *    nothing changed — so the UI does not update, with no error to tell you
 *    why. Every write below produces a new array.
 *
 *    (This is the same discipline React demanded of `useState`. The
 *    difference is the failure mode: React usually re-renders anyway because
 *    something else changed, so the bug is intermittent. Here it is
 *    deterministic — which is better.)
 */
@Injectable({ providedIn: 'root' })
export class CartStore {
  /**
   * The inspector is a workshop-only concern. In a real store you would not
   * inject it — the `track()` wrapper is here so the explain panel can show
   * you how often each `computed` actually re-evaluates.
   */
  private readonly inspector = inject(SignalInspector);

  private readonly _items = signal<readonly CartItem[]>(readStoredCart());

  /** The public, read-only view. Components can read; only this class writes. */
  readonly items = this._items.asReadonly();

  /**
   * Total number of units (not lines).
   *
   * Wrapped in `inspector.track` so the explain panel can count
   * re-evaluations. Without the wrapper this would simply be:
   *
   *   readonly count = computed(() => this.items().reduce(…));
   */
  readonly count = this.inspector.track('cart.count', () =>
    this._items().reduce((total, item) => total + item.quantity, 0),
  );

  readonly subtotal = this.inspector.track<Money>('cart.subtotal', () => {
    const items = this._items();
    if (items.length === 0) {
      return ZERO_USD;
    }

    const currency = items[0]?.unitPrice.currency ?? 'USD';
    const cents = items.reduce(
      (total, item) => total + item.unitPrice.amountCents * item.quantity,
      0,
    );
    return money(cents, currency);
  });

  readonly isEmpty = computed(() => this._items().length === 0);

  /**
   * A derived lookup map, so `contains(id)` is O(1) and — more importantly —
   * so the catalog page can ask "is this in the cart?" for 12 products without
   * 12 linear scans on every change detection cycle.
   *
   * Building a Map inside a `computed` is a good example of work that is
   * genuinely worth memoising. In React this was `useMemo(() => new Map(…),
   * [items])`; here the dependency tracking is automatic.
   */
  private readonly byId = computed(
    () => new Map(this._items().map((item) => [item.productId, item])),
  );

  constructor() {
    // Syncs the cart to localStorage. External system → an effect is correct.
    // (Not deriving state, not fetching — the two things effects are wrong for.)
    effect(() => {
      const items = this._items();
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      } catch {
        // Quota exceeded or storage disabled. A cart is not worth crashing over.
      }
    });

    this.inspector.watch('cart.items', this.items);
    this.inspector.watch('cart.isEmpty', this.isEmpty);
  }

  quantityOf(productId: string): number {
    return this.byId().get(productId)?.quantity ?? 0;
  }

  add(product: Product, quantity = 1): void {
    this._items.update((items) => {
      const existing = items.find((item) => item.productId === product.id);

      if (existing === undefined) {
        return [
          ...items,
          {
            productId: product.id,
            name: product.name,
            imageUrl: product.imageUrl,
            unitPrice: product.price,
            quantity: clampQuantity(quantity),
          },
        ];
      }

      // `map` produces a new array AND a new object for the changed item,
      // leaving every other item's reference untouched. That matters: child
      // components bound to unchanged items keep their identity, so OnPush
      // skips them entirely.
      return items.map((item) =>
        item.productId === product.id
          ? { ...item, quantity: clampQuantity(item.quantity + quantity) }
          : item,
      );
    });
  }

  setQuantity(productId: string, quantity: number): void {
    if (quantity <= 0) {
      this.remove(productId);
      return;
    }

    this._items.update((items) =>
      items.map((item) =>
        item.productId === productId
          ? { ...item, quantity: clampQuantity(quantity) }
          : item,
      ),
    );
  }

  remove(productId: string): void {
    this._items.update((items) => items.filter((item) => item.productId !== productId));
  }

  clear(): void {
    this._items.set([]);
  }
}

function clampQuantity(quantity: number): number {
  return Math.max(1, Math.min(MAX_QUANTITY, Math.trunc(quantity)));
}

/**
 * Reading persisted state is a TRUST BOUNDARY, exactly like an API response.
 *
 * Whatever is in localStorage was written by a previous version of this app,
 * possibly months ago, possibly by a user with devtools open. `JSON.parse`
 * returns `any` — which is why this function types it as `unknown` and checks.
 *
 * A production app would run it through the same Zod schema as the API
 * response. The migration guide lists localStorage alongside API responses and
 * URL params for precisely this reason.
 */
function readStoredCart(): readonly CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(isCartItem);
  } catch {
    return [];
  }
}

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item['productId'] === 'string' &&
    typeof item['name'] === 'string' &&
    typeof item['quantity'] === 'number' &&
    typeof item['unitPrice'] === 'object' &&
    item['unitPrice'] !== null
  );
}
