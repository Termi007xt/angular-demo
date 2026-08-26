import type { OrderDto, OrderStatusDto } from '../types.js';

/**
 * Order storage — a mutable module-level array.
 *
 * This is fine for a workshop and would be indefensible in production. It is
 * called out here because "why is this an array and not a database" is exactly
 * the kind of question this repo wants you asking of every shortcut you see.
 * Shortcuts that are not labelled become patterns.
 *
 * Orders reset when the API process restarts. That is a feature: it makes the
 * checkout flow repeatable during a workshop.
 */

const iso = (daysAgo: number): string =>
  new Date(Date.UTC(2026, 7, 25) - daysAgo * 86_400_000).toISOString();

const SEED_ORDERS: readonly OrderDto[] = [
  {
    id: 'o-1001',
    reference: 'BB-2026-1001',
    status: 'shipped',
    total_cents: 6_449,
    currency: 'USD',
    customer_name: 'Dana Reyes',
    item_count: 2,
    placed_at: iso(21),
  },
  {
    id: 'o-1002',
    reference: 'BB-2026-1002',
    status: 'paid',
    total_cents: 19_995,
    currency: 'USD',
    customer_name: 'Priya Menon',
    item_count: 1,
    placed_at: iso(14),
  },
  {
    id: 'o-1003',
    reference: 'BB-2026-1003',
    status: 'pending',
    total_cents: 43_400,
    currency: 'USD',
    customer_name: 'Tomas Kovac',
    item_count: 3,
    placed_at: iso(6),
  },
  {
    id: 'o-1004',
    reference: 'BB-2026-1004',
    status: 'cancelled',
    total_cents: 2_450,
    currency: 'USD',
    customer_name: 'Wei Lin',
    item_count: 1,
    placed_at: iso(4),
  },
  {
    id: 'o-1005',
    reference: 'BB-2026-1005',
    status: 'paid',
    total_cents: 27_600,
    currency: 'USD',
    customer_name: 'Samira Okonkwo',
    item_count: 2,
    placed_at: iso(1),
  },
];

const orders: OrderDto[] = [...SEED_ORDERS];

export function allOrders(): readonly OrderDto[] {
  return orders;
}

/** Case-insensitive search across reference and customer name. */
export function searchOrders(query: string): readonly OrderDto[] {
  const q = query.trim().toLowerCase();
  if (q === '') {
    return orders;
  }
  return orders.filter(
    (o) =>
      o.reference.toLowerCase().includes(q) || o.customer_name.toLowerCase().includes(q),
  );
}

export function addOrder(input: {
  readonly customerName: string;
  readonly totalCents: number;
  readonly currency: string;
  readonly itemCount: number;
}): OrderDto {
  const sequence = 1006 + orders.length - SEED_ORDERS.length;
  const status: OrderStatusDto = 'pending';

  const order: OrderDto = {
    id: `o-${sequence}`,
    reference: `BB-2026-${sequence}`,
    status,
    total_cents: input.totalCents,
    currency: input.currency,
    customer_name: input.customerName,
    item_count: input.itemCount,
    placed_at: new Date().toISOString(),
  };

  // Newest first, so the orders list shows the one you just created at the top.
  orders.unshift(order);
  return order;
}
