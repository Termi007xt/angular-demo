# The prompting playbook: asking an agent for Angular when you think in React

**Audience:** developers fluent in React who will write most of their Angular
through an AI agent.
**Premise:** your prompts are already good. They are good *at React*. The
vocabulary you use encodes React's model, and an agent will happily satisfy the
literal request while producing Angular that fights the framework.

---

## 1. The one thing to understand first

An agent's Angular output is drawn from a corpus dominated by **Angular 8–14**.
NgModules, `*ngIf`, `@Input()`, constructor injection and `FormGroup` are not
the model malfunctioning — they are the statistical centre of "Angular code".

Everything in this document is a technique for **moving the model off that
centre**. There are exactly three levers, in order of power:

1. **Constrain the output space.** Name the version and the forbidden
   alternatives. "Angular 22, standalone, zoneless, signals, no NgModule" moves
   more probability mass than any amount of polite instruction.
2. **Give it a checkable target.** `npm run lint && npm run typecheck` turns
   vague quality into a loop the agent can close on its own.
3. **Point at an existing file.** "Follow the pattern in
   `features/cart/data-access/cart-store.ts`" beats any description of that
   pattern.

Lever 3 is why this repo exists. A reference implementation is worth more to
your agent than to you.

---

## 2. The vocabulary shift

This table is the fastest thing in this document to internalise. The left
column is not wrong English — it is a request that will produce React-shaped
Angular.

| You would say (React) | Say instead (Angular) | Why the wording matters |
|---|---|---|
| "add state for X" | "add a signal for X — to which store, exposed how?" | Forces the escalation-ladder decision instead of defaulting to a component field |
| "add a useEffect that fetches" | "add an `httpResource` whose request reads these signals" | Blocks the single most common bad translation |
| "memoize this" | "make it a `computed()`" | There is no render to memoise against; the word imports a false model |
| "pass a callback prop" | "emit an `output()`" — or, past one level, "both talk to the injected store" | Stops callback threading before it starts |
| "wrap it in a provider" | "provide it on the route" / "`providedIn: 'root'`" | Providers are not components here |
| "make a custom hook for X" | "make an injectable service for X" | The single highest-value substitution in this table |
| "add a loading spinner state" | "render `resource.isLoading()`" | Prevents a hand-rolled boolean that can contradict the data |
| "re-render when Y changes" | "read the signal Y in that binding" | "Re-render" has no referent in Angular; using it invites `detectChanges()` |
| "add a key to the list" | "add `track item.id` to the `@for`" | `key` maps to a mandatory construct with harsher consequences |
| "lazy load this" | "wrap it in `@defer (on viewport)`" | Otherwise you get `React.lazy`-shaped hand-rolled dynamic imports |
| "add form validation" | "add rules to the `form()` schema from `@angular/forms/signals`" | Without the import path, you get Reactive Forms |
| "clean up the subscription" | "use `toSignal()` / `takeUntilDestroyed()`" | "Clean up" suggests writing an `ngOnDestroy` |
| "this component re-renders too much" | "which signal is changing, and which binding reads it?" | Reframes to Angular's actual unit of work |

### The single worst word: "effect"

If you say "add an effect that…", you will get an `effect()`. In React that was
correct; in Angular it is correct roughly one time in ten. Say what you want
instead:

- deriving a value → **"a computed"**
- fetching → **"a resource"**
- state that resets when something upstream changes → **"a linkedSignal"**
- syncing to localStorage / a canvas / an SDK → **"an effect"** ✅

---

## 3. Before → after: real prompt pairs

Each pair is a request you would plausibly make, the Angular you would actually
get, and the rewrite that fixes it.

---

### Pair 1 — fetching a list

**❌ What you would naturally write**

> Add a products page that fetches from `/api/products` and shows a loading
> spinner and an error message.

**What you get:** `ngOnInit` + `subscribe`, three separate fields for
`products` / `loading` / `error`, no cancellation, and — in a zoneless app —
possibly a screen that never updates because the results were assigned to a
plain field.

