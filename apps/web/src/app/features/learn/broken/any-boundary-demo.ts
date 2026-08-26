import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

interface Roast {
  readonly name: string;
  readonly originCountry: string;
  readonly priceCents: number;
}

const RAW_FROM_API = {
  name: 'Ethiopia Guji',
  originCountry: 'Ethiopia',
  priceCents: 1899,
};

/**
 * DEMO 6 — `any` at the API boundary.
 *
 * THE BUG: `http.get<any>(...)` — or a `JSON.parse` result left untyped —
 * switches off type checking for everything downstream, INCLUDING TEMPLATES.
 * `strictTemplates` can only check bindings whose type it knows; against
 * `any` it has nothing to check, so a misspelled property renders as empty
 * text and ships.
 *
 * WHAT MAKES THIS THE WORST ONE ON THIS PAGE: it is not a mistake you make
 * once. `any` propagates. One `any` at a boundary silently unchecks every
 * function that touches the value, every component that receives it, and every
 * template that renders it.
 *
 * PROVE IT YOURSELF — this is the only demo with homework:
 *   1. Open features/learn/broken/any-boundary-demo.ts
 *   2. Find `typedRoast` and change `{{ typedRoast().originCountry }}` in the
 *      template to `{{ typedRoast().orignCountry }}`
 *   3. Run `npm run build`
 *
 * The typed one fails the BUILD with NG9 / TS2551 and suggests the correct
 * name. The `any` one below is misspelled right now, compiles perfectly, and
 * renders a blank space.
 */
@Component({
  selector: 'app-any-boundary-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (broken()) {
      <div class="card card--bad">
        <p class="card__label">Response typed as <code>any</code></p>
        <p class="card__row">Name: <strong>{{ anyRoast().name }}</strong></p>
        <!--
          ❌ "orignCountry" is misspelled. There is no error, no warning, and
          no red squiggle — because the value is typed as any, so there is
          nothing to check it against. It renders as an empty string.
        -->
        <p class="card__row">
          Origin: <strong class="empty">{{ anyRoast().orignCountry }}</strong>
          <span class="note">← misspelled, renders blank, ships to production</span>
        </p>
      </div>
    } @else {
      <div class="card card--good">
        <p class="card__label">Response typed as <code>Roast</code></p>
        <p class="card__row">Name: <strong>{{ typedRoast().name }}</strong></p>
        <p class="card__row">
          Origin: <strong>{{ typedRoast().originCountry }}</strong>
          <span class="note">← the same typo here would fail the build</span>
        </p>
      </div>
    }
  `,
  styles: `
    .card { padding: 0.8rem 0.9rem; border-radius: 10px; border: 1px solid var(--line); }
    .card--bad { border-color: color-mix(in srgb, var(--danger) 40%, transparent); }
    .card--good { border-color: color-mix(in srgb, var(--success) 40%, transparent); }
    .card__label { margin: 0 0 0.5rem; font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.07em; color: var(--muted); font-weight: 700; }
    .card__row { margin: 0.2rem 0; font-size: 0.86rem; }
    .empty { display: inline-block; min-width: 5rem; border-bottom: 2px dotted var(--danger); }
    .note { font-size: 0.74rem; color: var(--muted); margin-left: 0.4rem; }
  `,
})
export class AnyBoundaryDemo {
  readonly broken = input.required<boolean>();

  /**
   * ❌ The boundary, untyped.
   *
   * In a real app this is `http.get<any>('/api/roast')`, or a `JSON.parse`
   * whose result was never narrowed, or a third-party SDK that returns `any`.
   *
   * The ESLint rule `@typescript-eslint/no-explicit-any` is configured as an
   * ERROR in this repo, which is why this line carries an inline disable —
   * the only one in the entire codebase, and it exists solely to build this
   * demonstration.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected readonly anyRoast = signal<any>(RAW_FROM_API);

  /** ✅ The same data, typed. Now the compiler can help. */
  protected readonly typedRoast = signal<Roast>(RAW_FROM_API);
}
