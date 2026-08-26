import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

/**
 * The frame around each deliberate mistake.
 *
 * Uses `model<boolean>()` for the Break/Fix toggle so the parent can read it
 * too, and `<ng-content>` for the demo body — the same content-projection
 * pattern as empty-state.ts, used for real here.
 */
@Component({
  selector: 'app-demo-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="demo" [class.demo--broken]="broken()">
      <header class="demo__head">
        <div class="demo__titles">
          <p class="demo__index">Demo {{ index() }}</p>
          <h2 class="demo__title">{{ title() }}</h2>
        </div>

        <div class="demo__toggle" role="group" aria-label="Break or fix this demo">
          <button
            type="button"
            class="toggle__btn"
            [class.toggle__btn--on]="broken()"
            [attr.aria-pressed]="broken()"
            (click)="broken.set(true)"
          >
            Broken
          </button>
          <button
            type="button"
            class="toggle__btn"
            [class.toggle__btn--on]="!broken()"
            [attr.aria-pressed]="!broken()"
            (click)="broken.set(false)"
          >
            Fixed
          </button>
        </div>
      </header>

      <p class="demo__try"><strong>Try this:</strong> {{ instruction() }}</p>

      <div class="demo__body">
        <ng-content />
      </div>

      <dl class="demo__facts">
        <div>
          <dt>Symptom</dt>
          <dd>{{ symptom() }}</dd>
        </div>
        <div>
          <dt>Cause</dt>
          <dd>{{ cause() }}</dd>
        </div>
        <div>
          <dt>Fix</dt>
          <dd>{{ fix() }}</dd>
        </div>
        <div>
          <dt>In React</dt>
          <dd>{{ inReact() }}</dd>
        </div>
      </dl>
    </section>
  `,
  styles: `
    /* State is carried by the whole border, not a thick left tab. The
       Broken/Fixed pills above already name the state in words; the border
       just tints to match. */
    .demo {
      border: 1px solid color-mix(in srgb, var(--success) 45%, var(--line));
      border-radius: var(--radius);
      background: var(--surface);
      padding: 1.1rem 1.2rem;
      margin-bottom: 1.2rem;
    }
    .demo--broken { border-color: color-mix(in srgb, var(--danger) 45%, var(--line)); }

    .demo__head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
      margin-bottom: 0.6rem;
    }
    .demo__index {
      margin: 0;
      font-size: 0.62rem;
      letter-spacing: 0.11em;
      text-transform: uppercase;
      color: var(--muted);
      font-weight: 700;
    }
    .demo__title { margin: 0.1rem 0 0; font-size: 1.05rem; line-height: 1.25; }

    .demo__toggle {
      display: inline-flex;
      border: 1px solid var(--line);
      border-radius: 999px;
      overflow: hidden;
    }
    .toggle__btn {
      border: 0;
      background: none;
      padding: 0.28rem 0.7rem;
      font: inherit;
      font-size: 0.75rem;
      cursor: pointer;
      color: var(--muted);
    }
    .toggle__btn--on { background: var(--accent); color: #fff; font-weight: 600; }

    .demo__try {
      margin: 0 0 0.9rem;
      font-size: 0.82rem;
      color: var(--muted);
      line-height: 1.55;
    }

    .demo__body {
      padding: 0.9rem;
      border: 1px dashed var(--line);
      border-radius: 10px;
      background: var(--bg);
      margin-bottom: 0.9rem;
    }

    .demo__facts {
      margin: 0;
      display: grid;
      gap: 0.4rem;
      font-size: 0.79rem;
    }
    .demo__facts > div { display: grid; grid-template-columns: 5.5rem minmax(0, 1fr); gap: 0.6rem; }
    .demo__facts dt {
      font-size: 0.62rem;
      letter-spacing: 0.07em;
      text-transform: uppercase;
      font-weight: 700;
      color: var(--muted);
      padding-top: 0.15rem;
    }
    .demo__facts dd { margin: 0; line-height: 1.55; }
  `,
})
export class DemoCard {
  readonly index = input.required<number>();
  readonly title = input.required<string>();
  readonly instruction = input.required<string>();
  readonly symptom = input.required<string>();
  readonly cause = input.required<string>();
  readonly fix = input.required<string>();
  readonly inReact = input.required<string>();

  /** Two-way: the parent binds `[(broken)]` so demos share the toggle state. */
  readonly broken = model(true);
}
