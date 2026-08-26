import { Lesson } from '../../core/learning/lesson';

export const CART_LESSON: Lesson = {
  id: 'cart',
  title: 'Shared state without Redux, Context, or prop drilling',
  summary:
    'The cart badge in the header and this page read the same store, with no provider wrapping either of them. This is the screen where the "resist the Redux reflex" argument either lands or does not.',

  concepts: [
    {
      name: 'A signal service as the store',
      whatItIs:
        'An @Injectable class holding signals. providedIn: "root" makes it a tree-shakeable singleton that any component can inject.',
      whyAngularDoesThis:
        'Dependency injection already solves "one instance, available everywhere, swappable in tests" — which is most of what Redux was invented for. Adding a store library on top of DI duplicates machinery you already have. Climb the ladder only when you can write down why.',
      reactEquivalent: 'Zustand create(), a Redux slice, or a Context + useReducer pair',
      file: 'features/cart/data-access/cart-store.ts',
    },
    {
      name: 'Private write, public read',
      whatItIs:
        'private _items is a WritableSignal; the public `items` is its asReadonly() view. Only the store can mutate it.',
      whyAngularDoesThis:
        'It converts a code-review rule into a compile error. `cart.items.set([])` in a component does not compile, because Signal<T> has no set method. The "who changed this?" question stops existing.',
      reactEquivalent: 'Convention, plus hoping nobody destructures the setter out of the store',
      file: 'features/cart/data-access/cart-store.ts',
    },
    {
      name: 'computed() for everything derivable',
      whatItIs:
        'count, subtotal, isEmpty and the id lookup Map are all derived. None of them is stored.',
      whyAngularDoesThis:
        'Two pieces of state that must agree eventually will not. Deriving makes disagreement impossible. computed() is lazy and memoised, so deriving costs nothing until something reads it.',
      reactEquivalent: 'useMemo, or reselect selectors',
      file: 'features/cart/data-access/cart-store.ts',
    },
    {
      name: 'effect() for localStorage',
      whatItIs:
        'One effect writes the cart to localStorage whenever it changes. It has no dependency array — it tracks what it reads.',
      whyAngularDoesThis:
        'This is the sanctioned use of effect: synchronising to a system OUTSIDE Angular. Not deriving state (that is computed), not fetching (that is a resource). The team rule is that every effect carries a comment naming the external system it syncs to.',
      reactEquivalent: 'useEffect(() => localStorage.setItem(...), [items])',
      file: 'features/cart/data-access/cart-store.ts',
    },
    {
      name: 'FormValueControl, used standalone',
      whatItIs:
        'The quantity stepper here is bound with [(value)] two-way binding. The SAME component appears on the checkout page bound to a form field with [formField].',
      whyAngularDoesThis:
        'model() creates an input and a matching output, which satisfies both the two-way binding contract and the Signal Forms control contract. One component, two integration styles, and no ControlValueAccessor.',
      reactEquivalent: 'A controlled component ({ value, onChange }) plus <Controller> to use it in a form',
      file: 'shared/ui/quantity-stepper.ts',
    },
  ],

  comparison: {
    reactTitle: 'Sharing cart state between header and page',
    react: `// store.js
export const useCart = create((set, get) => ({
  items: [],
  add: (product) => set(s => ({
    items: [...s.items, toCartItem(product)],
  })),
  remove: (id) => set(s => ({
    items: s.items.filter(i => i.id !== id),
  })),
}));

// Any consumer can also call the setters:
const { items, add, remove } = useCart();

// Derived values need memoising per component:
const count = useMemo(
  () => items.reduce((n, i) => n + i.qty, 0),
  [items],
);`,

    angularTitle: 'The same store as an injectable class',
    angular: `@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly _items = signal<readonly CartItem[]>([]);
  readonly items = this._items.asReadonly();   // read-only to everyone else

  readonly count = computed(() =>
    this._items().reduce((n, i) => n + i.quantity, 0));

  add(product: Product, quantity = 1): void {
    this._items.update(items => [...items, toCartItem(product, quantity)]);
  }
}

// Any consumer, anywhere, no provider needed:
protected readonly cart = inject(CartStore);`,

    takeaway:
      'The derived count is defined once on the store instead of memoised in every component that needs it, and the write methods are the only way in. Neither the header nor this page is wrapped in a provider.',
  },

  gotchas: [
    {
      symptom: 'You add an item and the badge does not change.',
      cause:
        'The update mutated the existing array (push/splice/sort) instead of producing a new one. Signals compare by reference, so Angular sees no change. Nothing throws.',
      fix: 'Always return a new array or object from update(). Watch this fail live on the /learn page, demo 1.',
    },
    {
      symptom: 'A derived value is stale or disagrees with the source.',
      cause: 'It was stored as its own signal and kept in sync by hand, rather than computed.',
      fix: 'Delete the stored copy. Derive it.',
    },
    {
      symptom: 'You want to reset state when a user signs out, and reach for an effect.',
      cause:
        'Effects that write state are the React reflex. An effect reacting to auth changes and clearing the cart can loop if anything it writes is also read.',
      fix:
        'Have the sign-out method call cart.clear() directly. Explicit calls beat implicit reactions — they are greppable and they cannot loop.',
    },
    {
      symptom:
        'You put an expression like { a: x } or [1,2,3] directly in a template binding and performance degrades.',
      cause:
        'A new object or array is allocated on every change detection cycle, so pure pipes never hit their cache and child components with OnPush re-render every time.',
      fix:
        'Move it into a computed(). This page had that exact bug while being written — see the `lines` computed in cart-page.ts.',
    },
  ],

  questions: [
    {
      question: 'When do I actually need NgRx, then?',
      answer:
        'When you hit something this pattern genuinely cannot do: normalised entity collections with cross-referencing, devtools time-travel debugging as a working requirement, complex cross-cutting effects with cancellation semantics, or ten-plus engineers editing one slice of state where convention alone stops holding. NgRx SignalStore is the next rung and keeps the signal API. Reaching for it on day one because Redux was the habit is the mistake the migration guide is warning about.',
    },
    {
      question: 'How is this tested without a component?',
      answer:
        'Directly, which is the best part. `const store = TestBed.inject(CartStore); store.add(product); expect(store.count()).toBe(1);` — no rendering, no act(), no renderHook, no provider wrapper. Store services are pure and fast, so this repo tests them hard and tests presentational components lightly.',
    },
    {
      question: 'Does every component that injects CartStore re-render when the cart changes?',
      answer:
        'No. Change detection runs for components whose bindings read a signal that changed. If a component injects the store but its template only reads `count()`, changing an item name does not touch it. That fine granularity is why OnPush plus signals is the default now, and it is meaningfully better than Context, where every consumer re-renders when any part of the value changes.',
    },
    {
      question: 'Can I inject a store into another store?',
      answer:
        'Yes, and it is normal. Watch the direction though: a cycle (A injects B, B injects A) throws at runtime with NG0200. If you need two-way coordination, the usual fix is a third service both depend on, or having one expose a signal the other derives from.',
    },
    {
      question: 'Where does the cart persist, and why not in the service constructor?',
      answer:
        'It reads localStorage in the field initialiser and writes through an effect. Reading in the initialiser means the value is correct before anything can observe it; writing in an effect means every mutation path is covered without remembering to call save(). That is the shape to copy for any "mirror this state somewhere external" requirement.',
    },
  ],
};
