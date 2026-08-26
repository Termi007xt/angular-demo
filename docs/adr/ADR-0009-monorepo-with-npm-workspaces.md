# ADR-0009: A single repo with npm workspaces

**Status:** Accepted · 2026-08-25

## Context

The workshop needs a frontend and a backend. Options were two repositories, a
monorepo with npm workspaces, or a monorepo with Nx.

## Decision

**One repository, npm workspaces, two apps: `apps/api` and `apps/web`.**

## Consequences

**Why not two repos.** The interesting seam is the HTTP contract, and that is
equally visible either way. Two repos would double setup friction — two
installs, two terminals, two sets of instructions — for no teaching benefit. For
a workshop, `npm install && npm run dev` is the difference between material
that gets used and material that gets bookmarked.

**Why not Nx.** Nx is a good tool and this layout maps onto it cleanly
(ADR-0004). But it introduces a second set of concepts — executors, generators,
the project graph, caching — that would compete for attention with Angular
itself. The team is learning one framework; adding a second toolchain to learn
at the same time is a poor trade.

**What we give up by not using Nx:** enforced module boundaries via tags,
computed caching, and affected-only builds. The first is the one that matters
(see ADR-0004's open item) and would be the trigger to reconsider.

**Consequence to be aware of.** npm workspaces hoist dependencies to the root
`node_modules`. Tooling that assumes a local `node_modules` may need a root
path. We hit this exactly once, inspecting Angular's typings.

## Notes

For the **real** migration, this ADR does not transfer directly. The guide's
§11 strangler pattern recommends running the React and Angular apps behind one
reverse proxy with a proxy-level route split. Whether they live in one repo is
a separate decision, driven by team topology rather than by tooling.
