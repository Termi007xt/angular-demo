// @ts-nocheck
/**
 * ============================================================================
 * REACT REFERENCE — not compiled, not shipped, not imported by anything
 * ============================================================================
 *
 * This is the React component you would have written to do the job of
 * `catalog-page.ts` + `catalog-page.html`. Open the two side by side.
 *
 * It is excluded from tsconfig.app.json and carries @ts-nocheck, so your
 * editor stays quiet and the build never sees it. This project has no React
 * dependency — these files exist purely to be read.
 *
 * WHAT TO COMPARE, in order of how much it will change your habits:
 *
 *   1. The data fetching block (below) vs `httpResource` in the Angular file.
 *      Count the pieces of state that can contradict each other here: three.
 *      Count them there: zero.
 *
 *   2. `useEffect(() => setCursor(null), [debouncedSearch, category])`
 *      vs `linkedSignal({ source, computation })`. The React version renders
 *      the stale cursor for one frame before correcting itself.
 *
 *   3. The debounce effect vs `toObservable(...).pipe(debounceTime(300))`.
 *
 *   4. `<Suspense>` + `React.lazy` + `IntersectionObserver` vs `@defer (on viewport)`.
 *      The React version is ~25 lines across three places; the Angular version
 *      is four lines of template and code-splits automatically.
 */

import { useCallback, useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react';
import { useCart } from '../../cart/data-access/useCart';
import { toProductPage } from '../model/product-mapper';
import { ProductCard } from '../ui/ProductCard';

const RecommendationStrip = lazy(() => import('../ui/RecommendationStrip'));
const PAGE_SIZE = 6;

export function CatalogPage() {
  const cart = useCart();

  // ---------------------------------------------------------------- search
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  // Debounce. Forget the clearTimeout and every keystroke leaks a timer.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const [category, setCategory] = useState('all');

  // ---------------------------------------------------------- pagination
  const [cursorStack, setCursorStack] = useState([]);
  const cursor = cursorStack.at(-1) ?? null;

  // Reset pagination when the query changes.
  //
  // This is the `linkedSignal` case. Note the problem: this effect runs AFTER
  // the render in which `search` changed, so for one frame the component
  // renders with the NEW search and the OLD cursor — and the fetch effect
  // below may even fire with that invalid combination before this one lands.
  //
  // The alternatives are `key={search + category}` on this component (which
  // throws away scroll position and everything else) or resetting the cursor
  // inside every setSearch/setCategory call site (which someone will forget).
  useEffect(() => {
    setCursorStack([]);
  }, [search, category]);

  // ------------------------------------------------------------- fetching
  const [page, setPage] = useState({ items: [], nextCursor: null, totalCount: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({ limit: String(PAGE_SIZE), q: search, category });
    if (cursor) params.set('cursor', cursor);

    fetch(`/api/products?${params}`, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error(r.statusText);
        return r.json();
      })
      .then((dto) => setPage(toProductPage(dto)))
      .catch((e) => {
        if (e.name !== 'AbortError') setError(e);
      })
      // ⚠️ This runs on abort too, so a cancelled request clears the loading
      // flag for the request that REPLACED it — the classic spinner flicker.
      // Fixing it means another `if (!controller.signal.aborted)` guard.
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [search, category, cursor]); // ← miss one and you serve stale results

  // --------------------------------------------------------------- defer
  const recRef = useRef(null);
  const [recVisible, setRecVisible] = useState(false);

  useEffect(() => {
    const node = recRef.current;
    if (!node) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setRecVisible(true);
    });
    io.observe(node);
    return () => io.disconnect();
  }, []);

  // ------------------------------------------------------------- derived
  // Memoised by hand. In Angular these are `computed()` and memoise themselves.
  const hasPrevious = cursorStack.length > 0;
  const hasNext = page.nextCursor !== null;
  const resultSummary = useMemo(
    () => (page.totalCount === 0 ? 'No matches' : `${page.totalCount} products`),
    [page.totalCount],
  );

  // `useCallback` so ProductCard's React.memo is not defeated by a fresh
  // function identity on every render. There is no Angular equivalent of this
  // chore, because there is no render pass to re-create anything in.
  const addToCart = useCallback((product) => cart.add(product), [cart]);

  return (
    <>
      <section className="hero">
        <h1>Coffee equipment, chosen carefully</h1>
      </section>

      <div className="controls">
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search brewers, grinders, filters…"
        />
        {searchInput !== search && <span>waiting…</span>}

        {['all', 'brewers', 'grinders', 'accessories'].map((option) => (
          <button
            key={option}
            className={category === option ? 'chip chip--active' : 'chip'}
            onClick={() => setCategory(option)}
          >
            {option}
          </button>
        ))}

        <p>{resultSummary}</p>
      </div>

      {loading ? (
        <div className="grid">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="skeleton" />
          ))}
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={() => setCursorStack([...cursorStack])} />
      ) : (
        <>
          <div className="grid">
            {/* `.map()` inline in markup — the thing Angular templates forbid.
                Note also that the empty case requires writing the collection
                expression twice; Angular has `@empty` for exactly this. */}
            {page.items.length === 0 ? (
              <EmptyState title="Nothing matches that" />
            ) : (
              page.items.map((product, i) => (
                <ProductCard
                  key={product.id}          // a warning if omitted, not an error
                  product={product}
                  inCart={cart.quantityOf(product.id)}
                  priority={i < 3}
                  onAdd={addToCart}
                />
              ))
            )}
          </div>

          {(hasPrevious || hasNext) && (
            <nav className="pager">
              <button disabled={!hasPrevious} onClick={() => setCursorStack((s) => s.slice(0, -1))}>
                ← Previous
              </button>
              <span>Page {cursorStack.length + 1}</span>
              <button
                disabled={!hasNext}
                onClick={() => setCursorStack((s) => [...s, page.nextCursor])}
              >
                Next →
              </button>
            </nav>
          )}
        </>
      )}

      <div ref={recRef} style={{ minHeight: '12rem' }}>
        {recVisible && (
          <Suspense fallback={<div className="skeleton" />}>
            <RecommendationStrip />
          </Suspense>
        )}
      </div>
    </>
  );
}
