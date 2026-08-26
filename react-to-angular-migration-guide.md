# React + JS → Angular + TypeScript: Migration & Production Standards Guide

**Target stack:** Angular 22.x (current stable, released 3 June 2026) + TypeScript strict mode
**Audience:** a team of React developers moving to Angular
**Last verified:** August 2026

---

## 0. Read this first: the one-paragraph summary

React is a rendering library you assemble a framework around. Angular *is* the framework — router, HTTP client, forms, dependency injection, testing, i18n, SSR, a11y and build tooling ship together and version together. The intellectual jump is not syntax; it's three things: **(1)** your component body runs *once* instead of on every render, **(2)** shared logic arrives via **dependency injection** instead of imports and hooks, and **(3)** the template is a separate, compiled, type-checked language, not JavaScript. Everything else — signals, RxJS, decorators, DI tokens — is downstream of those three.

A critical warning before you start: Angular has accumulated **multiple generations of APIs** (NgModules vs standalone, `*ngIf` vs `@if`, Zone.js vs zoneless, RxJS state vs signals, three separate Forms APIs). Most tutorials and most Stack Overflow answers you will find are written against older generations. **The single biggest risk in this migration is not "learning Angular" — it's ending up with a codebase written in four dialects at once.** Section 8 defines the one dialect your team should use. Enforce it in lint and code review from day one.

---

## 1. Version and support policy (set this before writing code)

| Version | Released | Status as of Aug 2026 |
|---|---|---|
| Angular 22 | 3 June 2026 | **Current stable** — use this |
| Angular 21 | Nov 2025 | LTS until ~May 2027 |
| Angular 20 | May 2025 | LTS until ~Nov 2026 |
| Angular ≤19 | — | End of life |

Facts that shape your policy:

- Angular ships **a major every 6 months**, with **18 months of support** per major (6 months active + 12 months LTS). The CLI and framework majors must match.
- Upgrades are largely automated: `ng update @angular/core @angular/cli` runs **schematics** that rewrite your code for breaking changes. This is a genuine advantage over React's "read the changelog and grep" upgrades — but only if you stay current.
- **Policy to adopt:** upgrade one major within 8 weeks of release; never let the app fall out of active support. Budget half a sprint every 6 months. Teams that skip this end up doing a 4-version jump that costs 10x more.

What v22 specifically changed that affects your standards:

- **Signal Forms, Angular Aria and the async reactivity APIs (`resource` / `httpResource` / `rxResource`) are now stable** — no longer experimental, safe to build production features on.
- **Zoneless change detection is the default** for new projects (Zone.js is no longer installed by `ng new`). Existing apps keep Zone.js until they opt out.
- **`OnPush` is the default** change detection strategy for new components.
- **Selectorless components** — components can be imported directly in templates without a selector string.
- **Webpack-based builders (`@angular-devkit/build-angular`, `@ngtools/webpack`) are deprecated.** Use the esbuild/Vite `@angular/build` application builder. Do not start a new project on the webpack builder.

---

## 2. The core mental model shift

### 2.1 Components are instances, not functions

```jsx
// React: this whole function re-runs on every render
function UserCard({ user }) {
  const [open, setOpen] = useState(false);
  const name = useMemo(() => `${user.first} ${user.last}`, [user]);
  useEffect(() => { track('view', user.id); }, [user.id]);
  return <div onClick={() => setOpen(!open)}>{name}</div>;
}
```

```ts
// Angular: the class is constructed ONCE. Nothing here re-runs on "render".
@Component({
  selector: 'app-user-card',
  templateUrl: './user-card.html',
  styleUrl: './user-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserCard {
  readonly user = input.required<User>();          // ← prop
  private readonly analytics = inject(Analytics);  // ← DI, not import

  protected readonly open = signal(false);
  protected readonly name = computed(() => `${this.user().first} ${this.user().last}`);

  constructor() {
    effect(() => this.analytics.track('view', this.user().id));
  }

  protected toggle(): void { this.open.update(v => !v); }
}
```

Consequences of "runs once" that will bite React developers:

- **There are no stale closures.** `this.user()` is always current. The entire category of bugs that dependency arrays exist to prevent does not exist.
- **There is no `useMemo` for referential stability.** You never re-create a callback or object on render, because there is no render pass over your code.
- **There are no rules of hooks.** No ordering constraints, no "can't call conditionally". (One analogous rule exists: `inject()` must be called in an *injection context* — field initializers or the constructor.)
- **`effect()` is not `useEffect`.** `useEffect` is "run after render". `effect()` is "re-run when the signals I read change." It is for **syncing to something outside Angular** — logging, `localStorage`, a canvas, a third-party lib. It is **not** for deriving state (use `computed`) and **not** for fetching data (use `httpResource`/`resource`). Writing state inside an effect that the effect also reads is how you get infinite loops.

### 2.2 The template is a compiled language, not JavaScript

Angular templates are parsed at build time, type-checked against your component class, and compiled into imperative DOM update instructions. There is no virtual DOM and no diffing of your output.

