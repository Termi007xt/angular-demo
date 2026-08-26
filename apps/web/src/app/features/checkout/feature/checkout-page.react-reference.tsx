// @ts-nocheck
/**
 * ============================================================================
 * REACT REFERENCE — checkout with react-hook-form + zod
 * ============================================================================
 *
 * Compare with `checkout-page.ts`. This is the closest React equivalent, and
 * it is a GOOD library — react-hook-form is genuinely excellent. The point of
 * this file is not that React forms are bad; it is to show what moved into the
 * framework and what that changes.
 *
 * FOUR THINGS TO COMPARE:
 *
 *   1. VALIDATION LOCATION. Here it lives in a zod schema — a separate object
 *      describing the shape again. In Signal Forms the rules are declared
 *      against type-checked PATHS into the model you already have
 *      (`path.address.postcode`), so there is one shape, not two.
 *
 *   2. CROSS-FIELD RULES. `superRefine` works, but re-validation depends on
 *      react-hook-form's `mode` and often needs an explicit `trigger()`.
 *      The Angular validator reads `ctx.valueOf(path.address.country)` and
 *      re-runs automatically, because it is reactive like everything else.
 *
 *   3. SERVER ERRORS. Look at the loop calling `setError` per key below.
 *      In Angular, returning errors from the `submit` action attaches them —
 *      it is the supported path rather than a manual one.
 *
 *   4. THE CUSTOM CONTROL. `<Controller>` exists to bridge a controlled
 *      component into the form. Signal Forms has no equivalent because
 *      `model()` already satisfies the contract.
 */

import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useState } from 'react';
import { useCart } from '../../cart/data-access/useCart';
import { QuantityStepper } from '../../../shared/ui/QuantityStepper';

const POSTCODE_RULES = {
  US: { pattern: /^\d{5}(-\d{4})?$/, hint: 'US ZIP codes are 5 digits, optionally +4.' },
  UK: { pattern: /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i, hint: 'UK postcodes look like SW1A 1AA.' },
  DE: { pattern: /^\d{5}$/, hint: 'German postal codes are 5 digits.' },
};

// The shape, described a second time. It must stay in sync with the
// CheckoutModel TypeScript interface by hand — or you infer the interface from
// the schema with z.infer, which inverts the dependency and makes your domain
// type a function of your validation library.
const schema = z
  .object({
    customerName: z.string().min(2, 'That name looks too short.'),
    email: z.string().email('That does not look like an email address.'),
    address: z.object({
      line1: z.string().min(1, 'A street address is required.'),
      city: z.string().min(1, 'Which city?'),
      postcode: z.string().min(1, 'A postcode is required.'),
      country: z.enum(['US', 'UK', 'DE']),
    }),
    giftWrap: z.boolean(),
    giftMessage: z.string(),
  })
  .superRefine((value, ctx) => {
    const rule = POSTCODE_RULES[value.address.country];
    if (value.address.postcode && !rule.pattern.test(value.address.postcode.trim())) {
      ctx.addIssue({
        path: ['address', 'postcode'],   // a string path — not type-checked
        message: rule.hint,
        code: z.ZodIssueCode.custom,
      });
    }
    if (value.giftWrap && value.giftMessage.trim() === '') {
      ctx.addIssue({
        path: ['giftMessage'],
        message: 'Add a short message for the gift card.',
        code: z.ZodIssueCode.custom,
      });
    }
  });

export function CheckoutPage() {
  const cart = useCart();
  const [placedOrder, setPlacedOrder] = useState(null);
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    control,
    setError,
    watch,
    formState: { errors, isSubmitting, touchedFields },
  } = useForm({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      customerName: '',
      email: '',
      address: { line1: '', city: '', postcode: '', country: 'US' },
      giftWrap: false,
      giftMessage: '',
    },
  });

  // To disable the gift message when gift wrap is off, you WATCH a field and
  // wire the disabled attribute yourself. Angular declares it once in the
  // schema — `disabled(path.giftMessage, ctx => !ctx.valueOf(path.giftWrap))`
  // — and [formField] applies it.
  const giftWrap = watch('giftWrap');

  const onSubmit = async (values) => {
    setFormError(null);
    try {
      const order = await createOrder(values, cart.items);
      cart.clear();
      setPlacedOrder(order);
    } catch (e) {
      if (e.status === 422) {
        // Manual routing of server errors, key by key. Every new field the
        // backend can reject needs another line here — and if a key does not
        // match a field name exactly, the message silently disappears.
        for (const [key, message] of Object.entries(e.fieldErrors)) {
          setError(key, { type: 'server', message });
        }
        return;
      }
      setFormError('We could not place this order.');
    }
  };

  if (placedOrder) {
    return <Receipt order={placedOrder} />;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <fieldset>
        <legend>Contact</legend>

        <label htmlFor="customerName">Name</label>
        <input id="customerName" {...register('customerName')} autoComplete="name" />
        {touchedFields.customerName && errors.customerName && (
          <p className="error">{errors.customerName.message}</p>
        )}

        <label htmlFor="email">Email</label>
        <input id="email" type="email" {...register('email')} autoComplete="email" />
        {touchedFields.email && errors.email && <p className="error">{errors.email.message}</p>}
      </fieldset>

      <fieldset>
        <legend>Delivery address</legend>

        <input {...register('address.line1')} placeholder="Street address" />
        {errors.address?.line1 && <p className="error">{errors.address.line1.message}</p>}

        <input {...register('address.city')} placeholder="City" />
        {errors.address?.city && <p className="error">{errors.address.city.message}</p>}

        <select {...register('address.country')}>
          <option value="US">United States</option>
          <option value="UK">United Kingdom</option>
          <option value="DE">Germany</option>
        </select>

        <input {...register('address.postcode')} placeholder="Postcode" />
        {/* Optional chaining all the way down, because `errors` is a nested
            partial shape. The Angular equivalent is
            `checkoutForm.address.postcode().errors()` — always present,
            always an array. */}
        {errors.address?.postcode && <p className="error">{errors.address.postcode.message}</p>}
      </fieldset>

      <fieldset>
        <legend>Gift options</legend>

        <label>
          <input type="checkbox" {...register('giftWrap')} />
          Gift wrap this order (+$5.00)
        </label>

        <input {...register('giftMessage')} disabled={!giftWrap} />
        {errors.giftMessage && <p className="error">{errors.giftMessage.message}</p>}
      </fieldset>

      {/* A custom control needs <Controller> to bridge it into the form.
          Signal Forms needs nothing: <app-quantity-stepper [formField]="…" />
          works because the component exposes a model() named `value`. */}
      <Controller
        control={control}
        name="quantity"
        render={({ field: { value, onChange } }) => (
          <QuantityStepper value={value} onChange={onChange} />
        )}
      />

      {formError && <p className="error" role="alert">{formError}</p>}

      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Placing order…' : 'Place order'}
      </button>
    </form>
  );
}
