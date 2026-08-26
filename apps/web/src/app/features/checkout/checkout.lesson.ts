import { Lesson } from '../../core/learning/lesson';

export const CHECKOUT_LESSON: Lesson = {
  id: 'checkout',
  title: 'Signal Forms: the model is the source of truth',
  summary:
    'Your data lives in a signal; form() wraps it in a tree of fields whose validity, errors and touched state are all signals. Cross-field rules react automatically, and a server 422 lands under the right input.',

  concepts: [
    {
      name: 'form()',
      whatItIs:
        'Wraps a WritableSignal holding your model into a field tree. Every node exposes value, valid, invalid, touched, dirty, errors and disabled as signals.',
      whyAngularDoesThis:
        'Inverting ownership — your data first, the form object second — means submitting is just reading model(), fully typed. Reactive Forms owned the value and handed it back loosely typed, which is why FormGroup.value was such a persistent source of any-leakage.',
      reactEquivalent: 'useForm({ defaultValues }) from react-hook-form',
      file: 'features/checkout/feature/checkout-page.ts',
    },
    {
      name: 'Import path: @angular/forms/signals',
      whatItIs:
        'Signal Forms live in a subpath. @angular/forms is the older surface — FormGroup, FormControl, ngModel.',
      whyAngularDoesThis:
        'The two APIs coexist deliberately so teams can migrate control by control rather than in one big rewrite. The cost is that the import path is the single most common first mistake, and that agents trained on older code reach for the wrong one by default.',
      reactEquivalent: 'Importing from react-hook-form vs formik — but in one package',
      file: 'features/checkout/feature/checkout-page.ts',
    },
    {
      name: 'Cross-field validation',
      whatItIs:
        'The postcode rule reads the country field via ctx.valueOf(path.address.country) and re-runs whenever it changes.',
      whyAngularDoesThis:
        'Validators are reactive functions, so their dependencies are discovered by reading, exactly like computed(). There is no trigger() call and no dependency list to maintain — change the country and the postcode error updates itself.',
      reactEquivalent: 'A zod .superRefine, or validate + getValues() plus a manual trigger() call',
      file: 'features/checkout/feature/checkout-page.ts',
    },
    {
      name: 'submit() and server errors',
      whatItIs:
        'submit(form, { action }) marks everything touched, blocks if client-side invalid, tracks submitting(), and — if action returns validation errors carrying a fieldTree — attaches each one to that field.',
      whyAngularDoesThis:
        'Server-side validation is the only validation that is real, so the framework gives it a first-class path back to individual inputs. Most apps end up dumping server errors into a toast because wiring them to fields is tedious; here it is the default route.',
      reactEquivalent: 'setError("email", { message }) for each key, by hand, after the catch',
      file: 'features/checkout/feature/checkout-page.ts',
    },
    {
      name: 'FormValueControl',
      whatItIs:
        'A custom control needs exactly one thing: a model() signal named value. No ControlValueAccessor, no NG_VALUE_ACCESSOR provider, no forwardRef.',
      whyAngularDoesThis:
        'ControlValueAccessor was four methods of ceremony to express "this component has a value that changes". model() already means that, so the contract collapsed to it. These controls also work inside old Reactive Forms, which is what makes bottom-up migration possible.',
      reactEquivalent: 'A controlled component plus <Controller> to bridge it into the form',
      file: 'shared/ui/quantity-stepper.ts',
    },
    {
      name: 'No FormArray',
      whatItIs:
        'Dynamic lists are plain arrays inside your model signal. Update the signal and the field tree follows.',
      whyAngularDoesThis:
        'FormArray existed because the form owned the data and needed its own container type. Once the model owns the data, an array is just an array — and an entire API surface disappears.',
      reactEquivalent: 'useFieldArray',
      file: 'features/checkout/model/checkout.ts',
    },
  ],

  comparison: {
    reactTitle: 'react-hook-form + zod',
    react: `const schema = z.object({
  customerName: z.string().min(2, 'Too short'),
  email: z.string().email(),
  address: z.object({
    postcode: z.string(),
    country: z.enum(['US','UK','DE']),
  }),
}).superRefine((v, ctx) => {
  if (!RULES[v.address.country].test(v.address.postcode)) {
    ctx.addIssue({ path: ['address','postcode'], message: '…' });
  }
});

const { register, handleSubmit, setError,
        formState: { errors, isSubmitting } } =
  useForm({ resolver: zodResolver(schema) });

const onSubmit = async (values) => {
  try { await api.create(values); }
  catch (e) {
    for (const [k, m] of Object.entries(e.fieldErrors)) {
      setError(k, { message: m });     // manual, per key
    }
  }
};`,

    angularTitle: 'Signal Forms',
    angular: `protected readonly model = signal<CheckoutModel>(EMPTY_CHECKOUT);

protected readonly checkoutForm = form(this.model, (path) => {
  required(path.customerName, { message: 'We need a name.' });
  minLength(path.customerName, 2);
  email(path.email);

  validate(path.address.postcode, (ctx) => {
    const rule = POSTCODE_RULES[ctx.valueOf(path.address.country)];
    return rule.pattern.test(ctx.value())
      ? null
      : { kind: 'postcodeForCountry', message: rule.hint };
  });

  disabled(path.giftMessage, (ctx) => !ctx.valueOf(path.giftWrap));
});

await submit(this.checkoutForm, {
  action: async () => {
    try { await this.orderApi.create(this.model(), items); return null; }
    catch (e) { return this.toFieldErrors(toAppError(e)); }
  },
});`,

    takeaway:
      'The validation rules and the disabled rule are declared over type-checked paths, so renaming a model field breaks the build instead of silently disabling a validator. And returning errors from the submit action is the supported way to route a 422 back to individual inputs.',
  },

  gotchas: [
    {
      symptom: 'Cannot find module "@angular/forms/signals" — or form is not exported.',
      cause: 'Imported from "@angular/forms" instead of the /signals subpath.',
      fix: 'import { form, required, email } from "@angular/forms/signals". This is the single most common first error with this API.',
    },
    {
      symptom: 'Every field shows a red error before the user has typed anything.',
      cause: 'The template renders errors() without checking touched() first.',
      fix: 'Guard with @if (field().touched()). Signal Forms tracks touched; deciding when to reveal errors is your policy, not the framework\'s.',
    },
    {
      symptom: 'The custom control does not update the form.',
      cause: 'Its value signal is not a model(), or is named something other than "value".',
      fix: 'The FormValueControl contract is exactly: readonly value = model.required<T>(). Write `implements FormValueControl<T>` so the compiler checks it.',
    },
    {
      symptom:
        'TS2416: property min in QuantityStepper is not assignable to base type FormValueControl.',
      cause:
        'FormValueControl declares optional min/max as Signal<number | undefined>, and the component declared them as Signal<number>.',
      fix:
        'Match the contract — input<number | undefined>(1) — and derive a non-null value internally. The reward is that a form field with min/max validators writes its bounds into the control automatically.',
    },
    {
      symptom: 'Server-side validation errors show as a toast rather than under the input.',
      cause: 'The submit action swallowed the error instead of returning it.',
      fix:
        'Return an array of { kind, message, fieldTree } from the action. Anything you cannot map to a field should still surface at form level — never drop it silently.',
    },
  ],

  questions: [
    {
      question: 'Should I migrate our existing Reactive Forms?',
      answer:
        'Not on a schedule. They coexist, and compatForm bridges them. The guidance is to switch on the NEXT NEW FORM you write, not to plan a forms migration sprint. Custom controls are the exception worth doing early: a FormValueControl works inside old Reactive Forms too, so rewriting controls bottom-up pays off immediately and carries no risk.',
    },
    {
      question: 'How do I prefill the form from an API response?',
      answer:
        'Set the model signal — `this.model.set(loaded)` — and the field tree follows. If the data arrives from a resource, linkedSignal is the cleaner bridge: source on the resource value, computation returning the mapped model. That gives you a form that refills itself when the loaded record changes, with no effect.',
    },
    {
      question: 'Why is the submit button not disabled when the form is invalid?',
      answer:
        'A deliberate UX choice on this screen. A disabled button that never explains itself is a common accessibility and usability failure — the user cannot tell what is wrong. Pressing submit runs submit(), which marks everything touched and reveals every message at once. You can absolutely bind [disabled]="checkoutForm().invalid()" if your design calls for it.',
    },
    {
      question: 'Where do I put async validation, like "is this email already registered"?',
      answer:
        'validateAsync() or validateHttp() from the same import. They integrate with the resource system, so debouncing and cancellation are handled, and pending() is a signal on the field. Do not hand-roll it in an effect.',
    },
    {
      question: 'The checkout chunk is nearly 300 kB in the dev build. Is Signal Forms heavy?',
      answer:
        'No — that is the unoptimised dev build. Run `npm run build` and the same chunk is 75.5 kB raw / 19.1 kB transferred. More importantly it is a LAZY chunk: the whole app ships 388 kB initial (110 kB transferred), and a visitor who never reaches checkout never downloads Signal Forms at all. That is what lazy-loading every feature route buys you, and the budgets in angular.json fail the build if the initial bundle ever crosses 800 kB. Always check production numbers before concluding something is heavy — dev builds are roughly 4x larger and are not evidence of anything.',
    },
  ],
};
