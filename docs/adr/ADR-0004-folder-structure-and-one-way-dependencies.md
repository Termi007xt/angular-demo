# ADR-0004: Folder structure and one-way dependencies

**Status:** Accepted · 2026-08-25

## Context

Angular does not enforce a folder layout. Left alone, a codebase diverges into
three competing structures within about three sprints — and unlike a naming
disagreement, structural drift is expensive to undo because it is entangled
with import paths.

## Decision

Adopt §5 of the migration guide verbatim:

```
src/app/
  app.ts · app.config.ts · app.routes.ts
  core/       auth/ config/ error/ http/ learning/    ← app-wide, imported once
  shared/     ui/ util/                               ← reusable, no feature knowledge
  features/
    <name>/
      data-access/   API clients, stores
      feature/       routed, stateful components
      ui/            presentational components local to this feature
      model/         types and DTO mappers
```

With these rules:

1. **Dependency direction is one-way: `features → shared → nothing`.**
   A feature never imports from another feature. Cross-feature needs get
   promoted to `shared/`, or brokered by a `core/` service.
2. **Every feature route is lazy-loaded** via `loadComponent`.
3. **Smart vs presentational is structural.** `feature/` components inject
   services and hold state. `ui/` components take `input()`s, emit `output()`s,
   and **inject nothing**.
4. **No barrel files** (`index.ts`) inside `src/app`. They create import cycles
   and defeat tree-shaking. Barrels are for published library boundaries only.

## Consequences

**Good.** The structure carries the information the file-name suffixes used to
(ADR-0003). "Where does this go?" has a mechanical answer, which matters
disproportionately for agent-written code — an agent given this layout puts
files in the right place without being asked each time.

Rule 3 is the one with the most day-to-day value: a `ui/` component that
injects nothing is trivially testable, Storybook-able, and reviewable at a
glance.

**Bad.** Some genuinely shared logic sits awkwardly at first and gets promoted
to `shared/` later. That churn is acceptable; the alternative (feature A
importing feature B "just this once") is not, because it is invisible until it
is everywhere.

**Not yet done.** Rule 1 is currently a convention, not a build gate. At this
size that is tolerable. **Before this pattern is copied into the real
production repo, add `eslint-plugin-boundaries` or Nx tags.** The guide is
explicit that a rule you do not automate lasts about one quarter, and rule 1 is
the one that matters most.

## Notes

This layout maps cleanly onto Nx if the app is later split into libraries. That
was a deliberate consideration, not a coincidence.
