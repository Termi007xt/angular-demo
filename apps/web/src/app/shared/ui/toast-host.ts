import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from './toast-service';

/**
 * Renders the toast stack. Lives once, in the app shell.
 *
 * NOTE THE INLINE TEMPLATE. Angular lets you use `template:` (inline) or
 * `templateUrl:` (separate file). There is no functional difference — the
 * compiler treats them identically.
 *
 *   Rule of thumb used throughout this repo:
 *     under ~20 lines of markup → inline, so the whole component is one screen
 *     larger than that          → separate .html file
 *
 * Coming from React this feels odd, because JSX put markup and logic in one
 * file always. Angular's separation is a convention, not a constraint, and
 * teams that pick one rule and lint it stop arguing about it.
 *
 * `role="status"` + `aria-live="polite"` make screen readers announce toasts
 * as they appear. This is the sort of thing Angular Aria and the CDK exist to
 * standardise — check before hand-rolling.
 */
@Component({
  selector: 'app-toast-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toast-host" role="status" aria-live="polite">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="toast" [class]="'toast--' + toast.tone">
          <span>{{ toast.message }}</span>
          <button type="button" class="toast__close" (click)="toasts.dismiss(toast.id)" aria-label="Dismiss">
            ×
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toast-host {
      position: fixed;
      bottom: 1rem;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      z-index: 100;
      pointer-events: none;
    }
    .toast {
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.7rem 0.9rem;
      border-radius: 10px;
      font-size: 0.9rem;
      color: #fff;
      box-shadow: 0 8px 24px rgb(0 0 0 / 25%);
      max-width: min(90vw, 34rem);
    }
    .toast--info { background: #33415c; }
    .toast--success { background: #1f6f4a; }
    .toast--error { background: #8c2f2f; }
    .toast__close {
      background: none;
      border: 0;
      color: inherit;
      font-size: 1.2rem;
      line-height: 1;
      cursor: pointer;
      opacity: 0.8;
    }
  `,
})
export class ToastHost {
  // `protected` would be more precise, but the template of THIS component is
  // the only consumer either way. Public is fine and reads better here.
  readonly toasts = inject(ToastService);
}