```html
@if (user.value(); as u) {
  <h2>{{ u.name }}</h2>
} @else if (user.isLoading()) {
  <app-spinner />
} @else {
  <app-empty-state message="No user" />
}

@for (order of orders(); track order.id) {
  <app-order-row [order]="order" (archived)="archive($event)" />
} @empty {
  <p>No orders yet.</p>
}

@switch (status()) {
  @case ('paid')    { <app-badge tone="success" /> }
  @case ('overdue') { <app-badge tone="danger" /> }
  @default          { <app-badge tone="neutral" /> }
}

@defer (on viewport) {
  <app-heavy-chart [data]="data()" />
} @placeholder { <div class="skeleton"></div> }
```

What you gain: `strictTemplates` type-checks every binding, so a typo in a property name or a wrong-typed input is a **compile error**, not a runtime `undefined`. This is a bigger deal than it sounds — it catches an entire class of bug that React+JS ships to production.

What you lose: you cannot drop arbitrary JS into a template. No `.map()`, no inline IIFEs, no ternary chains over arbitrary expressions. Logic that doesn't fit goes into a `computed()` or a **pipe**. This constraint is deliberate and is what makes templates analyzable — treat it as a design forcing function, not an obstacle.

`@defer` deserves special attention: it's declarative lazy-loading (`on viewport`, `on interaction`, `on idle`, `on timer(2s)`, `when condition()`) with built-in placeholder/loading/error blocks. It replaces the `React.lazy` + `Suspense` + `IntersectionObserver` hand-rolling you're used to, and it code-splits automatically.

### 2.3 Dependency injection replaces imports, context, and most hooks

This is the concept React developers underestimate most. In React, to share logic you `import` a module or a custom hook — the dependency is hard-wired at the import site. In Angular you declare *what* you need, and the injector decides *which implementation* you get.

```ts
@Injectable({ providedIn: 'root' })   // tree-shakeable singleton
export class OrderApi {
  private readonly http = inject(HttpClient);
  getOrders(): Observable<Order[]> { return this.http.get<Order[]>('/api/orders'); }
}

// Anywhere:
export class OrderList {
  private readonly api = inject(OrderApi);
}
```

Why this matters in production:

- **Testing.** You swap an implementation with a provider override — no module mocking, no `jest.mock` path juggling, no factory-of-factories.
  ```ts
  TestBed.configureTestingModule({
    providers: [{ provide: OrderApi, useValue: fakeOrderApi }],
  });
  ```
- **Configuration.** `InjectionToken` gives you typed, injectable config with no import cycles.
  ```ts
  export const API_CONFIG = new InjectionToken<ApiConfig>('API_CONFIG');
  // providers: [{ provide: API_CONFIG, useValue: { baseUrl: '/api/v2' } }]
  ```
- **Scoping.** Injectors are hierarchical. Provide a service on a *route* or a *component* and every child gets that instance and it dies with the route. This is React Context, but typed, without a provider-wrapping pyramid and without re-render semantics.

**Habit to build:** when you catch yourself writing a React custom hook, ask "is this a service?" It usually is.

### 2.4 Two reactivity systems, one rule

Angular now has **signals** (pull-based, synchronous, fine-grained) and **RxJS** (push-based, streams). Both are staying. The team-level rule that prevents chaos:

> **Signals for state. RxJS for events and async orchestration. Bridge at the edges.**

| Use case | Use |
|---|---|
| Component/app state, derived values | `signal`, `computed`, `linkedSignal` |
| Fetching data driven by state | `httpResource` / `resource` / `rxResource` |
| DOM/websocket/interval event streams | RxJS Observable |
| Debounce, throttle, switchMap, retry, race | RxJS operators |
| Observable → template/state | `toSignal()` |
| Signal → operator pipeline | `toObservable()` |

```ts
// Declarative fetching — the modern replacement for useEffect + fetch, or react-query
readonly userId = signal<string | null>(null);
readonly user = httpResource<User>(() => {
  const id = this.userId();
  return id ? `/api/users/${id}` : undefined;   // undefined ⇒ don't fetch
});
// Template: user.value(), user.isLoading(), user.error(), user.reload()
```

```ts
// Where RxJS still earns its place
readonly results = toSignal(
  toObservable(this.query).pipe(
    debounceTime(300),
    distinctUntilChanged(),
    switchMap(q => this.api.search(q)),
  ),
  { initialValue: [] },
);
```

RxJS is the steepest part of the learning curve, and the good news is that **you need far less of it than Angular teams did three years ago**. Learn ~10 operators well (`map`, `filter`, `switchMap`, `mergeMap`, `catchError`, `debounceTime`, `distinctUntilChanged`, `combineLatest`, `startWith`, `takeUntilDestroyed`) and defer the rest.

### 2.5 Change detection and zoneless

Historically Angular used **Zone.js**, which monkey-patched every async browser API to know "something might have changed" and then checked the whole component tree. Zoneless removes that: the framework is notified explicitly when a signal changes, an event fires, or an async pipe emits.

For a team arriving fresh in 2026, this is mostly good news — you get modern, fine-grained reactivity by default and never learn the legacy model. Two rules keep you safe:

