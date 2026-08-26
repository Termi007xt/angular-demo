import { money } from '../../../shared/util/money';
import { ProductDto, ProductListDto, ReviewDto, ReviewListDto } from './product-dto';
import { Product, ProductPage, Review } from './product';

/**
 * ============================================================================
 * The mapper — the single place the wire format is allowed to exist
 * ============================================================================
 *
 * This file is the whole point of the DTO/domain split. It is roughly forty
 * lines, it will never be interesting, and it is the difference between a
 * one-file change and a forty-file change when the backend renames a column.
 *
 * THE TEST IS: grep the codebase for `price_cents`. It appears in
 * `product-dto.ts` (the declaration) and here. Nowhere else. No component,
 * no template, no store knows the server's vocabulary.
 *
 * WHAT THIS WOULD LOOK LIKE IN A REAL PRODUCTION APP:
 *
 *   import { z } from 'zod';
 *
 *   const ProductDtoSchema = z.object({
 *     id: z.string(),
 *     price_cents: z.number().int(),
 *     rating_avg: z.number().nullable(),
 *     …
 *   });
 *
 *   export function toProduct(raw: unknown): Product {
 *     const dto = ProductDtoSchema.parse(raw);   // throws on contract drift
 *     return { … };
 *   }
 *
 * WHY YOU SHOULD ACTUALLY DO THAT: `ProductDto` is a compile-time fiction.
 * At runtime, `http.get<ProductDto>(…)` does not check anything — it is a
 * cast, and TypeScript believes you. If the backend starts sending
 * `price_cents` as a string, every price in your app renders as garbage and
 * the compiler never said a word.
 *
 * This is the #1 source of "impossible" production errors in typed frontends,
 * and it is why the migration guide (§4.2) says to validate at the boundary
 * with Zod or Valibot. The mappers here do not, to keep the dependency count
 * at zero for a workshop — but in your real app, add it. The change is
 * confined to this file, which is exactly the point.
 */

export function toProduct(dto: ProductDto): Product {
  return {
    id: dto.id,
    name: dto.name,
    slug: dto.slug,
    description: dto.description,

    // Two wire fields collapse into one domain concept.
    price: money(dto.price_cents, dto.currency),

    imageUrl: dto.image_url,
    category: dto.category,

    // Two loosely-coupled wire fields become one nullable object, so
    // "rated 4.2 by nobody" becomes unrepresentable.
    rating:
      dto.rating_avg === null || dto.rating_count === 0
        ? null
        : { average: dto.rating_avg, count: dto.rating_count },

    inStock: dto.in_stock,
    relatedIds: dto.related_product_ids,

    // Parsed ONCE here, rather than in every component that wants to format
    // it. `new Date(string)` is not free, and doing it in a template binding
    // would allocate a new Date on every change detection cycle — which also
    // breaks OnPush on any child it is passed to, since the reference changes
    // every time.
    createdAt: new Date(dto.created_at),
  };
}

export function toProductPage(dto: ProductListDto): ProductPage {
  return {
    items: dto.items.map(toProduct),
    nextCursor: dto.next_cursor,
    totalCount: dto.total_count,
  };
}

export function toReview(dto: ReviewDto): Review {
  return {
    id: dto.id,
    productId: dto.product_id,
    authorName: dto.author_name,
    rating: dto.rating,
    body: dto.body,
    createdAt: new Date(dto.created_at),
  };
}

export function toReviews(dto: ReviewListDto): readonly Review[] {
  return dto.items.map(toReview);
}
