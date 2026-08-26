# Bean & Brew — a React → Angular 22 workshop

A small, runnable coffee shop built to teach **Angular 22** to developers who
think in **React**, and to teach the team how to get good Angular out of an
**AI agent**.

Everything runs locally. One `npm install`, one `npm run dev`, no accounts, no
database, no cloud.

```bash
npm install
npm run dev
# web  → http://localhost:4200
# api  → http://localhost:4000   ← keep this terminal visible, it is part of the lesson
```

---

## Why this exists

Your team already has two documents:

- `react-to-angular-migration-guide.md` — the written standard
- `react-to-angular-migration-deck.pptx` — the companion deck

Both are accurate and both are *descriptive*. Section 11 of the guide
prescribes a "Phase 0 vertical slice… a routed page that fetches, renders, and
submits a form. **This slice is your reference implementation and your training
material.**"

This repo is that slice. It closes two gaps:

1. **Nothing was executable.** You can read that `effect()` is not `useEffect`.
   You cannot *feel* it until you watch a total balloon to 1600 because an
   effect wrote what it read.
2. **Nothing addressed AI agents.** Most of your code will be model-written,
   and Angular's public corpus is dominated by versions 8–14. An unguided agent
   reliably produces the exact four-dialect codebase §8 of the guide exists to
   prevent.

---

## What is in here

```
angular_demo/
├── apps/
│   ├── api/          Express + TypeScript. Deliberately imperfect (see below).
│   └── web/          Angular 22 — zoneless, standalone, strict, OnPush.
├── docs/
│   ├── presenter-guide.md    ← if you have to PRESENT this, start here
│   ├── agent-rules/  CLAUDE.md + AGENTS.md — drop into any repo
│   ├── prompting-playbook.md
│   ├── diagnosis-runbook.md
│   ├── learning-path.md
│   ├── deck-addendum.md
│   └── adr/          the decisions, written down
└── react-to-angular-migration-guide.md   ← your existing guide, appended to
```

### Six routes, each teaching something specific

| Route | Teaches | Breaks the React habit of |
|---|---|---|
| `/` catalog | `httpResource`, `@for`/`track`, `@defer`, `linkedSignal`, pipes | `useEffect` + `fetch`; `.map()` in markup |
| `/p/:id` product | route params → signal inputs, `linkedSignal`, directives, `<ng-content>` | `useParams`; state that must reset on prop change |
| `/cart` | signal store service, `computed`, `asReadonly`, DI scoping | the Redux reflex; prop drilling |
| `/checkout` | **Signal Forms**, `FormValueControl`, cross-field rules, 422→field errors | `react-hook-form`; `ControlValueAccessor` |
| `/orders` | RxJS typeahead, `switchMap`, interceptors, functional guards | nested `subscribe`; hand-rolled loading flags |
| `/learn` | **eight bugs that are wrong on purpose** | — |

### The teaching lives in four places

| Where | What it answers |
|---|---|
| **Inline comments** | why *this line* is like that |
| **The Explain panel** (the "Explain" button, top right) | what *this screen* demonstrates, the React equivalent, the gotchas, and a Q&A |
| **`*.react-reference.tsx` files** | the React code you would have written — open it beside the Angular file |
| **`docs/*.md`** | the curriculum, the agent rules, the runbook |

The Explain panel also has a **Live signals** tab showing real values and
`computed` re-evaluation counts. Angular's reactivity is invisible by design;
this makes it watchable.

---

## The backend misbehaves on purpose

A localhost API that always responds in 2ms and never fails is the worst
possible environment for learning frontend data handling — every loading state,
error path and race condition is invisible, so the first code that "worked on
my machine" ships.

| Endpoint | Deliberate flaw | What it forces you to learn |
|---|---|---|
| `GET /api/products` | `snake_case`, `price_cents`, cursor pagination | DTO ≠ domain model; write the mapper |
| `GET /api/products/:id/reviews` | ~1200 ms slow | `@defer (on viewport)`, real loading states |
| `GET /api/products/recommendations` | fails ~40% of the time | retry interceptor, error UI, `reload()` |
| `GET /api/orders?q=` | **random 150–900 ms latency** | `switchMap` — responses genuinely arrive out of order |
| `POST /api/orders` | 422 with per-field errors | routing server errors back to form fields |
| `GET /api/me` | 401 without a header | auth interceptor, functional guard |
| `GET /config.json` | served outside `/api` | runtime config over `environment.ts` |

