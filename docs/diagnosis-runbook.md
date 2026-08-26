# Diagnosis runbook: symptom → cause → what to tell your agent

**Use this when something is wrong and you do not yet know why.** It is
organised by what you SEE, because that is all you have at the start.

Angular's failure modes are unfamiliar to React developers in a specific way:
React tends to fail loudly (an exception, a red overlay), while Angular's
signals-era failures are frequently **silent** — the data is right, the screen
is wrong, and nothing is logged. Half of this document is about those.

Each entry ends with a **prompt** you can paste to an agent. They are worded to
rule out the plausible-but-wrong fix as well as to describe the real one.

---

## A. Nothing is on the screen

### A1. Completely blank page, no console error

**Most likely:** a `**` wildcard route placed above other routes. Routes match
top to bottom and the first match wins, so everything below it is unreachable.

**Also check:** the root component's selector does not match `index.html`; a
`loadComponent` import path that resolves to `undefined` (a renamed export).

```
The app renders a blank page with no console error. Check app.routes.ts:
is the '**' wildcard route last? Also verify every loadComponent import
resolves to an exported symbol with that exact name.
```

### A2. Blank page, `NG0908` or "injector destroyed"

**Cause:** something injected outside an injection context, or after the
injector was torn down. Usually `inject()` called inside a callback, a
`setTimeout`, or a promise continuation.

**Rule:** `inject()` must be called in a field initialiser, a constructor, or a
function Angular itself invokes (guards, interceptors, resolvers, initializers,
`effect`, `computed` factories).

```
Getting NG0908 / "injector has already been destroyed". Find inject() calls
that run outside an injection context — inside setTimeout, a .then(), or an
event handler. Move them to a field initialiser and capture the reference.
```

### A3. `NG0200: Circular dependency in DI`

**Cause:** service A injects B and B injects A.

**Fix, in order of preference:** extract the shared part into a third service;
or invert one direction so the dependent reads a signal instead; or as a last
resort `inject(B, { optional: true })` lazily inside a method.

```
NG0200 circular dependency between <A> and <B>. Do not paper over it with
forwardRef. Restructure: extract the shared state into a third service, or
have one expose a signal the other derives from.
```

---

## B. The screen does not update (the big one)

> **This whole section is Angular-specific and has no React equivalent.** In a
> zoneless app, the framework learns that something changed *only* when a
> signal is written. Everything below is a variation on "no signal was written".

### B1. State changed, UI did not, no error at all ⭐ most common

**Cause, ~80% of the time:** an array or object was **mutated in place**.
`push`, `splice`, `sort`, `reverse`, or `obj.field = x` leave the reference
unchanged, so `Object.is(old, new)` is true and Angular correctly concludes
nothing happened.

**See it live:** `/learn` demo 1.

**The tell:** it works "sometimes" — because any *other* signal write flushes
the stale DOM. That intermittency is the signature of this bug.

```
State updates but the UI does not, with no error. This app is zoneless, so
only a signal write triggers an update. Find any place a signal's value is
mutated in place (push/splice/sort/direct property assignment) and replace it
with an immutable update that returns a new value. Do NOT add
detectChanges() or tick().
```

### B2. Value assigned to a plain class field, not a signal

**Cause:** `this.items = data` inside a `subscribe` or a `setTimeout`. Under
Zone.js this used to work; zoneless it does not.

```
This component assigns to plain fields from an async callback. Convert that
state to signals, or better, replace the manual subscribe with httpResource
or toSignal.
```

### B3. Someone "fixed" it with `detectChanges()`

**Treat this as a bug report, not a fix.** It means state lives outside the
reactive graph. The manual call papers over it and will stop working the moment
the code moves.

```
Remove every ChangeDetectorRef.detectChanges() and ApplicationRef.tick() call.
For each one, find the state it was compensating for and move that state into
a signal.
```

### B4. UI updates only after you click something unrelated

Same root cause as B1 — you are watching an unrelated signal write flush the
stale DOM. **Demo 1 on `/learn` reproduces this deliberately.**

---

## C. Change detection errors

### C1. `NG0100: ExpressionChangedAfterItHasBeenCheckedError`

**What it means:** a binding produced value X during the check, and a different
value immediately after. Dev mode runs a second verification pass to catch it;
production does not.

**Cause:** writing state during rendering — usually an `effect()` that writes a
signal a template reads, or a `ngAfterViewInit` that sets a bound field.

**Never dismiss it as "only in dev".** Production has the same inconsistency;
dev was simply kind enough to tell you.