1. **All rendered state lives in signals** (or comes through the `async` pipe / `toSignal`). State stored in a plain class field and mutated from a `setTimeout` will not update the UI in a zoneless app.
2. **Never call `ChangeDetectorRef.detectChanges()` or `ApplicationRef.tick()` manually.** If you feel the need, you have state that isn't in a signal. Fix that instead.

---

## 3. Concept-by-concept translation table

| React + JS | Angular + TS | Notes |
|---|---|---|
| `props` | `input()`, `input.required()` | Signal inputs; read as `this.foo()` |
| Callback props (`onSave`) | `output<T>()` | `this.saved.emit(value)`; `(saved)="..."` in template |
| Two-way (`value`/`onChange`) | `model<T>()` | `[(value)]="x"` |
| `useState` | `signal()` | `.set()`, `.update()` |
| `useMemo` | `computed()` | Lazy + memoized automatically |
| `useEffect` (sync to outside world) | `effect()` | Not for deriving state or fetching |
| `useEffect` (data fetching) | `httpResource()` / `resource()` | Declarative, has loading/error/reload |
| `useRef` (DOM) | `viewChild()` / `viewChildren()` | Signal-based queries |
| `useContext` | `inject()` + DI providers | Hierarchical, typed |
| Custom hooks | Injectable services (or standalone signal factories) | |
| `children` | `<ng-content>` | Multi-slot via `select=` |
| Render props | `<ng-template>` + `TemplateRef` | |
| HOCs | Directives | Attach behaviour to any host element |
| `React.lazy` + `Suspense` | `@defer` block | Triggers built in |
| CSS-in-JS / CSS Modules | Component `styles`/`styleUrl` | Scoped by default (emulated encapsulation) |
| `react-router` | `@angular/router` | First-party, lazy `loadComponent`/`loadChildren` |
| `axios` interceptors | `HttpInterceptorFn` | Functional, injectable |
| `react-query` / SWR | `httpResource` / `rxResource` (or NgRx SignalStore) | |
| Redux / Zustand | Signal-based service; NgRx SignalStore if you need more | See §6 |
| `react-hook-form` / Formik | **Signal Forms** (`form()` from `@angular/forms/signals`) | Stable in v22 |
| Storybook | Storybook (has Angular support) | Works fine |
| Jest / RTL | **Vitest** (first-party since v21) + Testing Library Angular | |
| Next.js | Angular SSR (`@angular/ssr`) or Analog | |

---

## 4. TypeScript: what actually bites JS developers

Adopting TS at the same time as Angular is two migrations. Angular's compiler will not let you cheat, which is ultimately what you want — but expect a real slowdown for 3–4 weeks.

### 4.1 Turn strictness all the way up on day one

Retrofitting strict mode later is brutal. Start here:

```jsonc
// tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitOverride": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "noPropertyAccessFromIndexSignature": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "target": "ES2022",
    "moduleResolution": "bundler"
  },
  "angularCompilerOptions": {
    "strictTemplates": true,
    "strictInjectionParameters": true,
    "strictStandalone": true,
    "typeCheckHostBindings": true,
    "extendedDiagnostics": { "defaultCategory": "error" }
  }
}
```

`noUncheckedIndexedAccess` is the one people disable in frustration. Don't — `arr[0]` genuinely can be `undefined`, and this flag catches the most common runtime crash in JS code.

### 4.2 The rules that matter most

- **`any` is banned.** Lint it as an error. When you truly don't know a type, use `unknown` and narrow. `any` propagates silently and turns off type checking for everything it touches, including your templates.
- **Type the boundary.** Define DTO types for what the API returns and *domain* types for what your UI uses, with an explicit mapper between them. Never let a raw API shape spread through the app — it's the difference between a 1-file change and a 40-file change when the backend renames a field.
- **Validate at runtime where trust ends.** TS types vanish at runtime. For external inputs (API responses, URL params, `localStorage`), use **Zod** or **Valibot** to parse-and-type in one step. Backend contract drift is the #1 source of "impossible" production errors in typed frontends.
- **Prefer union types over `enum`.** `type Status = 'draft' | 'paid' | 'void'` is simpler, tree-shakes, and narrows better.
- **Exhaustiveness-check your switches:**
  ```ts
  function label(s: Status): string {
    switch (s) {
      case 'draft': return 'Draft';
      case 'paid':  return 'Paid';
      case 'void':  return 'Void';
      default: { const _never: never = s; return _never; }  // compile error if a case is added
    }
  }
  ```
- **`readonly` by default** on fields and array/object types. Immutability is what makes signals and `OnPush` correct.
- **Discriminated unions instead of optional-field soup.** `{ status: 'loading' } | { status: 'ready', data: T } | { status: 'error', error: E }` beats `{ loading?, data?, error? }` — the compiler enforces that you handle each case.
- **`satisfies` for config objects** — validates the shape without widening the inferred type.
- **Avoid `!` (non-null assertion) and type casts** in review. Each one is a place you've told the compiler to stop helping. `input.required()` and proper narrowing remove most of the need.

---

## 5. Standard project structure

Angular does not enforce a folder layout, so **you must standardize it or it will diverge in three sprints**. This layout is the current community consensus and maps cleanly onto Nx if you later split into libraries.

