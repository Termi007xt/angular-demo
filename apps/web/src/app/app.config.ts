import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, ErrorHandler, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withViewTransitions,
} from '@angular/router';
import { provideRuntimeConfig } from './core/config/load-runtime-config';
import { AppErrorHandler } from './core/error/app-error-handler';
import { authInterceptor } from './core/http/auth-interceptor';
import { correlationIdInterceptor } from './core/http/correlation-id-interceptor';
import { errorInterceptor } from './core/http/error-interceptor';
import { retryInterceptor } from './core/http/retry-interceptor';
import { routes } from './app.routes';

/**
 * ============================================================================
 * app.config.ts — where the whole application is wired
 * ============================================================================
 *
 * This one file replaces, roughly:
 *
 *   REACT                                    ANGULAR
 *   ─────────────────────────────────────    ──────────────────────────────
 *   <BrowserRouter> + route config           provideRouter(routes, …)
 *   axios instance + interceptors            provideHttpClient(withInterceptors)
 *   <QueryClientProvider>                    (nothing — httpResource is built in)
 *   <ErrorBoundary>                          { provide: ErrorHandler, … }
 *   <ConfigContext.Provider>                 provideRuntimeConfig()
 *   <ThemeProvider> / any other provider     a provider entry here
 *
 * The React version is a PYRAMID in JSX:
 *
 *   <QueryClientProvider client={qc}>
 *     <ConfigContext.Provider value={config}>
 *       <AuthProvider>
 *         <ThemeProvider>
 *           <BrowserRouter><App /></BrowserRouter>
 *         </ThemeProvider>
 *       </AuthProvider>
 *     </ConfigContext.Provider>
 *   </QueryClientProvider>
 *
 * ...and its nesting order carries meaning you have to infer by reading it.
 * Here it is a flat array, and services declared `providedIn: 'root'` do not
 * need to appear at all — they register themselves and tree-shake away if
 * nothing injects them.
 *
 * NOTE WHAT IS *NOT* HERE: no `provideZoneChangeDetection`, no `zone.js`
 * import in main.ts, no polyfills entry. Angular 22 is ZONELESS by default.
 * If you see a tutorial adding `provideExperimentalZonelessChangeDetection()`,
 * that was the v17–v19 spelling; you no longer need it.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    /**
     * Reports uncaught errors from global listeners (window.onerror,
     * unhandledrejection) through Angular's ErrorHandler instead of letting
     * them vanish into the console.
     */
    provideBrowserGlobalErrorListeners(),

    /** Fetches /config.json before the first render. */
    provideRuntimeConfig(),

    provideRouter(
      routes,

      /**
       * THE HIGH-VALUE ONE. `withComponentInputBinding()` binds route params,
       * query params and route `data` directly to signal inputs:
       *
       *   route:      { path: 'p/:id', … }
       *   component:  readonly id = input.required<string>();
       *
       * That is it. No `useParams()`, no injecting `ActivatedRoute`, no
       * subscribing to `paramMap`, and — because it is an input — the value
       * is type-checked and the component is trivially testable by setting
       * the input directly.
       */
      withComponentInputBinding(),

      /**
       * Restore scroll position on back/forward, and scroll to the top on
       * forward navigation. React Router leaves this to you; nearly every
       * React app ends up with a hand-rolled <ScrollRestoration> or a
       * useEffect that nobody quite trusts.
       */
      withInMemoryScrolling({
        scrollPositionRestoration: 'enabled',
        anchorScrolling: 'enabled',
      }),

      /**
       * Uses the browser's View Transitions API to cross-fade between routes
       * where supported, and does nothing where it is not. One line.
       */
      withViewTransitions(),
    ),

    provideHttpClient(
      /**
       * Use `fetch` rather than `XMLHttpRequest` under the hood. Required for
       * proper request cancellation and for SSR. New apps should always have
       * this on.
       */
      withFetch(),

      /**
       * ORDER MATTERS AND IS EASY TO GET WRONG.
       *
       * Requests travel DOWN this list; responses travel back UP it.
       *
       *   correlationId → auth → retry → error → [network]
       *
       * Consequences of this particular order:
       *   · every request, including retried ones, carries a correlation id
       *   · the auth header is attached before retry, so a retried request is
       *     still authenticated
       *   · retries happen INSIDE the error mapper, so we retry the raw
       *     HttpErrorResponse and only convert to an AppError once we have
       *     genuinely given up
       *
       * Put `error` first instead and retry would never see a failure,
       * because the error interceptor would already have swallowed and
       * transformed it.
       */
      withInterceptors([
        correlationIdInterceptor,
        authInterceptor,
        retryInterceptor,
        errorInterceptor,
      ]),
    ),

    /**
     * `useClass`, not `useValue`, so Angular constructs it through DI and its
     * own `inject(ToastService)` call works.
     */
    { provide: ErrorHandler, useClass: AppErrorHandler },
  ],
};
