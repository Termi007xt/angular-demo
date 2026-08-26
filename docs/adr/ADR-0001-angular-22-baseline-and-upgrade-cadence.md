# ADR-0001: Angular 22 baseline and upgrade cadence

**Status:** Accepted · 2026-08-25

## Context

Angular ships a major every six months with 18 months of support (6 active +
12 LTS). The CLI and framework majors must match. As of August 2026, Angular 22
(released 3 June 2026) is current stable; 21 and 20 are in LTS; 19 and below are
end of life.

A migration is the one moment when choosing the baseline is free. Every later
version jump costs more than the last, and teams that fall behind end up doing
four-version upgrades that cost roughly ten times a single-version one.

## Decision

1. Target **Angular 22.1.x**. Not an LTS version — the newest stable.
2. Upgrade **one major within 8 weeks** of its release. Budget half a sprint
   every six months.
3. Never let the app fall out of active support.
4. Use `ng update @angular/core @angular/cli`, and read the CHANGELOG before
   running it.

## Consequences

**Good.** We start on Signal Forms, `httpResource`, zoneless and selectorless
components as *stable* APIs rather than adopting them piecemeal later. Upgrades
are largely automated by schematics — a genuine advantage over React's
"read the changelog and grep", but only for teams that stay current.

**Bad.** We are on the newest API surface, so there is less Stack Overflow
material and more of our answers come from `angular.dev` directly. In practice
this is less painful than the alternative, because the *old* material is the
main hazard (see ADR-0002).

**Cost.** Half a sprint every six months, forever. This is not optional
maintenance; it is the price of the coordinated-stack benefit that motivated
the migration.

## Notes

Anything showing `NgModule`, `*ngIf`, `@Input()` or `constructor(private x: X)`
predates our standard. `angular.io` is the pre-v17 site — treat it as
historical.