```
src/
  app/
    app.ts                    # root component
    app.config.ts             # application providers (bootstrap config)
    app.routes.ts             # top-level route table
    core/                     # app-wide, imported ONCE, never by features
      auth/                   #   auth store, guards, token refresh
      http/                   #   interceptors: auth, error, correlation-id, retry
      error/                  #   global ErrorHandler, Sentry wiring
      config/                 #   InjectionTokens + runtime config loader
    shared/
      ui/                     # presentational, zero-dependency components (Button, Modal)
      data-access/            # API clients used by 2+ features
      util/                   # pure functions, pipes, validators, types
    features/
      orders/
        data-access/          # order-api.ts, order-store.ts
        feature/              # routed, stateful components + orders.routes.ts
        ui/                   # presentational components local to orders
        model/                # types + DTO mappers
      billing/
        ...
  assets/
  styles/                     # design tokens, theme, resets — global only
```

Rules that make this hold up:

1. **Dependency direction is one-way:** `features → shared → (nothing)`. A feature never imports from another feature. Cross-feature needs get promoted to `shared/` or communicated via a `core/` service. Enforce with `eslint-plugin-boundaries` or Nx tags — **automated enforcement, not a wiki page**.
2. **Every feature is lazy-loaded** at the route level. This is nearly free in Angular and directly controls your initial bundle.
3. **Smart vs presentational split.** `feature/` components inject services and hold state. `ui/` components take `input()`s, emit `output()`s, inject nothing, and are trivially testable and Storybook-able.
4. **No barrel files (`index.ts`) inside the app** — they create import cycles and defeat tree-shaking. Barrels are for published library boundaries only.
5. **Naming:** the modern Angular style guide dropped the mandatory `.component.ts` / `.service.ts` suffixes (`user-card.ts`, `order-api.ts`). Teams migrating from React often keep the suffixes for legibility. **Either is fine — pick one, write it in the ADR, and lint it.** Files are `kebab-case`, classes are `PascalCase` with no `Ng` prefix, selectors are `app-` prefixed (`app-user-card`).
6. **Use the CLI to generate everything** (`ng generate component features/orders/ui/order-row`). Consistency for free. Add project-level schematic defaults in `angular.json`.

### 5.1 Bootstrap configuration

```ts
// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),      // route params bind straight to signal inputs
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
      withViewTransitions(),
    ),
    provideHttpClient(
      withFetch(),
      withInterceptors([correlationIdInterceptor, authInterceptor, errorInterceptor]),
    ),
    { provide: ErrorHandler, useClass: AppErrorHandler },
    { provide: API_CONFIG, useFactory: loadRuntimeConfig },
  ],
};
```

`withComponentInputBinding()` is a small feature with a large ergonomic payoff: `/orders/:id` binds directly to `readonly id = input.required<string>()` on the routed component. No `useParams`, no router injection.

---

## 6. State management: resist the Redux reflex

The most common mistake React teams make in Angular is importing their Redux habits wholesale and reaching for NgRx on day one. Angular's DI + signals already give you most of what Redux was invented to solve.

**Escalation ladder — do not skip a rung without a reason you can write down:**

1. **Component signals.** Local state. Most components stop here.
2. **A signal-based service** (`providedIn: 'root'`, or provided on a route for scoped lifetime). This handles the large majority of real applications.
3. **`httpResource` / `rxResource`** for server state — it is *cache + loading + error + refetch*, i.e. most of what you used `react-query` for.
4. **NgRx SignalStore** when you need entity collections, devtools time-travel, cross-cutting effects, or 10+ engineers touching the same state.
5. **Full NgRx Store (Redux pattern)** only for genuinely complex, event-sourced, heavily-audited domains.

```ts
@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly api = inject(CartApi);

  private readonly _items = signal<readonly CartItem[]>([]);
  readonly items = this._items.asReadonly();                     // expose read-only
  readonly count = computed(() => this.items().reduce((n, i) => n + i.qty, 0));
  readonly subtotal = computed(() => this.items().reduce((s, i) => s + i.qty * i.price, 0));
  readonly isEmpty = computed(() => this.items().length === 0);

  add(item: CartItem): void {
    this._items.update(items => [...items, item]);               // immutable update
  }

  remove(id: string): void {
    this._items.update(items => items.filter(i => i.id !== id));
  }
}
```

The `private _x` + `readonly x = this._x.asReadonly()` pattern is the standard: only the owning service can write. Adopt it universally — it prevents the "who mutated this?" problem without any framework ceremony.

---

## 7. Forms

Angular has three forms APIs. Your standard should name exactly one for new code.

| API | Status | Use it? |
|---|---|---|
| **Signal Forms** (`@angular/forms/signals`) | Stable in v22 | **Yes — default for all new forms** |
| Reactive Forms (`FormGroup`/`FormControl`) | Fully supported | Only when a third-party lib requires it |
| Template-driven (`ngModel`) | Legacy | No |

Signal Forms invert the old model: **your data signal is the source of truth**, and `form()` wraps it into a field tree whose validity, errors, touched state and values are all signals.

