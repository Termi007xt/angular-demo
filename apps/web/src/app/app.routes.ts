import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth-guard';
import { CART_LESSON } from './features/cart/cart.lesson';
import { CATALOG_LESSON } from './features/catalog/catalog.lesson';
import { CHECKOUT_LESSON } from './features/checkout/checkout.lesson';
import { LEARN_LESSON } from './features/learn/learn.lesson';
import { ORDERS_LESSON } from './features/orders/orders.lesson';
import { PRODUCT_LESSON } from './features/product/product.lesson';

/**
 * ============================================================================
 * The route table
 * ============================================================================
 *
 * `loadComponent` is the lazy-loading primitive. The dynamic `import()` puts
 * this component and everything it imports into its own chunk, downloaded on
 * first navigation to the route. EVERY feature route here is lazy — the
 * migration guide's §5 rule 2, and the main lever you have over initial bundle
 * size. Run `npm run build` and read the "Lazy chunk files" table to see it.
 *
 * REACT ROUTER COMPARISON
 *
 *   { path: '/p/:id', lazy: () => import('./ProductPage') }
 *
 * Nearly identical. Two differences worth knowing:
 *
 *   1. There is no Suspense boundary. The router simply waits for the chunk.
 *      If you want a progress bar, subscribe to router events or use
 *      withViewTransitions() for a cross-fade (already enabled).
 *
 *   2. `data` on a route is available to the component as an input (thanks to
 *      withComponentInputBinding) AND to anything that walks the activated
 *      route tree. This app uses it to carry the teaching Lesson for the
 *      explain panel — see core/learning/lesson-service.ts.
 *
 * `title` sets document.title on navigation. React Router needs a
 * meta-framework or a useEffect for this.
 */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Bean & Brew — Shop',
    loadComponent: () =>
      import('./features/catalog/feature/catalog-page').then((m) => m.CatalogPage),
    data: { lesson: CATALOG_LESSON },
  },

  {
    // `:id` binds to `input.required<string>()` named `id` on the component,
    // because withComponentInputBinding() is enabled in app.config.ts.
    path: 'p/:id',
    title: 'Bean & Brew — Product',
    loadComponent: () =>
      import('./features/product/feature/product-page').then((m) => m.ProductPage),
    data: { lesson: PRODUCT_LESSON },
  },

  {
    path: 'cart',
    title: 'Bean & Brew — Cart',
    loadComponent: () => import('./features/cart/feature/cart-page').then((m) => m.CartPage),
    data: { lesson: CART_LESSON },
  },

  {
    path: 'checkout',
    title: 'Bean & Brew — Checkout',
    loadComponent: () =>
      import('./features/checkout/feature/checkout-page').then((m) => m.CheckoutPage),
    data: { lesson: CHECKOUT_LESSON },
  },

  {
    path: 'orders',
    title: 'Bean & Brew — Orders',
    /**
     * A GUARDED route.
     *
     * `canActivate` runs BEFORE `loadComponent`. So an unauthenticated visitor
     * is redirected without ever downloading the orders chunk — which is the
     * concrete advantage over React's <RequireAuth> wrapper, where the
     * protected component's module is fetched and mounted before the redirect
     * renders.
     */
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/orders/feature/orders-page').then((m) => m.OrdersPage),
    data: { lesson: ORDERS_LESSON },
  },

  {
    path: 'learn',
    title: 'Bean & Brew — Broken on purpose',
    loadComponent: () => import('./features/learn/feature/learn-page').then((m) => m.LearnPage),
    data: { lesson: LEARN_LESSON },
  },

  {
    path: 'sign-in',
    title: 'Bean & Brew — Sign in',
    loadComponent: () =>
      import('./features/auth/feature/sign-in-page').then((m) => m.SignInPage),
  },

  /**
   * Unknown URLs fall through to the catalog.
   *
   * A wildcard must be LAST — routes are matched top to bottom and the first
   * match wins. Putting `**` earlier silently swallows everything below it,
   * which is the single most common Angular routing bug and produces a blank
   * page with no error.
   */
  {
    path: '**',
    redirectTo: '',
  },
];
