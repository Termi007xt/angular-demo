/**
 * ============================================================================
 * THE WIRE CONTRACT (DTOs)
 * ============================================================================
 *
 * READ THIS FIRST — it explains why this file looks "wrong".
 *
 * Every type in this file is named `...Dto` and uses `snake_case` keys,
 * integer cents for money, ISO strings for dates, and `null` (never
 * `undefined`) for absent values.
 *
 * That is DELIBERATE, and it is the single most important teaching decision
 * in this whole repo.
 *
 * WHY IT MATTERS FOR YOU (a React developer):
 *
 *   In a React + JavaScript codebase, the shape the server sends usually
 *   becomes the shape your components consume. `product.price_cents` gets
 *   read directly in JSX, `product.rating_avg` gets `|| 0`-ed at three
 *   different call sites, and the server's vocabulary quietly becomes your
 *   UI's vocabulary. It works — until the backend renames a field. Then you
 *   are grepping 40 files.
 *
 *   The Angular guide's §4.2 rule is "type the boundary": DTO types describe
 *   what the API *sends*, domain types describe what your UI *means*, and an
 *   explicit mapper sits between them. When the backend renames a field, you
 *   change ONE file — the mapper.
 *
 *   This API is deliberately built so that skipping the mapper hurts:
 *     - `snake_case` keys clash with the TS/Angular convention of camelCase
 *     - `price_cents: number` is not a thing you ever want to render
 *     - `rating_avg: number | null` forces you to make a real decision
 *     - `created_at: string` is not a Date, and sorting strings bites you
 *
 *   See `apps/web/src/app/features/catalog/model/product-mapper.ts` for the
 *   other half of this lesson.
 *
 * ============================================================================
 */

/** A product exactly as the database/server thinks about it. */
export interface ProductDto {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description: string;
  /** Money as an integer. Never floats for currency — 0.1 + 0.2 !== 0.3. */
  readonly price_cents: number;
  readonly currency: string;
  readonly image_url: string;
  readonly category: string;
  /** `null` when nobody has rated this product yet. Not `undefined`, not `0`. */
  readonly rating_avg: number | null;
  readonly rating_count: number;
  readonly in_stock: boolean;
  readonly related_product_ids: readonly string[];
  /** ISO 8601. A string, not a Date — JSON has no date type. */
  readonly created_at: string;
}

/**
 * Cursor pagination, not page numbers.
 *
 * WHY: it is what real APIs do at scale, and it forces the frontend to hold
 * "the cursor for the next page" as state — which is a genuinely interesting
 * signal/state problem rather than a trivial one.
 */
export interface ProductListDto {
  readonly items: readonly ProductDto[];
  readonly next_cursor: string | null;
  readonly total_count: number;
}

export interface ReviewDto {
  readonly id: string;
  readonly product_id: string;
  readonly author_name: string;
  readonly rating: number;
  readonly body: string;
  readonly created_at: string;
}

export type OrderStatusDto = 'pending' | 'paid' | 'shipped' | 'cancelled';

export interface OrderDto {
  readonly id: string;
  readonly reference: string;
  readonly status: OrderStatusDto;
  readonly total_cents: number;
  readonly currency: string;
  readonly customer_name: string;
  readonly item_count: number;
  readonly placed_at: string;
}

/**
 * The 422 response body.
 *
 * `field_errors` is keyed by the FIELD PATH the client sent, e.g.
 * `"customerName"` or `"address.postcode"`. The checkout screen maps these
 * straight onto Signal Forms fields — see checkout-page.ts.
 *
 * WHY THIS SHAPE: server-side validation errors that cannot be attached to a
 * specific input are, in practice, invisible to users. A flat `message`
 * string is the most common API design mistake in this area.
 */
export interface CreateOrderErrorDto {
  readonly message: string;
  readonly field_errors: Readonly<Record<string, string>>;
}

export interface CreateOrderRequestDto {
  readonly customer_name: string;
  readonly email: string;
  readonly address: {
    readonly line1: string;
    readonly city: string;
    readonly postcode: string;
    readonly country: string;
  };
  readonly items: readonly { readonly product_id: string; readonly quantity: number }[];
  readonly gift_wrap: boolean;
}

/**
 * Runtime configuration.
 *
 * WHY THIS EXISTS: Angular's guide (§10, "Runtime config, not build-time
 * environments") says to fetch config at bootstrap rather than baking it into
 * the bundle with `environment.ts`. One build artifact then promotes through
 * dev → staging → prod unchanged.
 *
 * In React you probably used `process.env.REACT_APP_*` / `import.meta.env`,
 * which are substituted AT BUILD TIME — meaning a different artifact per
 * environment. This endpoint is the alternative.
 */
export interface RuntimeConfigDto {
  readonly api_base_url: string;
  readonly currency: string;
  readonly feature_flags: Readonly<Record<string, boolean>>;
}

export interface MeDto {
  readonly id: string;
  readonly name: string;
  readonly email: string;
}