```ts
import { form, required, email, minLength } from '@angular/forms/signals';

interface Signup { name: string; email: string; password: string; }

export class SignupPage {
  protected readonly model = signal<Signup>({ name: '', email: '', password: '' });

  protected readonly signupForm = form(this.model, (f) => {
    required(f.name, { message: 'Name is required' });
    required(f.email);
    email(f.email);
    minLength(f.password, 12, { message: 'Use at least 12 characters' });
  });

  protected submit(): void {
    if (this.signupForm().invalid()) return;
    this.api.signup(this.model());
  }
}
```

```html
<input [formField]="signupForm.name" />
@if (signupForm.name().touched() && signupForm.name().invalid()) {
  <p class="error">{{ signupForm.name().errors()[0]?.message }}</p>
}
```

Points worth internalizing:

- Import from **`@angular/forms/signals`**, not `@angular/forms` — mixing them up is the most common first error.
- **There is no `FormArray`.** Dynamic lists are just arrays in your model signal; update the signal and the field tree follows.
- **Custom controls no longer need `ControlValueAccessor`.** Implement `FormValueControl` by exposing a single `model()` signal. This deletes an enormous amount of boilerplate — and these controls also work inside old Reactive Forms, so you can migrate bottom-up.
- Reactive Forms and Signal Forms **coexist** in the same app (`compatForm` bridges them). You do not need a big-bang forms migration.
- Authoritative reference: `angular.dev/guide/forms/signals`.

---

## 8. The team dialect: what's standard, what's banned

Print this. Put it in your PR template. This is the section that prevents a four-dialect codebase.

| Do this | Not this | Why |
|---|---|---|
| Standalone components | `NgModule` | NgModules are legacy; never write a new one |
| `@if` / `@for` / `@switch` | `*ngIf` / `*ngFor` / `*ngSwitch` | Built-in control flow; better types, better perf, no imports |
| `inject()` | Constructor parameter injection | Works in functions and field initializers; better inheritance |
| `input()` / `output()` | `@Input()` / `@Output()` | Signal-based, required-inputs, type-safe |
| `viewChild()` / `contentChild()` | `@ViewChild()` / `@ContentChild()` | Signal queries, no lifecycle timing games |
| `signal` / `computed` for state | `BehaviorSubject` for state | Reserve RxJS for streams |
| `httpResource` / `rxResource` | `ngOnInit` + `subscribe` + manual flags | Loading/error/reload handled for you |
| `async` pipe or `toSignal()` | Manual `.subscribe()` in components | No leak risk |
| `takeUntilDestroyed()` | `takeUntil(this.destroy$)` + `ngOnDestroy` | Ceremony deleted |
| Functional guards/interceptors/resolvers | Class-based | Class-based APIs are deprecated |
| `provideX()` functions | `XModule.forRoot()` | The modern provider API |
| `@defer` | Hand-rolled `IntersectionObserver` lazy loading | Declarative, auto code-split |
| `@angular/build` (esbuild) | `@angular-devkit/build-angular` (webpack) | Webpack builders deprecated in v22 |
| `computed()` | Calling a method from the template | Template method calls re-evaluate constantly |
| `track item.id` | `track $index` on keyed data | `$index` on reorderable lists destroys and rebuilds DOM |

**Lint enforcement:** `@angular-eslint` ships rules covering most of this. Add `no-explicit-any` as an error, `prefer-standalone`, `prefer-inject`, `prefer-signals`, `prefer-output-emitter-ref`, and `no-empty-lifecycle-method`. Rules you don't enforce automatically will not hold.

---

## 9. Habits to break, and what replaces them

Coming from React, these are the specific reflexes that produce bad Angular code:

1. **Reaching for `effect()` whenever you would have written `useEffect`.** Ask in order: can this be a `computed()`? Can it be an `httpResource`? Can it be `linkedSignal`? Only if all three are no is it an effect.
2. **Manual memoization everywhere.** `computed()` is already lazy and cached. There is no re-render to optimize away.
3. **Prop drilling.** Three levels of passing something down means it should be an injected service — often provided at the route level so its lifetime matches the feature.
4. **Callback props through many layers.** Child emits an `output()` one level; beyond that, both components talk to the same injected store.
5. **`$index` as a track key.** In React a bad `key` causes subtle bugs; in Angular a bad `track` causes visible DOM thrash and lost focus/scroll state. Always track a stable id.
6. **Doing work in the template.** `{{ formatCurrency(total()) }}` re-runs on every check. Use a `computed()` or a pure pipe.
7. **Returning objects from method calls in bindings.** `[config]="makeConfig()"` returns a new object on every check and defeats `OnPush` on the child. Note the precise boundary: a plain object *literal* is fine — Angular's compiler hoists a fully static literal to a constant, and wraps a literal containing dynamic parts in `pureFunction1..N`, which memoises on the argument values. React has no equivalent optimisation, which is why the habit carries over from there. *(Corrected Aug 2026 — the original wording said inline literals were the problem. Verified empirically with render counters; see `/learn` demo 5 in the workshop repo, and §14.3.)*
8. **Manual `subscribe()` in components.** Use the `async` pipe, `toSignal()`, or `takeUntilDestroyed()`. Unmanaged subscriptions are Angular's classic memory leak.
9. **Nested `subscribe()`.** That's `switchMap`/`concatMap`. Nested subscribes are the RxJS equivalent of callback hell and break cancellation.
10. **`any` as a migration shortcut.** It spreads. One `any` at an API boundary silently unchecks a whole feature, templates included.
11. **Writing your own everything.** Angular has a first-party router, HTTP client, forms, animations, a11y (Angular Aria, stable in v22), i18n, and CDK primitives (overlay, drag-drop, virtual scroll, focus trap). Check before you install.
12. **Copying patterns from old tutorials.** If a blog post shows `NgModule`, `*ngIf`, or `constructor(private http: HttpClient)`, it predates your standard. Filter search results by "Angular 20+" and prefer `angular.dev`.

