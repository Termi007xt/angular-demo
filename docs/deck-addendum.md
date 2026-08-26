# Deck addendum — six slides to add

**The `.pptx` was not modified.** Editing a designed 38-slide deck
programmatically tends to wreck its layout, and repairing that costs more than
pasting six slides. This file is the content, written to match the existing
deck's structure (an eyebrow, a headline, a body, and a footer label).

**Suggested placement:** after slide 30 ("What to build instead") and before
slide 31 (the production checklist). The deck currently moves from habits
straight to production; these six sit naturally in that gap, because "how we
actually write the code now" belongs between them.

One correction to an existing slide is at the end. **That one matters** — it is
a factual error, not a stylistic preference.

---

## SLIDE 30A

**Eyebrow:** THE REFERENCE IMPLEMENTATION
**Headline:** Everything in this deck, running

**Body — three columns:**

**Bean & Brew**
A six-route shop built against Angular 22. `npm install && npm run dev` and it
runs offline. Catalog, product, cart, checkout, orders — plus a lab of eight
bugs that are wrong on purpose.

**The backend misbehaves**
One endpoint is slow, one fails 40% of the time, one has random 150–900 ms
latency, one returns 422 with per-field errors. Loading states, retries,
cancellation and server validation all become visible instead of theoretical.

**Teaching in four places**
Inline comments for *why this line*. An in-app Explain panel for *why this
screen*. `*.react-reference.tsx` siblings holding the React code you would have
written. And `docs/` for the curriculum.

**Footer:** The reference implementation · 30A

---

## SLIDE 30B

**Eyebrow:** THE REFERENCE IMPLEMENTATION
**Headline:** Open the two files side by side

**Body — a two-column comparison, styled like slide 6:**

Left, `catalog-page.react-reference.tsx`:
```
const [products, setProducts] = useState([]);
const [loading, setLoading]   = useState(false);
const [error, setError]       = useState(null);

useEffect(() => {
  const controller = new AbortController();
  setLoading(true);
  fetch(`/api/products?q=${search}&cursor=${cursor}`,
        { signal: controller.signal })
    .then(r => r.json())
    .then(d => setProducts(d.items))
    .catch(e => { if (e.name !== 'AbortError') setError(e); })
    .finally(() => setLoading(false));
  return () => controller.abort();
}, [search, cursor, category]);
```

Right, `catalog-page.ts`:
```
readonly products = httpResource<ProductPage>(
  () => ({
    url: '/api/products',
    params: { q: this.search(),
              category: this.category(),
              cursor: this.cursor() },
  }),
  { parse: raw => toProductPage(raw as ProductListDto) },
);
```

**Callout:** Three state variables that can contradict each other, a dependency
array checked only by a lint rule, and manual abort wiring — replaced by one
object whose dependencies are discovered rather than declared. The React
version's `finally` even runs on aborted requests, which is a real flicker bug
that cannot be written on the right.

**Footer:** The reference implementation · 30B

---

## SLIDE 30C

**Eyebrow:** BROKEN ON PURPOSE
**Headline:** Eight bugs that pass every automated check

**Body — a 4×2 grid:**

**1 · Mutation** `push()` on a signal's array. Reference unchanged, so nothing
re-renders. No error.

**2 · track $index** Reorder a list and typed text, focus and scroll stay with
the position instead of the item.

**3 · Effect loop** An effect that writes what it reads. Runs until the browser
stops responding.

**4 · Template method** `{{ format(x) }}` re-invoked on every change detection
cycle, for every row.

**5 · Method-returned object** `[config]="makeConfig()"` allocates a new object
every check and defeats the child's OnPush.

**6 · `any` at the boundary** A misspelled property renders blank.
`strictTemplates` has nothing to check against.

**7 · Leaked subscription** `.subscribe()` with no teardown. Memory grows;
callbacks fire for destroyed components.

**8 · Stored derived state** A count kept in sync by hand. One code path forgets
and the values drift apart.

**Callout:** Every one of these compiles, passes lint, and passes a typical
test suite. They are the bugs that reach production — and the ones an AI agent
will write unless your prompt rules them out.

**Footer:** Broken on purpose · 30C

---

## SLIDE 30D

**Eyebrow:** WORKING WITH AI AGENTS
**Headline:** Your prompts are good — at React

**Body:**