**✅ The rewrite**

> Add a products page component.
>
> - Fetch with `httpResource` from `@angular/common/http`; the request function
>   must read the `search` and `category` signals so it refetches when they
>   change.
> - Use the resource's `isLoading()`, `error()` and `value()` in the template —
>   do not create separate state for them.
> - Map the response DTO to our domain type in the resource's `parse` option,
>   using the existing mapper in `features/catalog/model/product-mapper.ts`.
> - Template: `@if` / `@else if` / `@else` for the three states, `@for` with
>   `track product.id`, and `@empty` for the empty case.
> - No `ngOnInit`, no `subscribe`, no separate loading boolean.

Note the shape: **name the API, name the forbidden alternatives, point at an
existing file.** All three levers in one prompt.

---

### Pair 2 — shared state

**❌**

> Create a cart store so the header and the cart page can both read the items.

**What you get:** a plausible chance of NgRx (three files of boilerplate for a
shopping cart), or a `BehaviorSubject`-based service, which is the 2019 dialect.

**✅**

> Create a `CartStore` as an `@Injectable({ providedIn: 'root' })` service using
> signals. Follow the exact pattern in
> `features/cart/data-access/cart-store.ts`:
>
> - `private readonly _items = signal<readonly CartItem[]>([])`
> - `readonly items = this._items.asReadonly()`
> - `count`, `subtotal`, `isEmpty` as `computed()` — do not store them
> - all writes via `.update()` returning a NEW array — never mutate
>
> Do not use NgRx, BehaviorSubject, or any state library.

---

### Pair 3 — a form

**❌**

> Add a checkout form with validation for name, email and address.

**What you get:** `FormBuilder`, `FormGroup`, `Validators.required` — the
Reactive Forms API. It works, it is fully supported, and it is not your
standard, so now you have two forms dialects.

**✅**

> Add a checkout form using **Signal Forms**.
>
> - Import `form`, `required`, `email`, `minLength`, `validate`, `disabled` and
>   `submit` from **`@angular/forms/signals`** (not `@angular/forms`).
> - The model is a `signal<CheckoutModel>`; `form()` wraps it.
> - Show errors only when `field().touched()` is true.
> - Handle the server's 422 by returning field-bound errors from the `submit`
>   action, following `features/checkout/feature/checkout-page.ts`.
> - Do not use FormBuilder, FormGroup, FormControl, or ngModel.

**The import path is the whole ballgame here.** Say it explicitly, every time.

---

### Pair 4 — a search box

**❌**

> Add a debounced search that calls the API as the user types.

**What you get:** `setTimeout` inside a `subscribe`, or `mergeMap`, or a
manual sequence-number guard. All of these "work" until the network is slow.

**✅**

> Add a debounced typeahead:
> `toObservable(query)` → `debounceTime(300)` → `distinctUntilChanged()` →
> `switchMap(q => api.search(q))` → `toSignal(...)`.
>
> - `switchMap` specifically, so superseded requests are cancelled — not
>   `mergeMap`.
> - Put `catchError` **inside** the `switchMap`, so one failed request does not
>   terminate the outer stream.
> - No manual `.subscribe()` and no `ngOnDestroy`.
>
> See `features/orders/feature/orders-page.ts`.

---

### Pair 5 — fixing a bug

**❌**

> The cart badge doesn't update when I add an item. Fix it.

**What you get:** a decent chance of `ChangeDetectorRef.detectChanges()` or
`ApplicationRef.tick()` — which makes the symptom disappear and leaves the
actual bug in place, now permanently hidden.

**✅**

> The cart badge doesn't update when I add an item.
>
> This app is **zoneless**, so the UI only updates when a signal is written.
> First check whether `add()` is mutating the items array in place instead of
> replacing it — `push`/`splice` leaves the reference unchanged, so the signal
> does not notify.
>
> Do not call `detectChanges()` or `tick()`. If the fix seems to need them,
> that means state is being held outside a signal — tell me where, and we will
> fix that instead.