Habits to actively **develop**:

- Model your domain in types **first**, then build components around them.
- Ask "smart or presentational?" before writing any component.
- Ask "does this belong in a service?" before writing any non-trivial component method.
- Read the CHANGELOG each major and run `ng update` promptly.
- Reach for a schematic before hand-editing repetitive code — Angular ships migrations for control flow, standalone, `inject()`, signal inputs, outputs, lazy routes, and unused-import cleanup.

---

## 10. Production checklist

### Build & performance
- `@angular/build` application builder (esbuild/Vite). Webpack builders are deprecated.
- **Bundle budgets in `angular.json`, failing the build** — this is the single highest-leverage guardrail:
  ```jsonc
  "budgets": [
    { "type": "initial", "maximumWarning": "500kB", "maximumError": "800kB" },
    { "type": "anyComponentStyle", "maximumWarning": "4kB", "maximumError": "8kB" }
  ]
  ```
- Every feature route lazy-loaded; `@defer` for below-the-fold and heavy third-party widgets.
- `NgOptimizedImage` for LCP images (`priority` on the hero).
- SSR + hydration (`@angular/ssr`) if SEO or first-paint matters; incremental hydration for heavy pages.
- Track bundle size per PR (`source-map-explorer` or `esbuild-visualizer` in CI).

### Testing
- **Vitest** (first-party since v21) as the unit runner; **Testing Library for Angular** for component tests so you assert on behaviour, not implementation.
- `provideHttpClientTesting()` for HTTP; override providers rather than mocking modules.
- **Playwright** for e2e, on critical user journeys only.
- Test the store services hard (pure, fast, high value); test presentational components lightly.
- Coverage thresholds in CI, but treat coverage as a smoke alarm, not a goal.

### Code quality gates
- ESLint + `@angular-eslint` + `@typescript-eslint` (type-aware rules on), Prettier, Stylelint.
- Architectural boundary lint (`eslint-plugin-boundaries` or Nx tags).
- `husky`/`lefthook` + `lint-staged` pre-commit; conventional commits + `commitlint`.
- CI: install → lint → typecheck → unit → build (with budgets) → e2e on main.
- **ADRs** (`/docs/adr/*.md`) for every framework-level decision: state library, forms API, folder layout, naming. In a migration this is what stops the same debate recurring monthly.

### Runtime robustness
- Global `ErrorHandler` → Sentry/equivalent, with source maps uploaded.
- HTTP interceptors for auth token attach/refresh, correlation IDs, retry-with-backoff on idempotent calls, and centralized error → toast mapping.
- **Runtime config, not build-time environments.** Fetch `/config.json` at bootstrap and provide it via `InjectionToken`, so one artifact promotes through dev → staging → prod. `environment.ts` files force per-environment rebuilds.
- Feature flags injected the same way.

### Security & accessibility
- Angular auto-escapes interpolation — **`bypassSecurityTrust*` requires a reviewer sign-off, always.**
- Strict CSP; Angular supports hash-based CSP for inline styles.
- `HttpClient` XSRF protection configured to match your backend.
- Angular Aria (stable in v22) + CDK a11y for focus management and live regions; `eslint-plugin-jsx-a11y`'s Angular counterpart via `@angular-eslint` template a11y rules; axe in e2e.

### UI library
Pick one and commit: **Angular Material + CDK** (first-party, best a11y, opinionated look), **PrimeNG** (broadest component set), or **Tailwind + CDK primitives / Spartan** if you want React-style headless composition. Do not mix two.

---

## 11. Migration strategy

**Do not attempt a big-bang rewrite of a live product.** The failure mode is well documented: 9 months of no features, a half-finished port, and a business that lost patience.

### Recommended sequence

**Phase 0 — Foundations (1–2 weeks).**
Stand up the Angular 22 shell: strict tsconfig, folder structure, lint/CI, auth, HTTP interceptors, error handling, design tokens, one real end-to-end vertical slice (a routed page that fetches, renders, and submits a form). Write the ADRs. This slice is your reference implementation and your training material.

**Phase 1 — Port the non-UI layer.**
Types, DTO mappers, API clients, validation rules, business logic. Mostly framework-agnostic TypeScript, so it's fast and derisks the domain model before any UI work.

