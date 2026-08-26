import { Lesson } from '../../core/learning/lesson';

export const ORDERS_LESSON: Lesson = {
  id: 'orders',
  title: 'Where RxJS earns its place',
  summary:
    'A typeahead against an endpoint with random 150–900ms latency. Debounce, cancellation and last-write-wins ordering are things signals cannot express — this is the screen that shows why RxJS is still in Angular, and how little of it you need.',

  concepts: [
    {
      name: 'toObservable + toSignal',
      whatItIs:
        'The two bridges. toObservable turns a signal into a stream; toSignal turns a stream back into a signal and handles teardown automatically.',
      whyAngularDoesThis:
        'Signals are pull-based and synchronous; observables are push-based and describe values over time. Neither subsumes the other, so Angular gives you a clean seam instead of forcing one model. Bridge at the edges and keep the middle in whichever model fits.',
      reactEquivalent: 'useSyncExternalStore, or a useEffect that subscribes and setStates',
      file: 'features/orders/feature/orders-page.ts',
    },
    {
      name: 'debounceTime',
      whatItIs: 'Waits for a 300ms pause in typing before letting a value through.',
      whyAngularDoesThis:
        'Debounce is a statement about time, and a signal has no notion of time — it only knows its current value. Operators are the vocabulary for temporal behaviour.',
      reactEquivalent: 'useEffect with setTimeout and a clearTimeout cleanup',
      file: 'features/orders/feature/orders-page.ts',
    },
    {
      name: 'switchMap',
      whatItIs:
        'Cancels the in-flight request when a new value arrives. For HttpClient, cancelling means the underlying fetch is genuinely aborted.',
      whyAngularDoesThis:
        'Search, autocomplete and navigation all share the property that only the latest request matters. switchMap is the name for that, and it removes the manual sequence-number check that hand-rolled versions always need.',
      reactEquivalent: 'An AbortController plus a latest-request ref you compare against',
      file: 'features/orders/feature/orders-page.ts',
    },
    {
      name: 'catchError placement',
      whatItIs:
        'catchError sits INSIDE switchMap, so one failed request does not terminate the outer stream.',
      whyAngularDoesThis:
        'An observable that errors is finished — it will never emit again. Catching outside would mean one network blip permanently kills the search box until a page refresh, with no error visible.',
      reactEquivalent: 'try/catch inside the fetch, which is naturally scoped correctly',
      file: 'features/orders/feature/orders-page.ts',
    },
    {
      name: 'Functional route guard',
      whatItIs:
        'authGuard is a plain CanActivateFn that injects AuthStore and returns true or a redirect UrlTree.',
      whyAngularDoesThis:
        'It runs during NAVIGATION, before the lazy chunk downloads. A React <RequireAuth> wrapper runs during render, by which point the protected bundle has already been fetched and the component mounted.',
      reactEquivalent: '<RequireAuth><Orders /></RequireAuth> with a <Navigate> redirect',
      file: 'core/auth/auth-guard.ts',
    },
    {
      name: 'Exhaustive union mapping',
      whatItIs:
        'Order status is a union, and the label/tone functions end with a default branch that assigns to never.',
      whyAngularDoesThis:
        'Adding a new status to the union breaks the build at every place that maps it, instead of rendering blank in production. The compiler maintains your switch statements.',
      reactEquivalent: 'The same technique — it is TypeScript, not Angular, and it improves React code identically',
      file: 'features/orders/model/order.ts',
    },
  ],

  comparison: {
    reactTitle: 'Hand-rolled debounce + cancellation',
    react: `const [query, setQuery]     = useState('');
const [results, setResults] = useState([]);
const latest = useRef(0);

useEffect(() => {
  const id = ++latest.current;          // manual sequence number
  const controller = new AbortController();

  const timer = setTimeout(() => {
    fetch(\`/api/orders?q=\${query}\`, { signal: controller.signal })
      .then(r => r.json())
      .then(d => {
        // Without this guard, a slow earlier response
        // overwrites a fast later one.
        if (id === latest.current) setResults(d.items);
      })
      .catch(e => { if (e.name !== 'AbortError') setError(e); });
  }, 300);

  return () => { clearTimeout(timer); controller.abort(); };
}, [query]);`,

    angularTitle: 'The same behaviour, named',
    angular: `protected readonly orders = toSignal(
  toObservable(this.query).pipe(
    debounceTime(300),
    distinctUntilChanged(),
    switchMap(q =>
      this.api.search(q).pipe(
        catchError(e => {                  // inside, not outside
          this.searchError.set(describeError(toAppError(e)));
          return of([] as readonly Order[]);
        }),
      ),
    ),
  ),
  { initialValue: [] as readonly Order[] },
);`,

    takeaway:
      'The React version is not wrong — it is re-derived from first principles every time, and the `if (id === latest.current)` line is the part teams forget. switchMap is that guard, the abort, and the cleanup, in one word.',
  },

  gotchas: [
    {
      symptom: 'Search results flicker between two different queries.',
      cause: 'mergeMap instead of switchMap. Every request resolves and the last to ARRIVE wins, not the last to be SENT.',
      fix: 'switchMap for search and navigation. mergeMap only when every request genuinely matters and order does not.',
    },
    {
      symptom: 'The search box stops working after one failed request, until a page refresh.',
      cause: 'catchError was applied to the outer stream, so the error completed it. A completed observable never emits again.',
      fix: 'Move catchError inside the switchMap projection, so it only handles that inner request.',
    },
    {
      symptom: 'Memory leak warnings, or handlers firing after a component is gone.',
      cause: 'A manual .subscribe() with no teardown.',
      fix: 'Use toSignal(), the async pipe, or takeUntilDestroyed(). toSignal ties the subscription to the injection context, so there is nothing to remember.',
    },
    {
      symptom: 'Double-clicking a submit button fires two requests.',
      cause: 'switchMap cancels the first — which for a POST means you may have half-applied a write.',
      fix: 'exhaustMap for submissions: it ignores new emissions while one is in flight. Never switchMap a non-idempotent write.',
    },
  ],

  questions: [
    {
      question: 'How much RxJS do I actually need to learn?',
      answer:
        'About ten operators: map, filter, switchMap, mergeMap, concatMap, catchError, debounceTime, distinctUntilChanged, combineLatest, startWith — plus takeUntilDestroyed for teardown. That covers the overwhelming majority of real Angular code in 2026. You need far less than Angular teams did three years ago, because signals took over state and resources took over fetching. Learn these well and defer the other 90 operators until a specific problem asks for one.',
    },
    {
      question: 'Could this screen have used httpResource instead?',
      answer:
        'Partly. httpResource would refetch when the query signal changed and would cancel superseded requests. What it would not give you is the 300ms debounce — you would still bridge through RxJS for that, or hand-roll a debounced signal. That is exactly the boundary: resources for "fetch derived from state", operators when timing is part of the requirement.',
    },
    {
      question: 'Is writing signals inside tap() allowed? It looks like a side effect.',
      answer:
        'Yes, and it is the normal way to bridge. The prohibition on writing signals applies to computed() (NG0600), because a computed must be pure. Observables are explicitly about side effects over time, so setting a loading flag in tap is idiomatic. Do not confuse the two rules.',
    },
    {
      question: 'What does the "Cancelled by switchMap" counter actually prove?',
      answer:
        'That requests started minus responses rendered is non-zero — those are fetches the browser aborted mid-flight. Type quickly and it climbs. Look at the API terminal at the same time: the server still received every prefix, because cancellation happens client-side after the request is sent. That distinction matters when you are reasoning about server load versus client correctness.',
    },
    {
      question: 'Why is the guard not enough to secure this page?',
      answer:
        'Because guards are UX, not security. Anyone can edit the JavaScript. /api/me returns 401 on its own, independently of what the client believes — the server is the only place authorisation is real. A guard prevents a confusing screen; it prevents nothing else.',
    },
  ],
};
