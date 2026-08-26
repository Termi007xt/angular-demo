# Angular 22 — rules for AI agents working in this repo

> **Copy this file into the root of any Angular repo your team works in**, as
> `CLAUDE.md` (Claude Code), `AGENTS.md` (Codex, Cursor, Copilot), or
> `.cursor/rules/angular.md`. It is deliberately written as constraints an
> agent can follow and check, not as prose to be appreciated.

## Why this file exists

Angular's public corpus is dominated by versions 8–14. An unguided model
produces `NgModule`, `*ngIf`, `@Input()`, `constructor(private http: HttpClient)`
and `FormGroup` — confidently and fluently, because that is what most Angular
code on the internet looks like.

That is not "the model being wrong". It is the model reproducing its training
distribution. **You fix it by narrowing the distribution in the prompt**, which
is what this file does.

---

## Stack

Angular **22.1.x** · TypeScript strict · zoneless · standalone · OnPush ·
Vitest + Testing Library · esbuild (`@angular/build`).

---

## Hard rules — never violate these

| Always | Never | Why |
|---|---|---|
| Standalone components | `NgModule` | NgModules are legacy. `strictStandalone` makes this a compile error. |
| `@if` / `@for` / `@switch` | `*ngIf` / `*ngFor` / `*ngSwitch` | Built-in control flow. Better types, no `CommonModule` import. |
| `inject()` | `constructor(private x: X)` | Works in field initialisers, functions, guards, interceptors. |
| `input()` / `input.required()` | `@Input()` | Signal inputs; required inputs cannot be undefined. |
| `output()` | `@Output()` + `EventEmitter` | Typed, no subscription semantics. |
| `model()` | separate value + valueChange | Two-way binding, and the Signal Forms control contract. |
| `viewChild()` / `contentChild()` | `@ViewChild()` | Signal queries, no lifecycle timing games. |
| `signal` / `computed` | `BehaviorSubject` for state | Reserve RxJS for streams. |
| `httpResource` / `rxResource` | `ngOnInit` + `subscribe` + flags | Loading/error/reload/cancellation included. |
| `toSignal()` / `async` pipe | manual `.subscribe()` in a component | No leak risk. |
| `takeUntilDestroyed()` | `takeUntil(this.destroy$)` + `ngOnDestroy` | Ceremony deleted. |
| Functional guards/interceptors | class-based | Class APIs are deprecated. |
| `provideX()` | `XModule.forRoot()` | Modern provider API. |
| `@defer` | hand-rolled IntersectionObserver | Declarative, auto code-split. |
| `@angular/forms/signals` | `@angular/forms` for NEW forms | Signal Forms is the default for new code. |
| `firstValueFrom()` | `.toPromise()` | Deprecated in RxJS 7, removed in 8. |
| `track item.id` | `track $index` | `$index` on reorderable data destroys DOM state. |
| `computed()` or a pure pipe | a method call in a template | Method calls re-run every change detection cycle. |

**`any` is a lint error. `!` (non-null assertion) is a lint error.** Use
`unknown` and narrow.

---

## Naming and structure

- Files `kebab-case`, no `.component.ts` / `.service.ts` suffix
  (`product-card.ts`, `order-api.ts`) — the v22 CLI default.
- Classes `PascalCase`, no `Ng` prefix. Selectors `app-` prefixed.
- Layout: `core/` (app-wide singletons) · `shared/` (`ui/`, `util/`) ·
  `features/<name>/{data-access,feature,ui,model}/`.
- **Dependency direction is one-way:** `features → shared → nothing`.
  A feature never imports from another feature.
- **No barrel files** (`index.ts`) inside `src/app`.
- Every feature route is lazy (`loadComponent`).

---

## State: do not skip a rung without saying why

1. **Component signals** — local state. Most components stop here.
2. **A signal service** (`providedIn: 'root'`, or provided on a route for
   scoped lifetime). Most applications stop here.
3. **`httpResource` / `rxResource`** — server state.
4. **NgRx SignalStore** — entity collections, devtools, 10+ engineers on one
   slice.
5. **Full NgRx Store** — event-sourced, audited domains.

**Do not introduce NgRx, Zustand-style stores, or any state library unless
explicitly asked.** DI + signals already cover rungs 1–3.

The store shape to use:

```ts
@Injectable({ providedIn: 'root' })
export class ThingStore {
  private readonly _items = signal<readonly Item[]>([]);
  readonly items = this._items.asReadonly();          // read-only outside
  readonly count = computed(() => this._items().length);  // derive, never store

  add(item: Item): void {
    this._items.update(items => [...items, item]);    // immutable, always
  }
}
```

---

## `effect()` — ask these four questions in order

1. Can it be a **`computed()`**? (~70% of the time, yes)
2. Can it be an **`httpResource()`**? (if you are fetching)
3. Can it be a **`linkedSignal()`**? (if it is state that resets on a source change)
4. Only then: **`effect()`**, and only for syncing to something OUTSIDE Angular
   (localStorage, logging, a canvas, a third-party library).

**Every `effect()` you write must carry a one-line comment naming the external
system it syncs to.** If you cannot name one, it should not be an effect.

Never write state inside an effect that the effect also reads — that is an
infinite loop.

---

## Data: type the boundary

- Define a `...Dto` interface for what the API sends (its shape, its casing).
- Define a domain type for what the UI means.
- Write an explicit mapper between them. `httpResource` has a `parse` hook for
  exactly this.
- Never let a raw API shape spread through the app.
- At real trust boundaries (API responses, `localStorage`, URL params), validate
  at runtime with Zod/Valibot — TypeScript types are erased and
  `http.get<T>()` is a cast, not a check.

---

## Before you hand work back, run these and fix what they say

```bash
npm run typecheck   # tsc --noEmit, strict + strictTemplates
npm run lint        # the dialect rules above, machine-checkable
npm run test        # Vitest
npm run build       # production, with bundle budgets enforced
```

**Do not report work as complete until all four pass.** Paste the real output.

---

## What the tools CANNOT catch — check these by eye

Lint and the compiler cover perhaps two-thirds of the rules above. These are
semantic and will pass every automated gate:

- [ ] An array or object **mutated in place** instead of replaced
      (`push`/`splice`/`sort` on a signal's value → the UI silently does not update)
- [ ] An `effect()` that **derives state or fetches data**
- [ ] A value **stored** that could have been **derived**
- [ ] `mergeMap` where **`switchMap`** belongs (search/autocomplete/navigation)
- [ ] `switchMap` on a **non-idempotent write** (use `exhaustMap` for submits)
- [ ] `catchError` **outside** a `switchMap` (one error kills the stream forever)
- [ ] A **method call in a template** (`{{ format(x) }}`)
- [ ] A **missing DTO→domain mapper** — API shapes leaking into components
- [ ] An **inline object from a method** in a binding (`[config]="makeConfig()"`)
      — note that a plain object *literal* is fine; Angular hoists it

Each of these is demonstrated live on the `/learn` route of the workshop repo.

---

## When you are unsure

- Prefer the **first-party** option. Angular ships a router, HTTP client,
  forms, animations, a11y (Angular Aria), i18n, and CDK primitives (overlay,
  drag-drop, virtual scroll, focus trap). Check before installing anything.
- If you are about to add a dependency, **say so and why** before adding it.
- If a pattern you are copying uses `NgModule`, `*ngIf`, `@Input()`, or
  `constructor` injection, it predates this standard — **do not use it**, and
  say that you rejected it.
- `angular.dev` is current. **`angular.io` is the pre-v17 site** and is the
  main source of outdated patterns.
