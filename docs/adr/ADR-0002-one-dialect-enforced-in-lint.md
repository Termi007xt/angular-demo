# ADR-0002: One dialect, enforced in lint

**Status:** Accepted · 2026-08-25

## Context

Angular has accumulated multiple generations of API: NgModules vs standalone,
`*ngIf` vs `@if`, Zone.js vs zoneless, RxJS-as-state vs signals, and three
separate Forms APIs. All of them still work.

The migration guide is blunt about this: *the single biggest risk is not
learning Angular — it is ending up with a codebase written in four dialects at
once.*

Two things make this sharper for us than for the average team:

1. Nobody here has Angular muscle memory, so there is no instinct for "that
   looks old".
2. **Most of our code will be AI-written**, and Angular's public corpus is
   dominated by versions 8–14. An unguided model produces the old dialect
   confidently, fluently, and by default.

## Decision

Adopt the §8 dialect table as the single standard, and enforce it in three
layers rather than in a wiki page:

1. **The compiler.** `strictStandalone` makes NgModules a compile error.
   `extendedDiagnostics.defaultCategory: "error"` promotes Angular's own
   warnings (unused imports, missing `track`) to build failures.
2. **Lint.** `angular-eslint` with `prefer-standalone`, `prefer-inject`,
   `prefer-signals`, `prefer-output-emitter-ref`, `no-empty-lifecycle-method`,
   `prefer-control-flow`, plus `no-explicit-any` and
   `no-non-null-assertion` as errors.
3. **A rules file for agents** (`docs/agent-rules/CLAUDE.md`), written as
   constraints rather than prose, and copied into every repo.

## Consequences

**Good.** Roughly two-thirds of the dialect is now machine-checked, which means
an agent can self-correct against `npm run lint` without a human in the loop.
The remaining third is documented explicitly as needing human review.

**Bad.** We reject some genuinely working code because it is the wrong
generation. That is the point, and it will occasionally feel pedantic.

**Explicitly accepted:** we turned `@angular-eslint/template/no-call-expression`
**off**. It predates signals, and since reading a signal *is* a call expression
it produced 241 warnings on correct code. A rule that fires constantly on
correct code trains the team to ignore lint output, which is worse than not
having the rule. The bug it targets (method calls in templates) moves to the
human review checklist instead. Revisit if a signals-aware version ships.

## Notes

What lint provably cannot catch, and must be reviewed by eye: in-place
mutation, `effect()` misuse, stored-instead-of-derived state, wrong RxJS
operator choice, missing DTO mappers. Each is demonstrated on `/learn`.
