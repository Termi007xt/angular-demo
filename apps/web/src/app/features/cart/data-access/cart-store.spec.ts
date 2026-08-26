import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { Product } from '../../catalog/model/product';
import { CartStore } from './cart-store';

/**
 * ============================================================================
 * Testing a signal store — the easiest test in this repo, on purpose
 * ============================================================================
 *
 * This is where the DI argument pays off, and it is worth reading against the
 * React equivalent before you read the tests themselves.
 *
 * TESTING A ZUSTAND STORE:
 *   import { renderHook, act } from '@testing-library/react';
 *   const { result } = renderHook(() => useCartStore());
 *   act(() => { result.current.add(product); });
 *   expect(result.current.count).toBe(1);
 *
 *   ...plus a beforeEach that resets the module-level store, because Zustand
 *   stores are singletons that leak state between test files.
 *
 * TESTING A CONTEXT STORE:
 *   render(<CartProvider><Probe /></CartProvider>)  — you need a component
 *   just to observe the state.
 *
 * TESTING THIS:
 *   const store = TestBed.inject(CartStore);
 *   store.add(product);
 *   expect(store.count()).toBe(1);
 *
 * No rendering, no act(), no renderHook, no provider wrapper, and no shared
 * state between tests — TestBed gives each test a fresh injector, so the store
 * is genuinely new every time.
 *
 * WHY THE COVERAGE IS UNEVEN IN THIS REPO, deliberately: store services are
 * pure, fast, and where the logic lives, so they get tested hard.
 * Presentational components get tested lightly. Coverage percentage is a smoke
 * alarm, not a goal.
 */

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p-001',
    name: 'Aeropress Go',
    slug: 'aeropress-go',
    description: 'A travel brewer.',
    price: { amountCents: 3999, currency: 'USD' },
    imageUrl: '/images/p-001.svg',
    category: 'brewers',
    rating: { average: 4.7, count: 218 },
    inStock: true,
    relatedIds: [],
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

describe('CartStore', () => {
  let store: CartStore;

  beforeEach(() => {
    // The cart persists to localStorage via an effect, so a leftover cart from
    // a previous test would bleed in through the field initialiser.
    localStorage.clear();

    TestBed.configureTestingModule({});
    store = TestBed.inject(CartStore);
  });

  it('starts empty', () => {
    expect(store.isEmpty()).toBe(true);
    expect(store.count()).toBe(0);
    expect(store.subtotal().amountCents).toBe(0);
  });

  it('adds a product', () => {
    store.add(makeProduct());

    expect(store.count()).toBe(1);
    expect(store.items()).toHaveLength(1);
    expect(store.subtotal().amountCents).toBe(3999);
  });

  it('merges a repeat add into the existing line rather than duplicating it', () => {
    store.add(makeProduct());
    store.add(makeProduct(), 2);

    // One LINE, three UNITS. Getting this wrong is the classic cart bug, and
    // it is exactly the kind of logic that belongs in a store rather than
    // spread across the components that call it.
    expect(store.items()).toHaveLength(1);
    expect(store.count()).toBe(3);
    expect(store.subtotal().amountCents).toBe(3999 * 3);
  });

  it('keeps separate lines for different products', () => {
    store.add(makeProduct());
    store.add(makeProduct({ id: 'p-002', price: { amountCents: 2450, currency: 'USD' } }));

    expect(store.items()).toHaveLength(2);
    expect(store.subtotal().amountCents).toBe(3999 + 2450);
  });

  it('removes a line', () => {
    store.add(makeProduct());
    store.add(makeProduct({ id: 'p-002' }));

    store.remove('p-001');

    expect(store.items()).toHaveLength(1);
    expect(store.quantityOf('p-001')).toBe(0);
  });

  it('treats setQuantity(0) as a removal', () => {
    store.add(makeProduct());
    store.setQuantity('p-001', 0);

    expect(store.isEmpty()).toBe(true);
  });

  it('clamps quantity to the allowed range', () => {
    store.add(makeProduct());

    store.setQuantity('p-001', 1000);
    expect(store.quantityOf('p-001')).toBe(99);

    store.setQuantity('p-001', 2.7);
    expect(store.quantityOf('p-001')).toBe(2);
  });

  /**
   * THE REGRESSION TEST FOR DEMO 1 ON THE /learn PAGE.
   *
   * A mutating implementation would still pass every assertion above, because
   * the DATA would be correct — only the DOM would be stale. This test catches
   * the mutation itself by checking that the array REFERENCE changed.
   *
   * That is the honest way to test for it. Note what it implies: the bug is
   * invisible to normal state assertions, which is exactly why it reaches
   * production.
   */
  it('produces a new array reference on every mutation (never mutates in place)', () => {
    const before = store.items();
    store.add(makeProduct());
    const after = store.items();

    expect(after).not.toBe(before);
    expect(before).toHaveLength(0); // the old array is genuinely untouched
  });

  it('derives count and subtotal rather than storing them', () => {
    store.add(makeProduct(), 2);
    const countBefore = store.count();

    store.setQuantity('p-001', 5);

    // If count were a stored signal updated by hand, this assertion is where
    // it would drift — see demo 8 on the /learn page.
    expect(countBefore).toBe(2);
    expect(store.count()).toBe(5);
    expect(store.subtotal().amountCents).toBe(3999 * 5);
  });

  it('restores a persisted cart from localStorage', () => {
    store.add(makeProduct());

    /**
     * ⚠️ `TestBed.tick()` IS REQUIRED HERE, and the reason is worth knowing.
     *
     * EFFECTS ARE ASYNCHRONOUS. Writing a signal SCHEDULES the effects that
     * depend on it; it does not run them. Without this line the test failed
     * with "expected +0 to be 1", because the localStorage-syncing effect had
     * not run yet when we tore the injector down.
     *
     * `TestBed.tick()` flushes pending effects and change detection
     * synchronously. It is the zoneless-era replacement for calling
     * `fixture.detectChanges()`, and the equivalent of React Testing Library's
     * `act()` — the same idea for the same reason.
     *
     * RULE OF THUMB: if a test asserts on something an `effect()` produced,
     * it needs a tick first. If it asserts only on signals and computeds, it
     * does not — those are pull-based and always current.
     */
    TestBed.tick();

    // A brand-new injector, simulating a page reload.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const reloaded = TestBed.inject(CartStore);

    expect(reloaded.count()).toBe(1);
    expect(reloaded.items()[0]?.productId).toBe('p-001');
  });

  it('ignores corrupted localStorage instead of crashing', () => {
    // localStorage is a trust boundary like any other. A previous app version,
    // or a user with devtools open, can put anything here.
    localStorage.setItem('bean-and-brew.cart', '{"not":"an array"}');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const recovered = TestBed.inject(CartStore);

    expect(recovered.isEmpty()).toBe(true);
  });
});
