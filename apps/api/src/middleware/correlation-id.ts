import type { RequestHandler } from 'express';

/**
 * Logs the `X-Correlation-Id` header that the Angular app attaches to every
 * outgoing request.
 *
 * WHY THIS EXISTS: an HTTP interceptor is one of those things that is easy to
 * describe and hard to believe. You write `correlationIdInterceptor`, you add
 * it to `provideHttpClient(withInterceptors([...]))`, and then... nothing
 * visibly changes in the browser.
 *
 * This middleware prints the header in the API terminal, so the interceptor
 * has an observable effect. Run `npm run dev`, click around the app, and watch
 * the api pane. Every line proves the interceptor ran.
 *
 * THE REACT EQUIVALENT you are replacing:
 *
 *   // axios
 *   axios.interceptors.request.use(config => {
 *     config.headers['X-Correlation-Id'] = crypto.randomUUID();
 *     return config;
 *   });
 *
 * The difference is not the concept — it is that the Angular version is a
 * plain function that can `inject()` services, is registered through DI, and
 * can therefore be swapped in tests without touching a module registry.
 */
export const correlationIdLogger: RequestHandler = (req, _res, next) => {
  // `noPropertyAccessFromIndexSignature` is on, so we use bracket access for
  // headers — TypeScript will not let us write `req.headers.x_correlation_id`
  // on an index-signature type. This flag exists to stop typos becoming
  // silent `undefined`s.
  const correlationId = req.headers['x-correlation-id'];
  const label = typeof correlationId === 'string' ? correlationId : '— none —';

  console.log(`  ${req.method} ${req.originalUrl}  ·  correlation-id: ${label}`);
  next();
};
