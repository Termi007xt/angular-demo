import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, distinctUntilChanged, of, switchMap, tap } from 'rxjs';
import { AuthStore } from '../../../core/auth/auth-store';
import { describeError, toAppError } from '../../../core/error/app-error';
import { SignalInspector } from '../../../core/learning/signal-inspector';
import { EmptyState } from '../../../shared/ui/empty-state';
import { Spinner } from '../../../shared/ui/spinner';
import { MoneyPipe } from '../../../shared/util/money-pipe';
import { RelativeTimePipe } from '../../../shared/util/relative-time-pipe';
import { OrderApi } from '../data-access/order-api';
import { Order, orderStatusLabel, orderStatusTone } from '../model/order';

/**
 * ============================================================================
 * THE TYPEAHEAD — where RxJS genuinely earns its place
 * ============================================================================
 *
 * Everything else in this app uses signals. This screen uses RxJS, and it is
 * worth understanding exactly why, because "when do I use which" is the
 * question that causes the most confusion in a signals-era Angular codebase.
 *
 * THE RULE:  signals for STATE. RxJS for TIME and CO-ORDINATION.
 *
 * This screen needs three things signals cannot express:
 *
 *   1. DEBOUNCE — "wait 300ms after typing stops". That is about time.
 *   2. CANCELLATION — "abandon the request for 'sam' if the user types 'sami'".
 *   3. ORDERING — "the last keystroke must win, even if an earlier request
 *      comes back later".
 *
 * `switchMap` does 2 and 3 in one word. That is the entire reason RxJS is
 * still in Angular, and it is why the migration guide says to learn ~10
 * operators well rather than dismissing the library.
 *
 * ---------------------------------------------------------------------------
 * WHY THIS BUG IS INVISIBLE ON LOCALHOST — and reproducible here
 * ---------------------------------------------------------------------------
 * The /api/orders endpoint delays each response by a RANDOM 150–900ms. So
 * responses genuinely arrive out of order, exactly as they do on a real
 * network and never do on localhost.
 *
 * Without `switchMap`, typing "sam" quickly would sometimes render the results
 * for "sa" — because that request resolved later. With it, superseded requests
 * are unsubscribed, which for HttpClient means the underlying fetch is
 * ABORTED. Watch the counters below the search box: "requests started" climbs
 * faster than "responses rendered", and the difference is cancellations.
 *
 * ---------------------------------------------------------------------------
 * WHAT THE REACT VERSION LOOKED LIKE
 * ---------------------------------------------------------------------------
 *   const [query, setQuery] = useState('');
 *   const [results, setResults] = useState([]);
 *   const latest = useRef(0);
 *
 *   useEffect(() => {
 *     const id = ++latest.current;              // manual sequence number
 *     const controller = new AbortController();
 *     const timer = setTimeout(() => {
 *       fetch(`/api/orders?q=${query}`, { signal: controller.signal })
 *         .then(r => r.json())
 *         .then(d => { if (id === latest.current) setResults(d.items); });
 *     }, 300);
 *     return () => { clearTimeout(timer); controller.abort(); };
 *   }, [query]);
 *
 * That is the hand-rolled version of debounce + switchMap, and the
 * `if (id === latest.current)` line is the part people forget. It is not that
 * React cannot do this — it is that you re-derive it from first principles
 * every time, and RxJS gives it a name.
 */
@Component({
  selector: 'app-orders-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe, RelativeTimePipe, Spinner, EmptyState],
  templateUrl: './orders-page.html',
  styleUrl: './orders-page.css',
})
export class OrdersPage {
  private readonly api = inject(OrderApi);
  private readonly inspector = inject(SignalInspector);

  protected readonly auth = inject(AuthStore);

  /** What the user has typed. Plain signal state. */
  protected readonly query = signal('');

  /** Visible proof of cancellation — see the template. */
  protected readonly requestsStarted = signal(0);
  protected readonly responsesRendered = signal(0);

