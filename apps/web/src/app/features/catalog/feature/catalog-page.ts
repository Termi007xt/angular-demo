import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged, map } from 'rxjs';
import { SignalInspector } from '../../../core/learning/signal-inspector';
import { EmptyState } from '../../../shared/ui/empty-state';
import { ErrorState } from '../../../shared/ui/error-state';
import { ToastService } from '../../../shared/ui/toast-service';
import { CartStore } from '../../cart/data-access/cart-store';
import { CATEGORY_FILTERS, CategoryFilter, Product, ProductPage } from '../model/product';
import { ProductListDto } from '../model/product-dto';
import { toProductPage } from '../model/product-mapper';
import { ProductCard } from '../ui/product-card';
import { RecommendationStrip } from '../ui/recommendation-strip';

const PAGE_SIZE = 6;
const EMPTY_PAGE: ProductPage = { items: [], nextCursor: null, totalCount: 0 };

/**
 * ============================================================================
 * The catalog — a SMART component
 * ============================================================================
 *
 * It injects services, owns state, and coordinates. Its children
 * (`app-product-card`) inject nothing and just render what they are given.
 *
 * THE SINGLE MOST IMPORTANT THING ON THIS SCREEN: there is no `useEffect`,
 * no `isLoading` boolean, no `try/catch`, and no `AbortController`. Read the
 * `products` resource below and compare it to what you would have written.
 */
@Component({
  selector: 'app-catalog-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  /**
   * Only what this template actually uses.
   *
   * `Spinner` was in this list during development and the build FAILED with
   * NG8113 "Spinner is not used within the template of CatalogPage" — because
   * `extendedDiagnostics.defaultCategory` is set to "error" in tsconfig.
   *
   * That is a deliberate choice worth keeping: unused imports in a standalone
   * component are dead weight that a bundler cannot always prove is dead, and
   * they accumulate fastest in AI-generated code, where an agent adds an
   * import "just in case". Here it cannot.
   */
  imports: [ProductCard, RecommendationStrip, ErrorState, EmptyState],
  templateUrl: './catalog-page.html',
  styleUrl: './catalog-page.css',
})
export class CatalogPage {
  private readonly toasts = inject(ToastService);
  private readonly inspector = inject(SignalInspector);

  protected readonly cart = inject(CartStore);
  protected readonly categories = CATEGORY_FILTERS;

  /** What the user has literally typed. Updates on every keystroke. */
  protected readonly searchInput = signal('');

  /**
   * The debounced version — what we actually search on.
   *
   * WHY RXJS HERE: debouncing is about TIME, and signals have no concept of
   * time. `debounceTime` is exactly the tool for this, and the repo rule is
   * "signals for state, RxJS for orchestration, bridge at the edges".
   *
   * The bridge is both directions in three lines:
   *     toObservable(signal) → operators → toSignal()
   *
   * `takeUntilDestroyed` is NOT needed: `toSignal` ties the subscription to
   * this component's injection context and tears it down automatically. That
   * is the whole reason to prefer it over `.subscribe()`.
   *
   * WHAT YOU WOULD HAVE WRITTEN IN REACT:
   *   const [q, setQ] = useState('');
   *   const [debounced, setDebounced] = useState('');
   *   useEffect(() => {
   *     const t = setTimeout(() => setDebounced(q), 300);
   *     return () => clearTimeout(t);          // ← forget this and it breaks
   *   }, [q]);
   */
  protected readonly search = toSignal(
    toObservable(this.searchInput).pipe(
      debounceTime(300),
      map((value) => value.trim()),
      distinctUntilChanged(),
    ),
    { initialValue: '' },
  );

  protected readonly category = signal<CategoryFilter>('all');

  /**
   * ==========================================================================
   * `linkedSignal` — writable state that RESETS when a source changes
   * ==========================================================================
   *
   * THE PROBLEM IT SOLVES, which you have definitely hit in React:
   *
   *   The user is on page 3 of the results. They type a new search term. If
   *   the cursor is not reset, you ask the server for "page 3 of a result set
   *   that has 2 pages" and get an empty screen.
   *
   * In React, the fix is one of:
   *   · a `useEffect(() => setCursor(null), [search])`  ← an extra render pass,
   *     and briefly renders the wrong state before correcting itself
   *   · `key={search}` on the component to force a remount  ← throws away
   *     everything else too
   *   · resetting the cursor inside every setSearch call    ← easy to forget
   *     at the second call site
   *
   * `linkedSignal` says it declaratively: this signal is WRITABLE (so "next
   * page" can push to it), but whenever `source` changes, it RECOMPUTES from
   * scratch. No effect, no extra render, no forgotten call site.
   *
   * We keep a stack of cursors rather than a single cursor so "previous page"
   * is a `pop`. The cursor values themselves are opaque strings from the
   * server — we never parse them.
   */
  protected readonly cursorStack = linkedSignal<string, readonly string[]>({
    // `source` is any derivation. When its VALUE changes, computation re-runs.
    source: () => `${this.search()}|${this.category()}`,
    computation: () => [],
  });

