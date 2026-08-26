# ADR-0008: Type the boundary — DTO types, domain types, and a mapper

**Status:** Accepted · 2026-08-25

## Context

In a React + JavaScript codebase, the shape the server sends usually becomes
the shape components consume. `product.price_cents` is read directly in JSX,
`product.rating_avg` is `|| 0`-ed at three call sites, and the server's
vocabulary quietly becomes the UI's vocabulary.

It works until a backend field is renamed. Then it is a forty-file change.

Adopting TypeScript at the same time as Angular is two migrations at once, and
this is the rule with the highest ratio of long-term value to short-term
friction.

## Decision

1. Define a `...Dto` interface describing exactly what the API sends —
   `snake_case`, integer cents, ISO date strings, `null` for absent values.
2. Define a **domain type** describing what our UI means — camelCase, a `Money`
   value object, real `Date`s, and nullable objects rather than
   loosely-coupled nullable fields.
3. Write an **explicit mapper** between them. `httpResource` has a `parse` hook
   for exactly this.
4. **No component, template or store ever sees a DTO.**

The test is mechanical: grep for `price_cents`. It should appear in exactly two
files — the DTO declaration and the mapper.

## Consequences

**Good.** A backend rename is a one-file change. The mapper is where genuinely
awkward decisions get made *once* — for example, the wire allows
`rating_avg: 4.2` with `rating_count: 0`, a contradiction the domain model
makes unrepresentable by using a single nullable `Rating` object. Mappers are
pure functions, so they are the cheapest and highest-value tests in the repo.

**Bad.** It is boring, and it looks like duplication to someone who has not yet
been burned. Expect pushback in week one; expect it to stop by week three.

**Known gap, deliberately left open.** `ProductDto` is a compile-time fiction.
`http.get<ProductDto>()` is a **cast, not a check** — if the server starts
sending `price_cents` as a string, nothing complains and every price renders as
garbage. This is the #1 source of "impossible" production errors in typed
frontends.

**The fix is Zod or Valibot at this boundary**, parsing rather than asserting.
This repo does not install it, to keep the dependency count at zero for a
workshop — but the change is confined to the mapper files, which is precisely
the point of having them. **Add it in the production repo.**

## Notes

`localStorage` and URL params are the same kind of trust boundary and get the
same treatment. See `readStoredCart()` in `features/cart/data-access/cart-store.ts`.