**The problem, stated precisely**
Angular's public corpus is dominated by versions 8–14. `NgModule`, `*ngIf`,
`@Input()`, `constructor(private http: HttpClient)` and `FormGroup` are the
statistical centre of "Angular code". A model reproducing that is working
correctly. You fix it by narrowing the distribution in the prompt.

**Three levers, in order of power**

**1 · Constrain the output space.** Name the version and the forbidden
alternative. "Angular 22, standalone, zoneless, signals, no NgModule" moves more
probability mass than any amount of polite instruction.

**2 · Give it a checkable target.** `npm run lint && npm run typecheck` turns
vague quality into a loop the agent closes by itself.

**3 · Point at an existing file.** "Follow the pattern in `cart-store.ts`" beats
any description of that pattern — which is the main reason to have a reference
implementation at all.

**Footer:** Working with AI agents · 30D

---

## SLIDE 30E

**Eyebrow:** WORKING WITH AI AGENTS
**Headline:** The vocabulary shift

**Body — a three-column table:**

| You would say | Say instead | Why it matters |
|---|---|---|
| add state for X | add a signal — to which store, exposed how? | Forces the escalation-ladder decision |
| add a useEffect that fetches | add an `httpResource` reading these signals | Blocks the most common bad translation |
| memoize this | make it a `computed()` | No render to memoise against |
| make a custom hook | make an injectable service | The highest-value substitution here |
| pass a callback prop | emit an `output()` — past one level, share a store | Stops callback threading |
| add form validation | add rules to the `form()` schema from `@angular/forms/signals` | Without the path, you get Reactive Forms |
| clean up the subscription | use `toSignal()` / `takeUntilDestroyed()` | "Clean up" invites an `ngOnDestroy` |
| re-render when Y changes | read the signal Y in that binding | "Re-render" invites `detectChanges()` |

**Callout — the single worst word: "effect".** Say "add an effect that…" and you
will get an `effect()`. In React that was right; in Angular it is right about
one time in ten. Say *computed*, *resource*, or *linkedSignal* instead.

**Footer:** Working with AI agents · 30E

---

## SLIDE 30F

**Eyebrow:** WORKING WITH AI AGENTS
**Headline:** Automate two-thirds. Review the rest by eye.

**Body — two columns:**

**What the tools catch**
`strictStandalone` makes NgModules a compile error · `extendedDiagnostics` as
error catches unused imports and missing `track` · `prefer-standalone`,
`prefer-inject`, `prefer-signals`, `prefer-control-flow` · `no-explicit-any`,
`no-non-null-assertion` · bundle budgets that fail the build.

An agent can run `npm run lint` and self-correct against all of it.

**What no tool catches**
A mutated array · an `effect()` that derives or fetches · state stored instead
of derived · `mergeMap` where `switchMap` belongs · `catchError` outside a
`switchMap` · a method call in a template · a missing DTO mapper.

These are semantic. They need a human, or a test.

**Callout:** Being honest about the split is what makes the review checklist
short enough to actually use. Seven things, every PR — and all seven are
demonstrated live on the `/learn` route.

**Footer:** Working with AI agents · 30F

---

## One correction to an existing slide

### Slide 29, "What to unlearn" → the tile currently reading:

> **Inline objects in bindings**
> `[config]="{ a: 1 }"` allocates a new object every check and defeats OnPush
> on the child.

**This is not accurate for Angular, and it is worth fixing** because the team
will otherwise spend review time on a non-issue and miss the real one.

Angular's template compiler hoists a **fully static object or array literal** to
a constant, created once. A literal containing dynamic parts is wrapped in
`pureFunction1..N`, which memoises on the argument values. Verified
empirically — `/learn` demo 5 renders all three variants with render counters:

| Binding | Child re-renders? |
|---|---|
| `[config]="{ tone: 'ok' }"` — static literal | **No** — hoisted to a constant |
| `[config]="{ tone: tone() }"` — literal + signal | **No** — memoised on the argument |
| `[config]="makeConfig()"` — **method call** | **Yes, every check** |

**Suggested replacement text:**

> **Objects from method calls in bindings**
> `[config]="makeConfig()"` returns a new object on every check and defeats
> OnPush on the child. (A plain object *literal* is fine — Angular hoists it.
> React has no equivalent optimisation, which is why the habit carries over.)

The same correction applies to **§9 item 7** of the written guide. It is
already noted in the guide's new §14.

**Why this matters beyond the trivia:** it is a worked example of verifying a
rule rather than repeating it. A good deal of Angular advice online is folklore,
or was true three versions ago. The counters on `/learn` demo 5 are the
evidence.
