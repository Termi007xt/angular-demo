import { Router } from 'express';
import { PRODUCTS, reviewsFor } from '../data/products.js';
import { flaky, slow } from '../middleware/latency.js';
import type { ProductDto, ProductListDto } from '../types.js';

export const productsRouter: Router = Router();

const DEFAULT_LIMIT = 6;

/** Read one query-string value as a string, tolerating arrays and absence. */
function readParam(value: unknown): string | null {
  if (typeof value === 'string' && value.trim() !== '') {
    return value.trim();
  }
  return null;
}

/**
 * Read a route param as a single string.
 *
 * WHY THIS HELPER EXISTS — a real error the compiler caught while writing this
 * file. Express 5 types route params as `string | string[]`, because a wildcard
 * route like `/files/*path` produces an array of segments. The first draft of
 * this file guarded with `if (id === undefined)` and passed `id` straight to a
 * function expecting `string`. TypeScript rejected it:
 *
 *   TS2345: Argument of type 'string | string[]' is not assignable to
 *           parameter of type 'string'.
 *
 * In JavaScript that mistake compiles, runs, and fails only on the one route
 * shape that produces an array — usually in production. This is a small,
 * concrete instance of the argument the whole repo is making.
 */
function routeParam(value: string | readonly string[] | undefined): string | null {
  if (typeof value === 'string' && value !== '') {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === 'string') {
    return value[0];
  }
  return null;
}

/**
 * GET /api/products?q=&category=&cursor=&limit=
 *
 * Cursor-paginated. The cursor is an opaque string as far as the client is
 * concerned — that is the whole contract. (It happens to encode an offset,
 * but the frontend must not know or care, and the Angular code treats it as
 * opaque.)
 */
productsRouter.get('/', (req, res) => {
  const q = readParam(req.query['q']);
  const category = readParam(req.query['category']);
  const cursor = readParam(req.query['cursor']);
  const limitParam = readParam(req.query['limit']);

  const limit = limitParam === null ? DEFAULT_LIMIT : Math.min(24, Math.max(1, Number(limitParam)));

  let filtered: readonly ProductDto[] = PRODUCTS;

  if (category !== null && category !== 'all') {
    filtered = filtered.filter((p) => p.category === category);
  }

  if (q !== null) {
    const needle = q.toLowerCase();
    filtered = filtered.filter(
      (p) =>
        p.name.toLowerCase().includes(needle) ||
        p.description.toLowerCase().includes(needle) ||
        p.category.toLowerCase().includes(needle),
    );
  }

  const offset = cursor === null ? 0 : Number.parseInt(cursor.replace('c-', ''), 10);
  const safeOffset = Number.isFinite(offset) && offset > 0 ? offset : 0;

  const page = filtered.slice(safeOffset, safeOffset + limit);
  const nextOffset = safeOffset + limit;

  const body: ProductListDto = {
    items: page,
    next_cursor: nextOffset < filtered.length ? `c-${nextOffset}` : null,
    total_count: filtered.length,
  };

  res.json(body);
});

/**
 * GET /api/products/recommendations
 *
 * DELIBERATELY FLAKY — fails about 40% of the time with a 503.
 *
 * This route must be declared BEFORE `/:id`, or Express will match
 * "recommendations" as an id. That ordering bug is one of the most common in
 * any Express codebase, and it is left here as a visible, commented example
 * rather than quietly avoided.
 *
 * On the Angular side this drives:
 *   - the retry interceptor (backoff on idempotent GETs)
 *   - the `@defer (on viewport)` error block
 *   - `resource.reload()` wired to a Retry button
 */
productsRouter.get('/recommendations', flaky(0.4), (_req, res) => {
  const picks = [...PRODUCTS]
    .filter((p) => p.in_stock)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);

  res.json({ items: picks, next_cursor: null, total_count: picks.length } satisfies ProductListDto);
});

/** GET /api/products/:id */
productsRouter.get('/:id', (req, res) => {
  // Express guarantees a value here at runtime, but the type system does not
  // know that — and writing `req.params['id']!` to shut it up is exactly the
  // habit this repo argues against. `routeParam` narrows honestly instead.
  const id = routeParam(req.params['id']);
  if (id === null) {
    res.status(400).json({ message: 'Missing product id.' });
    return;
  }

  const product = PRODUCTS.find((p) => p.id === id || p.slug === id);
  if (product === undefined) {
    res.status(404).json({ message: `No product with id "${id}".` });
    return;
  }

  res.json(product);
});

/**
 * GET /api/products/:id/reviews
 *
 * DELIBERATELY SLOW — about 1200ms.
 *
 * Reviews sit below the fold on the product page, so this is the natural
 * demonstration of `@defer (on viewport)`: the page renders instantly, and
 * the reviews chunk is neither downloaded nor requested until you scroll.
 *
 * In React this would have been React.lazy + Suspense + an IntersectionObserver
 * you wrote yourself. Here it is four lines of template.
 */
productsRouter.get('/:id/reviews', slow(1200), (req, res) => {
  const id = routeParam(req.params['id']);
  if (id === null) {
    res.status(400).json({ message: 'Missing product id.' });
    return;
  }

  res.json({ items: reviewsFor(id) });
});
