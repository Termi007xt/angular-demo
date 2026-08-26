/**
 * ============================================================================
 * The WIRE shape. Not the shape your components use.
 * ============================================================================
 *
 * This mirrors `apps/api/src/types.ts`. It is deliberately duplicated rather
 * than imported from a shared package, and that decision is worth explaining
 * because it will come up in your real migration.
 *
 * THREE OPTIONS FOR SHARING API TYPES, and when each is right:
 *
 *   1. Duplicate the type in the frontend (what this repo does).
 *      Pro: the frontend and backend can be deployed and versioned
 *      independently, and the duplication is a FEATURE — it forces you to
 *      notice when the contract changes, because you have to edit a file.
 *      Con: they can drift silently if nobody runs the app.
 *      Best when: separate teams, separate repos, or a public API.
 *
 *   2. A shared workspace package (`packages/api-contract`).
 *      Pro: one definition, compiler-enforced agreement.
 *      Con: couples deploys; a backend type change breaks the frontend build.
 *      Best when: one team owns both sides and they ship together.
 *
 *   3. Generate from OpenAPI / tRPC / GraphQL codegen.
 *      Pro: the contract is the source of truth and nobody hand-writes it.
 *      Con: build-step complexity.
 *      Best when: the API is large or changes often. This is what most
 *      serious teams end up doing.
 *
 * WHATEVER YOU CHOOSE, the important part is unchanged: this type describes
 * what the SERVER sends. `Product` (next door) describes what your UI means.
 * They are allowed to differ, and keeping them separate is what makes a
 * backend field rename a one-file change.
 */

export interface ProductDto {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description: string;
  readonly price_cents: number;
  readonly currency: string;
  readonly image_url: string;
  readonly category: string;
  readonly rating_avg: number | null;
  readonly rating_count: number;
  readonly in_stock: boolean;
  readonly related_product_ids: readonly string[];
  readonly created_at: string;
}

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

export interface ReviewListDto {
  readonly items: readonly ReviewDto[];
}
