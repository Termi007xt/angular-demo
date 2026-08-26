import { Router } from 'express';
import { PRODUCTS } from '../data/products.js';
import type { MeDto, RuntimeConfigDto } from '../types.js';

export const configRouter: Router = Router();
export const meRouter: Router = Router();
export const imagesRouter: Router = Router();

/**
 * GET /config.json
 *
 * Served OUTSIDE /api on purpose — it is infrastructure, not domain data.
 *
 * The Angular app fetches this before bootstrap finishes and provides it as an
 * `InjectionToken`. See `core/config/load-runtime-config.ts`.
 *
 * WHAT THIS REPLACES FOR YOU: `process.env.REACT_APP_API_URL` and friends.
 * Those are substituted at BUILD time, so every environment needs its own
 * build. Fetching config at RUNTIME means one artifact, promoted unchanged
 * from dev to staging to prod — which is also what makes "the staging build
 * passed but prod broke" much rarer.
 */
configRouter.get('/config.json', (_req, res) => {
  const config: RuntimeConfigDto = {
    api_base_url: '/api',
    currency: 'USD',
    feature_flags: {
      // Flip this to false, reload, and the recommendations strip disappears —
      // without a rebuild. That is the point of runtime config.
      recommendations: true,
      gift_wrap: true,
      // Turns the in-app teaching panel on by default.
      explain_panel: true,
    },
  };

  res.json(config);
});

/**
 * GET /api/me
 *
 * Returns 401 unless an `Authorization: Bearer <token>` header is present.
 *
 * The token itself is not validated — this is a workshop, not an auth system.
 * What matters is that the header must be attached by the auth interceptor,
 * which proves the interceptor chain runs in the right order:
 * correlation-id → auth → retry → error.
 */
meRouter.get('/me', (req, res) => {
  const authorization = req.headers['authorization'];

  if (typeof authorization !== 'string' || !authorization.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Sign in to view your orders.' });
    return;
  }

  const name = decodeURIComponent(authorization.replace('Bearer ', '')) || 'Workshop User';
  const me: MeDto = {
    id: 'u-1',
    name,
    email: `${name.toLowerCase().replace(/\s+/g, '.')}@example.com`,
  };

  res.json(me);
});

/**
 * GET /images/:file
 *
 * Generates a placeholder SVG per product.
 *
 * WHY NOT REAL PHOTOS: this repo must work with the network unplugged. Remote
 * image URLs would make the app look broken offline, and bundling a dozen
 * JPEGs would bloat the repo for no teaching benefit. Generated SVGs are
 * deterministic, tiny, and still exercise `NgOptimizedImage` (which needs real
 * width/height and a real URL to do its job).
 */
imagesRouter.get('/images/:file', (req, res) => {
  const file = req.params['file'];
  if (file === undefined) {
    res.status(400).send('Missing image name.');
    return;
  }

  const id = file.replace('.svg', '');
  const product = PRODUCTS.find((p) => p.id === id);
  const label = product?.name ?? 'Bean & Brew';
  const category = product?.category ?? 'brewers';

  const palette: Record<string, readonly [string, string]> = {
    brewers: ['#1f3a5f', '#4a7fb5'],
    grinders: ['#4a2c2a', '#a4633f'],
    accessories: ['#20423a', '#4f9c86'],
  };
  const [from, to] = palette[category] ?? palette['brewers'] ?? ['#333', '#777'];

  // Wrap long names onto two lines so the label stays inside the box.
  const words = label.split(' ');
  const mid = Math.ceil(words.length / 2);
  const line1 = words.slice(0, mid).join(' ');
  const line2 = words.slice(mid).join(' ');

  const escape = (s: string): string =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480" role="img" aria-label="${escape(label)}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${from}"/>
      <stop offset="100%" stop-color="${to}"/>
    </linearGradient>
  </defs>
  <rect width="640" height="480" fill="url(#g)"/>
  <circle cx="512" cy="96" r="150" fill="#ffffff" opacity="0.06"/>
  <circle cx="96" cy="416" r="110" fill="#000000" opacity="0.08"/>
  <text x="48" y="360" font-family="Georgia, serif" font-size="42" fill="#ffffff" opacity="0.95">${escape(line1)}</text>
  <text x="48" y="410" font-family="Georgia, serif" font-size="42" fill="#ffffff" opacity="0.95">${escape(line2)}</text>
  <text x="48" y="72" font-family="system-ui, sans-serif" font-size="18" letter-spacing="4" fill="#ffffff" opacity="0.7">${escape(category.toUpperCase())}</text>
</svg>`;

  res.type('image/svg+xml').set('Cache-Control', 'public, max-age=3600').send(svg);
});
