# ADR-0010: Testing stack and a deliberately uneven coverage policy

**Status:** Accepted · 2026-08-25

## Context

Angular's default test runner has been Karma + Jasmine for years. Vitest became
first-party in v21 and is what `ng new` scaffolds in v22. Separately, the team
needs a policy on *what* to test — a migration is the moment testing habits get
set, and the default habit ("test everything to 80%") produces a slow suite
that nobody trusts.

## Decision

**Stack:** Vitest (first-party, scaffolded by the CLI) +
`@testing-library/angular` for component tests + `provideHttpClientTesting()`
for HTTP. Playwright for e2e on critical journeys only.

**Policy — coverage is deliberately uneven:**

| What | How hard | Why |
|---|---|---|
| Store services | Exhaustively | Pure, fast, and where the logic lives |
| DTO mappers | Exhaustively | Pure, and they guard the contract boundary |
| Interceptors / guards | Behaviour + ordering | Cross-cutting; failures are systemic |
| Presentational components | Lightly, behaviour only | Contract-level: what renders, what emits |
| Routed feature components | Rarely | Mostly wiring; covered by one e2e |

**Coverage thresholds are a smoke alarm, not a goal.** A number going down is
worth a look. A number going up is not an achievement.

## Consequences

**Good.** Store tests need no rendering, no `act()`, no provider wrapper —
`TestBed.inject(CartStore)` and assert. That is meaningfully cheaper than
`renderHook` and it is a direct consequence of DI. Testing Library queries go
through the DOM, so tests survive markup refactors and fail only when output
changes.

**Bad.** Feature components are thinly covered by unit tests. Accepted: they
are mostly composition, and unit-testing composition tends to assert that the
code is what the code is.

**A real finding worth recording.** `cart-store.spec.ts` initially failed all
eleven tests with `NG0201: No provider found for ActivatedRoute`, path
`CartStore → SignalInspector → LessonService → ActivatedRoute`. A workshop-only
debug service had made the shopping cart depend on the router.

The tempting fix — adding `provideRouter([])` to the spec — would have passed
the test and left the design wrong. We inverted the dependency instead.

**The general rule this establishes: when a test needs a surprising provider,
suspect the design before the test setup.** A leaf service's dependencies are
inherited by every consumer, transitively.

## Notes

Effects are **asynchronous**. A test asserting on something an `effect()`
produced needs `TestBed.tick()` first — the zoneless equivalent of
`fixture.detectChanges()`, analogous to RTL's `act()`. Signals and computeds
need no tick; they are pull-based and always current.