  protected readonly searching = signal(false);
  protected readonly searchError = signal<string | null>(null);

  /**
   * The pipeline. Read it top to bottom as a sentence:
   *
   *   take the query signal as a stream
   *   → wait until typing pauses for 300ms
   *   → ignore it if the text did not actually change
   *   → cancel any in-flight request and start a new one
   *   → hand the result back as a signal
   */
  protected readonly orders = toSignal(
    toObservable(this.query).pipe(
      debounceTime(300),
      distinctUntilChanged(),

      // `tap` is for side effects. Writing a signal here is FINE — the rule
      // against writing signals applies to `computed`, not to observables.
      tap(() => {
        this.searching.set(true);
        this.searchError.set(null);
        this.requestsStarted.update((n) => n + 1);
      }),

      /**
       * `switchMap`, not `mergeMap`.
       *
       *   switchMap  — cancel the previous inner observable. Correct for
       *                search, navigation, autocomplete: only the latest
       *                matters.
       *   mergeMap   — run all of them concurrently. Correct for independent
       *                writes, e.g. firing analytics events.
       *   concatMap  — queue them in order. Correct when order matters and
       *                none may be dropped, e.g. sequential saves.
       *   exhaustMap — ignore new ones while one is running. Correct for
       *                "submit" buttons — it makes double-clicks harmless.
       *
       * Choosing wrongly here is the classic RxJS bug. mergeMap would
       * reintroduce the out-of-order rendering that switchMap exists to stop.
       */
      switchMap((query) =>
        this.api.search(query).pipe(
          /**
           * `catchError` INSIDE the switchMap, not outside.
           *
           * This is subtle and important: an error reaching the outer pipe
           * would terminate the whole stream, and the search box would stop
           * working for the rest of the session with no visible cause.
           * Catching inside means one failed request is handled and the outer
           * stream lives on.
           *
           * Getting this wrong produces "the search stopped working after an
           * error and only a refresh fixes it" — a genuinely confusing bug.
           */
          catchError((error: unknown) => {
            this.searchError.set(describeError(toAppError(error)));
            return of([] as readonly Order[]);
          }),
        ),
      ),

      tap(() => {
        this.searching.set(false);
        this.responsesRendered.update((n) => n + 1);
      }),
    ),
    { initialValue: [] as readonly Order[] },
  );

  protected readonly cancelled = computed(() =>
    Math.max(0, this.requestsStarted() - this.responsesRendered()),
  );

  protected readonly resultCount = computed(() => this.orders().length);

  /**
   * Rows with their display label and tone precomputed.
   *
   * ⚠️ WHY NOT METHODS. The first draft of this component exposed
   * `label(order)` and `tone(order)` and called them from the template:
   *
   *     <span [class]="'badge--' + tone(order)">{{ label(order) }}</span>
   *
   * Angular cannot know whether a method's return value changed, so it
   * re-invokes it on EVERY change detection cycle — twice per row, for every
   * row, forever. With signals the cycles are rarer than in the Zone.js days,
   * but it is still unbounded work for no reason, and it scales with list
   * length.
   *
   * The fix is always one of: a `computed` (this), or a pure pipe (see
   * money-pipe.ts). Never a method call in a binding. It is item 6 in the
   * migration guide's "habits to break", and it is the easiest one to slip
   * back into because it reads so naturally.
   */
  protected readonly rows = computed(() =>
    this.orders().map((order) => ({
      order,
      label: orderStatusLabel(order.status),
      tone: orderStatusTone(order.status),
    })),
  );

  constructor() {
    this.inspector.watch('orders.query', this.query);
    this.inspector.watch('orders.resultCount', this.resultCount);
    this.inspector.watch('orders.requestsStarted', this.requestsStarted);
    this.inspector.watch('orders.cancelled', this.cancelled);
  }

  protected onQueryInput(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.query.set(target.value);
    }
  }

}
