import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { AppError } from '../error/app-error';

/**
 * ============================================================================
 * Turn every HTTP failure into a typed domain error, once, in one place
 * ============================================================================
 *
 * WITHOUT THIS INTERCEPTOR, every component that calls the API has to know
 * about `HttpErrorResponse`, check `err.status`, dig `field_errors` out of
 * `err.error`, and decide what a 503 means. That knowledge gets copy-pasted,
 * drifts, and eventually one screen shows a raw stack trace to a customer.
 *
 * WITH IT, components only ever see `AppError` — a five-variant union they
 * can exhaustively handle. The mapping lives here.
 *
 * REACT COMPARISON
 * This is `axios.interceptors.response.use(ok, mapError)`. Two differences
 * worth noticing:
 *
 *   1. It is a plain function, not a registration on a shared mutable client.
 *      That means it can be tested by calling it, and swapped per-test through
 *      DI rather than by resetting global axios state between tests.
 *
 *   2. It can `inject()` things. A real app would inject a logger or a toast
 *      service here. You cannot cleanly inject anything into an axios
 *      interceptor — you import a singleton and hope.
 *
 * ORDER MATTERS. In app.config.ts the chain is:
 *     correlationId → auth → retry → error
 * Requests flow down that list, responses flow back UP it. So `error` sees the
 * response first on the way back, and `retry` sits inside it — meaning retries
 * happen BEFORE we convert the failure into an AppError. That is deliberate:
 * you do not want to map an error you are about to retry.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    catchError((error: unknown) => {
      return throwError(() => mapToAppError(error));
    }),
  );

function mapToAppError(error: unknown): AppError {
  if (!(error instanceof HttpErrorResponse)) {
    return { kind: 'unknown', message: 'Something went wrong.' };
  }

  // status 0 means the request never got a response: offline, CORS, refused.
  if (error.status === 0) {
    return {
      kind: 'network',
      message: 'No response from the server.',
    };
  }

  if (error.status === 401 || error.status === 403) {
    return { kind: 'unauthorized', message: readMessage(error) };
  }

  if (error.status === 422) {
    return {
      kind: 'validation',
      message: readMessage(error),
      fieldErrors: readFieldErrors(error),
    };
  }

  return {
    kind: 'http',
    status: error.status,
    message: readMessage(error),
  };
}

function readMessage(error: HttpErrorResponse): string {
  const body: unknown = error.error;
  if (typeof body === 'object' && body !== null && 'message' in body) {
    const message = (body as { message: unknown }).message;
    if (typeof message === 'string') {
      return message;
    }
  }
  return error.statusText || 'Request failed.';
}

/**
 * Pull `field_errors` out of a 422 body and convert the wire's snake_case
 * envelope into something the form layer can use directly.
 *
 * The KEYS are left exactly as the server sent them (`customerName`,
 * `address.postcode`) because those are field PATHS agreed with the backend,
 * not data. Renaming them here would break the contract silently.
 */
function readFieldErrors(error: HttpErrorResponse): Readonly<Record<string, string>> {
  const body: unknown = error.error;
  if (typeof body !== 'object' || body === null || !('field_errors' in body)) {
    return {};
  }

  const raw = (body as { field_errors: unknown }).field_errors;
  if (typeof raw !== 'object' || raw === null) {
    return {};
  }

  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === 'string') {
      result[key] = value;
    }
  }
  return result;
}
