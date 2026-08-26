import { Injectable, Signal, computed, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { EMPTY, interval, switchMap } from 'rxjs';

export interface InspectorEntry {
  readonly label: string;
  readonly value: string;
  /**
   * How many times this computed has actually RE-EVALUATED, or `null` when the
   * signal is merely being watched and no count is available.
   *
   * The distinction matters: an entry registered with `watch()` is not wrapped,
   * so there is nothing counting its evaluations. Displaying `0` for those
   * would read as "this never recomputed", which is a different — and false —
   * claim. The panel renders a dash instead.
   */
  readonly recomputations: number | null;
}

interface Registration {
  readonly label: string;
  readonly read: Signal<unknown>;
  /** Deliberately a mutable object, not a signal. See NG0600 note below. */
  readonly counter: { count: number } | null;
}

/**
 * ============================================================================
 * The Signal Inspector — making invisible reactivity visible
 * ============================================================================
 *
 * Angular's reactivity is fine-grained and silent. When you come from React,
 * where a re-render is something you can `console.log` your way to
 * understanding, that silence is disorienting: you cannot SEE that `computed`
 * is memoised, or that changing one signal did not touch the other nine.
 *
 * This service wraps a `computed` so the panel can display how many times it
 * genuinely re-evaluated. Open the explain panel, add something to your cart,
 * and watch which counters move and which do not.
 *
 * ---------------------------------------------------------------------------
 * ⚠️ A REAL CONSTRAINT THIS CODE HAD TO WORK AROUND — worth reading
 * ---------------------------------------------------------------------------
 *
 * The obvious implementation is to make the counter a signal:
 *
 *     const count = signal(0);
 *     const wrapped = computed(() => {
 *       count.update(n => n + 1);      // ❌ throws NG0600
 *       return fn();
 *     });
 *
 * Angular throws **NG0600: Writing to signals is not allowed in a `computed`**.
 *
 * WHY THE RULE EXISTS: a `computed` must be a pure function of its
 * dependencies. If it could write signals, evaluating it would change
 * application state — so *reading* a value would mutate the world, evaluation
 * order would become observable, and the laziness that makes `computed` fast
 * would become a correctness hazard. React's rules-of-hooks are analogous in
 * spirit: constraints that buy you guarantees.
 *
 * THE WORKAROUND: the counter is a plain mutable object, invisible to the
 * reactive graph. But then nothing tells the UI it changed — so the panel
 * polls on a timer instead, and only while it is open.
 *
 * THIS IS A DEBUG TOOL. Do not copy this pattern into product code. It is here
 * because seeing memoisation happen is worth more than reading that it does.
 */
@Injectable({ providedIn: 'root' })
export class SignalInspector {
  private readonly registrations = signal<readonly Registration[]>([]);

  /**
   * ==========================================================================
   * ⚠️ THIS SERVICE DELIBERATELY INJECTS NOTHING. A test taught us why.
   * ==========================================================================
   *
   * The first version injected `LessonService` so it could poll only while the
   * explain panel was open. That seemed harmless — until `cart-store.spec.ts`
   * failed on all eleven tests with:
   *
   *   NG0201: No provider found for `ActivatedRoute`.
   *   Path: CartStore -> SignalInspector -> LessonService -> ActivatedRoute
   *
   * Read that path. `CartStore` uses the inspector purely for workshop
   * instrumentation, and that one line had made the shopping cart depend on
   * the ROUTER. Testing the cart suddenly required configuring routing.
   *
   * THE LESSON, and it is a big one for teams new to DI:
   *
   *   A service's dependencies are inherited by everything that injects it,
   *   transitively. A dependency added for convenience in a leaf service
   *   becomes a setup requirement for every consumer's tests.
   *
   * The tempting fix is `providers: [provideRouter([])]` in the spec. That
   * would have made the test pass and left the design wrong — the cart would
   * still depend on the router, and the next consumer would hit it again.
   *
   * The real fix is to INVERT the dependency: this service owns an `enabled`
   * flag, and the explain panel pushes its open state down. Nothing is
   * injected, so nothing is inherited.
   *
   * This is what people mean when they say tests are a design tool rather than
   * a correctness tool. The test did not find a bug; it found a coupling.
   */
  private readonly _enabled = signal(false);

  /** Called by the explain panel. Polling only runs while it is open. */
  setEnabled(enabled: boolean): void {
    this._enabled.set(enabled);
  }

  /**
   * A clock that only runs while the inspector is enabled.
   *
   * `toObservable` turns a signal into a stream; `switchMap` swaps to a new
   * inner observable whenever it emits, cancelling the previous one. So
   * disabling unsubscribes the interval — no background polling, no wasted
   * change detection.
   *
   * Exactly the "RxJS for orchestration, signals for state" split: WHETHER to
   * tick is signal state; the ticking itself is a stream.
   */
  private readonly tick = toSignal(
    toObservable(this._enabled).pipe(
      switchMap((isEnabled) => (isEnabled ? interval(500) : EMPTY)),
    ),
    { initialValue: -1 },
  );

  readonly entries = computed<readonly InspectorEntry[]>(() => {
    // Depend on the clock so this recomputes while the panel is open.
    this.tick();

    return this.registrations().map((registration) => ({
      label: registration.label,
      // Reading the wrapped computed here does NOT inflate its counter:
      // if nothing it depends on changed, Angular returns the cached value
      // without re-running the function. That is the memoisation you are
      // trying to observe, observing itself.
      value: format(registration.read()),
      recomputations: registration.counter?.count ?? null,
    }));
  });

  /**
   * Wrap a derivation so the panel can watch it.
   *
   * Usage in a component or store:
   *
   *     readonly subtotal = inject(SignalInspector)
   *       .track('cart.subtotal', () => computeSubtotal(this.items()));
   *
   * Returns a normal `Signal<T>` — callers cannot tell the difference.
   */
  track<T>(label: string, fn: () => T): Signal<T> {
    const counter = { count: 0 };

    const wrapped = computed<T>(() => {
      counter.count++;
      return fn();
    });

    this.registrations.update((list) => [
      ...list.filter((r) => r.label !== label),
      { label, read: wrapped, counter },
    ]);

    return wrapped;
  }

  /**
   * Watch an existing signal without wrapping it.
   *
   * `counter: null` is deliberate — there is genuinely no count available, and
   * the panel shows a dash rather than a misleading `0`.
   */
  watch(label: string, source: Signal<unknown>): void {
    this.registrations.update((list) => [
      ...list.filter((r) => r.label !== label),
      { label, read: source, counter: null },
    ]);
  }
}

function format(value: unknown): string {
  if (value === null) {
    return 'null';
  }
  if (value === undefined) {
    return 'undefined';
  }
  if (typeof value === 'string') {
    return `"${value.length > 24 ? `${value.slice(0, 24)}…` : value}"`;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return `Array(${value.length})`;
  }
  if (typeof value === 'object' && 'amountCents' in value && 'currency' in value) {
    const money = value as { amountCents: number; currency: string };
    return `${(money.amountCents / 100).toFixed(2)} ${money.currency}`;
  }
  return 'Object';
}
