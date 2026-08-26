import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom, map } from 'rxjs';
import { CartItem } from '../../cart/data-access/cart-store';
import { CheckoutModel } from '../../checkout/model/checkout';
import { Order, OrderDto, OrderListDto, toOrder, toOrders } from '../model/order';

/**
 * Orders API.
 *
 * `search` returns an Observable because the orders screen pipes it through
 * `switchMap` — a stream is the right shape when the consumer needs
 * cancellation and ordering guarantees.
 *
 * `create` returns a Promise because submitting a form is a one-shot
 * operation with no cancellation semantics, and `await` reads better there.
 *
 * BOTH SHAPES ARE FINE. The rule this repo uses:
 *   · one-shot, awaited, no cancellation needed → Promise
 *   · needs operators (debounce, switchMap, retry, combine) → Observable
 *
 * Do not convert everything to one or the other out of principle. `firstValueFrom`
 * and `from()` bridge in either direction when you need it.
 */
@Injectable({ providedIn: 'root' })
export class OrderApi {
  private readonly http = inject(HttpClient);

  search(query: string): Observable<readonly Order[]> {
    const params = new HttpParams().set('q', query);
    return this.http.get<OrderListDto>('/api/orders', { params }).pipe(map(toOrders));
  }

  /**
   * Create an order.
   *
   * Maps DOMAIN → WIRE on the way out, which is the mirror image of what the
   * mappers do on the way in. The component never builds a snake_case object,
   * and the server never sees a camelCase one.
   *
   * A 422 becomes an `AppError` of kind 'validation' with `fieldErrors`,
   * courtesy of the error interceptor. The checkout page turns those into
   * per-field messages.
   */
  async create(model: CheckoutModel, items: readonly CartItem[]): Promise<Order> {
    const body = {
      customer_name: model.customerName,
      email: model.email,
      address: {
        line1: model.address.line1,
        city: model.address.city,
        postcode: model.address.postcode,
        country: model.address.country,
      },
      items: items.map((item) => ({
        product_id: item.productId,
        quantity: item.quantity,
      })),
      gift_wrap: model.giftWrap,
    };

    /**
     * `firstValueFrom`, NOT `.toPromise()`.
     *
     * `.toPromise()` is deprecated in RxJS 7 and removed in RxJS 8. It also had
     * a genuinely bad design: it resolved with `undefined` if the observable
     * completed without emitting, so its return type was `T | undefined` and
     * every caller had to handle a case that never happens for HTTP.
     *
     * `firstValueFrom` returns `Promise<T>` and REJECTS on empty completion.
     * If an AI agent or an older Stack Overflow answer hands you
     * `.toPromise()`, that is a dated-training-data tell — the same category
     * as `*ngIf` and `@Input()`.
     */
    return toOrder(await firstValueFrom(this.http.post<OrderDto>('/api/orders', body)));
  }
}
