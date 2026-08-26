import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { retry, throwError, timer } from 'rxjs';

/**
 * ============================================================================
 * Opt-in retry with exponential backoff
 * ============================================================================
 *
 * `HttpContext` is a per-request bag of typed values that interceptors can
 * read. React has no equivalent — with axios you would smuggle a flag onto
 * `config` and hope nothing else uses the same key.
 *
 * HOW A CALLER OPTS IN:
 *
 *   this.http.get<Thing>('/api/thing', {
 *     context: new HttpContext().set(RETRY_COUNT, 2),
 *   });
 *
 * WHY OPT-IN RATHER THAN RETRY-EVERYTHING
 * Retrying is only safe for idempotent requests. Automatically retrying a
 * POST can charge a customer twice. Making it explicit per call site means the
 * person who knows whether the endpoint is idempotent is the person who
 * decides — which is the only workable rule.
 *
 * WHAT YOU WILL SEE IN THIS APP
 * `GET /api/products/recommendations` fails about 40% of the time on purpose,
 * and asks for 1 retry. So the strip you actually see fails roughly 40% × 40%
 * ≈ 16% of the time — often enough to demonstrate the error UI, rare enough
 * that the retry is visibly doing something. Watch the api terminal: on a
 * failure you will see the same request logged twice.
 */
export const RETRY_COUNT = new HttpContextToken<number>(() => 0);

export const retryInterceptor: HttpInterceptorFn = (req, next) => {
  const count = req.context.get(RETRY_COUNT);

  // Belt and braces: never retry a non-GET even if someone sets the token.
  if (count <= 0 || req.method !== 'GET') {
    return next(req);
  }

  return next(req).pipe(
    retry({
      count,
      delay: (error: unknown, attempt: number) => {
        // Do not retry client errors. A 404 will still be a 404 in 200ms, and
        // a 401 needs a token refresh, not a repeat.
        if (error instanceof HttpErrorResponse && error.status < 500 && error.status !== 0) {
          return throwError(() => error);
        }

        // Exponential backoff: 200ms, 400ms, 800ms…
        // `timer` returns an Observable that emits once after a delay; `retry`
        // waits for it before trying again.
        const waitMs = 200 * 2 ** (attempt - 1);
        return timer(waitMs);
      },
    }),
  );
};
