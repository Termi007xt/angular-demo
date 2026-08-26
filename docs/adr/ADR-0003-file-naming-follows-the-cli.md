# ADR-0003: File naming follows the CLI default

**Status:** Accepted · 2026-08-25

## Context

The modernised Angular style guide dropped the mandatory `.component.ts` /
`.service.ts` suffixes. `ng generate component product-card` now produces
`product-card.ts`, not `product-card.component.ts`.

Teams migrating from React often prefer to keep the suffixes, on the reasonable
grounds that they make a large folder scannable. The guide says either is
fine — pick one, write it down, and lint it.

## Decision

**Follow the CLI default: no type suffix.** `product-card.ts`, `order-api.ts`,
`auth-guard.ts`.

The deciding argument is not aesthetic. It is that **`ng generate` and our AI
agents both produce CLI-shaped output**. Choosing the other convention means
correcting the generator's output forever — on every component, by every
developer and every agent, indefinitely. That is a permanent tax paid for a
readability preference.

Also adopted:
- Files `kebab-case`; classes `PascalCase` with no `Ng` prefix.
- Selectors `app-` prefixed: `app-product-card`.
- Directive selectors `camelCase` attributes: `[appCopyToClipboard]`.

## Consequences

**Good.** Zero friction with the generator and with generated code. Shorter
imports. Consistent with current official material, so examples we find match
what we write.

**Bad.** In a folder listing, `product-card.ts` does not announce that it is a
component. Mitigated by the folder structure itself (ADR-0004): `ui/` and
`feature/` contain components, `data-access/` contains services, `model/`
contains types. **The directory carries the information the suffix used to.**

## Notes

Enforced by `@angular-eslint/component-selector` and
`@angular-eslint/directive-selector`. The absence of suffixes is not itself
lintable; it is maintained by using the CLI.
