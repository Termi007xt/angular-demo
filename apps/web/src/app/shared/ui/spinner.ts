import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The smallest possible component, here to show the anatomy clearly.
 *
 * REACT:
 *   function Spinner({ label = 'Loading…' }) {
 *     return <div className="spinner" role="status"><span className="sr-only">{label}</span></div>;
 *   }
 *
 * ANGULAR: the class below. Three things differ, and all three are worth
 * internalising:
 *
 *   1. `input()` returns a SIGNAL. You read it by CALLING it: `label()`.
 *      In the template you also write `{{ label() }}`. Forgetting the parens
 *      is the single most common early mistake — `strictTemplates` catches it,
 *      because a function is not a string.
 *
 *   2. The default value goes in `input('Loading…')`, not a destructuring
 *      default. There is no props object being destructured, because there is
 *      no function being called on render — the class is constructed once.
 *
 *   3. `ChangeDetectionStrategy.OnPush` is on every component in this repo.
 *      It is the default for new components in v22, and with signals it is
 *      simply correct. It tells Angular: only re-check this component when one
 *      of its inputs changes reference, an event fires inside it, or a signal
 *      it reads changes.
 */
@Component({
  selector: 'app-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="spinner" role="status" [attr.aria-label]="label()">
      <span class="spinner__dot"></span>
      <span class="spinner__dot"></span>
      <span class="spinner__dot"></span>
    </div>
  `,
  styles: `
    .spinner { display: inline-flex; gap: 0.3rem; align-items: center; }
    .spinner__dot {
      width: 0.45rem; height: 0.45rem; border-radius: 50%;
      background: currentColor; opacity: 0.35;
      animation: pulse 1.1s ease-in-out infinite;
    }
    .spinner__dot:nth-child(2) { animation-delay: 0.15s; }
    .spinner__dot:nth-child(3) { animation-delay: 0.3s; }
    @keyframes pulse {
      0%, 100% { opacity: 0.25; transform: scale(0.85); }
      50%      { opacity: 1;    transform: scale(1); }
    }
    @media (prefers-reduced-motion: reduce) {
      .spinner__dot { animation: none; opacity: 0.6; }
    }
  `,
})
export class Spinner {
  readonly label = input('Loading…');
}
