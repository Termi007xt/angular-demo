import { describe, expect, it } from 'vitest';
import { ProductDto } from './product-dto';
import { toProduct, toProductPage } from './product-mapper';

/**
 * ============================================================================
 * Testing the boundary mapper — the highest value-per-line test in the repo
 * ============================================================================
 *
 * The mapper is a pure function. No TestBed, no DI, no rendering, no async.
 * It runs in microseconds and it guards the one place where the server's
 * vocabulary is allowed to exist.
 *
 * WHY THIS IS WORTH TESTING WHEN IT LOOKS TRIVIAL: this is where a backend
 * contract change shows up. When someone renames `price_cents` to
 * `price_minor_units`, this test fails with a clear message — instead of the
 * app rendering "$NaN" in seventeen places.
 *
 * WHAT IT CANNOT DO: `ProductDto` is a compile-time fiction.
 * `http.get<ProductDto>()` is a cast, not a check. If the server starts
 * sending `price_cents` as a STRING, these tests still pass and production
 * still breaks. That is the argument for Zod at this boundary — see the note
 * at the top of product-mapper.ts.
 */

function dto(overrides: Partial<ProductDto> = {}): ProductDto {
  return {
    id: 'p-001',
    name: 'Aeropress Go',
    slug: 'aeropress-go',
    description: 'A travel brewer.',
    price_cents: 3999,
    currency: 'USD',
    image_url: '/images/p-001.svg',
    category: 'brewers',
    rating_avg: 4.7,
    rating_count: 218,
    in_stock: true,
    related_product_ids: ['p-002'],
    created_at: '2026-01-15T10:30:00.000Z',
    ...overrides,
  };
}

describe('toProduct', () => {
  it('renames snake_case to the domain vocabulary', () => {
    const product = toProduct(dto());

    expect(product.imageUrl).toBe('/images/p-001.svg');
    expect(product.inStock).toBe(true);
    expect(product.relatedIds).toEqual(['p-002']);
  });

  it('collapses price_cents and currency into a single Money value', () => {
    const product = toProduct(dto());

    expect(product.price).toEqual({ amountCents: 3999, currency: 'USD' });
  });

  it('parses created_at into a real Date', () => {
    const product = toProduct(dto());

    expect(product.createdAt).toBeInstanceOf(Date);
    expect(product.createdAt.toISOString()).toBe('2026-01-15T10:30:00.000Z');
  });

  /**
   * THE INTERESTING CASES. Everything above is bookkeeping; these are the
   * decisions the mapper exists to make.
   */
  it('turns a null rating_avg into a null rating object', () => {
    const product = toProduct(dto({ rating_avg: null, rating_count: 0 }));

    expect(product.rating).toBeNull();
  });

  it('treats rating_count 0 as unrated even when the server sends an average', () => {
    // The wire format allows this contradiction: an average with no ratings.
    // The domain model does not, so the mapper has to pick — and picking here,
    // once, beats every consumer inventing its own rule.
    const product = toProduct(dto({ rating_avg: 4.2, rating_count: 0 }));

    expect(product.rating).toBeNull();
  });

  it('keeps a real rating intact', () => {
    const product = toProduct(dto({ rating_avg: 4.2, rating_count: 9 }));

    expect(product.rating).toEqual({ average: 4.2, count: 9 });
  });
});

describe('toProductPage', () => {
  it('maps every item and preserves the opaque cursor', () => {
    const page = toProductPage({
      items: [dto(), dto({ id: 'p-002' })],
      next_cursor: 'c-6',
      total_count: 12,
    });

    expect(page.items).toHaveLength(2);
    expect(page.items[1]?.id).toBe('p-002');
    expect(page.nextCursor).toBe('c-6');
    expect(page.totalCount).toBe(12);
  });

  it('represents the last page with a null cursor', () => {
    const page = toProductPage({ items: [], next_cursor: null, total_count: 0 });

    expect(page.nextCursor).toBeNull();
  });
});
