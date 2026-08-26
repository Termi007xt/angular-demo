import { Injectable, signal } from '@angular/core';

export type ToastTone = 'info' | 'success' | 'error';

export interface Toast {
  readonly id: number;
  readonly message: string;
  readonly tone: ToastTone;
}

/**
 * ============================================================================
 * Toasts — and a zoneless gotcha worth understanding early
 * ============================================================================
 *
 * THE GOTCHA: this service dismisses toasts with `setTimeout`.
 *
 * In the OLD Angular (Zone.js), `setTimeout` was monkey-patched. Zone.js knew
 * your callback ran and triggered change detection over the whole component
 * tree afterwards. That is why old Angular "just worked" with async code — and
 * also why it was wasteful.
 *
 * This app is ZONELESS, the default since v22. Nothing is monkey-patched.
 * Angular finds out about changes because a SIGNAL WAS WRITTEN.
 *
 * So this works:
 *     setTimeout(() => this._toasts.update(list => …));   // ✅ signal write
 *
 * And this would silently not update the UI:
 *     setTimeout(() => { this.toastArray.push(toast); });  // ❌ plain array
 *
 * That second one is THE classic zoneless bug, and it is completely silent —
 * no error, no warning, the data is correct in the debugger and the screen
 * just does not change. If you ever find yourself reaching for
 * `ChangeDetectorRef.detectChanges()` to "make it show up", stop: you have
 * state that is not in a signal. Fix that instead.
 *
 * See the `/learn` page, demo 1, for a live version of this bug.
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;

  private readonly _toasts = signal<readonly Toast[]>([]);
  readonly toasts = this._toasts.asReadonly();

  show(message: string, tone: ToastTone = 'info', durationMs = 4500): void {
    const id = this.nextId++;

    // Immutable update. Signals compare by reference — `push` would mutate the
    // same array, the reference would be unchanged, and nothing would re-render.
    this._toasts.update((list) => [...list, { id, message, tone }]);

    setTimeout(() => this.dismiss(id), durationMs);
  }

  dismiss(id: number): void {
    this._toasts.update((list) => list.filter((t) => t.id !== id));
  }
}
