import { Money, money } from '../../../shared/util/money';

/** Wire shape. snake_case, cents, ISO strings — as always. */
export interface OrderDto {
  readonly id: string;
  readonly reference: string;
  readonly status: string;
  readonly total_cents: number;
  readonly currency: string;
  readonly customer_name: string;
  readonly item_count: number;
  readonly placed_at: string;
}

export interface OrderListDto {
  readonly items: readonly OrderDto[];
}

/**
 * A union, exhaustively checked wherever it is consumed.
 *
 * Note that the DTO types `status` as a plain `string`, because that is
 * honestly what arrives over the wire — the server could send anything. The
 * mapper is where we decide what to do about a value we do not recognise,
 * which is a decision worth making ONCE rather than at every render site.
 */
export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'cancelled' | 'unknown';

export interface Order {
  readonly id: string;
  readonly reference: string;
  readonly status: OrderStatus;
  readonly total: Money;
  readonly customerName: string;
  readonly itemCount: number;
  readonly placedAt: Date;
}

const KNOWN_STATUSES: readonly OrderStatus[] = ['pending', 'paid', 'shipped', 'cancelled'];

function toOrderStatus(raw: string): OrderStatus {
  // `includes` on a readonly array of the union narrows nothing by itself, so
  // the cast is confined to this one line, immediately after the check that
  // makes it true. That is the difference between a considered cast and an
  // `any` — this one cannot be wrong, and it is one line to review.
  return KNOWN_STATUSES.includes(raw as OrderStatus) ? (raw as OrderStatus) : 'unknown';
}

export function toOrder(dto: OrderDto): Order {
  return {
    id: dto.id,
    reference: dto.reference,
    status: toOrderStatus(dto.status),
    total: money(dto.total_cents, dto.currency),
    customerName: dto.customer_name,
    itemCount: dto.item_count,
    placedAt: new Date(dto.placed_at),
  };
}

export function toOrders(dto: OrderListDto): readonly Order[] {
  return dto.items.map(toOrder);
}

/**
 * Exhaustive mapping from status to display label.
 *
 * The `default` branch assigns to `never`. If someone adds `'refunded'` to
 * OrderStatus and forgets this function, the BUILD FAILS and points here.
 *
 * This is the concrete reason to prefer unions over enums and over loose
 * strings: the compiler maintains your switch statements. In JavaScript, a new
 * status silently renders as blank.
 */
export function orderStatusLabel(status: OrderStatus): string {
  switch (status) {
    case 'pending':
      return 'Pending';
    case 'paid':
      return 'Paid';
    case 'shipped':
      return 'Shipped';
    case 'cancelled':
      return 'Cancelled';
    case 'unknown':
      return 'Unrecognised';
    default: {
      const exhaustive: never = status;
      return String(exhaustive);
    }
  }
}

export function orderStatusTone(status: OrderStatus): 'success' | 'warn' | 'danger' | 'neutral' {
  switch (status) {
    case 'paid':
    case 'shipped':
      return 'success';
    case 'pending':
      return 'warn';
    case 'cancelled':
      return 'danger';
    case 'unknown':
      return 'neutral';
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}
