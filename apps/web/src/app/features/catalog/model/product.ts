import { Money } from '../../../shared/util/money';

/**
 * ============================================================================
 * The DOMAIN model — what our UI actually means
 * ============================================================================
 *
 * Compare this to `ProductDto` next door. Every difference is deliberate:
 *
 *   DTO                              DOMAIN            WHY
 *   ───────────────────────────────  ────────────────  ─────────────────────
 *   price_cents: number + currency   price: Money      one concept, one field
 *   rating_avg: number | null        rating: Rating |  "no ratings yet" is a
 *   rating_count: number               null            single state, not two
 *                                                      loosely-related fields
 *   in_stock: boolean                inStock: boolean  camelCase, our language
 *   created_at: string               createdAt: Date   a real Date, parsed once
 *   related_product_ids              relatedIds        shorter, unambiguous
 *
 * THE `rating` CHANGE IS THE MOST INSTRUCTIVE ONE.
 *
 * On the wire, "nobody has rated this" is expressed as `rating_avg: null` AND
 * `rating_count: 0` — two fields that must agree. Nothing stops the server (or
 * a future refactor) from sending `rating_avg: 4.2, rating_count: 0`, and no
 * UI code would know which to trust.
 *
 * In the domain model it is ONE nullable object. The invalid combination
 * cannot be represented. That is the same "make impossible states
 * unrepresentable" idea as the AppError union, applied to data.
 *
 * WOULD YOU HAVE DONE THIS IN REACT? You could — nothing about mapping is
 * Angular-specific, and doing it would have improved your React code too. The
 * reason it happens more reliably in Angular is cultural: `strictTemplates`
 * means a sloppy type shows up as a template error rather than as `undefined`
 * on screen, so the pressure to keep types honest is constant rather than
 * occasional.
 */

export interface Rating {
  /** 1–5. */
  readonly average: number;
  readonly count: number;
}

export interface Product {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description: string;
  readonly price: Money;
  readonly imageUrl: string;
  readonly category: string;
  /** `null` means nobody has rated it — a single, unambiguous state. */
  readonly rating: Rating | null;
  readonly inStock: boolean;
  readonly relatedIds: readonly string[];
  readonly createdAt: Date;
}

export interface ProductPage {
  readonly items: readonly Product[];
  /** Opaque. Pass it back to fetch the next page; never parse it. */
  readonly nextCursor: string | null;
  readonly totalCount: number;
}

export interface Review {
  readonly id: string;
  readonly productId: string;
  readonly authorName: string;
  readonly rating: number;
  readonly body: string;
  readonly createdAt: Date;
}

/**
 * A union, not an enum.
 *
 * `type Category = 'brewers' | 'grinders' | 'accessories'` is simpler than an
 * enum, tree-shakes to nothing, narrows properly in switches, and — the part
 * that matters day to day — the values ARE the strings, so there is no
 * `Category.Brewers` ↔ `'brewers'` translation layer to maintain.
 *
 * `'all'` is included because the UI genuinely has an "all" filter state. It
 * lives in the type rather than being handled with a special-case `null`.
 */
export type CategoryFilter = 'all' | 'brewers' | 'grinders' | 'accessories';

export const CATEGORY_FILTERS: readonly CategoryFilter[] = [
  'all',
  'brewers',
  'grinders',
  'accessories',
];
