// @ts-nocheck
/**
 * ============================================================================
 * REACT REFERENCE — the typeahead, hand-rolled
 * ============================================================================
 *
 * Compare with `orders-page.ts`. This is the version most React codebases
 * actually contain, and it is worth reading closely because it is not bad
 * code — it is correct code that had to be derived from first principles.
 *
 * COUNT WHAT YOU HAVE TO GET RIGHT HERE:
 *   1. debounce with a cleanup that cancels the timer
 *   2. an AbortController per request, aborted on cleanup
 *   3. a sequence number, so a slow earlier response cannot overwrite a fast
 *      later one  ← THE ONE EVERYONE FORGETS
 *   4. a loading flag that is not cleared by an aborted request
 *   5. an error state that does not permanently break the search box
 *   6. skipping the error state for AbortError specifically
 *
 * The Angular version expresses 1–6 as: debounceTime, switchMap, catchError.
 * Three operators, and the sequence-number problem cannot exist because the
 * superseded observable is unsubscribed rather than ignored.
 *
 * THE HONEST COUNTERPOINT: react-query's `useQuery` with a queryKey would
 * collapse most of this too, and is the fair comparison for the CATALOG page.
 * But debouncing still lives outside it, and cancellation semantics are
 * configuration rather than a named operator. RxJS's advantage is that the
 * behaviour has a NAME you can search, review, and reason about.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../../core/auth/useAuth';
import { toOrders, orderStatusLabel, orderStatusTone } from '../model/order';

export function OrdersPage() {
  const auth = useAuth();

  const [query, setQuery] = useState('');
  const [orders, setOrders] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);

  const [requestsStarted, setRequestsStarted] = useState(0);
  const [responsesRendered, setResponsesRendered] = useState(0);

  // The sequence number. Without it, the jittery API (150–900ms) will
  // periodically render the results for "sa" after the results for "sam".
  const latestRequestId = useRef(0);

  useEffect(() => {
    // Debounce.
    const timer = setTimeout(() => {
      const requestId = ++latestRequestId.current;
      const controller = new AbortController();
      abortRef.current = controller;

      setSearching(true);
      setSearchError(null);
      setRequestsStarted((n) => n + 1);

      fetch(`/api/orders?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then((r) => {
          if (!r.ok) throw new Error(r.statusText);
          return r.json();
        })
        .then((dto) => {
          // ⚠️ THE GUARD. Delete this line and the bug returns, intermittently,
          // only on slow networks, and never on your machine.
          if (requestId !== latestRequestId.current) return;
          setOrders(toOrders(dto));
          setResponsesRendered((n) => n + 1);
        })
        .catch((e) => {
          if (e.name === 'AbortError') return;
          if (requestId !== latestRequestId.current) return;
          setSearchError(e.message);
        })
        .finally(() => {
          // And another guard, or a cancelled request clears the spinner for
          // the request that replaced it.
          if (requestId === latestRequestId.current) setSearching(false);
        });
    }, 300);

    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [query]);

  const abortRef = useRef(null);

  const cancelled = Math.max(0, requestsStarted - responsesRendered);

  // Derived display data, memoised by hand so the rows are not rebuilt on
  // every render. In Angular this is a `computed` and memoises itself.
  const rows = useMemo(
    () =>
      orders.map((order) => ({
        order,
        label: orderStatusLabel(order.status),
        tone: orderStatusTone(order.status),
      })),
    [orders],
  );

  return (
    <>
      <h1>Orders</h1>
      <p>
        Signed in as <strong>{auth.userName}</strong>.
      </p>

      {/*
        The guard equivalent. Note this runs during RENDER — by the time it
        redirects, this component's chunk has already been downloaded and its
        effects have started. Angular's CanActivateFn runs before
        loadComponent, so the chunk is never fetched.
      */}
      {!auth.isSignedIn && <Navigate to="/sign-in" state={{ from: '/orders' }} replace />}

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by reference or customer name…"
      />
      {searching && <Spinner />}

      <dl className="counters">
        <div><dt>Requests started</dt><dd>{requestsStarted}</dd></div>
        <div><dt>Responses rendered</dt><dd>{responsesRendered}</dd></div>
        <div><dt>Cancelled</dt><dd>{cancelled}</dd></div>
      </dl>

      {searchError && <p role="alert">{searchError}</p>}

      <section>
        {rows.length === 0 ? (
          <EmptyState title={query === '' ? 'No orders yet' : 'Nothing matches that search'} />
        ) : (
          rows.map(({ order, label, tone }) => (
            <article key={order.id}>
              <h2>{order.reference}</h2>
              <p>{order.customerName}</p>
              <span className={`badge badge--${tone}`}>{label}</span>
              <p>{formatMoney(order.total)}</p>
              <time>{formatRelative(order.placedAt)}</time>
            </article>
          ))
        )}
      </section>
    </>
  );
}