**Keep the API terminal visible while you use the app.** It prints the
`X-Correlation-Id` your interceptor attaches to every request — which is how an
interceptor stops being theoretical.

---

## If you are presenting this

Read **[docs/presenter-guide.md](./docs/presenter-guide.md)** instead of this
section. It has a pre-flight checklist, a slide-by-slide run of show mapped to
the deck, exact click paths for seven demos (with what will happen and what can
go wrong), recovery lines for when something breaks live, and prepared answers
to the questions a React team will ask.

It is written for someone who is **learning Angular at the same time as
presenting it** — which is a defensible position, and the guide says how to hold
it.

---

## Reading order

Do not browse randomly. This order builds concepts on each other.

**1. The mental model** — 20 minutes
1. `apps/api/src/types.ts` — why the wire format is deliberately awkward
2. `apps/web/src/app/features/catalog/model/product.ts` — the domain model
3. `apps/web/src/app/features/catalog/model/product-mapper.ts` — the boundary

**2. Reactivity** — 40 minutes
4. `features/cart/data-access/cart-store.ts` — **the most important file here**
5. `features/cart/data-access/cart-store.react-reference.tsx` — the same thing
   in Zustand, Context, and lifted state
6. `features/catalog/feature/catalog-page.ts` — `httpResource`, `linkedSignal`
7. `features/catalog/feature/catalog-page.react-reference.tsx` — side by side

**3. Dependency injection** — 30 minutes
8. `core/config/app-config.ts` — `InjectionToken`, and why it beats Context
9. `core/http/auth-interceptor.ts` — `inject()` in a plain function
10. `core/auth/auth-guard.ts` — a functional guard
11. `app.config.ts` — the whole application, wired in one flat array

**4. Templates and forms** — 40 minutes
12. `shared/ui/empty-state.ts` — `<ng-content>` vs `children`
13. `shared/util/money-pipe.ts` — why pipes exist at all
14. `features/checkout/feature/checkout-page.ts` — Signal Forms
15. `shared/ui/quantity-stepper.ts` — a custom control, without the boilerplate

**5. RxJS, where it still matters** — 30 minutes
16. `features/orders/feature/orders-page.ts` — debounce, `switchMap`, cancellation
17. `features/orders/feature/orders-page.react-reference.tsx` — the hand-rolled version

**6. The lab** — 30 minutes, and the part that sticks
18. Open **`/learn`** in the browser and toggle every demo.
19. Then read `features/learn/broken/*.ts` for the mechanism behind each one.

**7. The agent layer** — 30 minutes
20. `docs/agent-rules/CLAUDE.md`
21. `docs/prompting-playbook.md`
22. `docs/diagnosis-runbook.md`

---

## Frequently asked, by React developers

**Where did `useState` go?**
`signal()`. Read it by calling it: `count()`. Write with `.set()` / `.update()`.
The difference that matters: your component class runs **once**, so there are no
stale closures and no dependency arrays.

**Where did `useEffect` go?**
Mostly nowhere, because most `useEffect` calls were doing one of three things
Angular has better answers for: deriving (`computed`), fetching
(`httpResource`), or resetting state on a prop change (`linkedSignal`).
`effect()` is only for syncing to something *outside* Angular. Getting this
wrong is the #1 mistake — see `/learn` demo 3.

**Where did `useMemo` / `useCallback` go?**
They have no purpose here. There is no render pass over your code, so nothing
is re-created and nothing needs memoising. `computed()` is already lazy and
cached.

**Why is my component class not re-running?**
Because it never does. Angular constructs it once and updates only the specific
template bindings whose signals changed. There is no virtual DOM and no
reconciliation of your output.

**How do I share state between two components?**
Inject the same service. No provider component, no Context, no store library.
See `cart-store.ts` and its React reference.

