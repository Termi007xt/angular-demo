# ADR-0011: Teaching content lives in exactly four places

**Status:** Accepted · 2026-08-25
**Scope:** this workshop repo only — not a pattern for production code.

## Context

This repo has an unusual requirement: it is simultaneously a working
application and a teaching artifact. Naively, that produces either code buried
under commentary, or documentation that drifts away from the code it describes.

## Decision

Split teaching content **by scope**, with exactly one home per scope:

| Scope | Home | Rendered by |
|---|---|---|
| Why *this line* | inline `//` comments | the editor |
| Why *this screen* | `<feature>.lesson.ts` — typed `Lesson` data | the in-app Explain panel |
| What React looked like | `*.react-reference.tsx` siblings | the editor, side by side |
| Curriculum-level | `docs/*.md` | the repo |

Rules:
- Comments answer **why**, never restate **what**.
- Screen-level narrative goes in `.lesson.ts`, never in comments.
- Lessons are colocated with the feature they describe, so refactors move them.
- Reference `.tsx` files are excluded from `tsconfig.app.json` and carry
  `@ts-nocheck`. **This repo has no React dependency.**

## Consequences

**Good.** No duplication, therefore no drift. Because lessons are *typed data*,
a screen without teaching content is a compile error at the route table — the
curriculum cannot silently develop holes.

The `.react-reference.tsx` files turned out to be the highest-value artifact
per line written. For a React-fluent reader, the diff *is* the lesson, and no
amount of prose substitutes for opening two files side by side.

**Bad.** The Explain panel and the signal inspector are real code that must be
maintained alongside the app. The inspector in particular has a constraint
worth knowing (`NG0600` forbids signal writes inside `computed`, so
recomputation counters are plain numbers surfaced on a timer).

**Explicitly non-transferable.** Do not copy this structure into production.
The `Lesson` model, the Explain panel, and the inspector exist because this
codebase is teaching material. Production code gets comments and ADRs.

## Notes

The comment density here is deliberately far above what production code should
carry. A reader learning the framework benefits from it; a maintainer of a
shipping product would not. The `/learn` route makes the same trade even more
aggressively — it is eight components that are wrong on purpose.
