import { HttpInterceptorFn } from '@angular/common/http';

/**
 * ============================================================================
 * Attach X-Correlation-Id to every outgoing request
 * ============================================================================
 *
 * WHAT A CORRELATION ID IS FOR
 * When a customer says "it broke at 3pm", a correlation id is how you find the
 * exact request in the backend logs. Every frontend that has ever had a
 * production incident eventually adds one.
 *
 * WHY THIS IS THE FIRST INTERCEPTOR YOU SHOULD READ
 * It is the simplest possible interceptor, and it demonstrates the one thing
 * about them that surprises React developers: `HttpRequest` is IMMUTABLE.
 *
 *   req.headers.set('X-Correlation-Id', id);   // ← does nothing. No error.
 *   req = req.clone({ setHeaders: { ... } });  // ← the only way
 *
 * If you mutate the request and wonder why the header never arrives, this is
 * why. The API prints every correlation id it receives — run `npm run dev`,
 * click around, and watch the api pane to confirm this code runs.
 *
 * THE AXIOS VERSION you are replacing:
 *
 *   axios.interceptors.request.use(config => {
 *     config.headers['X-Correlation-Id'] = crypto.randomUUID();
 *     return config;   // mutation is fine there; here it is not
 *   });
 */
export const correlationIdInterceptor: HttpInterceptorFn = (req, next) => {
  const correlationId = crypto.randomUUID();

  // `clone` returns a NEW request. The original is untouched.
  const withHeader = req.clone({
    setHeaders: { 'X-Correlation-Id': correlationId },
  });

  return next(withHeader);
};