**Do I have to learn RxJS?**
About ten operators, and less than Angular teams needed three years ago:
`map`, `filter`, `switchMap`, `mergeMap`, `catchError`, `debounceTime`,
`distinctUntilChanged`, `combineLatest`, `startWith`, `takeUntilDestroyed`.
`/orders` shows where they genuinely earn their place.

**Why are templates so restrictive?**
Because they are compiled and type-checked, not JavaScript. You trade
`.map()` and ternary chains for a build error when you misspell a property in
markup — a class of bug React + JS ships to production. Treat the constraint as
a forcing function.

**What replaced my error boundary?**
A global `ErrorHandler` (`core/error/app-error-handler.ts`). Note the
difference: it is global rather than positional, but unlike a React error
boundary it *does* catch errors in event handlers and async code.

**Is `ng generate` worth using?**
Yes. It is the cheapest consistency you will ever get, and — importantly for
you — your agents will follow whatever the CLI produces. Fighting the generator
means correcting every generation forever.

---

## Exercises

Ordered by difficulty. Each is doable in 20–60 minutes and each fails in an
instructive way if you take the React-shaped route.

1. **Add a "sort by price" control to the catalog.**
   The trap: sorting `products.value().items` in place. Signals compare by
   reference. Derive a sorted list with `computed()` instead.

2. **Show a "recently viewed" strip on the product page.**
   Persist the last five product ids. The trap: reaching for `effect()` to
   *derive* the list. Only the localStorage write is an effect.

3. **Add a coupon code field to checkout.**
   Validate it server-side (the API rejects anything not starting with `BREW`)
   and route the 422 back to the field. Follow the `email` case.

4. **Make the orders search filter by status too.**
   The trap: a second stream. Both inputs should feed one pipeline —
   `combineLatest`, or one `computed` query object feeding one `switchMap`.

5. **Add a ninth broken demo to `/learn`.**
   Suggestion: `mergeMap` where `switchMap` belongs, against the jittery
   `/api/orders` endpoint. You will need the API's latency to make it visible.

6. **Delete the mapper and see what breaks.**
   Point a component at `ProductDto` directly. Count how many files you have to
   touch, then restore it. This is the exercise that makes §4.2 of the guide
   land.

7. **Prompt an agent to build a "wishlist" feature** using only
   `docs/agent-rules/CLAUDE.md` as context. Review its output against the
   checklist in the prompting playbook. Note which rules it broke — that tells
   you what to add to your own rules file.

---

## Commands

```bash
npm run dev         # both servers, side by side
npm run dev:api     # API only, port 4000
npm run dev:web     # Angular only, port 4200 (proxies /api to 4000)

npm run typecheck   # tsc --noEmit, both workspaces
npm run lint        # the team dialect, enforced
npm run test        # Vitest + Testing Library
npm run build       # production build, bundle budgets enforced
```

### Verified state of this repo

Last full run, on Node 24 / npm 11:

```
typecheck   clean (api + web)
lint        All files pass linting
test        4 files, 30 tests, all passing
build       initial 388.00 kB raw / 110.17 kB transfer
            (budget: warn 500 kB, error 800 kB)
            every feature route in its own lazy chunk
```

---

## Conventions, and where they are written down

Every framework-level decision is an ADR in [`docs/adr/`](./docs/adr/) — which
is itself following the guide's §10 advice. The short version:

- **Naming:** `product-card.ts`, not `product-card.component.ts` (the v22 CLI
  default — your agents will follow the generator)
- **State:** `private _x = signal()` + `readonly x = this._x.asReadonly()`
- **Control flow:** `@if` / `@for` / `@switch` only
- **Injection:** `inject()` only
- **No barrel files** inside `src/app`
- **`any` and `!` are lint errors**

---

## A note on what this repo is not

It is not production code. There is no real authentication, no database, no
deployment, and orders live in a Node process's memory until you restart it.
Those shortcuts are labelled where they occur, because unlabelled shortcuts
become patterns.

What it *is*: a correct, current, verified reference for how Angular 22 is
written in 2026 — and a place to make the mistakes cheaply.
