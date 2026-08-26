import { Lesson } from '../../core/learning/lesson';

export const LEARN_LESSON: Lesson = {
  id: 'learn',
  title: 'Eight silent bugs, and how to review for them',
  summary:
    'Every bug on this page compiles, passes lint, and would pass a typical test suite. That is what makes them the ones that reach production — and the ones an AI agent will write unless you tell it not to.',

  concepts: [
    {
      name: 'Reference equality',
      whatItIs:
        'Signals notify when the new value is not Object.is-equal to the old one. Mutating an object or array leaves the reference identical.',
      whyAngularDoesThis:
        'Reference comparison is O(1). Deep comparison on every write would make fine-grained reactivity too expensive to be the default. The price is that immutability stops being a style preference and becomes a correctness requirement.',
      reactEquivalent: 'The identical rule for useState — with a more forgiving failure mode',
      file: 'features/learn/broken/mutation-demo.ts',
    },
    {
      name: 'track is identity, not a hint',
      whatItIs:
        'The track expression tells Angular which DOM node belongs to which item. Angular refuses to compile a @for without one.',
      whyAngularDoesThis:
        'There is no virtual DOM to fall back on. Angular writes to real nodes, so if identity is wrong the wrong node is reused and everything the DOM owns — focus, selection, scroll, uncontrolled input values — follows the position instead of the item.',
      reactEquivalent: 'key — same semantics, but only a console warning when missing',
      file: 'features/learn/broken/track-demo.ts',
    },
    {
      name: 'Effects have no dependency array',
      whatItIs:
        'An effect tracks every signal it reads. Reading and writing the same signal is a cycle with no exit.',
      whyAngularDoesThis:
        'Automatic tracking removes the entire class of stale-dependency bugs that dependency arrays exist to prevent. The trade-off is that you can no longer exclude a dependency to break a cycle — which is a feature, because it forces the real question: should this be a computed?',
      reactEquivalent: 'useEffect with an explicit deps array that omits the written value',
      file: 'features/learn/broken/effect-loop-demo.ts',
    },
    {
      name: 'any is contagious',
      whatItIs:
        'One any at an API boundary disables type checking for every value derived from it, including template bindings.',
      whyAngularDoesThis:
        'strictTemplates can only check what it has types for. Against any there is nothing to check, so a misspelled property renders blank instead of failing the build.',
      reactEquivalent: 'The default state of a React + JavaScript codebase',
      file: 'features/learn/broken/any-boundary-demo.ts',
    },
  ],

  comparison: {
    reactTitle: 'The bug you would have shipped in React',
    react: `// All eight have React analogues. Two worth comparing directly:

// 1. Mutation — same rule, gentler failure
const [items, setItems] = useState([]);
items.push(next);          // wrong in React too...
setItems(items);           // ...but a sibling state change
                           // often re-renders anyway, so the bug
                           // is intermittent instead of total.

// 2. Derived state — the classic
const [lines, setLines] = useState([]);
const [count, setCount] = useState(0);   // a second source of truth
function add(l)    { setLines([...lines, l]); setCount(count + 1); }
function remove()  { setLines(lines.slice(0, -1)); }  // forgot count`,

    angularTitle: 'The same bugs, and the primitives that remove them',
    angular: `// 1. Mutation — deterministic failure, so you find it immediately
this._items.update(items => [...items, next]);

// 2. Derived state — impossible to desynchronise
private readonly _lines = signal<readonly Line[]>([]);
readonly lines = this._lines.asReadonly();
readonly count = computed(() =>
  this._lines().reduce((n, l) => n + l.qty, 0));

// There is no second setter to forget, because there is
// no second piece of state.`,

    takeaway:
      'Angular does not prevent these bugs — it makes several of them fail deterministically rather than intermittently, and it removes the opportunity for two of them entirely. Determinism is the underrated half: an intermittent bug is far more expensive than a total one.',
  },

  gotchas: [
    {
      symptom: 'A test passes but the bug is still there.',
      cause:
        'Seven of the eight demos on this page would pass a component test that asserts on state rather than on rendered output. The mutation bug in particular: the array IS correct, only the DOM is stale.',
      fix:
        'Assert on what the user sees. Testing Library for Angular pushes you toward this by making queries go through the DOM — which is the reason this repo uses it rather than poking at component instances.',
    },
    {
      symptom: 'An AI agent produced code with three of these bugs in it.',
      cause:
        'Training data skews heavily toward Angular 8–14 and toward React idioms. Neither corpus contains the signals-era rules, so the model reaches for whatever is most common.',
      fix:
        'Give the agent the constraints up front. docs/agent-rules/CLAUDE.md encodes them, and the lint config makes several machine-checkable so the agent can self-correct.',
    },
    {
      symptom: 'Change detection settles differently in dev and production.',
      cause:
        'Dev mode runs an extra verification pass to catch expressions that change after being checked. Production does not.',
      fix:
        'Never dismiss an NG0100 as "only in dev". It is a real bug that dev mode was kind enough to surface.',
    },
  ],

  questions: [
    {
      question: 'If these are so common, why does Angular not just warn?',
      answer:
        'For most of them it genuinely cannot. Mutating an array is legal JavaScript, and the framework never sees it happen. Calling a method from a template is legal and sometimes correct. The framework can only enforce what is decidable at compile time — which is exactly why track IS enforced, and why extendedDiagnostics is set to error in this repo: everything the compiler can catch, we make it catch.',
    },
    {
      question: 'Which of these should I put in our PR checklist?',
      answer:
        'All eight, but weight them. In review order of value: any at a boundary (it unchecks whole features), effect() that derives or fetches (it loops or double-fetches), track $index (visible damage), and stored-instead-of-derived state (drifts weeks later). The other four are cheaper to catch and cheaper to fix.',
    },
    {
      question: 'Can lint catch any of these?',
      answer:
        'Partly. no-explicit-any catches demo 6. @angular-eslint has rules for empty lifecycle methods and a few template issues. The rest — mutation, effect cycles, inline object literals, duplicated derived state — are semantic and need human review or a targeted test. That asymmetry is worth knowing: it tells you which review comments you can automate away and which ones you will always have to make yourself.',
    },
  ],
};
