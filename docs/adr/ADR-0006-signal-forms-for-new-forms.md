# ADR-0006: Signal Forms for all new forms

**Status:** Accepted · 2026-08-25

## Context

Angular has three forms APIs, all supported:

| API | Status |
|---|---|
| Signal Forms (`@angular/forms/signals`) | Stable in v22 |
| Reactive Forms (`FormGroup` / `FormControl`) | Fully supported |
| Template-driven (`ngModel`) | Legacy |

Having three is exactly the API-generation sprawl that ADR-0002 exists to
contain. A standard that does not name one produces a codebase with all three.

## Decision

**Signal Forms is the default for every new form.** Reactive Forms only where a
third-party library requires it. Template-driven never.

Specifics:

- Import from **`@angular/forms/signals`**, not `@angular/forms`. This is the
  most common first error and the one agents make most often — call it out in
  every prompt.
- The model is a `signal<T>`; `form()` wraps it. **The model is the source of
  truth**, not the form object.
- Custom controls implement **`FormValueControl<T>`** — a `model()` signal named
  `value` is the entire contract. **No `ControlValueAccessor`, no
  `NG_VALUE_ACCESSOR`, no `forwardRef`.**
- Dynamic lists are plain arrays in the model. **There is no `FormArray`.**
- Server-side validation errors are returned from the `submit()` action as
  field-bound errors, so a 422 lands under the offending input.

## Consequences

**Good.** Validation rules are declared against type-checked *paths*
(`path.address.postcode`), so renaming a model field breaks the build instead
of silently disabling a validator. Cross-field rules re-run automatically —
there is no `trigger()` to remember. Custom controls lose about thirty lines of
ceremony each.

**Bad.** It is new, so there is little community material and few Stack Overflow
answers. Most search results describe Reactive Forms. Our own
`features/checkout/` is currently the best reference we have, which is
deliberate.

**Migration is incremental by design.** The two APIs coexist, `compatForm`
bridges them, and a `FormValueControl` works inside old Reactive Forms too — so
existing forms can be migrated bottom-up, control by control. **We switch on the
next new form written, not on a scheduled sprint.**

## Notes

Worked example with a cross-field rule, a conditional `disabled`, a custom
control, and 422 handling: `features/checkout/feature/checkout-page.ts`.
Side-by-side react-hook-form comparison in the `.react-reference.tsx` sibling.
