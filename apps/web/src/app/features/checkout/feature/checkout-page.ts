import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  FormField,
  ValidationError,
  disabled,
  email,
  form,
  minLength,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { describeError, toAppError } from '../../../core/error/app-error';
import { EmptyState } from '../../../shared/ui/empty-state';
import { ToastService } from '../../../shared/ui/toast-service';
import { MoneyPipe } from '../../../shared/util/money-pipe';
import { CartStore } from '../../cart/data-access/cart-store';
import { OrderApi } from '../../orders/data-access/order-api';
import { Order } from '../../orders/model/order';
import { COUNTRIES, CheckoutModel, EMPTY_CHECKOUT, POSTCODE_RULES } from '../model/checkout';

/**
 * ============================================================================
 * SIGNAL FORMS — the model is the source of truth
 * ============================================================================
 *
 * THE ONE-LINE SUMMARY: you hold your data in a `signal`, and `form()` wraps
 * it in a tree of fields whose value, validity, errors, touched and dirty
 * state are all signals.
 *
 * IMPORT PATH WARNING — the most common first mistake:
 *
 *     import { form } from '@angular/forms/signals';   ✅
 *     import { form } from '@angular/forms';           ❌ does not exist
 *
 * `@angular/forms` is the OLD package surface (FormGroup, FormControl,
 * ngModel). Signal Forms live in the `/signals` subpath. If an AI agent gives
 * you `FormBuilder` or `new FormGroup({...})`, it is writing against the
 * pre-v22 API — the same dated-training-data tell as `*ngIf`.
 *
 * ---------------------------------------------------------------------------
 * HOW THIS COMPARES TO WHAT YOU KNOW
 * ---------------------------------------------------------------------------
 *
 * react-hook-form:
 *     const { register, handleSubmit, formState: { errors } } = useForm({
 *       defaultValues: { customerName: '', email: '' },
 *       resolver: zodResolver(schema),
 *     });
 *     <input {...register('customerName')} />
 *     {errors.customerName && <p>{errors.customerName.message}</p>}
 *
 * Signal Forms:
 *     protected readonly model = signal<CheckoutModel>(EMPTY_CHECKOUT);
 *     protected readonly checkoutForm = form(this.model, (path) => {
 *       required(path.customerName, { message: '…' });
 *     });
 *     <input [formField]="checkoutForm.customerName" />
 *     @if (checkoutForm.customerName().touched()) { … errors() … }
 *
 * The shapes are close. Two real differences:
 *
 *   1. THERE IS NO FormArray, and there is no useFieldArray. A dynamic list is
 *      just an array in your model signal. Push to the signal and the field
 *      tree follows. This deletes an entire API surface.
 *
 *   2. Validation is declared as RULES OVER PATHS rather than as a schema
 *      object. `path.address.postcode` is type-checked against
 *      `CheckoutModel`, so a renamed field is a compile error rather than a
 *      validator that silently stops running.
 *
 * ---------------------------------------------------------------------------
 * WHAT TO ACTUALLY TRY ON THIS SCREEN
 * ---------------------------------------------------------------------------
 * Type a valid-looking US ZIP, then switch the country to United Kingdom. The
 * postcode error appears immediately, without you touching the postcode field.
 * That is a cross-field validator reading another field through `ctx.valueOf`,
 * and it re-runs because it is reactive — not because something told it to.
 */
@Component({
  selector: 'app-checkout-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormField, RouterLink, MoneyPipe, EmptyState],
  templateUrl: './checkout-page.html',
  styleUrl: './checkout-page.css',
})
export class CheckoutPage {
  private readonly orderApi = inject(OrderApi);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly cart = inject(CartStore);
  protected readonly countries = COUNTRIES;

  /** The data. This — not the form object — is the source of truth. */
  protected readonly model = signal<CheckoutModel>(EMPTY_CHECKOUT);

  /** Set once the order is placed, so the template can show a receipt. */
  protected readonly placedOrder = signal<Order | null>(null);

  /** A non-field error (network down, 500) that belongs to the form as a whole. */
  protected readonly formError = signal<string | null>(null);

