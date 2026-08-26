// @ts-nocheck
/**
 * ============================================================================
 * REACT REFERENCE — product detail
 * ============================================================================
 *
 * Compare with `product-page.ts` + `product-page.html`.
 *
 * THE ONE TO STUDY IS THE QUANTITY RESET. It is a small requirement — "reset
 * the quantity to 1 when the user navigates to a different product" — and
 * React has three answers, all with a real cost:
 *
 *   A) useEffect(() => setQuantity(1), [id])
 *      Runs AFTER the render in which `id` changed. For one frame the new
 *      product is on screen with the previous product's quantity. Users see
 *      it as a flicker; tests see it as a race.
 *
 *   B) <ProductPage key={id} />  from the parent route
 *      Correct, but nuclear: it remounts EVERYTHING, discarding scroll
 *      position, any open accordion, any in-flight cache, and re-running every
 *      mount effect.
 *
 *   C) Setting state during render with a previous-value ref
 *      The pattern React's own docs recommend. It works, and it reads like a
 *      workaround because it is one:
 *
 *          const [prevId, setPrevId] = useState(id);
 *          if (id !== prevId) { setPrevId(id); setQuantity(1); }
 *
 * Angular's answer is a primitive with a name:
 *
 *          quantity = linkedSignal({ source: () => this.id(), computation: () => 1 });
 *
 * No extra frame, no remount, no ref bookkeeping. This is the clearest single
 * case in the whole repo where Angular has a concept React genuinely lacks.
 */

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useCart } from '../../cart/data-access/useCart';
import { toProduct, toProductPage } from '../../catalog/model/product-mapper';
import { ProductCard } from '../../catalog/ui/ProductCard';

const ReviewList = lazy(() => import('../ui/ReviewList'));

export function ProductPage() {
  // The URL, read via a hook. Testing this component means wrapping it in a
  // MemoryRouter with a matching route — you cannot simply pass the id in.
  const { id } = useParams();

  const cart = useCart();

  const { data: product, isLoading, error, refetch } = useQuery({
    queryKey: ['product', id],
    queryFn: () => fetch(`/api/products/${id}`).then((r) => r.json()).then(toProduct),
  });

  const { data: catalog } = useQuery({
    queryKey: ['catalog'],
    queryFn: () => fetch('/api/products?limit=24').then((r) => r.json()).then(toProductPage),
  });

  // ---- the reset problem, option A -----------------------------------------
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setQuantity(1);
  }, [id]);
  // ⚠️ One frame of the new product showing the old quantity. In practice you
  // notice it when a user navigates fast, or when a test asserts too early.

  // ---- derived, memoised by hand -------------------------------------------
  const related = useMemo(() => {
    if (!product || !catalog) return [];
    const ids = new Set(product.relatedIds);
    return catalog.items.filter((p) => ids.has(p.id));
  }, [product, catalog]);

  // ---- @defer, hand-assembled ----------------------------------------------
  const reviewsRef = useRef(null);
  const [reviewsVisible, setReviewsVisible] = useState(false);

  useEffect(() => {
    const node = reviewsRef.current;
    if (!node) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setReviewsVisible(true);
        io.disconnect();
      }
    });
    io.observe(node);
    return () => io.disconnect();
  }, []);

  // ---- the directive, as a hook + manual wiring ----------------------------
  // `[appCopyToClipboard]="item.id"` attaches behaviour to an existing button.
  // Here you get the behaviour, then wire it to the element yourself.
  const [copied, setCopied] = useState(false);
  const copy = async (text) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (isLoading) return <Spinner />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (!product) return <p>That product does not exist.</p>;

  return (
    <>
      <article className="detail">
        <div className="detail__media">
          {/* next/image would give you priority/lazy handling; plain React
              means writing loading and fetchpriority yourself, and remembering
              width/height to avoid layout shift. */}
          <img src={product.imageUrl} alt={product.name} width={640} height={480} />
        </div>

        <div className="detail__info">
          <p>{product.category}</p>
          <h1>{product.name}</h1>

          {product.rating ? (
            <p>
              {product.rating.average.toFixed(1)} out of 5 · {product.rating.count} reviews
            </p>
          ) : (
            <p>Not rated yet</p>
          )}

          <p>{product.description}</p>
          <p>{formatMoney(product.price)}</p>

          {product.inStock ? (
            <div>
              <button onClick={() => setQuantity((q) => Math.max(1, q - 1))}>−</button>
              <span>{quantity}</span>
              <button onClick={() => setQuantity((q) => Math.min(99, q + 1))}>+</button>
              <button onClick={() => cart.add(product, quantity)}>Add {quantity} to cart</button>
            </div>
          ) : (
            <p>Currently sold out.</p>
          )}

          <button onClick={() => copy(product.id)} title={copied ? 'Copied' : 'Copy'}>
            {product.id}
          </button>
        </div>
      </article>

      <div ref={reviewsRef} style={{ minHeight: '16rem' }}>
        {reviewsVisible && (
          <Suspense fallback={<div>Fetching reviews…</div>}>
            <ReviewList productId={product.id} />
          </Suspense>
        )}
      </div>

      {related.length > 0 && (
        <section>
          <h2>Goes well with</h2>
          <div className="related__grid">
            {related.map((other) => (
              <ProductCard key={other.id} product={other} inCart={cart.quantityOf(other.id)} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
