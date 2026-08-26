# React → Angular Workshop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. (Subagent-driven execution is disabled for this project by user instruction.)

**Goal:** Build a runnable, local-only Angular 22 shopping app plus an agent-facing documentation pack that teaches a React team to write, prompt for, and debug modern Angular.

**Architecture:** npm-workspaces monorepo. `apps/api` is an Express + TypeScript server that is deliberately imperfect (snake_case DTOs, one slow endpoint, one flaky endpoint, 422 field errors) so the frontend must solve real problems. `apps/web` is Angular 22 — zoneless, standalone, strict, OnPush — laid out in the exact folder structure prescribed by the team's existing migration guide. Teaching content is split by scope with one source each: inline comments for line-level *why*, `*.lesson.ts` files for screen-level narrative rendered by an in-app explain panel, `*.react-reference.tsx` siblings for side-by-side comparison, and `docs/` for curriculum.

**Tech Stack:** Angular 22.1.x · TypeScript 5.9 strict · Express 5 · Vitest + Testing Library Angular · ESLint + angular-eslint · Playwright (verification only) · Node 24

**Spec:** `docs/superpowers/specs/2026-08-25-angular-workshop-design.md`

## Global Constraints

- Angular **22.1.x**; CLI and framework majors must match. `@angular/build` (esbuild) only — never `@angular-devkit/build-angular`.
- **Zoneless.** No `zone.js` in the bundle. All rendered state lives in signals, the `async` pipe, or `toSignal()`.
- **Standalone only.** Never write an `NgModule`.
- Control flow is `@if` / `@for` / `@switch`. Never `*ngIf` / `*ngFor` / `*ngSwitch`.
- Injection is `inject()`. Never constructor-parameter injection.
- Inputs/outputs are `input()` / `input.required()` / `output()` / `model()`. Never `@Input()` / `@Output()`.
- State pattern is `private readonly _x = signal(...)` + `readonly x = this._x.asReadonly()`.
- `@for` must `track` a stable id. Never `track $index` outside the deliberate-mistakes lab.
- Naming: Angular v22 CLI default — `product-card.ts`, **not** `product-card.component.ts`. Files kebab-case, classes PascalCase with no `Ng` prefix, selectors `app-` prefixed.
- No barrel (`index.ts`) files inside `src/app`.
- `any` and `!` (non-null assertion) are ESLint **errors**.
- tsconfig strict flags, verbatim: `strict`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noPropertyAccessFromIndexSignature`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `isolatedModules`.
- angularCompilerOptions, verbatim: `strictTemplates`, `strictInjectionParameters`, `strictStandalone`, `typeCheckHostBindings`, `extendedDiagnostics.defaultCategory: "error"`.
- Everything runs offline after one `npm install`. No cloud services, no database, no accounts.
- The `.pptx` is **never** modified. The existing `.md` guide is **append-only**.
- Every non-obvious construct carries a comment answering *why*, and where a React developer's instinct differs, *what React would have looked like*.

---

## File Structure

### `apps/api` — Express + TypeScript

| File | Responsibility |
|---|---|
| `src/index.ts` | Server bootstrap, port 4000, mounts routers |
| `src/middleware/correlation-id.ts` | Reads `X-Correlation-Id`, logs it — makes the Angular interceptor observable |
| `src/middleware/latency.ts` | `slow()` and `flaky()` helpers used by specific routes |
| `src/data/products.ts` | Seed catalog, snake_case DTO shape, `price_cents` |
| `src/data/orders.ts` | Seed orders + in-memory order creation |
| `src/routes/config.ts` | `GET /config.json` — runtime config |
| `src/routes/products.ts` | list (cursor paginated, `q`), detail, reviews (slow), recommendations (flaky) |
| `src/routes/orders.ts` | search (`q`), create (422 field errors) |
| `src/routes/me.ts` | 401 without `Authorization` |
| `src/types.ts` | DTO interfaces — the contract the frontend must map away from |

### `apps/web/src/app` — Angular

| Path | Responsibility |
|---|---|
| `app.ts` / `app.html` / `app.css` | Shell: nav, cart badge, explain-panel host |
| `app.config.ts` | All providers — router, http, interceptors, ErrorHandler, runtime config |
| `app.routes.ts` | Top-level lazy routes |
| `core/config/app-config.ts` | `APP_CONFIG` InjectionToken + `AppConfig` type |
| `core/config/load-runtime-config.ts` | Bootstrap-time `/config.json` fetch |
| `core/http/correlation-id-interceptor.ts` | Attaches `X-Correlation-Id` |
| `core/http/auth-interceptor.ts` | Attaches bearer token from `AuthStore` |
| `core/http/retry-interceptor.ts` | Backoff retry on idempotent GETs |
| `core/http/error-interceptor.ts` | Maps HTTP errors → `AppError` domain type |
| `core/error/app-error-handler.ts` | Global `ErrorHandler` |
| `core/error/app-error.ts` | `AppError` discriminated union |
| `core/auth/auth-store.ts` | Fake sign-in, token signal |
| `core/auth/auth-guard.ts` | Functional `CanActivateFn` |
| `core/learning/lesson.ts` | `Lesson`, `Concept`, `Gotcha`, `QA`, `CodeSample` types |
| `core/learning/lesson-service.ts` | Current lesson via `router.events` → `toSignal` |
| `core/learning/signal-inspector.ts` | Recomputation counters + `interval` tick |
| `shared/ui/*` | `app-button`, `app-card`, `app-badge`, `app-spinner`, `app-empty-state`, `app-quantity-stepper` (FormValueControl), `app-explain-panel`, `app-code-compare` |
| `shared/util/money-pipe.ts` | `price_cents` → formatted currency (pure pipe) |
| `shared/util/relative-time-pipe.ts` | ISO date → "2 days ago" |
| `shared/util/assert-never.ts` | Exhaustiveness helper |
| `features/catalog/**` | `product-api.ts`, `product-dto.ts`, `product.ts`, `product-mapper.ts`, `catalog-page.ts`, `product-card.ts`, `catalog.lesson.ts` |
| `features/product/**` | `product-page.ts`, `review-list.ts`, `product.lesson.ts` |
| `features/cart/**` | `cart-store.ts`, `cart-page.ts`, `cart-row.ts`, `cart.lesson.ts` |
| `features/checkout/**` | `checkout-page.ts`, `checkout-model.ts`, `address-fields.ts`, `checkout.lesson.ts` |
| `features/orders/**` | `order-api.ts`, `orders-page.ts`, `order-row.ts`, `orders.lesson.ts` |
| `features/learn/**` | `learn-page.ts` + `broken/` (8 demos) + `learn.lesson.ts` |

---

## Task 1: Workspace root and Express API

**Files:**
- Create: `package.json`, `.gitignore`, `.editorconfig`
- Create: `apps/api/package.json`, `apps/api/tsconfig.json`, `apps/api/src/**` (all files in the API table above)

**Interfaces:**
- Produces: HTTP contract consumed by every later task. Exact DTO shapes:
  - `ProductDto { id: string; name: string; slug: string; description: string; price_cents: number; currency: string; image_url: string; category: string; rating_avg: number | null; rating_count: number; in_stock: boolean; related_product_ids: string[]; created_at: string }`
  - `ProductListDto { items: ProductDto[]; next_cursor: string | null; total_count: number }`
  - `ReviewDto { id: string; product_id: string; author_name: string; rating: number; body: string; created_at: string }`
  - `OrderDto { id: string; reference: string; status: 'pending' | 'paid' | 'shipped' | 'cancelled'; total_cents: number; currency: string; customer_name: string; item_count: number; placed_at: string }`
  - `CreateOrderErrorDto { message: string; field_errors: Record<string, string> }`
  - `RuntimeConfigDto { api_base_url: string; currency: string; feature_flags: Record<string, boolean> }`
- Root scripts produced: `dev`, `dev:api`, `dev:web`, `build`, `test`, `lint`, `typecheck`, `e2e:shots`

- [ ] **Step 1:** Write root `package.json` with `workspaces: ["apps/*"]` and orchestration scripts using `concurrently`.
- [ ] **Step 2:** Write `apps/api` package, tsconfig (strict), and all source files. Endpoints exactly as the spec's §4.2 table.
- [ ] **Step 3:** `npm install` at root. Expected: both workspaces link, no peer errors.
- [ ] **Step 4:** `npm run dev:api`, then curl each endpoint. Expected: products paginate, reviews take ~1200 ms, recommendations fail intermittently, `POST /api/orders` with a blank name returns 422 + `field_errors`, `/api/me` returns 401 without a header.
- [ ] **Step 5:** Record actual curl output; fix any endpoint that misbehaves before moving on.

---

## Task 2: Angular scaffold, strict config, app shell

**Files:**
- Modify: `apps/web/tsconfig.json` (all Global Constraints flags), `apps/web/angular.json` (budgets, schematic defaults), `apps/web/package.json`
- Create: `apps/web/proxy.conf.json` (`/api` and `/config.json` → `localhost:4000`)
- Rewrite: `apps/web/src/app/app.ts`, `app.html`, `app.css`, `app.config.ts`, `app.routes.ts`
- Create: `core/config/*`, `core/error/*`, `core/http/*`, `core/auth/*`

**Interfaces:**
- Consumes: Task 1's HTTP contract.
- Produces:
  - `APP_CONFIG: InjectionToken<AppConfig>`; `AppConfig { apiBaseUrl: string; currency: string; featureFlags: Readonly<Record<string, boolean>> }`
  - `AppError = { kind: 'network' } | { kind: 'http'; status: number; message: string } | { kind: 'validation'; fieldErrors: Readonly<Record<string, string>> } | { kind: 'unknown'; message: string }`
  - `AuthStore` with `readonly token: Signal<string | null>`, `readonly isSignedIn: Signal<boolean>`, `signIn(name: string): void`, `signOut(): void`
  - Interceptor fns: `correlationIdInterceptor`, `authInterceptor`, `retryInterceptor`, `errorInterceptor` — all `HttpInterceptorFn`
  - `authGuard: CanActivateFn`

- [ ] **Step 1:** Apply strict tsconfig + `angularCompilerOptions`. Add budgets to `angular.json`.
- [ ] **Step 2:** Write `app.config.ts` with `provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling(...), withViewTransitions())` and `provideHttpClient(withFetch(), withInterceptors([...]))`.
- [ ] **Step 3:** Implement runtime config loading via `provideAppInitializer` so `/config.json` is fetched before bootstrap completes.
- [ ] **Step 4:** Build the shell — nav with cart badge, router outlet, explain-panel slot.
- [ ] **Step 5:** `npm run typecheck` then `npm run build`. Expected: clean, within budgets. Record real output.

---

## Task 3: Catalog, product, and cart features

**Files:**
- Create: `features/catalog/**`, `features/product/**`, `features/cart/**`, `shared/ui/**`, `shared/util/**`

**Interfaces:**
- Consumes: `APP_CONFIG`, `AppError`, the DTOs from Task 1.
- Produces:
  - Domain type `Product { id: string; name: string; slug: string; description: string; price: Money; imageUrl: string; category: string; rating: { average: number; count: number } | null; inStock: boolean; relatedIds: readonly string[]; createdAt: Date }`
  - `Money { amountCents: number; currency: string }`
  - `toProduct(dto: ProductDto): Product` in `product-mapper.ts`
  - `ProductApi` with `list(params)`, `byId(id)`, `reviews(id)`, `recommendations()`
  - `CartStore` with `items`, `count`, `subtotal`, `isEmpty` (all signals/computed), `add(product, qty)`, `remove(id)`, `setQty(id, qty)`, `clear()`
  - `app-product-card` with `product = input.required<Product>()` and `added = output<Product>()`

- [ ] **Step 1:** Domain types + DTO mapper. Mapper handles `rating_avg: null` explicitly.
- [ ] **Step 2:** `shared/ui` presentational components — inject nothing, inputs/outputs only.
- [ ] **Step 3:** Catalog page using `httpResource`, `@for ... track product.id`, `@empty`, `@defer (on viewport)` for recommendations, `NgOptimizedImage` with `priority` on the first row.
- [ ] **Step 4:** Product page: route param bound via `withComponentInputBinding` to `id = input.required<string>()`; `@defer` around the slow reviews call; `linkedSignal` for the quantity selector that resets when the product changes.
- [ ] **Step 5:** `CartStore` with the private-write/public-read pattern; cart page; route-scoped provider demonstration.
- [ ] **Step 6:** `npm run typecheck && npm run build`, then run both servers and click through `/`, `/p/:id`, `/cart`. Record real output.

---

## Task 4: Checkout and orders features

**Files:**
- Create: `features/checkout/**`, `features/orders/**`

**Interfaces:**
- Consumes: `CartStore`, `AppError`, `AuthStore`, `authGuard`.
- Produces:
  - `CheckoutModel { customerName: string; email: string; address: { line1: string; city: string; postcode: string; country: string }; quantityPerItem: Record<string, number>; giftWrap: boolean }`
  - `OrderApi` with `search(q: string): Observable<Order[]>`, `create(model): Promise<Order>`
  - `app-quantity-stepper` implementing `FormValueControl<number>` via a single `value = model<number>()`

- [ ] **Step 1:** Signal Forms checkout — `form()` from `@angular/forms/signals`, `required`/`email`/`minLength`, one cross-field rule.
- [ ] **Step 2:** Custom control `app-quantity-stepper` as `FormValueControl` — no `ControlValueAccessor`.
- [ ] **Step 3:** Wire `POST /api/orders` 422 `field_errors` onto the corresponding form fields.
- [ ] **Step 4:** Orders page — RxJS typeahead (`toObservable` → `debounceTime(300)` → `distinctUntilChanged` → `switchMap`) → `toSignal`; guarded by `authGuard`.
- [ ] **Step 5:** Verify against the real API: a blank name produces a server-driven field error under the right input; typing fast in orders search cancels stale requests (check the API terminal log).

---

## Task 5: Teaching layer

**Files:**
- Create: `core/learning/**`, `shared/ui/explain-panel.ts`, `shared/ui/code-compare.ts`, `features/*/**.lesson.ts`, `features/learn/**`, `**/*.react-reference.tsx`
- Modify: `app.routes.ts` (attach `data.lesson` to each route), `tsconfig.json` (exclude `*.react-reference.tsx`)

**Interfaces:**
- Produces:
  - `Lesson { id: string; title: string; summary: string; concepts: readonly Concept[]; reactWouldBe: CodeSample; gotchas: readonly Gotcha[]; questions: readonly QA[] }`
  - `Concept { name: string; whatItIs: string; whyAngularDoesThis: string; reactEquivalent: string; file: string }`
  - `Gotcha { symptom: string; cause: string; fix: string }`
  - `QA { question: string; answer: string }`
  - `LessonService.current: Signal<Lesson | null>`
  - `SignalInspector.register(label, fn)`, `SignalInspector.entries: Signal<InspectorEntry[]>`

- [ ] **Step 1:** `Lesson` types + `LessonService` reading deepest route `data.lesson` via `NavigationEnd` → `toSignal`.
- [ ] **Step 2:** `SignalInspector` — plain-number recomputation counters (a signal write inside `computed` throws NG0600) surfaced on an `interval(500)` → `toSignal` tick. Comment the NG0600 constraint in place.
- [ ] **Step 3:** `app-explain-panel` — collapsible, off by default under 1024 px.
- [ ] **Step 4:** Author one `.lesson.ts` per feature.
- [ ] **Step 5:** Write `*.react-reference.tsx` siblings for catalog page, product page, cart store, checkout form, and orders typeahead.
- [ ] **Step 6:** Build the eight deliberate-mistake demos with Break/Fix toggles.
- [ ] **Step 7:** Manually confirm each broken demo actually misbehaves when toggled to Break — a demo that silently works is worse than no demo.

---

## Task 6: Tests, lint, docs, ADRs, guide append

**Files:**
- Create: `apps/web/vitest.config.ts`, `apps/web/eslint.config.js`, the five spec files, all of `docs/`
- Modify (append-only): `react-to-angular-migration-guide.md`

- [ ] **Step 1:** Vitest + Testing Library setup; five spec files per spec §6, each with a Jest+RTL comparison comment.
- [ ] **Step 2:** ESLint flat config enforcing every Global Constraint that is machine-checkable.
- [ ] **Step 3:** `npm run lint && npm run test`. Record real output; fix real violations rather than relaxing rules.
- [ ] **Step 4:** ADRs, agent rules, prompting playbook, diagnosis runbook, learning path, deck addendum.
- [ ] **Step 5:** README with reading order, concept map, FAQ, exercises.
- [ ] **Step 6:** Append cross-reference section to the existing guide. Do not touch the `.pptx`.
- [ ] **Step 7:** Full verification sequence (spec §9). Report actual output including failures.

---

## Self-Review

**Spec coverage:** §4.1 → Task 1. §4.2 → Task 1. §4.3 → Tasks 2–4. §4.4 → Task 5. §4.5 → Task 5 Step 6. §5 (all six routes) → Tasks 3–5. §6 → Task 6 Step 1. §7 → Task 6 Steps 4–6. §8 → Global Constraints + Task 6 Step 2. §9 → Task 6 Step 7. No gaps.

**Placeholder scan:** No TBDs. Every task names exact files and exact type signatures.

**Type consistency:** `Product`/`ProductDto` distinct and both defined; `Money` used by `Product.price` and `MoneyPipe`; `AppError` defined in Task 2 and consumed in Tasks 3–4; `CartStore` member names identical in Tasks 3 and 4; `Lesson` fields identical between Task 5 Step 1 and Step 4.

**Deliberate deviation:** Tasks are phase-sized rather than 2–5-minute TDD cycles, and full file contents are not inlined. Rationale: executed inline in the authoring session, and the deliverable is teaching material whose content *is* the product — reproducing it in the plan would double the work with no reviewer benefit. Test-first ordering is preserved where tests exist (Task 6 Step 1 precedes Step 3's gate); the app code itself is demonstrative, not behaviour-driven.