  /**
   * The field tree.
   *
   * `path` is a TYPE-SAFE path proxy over CheckoutModel. `path.address.line1`
   * exists because the model has that shape; misspell it and the build fails.
   */
  protected readonly checkoutForm = form(this.model, (path) => {
    required(path.customerName, { message: 'We need a name for the order.' });
    minLength(path.customerName, 2, { message: 'That name looks too short.' });

    required(path.email, { message: 'We send the receipt here.' });
    email(path.email, { message: 'That does not look like an email address.' });

    required(path.address.line1, { message: 'A street address is required.' });
    required(path.address.city, { message: 'Which city?' });
    required(path.address.postcode, { message: 'A postcode is required.' });

    /**
     * A CROSS-FIELD VALIDATOR.
     *
     * `ctx.valueOf(path.address.country)` reads ANOTHER field from inside this
     * field's validator. Because the whole thing is reactive, changing the
     * country re-runs this rule immediately — the postcode error appears or
     * clears without the user touching the postcode input.
     *
     * In react-hook-form this is a Zod `.superRefine`, or a validate function
     * with `getValues()`, plus remembering to list the dependency in
     * `trigger()` or it will not re-validate. The dependency here is
     * discovered by the same signal tracking that powers everything else.
     */
    validate(path.address.postcode, (ctx) => {
      const postcode = ctx.value().trim();
      if (postcode === '') {
        return null; // `required` already covers the empty case.
      }

      const country = ctx.valueOf(path.address.country);
      const rule = POSTCODE_RULES[country];

      return rule.pattern.test(postcode)
        ? null
        : { kind: 'postcodeForCountry', message: rule.hint };
    });

    /**
     * `disabled()` takes a reactive predicate. The gift message input disables
     * itself when gift wrap is off — no `[disabled]` binding in the template,
     * no effect keeping them in sync.
     */
    disabled(path.giftMessage, (ctx) => !ctx.valueOf(path.giftWrap));

    /** Conditionally required: only when gift wrap is on. */
    validate(path.giftMessage, (ctx) => {
      const wanted = ctx.valueOf(path.giftWrap);
      if (!wanted) {
        return null;
      }
      return ctx.value().trim() === ''
        ? { kind: 'required', message: 'Add a short message for the gift card.' }
        : null;
    });
  });

  protected readonly isEmpty = this.cart.isEmpty;
  protected readonly submitting = computed(() => this.checkoutForm().submitting());

  /**
   * Whether to show the "fix these first" banner.
   *
   * Note `errorSummary()` on the ROOT field — it aggregates errors from the
   * whole tree, so you do not have to walk it yourself.
   */
  protected readonly summaryErrors = computed(() => this.checkoutForm().errorSummary());

  /**
   * ==========================================================================
   * Submitting — and mapping the server's 422 back onto individual fields
   * ==========================================================================
   *
   * `submit(form, { action })` does three things for you:
   *   1. marks every field touched, so validation messages become visible
   *   2. refuses to run `action` if the form is client-side invalid
   *   3. sets `submitting()` to true while `action` is in flight
   *
   * The clever part is the RETURN VALUE. If `action` returns validation errors
   * carrying a `fieldTree`, Angular attaches each one to that field. That is
   * how a server-side 422 becomes an inline message under the right input —
   * with no manual `setError` calls and no separate serverErrors state.
   *
   * TRY IT: place an order with an `@example.com` email address. It passes
   * every client-side rule — it is a valid address — but the server rejects
   * it with a 422 naming the `email` field, because "is this a deliverable
   * domain" is policy the client does not have. Watch the message appear
   * under the email input rather than in a toast.
   */
  protected async placeOrder(): Promise<void> {
    this.formError.set(null);

    await submit(this.checkoutForm, {
      action: async () => {
        try {
          const order = await this.orderApi.create(this.model(), this.cart.items());
          this.cart.clear();
          this.placedOrder.set(order);
          this.toasts.show(`Order ${order.reference} placed`, 'success');
          return null; // null = success
        } catch (error: unknown) {
          const appError = toAppError(error);

          if (appError.kind === 'validation') {
            return this.toFieldErrors(appError.fieldErrors);
          }

          // Not a field problem — show it at form level.
          this.formError.set(describeError(appError));
          return null;
        }
      },
    });
  }

  /**
   * Translate the server's field paths into errors bound to field nodes.
   *
   * The server sends keys like `"customerName"` and `"address.postcode"`.
   * Those strings are part of the API CONTRACT, so this switch is the agreed
   * translation point. If the backend adds a field, this is the one place to
   * update — and an unmapped key still surfaces at form level rather than
   * vanishing, which is the failure mode that matters.
   */
  private toFieldErrors(
    fieldErrors: Readonly<Record<string, string>>,
  ): ValidationError.WithOptionalFieldTree[] {
    const errors: ValidationError.WithOptionalFieldTree[] = [];
    const unmapped: string[] = [];

    for (const [key, message] of Object.entries(fieldErrors)) {
      switch (key) {
        case 'customerName':
          errors.push({ kind: 'server', message, fieldTree: this.checkoutForm.customerName });
          break;
        case 'email':
          errors.push({ kind: 'server', message, fieldTree: this.checkoutForm.email });
          break;
        case 'address.line1':
          errors.push({ kind: 'server', message, fieldTree: this.checkoutForm.address.line1 });
          break;
        case 'address.city':
          errors.push({ kind: 'server', message, fieldTree: this.checkoutForm.address.city });
          break;
        case 'address.postcode':
          errors.push({
            kind: 'server',
            message,
            fieldTree: this.checkoutForm.address.postcode,
          });
          break;
        default:
          unmapped.push(message);
          break;
      }
    }

    if (unmapped.length > 0) {
      this.formError.set(unmapped.join(' '));
    }

    return errors;
  }

  protected startAgain(): void {
    this.placedOrder.set(null);
    this.model.set(EMPTY_CHECKOUT);
    void this.router.navigate(['/']);
  }
}
