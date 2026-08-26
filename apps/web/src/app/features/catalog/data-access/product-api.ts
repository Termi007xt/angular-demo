import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { RETRY_COUNT } from '../../../core/http/retry-interceptor';
import { ProductListDto, ReviewListDto } from '../model/product-dto';
import { ProductPage, Review } from '../model/product';
import { toProductPage, toReviews } from '../model/product-mapper';

export interface ProductQuery {
  readonly search?: string;
  readonly category?: string;
  readonly cursor?: string;
  readonly limit?: number;
}

/**
 * ============================================================================
 * The API client — a service, not a module of exported functions
 * ============================================================================
 *
 * IN REACT you almost certainly wrote:
 *
 *   // api/products.js
 *   export async function fetchProducts(params) {
 *     const res = await fetch(`/api/products?${new URLSearchParams(params)}`);
 *     if (!res.ok) throw new Error('…');
 *     return res.json();
 *   }
 *
 * ...and imported it wherever needed. That is fine, and it works. So why is
 * this a class?
 *
 * BECAUSE OF THE TEST. To swap the module-of-functions version in a test you
 * must intercept the module system (`vi.mock('../api/products')`), which means
 * dealing with hoisting rules, path strings that break when you move a file,
 * and mocks that leak between test files if you forget to reset them.
 *
 * With DI you write:
 *
 *   TestBed.configureTestingModule({
 *     providers: [{ provide: ProductApi, useValue: fakeProductApi }],
 *   });
 *
 * No paths, no hoisting, no global state. That is the entire argument for DI,
 * and it only becomes obvious when the test suite is big.
 *
 * THE SECOND REASON: this service maps DTO → domain on the way out. Callers
 * receive `Product`, never `ProductDto`. Because the mapping is inside the
 * service, there is no way for a component to accidentally get the raw shape —
 * the boundary is enforced by the type system rather than by discipline.
 *
 * WHY IT RETURNS `Observable` AND NOT `Promise`: `httpResource` (used by the
 * catalog page) does its own fetching, so these methods exist for the cases
 * where you need a stream you can compose — the orders typeahead pipes one
 * through `switchMap`. Both styles appear in this repo on purpose.
 */
@Injectable({ providedIn: 'root' })
export class ProductApi {
  private readonly http = inject(HttpClient);

  list(query: ProductQuery = {}): Observable<ProductPage> {
    // `HttpParams` is immutable — `.set()` returns a NEW instance. Writing
    // `params.set('q', x)` and discarding the result is a silent no-op, and
    // the same immutability trap as `req.clone()` in the interceptors.
    let params = new HttpParams();

    if (query.search !== undefined && query.search !== '') {
      params = params.set('q', query.search);
    }
    if (query.category !== undefined && query.category !== 'all') {
      params = params.set('category', query.category);
    }
    if (query.cursor !== undefined) {
      params = params.set('cursor', query.cursor);
    }
    if (query.limit !== undefined) {
      params = params.set('limit', query.limit);
    }

    return this.http
      .get<ProductListDto>('/api/products', { params })
      .pipe(map(toProductPage));
  }

  reviews(productId: string): Observable<readonly Review[]> {
    return this.http
      .get<ReviewListDto>(`/api/products/${productId}/reviews`)
      .pipe(map(toReviews));
  }

  /**
   * The flaky endpoint. Note the `context` — this is the opt-in retry
   * described in retry-interceptor.ts. One retry takes the observed failure
   * rate from ~40% down to ~16%: often enough to see the error state, rare
   * enough that you can watch the retry succeed in the API terminal.
   */
  recommendations(): Observable<ProductPage> {
    return this.http
      .get<ProductListDto>('/api/products/recommendations', {
        context: new HttpContext().set(RETRY_COUNT, 1),
      })
      .pipe(map(toProductPage));
  }
}
