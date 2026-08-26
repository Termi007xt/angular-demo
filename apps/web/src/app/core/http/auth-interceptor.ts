import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthStore } from '../auth/auth-store';

/**
 * ============================================================================
 * Attach the bearer token, if we have one
 * ============================================================================
 *
 * THE ONE LINE THAT MATTERS: `inject(AuthStore)` — inside a plain function.
 *
 * That is the thing you cannot do with an axios interceptor. There, you would
 * import a token-getting singleton:
 *
 *   import { getToken } from '../auth/token-store';        // hard-wired
 *   axios.interceptors.request.use(c => {
 *     c.headers.Authorization = `Bearer ${getToken()}`;
 *     return c;
 *   });
 *
 * ...and in a test you would have to mock the module path to change it.
 *
 * Here the dependency is resolved through the injector, so a test does:
 *
 *   TestBed.configureTestingModule({
 *     providers: [{ provide: AuthStore, useValue: fakeAuthStore }],
 *   });
 *
 * No module registry, no path juggling, no `vi.mock` hoisting rules to
 * remember. This is the concrete payoff of "DI replaces imports" — it does not
 * look like much until you write the test.
 *
 * WHY `inject()` WORKS HERE
 * Angular calls interceptor functions inside an injection context. That is the
 * whole rule — not "top level of a component", not "unconditionally", just
 * "somewhere Angular has an injector on hand". Field initialisers,
 * constructors, guards, resolvers, interceptors and initializers all qualify.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthStore);
  const token = auth.token();

  // Reading a signal (`auth.token()`) inside an interceptor is fine — it is a
  // plain synchronous read, not a subscription. There is nothing to clean up.
  if (token === null) {
    return next(req);
  }

  return next(
    req.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    }),
  );
};
