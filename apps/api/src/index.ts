import express from 'express';
import { correlationIdLogger } from './middleware/correlation-id.js';
import { ordersRouter } from './routes/orders.js';
import { productsRouter } from './routes/products.js';
import { configRouter, imagesRouter, meRouter } from './routes/misc.js';

/**
 * ============================================================================
 * Bean & Brew API — the deliberately imperfect backend
 * ============================================================================
 *
 * Runs on http://localhost:4000
 *
 * NOTE ON CORS: there isn't any, and that is intentional.
 *
 * The Angular dev server proxies `/api` and `/config.json` to this process
 * (see apps/web/proxy.conf.json), so from the browser's point of view
 * everything is same-origin and CORS never enters the picture.
 *
 * If you came from Create React App or Vite you have done this before —
 * `"proxy": "http://localhost:4000"` in package.json, or `server.proxy` in
 * vite.config. Angular's version is `proxy.conf.json` wired into angular.json.
 * Same idea, different file.
 *
 * The reason to prefer a proxy over `app.use(cors())` in development is that
 * the proxy matches how the app is actually deployed (one origin, a reverse
 * proxy in front), whereas enabling CORS in dev hides an entire class of
 * problem until production.
 */

const app = express();
const PORT = 4000;

app.use(express.json());

// Logs the X-Correlation-Id header the Angular interceptor attaches.
// This is what makes the interceptor observable rather than theoretical.
app.use(correlationIdLogger);

app.use('/', configRouter);
app.use('/', imagesRouter);
app.use('/api/products', productsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api', meRouter);

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log('');
  console.log('  ☕  Bean & Brew API');
  console.log(`      http://localhost:${PORT}`);
  console.log('');
  console.log('      Deliberate misbehaviour, so the frontend has real problems to solve:');
  console.log('        GET /api/products/:id/reviews   ~1200ms  → drives @defer');
  console.log('        GET /api/products/recommendations  ~40% 503  → drives retry + error UI');
  console.log('        GET /api/orders?q=              150–900ms jitter → drives switchMap');
  console.log('        POST /api/orders                422 + field_errors → drives Signal Forms');
  console.log('        GET /api/me                     401 without Authorization → drives the interceptor');
  console.log('');
  console.log('      Watch this pane while you click around the app.');
  console.log('');
});
