// @ts-nocheck
/**
 * ============================================================================
 * REACT REFERENCE — the cart store, three ways
 * ============================================================================
 *
 * Compare with `cart-store.ts`. This file shows the three shapes a React team
 * actually reaches for, so you can see what `@Injectable` + signals replaces.
 *
 * THE HEADLINE DIFFERENCES:
 *
 *   · No provider component. `inject(CartStore)` works from anywhere, because
 *     `providedIn: 'root'` registers it with the injector rather than with a
 *     position in the component tree.
 *
 *   · Read-only enforcement is a TYPE, not a convention. `asReadonly()`
 *     returns `Signal<T>`, which has no `.set`. A component that tries to
 *     write does not compile. None of the versions below can do that.
 *
 *   · Derived values are defined ONCE on the store, not memoised in every
 *     consumer.
 *
 *   · Granularity. In the Context version, EVERY consumer re-renders when ANY
 *     part of the value changes. With signals, a component reading only
 *     `count()` is untouched when an item's name changes.
 */

import { createContext, useCallback, useContext, useMemo, useReducer, useState } from 'react';
import { create } from 'zustand';

/* ---------------------------------------------------------------------------
 * OPTION 1 — Zustand. The closest analogue, and the fairest comparison.
 * ------------------------------------------------------------------------- */

export const useCartStore = create((set, get) => ({
  items: [],

  add: (product, quantity = 1) =>
    set((state) => {
      const existing = state.items.find((i) => i.productId === product.id);
      if (!existing) {
        return { items: [...state.items, toCartItem(product, quantity)] };
      }
      return {
        items: state.items.map((i) =>
          i.productId === product.id ? { ...i, quantity: i.quantity + quantity } : i,
        ),
      };
    }),

  remove: (productId) =>
    set((state) => ({ items: state.items.filter((i) => i.productId !== productId) })),

  clear: () => set({ items: [] }),
}));

// ⚠️ Nothing stops a component doing this:
//      const { items, clear } = useCartStore();
//      clear();                       // from a presentational component
// The Angular equivalent does not compile.

// Derived values must be memoised in EVERY component that wants them, or
// recomputed on every render. There is no single place to define `count`.
export function useCartCount() {
  const items = useCartStore((s) => s.items);
  return useMemo(() => items.reduce((n, i) => n + i.quantity, 0), [items]);
}

/* ---------------------------------------------------------------------------
 * OPTION 2 — Context + useReducer. No dependency, but a provider pyramid.
 * ------------------------------------------------------------------------- */

const CartContext = createContext(null);

function cartReducer(state, action) {
  switch (action.type) {
    case 'add':
      return { ...state, items: [...state.items, action.item] };
    case 'remove':
      return { ...state, items: state.items.filter((i) => i.productId !== action.id) };
    case 'clear':
      return { ...state, items: [] };
    default:
      return state;
  }
}

export function CartProvider({ children }) {
  const [state, dispatch] = useReducer(cartReducer, { items: [] });

  // Without this useMemo, the context value is a new object on every render
  // and EVERY consumer re-renders — the demo-5 problem, at application scale.
  const value = useMemo(
    () => ({
      items: state.items,
      count: state.items.reduce((n, i) => n + i.quantity, 0),
      add: (product, quantity = 1) =>
        dispatch({ type: 'add', item: toCartItem(product, quantity) }),
      remove: (id) => dispatch({ type: 'remove', id }),
      clear: () => dispatch({ type: 'clear' }),
    }),
    [state.items],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  // Every consumer must handle a null that cannot actually happen — because
  // the type system does not know the provider is always present.
  if (context === null) throw new Error('useCart must be used inside <CartProvider>');
  return context;
}

// ...and the app must be wrapped:
//
//   <CartProvider>
//     <AuthProvider>
//       <ConfigProvider>
//         <App />
//
// The Angular equivalent is: nothing. Services register themselves.

/* ---------------------------------------------------------------------------
 * OPTION 3 — the one teams write first, and regret.
 * ------------------------------------------------------------------------- */

export function AppWithLiftedState() {
  const [items, setItems] = useState([]);

  // Now `items` and every setter has to be threaded down through Layout →
  // Header → CartBadge, and separately through Routes → CatalogPage →
  // ProductGrid → ProductCard. Six components pass props they never read.
  //
  // This is the "prop drilling" habit the migration guide calls out: three
  // levels of passing something down means it should have been a service.
  return (
    <Layout items={items} onAdd={(p) => setItems((prev) => [...prev, p])}>
      <Routes items={items} onAdd={(p) => setItems((prev) => [...prev, p])} />
    </Layout>
  );
}

function toCartItem(product, quantity) {
  return {
    productId: product.id,
    name: product.name,
    imageUrl: product.imageUrl,
    unitPrice: product.price,
    quantity,
  };
}