```
Getting NG0100. Find the code writing to a signal or field during the change
detection pass — most likely an effect() that writes state a template reads.
Restructure it as a computed(), or move the write into an event handler.
Do not suppress it.
```

### C2. Browser freezes, or `NG0103` infinite loop

**Cause:** an `effect()` that reads a signal and then writes it. Each write
re-triggers the effect.

**See it live:** `/learn` demo 3 (with a safety cap; yours will not have one).

```
Infinite change detection loop. Find the effect() that writes a signal it also
reads. It should almost certainly be a computed() instead — effects are only
for syncing to systems outside Angular.
```

### C3. `NG0600: Writing to signals is not allowed in a computed`

**Cause:** exactly what it says. A `computed` must be pure.

**Fix:** if you need a side effect, it belongs in an `effect` or an event
handler. If you are counting/instrumenting, use a plain non-reactive variable
(see `core/learning/signal-inspector.ts` for a worked example).

---

## D. Template and type errors

### D1. `NG8002: Can't bind to 'x' since it isn't a known property`

**Cause, in order of likelihood:**
1. The component/directive that owns `x` is not in this component's `imports`.
2. A typo in the input name.
3. It is a native DOM attribute, not a property — use `[attr.x]`.

```
NG8002 binding error on [<x>]. Add the owning component/directive to this
standalone component's imports array. If it is a plain HTML attribute rather
than a DOM property, use [attr.<x>] instead.
```

### D2. `NG8113: X is not used within the template`

**Cause:** an unused entry in `imports`. It is an *error* in this repo because
`extendedDiagnostics.defaultCategory` is set to `"error"` — deliberately, since
agents add speculative imports.

**Fix:** delete it.

### D3. `NG8118: <x> is a required input and does not have a value in this context`

**Cause:** reading a required input **in the constructor**. Inputs are set
immediately *after* construction.

**Fix:** read it in `ngOnInit`, or — better — in a `computed`/`httpResource`
that simply waits until it has a value. See the `Ticker` in
`features/learn/broken/leaky-subscription-demo.ts`.

### D4. `Property 'value' does not exist on type 'EventTarget'`

**Cause:** `(input)="q.set($event.target.value)"`. With `strictTemplates`,
`event.target` is correctly typed as `EventTarget`, which has no `.value`.

**Fix:** a small handler that narrows with `instanceof HTMLInputElement`. Do
**not** cast in the template.

```
strictTemplates rejects $event.target.value. Add a handler method that narrows
with `if (target instanceof HTMLInputElement)`. Do not use $any() or a cast.
```

### D5. `NG5002: Parser Error` on a doubled brace, or a template literal ends early

Two real ones from building this repo:

- `{{` inside an attribute value is **interpolation**, even in prose. Escape it
  or reword.
- A backtick inside an inline `template:` string **ends the template literal**.
  Watch for it in comments.

---

## E. Data and networking

### E1. A property renders as blank, and nothing complains

**Cause:** the value is typed `any`, so `strictTemplates` has nothing to check
a misspelled property against.

**See it live:** `/learn` demo 6.

```
A template property renders blank with no error. Find the `any` upstream —
usually http.get<any>() or an untyped JSON.parse — and replace it with a DTO
interface plus a mapper. `any` is a lint error in this repo.
```

### E2. Search results flicker or show the wrong query's results

**Cause:** `mergeMap` instead of `switchMap`, or a `useEffect`-style fetch with
no cancellation. The last request to *arrive* wins instead of the last to be
*sent*.

**Only reproducible on a slow or jittery network** — which is why this repo's
`/api/orders` endpoint has 150–900ms random latency.

```
Search results are showing the wrong query's data. Replace mergeMap with
switchMap so superseded requests are cancelled. Verify catchError is INSIDE
the switchMap, not on the outer pipe.
```

### E3. The search box stops working after one error

**Cause:** `catchError` on the **outer** pipe. An observable that errors is
finished forever.

**Fix:** move `catchError` inside the `switchMap` projection.

### E4. A double-click submits twice

**Cause:** `switchMap` on a non-idempotent write cancels the first request —
which may already have reached the server.

**Fix:** `exhaustMap` for submissions. It ignores new emissions while one is in
flight.

### E5. Interceptor has no effect

**Cause:** mutating the request instead of cloning it. `HttpRequest` is
immutable; `req.headers.set(...)` silently does nothing.

**Fix:** `req.clone({ setHeaders: { ... } })`.

```
The interceptor's header never arrives. HttpRequest is immutable — use
req.clone({ setHeaders }) and pass the clone to next(). Also confirm the
interceptor is registered in provideHttpClient(withInterceptors([...])) and
check its ORDER relative to the others.
```

