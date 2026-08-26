# ADR-0005: The state-management ladder — no store library

**Status:** Accepted · 2026-08-25

## Context

The most common mistake React teams make in Angular is importing their Redux
habits wholesale and reaching for NgRx on day one. Our team's instinct will be
to look for "the Angular Zustand".

Angular's DI plus signals already solve most of what Redux was invented for:
one instance available everywhere, swappable in tests, with derived values that
cannot go stale.

## Decision

Adopt the escalation ladder from §6, and **do not skip a rung without an ADR
recording why**:

1. **Component signals** — local state. Most components stop here.
2. **A signal service** — `providedIn: 'root'`, or provided on a route for a
   scoped lifetime. **Most applications stop here.**
3. **`httpResource` / `rxResource`** — server state (cache, loading, error,
   refetch, cancellation).
4. **NgRx SignalStore** — entity collections, devtools time-travel as a working
   requirement, cross-cutting effects, 10+ engineers on one slice of state.
5. **Full NgRx Store** — event-sourced, heavily audited domains only.

**This project uses rungs 1–3 exclusively. No state library is installed.**

The mandatory service shape:

```ts
@Injectable({ providedIn: 'root' })
export class ThingStore {
  private readonly _items = signal<readonly Item[]>([]);
  readonly items = this._items.asReadonly();               // read-only outside
  readonly count = computed(() => this._items().length);   // derive, never store

  add(item: Item): void {
    this._items.update(items => [...items, item]);         // immutable, always
  }
}
```

## Consequences

**Good.** `private _x` + `asReadonly()` makes "only the owner writes" a
*compile error* rather than a review comment — `Signal<T>` has no `.set`. No
Zustand or Context version can do that. Derived values are defined once on the
store instead of memoised in every consumer. Zero dependencies, zero
boilerplate, and the store is testable with `TestBed.inject(Store)` — no
rendering, no `act()`, no provider wrapper.

**Bad.** No devtools time-travel. No normalised entity cache. If we later need
either, rung 4 keeps the same signal-based API, so the migration is contained.

**Risk being managed.** Someone will reach for a library at the first friction.
The ladder exists so that decision has to be argued in writing rather than made
in a single PR.

## Notes

Two rules carry most of the value and are worth repeating at review:

- **Derive, never duplicate.** Two values that must agree eventually will not.
  Demonstrated on `/learn` demo 8.
- **Immutable updates, always.** Signals compare by reference; mutation is
  silently invisible. Demonstrated on `/learn` demo 1.