**Phase 2 — Strangler pattern, route by route.**
Run both apps behind one reverse proxy and move routes across one at a time, lowest-traffic and lowest-risk first. Options for coexistence, in order of preference:
1. **Proxy-level split** (`/app/v2/*` → Angular). Simplest, no shared runtime, no framework bridging. Prefer this unless you have a hard reason not to.
2. **Native Federation / Module Federation** shell if you truly need both frameworks on one screen.
3. **Wrap React leaf components as custom elements** for a small number of irreplaceable widgets. Treat as temporary and track them as debt.

Share a design-token layer (CSS custom properties) between both apps from day one so the seam is invisible to users.

**Phase 3 — Decommission.** Delete React routes as they're replaced; set a hard date for removing the bridge. Bridges that lack a deletion date become permanent.

### Definition of done per migrated screen
Feature parity verified against the old screen · unit tests for logic · one e2e for the happy path · a11y check passed · within bundle budget · no `any`, no `!`, no manual `subscribe`.

### Team ramp plan
- **Week 1:** TypeScript strict fundamentals + Angular tour of heroes on v22. Everyone builds the same small app.
- **Week 2:** Signals, DI, routing, `httpResource`. Pair on the Phase 0 vertical slice.
- **Week 3:** Signal Forms, testing with Vitest + Testing Library, the ten RxJS operators.
- **Ongoing:** two designated "Angular standards" reviewers on every PR for the first two months; weekly 30-minute pattern review where the team reads one merged PR together. Bad patterns established in month one are the ones you live with for years.

Realistic expectation: a strong React developer is productive in Angular in **2–3 weeks** and fluent in **2–3 months**. The slow parts are RxJS intuition and knowing which of Angular's several API generations to use — the second of which your written standard solves outright.

---

## 12. Honest trade-offs

**What you gain**
- One coordinated, versioned stack — routing, HTTP, forms, testing, SSR, i18n, a11y all first-party, upgraded together with automated migrations.
- Type-checked templates catch a class of bug React+JS ships to production.
- DI makes testing and swapping implementations genuinely easy at scale.
- Strong opinions reduce bikeshedding, which compounds as the team grows.
- Predictable 6-month cadence and 18-month support windows — an asset for enterprise/compliance contexts.
- With signals + zoneless + `@defer`, performance is now competitive rather than a compromise.

**What it costs**
- Steeper initial learning curve; more concepts before "hello world" is production-shaped.
- More ceremony for small things. A 20-line React component is often a 35-line Angular one.
- Smaller ecosystem than React; some niches (animation, charting, headless UI) have fewer or less-polished options.
- **API-generation sprawl** is the real tax — three forms APIs, two reactivity systems, two change detection models. Manageable only with an enforced internal standard (§8).
- Hiring pool skews smaller in some markets, though Angular experience tends to be more senior on average.

**When to reconsider the migration:** if the app is small and shipping fine, if the team is <4 people, or if the primary complaint is "our React code is messy" — because Angular will not fix architectural discipline you don't have. Angular pays off on **large, long-lived, multi-team applications** where consistency and coordinated upgrades matter more than raw flexibility. If that's your situation, this is a sound move.

---

## 13. Canonical references

- `angular.dev` — the current docs. **Ignore `angular.io`; it's the old, pre-v17 site** and is the main source of outdated patterns.
- `angular.dev/style-guide` — official style guide (modernized in v20).
- `angular.dev/update-guide` — interactive version-to-version upgrade instructions.
- `blog.angular.dev` — release announcements and roadmap.
- `angulararchitects.io` and `angular.love` — reliable deep dives on signals, Signal Forms, and federation.

**Verification habit:** anything you read that shows `NgModule`, `*ngIf`, `@Input()`, or `constructor(private x: X)` is written against an older Angular. That doesn't mean it's wrong — it means it isn't your standard.

---

## 14. The working reference implementation

*Added August 2026. §11 of this guide prescribes a Phase 0 vertical slice —
"a routed page that fetches, renders, and submits a form… your reference
implementation and your training material". This section describes it.*

### 14.1 What it is

`apps/web` and `apps/api` in this repository: **Bean & Brew**, a six-route
coffee shop running on Angular 22.1.x — zoneless, standalone, strict, OnPush —
against a small Express API. It runs entirely locally:

```bash
npm install && npm run dev     # web :4200, api :4000
```

| Route | Demonstrates |
|---|---|
| `/` | `httpResource`, `@for`/`track`, `@defer (on viewport)`, `linkedSignal`, pure pipes, `NgOptimizedImage` |
| `/p/:id` | route params → signal inputs, `linkedSignal` reset-on-change, directives, `<ng-content>` |
| `/cart` | the signal-store pattern, `computed`, `asReadonly`, DI without providers |
| `/checkout` | Signal Forms, `FormValueControl`, cross-field validation, 422 → field errors |
| `/orders` | RxJS typeahead, `switchMap` cancellation, interceptors, functional guards |
| `/learn` | eight bugs that are wrong on purpose, each with a Break/Fix toggle |

**The API misbehaves deliberately.** One endpoint is slow (~1200 ms), one fails
~40% of the time, one has random 150–900 ms latency so responses genuinely
arrive out of order, and `POST /api/orders` returns 422 with per-field errors.
On a well-behaved localhost API, every loading state, error path and race
condition is invisible — which is how the first code that "worked on my
machine" reaches production.

