import type { ProductDto, ReviewDto } from '../types.js';

/**
 * Seed catalog for "Bean & Brew", a fictional coffee-equipment shop.
 *
 * In-memory on purpose: no database, no migrations, no Docker. The point of
 * this repo is the frontend, and a workshop that needs Postgres running is a
 * workshop half the team never starts.
 *
 * Note the deliberate variety in the data:
 *   - `rating_avg: null` on two products (nobody has rated them yet)
 *   - `in_stock: false` on two products
 *   - one product with a very long name (layout stress)
 *   - prices spanning two orders of magnitude (currency formatting stress)
 *   - `created_at` spread over months (date formatting + sorting)
 *
 * Every one of those exists to make a UI edge case reachable.
 */

const iso = (daysAgo: number): string =>
  new Date(Date.UTC(2026, 7, 25) - daysAgo * 86_400_000).toISOString();

export const PRODUCTS: readonly ProductDto[] = [
  {
    id: 'p-001',
    name: 'Aeropress Go',
    slug: 'aeropress-go',
    description:
      'A travel-sized immersion brewer. Brews a concentrated cup in about ninety seconds and packs into its own mug.',
    price_cents: 3_999,
    currency: 'USD',
    image_url: '/images/p-001.svg',
    category: 'brewers',
    rating_avg: 4.7,
    rating_count: 218,
    in_stock: true,
    related_product_ids: ['p-002', 'p-009', 'p-011'],
    created_at: iso(120),
  },
  {
    id: 'p-002',
    name: 'Hario V60 Ceramic Dripper',
    slug: 'hario-v60-ceramic-dripper',
    description:
      'The cone that started the pour-over era. Ceramic holds heat well, which keeps the extraction even from first pour to last.',
    price_cents: 2_450,
    currency: 'USD',
    image_url: '/images/p-002.svg',
    category: 'brewers',
    rating_avg: 4.5,
    rating_count: 512,
    in_stock: true,
    related_product_ids: ['p-001', 'p-010', 'p-012'],
    created_at: iso(300),
  },
  {
    id: 'p-003',
    name: 'Chemex Six-Cup Classic Series Hand-Blown Glass Coffeemaker',
    slug: 'chemex-six-cup-classic',
    description:
      'Borosilicate glass and a wooden collar. The thick filters produce a famously clean cup with almost no sediment.',
    price_cents: 4_800,
    currency: 'USD',
    image_url: '/images/p-003.svg',
    category: 'brewers',
    rating_avg: 4.6,
    rating_count: 341,
    in_stock: true,
    related_product_ids: ['p-002', 'p-012'],
    created_at: iso(220),
  },
  {
    id: 'p-004',
    name: 'Baratza Encore ESP',
    slug: 'baratza-encore-esp',
    description:
      'A conical burr grinder with forty grind settings, enough range to cover espresso through French press without swapping burrs.',
    price_cents: 19_995,
    currency: 'USD',
    image_url: '/images/p-004.svg',
    category: 'grinders',
    rating_avg: 4.8,
    rating_count: 156,
    in_stock: true,
    related_product_ids: ['p-005', 'p-006'],
    created_at: iso(60),
  },
  {
    id: 'p-005',
    name: 'Comandante C40 Hand Grinder',
    slug: 'comandante-c40',
    description:
      'Nitride-hardened steel burrs in a hand grinder. Slow, quiet, and the grind consistency embarrasses most electric machines.',
    price_cents: 29_500,
    currency: 'USD',
    image_url: '/images/p-005.svg',
    category: 'grinders',
    rating_avg: 4.9,
    rating_count: 89,
    in_stock: false,
    related_product_ids: ['p-004'],
    created_at: iso(45),
  },
  {
    id: 'p-006',
    name: '1Zpresso J-Max Hand Grinder',
    slug: '1zpresso-j-max',
    description:
      'External adjustment ring with numbered detents, so you can return to an espresso setting exactly. Built for single dosing.',
    price_cents: 24_900,
    currency: 'USD',
    image_url: '/images/p-006.svg',
    category: 'grinders',
    rating_avg: null,
    rating_count: 0,
    in_stock: true,
    related_product_ids: ['p-004', 'p-005'],
    created_at: iso(9),
  },
  {
    id: 'p-007',
    name: 'Fellow Stagg EKG Kettle',
    slug: 'fellow-stagg-ekg',
    description:
      'Variable temperature to the degree, a counterbalanced gooseneck spout, and a hold setting that keeps water at target.',
    price_cents: 16_500,
    currency: 'USD',
    image_url: '/images/p-007.svg',
    category: 'accessories',
    rating_avg: 4.4,
    rating_count: 402,
    in_stock: true,
    related_product_ids: ['p-008', 'p-002'],
    created_at: iso(150),
  },
  {
    id: 'p-008',
    name: 'Acaia Pearl S Scale',
    slug: 'acaia-pearl-s',
    description:
      'Millisecond-responsive scale with a built-in brew guide. Overkill for most people, indispensable for the rest.',
    price_cents: 26_000,
    currency: 'USD',
    image_url: '/images/p-008.svg',
    category: 'accessories',
    rating_avg: 4.3,
    rating_count: 77,
    in_stock: true,
    related_product_ids: ['p-007'],
    created_at: iso(30),
  },
  {
    id: 'p-009',
    name: 'Aeropress Metal Filter',
    slug: 'aeropress-metal-filter',
    description:
      'A reusable stainless filter. Lets more oils through than paper, which gives the cup more body and a heavier finish.',
    price_cents: 1_600,
    currency: 'USD',
    image_url: '/images/p-009.svg',
    category: 'accessories',
    rating_avg: 4.1,
    rating_count: 133,
    in_stock: true,
    related_product_ids: ['p-001'],
    created_at: iso(200),
  },
  {
    id: 'p-010',
    name: 'V60 Paper Filters (100 ct)',
    slug: 'v60-paper-filters',
    description:
      'Oxygen-bleached tabbed filters for the 02 size cone. Rinse before brewing unless you enjoy the taste of paper.',
    price_cents: 900,
    currency: 'USD',
    image_url: '/images/p-010.svg',
    category: 'accessories',
    rating_avg: 4.2,
    rating_count: 964,
    in_stock: true,
    related_product_ids: ['p-002'],
    created_at: iso(400),
  },
  {
    id: 'p-011',
    name: 'Timemore Sculptor 064S',
    slug: 'timemore-sculptor-064s',
    description:
      'A compact electric grinder with 64mm flat burrs. Fast, low retention, and quieter than anything else in its class.',
    price_cents: 42_000,
    currency: 'USD',
    image_url: '/images/p-011.svg',
    category: 'grinders',
    rating_avg: null,
    rating_count: 0,
    in_stock: false,
    related_product_ids: ['p-004', 'p-006'],
    created_at: iso(3),
  },
  {
    id: 'p-012',
    name: 'Chemex Bonded Filters (100 ct)',
    slug: 'chemex-bonded-filters',
    description:
      'The heavy filters that make a Chemex a Chemex. Twenty to thirty percent thicker than most, which is the entire point.',
    price_cents: 1_450,
    currency: 'USD',
    image_url: '/images/p-012.svg',
    category: 'accessories',
    rating_avg: 4.6,
    rating_count: 288,
    in_stock: true,
    related_product_ids: ['p-003'],
    created_at: iso(280),
  },
];

