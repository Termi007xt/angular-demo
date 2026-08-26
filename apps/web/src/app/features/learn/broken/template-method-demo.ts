import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

/**
 * DEMO 4 — calling a method from the template.
 *
 * THE BUG: Angular cannot know whether a method's return value has changed, so
 * it must re-invoke it on every change detection cycle. In a list of 200 rows
 * with two such calls each, that is 400 function calls per cycle, forever.
 *
 * The counter below is incremented inside the method, so you can watch it
 * climb every time ANYTHING on this page causes a check — including typing in
 * an unrelated input.
 *
 * WHY THIS FEELS FINE COMING FROM REACT: in React, `{formatPrice(p)}` inside
 * JSX also re-runs on every render — but "every render" is a bounded, familiar
 * concept and you reach for useMemo when it matters. In Angular the equivalent
 * bound is "every change detection cycle", which is less visible, so the habit
 * is to eliminate the call entirely rather than to reason about frequency.
 */
@Component({
  selector: 'app-template-method-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="hint">
      Type in this box — it is deliberately unrelated to the value below.
      Every keystroke triggers a change detection cycle.
    </p>

    <input
      class="field__input"
      placeholder="Type here and watch the counter…"
      [value]="noise()"
      (input)="onNoise($event)"
    />

    <div class="grid">
      @if (broken()) {
        <p class="cell cell--bad">
          <span class="cell__label">Value from a method call</span>
          <strong>{{ formatTotal() }}</strong>
          <span class="cell__count">method invoked {{ methodCalls() }} times</span>
        </p>
      } @else {
        <p class="cell cell--good">
          <span class="cell__label">Value from a computed</span>
          <strong>{{ formattedTotal() }}</strong>
          <span class="cell__count">computed evaluated {{ computedEvaluations() }} times</span>
        </p>
      }
    </div>
  `,
  styles: `
    .hint { margin: 0 0 0.6rem; font-size: 0.8rem; color: var(--muted); line-height: 1.5; }
    .grid { margin-top: 0.8rem; }
    .cell { margin: 0; display: grid; gap: 0.15rem; }
    .cell__label { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.07em; color: var(--muted); font-weight: 700; }
    .cell strong { font-size: 1.1rem; }
    .cell--bad strong { color: var(--danger-text); }
    .cell--good strong { color: var(--success); }
    .cell__count { font-size: 0.76rem; color: var(--muted); }
  `,
})
export class TemplateMethodDemo {
  readonly broken = input.required<boolean>();

  protected readonly noise = signal('');
  private readonly amount = signal(4299);

  /**
   * Plain counters, not signals.
   *
   * They cannot be signals: incrementing a signal inside a `computed` throws
   * NG0600 (see core/learning/signal-inspector.ts for the full explanation).
   * These are read during the same cycle in which they are incremented, which
   * is good enough for a demo and would be unacceptable in real code.
   */
  private methodCallCount = 0;
  private computedEvaluationCount = 0;

  /** ❌ Called directly from the template. Re-runs on every check. */
  protected formatTotal(): string {
    this.methodCallCount++;
    return `$${(this.amount() / 100).toFixed(2)}`;
  }

  /** ✅ Evaluated once, then cached until `amount` changes. */
  protected readonly formattedTotal = computed(() => {
    this.computedEvaluationCount++;
    return `$${(this.amount() / 100).toFixed(2)}`;
  });

  /**
   * Yes — these two are themselves template method calls, the exact thing this
   * demo argues against.
   *
   * That is deliberate and unavoidable: they read a PLAIN counter that is not
   * a signal, so nothing would ever tell the template to re-read it. Being
   * re-invoked on every cycle is precisely what makes the number update.
   *
   * It is called out rather than hidden because "the rule has a narrow
   * exception, and here is what it looks like" is more useful than pretending
   * rules are absolute. The exception is: displaying non-reactive
   * instrumentation in a debug view. It is not a licence for product code.
   */
  protected methodCalls(): number {
    return this.methodCallCount;
  }

  protected computedEvaluations(): number {
    return this.computedEvaluationCount;
  }

  protected onNoise(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.noise.set(target.value);
    }
  }
}
