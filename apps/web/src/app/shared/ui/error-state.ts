import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { AppError, describeError, toAppError } from '../../core/error/app-error';

/**
 * Renders an `AppError` with a retry button.
 *
 * ============================================================================
 * `output()` — this is what callback props become
 * ============================================================================
 *
 * REACT:
 *   function ErrorState({ error, onRetry }) {
 *     return <button onClick={onRetry}>Try again</button>;
 *   }
 *   <ErrorState error={e} onRetry={() => refetch()} />
 *
 * ANGULAR:
 *   readonly retry = output<void>();          // declare
 *   this.retry.emit();                        // fire
 *   <app-error-state (retry)="reload()" />    // listen, note the PARENTHESES
 *
 * THE SYNTAX RULE that makes Angular templates readable once you know it:
 *   [square]   = data flowing IN     (an input)
 *   (round)    = events flowing OUT  (an output)
 *   [(banana)] = both                (a model — two-way binding)
 *
 * WHY THIS IS BETTER THAN A CALLBACK PROP, in one specific way: you cannot
 * accidentally recreate it. In React, `onRetry={() => refetch()}` allocates a
 * new function on every render, which breaks `React.memo` on the child unless
 * you wrap it in `useCallback`. There is no render here, so there is nothing
 * to re-allocate and nothing to memoise. An entire performance chore
 * disappears.
 *
 * WHERE IT IS WORSE: an output only travels ONE level, to the direct parent.
 * React's habit of threading a callback down four levels has no comfortable
 * Angular equivalent — and that is intentional. Past one level, both
 * components should talk to the same injected service instead.
 */
@Component({
  selector: 'app-error-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="error" role="alert">
      <p class="error__message">{{ message() }}</p>
      @if (showRetry()) {
        <button type="button" class="btn btn--ghost" (click)="retry.emit()">Try again</button>
      }
    </div>
  `,
  styles: `
    .error {
      display: flex; flex-direction: column; align-items: flex-start; gap: 0.6rem;
      padding: 1rem 1.1rem;
      border: 1px solid color-mix(in srgb, var(--danger) 35%, transparent);
      background: color-mix(in srgb, var(--danger) 8%, transparent);
      border-radius: 12px;
    }
    .error__message { margin: 0; font-size: 0.92rem; color: var(--danger-text); }
  `,
})
export class ErrorState {
  /**
   * Typed `unknown` on purpose.
   *
   * `httpResource().error()` gives you `unknown`, because anything can be
   * thrown. Rather than forcing every caller to narrow it before passing it
   * in, this component accepts the raw value and narrows internally with
   * `toAppError`. That keeps the messy boundary in ONE place.
   */
  readonly error = input.required<unknown>();
  readonly showRetry = input(true);

  readonly retry = output<void>();

  /**
   * `computed()`, not a method. A method would re-run on every change
   * detection cycle; a computed runs once and caches until `error()` changes.
   */
  protected readonly message = computed<string>(() => {
    const appError: AppError = toAppError(this.error());
    return describeError(appError);
  });
}
