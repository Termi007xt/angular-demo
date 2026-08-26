import { Router } from 'express';
import { addOrder, searchOrders } from '../data/orders.js';
import { PRODUCTS } from '../data/products.js';
import { jitter } from '../middleware/latency.js';
import type { CreateOrderErrorDto, CreateOrderRequestDto } from '../types.js';

export const ordersRouter: Router = Router();

/**
 * GET /api/orders?q=
 *
 * Jittered latency (150–900ms) so responses come back OUT OF ORDER.
 *
 * This is the route that makes `switchMap` necessary rather than decorative.
 * Type "sam" quickly in the orders search and, without cancellation, you will
 * periodically see the results for "sa" render after the results for "sam" —
 * the classic stale-response bug. `switchMap` cancels the superseded request,
 * so the last keystroke always wins.
 *
 * Watch the api terminal while typing: you will see requests arrive for every
 * prefix, and you will see the Angular app abort the ones it no longer wants.
 */
ordersRouter.get('/', jitter(150, 900), (req, res) => {
  const raw = req.query['q'];
  const q = typeof raw === 'string' ? raw : '';
  res.json({ items: searchOrders(q) });
});

/**
 * POST /api/orders
 *
 * Validates server-side and returns 422 with PER-FIELD errors.
 *
 * WHY THIS SHAPE MATTERS: client-side validation is a convenience, never a
 * guarantee. The server is the only place validation is real. A frontend that
 * can only render a single toast for a validation failure will always show
 * worse errors than one that can attach a message to the offending input.
 *
 * The checkout screen maps `field_errors` keys straight onto Signal Forms
 * fields. See `checkout-page.ts` → `applyServerErrors`.
 */
ordersRouter.post('/', (req, res) => {
  const body = req.body as Partial<CreateOrderRequestDto> | undefined;
  const fieldErrors: Record<string, string> = {};

  const customerName = body?.customer_name ?? '';
  const email = body?.email ?? '';
  const address = body?.address;
  const items = body?.items ?? [];

  if (customerName.trim().length < 2) {
    fieldErrors['customerName'] = 'Enter the name that should appear on the order.';
  }

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) {
    fieldErrors['email'] = 'That email address was rejected by our payment provider.';
  } else if (/@example\.(com|org|net)$/i.test(email)) {
    /**
     * A SERVER-ONLY RULE, and the most important line in this file for the
     * workshop.
     *
     * `you@example.com` is a perfectly valid email address. The client-side
     * `email()` validator accepts it, and it should — checking a blocklist of
     * disposable domains is not something a frontend can or should do.
     *
     * This is what server-side validation is FOR: rules that depend on data
     * or policy the client does not have. Every real app has them — a
     * username already taken, a coupon already redeemed, a domain on a
     * blocklist, an item that sold out between page load and checkout.
     *
     * It exists here so the checkout screen can demonstrate a 422 arriving
     * for a form that passed every client-side rule, and being routed back to
     * the specific input that caused it. Try it: order with an @example.com
     * address and watch the message appear under the email field rather than
     * in a toast.
     */
    fieldErrors['email'] =
      'We cannot deliver receipts to example.com addresses. Use a real address.';
  }

  if (address === undefined || address.line1.trim() === '') {
    fieldErrors['address.line1'] = 'A street address is required for delivery.';
  }

  if (address === undefined || address.city.trim() === '') {
    fieldErrors['address.city'] = 'City is required.';
  }

  if (address === undefined || !/^[A-Za-z0-9][A-Za-z0-9 -]{2,9}$/.test(address.postcode.trim())) {
    fieldErrors['address.postcode'] = 'Postcode must be 3–10 letters, digits, spaces or hyphens.';
  }

  if (items.length === 0) {
    fieldErrors['items'] = 'Your cart is empty.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    const error: CreateOrderErrorDto = {
      message: 'We could not place this order.',
      field_errors: fieldErrors,
    };
    res.status(422).json(error);
    return;
  }

  const totalCents = items.reduce((sum, item) => {
    const product = PRODUCTS.find((p) => p.id === item.product_id);
    return sum + (product?.price_cents ?? 0) * item.quantity;
  }, 0);

  const itemCount = items.reduce((n, item) => n + item.quantity, 0);
  const giftWrapCents = body?.gift_wrap === true ? 500 : 0;

  const order = addOrder({
    customerName: customerName.trim(),
    totalCents: totalCents + giftWrapCents,
    currency: 'USD',
    itemCount,
  });

  res.status(201).json(order);
});
