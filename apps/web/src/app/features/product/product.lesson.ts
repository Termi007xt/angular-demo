import { Lesson } from '../../core/learning/lesson';

export const PRODUCT_LESSON: Lesson = {
  id: 'product',
  title: 'Route params, resetting state, and directives',
  summary:
    'The URL binds straight into a signal input, quantity resets on navigation without an effect, reviews defer until you scroll, and a directive attaches copy-to-clipboard behaviour to an ordinary button.',

  concepts: [
    {
      name: 'withComponentInputBinding()',
      whatItIs:
        'A router feature that binds route params, query params and route data directly to signal inputs on the routed component.',
      whyAngularDoesThis:
        'The URL is just another input to the component, so it should arrive the same way every other input does. The practical win is testing: you set the input directly instead of constructing a router and a matching route.',
      reactEquivalent: 'const { id } = useParams()',
      file: 'app.config.ts and features/product/feature/product-page.ts',
    },
    {
      name: 'linkedSignal() for reset-on-change',
      whatItIs:
        'The quantity selector is writable, but recomputes to 1 whenever the product id changes.',
      whyAngularDoesThis:
        'React never had a primitive for "editable state that resets when a prop changes", so the community settled on either a key prop that remounts everything, or setting state during render. linkedSignal names the pattern directly, and does it without an extra render pass showing the stale value first.',
      reactEquivalent: 'key={id} to force a remount, or setState during render',
      file: 'features/product/feature/product-page.ts',
    },
    {
      name: 'Directives',
      whatItIs:
        'A class that attaches behaviour to an existing element via an attribute selector, without wrapping it in anything.',
      whyAngularDoesThis:
        'Behaviour and markup are separable concerns. A HOC has to return a new component and therefore changes the tree; a directive changes nothing structurally and can be applied to any element, including ones you do not own.',
      reactEquivalent: 'A higher-order component, or a hook plus manual wiring of the handler',
      file: 'shared/ui/copy-to-clipboard.ts',
    },
    {
      name: '@defer on a slow endpoint',
      whatItIs:
        'The reviews endpoint takes ~1200ms on purpose. Its component, its JavaScript and its request all wait until the block scrolls into view.',
      whyAngularDoesThis:
        'Lazy-loading declared in the template is visible to the compiler, so the code-splitting is automatic and bundle analysis stays honest.',
      reactEquivalent: 'React.lazy + Suspense + IntersectionObserver, assembled by hand',
      file: 'features/product/feature/product-page.html',
    },
    {
      name: 'NgOptimizedImage and priority',
      whatItIs:
        'The hero image sets `priority` so it is preloaded and not lazy. Cart thumbnails and card images do not, so they lazy-load.',
      whyAngularDoesThis:
        'LCP is decided by one image per screen. Making it explicit — and requiring width and height, which prevents layout shift — turns a performance review item into a compile-time habit.',
      reactEquivalent: 'next/image, or hand-written loading/fetchpriority attributes',
      file: 'features/product/feature/product-page.html',
    },
  ],

  comparison: {
    reactTitle: 'Reading the URL, and resetting state when it changes',
    react: `function ProductPage() {
  const { id } = useParams();
  const [quantity, setQuantity] = useState(1);

  // The quantity must reset when the product changes.
  // Option A — an effect (renders the stale value for one frame):
  useEffect(() => { setQuantity(1); }, [id]);

  // Option B — force a remount from the parent:
  // <ProductPage key={id} />   ...throws away everything else too

  const { data, isLoading } = useQuery(
    ['product', id],
    () => fetch(\`/api/products/\${id}\`).then(r => r.json()),
  );
  ...
}`,

    angularTitle: 'The same thing, declared',
    angular: `readonly id = input.required<string>();   // bound by the router

protected readonly product = httpResource<Product | undefined>(
  () => \`/api/products/\${this.id()}\`,
  { parse: raw => toProduct(raw as ProductDto) },
);

protected readonly quantity = linkedSignal<string, number>({
  source: () => this.id(),        // when this changes value...
  computation: () => 1,           // ...recompute from scratch
});`,

    takeaway:
      'Both the URL binding and the reset are declarations rather than reactions. Nothing runs "after" anything else, so there is no frame in which the component shows the previous product\'s quantity.',
  },

  gotchas: [
    {
      symptom: 'The route param input is always undefined.',
      cause:
        'withComponentInputBinding() is missing from provideRouter() in app.config.ts, or the input name does not exactly match the route segment name.',
      fix: 'Add the feature, and make sure `:id` in the path matches `input.required<string>()` named `id`.',
    },
    {
      symptom: 'You navigate between two products and the page keeps the old data for a moment.',
      cause:
        'By default the router reuses a component instance when only the parameter changes. Signal inputs update in place, which is usually what you want — but any state you hold yourself does not reset.',
      fix:
        'Use linkedSignal for state that must follow the param. If a component genuinely cannot be reused, set `runGuardsAndResolvers` or a route `key`-like strategy — but reach for linkedSignal first.',
    },
    {
      symptom:
        'On a wide screen, this page\'s deferred reviews block loads immediately instead of on scroll.',
      cause:
        'Honest disclosure about this very page: at 820px and wider the detail switches to two columns and becomes only ~520px tall, so the reviews block starts around 549px — inside a typical ~990px viewport. The trigger fires on load and the defer saves nothing here. Narrow the window and it behaves as intended.',
      fix:
        '`on viewport` only earns its keep for content that genuinely starts below the fold at your real viewport sizes. Measure it rather than assuming. The catalog page\'s recommendations strip (at ~1193px) is the honest example in this repo; this one is the cautionary counter-example, left in deliberately.',
    },
    {
      symptom: 'NgOptimizedImage throws "requires width and height".',
      cause:
        'That is deliberate. Without intrinsic dimensions the browser cannot reserve space, and the page shifts when the image lands.',
      fix: 'Set width and height attributes, or use `fill` with a positioned container.',
    },
  ],

  questions: [
    {
      question: 'Why is there no ngOnInit fetching the product?',
      answer:
        'Because the resource reads `this.id()` and therefore starts when it has a value and re-runs when it changes. `ngOnInit` exists mostly for the pre-signal world, where inputs were not available in the constructor. With signal inputs, the resource handles the timing itself. An empty or trivial ngOnInit is a lint error in this repo for exactly that reason.',
    },
    {
      question: 'Can a directive have a template?',
      answer:
        'No — that is the line between a directive and a component. A component is a directive with a template. If your directive wants to render something, make it a component, or use a structural directive with an <ng-template> if you need to control whether/how often existing content is rendered.',
    },
    {
      question: 'How do I do a "render prop" — pass markup into a child?',
      answer:
        'Two options. `<ng-content>` projects markup into a slot, which covers most cases (see empty-state.ts). If you truly need the child to control when and how many times the markup renders, pass an `<ng-template>` and take it as a `TemplateRef` input, then render it with `<ng-container *ngTemplateOutlet>`. That is Angular\'s render-prop equivalent and it is more ceremony than React\'s — use it sparingly.',
    },
    {
      question: 'Does @defer work with @if? What happens if the condition flips?',
      answer:
        'They compose, but remember @defer only ever loads ONCE — after the trigger fires, the chunk stays loaded. It is about code delivery, not about mounting and unmounting. Use @if for conditional rendering and @defer for "do not download this yet".',
    },
  ],
};
