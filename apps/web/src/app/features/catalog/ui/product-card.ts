import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MoneyPipe } from '../../../shared/util/money-pipe';
import { Product } from '../model/product';

/**
 * ============================================================================
 * A PRESENTATIONAL component — the "dumb" half of smart/presentational
 * ============================================================================
 *
 * THE RULE THIS REPO FOLLOWS, and the one worth adopting on day one:
 *
 *   feature/ components  — inject services, hold state, know about the app
 *   ui/ components       — take input()s, emit output()s, INJECT NOTHING
 *
 * This component injects nothing. That single constraint means:
 *   · it can be tested by setting inputs and reading the DOM, with no TestBed
 *     providers, no HTTP mocking, and no store setup
 *   · it can go straight into Storybook
 *   · you can look at it and know exactly what it can do, because everything
 *     it can do arrives through its inputs
 *
 * You already knew this pattern from React ("presentational vs container").
 * The difference is that in Angular the boundary is VISIBLE — `inject()` calls
 * are right there at the top of the class — so it is reviewable. In React,
 * any component can call any hook, and container-ness leaks in gradually.
 *
 * Ask "smart or presentational?" BEFORE writing a component, not after.
 *
 * ---------------------------------------------------------------------------
 * `NgOptimizedImage` — worth adopting immediately
 * ---------------------------------------------------------------------------
 * `[ngSrc]` instead of `[src]` gets you: automatic `loading="lazy"` for
 * below-the-fold images, `fetchpriority` handling, a required width/height
 * (which prevents layout shift), and build-time warnings when an image is
 * oversized for its container.
 *
 * The `priority` input marks your LCP image so it is preloaded and NOT lazy —
 * exactly one image per screen should have it. In React you would have reached
 * for next/image, or hand-rolled the same set of attributes and forgotten half.
 */
@Component({
  selector: 'app-product-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, NgOptimizedImage, MoneyPipe],
  template: `
    <article class="card" [class.card--out]="!product().inStock">
      <a class="card__media" [routerLink]="['/p', product().id]" [attr.aria-label]="product().name">
        <img
          [ngSrc]="product().imageUrl"
          [priority]="priority()"
          width="640"
          height="480"
          [alt]="product().name"
        />
      </a>

      <div class="card__body">
        <p class="card__category">{{ product().category }}</p>

        <h3 class="card__name">
          <a [routerLink]="['/p', product().id]">{{ product().name }}</a>
        </h3>

        <!--
          @if / @else with a NARROWED value.

          "rating" is typed "Rating | null" on the domain model, so the
          compiler FORCES this else branch to exist. Compare with the DTO
          shape, where you would have had to remember on your own that
          rating_avg can be null AND that rating_count might contradict it.

          (Note: no backticks in this comment. It lives inside a template
          literal, and a stray backtick ends the string — which is exactly the
          error this file threw on its first build.)
        -->
        @if (product().rating; as rating) {
          <p class="card__rating">
            <span class="card__stars" aria-hidden="true">{{ stars() }}</span>
            <span class="card__ratingText">
              {{ rating.average.toFixed(1) }} · {{ rating.count }} reviews
            </span>
          </p>
        } @else {
          <p class="card__rating card__rating--none">No reviews yet</p>
        }

        <div class="card__footer">
          <!-- A pure pipe. Not a method call. See money-pipe.ts for why. -->
          <span class="card__price">{{ product().price | money }}</span>

          @if (product().inStock) {
            <button type="button" class="btn btn--sm" (click)="added.emit(product())">
              @if (inCart() > 0) {
                In cart · {{ inCart() }}
              } @else {
                Add
              }
            </button>
          } @else {
            <span class="card__soldout">Sold out</span>
          }
        </div>
      </div>
    </article>
  `,
  styles: `
    .card {
      display: flex; flex-direction: column;
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: var(--radius);
      overflow: hidden;
      box-shadow: var(--shadow);
      height: 100%;
    }
    .card--out { opacity: 0.72; }
    .card__media { display: block; aspect-ratio: 4 / 3; background: var(--accent-soft); }
    .card__media img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .card__body { padding: 0.85rem 0.9rem 0.95rem; display: flex; flex-direction: column; gap: 0.35rem; flex: 1; }
    .card__category {
      margin: 0; font-size: 0.63rem; letter-spacing: 0.1em;
      text-transform: uppercase; color: var(--muted); font-weight: 700;
    }
    .card__name { margin: 0; font-size: 0.98rem; line-height: 1.3; }
    .card__name a { color: inherit; text-decoration: none; }
    .card__name a:hover { color: var(--accent-strong); }
    .card__rating { margin: 0; display: flex; align-items: center; gap: 0.35rem; font-size: 0.76rem; color: var(--muted); }
    .card__rating--none { font-style: italic; }
    .card__stars { color: var(--warn); letter-spacing: 0.05em; }
    .card__footer {
      margin-top: auto; padding-top: 0.6rem;
      display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;
    }
    .card__price { font-weight: 700; font-size: 1rem; font-variant-numeric: tabular-nums; }
    .card__soldout { font-size: 0.76rem; color: var(--muted); font-style: italic; }
  `,
})
export class ProductCard {
  /**
   * `input.required<T>()` has no default and no `| undefined` in its type.
   *
   * This is strictly better than a React required prop: React's `propTypes`
   * warn at runtime and TypeScript's required props are checked at the call
   * site only. Here, Angular's template compiler fails the BUILD if a parent
   * renders `<app-product-card />` without binding `[product]`.
   */
  readonly product = input.required<Product>();

  /** How many of this product are already in the cart. Passed down, not injected. */
  readonly inCart = input(0);

  /** Marks the LCP image. Only the first row of a grid should set this. */
  readonly priority = input(false);

  /**
   * `output<Product>()` — a callback prop, inverted.
   *
   * The parent listens with `(added)="cart.add($event)"`. `$event` is the
   * emitted value and is fully typed as `Product` thanks to strictTemplates.
   */
  readonly added = output<Product>();

  /**
   * `computed`, not a method, and not done in the template.
   *
   * `{{ '★'.repeat(product().rating.average) }}` in a template would re-run on
   * every change detection cycle. This runs once per product and caches.
   */
  protected readonly stars = computed(() => {
    const rating = this.product().rating;
    if (rating === null) {
      return '';
    }
    const filled = Math.round(rating.average);
    return '★'.repeat(filled) + '☆'.repeat(Math.max(0, 5 - filled));
  });
}