**The explicit ban is the important half.** Without it, `detectChanges()` is a
locally-plausible fix that an agent has seen thousands of times.

---

### Pair 6 — a reusable input component

**❌**

> Make a quantity stepper component I can use in forms.

**What you get:** `ControlValueAccessor`, `NG_VALUE_ACCESSOR`, `forwardRef` —
about thirty lines of ceremony that Signal Forms deleted.

**✅**

> Make a quantity stepper component that implements `FormValueControl<number>`
> from `@angular/forms/signals`.
>
> The entire contract is a `model.required<number>()` named `value`. It must
> work both standalone with `[(value)]` and inside a form with `[formField]`.
>
> Do not implement `ControlValueAccessor` or register `NG_VALUE_ACCESSOR`.
> See `shared/ui/quantity-stepper.ts`.

---

## 4. The prompt skeleton that works

For any non-trivial Angular task, this structure consistently outperforms prose:

```
TASK
  <what to build, in one or two sentences>

USE
  <the specific v22 APIs, by name>

DO NOT USE
  <the legacy alternative the model will otherwise reach for>

FOLLOW
  <path to an existing file with the pattern>

VERIFY
  Run: npm run lint && npm run typecheck && npm run test
  Fix everything they report, then show me the output.
```

The **DO NOT USE** block does the heavy lifting, and it is the block React
developers leave out — because in React there was rarely a wrong-generation API
to exclude.

---

## 5. Working with the agent over a longer task

**Ask for the types first.** "Define the domain types and the DTO mapper for X,
and stop there." Review those, then ask for components. The types are the
design conversation, they are cheap to review, and every downstream file
inherits them. This is a bigger win in Angular than in React because
`strictTemplates` propagates type quality into markup.

**Make it show you the output.** "Run `npm run lint` and paste the output"
converts a vague quality bar into a loop the agent closes itself. An agent that
cannot run commands should be asked to state which rules its code might violate.

**Ask for the reasoning on one specific decision, not all of them.** "Why a
service rather than a component signal here?" is a useful question. "Explain
your approach" produces a summary you cannot check.

**When it produces old-dialect code, say the generation, not just the fix.**
"That's the pre-v15 API — use functional guards" teaches the constraint for the
rest of the session. "Change this to a functional guard" fixes one file.

**Re-state constraints after a long tool-use stretch.** Model attention to your
system prompt degrades over a long session. Re-pasting the four or five rules
that matter for the current file costs you nothing.

---

## 6. Reviewing what comes back

Read in this order — highest signal first:

1. **The imports.** `NgModule`, `CommonModule`, `@Input`, `FormBuilder`,
   `EventEmitter`, `BehaviorSubject`, `.toPromise` → wrong generation, reject
   the whole file rather than patching it.
2. **The constructor.** Parameters instead of `inject()` → wrong generation.
3. **Every `effect()`.** Does it sync to something outside Angular? If not, it
   should be a `computed`, a resource, or a `linkedSignal`.
4. **Every `.update()` / assignment on a signal.** Does it produce a NEW value?
5. **Every `@for`.** Is `track` a stable id?
6. **The template.** Any `{{ method() }}` that is not a signal read?
7. **The boundary.** Is there a DTO type and a mapper, or is the API shape
   leaking into components?

Items 1–2 are mechanical and lint catches most of them. **Items 3–7 are
semantic and no tool will catch them.** That is where your review time should
go, and it is why the `/learn` route of this repo exists — those seven checks
are exactly its eight demos.

---

## 7. What does NOT change from React

Worth saying, so the list above does not read as "everything is different":

- Decomposition, naming and single-responsibility instincts transfer entirely.
- "Show me a plan before you write code" is as valuable as it ever was.
- Small diffs, reviewed often, still beat one large generated change.
- Asking for tests alongside the code still works, and works better here —
  store services are pure and genuinely easy to test.
- Your judgement about *what to build* is unaffected. Only the vocabulary for
  *how to build it* has moved.
