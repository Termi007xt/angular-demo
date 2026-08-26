import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ErrorState } from '../../../shared/ui/error-state';
import { RelativeTimePipe } from '../../../shared/util/relative-time-pipe';
import { Review } from '../../catalog/model/product';
import { ReviewListDto } from '../../catalog/model/product-dto';
import { toReviews } from '../../catalog/model/product-mapper';

/**
 * Reviews for one product. Fetched from an endpoint that takes ~1200ms
 * ON PURPOSE, so the loading state is real rather than theoretical.
 *
 * This component is the payload of a `@defer (on viewport)` block on the
 * product page. Because @defer splits at the component boundary, neither this
 * code nor its request happens until you scroll down to it.
 *
 * NOTE THE INPUT-DRIVEN RESOURCE. `productId` is a signal input, and the
 * resource's request function reads it. If the input changes, the fetch
 * re-runs and the previous request is aborted. You wrote no effect and no
 * dependency array to make that happen.
 */
@Component({
  selector: 'app-review-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ErrorState, RelativeTimePipe],
  template: `
    <section class="reviews">
      <h2 class="reviews__title">What people said</h2>

      @if (reviews.isLoading()) {
        <div class="reviews__skeletons">
          @for (n of [1, 2, 3]; track n) {
            <div class="reviews__skeleton"></div>
          }
        </div>
      } @else if (reviews.error()) {
        <app-error-state [error]="reviews.error()" (retry)="reviews.reload()" />
      } @else {
        @for (review of reviews.value(); track review.id) {
          <article class="review">
            <header class="review__head">
              <strong class="review__author">{{ review.authorName }}</strong>
              <span class="review__stars" aria-label="Rated {{ review.rating }} out of 5">
                {{ '★'.repeat(review.rating) }}
              </span>
              <time class="review__when">{{ review.createdAt | relativeTime }}</time>
            </header>
            <p class="review__body">{{ review.body }}</p>
          </article>
        } @empty {
          <p class="reviews__none">No reviews yet. Be the first.</p>
        }
      }
    </section>
  `,
  styles: `
    .reviews { margin-top: 2rem; }
    .reviews__title { margin: 0 0 0.9rem; font-size: 1.1rem; }
    .reviews__skeletons { display: grid; gap: 0.6rem; }
    .reviews__skeleton {
      height: 4.5rem; border-radius: 10px;
      border: 1px solid var(--line); background: var(--surface);
    }
    .review { padding: 0.8rem 0; border-bottom: 1px solid var(--line); }
    .review:last-child { border-bottom: 0; }
    .review__head { display: flex; align-items: baseline; gap: 0.6rem; flex-wrap: wrap; }
    .review__author { font-size: 0.88rem; }
    .review__stars { color: var(--warn); font-size: 0.82rem; }
    .review__when { font-size: 0.74rem; color: var(--muted); margin-left: auto; }
    .review__body { margin: 0.35rem 0 0; font-size: 0.88rem; line-height: 1.6; color: var(--muted); }
    .reviews__none { color: var(--muted); font-size: 0.88rem; }
  `,
})
export class ReviewList {
  readonly productId = input.required<string>();

  protected readonly reviews = httpResource<readonly Review[]>(
    () => `/api/products/${this.productId()}/reviews`,
    {
      parse: (raw: unknown) => toReviews(raw as ReviewListDto),
      defaultValue: [],
    },
  );
}
