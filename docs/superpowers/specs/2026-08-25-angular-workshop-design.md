# Design: React → Angular Workshop Monorepo

**Date:** 2026-08-25
**Status:** Approved (in-chat, 2026-08-25)
**Audience:** a frontend team fluent in React + JavaScript, with zero Angular experience, migrating to Angular 22 + TypeScript, writing most production code via AI agents.

---

## 1. Problem

Two learning artifacts already exist in this directory:

- `react-to-angular-migration-guide.md` — a 616-line written standard (verified accurate against Angular 22.1.x).
- `react-to-angular-migration-deck.pptx` — a 38-slide companion deck.

Both are *descriptive*. Section 11 of the guide prescribes a "Phase 0 vertical slice… a routed page that fetches, renders, and submits a form. This slice is your reference implementation and your training material" — and neither artifact ships it.

Two gaps follow:

1. **No executable reference.** The team can read that `effect()` is not `useEffect`, but cannot watch an effect loop infinitely, cannot watch `track $index` steal keyboard focus, and cannot open an Angular file next to the React file it replaces.
2. **No agent-era material.** The team's code will be predominantly AI-written. Angular's training-data distribution skews heavily toward Angular 8–14 (NgModules, `*ngIf`, constructor injection, `@Input()`), so an unguided agent reliably produces the exact four-dialect codebase the guide's §8 exists to prevent. Neither artifact addresses how to prompt, constrain, or diagnose an agent writing Angular.

This project closes both.

## 2. Goals

- A runnable, local-only shopping application demonstrating the large majority of Angular 22 concepts a production team touches.
- A real frontend↔backend seam, so "how Angular changes your backend conversation" is demonstrated rather than asserted.
- Teaching embedded at three levels: inline code comments (line-level *why*), colocated lesson data rendered into an in-app explain panel (screen-level narrative), and standalone docs (curriculum-level).
- A React comparison a React developer can *read side by side*, not paraphrased.
- An agent-facing pack: rules file, prompting playbook, diagnosis runbook, and lint configured as an agent feedback loop.
- Everything runs offline after one `npm install`. No cloud services, no database, no accounts.

## 3. Non-goals

- Not a production application. No auth provider, no persistence beyond process memory, no deployment.
- Not an exhaustive Angular API tour. Concepts are included when a React developer's existing instinct actively misleads them; omitted when they transfer cleanly.
- Not a rewrite of the two existing artifacts. The `.pptx` binary is not modified. The `.md` guide receives an append-only cross-reference section.
- No SSR, no NgRx, no admin CRUD (explicitly scoped out — they widen surface area without breaking a React reflex).

## 4. Architecture

### 4.1 Repository: single monorepo, npm workspaces

```
angular_demo/
├── package.json                 # workspaces + orchestration scripts
├── apps/
│   ├── api/                     # Express 5 + TypeScript, port 4000
│   └── web/                     # Angular 22, port 4200, proxies /api → 4000
├── docs/
└── README.md
```

**Rationale.** Dual repos would double setup friction and teach nothing extra: the interesting seam is the HTTP contract, which is equally visible in one repo. One `npm install` and one `npm run dev` is the difference between a workshop that gets used and one that doesn't. npm workspaces (not Nx) because Nx introduces a second set of concepts competing for attention with Angular itself.

### 4.2 Backend: deliberately imperfect by design

Express + TypeScript, in-memory seed data, no database. Its job is to produce the problems Angular's features exist to solve:

| Endpoint | Deliberate property | Concept it forces |
|---|---|---|
| `GET /config.json` | served outside `/api` | runtime config via `InjectionToken`, not `environment.ts` |
| `GET /api/products` | `snake_case`, `price_cents`, cursor pagination | DTO ≠ domain model; explicit mapper |
| `GET /api/products/:id` | `related_product_ids`, nullable fields as `null` | `exactOptionalPropertyTypes`, narrowing |
| `GET /api/products/:id/reviews` | artificially slow (~1200 ms) | `@defer`, loading states, cancellation |
| `GET /api/recommendations` | fails ~40% of the time | retry interceptor, error UI, `resource.reload()` |
| `GET /api/orders?q=` | search, artificial latency jitter | RxJS `debounceTime` + `switchMap`, stale-response cancellation |
| `POST /api/orders` | returns 422 with per-field errors | server errors → Signal Forms field errors |
| `GET /api/me` | 401 without `Authorization` | auth interceptor, functional guard |

