import { ErrorHandler, Injectable, inject } from '@angular/core';
import { AppError, describeError, toAppError } from './app-error';
import { ToastService } from '../../shared/ui/toast-service';

/**
 * ============================================================================
 * The global ErrorHandler — Angular's error boundary
 * ============================================================================
 *
 * Angular calls this for ANY uncaught error in the application: a thrown
 * exception in a lifecycle hook, a rejected promise Angular is awaiting, an
 * error inside an event handler.
 *
 * THE REACT COMPARISON, and where the analogy breaks:
 *
 *   class ErrorBoundary extends React.Component {
 *     static getDerivedStateFromError(e) { return { hasError: true }; }
 *     componentDidCatch(e, info) { Sentry.captureException(e, info); }
 *     render() { return this.state.hasError ? <Fallback/> : this.props.children; }
 *   }
 *
 * Two real differences:
 *
 *   1. React error boundaries are POSITIONAL — they catch errors from the
 *      subtree below them, and you place several around the app so one broken
 *      widget does not blank the page. `ErrorHandler` is GLOBAL: one instance,
 *      catching everything, with no notion of where in the tree it happened.
 *
 *   2. Error boundaries do not catch errors in event handlers or async code.
 *      `ErrorHandler` does. That is a genuine gain — the "why didn't my error
 *      boundary catch this?" question has no Angular equivalent.
 *
 *   What Angular does NOT give you for free is the swap-in fallback UI. If you
 *   want "this widget broke, show a placeholder instead of blanking the
 *   section", you build it — usually by catching inside the component and
 *   rendering an error state, which is what the catalog and recommendations
 *   strips in this app do.
 *
 * IN PRODUCTION this is where Sentry (or equivalent) goes, with source maps
 * uploaded so the stack traces are readable.
 */
@Injectable()
export class AppErrorHandler implements ErrorHandler {
  private readonly toasts = inject(ToastService);

  handleError(error: unknown): void {
    const appError: AppError = toAppError(error);

    // Always keep the console output. Swallowing errors to keep the console
    // tidy is how teams lose the ability to debug their own app.
    console.error('[AppErrorHandler]', appError.kind, error);

    // 401s are handled by the guard redirect; a toast on top of a redirect is
    // just noise.
    if (appError.kind === 'unauthorized') {
      return;
    }

    this.toasts.show(describeError(appError), 'error');
  }
}
