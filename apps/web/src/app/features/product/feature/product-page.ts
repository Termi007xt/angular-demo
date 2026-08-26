import { NgOptimizedImage } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { SignalInspector } from '../../../core/learning/signal-inspector';
import { CopyToClipboard } from '../../../shared/ui/copy-to-clipboard';
import { ErrorState } from '../../../shared/ui/error-state';
import { Spinner } from '../../../shared/ui/spinner';
import { ToastService } from '../../../shared/ui/toast-service';
import { MoneyPipe } from '../../../shared/util/money-pipe';
import { CartStore } from '../../cart/data-access/cart-store';
import { Product, ProductPage as ProductPageModel } from '../../catalog/model/product';
import { ProductDto, ProductListDto } from '../../catalog/model/product-dto';
import { toProduct, toProductPage } from '../../catalog/model/product-mapper';
import { ProductCard } from '../../catalog/ui/product-card';
import { ReviewList } from '../ui/review-list';

const EMPTY_PAGE: ProductPageModel = { items: [], nextCursor: null, totalCount: 0 };

/**
 * ============================================================================
 * Product detail — route params bound straight to a signal input
 * ============================================================================
 *
 * THE HEADLINE FEATURE ON THIS SCREEN is the `id` input below. Because
 * `withComponentInputBinding()` is enabled in app.config.ts, the router binds
 * the `:id` route parameter directly to it. No ActivatedRoute, no paramMap
 * subscription, no useParams.
 *
 * WHY THAT MATTERS BEYOND SAVING THREE LINES: `id` is an ordinary input, so
 * this component can be tested by simply setting it:
 *
 *   const fixture = TestBed.createComponent(ProductPage);
 *   fixture.componentRef.setInput('id', 'p-001');
 *
 * No router to configure, no route to fake, no history to stub. Compare with
 * testing a React component that calls `useParams()`, which requires wrapping
 * it in a MemoryRouter with a matching path.
 */
@Component({
  selector: 'app-product-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReviewList,
    ProductCard,
    Spinner,
    ErrorState,
    MoneyPipe,
    CopyToClipboard,
    NgOptimizedImage,
  ],
  templateUrl: './product-page.html',
  styleUrl: './product-page.css',
})
export class ProductPage {
  private readonly toasts = inject(ToastService);
  private readonly inspector = inject(SignalInspector);

  protected readonly cart = inject(CartStore);

  /**
   * Bound from the route `/p/:id` by `withComponentInputBinding()`.
   * Required, so it can never be undefined inside this component.
   */
  readonly id = input.required<string>();

  protected readonly product = httpResource<Product | undefined>(
    () => `/api/products/${this.id()}`,
    {
      parse: (raw: unknown) => toProduct(raw as ProductDto),
      defaultValue: undefined,
    },
  );

  /**
   * ==========================================================================
   * `linkedSignal` again — and this is the textbook case for it
   * ==========================================================================
   *
   * The quantity selector is WRITABLE (the user changes it) but must RESET to
   * 1 when you navigate from one product to another.
   *
   * This is precisely the React problem described as "state derived from
   * props that also needs to be editable". The React docs' own advice is
   * either a `key` prop to force a remount, or the "adjusting state when props
   * change" pattern — setting state during render, which reads as a hack even
   * though it is sanctioned.
   *
   * Here it is a primitive with a name:
   *   source      → when THIS changes value…
   *   computation → …recompute from scratch
   *
   * Try it: set the quantity to 5, click a related product, and watch it
   * return to 1 without a flash of the old value.
   */
  protected readonly quantity = linkedSignal<string, number>({
    source: () => this.id(),
    computation: () => 1,
  });

  /**
   * A second resource for related products.
   *
   * The API has no "fetch these ids" endpoint, so this fetches the catalog and
   * filters. That is a deliberate compromise, and it demonstrates something
   * worth seeing: a `computed` layered on top of a resource's value. The
   * filtering re-runs only when the resource value or the product changes.
   */
  private readonly catalog = httpResource<ProductPageModel>(
    () => ({ url: '/api/products', params: { limit: 24 } }),
    {
      parse: (raw: unknown) => toProductPage(raw as ProductListDto),
      defaultValue: EMPTY_PAGE,
    },
  );

  protected readonly related = computed<readonly Product[]>(() => {
    const current = this.product.value();
    if (current === undefined) {
      return [];
    }
    const ids = new Set(current.relatedIds);
    return this.catalog.value().items.filter((p) => ids.has(p.id));
  });

  protected readonly inCart = computed(() => {
    const current = this.product.value();
    return current === undefined ? 0 : this.cart.quantityOf(current.id);
  });

  constructor() {
    this.inspector.watch('product.id', this.id);
    this.inspector.watch('product.quantity', this.quantity);
    this.inspector.watch('product.isLoading', this.product.isLoading);
  }

  protected changeQuantity(delta: number): void {
    this.quantity.update((q) => Math.max(1, Math.min(99, q + delta)));
  }

  protected addToCart(product: Product): void {
    this.cart.add(product, this.quantity());
    this.toasts.show(`${this.quantity()} × ${product.name} added`, 'success');
  }
}