Every response passes through middleware that logs the `X-Correlation-Id` the Angular interceptor attached — making the interceptor's effect observable in a terminal, not just describable.

### 4.3 Frontend: Angular 22, zoneless, strict, standalone

Folder layout is *exactly* the guide's §5 layout, so the guide and the code corroborate each other:

```
src/app/
  app.ts · app.config.ts · app.routes.ts
  core/     config/ http/ error/ auth/ learning/
  shared/   ui/ util/
  features/ catalog/ product/ cart/ checkout/ orders/ learn/
```

Each feature is internally split `data-access/ · feature/ · ui/ · model/`, lazy-loaded at the route, with one-way dependencies (`features → shared → nothing`) enforced by lint, not convention.

### 4.4 The teaching layer

Teaching content is split by scope with exactly one source per scope — no duplication, therefore no drift:

| Scope | Lives in | Rendered by |
|---|---|---|
| Why *this line* | inline `//` comments | the editor |
| Why *this screen* | `<feature>.lesson.ts` — typed `Lesson` objects | in-app explain panel |
| Why *this concept*, curriculum-wide | `docs/*.md` | README + docs |
| What React looked like | `*.react-reference.tsx` sibling files | the editor, side by side |

`*.react-reference.tsx` files are excluded from `tsconfig` — zero build cost, zero dependencies, pure readable comparison. This is the highest-leverage artifact for a React-fluent team: the diff *is* the lesson.

**Explain panel.** A shell-level component. Route `data.lesson` is read via `router.events` → `filter(NavigationEnd)` → `toSignal()` — chosen deliberately because it is a legitimate use of RxJS in an otherwise signals-first app, and demonstrates the "bridge at the edges" rule from guide §2.4.

**Signal inspector.** Displays live signal values and `computed` recomputation counts, making Angular's invisible reactivity visible. Implementation constraint: recomputation counters cannot be signals — writing a signal inside a `computed` throws `NG0600`. Counters are therefore plain numbers, surfaced through an `interval(500)` → `toSignal()` tick. This constraint is itself documented in-place as a lesson.

### 4.5 The deliberate-mistakes lab (`/learn`)

Eight components that are wrong on purpose, each with a Break/Fix toggle, symptom description, cause, and React counterpart:

1. In-place array mutation → no re-render (signals compare by reference)
2. `track $index` on reorderable data → keyboard focus and input value lost
3. `effect()` writing state it reads → infinite loop
4. Method call in template → recomputes on every change detection cycle
5. Inline object literal in binding → defeats child `OnPush`
6. `any` at the API boundary → template typo reaches runtime
7. Manual `subscribe()` without teardown → observable leak counter grows per navigation
8. Storing derived state instead of `computed()` → values diverge

**Rationale.** Every one of these is a bug whose React equivalent is either impossible or fails differently. Reading about them does not build instinct; watching an input lose focus does.

## 5. Feature slices

| Route | Concepts demonstrated | React reflex broken |
|---|---|---|
| `/` catalog | `httpResource`, `@for`/`track`, `@defer (on viewport)`, `NgOptimizedImage`, pure pipe, `@empty` | `useEffect` + `fetch`; `.map()` inside markup |
| `/p/:id` product | route param → `input.required` via `withComponentInputBinding`, `linkedSignal`, `<ng-content>`, host directive, `@defer` on slow reviews | `useParams`; state that must reset when a prop changes |
| `/cart` | signal store service, `computed`, `asReadonly`, route-scoped provider lifetime | Redux/Zustand reflex; prop drilling |
| `/checkout` | Signal Forms, `FormValueControl` custom control, cross-field validation, server 422 → field errors | `react-hook-form`; `ControlValueAccessor` boilerplate |
| `/orders` | RxJS typeahead, `toSignal`/`toObservable`, interceptors, `takeUntilDestroyed`, functional guard | nested `subscribe`; hand-rolled loading flags |
| `/learn` | the eight deliberate mistakes | — |

