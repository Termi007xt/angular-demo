import { ChangeDetectionStrategy, Component, computed, effect, input, signal, untracked } from '@angular/core';

const SAFETY_CAP = 25;

/**
 * DEMO 3 — an effect that writes the state it reads.
 *
 * THE BUG: `effect(() => total.set(price() * qty() + total()))` reads `total`
 * and writes `total`. Writing it invalidates the effect, which re-runs, which
 * writes again. Forever.
 *
 * ⚠️ A REAL VERSION OF THIS WOULD FREEZE YOUR BROWSER. This demo has a hard
 * cap at 25 iterations so the page stays usable — but note that the cap is the
 * ONLY thing stopping it, and your production code will not have one.
 *
 * WHY REACT DEVELOPERS WRITE THIS: in React, `useEffect(() => setTotal(...),
 * [price, qty])` is completely normal, because the dependency array explicitly
 * excludes `total` and React only re-runs when the LISTED deps change. Angular
 * effects have no dependency array — they track everything they read — so the
 * same shape becomes a cycle.
 *
 * THE REAL FIX IS ALMOST NEVER "break the cycle". It is: this was never an
 * effect. A value derived from other values is a `computed()`.
 */
@Component({
  selector: 'app-effect-loop-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="controls">
      <label class="ctl">
        Price
        <input
          type="range"
          min="1"
          max="50"
          [value]="price()"
          (input)="setPrice($event)"
        />
        <span class="ctl__value">{{ price() }}</span>
      </label>

      <label class="ctl">
        Quantity
        <input
          type="range"
          min="1"
          max="10"
          [value]="quantity()"
          (input)="setQuantity($event)"
        />
        <span class="ctl__value">{{ quantity() }}</span>
      </label>
    </div>

    @if (broken()) {
      <p class="readout readout--bad">
        Total via effect: <strong>{{ brokenTotal() }}</strong>
        <span class="runs">effect ran {{ runs() }} times</span>
        @if (capped()) {
          <span class="warn">— stopped at the {{ cap }}-iteration safety cap. Without it this never ends.</span>
        }
      </p>
    } @else {
      <p class="readout readout--good">
        Total via computed: <strong>{{ goodTotal() }}</strong>
        <span class="runs">recomputed only when price or quantity changed</span>
      </p>
    }
  `,
  styles: `
    .controls { display: grid; gap: 0.5rem; margin-bottom: 0.8rem; }
    .ctl { display: grid; grid-template-columns: 5rem 1fr 2.5rem; gap: 0.6rem; align-items: center; font-size: 0.82rem; }
    .ctl__value { font-variant-numeric: tabular-nums; font-weight: 600; }
    .readout { margin: 0; font-size: 0.86rem; }
    .readout--bad strong { color: var(--danger-text); }
    .readout--good strong { color: var(--success); }
    .runs { display: block; font-size: 0.75rem; color: var(--muted); margin-top: 0.2rem; }
    .warn { color: var(--danger-text); font-weight: 600; }
  `,
})
export class EffectLoopDemo {
  readonly broken = input.required<boolean>();

  protected readonly cap = SAFETY_CAP;

  protected readonly price = signal(12);
  protected readonly quantity = signal(2);

  protected readonly brokenTotal = signal(0);
  protected readonly runs = signal(0);
  protected readonly capped = signal(false);

  /** ✅ The correct tool. Lazy, cached, and structurally incapable of looping. */
  protected readonly goodTotal = computed(() => this.price() * this.quantity());

  constructor() {
    /**
     * ❌ THE ANTI-PATTERN. This effect derives state, which is what
     * `computed()` is for.
     *
     * It reads `brokenTotal()` and then writes `brokenTotal`. Each write
     * schedules another run.
     *
     * `untracked()` around the guard is what keeps the safety cap itself from
     * becoming part of the dependency graph — reading `runs()` normally would
     * add yet another edge to the cycle. `untracked` is genuinely useful in
     * real code too: it is how you read a signal inside an effect WITHOUT
     * subscribing to it.
     */
    effect(() => {
      if (!this.broken()) {
        return;
      }

      /**
       * ⚠️ THESE TWO READS MUST COME BEFORE THE EARLY RETURN.
       *
       * A real bug found while building this demo, and a genuinely important
       * Angular subtlety:
       *
       *   AN EFFECT DEPENDS ONLY ON THE SIGNALS IT ACTUALLY READ DURING ITS
       *   MOST RECENT RUN.
       *
       * The first version checked the safety cap first and returned early.
       * On the run that hit the cap, the effect never reached `this.price()` —
       * so it stopped depending on price entirely, and moving the slider
       * afterwards did nothing. The effect was silently DEAD.
       *
       * React's dependency array cannot do this to you: it is evaluated every
       * render regardless of control flow. Automatic tracking is better in
       * almost every way, but this is the one place it is sharper — a
       * conditional read is a conditional subscription.
       *
       * Watch for it whenever an effect or computed has an early return, a
       * guard clause, or a short-circuiting `&&`.
       */
      const price = this.price();
      const quantity = this.quantity();

      const runsSoFar = untracked(() => this.runs());
      if (runsSoFar >= SAFETY_CAP) {
        untracked(() => this.capped.set(true));
        return;
      }

      // ← THE CYCLE. We read the signal we are about to write.
      const current = this.brokenTotal();

      this.runs.set(runsSoFar + 1);

      // Writing a DIFFERENT value is what closes the loop. (An early draft of
      // this demo wrote the same value every time, so the signal never
      // actually changed and the effect never re-ran — it looked fine and
      // demonstrated nothing. Signals only notify when the value differs,
      // which is also why this bug sometimes hides in real code.)
      this.brokenTotal.set(current + price * quantity);
    });
  }

  protected setPrice(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.price.set(Number(target.value));
      this.resetCounters();
    }
  }

  protected setQuantity(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.quantity.set(Number(target.value));
      this.resetCounters();
    }
  }

  private resetCounters(): void {
    this.runs.set(0);
    this.capped.set(false);
  }
}
