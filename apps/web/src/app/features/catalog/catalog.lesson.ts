import { Lesson } from '../../core/learning/lesson';

/**
 * Screen-level teaching content for the catalog.
 *
 * Rendered by the explain panel. Kept next to the feature it describes so the
 * two move together — a lesson in a central `content/` folder would rot the
 * moment someone refactored the screen.
 */
export const CATALOG_LESSON: Lesson = {
  id: 'catalog',
  title: 'Fetching, listing and lazy-loading',
  summary:
    'The catalog is where declarative data fetching replaces the useEffect-and-three-useStates pattern. It also shows the built-in control flow, mandatory track keys, and @defer doing the job React.lazy + Suspense + IntersectionObserver used to.',

  concepts: [
    {
      name: 'httpResource()',
      whatItIs:
        'A fetch whose request is a function of signals. Change a signal it reads and it refetches, aborting the request it superseded.',
      whyAngularDoesThis:
        'Loading, error and data are three facets of one operation, so they are one object rather than three useStates that can contradict each other. Because the request is derived from signals rather than listed in a dependency array, there is no way to forget a dependency — the compiler-level equivalent of react-query without the library.',
      reactEquivalent: 'useEffect(() => { fetch(...) }, [deps]) — or useQuery from react-query',
      file: 'features/catalog/feature/catalog-page.ts',
    },
    {
      name: 'linkedSignal()',
      whatItIs:
        'Writable state that recomputes from scratch whenever a source derivation changes value.',
      whyAngularDoesThis:
        'It names a pattern React never had a primitive for: state that is mostly independent but must reset when something upstream changes. Here the pagination cursor resets when you search or change category. React solutions were an extra useEffect (which renders the wrong state for one frame), a key prop (which throws away too much), or resetting by hand at every call site (which someone eventually forgets).',
      reactEquivalent: 'useEffect(() => setCursor(null), [search]) — or key={search}',
      file: 'features/catalog/feature/catalog-page.ts',
    },
    {
      name: '@for / track',
      whatItIs:
        'The built-in loop. `track` names the stable identity of each row and is mandatory — the build fails without it.',
      whyAngularDoesThis:
        'Angular updates the real DOM directly rather than diffing a virtual tree, so identity is not an optimisation hint, it is how the framework knows which node belongs to which item. Getting it wrong causes visible damage: lost focus, lost scroll, lost input text.',
      reactEquivalent: 'items.map(item => <Row key={item.id} />) — key is only a warning if missing',
      file: 'features/catalog/feature/catalog-page.html',
    },
    {
      name: '@defer',
      whatItIs:
        'A template block that code-splits its contents and loads them on a trigger: on viewport, on interaction, on idle, on hover, on timer, or when a signal is true.',
      whyAngularDoesThis:
        'Lazy-loading is a build concern and a UI concern at once, so it belongs in the template where the compiler can see it. Because it is declarative, bundle analysis and budgets stay accurate — hand-rolled dynamic imports are invisible to tooling.',
      reactEquivalent: 'React.lazy + <Suspense> + a hand-written IntersectionObserver',
      file: 'features/catalog/feature/catalog-page.html',
    },
    {
      name: 'DTO → domain mapping',
      whatItIs:
        'The API sends snake_case, integer cents and ISO date strings. One mapper converts that into the shape the UI actually wants, and nothing downstream sees the wire format.',
      whyAngularDoesThis:
        'Not an Angular rule — a typed-frontend rule. It makes a backend field rename a one-file change instead of a forty-file change, and it is the natural place to add runtime validation with Zod. `httpResource` has a `parse` hook specifically for this.',
      reactEquivalent: 'Usually skipped — the API shape becomes the component shape',
      file: 'features/catalog/model/product-mapper.ts',
    },
    {
      name: 'toObservable + toSignal',
      whatItIs:
        'The bridge between signals and RxJS. Used here to debounce the search box by 300ms.',
      whyAngularDoesThis:
        'Signals have no concept of time, so anything about timing — debounce, throttle, retry, race — stays in RxJS. Bridging at the edge keeps the rest of the component in signal-land.',
      reactEquivalent: 'useEffect with a setTimeout and a clearTimeout cleanup',
      file: 'features/catalog/feature/catalog-page.ts',
    },
  ],

  comparison: {
    reactTitle: 'What you would have written',
    react: `const [products, setProducts] = useState([]);
const [loading, setLoading]   = useState(false);
const [error, setError]       = useState(null);

useEffect(() => {
  const controller = new AbortController();
  setLoading(true);
  setError(null);

  fetch(\`/api/products?q=\${search}&cursor=\${cursor}\`,
        { signal: controller.signal })
    .then(r => {
      if (!r.ok) throw new Error(r.statusText);
      return r.json();
    })
    .then(d => setProducts(d.items))
    .catch(e => {
      if (e.name !== 'AbortError') setError(e);
    })
    .finally(() => setLoading(false));

  return () => controller.abort();
}, [search, cursor, category]);`,

    angularTitle: 'What the Angular version is',
    angular: `readonly products = httpResource<ProductPage>(
  () => ({
    url: '/api/products',
    params: {
      q: this.search(),
      category: this.category(),
      cursor: this.cursor(),
    },
  }),
  { parse: raw => toProductPage(raw as ProductListDto) },
);

// template:
//   products.isLoading()
//   products.error()
//   products.value().items
//   products.reload()`,

    takeaway:
      'Three state variables that can disagree, a dependency array checked only by a lint rule, and manual abort wiring all collapse into one object whose dependencies are discovered rather than declared. The `finally(() => setLoading(false))` in the React version even runs on aborted requests — a real flicker bug that simply cannot be written here.',
  },

  gotchas: [
    {
      symptom: 'You add an item to an array with .push() and the screen does not change.',
      cause:
        'Signals compare by reference. Mutating an array in place leaves the reference identical, so Angular correctly concludes nothing changed. No error is raised.',
      fix: 'Always produce a new value: this._items.update(items => [...items, next]).',
    },
    {
      symptom:
        'You write (input)="query.set($event.target.value)" and the build fails with "Property value does not exist on type EventTarget".',
      cause:
        'strictTemplates types the DOM event properly. `event.target` really can be any element, so it has no `.value`.',
      fix:
        'Use a small handler method that narrows with `instanceof HTMLInputElement`. See onSearchInput in catalog-page.ts.',
    },
    {
      symptom: 'The @defer (on viewport) block loads immediately instead of on scroll.',
      cause:
        'The block was already inside the viewport when the page rendered, so the trigger fired at once and the defer saved nothing. Two causes: a placeholder with no height, OR simply not enough content above it. Measured in this app on a 1652x986 window: the catalog recommendations strip starts at 1193px (below the fold — works), but the PRODUCT page reviews block starts at 549px, because the two-column detail layout is only ~520px tall (above the fold — fires on load).',
      fix: 'Give @placeholder realistic dimensions, and check where the block actually sits at your real viewport size. `on viewport` is only meaningful for content that genuinely starts below the fold; for anything else use `on idle`, `on interaction`, or `on timer`.',
    },
    {
      symptom:
        'You call a formatting method from the template — {{ formatPrice(p) }} — and performance degrades on long lists.',
      cause:
        'Angular cannot know whether a method result changed, so it re-invokes it on every change detection cycle, for every row.',
      fix: 'Use a pure pipe (see money-pipe.ts) or a computed(). Never a method call in a binding.',
    },
  ],

  questions: [
    {
      question: 'Where is the loading state stored? I never declared one.',
      answer:
        'On the resource. `products.isLoading()` is a signal Angular maintains for you, along with `error()`, `value()`, `status()` and `reload()`. That is the point of a resource: the four things you always need arrive as one coherent object rather than as separate useStates you keep in sync.',
    },
    {
      question: 'Why does the request refetch without me listing dependencies anywhere?',
      answer:
        'Because the request function READS signals, and Angular records which ones it read while running it. That is dependency tracking by observation rather than by declaration. The dependency-array bug class — forgetting one, or listing a stale one — does not exist, and there is no exhaustive-deps lint rule because there is nothing to check.',
    },
    {
      question: 'This looks like react-query. Do I still need a data-fetching library?',
      answer:
        'For most applications, no. httpResource covers loading, error, refetch, cancellation and derived-request refetching. What it does not give you is a shared normalised cache across components, background refetch policies, or optimistic-update helpers. If you genuinely need those, the escalation is NgRx SignalStore — but reach for it because you hit a wall, not because Redux was the habit.',
    },
    {
      question: 'Can I use async/await instead of all this?',
      answer:
        'Yes — `resource()` accepts an async loader, and you can also just call an API service that returns a Promise. httpResource is a convenience for the common case. What you should NOT do is fetch inside an effect() and write the result to a signal: that is the React reflex, and it reintroduces every problem resources exist to solve.',
    },
    {
      question: 'Why is there no useMemo anywhere? Should I be worried about performance?',
      answer:
        'There is no render pass over your code, so there is nothing to memoise against. `computed()` is already lazy and cached — it only re-evaluates when a signal it read actually changed. Open the "Live signals" tab in this panel and watch the recalc counters: they move far less often than you would expect, and you did nothing to make that happen.',
    },
    {
      question: 'The component class has no ngOnInit. Where does initialisation go?',
      answer:
        'In field initialisers and the constructor, both of which run once when the class is constructed. `ngOnInit` exists for the case where you need inputs to be set first — but signal inputs and httpResource make that mostly unnecessary, because a resource reading `this.id()` simply waits until it has a value. An empty ngOnInit is a lint error in this repo.',
    },
  ],
};