const REVIEW_BODIES: readonly string[] = [
  'Arrived quickly and does exactly what the description says. No complaints after three months of daily use.',
  'Took a couple of weeks to dial in, but once I found the right setting the results are consistently good.',
  'Well built. The finish is better than the photos suggest and it feels like it will outlast me.',
  'Good, not transformative. If you already own something similar this is a sideways move rather than an upgrade.',
  'The instructions are thin, but there are enough videos online that it did not matter much.',
  'I bought this to replace a cheaper one that broke. Should have started here.',
];

const AUTHORS: readonly string[] = [
  'Dana R.',
  'Priya M.',
  'Tomas K.',
  'Wei L.',
  'Sam O.',
  'Alex B.',
  'Noor H.',
];

/** Reviews are generated deterministically per product so the UI is stable across reloads. */
export function reviewsFor(productId: string): readonly ReviewDto[] {
  const product = PRODUCTS.find((p) => p.id === productId);
  if (product === undefined || product.rating_count === 0) {
    return [];
  }

  const count = Math.min(5, 2 + (product.rating_count % 4));
  const reviews: ReviewDto[] = [];

  for (let i = 0; i < count; i++) {
    // `noUncheckedIndexedAccess` means these lookups are `T | undefined`.
    // The `??` fallbacks are not defensive noise — they are the compiler
    // refusing to let us pretend an array index is always populated.
    //
    // Note what we did NOT write: `REVIEW_BODIES[i]!`. The non-null assertion
    // would silence the compiler without making the code any safer. This repo
    // lints `!` as an error for exactly that reason — every `!` is a place you
    // told the compiler to stop helping. A real fallback value costs one line
    // and cannot be wrong.
    const body = REVIEW_BODIES[(i + product.name.length) % REVIEW_BODIES.length] ?? 'No comment left.';
    const author = AUTHORS[(i + product.id.length) % AUTHORS.length] ?? 'Anonymous';

    reviews.push({
      id: `${productId}-r${i + 1}`,
      product_id: productId,
      author_name: author,
      rating: Math.max(1, Math.min(5, Math.round((product.rating_avg ?? 4) + (i % 3) - 1))),
      body,
      created_at: iso(i * 11 + 4),
    });
  }

  return reviews;
}
