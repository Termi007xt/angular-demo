import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

interface BadgeConfig {
  readonly tone: string;
  readonly label: string;
}

/**
 * The child. `OnPush` means: only re-check me when an input REFERENCE changes,
 * an event fires inside me, or a signal I read changes.
 *
 * The render counter increments every time this template is evaluated.
 */
@Component({
  selector: 'app-onpush-child',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="badge">
      <span class="badge__name">{{ name() }}</span>
      <em class="badge__count">{{ renders() }} renders</em>
    </span>
  `,
  styles: `
    .badge {
      display: inline-flex; align-items: center; gap: 0.4rem;
      padding: 0.25rem 0.6rem; border-radius: 999px;
      background: var(--accent-soft); font-size: 0.78rem;
    }
    .badge__name { font-weight: 600; }
    .badge__count { font-style: normal; font-size: 0.72rem; color: var(--muted); font-variant-numeric: tabular-nums; }
  `,
})
export class OnPushChild {
  readonly name = input.required<string>();
  readonly config = input.required<BadgeConfig>();

  private renderCount = 0;

  protected renders(): number {
    return ++this.renderCount;
  }
}

/**
 * ============================================================================
 * DEMO 5 — object identity in bindings, and a correction to received wisdom
 * ============================================================================
 *
 * ⚠️ THIS DEMO CORRECTS A CLAIM YOU WILL SEE EVERYWHERE, including in §9.7 of
 * this team's own migration guide, which says:
 *
 *     "Creating objects/arrays inline in bindings. `[config]="{ a: 1 }"`
 *      allocates a new object on every check and defeats OnPush on the child."
 *
 * That is TRUE of Angular templates in general, but NOT of a literal whose
 * contents are all constant. Angular's template compiler treats a fully static
 * object or array literal as a CONSTANT and creates it once. Even a literal
 * containing dynamic parts is wrapped in `pureFunction1..N`, which memoises on
 * the argument values — so if the parts are unchanged, you get the same
 * reference back.
 *
 * Run the experiment below and read the counters. What actually breaks OnPush
 * is a METHOD CALL that returns a fresh object, because Angular cannot know
 * that `makeConfig()` is pure and must re-invoke it on every check.
 *
 * WHY THIS MATTERS BEYOND THE TRIVIA: it is a worked example of verifying a
 * rule instead of repeating it. Plenty of Angular advice online is folklore,
 * or was true three versions ago. The counters here are the evidence.
 *
 * THE PRACTICAL RULE, restated accurately:
 *   ✅ `[config]="{ tone: 'ok' }"`      — fine, hoisted to a constant
 *   ✅ `[config]="{ tone: tone() }"`    — fine, memoised on the argument
 *   ❌ `[config]="makeConfig()"`        — new object every check
 *   ✅ `[config]="stableConfig()"`      — computed, cached properly
 *
 * REACT PARALLEL: `React.memo` has exactly the same failure with
 * `makeConfig()` inline in JSX — and React has NO equivalent of Angular's
 * literal hoisting, so there an inline object literal really does break memo
 * every time. This is one of the rare cases where Angular's compiled template
 * is doing more for you than JSX does.
 */
@Component({
  selector: 'app-inline-object-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OnPushChild],
  template: `
    <p class="hint">
      Type below to trigger change detection. None of the children's DATA ever
      changes — watch which render counters move.
    </p>

    <input
      class="field__input"
      placeholder="Type here…"
      [value]="noise()"
      (input)="onNoise($event)"
    />

    <div class="out">
      @if (broken()) {
        <!-- A: fully static literal — compiled to a constant, created once. -->
        <app-onpush-child name="static literal" [config]="{ tone: 'ok', label: 'Fresh roast' }" />

        <!-- B: literal with a dynamic part — memoised on that part's value. -->
        <app-onpush-child name="literal + signal" [config]="{ tone: 'ok', label: label() }" />

        <!-- C: a METHOD CALL. Angular cannot memoise this, so it re-invokes
             it every check and gets a brand-new object every time. -->
        <app-onpush-child name="method call" [config]="makeConfig()" />
      } @else {
        <!-- The fix: a computed. Evaluated once, cached, stable reference. -->
        <app-onpush-child name="computed" [config]="stableConfig()" />
      }
    </div>

    @if (broken()) {
      <p class="verdict">
        Only <strong>method call</strong> should climb. If you expected all
        three to, that is the folklore this demo exists to correct.
      </p>
    }
  `,
  styles: `
    .hint { margin: 0 0 0.6rem; font-size: 0.8rem; color: var(--muted); line-height: 1.5; }
    .out { margin-top: 0.8rem; display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .verdict { margin: 0.7rem 0 0; font-size: 0.78rem; color: var(--muted); line-height: 1.5; }
  `,
})
export class InlineObjectDemo {
  readonly broken = input.required<boolean>();

  protected readonly noise = signal('');

  /** Never changes, so the literal in B stays memoised on a constant value. */
  protected readonly label = signal('Fresh roast');

  /**
   * ❌ A method returning a new object.
   *
   * Angular has no way to know this is pure or cheap, so it must call it on
   * every change detection cycle — and every call produces a new reference.
   */
  protected makeConfig(): BadgeConfig {
    return { tone: 'ok', label: 'Fresh roast' };
  }

  /** ✅ Evaluated once, cached. Stable reference forever. */
  protected readonly stableConfig = computed<BadgeConfig>(() => ({
    tone: 'ok',
    label: 'Fresh roast',
  }));

  protected onNoise(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.noise.set(target.value);
    }
  }
}