## 6. Testing

Vitest + Testing Library for Angular, per guide §10. Coverage is deliberately uneven and the unevenness is the lesson: store services and mappers tested hard, presentational components tested lightly.

- `cart-store.spec.ts` — pure logic, exhaustive
- `product.mapper.spec.ts` — DTO → domain, including null handling
- `product-card.spec.ts` — presentational, behaviour only
- `checkout-form.spec.ts` — Signal Forms validation
- `correlation-id.interceptor.spec.ts` — `provideHttpClientTesting`, provider override instead of module mocking

Every spec carries a comment block showing the Jest + RTL equivalent.

## 7. Documentation deliverables

| File | Purpose |
|---|---|
| `README.md` | What this is, how to run it, a **reading order** through the codebase, concept map, React-developer FAQ, exercises |
| `docs/adr/ADR-*.md` | The framework-level decisions guide §10 says to record: version baseline, zoneless, standalone-only, naming, folder layout, state ladder, forms API, data fetching, monorepo, no barrels, testing stack, lint enforcement |
| `docs/agent-rules/CLAUDE.md` + `AGENTS.md` | Drop-in agent rules encoding the §8 dialect as machine-followable constraints |
| `docs/prompting-playbook.md` | Before→after prompt pairs; the React-shaped prompt, why its output is wrong, the Angular-shaped rewrite; vocabulary shift table |
| `docs/diagnosis-runbook.md` | Symptom → cause → what to tell the agent. Covers NG0100, NG0600, NG0203, blank screen, template type errors, zoneless UI-not-updating, leaks |
| `docs/learning-path.md` | The guide's 3-week ramp mapped to specific files and exercises in this repo |
| `docs/deck-addendum.md` | Ready-to-paste slide content for the existing deck |

The existing `react-to-angular-migration-guide.md` receives an **append-only** section cross-referencing the working implementation and the agent-era material. The `.pptx` is not modified.

## 8. Conventions (each becomes an ADR)

- **Naming:** Angular v22 CLI default — `product-card.ts`, not `product-card.component.ts`. Chosen because agents follow CLI output; fighting the generator means correcting every generation forever.
- **Selectors:** `app-` prefix, kebab-case.
- **State:** `private _x = signal()` + `readonly x = this._x.asReadonly()`.
- **Control flow:** `@if`/`@for`/`@switch` only.
- **Injection:** `inject()` only, never constructor parameters.
- **No barrel files** inside the app.
- **`any` is a lint error**; `!` non-null assertion is a lint error.

## 9. Verification plan

The build is not "done" until this sequence passes and its real output is reported:

1. `npm install` at root
2. `npm run typecheck` — `tsc --noEmit` across both workspaces
3. `npm run lint` — ESLint with the dialect rules
4. `npm run test` — Vitest
5. `npm run build` — production build within budgets
6. `npm run dev` — both servers boot
7. Playwright navigation across all six routes, screenshotting each

Failures are reported with output, not glossed.

## 10. Build phases

| Phase | Contents | Runnable after? |
|---|---|---|
| 1 | Root workspace, Express API with all endpoints and seed data | API alone |
| 2 | Angular scaffold, strict config, `core/`, `shared/ui`, app shell | Yes — shell |
| 3 | Catalog, product, cart features | Yes — shopping works |
| 4 | Checkout, orders features | Yes — full flow |
| 5 | Teaching layer: explain panel, inspector, lesson files, `/learn` lab, React references | Yes — complete app |
| 6 | Tests, lint config, docs, ADRs, guide append | Final |

## 11. Risks

| Risk | Mitigation |
|---|---|
| Signal Forms is new (stable only in v22); API details may differ from the guide's examples | Verify against installed typings before writing; correct the guide if it drifts |
| Comment density could bury the code | Comments answer *why*, never restate *what*; screen-level narrative goes in `.lesson.ts` instead |
| The teaching layer could outgrow the app it teaches | Explain panel is collapsible and off by default on narrow viewports; app must read as a real shopping site with the panel closed |
| Zoneless + `@defer` + Playwright timing flakiness | Screenshots are for human verification only, not assertions in CI |