### 14.2 How to use it

Read `README.md` for the ordered reading list, and `docs/learning-path.md` for
the three-week ramp from §11 mapped to specific files and exercises.

Three things worth knowing before you open it:

- **The Explain panel** (top-right "Explain" button) shows, per screen: the
  concepts it demonstrates, the React code you would have written, the gotchas,
  and a Q&A. Its **Live signals** tab shows real values and `computed`
  re-evaluation counts — Angular's reactivity is invisible by design, and this
  makes it watchable.
- **`*.react-reference.tsx` files** sit beside the significant Angular files and
  contain the React you would have written instead. They are excluded from the
  build. Open the two side by side; for a React-fluent reader the diff *is* the
  lesson.
- **`/learn`** is eight silent bugs. Every one compiles, passes lint, and would
  pass a typical test suite. Reading about them does not build instinct;
  watching an input lose its text because of `track $index` does.

### 14.3 Corrections to this guide, found by building it

Writing working code against the standard surfaced three things worth fixing.

**(a) §9 item 7 was inaccurate** — corrected in place above. Inline object
*literals* in bindings are not the problem; Angular hoists static literals to
constants and memoises dynamic ones with `pureFunction1..N`. The real hazard is
a **method call** returning a fresh object. Verified with render counters on
`/learn` demo 5.

**(b) A lint rule in §8 cannot be adopted as written.**
`@angular-eslint/template/no-call-expression` targets the "no method calls in
templates" rule — but reading a signal *is* a call expression, so it fired 241
times on correct, idiomatic v22 code. A rule that fires constantly on correct
code teaches the team to ignore lint output. We turned it **off** and moved that
check to human review. See ADR-0002.

**(c) §10 "no manual subscribe" needs one carve-out.** Required signal inputs
are **not readable in the constructor** (`NG8118`) — they are set immediately
after construction. Imperative setup that must read a required input still
needs `ngOnInit`. What stays banned is an *empty* or trivial lifecycle hook.
Worked example: `features/learn/broken/leaky-subscription-demo.ts`.

---

## 15. Working with AI agents

*Added August 2026. Most of our Angular will be model-written, and that changes
what a written standard is for.*

### 15.1 Why agents produce the wrong dialect

Angular's public corpus is dominated by versions 8–14. `NgModule`, `*ngIf`,
`@Input()`, `constructor(private http: HttpClient)` and `FormGroup` are the
statistical centre of "Angular code", so a model reproduces them confidently and
fluently.

This is not the model malfunctioning. It is the model reproducing its training
distribution — and it means **§8 of this guide is now primarily a prompt, not a
style guide.** Its job is to narrow the output space before generation, not to
settle arguments after.

### 15.2 The three levers, in order of power

1. **Constrain the output space.** Name the version *and the forbidden
   alternative*: "Angular 22, standalone, zoneless, signals, no NgModule, no
   `*ngIf`". A `DO NOT USE` block moves more probability mass than any amount
   of instruction — and it is the block React developers omit, because React
   rarely had a wrong-generation API to exclude.
2. **Give it a checkable target.** `npm run lint && npm run typecheck` turns a
   vague quality bar into a loop the agent closes without you.
3. **Point at an existing file.** "Follow the pattern in `cart-store.ts`" beats
   any prose description of that pattern. This is the strongest practical
   argument for maintaining a reference implementation: it is worth more to
   your agents than to you.

### 15.3 Automate two-thirds; review the rest by eye

Enforced automatically: standalone (compiler), control flow, `inject()`, signal
inputs/outputs, empty lifecycle hooks, selector conventions, `any`, `!`, unused
template imports, bundle budgets.

**Not enforceable — these pass every gate and need a human:**

- an array or object mutated in place
- an `effect()` that derives state or fetches data
- a value stored that could have been derived
- `mergeMap` where `switchMap` belongs; `switchMap` on a non-idempotent write
- `catchError` outside a `switchMap`
- a method call in a template
- a missing DTO→domain mapper

That is a seven-item PR checklist, and being honest about the split is what
keeps it short enough to use. All seven are demonstrated on `/learn`.

### 15.4 The artifacts

| File | Purpose |
|---|---|
| `docs/agent-rules/CLAUDE.md` | The §8 dialect as machine-followable constraints. Copy into any repo as `CLAUDE.md` / `AGENTS.md`. |
| `docs/prompting-playbook.md` | Before→after prompt pairs, and the vocabulary shift table. |
| `docs/diagnosis-runbook.md` | Symptom → cause → what to tell the agent. Covers NG0100, NG0200, NG0600, NG8118, blank screens, silent non-updates, leaks. |
| `docs/adr/` | Every decision in this guide, recorded with its consequences. |

### 15.5 The habit that compounds

**When review catches the same thing twice, add it to the rules file.**

A rule caught by review twice is a rule the agent will break a third time. Over
a quarter, that file becomes specific to your codebase and your tooling in a way
no generic standard can be — and it is the highest-leverage document the team
owns, because it is enforced before the code exists rather than after.