---

## F. Performance and memory

### F1. Sluggish list, high CPU on any interaction

**Check, in order:**
1. A method call in a template (`{{ format(x) }}`) → `computed` or a pure pipe.
2. `[config]="makeConfig()"` — a method returning a new object → `computed`.
   *(A plain object **literal** is fine — Angular hoists it. Verified: `/learn`
   demo 5.)*
3. Missing or `$index`-based `track`.
4. A component not on `OnPush` (it is the v22 default; check it was not removed).

### F2. Memory grows over a session; handlers fire for dead components

**Cause:** a manual `.subscribe()` with no teardown.

**See it live:** `/learn` demo 7.

```
Find every .subscribe() in a component and replace it with toSignal(), the
async pipe, or add takeUntilDestroyed() to the pipe. Manual subscriptions in
components are banned in this repo.
```

### F3. Two values that should agree have drifted apart

**Cause:** a derived value was stored as its own signal and kept in sync by
hand. Some code path forgot.

**See it live:** `/learn` demo 8.

```
<A> and <B> disagree. <B> is derivable from <A> — delete the stored signal and
replace it with a computed(). Never store what you can derive.
```

### F4. The bundle blew its budget

```
The production build exceeded its bundle budget. Check that every feature
route uses loadComponent (lazy), and look for a heavy dependency imported at
module scope in a file the initial bundle reaches. Run
`npm run build` and show me the chunk table.
```

---

## G. Tests

### G1. A test asserting on an `effect()`'s result fails

**Cause:** effects are **asynchronous**. Writing a signal schedules them; it
does not run them.

**Fix:** `TestBed.tick()` before the assertion. It is the zoneless equivalent
of `fixture.detectChanges()`, and the analogue of RTL's `act()`.

Signals and computeds need no tick — they are pull-based and always current.

### G2. `NG0201: No provider found for X`

Read the **dependency path** in the error. It names every hop.

If the path contains something surprising — the way `CartStore → SignalInspector
→ LessonService → ActivatedRoute` did in this repo — the answer is usually not
"add that provider to the test". It is that a service is injecting something it
should not, and every consumer has inherited the dependency.

```
NG0201 with path <paste the path>. Before adding a provider to the test, check
whether that dependency belongs in the chain at all. A leaf service dragging
the router into unrelated consumers is a design problem, not a test setup
problem.
```

### G3. A test passes but the bug is still there

**Expected** for the mutation bug (B1): the data IS correct, only the DOM is
stale. Assertions on component state cannot see it.

**Fix:** assert on rendered output (Testing Library), or assert the reference
changed — see the "produces a new array reference" test in
`cart-store.spec.ts`.

---

## H. When the agent's output is the problem

| What you see | What it means | What to say |
|---|---|---|
| `NgModule`, `*ngIf`, `@Input()`, `constructor(private x: X)` | Pre-v15 training data | "That's the pre-v15 API. This repo is Angular 22 standalone + signals. Rewrite it using the rules in CLAUDE.md." |
| `FormBuilder` / `FormGroup` for a new form | Reactive Forms instead of Signal Forms | "Use Signal Forms from `@angular/forms/signals`, not `@angular/forms`." |
| `.toPromise()` | RxJS 6 era | "`.toPromise()` is removed in RxJS 8. Use `firstValueFrom`." |
| `ControlValueAccessor` + `forwardRef` | Pre-Signal-Forms custom control | "Implement `FormValueControl<T>` — a `model()` named `value` is the whole contract." |
| NgRx introduced unprompted | Redux reflex | "Remove NgRx. Use a signal service. Escalate only when we agree in writing why rungs 1–3 are insufficient." |
| `detectChanges()` added to fix a UI bug | Symptom suppression | "Remove it and find the state that isn't in a signal." |
| An `effect()` doing the fetching | The `useEffect` reflex | "Effects are only for syncing outside Angular. Use httpResource." |
| Confident citation of an `angular.io` page | Pre-v17 docs | "angular.io is the old site. Check angular.dev." |

---

## The two-minute triage

When you have no idea where to start:

1. **Is there a console error?** → sections A, C, D above.
2. **No error, but the screen is wrong?** → section B. Look for a mutation first.
3. **Right data, wrong timing?** → section E. Look for the missing `switchMap`.
4. **Slow?** → section F. Look for a method call in a template first.
5. **Still stuck?** → open the Explain panel on the relevant screen in this
   workshop app and read the Gotchas tab. Every entry there was written from a
   bug that actually happened while building it.
