# The three-week ramp, mapped to this repo

§11 of the migration guide sets out a three-week plan. This document turns each
week into specific files to read, things to build, and a check that you
actually got it.

**Realistic expectation, restated:** a strong React developer is productive in
Angular in 2–3 weeks and fluent in 2–3 months. The slow parts are RxJS
intuition and knowing which of Angular's API generations to use. The second one
is solved by a written standard, not by time — which is why week 1 ends with
everyone having read the same rules file.

Budget roughly **2 hours a day**. Doing this in one sitting does not work; the
concepts need sleep between them.

---

## Before day 1 — 30 minutes, everyone

```bash
npm install && npm run dev
```

Open http://localhost:4200 with the **Explain panel open** and click through
all six routes. Do not read any code yet. You are building a map of what the
app does, so that later the code has somewhere to attach.

Then read §0 and §2 of the migration guide (the one-paragraph summary and the
core mental model). Nothing else.

---

## Week 1 — the mental model

**The goal:** stop expecting a render. Everything else follows from that.

### Day 1 — components run once
- Read: `shared/ui/spinner.ts`, then `shared/ui/error-state.ts`
- Read: `features/catalog/ui/product-card.ts`
- **Do:** add a "Sold out" ribbon to `ProductCard`, driven by `inStock`
- **Check:** you used `@if`, not `*ngIf`, and you did not add any state

### Day 2 — signals and computed
- Read: `features/cart/data-access/cart-store.ts` — slowly, it is the core file
- Read: its `.react-reference.tsx` sibling immediately after
- **Do:** add a `mostExpensiveItem` computed to `CartStore`
- **Check:** you did not add a second signal to hold it

### Day 3 — the boundary
- Read: `apps/api/src/types.ts` → `features/catalog/model/product.ts` →
  `product-mapper.ts`, in that order
- Read: `features/catalog/model/product-mapper.spec.ts`
- **Do:** add a `discountPercent` field to the API DTO and surface it in the
  domain model
- **Check:** exactly one file outside the model folder needed to change

### Day 4 — dependency injection
- Read: `core/config/app-config.ts`, `core/http/auth-interceptor.ts`,
  `core/auth/auth-guard.ts`, `app.config.ts`
- **Do:** add an interceptor that logs every request's duration to the console
- **Check:** it is a function, it is registered in `app.config.ts`, and you
  understand where it sits in the chain order

### Day 5 — the standard, and the lab
- Read: `docs/agent-rules/CLAUDE.md` — **all of it, as a team**
- Open `/learn` and work through all eight demos
- **Do:** for each demo, predict what will happen before you toggle it
- **Check:** discuss demo 5 as a group. It contradicts a claim in your own
  guide. Being able to say "we tested it and the guide is wrong here" is the
  habit worth building.

> **End-of-week checkpoint.** Everyone should be able to answer, without
> looking: why does mutating an array do nothing? What are the four questions
> to ask before writing an `effect()`?

---

## Week 2 — the core loop

**The goal:** build a real feature without reaching for React shapes.

### Day 6 — declarative fetching
- Read: `features/catalog/feature/catalog-page.ts` and its React reference
- **Do:** add a "sort by price" control (exercise 1 in the README)
- **Check:** the sorted list is a `computed`, not a sorted-in-place array

### Day 7 — routing and reset-on-change
- Read: `app.routes.ts`, `features/product/feature/product-page.ts`
- **Do:** add a `?tab=` query param to the product page that survives
  navigation, bound via `withComponentInputBinding`
- **Check:** no `ActivatedRoute` injection, no subscription

### Day 8 — templates and projection
- Read: `shared/ui/empty-state.ts`, `shared/util/money-pipe.ts`,
  `shared/ui/copy-to-clipboard.ts`
- **Do:** build a `<app-stat-tile>` with a named content slot and one input
- **Check:** presentational — it injects nothing

### Day 9 — the vertical slice
- **Do:** build the **wishlist** feature end to end: a store, a route, a
  presentational component, and a button on `ProductCard`
- Follow the existing folder structure exactly:
  `features/wishlist/{data-access,feature,ui}`
- **Check:** the route is lazy; the store follows private-write/public-read;
  nothing in `features/wishlist` imports from another feature

### Day 10 — pair review
- **Do:** in pairs, review each other's wishlist against the checklist at the
  end of `docs/prompting-playbook.md`
- **Check:** at least one of you finds a template method call or a stored
  derived value. If neither does, review harder — they are almost always there
  the first time.

---

## Week 3 — delivery skills

### Day 11 — Signal Forms
- Read: `features/checkout/feature/checkout-page.ts` and its React reference
- **Do:** add the coupon field (exercise 3)
- **Check:** the server's 422 lands under the coupon input, not in a toast

### Day 12 — custom controls
- Read: `shared/ui/quantity-stepper.ts`
- **Do:** build a star-rating control implementing `FormValueControl<number>`
- **Check:** it works both with `[(value)]` and `[formField]`, with no
  `ControlValueAccessor` anywhere

### Day 13 — RxJS, the ten operators
- Read: `features/orders/feature/orders-page.ts` and its React reference
- **Do:** exercise 4 — add a status filter to the orders search
- **Check:** one pipeline, not two; `switchMap` not `mergeMap`; `catchError`
  inside

### Day 14 — testing
- Read: `cart-store.spec.ts`, `product-mapper.spec.ts`,
  `correlation-id-interceptor.spec.ts`, `product-card.spec.ts`
- **Do:** write tests for your wishlist store, hard; and for one presentational
  component, lightly
- **Check:** the store test needs no TestBed providers and no rendering

### Day 15 — the agent layer
- Read: `docs/prompting-playbook.md` and `docs/diagnosis-runbook.md`
- **Do:** exercise 7 — have an agent build a feature using only the rules file
- **Check:** as a team, list every rule it broke. Add the top three to your
  own `CLAUDE.md`. **This list is the most valuable artifact of the whole
  three weeks** — it is specific to your codebase and your tooling.

---

## Ongoing — the part teams skip

From §11 of the guide, and worth protecting:

- **Two designated "Angular standards" reviewers on every PR for the first two
  months.** Not a rota — the same two people, so the standard has a memory.
- **A weekly 30-minute pattern review**: the team reads one merged PR together.
  Not to criticise it; to agree on what it establishes.
- **Update `docs/agent-rules/CLAUDE.md` whenever review catches the same thing
  twice.** A rule caught by review twice is a rule the agent will break a third
  time.
- **Run `ng update` within 8 weeks of each major.** Every six months, half a
  sprint. Teams that skip it end up doing a four-version jump that costs ten
  times more.

Patterns established in month one are the ones you live with for years. That is
the entire reason this ramp is worth its cost.

---

## If you only have one day

Some people will join later, or need the short version:

1. Run the app. Click through with the Explain panel open. *(30 min)*
2. Read `cart-store.ts` and its React reference. *(45 min)*
3. Read `catalog-page.ts` and its React reference. *(45 min)*
4. Work through all eight `/learn` demos. *(45 min)*
5. Read `docs/agent-rules/CLAUDE.md`. *(20 min)*

That is about three hours and covers roughly 70% of what matters day to day.
