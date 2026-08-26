import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

/**
 * DEMO 1 — mutating an array in place.
 *
 * THE BUG: `items().push(x)` changes the array's CONTENTS but not its
 * REFERENCE. Signals compare by reference (`Object.is`), so Angular concludes
 * nothing changed and schedules no update. No error, no warning.
 *
 * ---------------------------------------------------------------------------
 * HOW TO RUN THIS DEMO — the second button is the important one
 * ---------------------------------------------------------------------------
 *   1. Press "Add a roast" three times.  → In Broken mode, NOTHING HAPPENS.
 *   2. Press "Change an unrelated signal". → All three appear at once.
 *
 * Step 2 is the real lesson. That button touches a counter this list does not
 * use. But writing ANY signal schedules change detection, the template
 * re-reads `roasts()`, and the mutated array finally renders.
 *
 * THAT IS WHY THIS BUG IS SO SLIPPERY IN PRODUCTION. Your app is full of other
 * state changing all the time, so a mutated array usually appears — just late,
 * or only after an unrelated click. You get a bug report saying "the list
 * sometimes doesn't update", which is nearly impossible to reproduce.
 *
 * (The first version of this demo had exactly this problem: it updated a
 * counter signal in the same click handler, which flushed the mutation
 * immediately and made the broken mode look like it worked.)
 */
@Component({
  selector: 'app-mutation-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      <button type="button" class="btn btn--sm" (click)="add()">
        Add a roast (arrives in 600ms)
      </button>
      <button type="button" class="btn btn--ghost btn--sm" (click)="nudge()">
        Change an unrelated signal
      </button>
      <button type="button" class="btn btn--ghost btn--sm" (click)="reset()">Reset</button>
    </div>

    <ul class="list">
      @for (item of roasts(); track item) {
        <li>{{ item }}</li>
      } @empty {
        <li class="muted">Nothing yet.</li>
      }
    </ul>

    <p class="readout">
      Times you pressed Add: <strong>{{ addPresses() }}</strong>
      · Rows on screen: <strong>{{ roasts().length }}</strong>
      · Unrelated counter: <strong>{{ unrelated() }}</strong>
    </p>

    @if (broken()) {
      <p class="note">
        Broken mode mutates the array with <code>push()</code> from a timer and
        writes no signal at all. Press Add a few times, wait, then press the
        middle button — everything appears at once.
      </p>
    }
  `,
  styles: `
    .row { display: flex; gap: 0.5rem; margin-bottom: 0.7rem; flex-wrap: wrap; }
    .list { margin: 0 0 0.7rem; padding-left: 1.1rem; font-size: 0.86rem; }
    .muted { color: var(--muted); font-style: italic; list-style: none; margin-left: -1.1rem; }
    .readout { margin: 0; font-size: 0.8rem; color: var(--muted); }
    .readout strong { color: var(--text); font-variant-numeric: tabular-nums; }
    .note { margin: 0.5rem 0 0; font-size: 0.78rem; color: var(--muted); line-height: 1.5; }
  `,
})
export class MutationDemo {
  readonly broken = input.required<boolean>();

  private nextIndex = 0;
  private readonly names = ['Ethiopia Guji', 'Colombia Huila', 'Kenya Nyeri', 'Brazil Cerrado'];

  protected readonly roasts = signal<readonly string[]>(['Ethiopia Guji']);

  /**
   * A counter this list does not read, incremented by the middle button.
   * Its only job is to prove that ANY signal write flushes the stale DOM.
   */
  protected readonly unrelated = signal(0);

  /**
   * Deliberately NOT a signal.
   *
   * If it were, incrementing it inside `add()` would itself trigger change
   * detection and hide the bug — which is precisely the mistake the first
   * version of this file made. It is rendered as text, so it only appears to
   * update when something else causes a re-render. In broken mode you will see
   * it stay stale too, which is the same lesson twice.
   */
  private addPressCount = 0;

  protected addPresses(): number {
    return this.addPressCount;
  }

  /**
   * The roast "arrives" 600ms later, from a timer.
   *
   * ⚠️ WHY THE DELAY IS ESSENTIAL — a real correction made while building this.
   *
   * The first version mutated the array directly inside the click handler, and
   * the bug did not reproduce: the list updated correctly every time.
   *
   * The reason is that Angular's own event bindings notify the scheduler. A
   * `(click)` handler marks the view dirty REGARDLESS of what the handler
   * does, so change detection ran, the template re-read `roasts()`, and the
   * mutated array rendered — hiding the bug completely.
   *
   * Moving the mutation into a `setTimeout` removes that cover. Nothing tells
   * Angular anything, so nothing updates. And this is the realistic case
   * anyway: data usually arrives from a timer, a websocket, or a promise —
   * not from the click itself.
   *
   * This is also the canonical ZONELESS lesson. Under the old Zone.js model,
   * setTimeout was monkey-patched and would have triggered change detection on
   * its own, masking the bug again. Zoneless means the only thing that tells
   * Angular something happened is a SIGNAL WRITE.
   */
  protected add(): void {
    this.addPressCount++;
    this.nextIndex = (this.nextIndex + 1) % this.names.length;
    const name = `${this.names[this.nextIndex] ?? 'House blend'} #${this.addPressCount}`;

    setTimeout(() => this.deliver(name), 600);
  }

  private deliver(name: string): void {
    if (this.broken()) {
      /**
       * ❌ THE BUG.
       *
       * We reach into the current value and mutate it. The signal still holds
       * the SAME array object, so `Object.is(previous, current)` is true and
       * Angular schedules nothing.
       *
       * The cast is required because the signal's type is
       * `readonly string[]` — TypeScript is already telling us this is wrong,
       * and we are overriding it deliberately. In a JavaScript codebase there
       * would be no warning at all, which is how this ships.
       */
      (this.roasts() as string[]).push(name);
      return;
    }

    /** ✅ THE FIX. A new array is a new reference, so the signal notifies. */
    this.roasts.update((items) => [...items, name]);
  }

  /** Touches a signal the list does not use, forcing change detection. */
  protected nudge(): void {
    this.unrelated.update((n) => n + 1);
  }

  protected reset(): void {
    this.addPressCount = 0;
    this.roasts.set(['Ethiopia Guji']);
    this.unrelated.set(0);
  }
}
