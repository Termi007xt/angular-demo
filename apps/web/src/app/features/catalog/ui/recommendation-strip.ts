import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { CartStore } from '../../cart/data-access/cart-store';
import { ErrorState } from '../../../shared/ui/error-state';
import { Spinner } from '../../../shared/ui/spinner';
import { ProductListDto } from '../model/product-dto';
import { ProductPage } from '../model/product';
import { toProductPage } from '../model/product-mapper';
import { ProductCard } from './product-card';

const EMPTY_PAGE: ProductPage = { items: [], nextCursor: null, totalCount: 0 };

/**
 * The recommendations strip. Deliberately fails about 16% of the time.
 *
 * WHY THIS IS ITS OWN COMPONENT rather than part of the catalog page: it is
 * wrapped in a `@defer (on viewport)` block, and `@defer` code-splits at the
 * COMPONENT boundary. Everything referenced only inside a `@defer` block gets
 * its own lazy chunk. If this markup lived inline in the catalog page, it
 * would ship in the catalog's chunk and the defer would save nothing.
 *
 * That is the practical rule: `@defer` around a component reference, not
 * around a pile of inline markup.
 *
 * KEEP RELOADING THE PAGE. You will see the error state within a few tries.
 * That is the API failing on purpose so you can see what a real error path
 * looks like, and so `resource.reload()` has something to do.
 */
@Component({
  selector: 'app-recommendation-strip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ProductCard, Spinner, ErrorState],
  template: `
    <section class="rec">
      <header class="rec__head">
        <h2 class="rec__title">Picked for you</h2>
        <p class="rec__note">
          This endpoint fails ~40% of the time on purpose. One retry is
          configured, so you see a failure roughly one visit in six.
        </p>
      </header>

      @if (recommendations.isLoading()) {
        <div class="rec__state"><app-spinner label="Loading recommendations" /></div>
      } @else if (recommendations.error()) {
        <app-error-state [error]="recommendations.error()" (retry)="recommendations.reload()" />
      } @else {
        <div class="rec__grid">
          @for (product of recommendations.value().items; track product.id) {
            <app-product-card
              [product]="product"
              [inCart]="cart.quantityOf(product.id)"
              (added)="added.emit()"
            />
          } @empty {
            <p class="rec__note">Nothing to recommend right now.</p>
          }
        </div>
      }
    </section>
  `,
  styles: `
    .rec { margin-top: 2.5rem; }
    .rec__head { margin-bottom: 0.9rem; }
    .rec__title { margin: 0; font-size: 1.15rem; }
    .rec__note { margin: 0.2rem 0 0; font-size: 0.78rem; color: var(--muted); max-width: 46ch; }
    .rec__state { padding: 1.5rem 0; color: var(--muted); }
    .rec__grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
      gap: 1rem;
    }
  `,
})
export class RecommendationStrip {
  protected readonly cart = inject(CartStore);
  readonly added = output<void>();

  /**
   * `httpResource` with no reactive dependencies fetches once, on creation.
   *
   * Because this component only exists after the `@defer` block triggers,
   * "on creation" means "when the user scrolls it into view" — the request is
   * not made at page load at all. That is the combination worth internalising:
   * `@defer` controls WHEN the component exists; `httpResource` fetches
   * because it exists.
   */
  protected readonly recommendations = httpResource<ProductPage>(
    () => '/api/products/recommendations',
    {
      parse: (raw: unknown) => toProductPage(raw as ProductListDto),
      defaultValue: EMPTY_PAGE,
    },
  );
}
