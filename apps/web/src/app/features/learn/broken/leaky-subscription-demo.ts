import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';

/**
 * A module-level registry of every subscription this demo has ever opened.
 *
 * Real leaks are invisible — that is the whole problem. This makes them
 * countable.
 */
const liveSubscriptions = { count: 0 };

/**
 * The child that leaks. Mounted and unmounted by the parent below.
 */
@Component({
  selector: 'app-ticker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="tick">tick {{ ticks() }}</span>`,
  styles: `.tick { font-size: 0.82rem; color: var(--muted); font-variant-numeric: tabular-nums; }`,
})
export class Ticker implements OnInit {
  readonly broken = input.required<boolean>();

  private readonly destroyRef = inject(DestroyRef);

  protected readonly ticks = signal(0);

  /**
   * ============================================================================
   * WHY THIS USES ngOnInit — the one case where it still earns its place
   * ============================================================================
   *
   * The first version of this component set up its subscription in the
   * CONSTRUCTOR, and the build failed:
   *
   *   NG8118: `broken` is a required `input` and does not have a value in
   *           this context.
   *
   * REQUIRED SIGNAL INPUTS ARE NOT READABLE IN THE CONSTRUCTOR. The class is
   * constructed first; inputs are set immediately afterwards. Angular catches
   * this at compile time rather than handing you `undefined` at runtime.
   *
   * This is the closest thing Angular has left to React's "props are not
   * available until the function runs" — and it is the honest answer to
   * "do I ever need ngOnInit?". Yes: when you must read a required input to
   * decide what to do ONCE, at startup.
   *
   * Most components never hit this, because a `computed` or an `httpResource`
   * that reads `this.id()` simply waits until it has a value. It is imperative
   * setup like this — opening a subscription, initialising a third-party
   * widget — that still needs the hook.
   *
   * What is still banned: an EMPTY ngOnInit, or one that only does work a
   * field initialiser could have done. `@angular-eslint`'s
   * no-empty-lifecycle-method rule enforces that half.
   */
  ngOnInit(): void {
    if (this.broken()) {
      /**
       * ❌ A manual subscribe with NO teardown.
       *
       * When this component is destroyed, the subscription keeps running. The
       * interval keeps firing, the callback keeps writing to a signal owned by
       * a component that no longer exists, and the whole component graph stays
       * reachable — so it is never garbage collected.
       *
       * Mount and unmount this a few times and watch the live count climb.
       * Nothing warns you. This is Angular's classic memory leak, and it is
       * the reason `.subscribe()` in a component is on the banned list.
       */
      liveSubscriptions.count++;

      // The returned Subscription is deliberately discarded. That IS the bug:
      // nothing holds it, so nothing can ever unsubscribe it.
      interval(1000).subscribe(() => {
        this.ticks.update((n) => n + 1);
      });
      return;
    }

    /**
     * ✅ `takeUntilDestroyed()` ties the subscription to this component's
     * lifetime. When the component is destroyed, the subscription completes.
     *
     * There is no ngOnDestroy, no `destroy$` Subject, no `takeUntil(this.destroy$)`,
     * and nothing to remember. `toSignal()` (used everywhere else in this app)
     * does the same thing implicitly.
     */
    liveSubscriptions.count++;
    interval(1000)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.ticks.update((n) => n + 1));

    this.destroyRef.onDestroy(() => {
      liveSubscriptions.count--;
    });
  }
}

/**
 * DEMO 7 — a subscription with no teardown.
 */
@Component({
  selector: 'app-leaky-subscription-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Ticker],
  template: `
    <p class="hint">
      Mount and unmount the ticker a few times. In <strong>Broken</strong> mode
      the live-subscription count only ever goes up — each destroyed component
      left its interval running.
    </p>

    <div class="row">
      <button type="button" class="btn btn--sm" (click)="toggle()">
        {{ mounted() ? 'Unmount ticker' : 'Mount ticker' }}
      </button>
      <button type="button" class="btn btn--ghost btn--sm" (click)="reset()">Reset count</button>
    </div>

    <div class="slot">
      @if (mounted()) {
        <app-ticker [broken]="broken()" />
      } @else {
        <span class="slot__empty">Ticker is unmounted.</span>
      }
    </div>

    <p class="readout">
      Subscriptions still alive: <strong [class.bad]="live() > 1">{{ live() }}</strong>
      @if (live() > 1) {
        <span class="warn">← leaked</span>
      }
    </p>
  `,
  styles: `
    .hint { margin: 0 0 0.7rem; font-size: 0.8rem; color: var(--muted); line-height: 1.55; }
    .row { display: flex; gap: 0.5rem; margin-bottom: 0.7rem; }
    .slot { min-height: 1.6rem; margin-bottom: 0.6rem; }
    .slot__empty { font-size: 0.8rem; color: var(--muted); font-style: italic; }
    .readout { margin: 0; font-size: 0.84rem; }
    .bad { color: var(--danger-text); }
    .warn { color: var(--danger-text); font-weight: 600; margin-left: 0.3rem; }
  `,
})
export class LeakySubscriptionDemo {
  readonly broken = input.required<boolean>();

  protected readonly mounted = signal(false);

  /**
   * Polls the plain counter twice a second.
   *
   * Same constraint as the signal inspector: the counter cannot be a signal,
   * because it is written from inside component constructors and destroy
   * hooks across a boundary we do not control here. Polling keeps the demo
   * simple. In real code, you would not need to observe this at all — you
   * would just not leak.
   */
  private readonly tick = toSignal(interval(500), { initialValue: 0 });

  protected readonly live = computed(() => {
    this.tick();
    return liveSubscriptions.count;
  });

  protected toggle(): void {
    this.mounted.update((v) => !v);
  }

  protected reset(): void {
    liveSubscriptions.count = this.mounted() ? 1 : 0;
  }
}
