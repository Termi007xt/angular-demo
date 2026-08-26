import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';

/**
 * ============================================================================
 * A CUSTOM FORM CONTROL — and how much boilerplate just disappeared
 * ============================================================================
 *
 * This component can be used in TWO ways, and that is the whole point:
 *
 *   1. Standalone, with two-way binding:
 *        <app-quantity-stepper [(value)]="quantity" />
 *
 *   2. Inside a Signal Form, bound to a field:
 *        <app-quantity-stepper [formField]="orderForm.quantity" />
 *
 * SAME COMPONENT. No wrapper, no adapter, no second implementation.
 *
 * ---------------------------------------------------------------------------
 * WHAT THIS USED TO COST — ControlValueAccessor
 * ---------------------------------------------------------------------------
 * In older Angular (and this is what most tutorials still show), integrating a
 * custom control with forms meant implementing `ControlValueAccessor`:
 *
 *   @Component({
 *     providers: [{
 *       provide: NG_VALUE_ACCESSOR,
 *       useExisting: forwardRef(() => QuantityStepper),   // circular-ref dance
 *       multi: true,
 *     }],
 *   })
 *   export class QuantityStepper implements ControlValueAccessor {
 *     private onChange = (_: number) => {};
 *     private onTouched = () => {};
 *     writeValue(value: number): void { … }
 *     registerOnChange(fn: (v: number) => void): void { this.onChange = fn; }
 *     registerOnTouched(fn: () => void): void { this.onTouched = fn; }
 *     setDisabledState(isDisabled: boolean): void { … }
 *   }
 *
 * Roughly thirty lines of ceremony, a forwardRef, and a multi-provider — per
 * control. Signal Forms replaces all of it with ONE requirement: expose a
 * `model()` signal named `value`. That is the entire `FormValueControl`
 * contract; everything else on it is optional.
 *
 * ---------------------------------------------------------------------------
 * THE REACT COMPARISON
 * ---------------------------------------------------------------------------
 *   function QuantityStepper({ value, onChange, disabled }) { … }
 *
 * React's version is genuinely simpler than old Angular's, because a
 * "controlled component" is just a value/onChange pair by convention, and
 * react-hook-form's <Controller> bridges the gap.
 *
 * Signal Forms brings Angular to roughly parity: `model()` IS a value/onChange
 * pair — it creates an input AND an output named `valueChange`, and
 * `[(value)]` is sugar for binding both. The difference from React is that the
 * SAME contract also works with the form system, so you do not need a
 * <Controller> wrapper to use it in a form.
 *
 * `implements FormValueControl<number>` is worth writing even though Angular
 * matches structurally: it makes the compiler tell you if you break the
 * contract, rather than the template silently failing to bind.
 */
@Component({
  selector: 'app-quantity-stepper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stepper" role="group" [attr.aria-label]="label()">
      <button
        type="button"
        class="stepper__btn"
        [disabled]="disabled() || value() <= lowerBound()"
        (click)="step(-1)"
        aria-label="Decrease"
      >
        −
      </button>

      <span class="stepper__value" aria-live="polite">{{ value() }}</span>

      <button
        type="button"
        class="stepper__btn"
        [disabled]="disabled() || value() >= upperBound()"
        (click)="step(1)"
        aria-label="Increase"
      >
        +
      </button>
    </div>
  `,
  styles: `
    .stepper {
      display: inline-flex;
      align-items: center;
      border: 1px solid var(--line);
      border-radius: 9px;
      overflow: hidden;
      background: var(--surface);
    }
    .stepper__btn {
      border: 0;
      background: none;
      padding: 0.3rem 0.6rem;
      font-size: 0.95rem;
      line-height: 1;
      cursor: pointer;
      color: var(--text);
    }
    .stepper__btn:hover:not(:disabled) { background: var(--accent-soft); }
    .stepper__btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .stepper__value {
      min-width: 2rem;
      text-align: center;
      font-variant-numeric: tabular-nums;
      font-weight: 600;
      font-size: 0.85rem;
    }
  `,
})
export class QuantityStepper implements FormValueControl<number> {
  /**
   * THE ENTIRE CONTRACT. A `model()` signal named `value`.
   *
   * `model()` = `input()` + `output()` in one. It creates:
   *   · an input  `value`
   *   · an output `valueChange`
   * so `[(value)]="x"` works, and so does `[formField]="form.quantity"`.
   */
  readonly value = model.required<number>();

  /**
   * `disabled` is an OPTIONAL part of the FormValueControl contract. When this
   * component is bound with `[formField]`, Angular writes the field's disabled
   * state into it automatically. When used standalone, the parent sets it.
   */
  readonly disabled = input(false);

  /**
   * `min` and `max` are ALSO part of the optional FormValueControl contract,
   * and their declared type there is `Signal<number | undefined>`.
   *
   * A real compiler error while writing this file:
   *
   *   TS2416: Property 'min' in type 'QuantityStepper' is not assignable to
   *           the same property in base type 'FormValueControl<number>'.
   *           Type 'InputSignal<number>' is not assignable to type
   *           'InputSignal<number | undefined>'.
   *
   * The lazy fix is to rename these to `minValue`/`maxValue` and sidestep the
   * contract. The RIGHT fix is to match it — because when this component is
   * bound with `[formField]` to a field that has `min()`/`max()` validators,
   * Angular writes those bounds INTO these inputs for you. Honour the contract
   * and the control automatically respects the form's own validation limits;
   * rename around it and you have to duplicate them by hand.
   *
   * The price is that they are now nullable, so the component derives
   * non-null working values below.
   */
  readonly min = input<number | undefined>(1);
  readonly max = input<number | undefined>(99);

  readonly label = input('Quantity');

  protected readonly lowerBound = computed(() => this.min() ?? 1);
  protected readonly upperBound = computed(() => this.max() ?? 99);

  protected step(delta: number): void {
    const next = this.value() + delta;
    // Clamp, then write. `model()` signals are writable from inside the
    // component — that is what makes two-way binding work.
    this.value.set(Math.max(this.lowerBound(), Math.min(this.upperBound(), next)));
  }
}