  protected readonly cursor = computed(() => this.cursorStack().at(-1) ?? null);
  protected readonly pageNumber = computed(() => this.cursorStack().length + 1);

  /**
   * ==========================================================================
   * `httpResource` — declarative data fetching
   * ==========================================================================
   *
   * The request is a FUNCTION OF SIGNALS. Angular tracks which signals it
   * reads (search, category, cursor) and re-runs the fetch when any of them
   * changes. Superseded requests are aborted automatically.
   *
   * WHAT YOU GET WITHOUT WRITING IT:
   *   products.value()      the data
   *   products.isLoading()  loading flag
   *   products.error()      the error
   *   products.reload()     manual refetch
   *   automatic cancellation of in-flight requests you no longer want
   *
   * ---------------------------------------------------------------------------
   * THE REACT VERSION — read this and count the bugs it can have
   * ---------------------------------------------------------------------------
   *
   *   const [products, setProducts] = useState([]);
   *   const [loading, setLoading]   = useState(false);
   *   const [error, setError]       = useState(null);
   *
   *   useEffect(() => {
   *     const controller = new AbortController();
   *     setLoading(true);
   *     setError(null);
   *     fetch(`/api/products?q=${search}&cursor=${cursor}`, { signal: controller.signal })
   *       .then(r => { if (!r.ok) throw new Error(r.statusText); return r.json(); })
   *       .then(d => setProducts(d.items.map(toProduct)))
   *       .catch(e => { if (e.name !== 'AbortError') setError(e); })
   *       .finally(() => setLoading(false));
   *     return () => controller.abort();
   *   }, [search, cursor, category]);   // ← miss one and you get a stale result
   *
   * Three independent state variables that can disagree, a dependency array
   * that is checked by a lint rule rather than the compiler, manual abort
   * wiring, and a `finally` that sets loading false even on an aborted request
   * (a classic flicker bug). react-query existed to delete all of this — and
   * `httpResource` is that, in the framework.
   *
   * NOTE `parse`: this is where DTO becomes domain. Every consumer downstream
   * sees `Product`, never `ProductDto`. In production this is also the natural
   * home for a Zod `.parse()`, which would make the runtime shape match the
   * compile-time type instead of merely asserting that it does.
   */
  protected readonly products = httpResource<ProductPage>(
    () => {
      const cursor = this.cursor();
      return {
        url: '/api/products',
        params: {
          limit: PAGE_SIZE,
          q: this.search(),
          category: this.category(),
          // Only send a cursor when we have one. `undefined` values are
          // dropped from the query string.
          ...(cursor === null ? {} : { cursor }),
        },
      };
    },
    {
      parse: (raw: unknown) => toProductPage(raw as ProductListDto),
      defaultValue: EMPTY_PAGE,
    },
  );

  protected readonly hasPrevious = computed(() => this.cursorStack().length > 0);
  protected readonly hasNext = computed(() => this.products.value().nextCursor !== null);

  protected readonly resultSummary = computed(() => {
    const total = this.products.value().totalCount;
    if (total === 0) {
      return 'No matches';
    }
    return `${total} product${total === 1 ? '' : 's'}`;
  });

  constructor() {
    this.inspector.watch('catalog.search', this.search);
    this.inspector.watch('catalog.category', this.category);
    this.inspector.watch('catalog.page', this.pageNumber);
    this.inspector.watch('catalog.isLoading', this.products.isLoading);
  }

  protected addToCart(product: Product): void {
    this.cart.add(product);
    this.toasts.show(`${product.name} added to cart`, 'success');
  }

  protected nextPage(): void {
    const next = this.products.value().nextCursor;
    if (next !== null) {
      // Immutable push. `this.cursorStack().push(next)` would mutate the array
      // in place, leave the reference unchanged, and change nothing on screen.
      this.cursorStack.update((stack) => [...stack, next]);
    }
  }

  protected previousPage(): void {
    this.cursorStack.update((stack) => stack.slice(0, -1));
  }

  protected setCategory(category: CategoryFilter): void {
    this.category.set(category);
  }

  /**
   * Note the `$event` cast.
   *
   * `strictTemplates` types a native input's `$event` as `Event`, not as
   * something with `.value`. You cannot write `(input)="searchInput.set($event.target.value)"`
   * — `EventTarget` has no `value`, and the template compiler says so.
   *
   * This is a real, small friction that React did not have, and it is
   * catching a real bug class: `event.target` genuinely can be any element.
   * The idiomatic fix is a tiny handler like this one.
   */
  protected onSearchInput(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.searchInput.set(target.value);
    }
  }
}
