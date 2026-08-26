# Presenter's guide

**For: the person presenting the deck and this project — who is learning Angular
at the same time.**

That last part is not a disadvantage, and this guide is built around it. You are
not presenting as an Angular expert. You are presenting as **the person who did
the research and built the reference implementation**, to a room of peers who
have not. That is a completely defensible position, and it is more credible than
pretending to expertise you do not have — because the room will find out within
two questions either way.

The one rule: **never claim something you have not seen work.** Everything in
this guide is something you can verify yourself before you walk in. If a
question goes past it, say so and write it down. There is a script for that in
§8.

---

## 1. What you are actually presenting

Three artifacts, in the order they should be experienced:

| Artifact | What it is | Your relationship to it |
|---|---|---|
| **The deck** (38 slides + 6 addendum) | The argument and the standard | You present it |
| **The project** (`npm run dev`) | The proof, running | You demo it |
| **The docs** (`docs/`) | The reference they take away | You point at it |

**The deck answers "why and what". The project answers "does it actually
work". The docs answer "what do I do on Monday".** If you only remember one
structural thing, remember that — it tells you where each question belongs.

---

## 2. Pre-flight checklist

### The day before (30 minutes — do not skip)

- [ ] `cd c:\Projects\angular_demo && npm install` — confirm it completes clean
- [ ] `npm run dev` — confirm **both** servers start
- [ ] Open http://localhost:4200 and click every route once
- [ ] Run the **whole** demo script in §5 start to finish, out loud, alone
- [ ] `npm run lint && npm run test && npm run build` — so you can say "all
      green" from having seen it, not from this document
- [ ] Read §7 (Q&A) and mark the three answers you are least sure of

### 30 minutes before

- [ ] `npm run dev` running, **both** panes visible
- [ ] Browser at http://localhost:4200
- [ ] **Reset state** (see below) — otherwise your cart has 14 items from rehearsal
- [ ] Editor open with these four files in tabs, in this order:
      1. `features/cart/data-access/cart-store.ts`
      2. `features/cart/data-access/cart-store.react-reference.tsx`
      3. `features/catalog/feature/catalog-page.ts`
      4. `features/catalog/feature/catalog-page.react-reference.tsx`
- [ ] Editor font size up to ~18pt. Terminal font up too.
- [ ] Browser zoom at 110–125%
- [ ] Deck open, presenter notes ready
- [ ] **Close Slack, email, notifications**

### The reset routine — memorise this

Between rehearsal and the real thing, and between sessions:

```
Browser devtools console:   localStorage.clear()
Then reload the page.
```

That clears the cart and signs you out. Restarting the API also resets orders
back to the five seeded ones.

### The two-minute sanity check

1. Load `/` → products appear
2. Add something → cart badge shows a number
3. Look at the **api terminal** → you see request lines with correlation ids

If all three are true, you are fine.

---

## 3. Pick your format

| Time | Format | What you cut |
|---|---|---|
| **15 min** | Lightning | Deck slides 3, 6, 8, 13 only + demos D2 and D6. No live code. |
| **45 min** | **Standard — recommended** | Full deck at pace, 4 demos, 10 min Q&A |
| **90 min** | Workshop | Everything, plus they run it themselves in the last 30 |

**Recommended for a first session: 45 minutes.** The 90-minute version is better
as a *second* session once people have the repo running — a room watching
someone else type for 90 minutes learns much less than a room typing for 30.

---

## 4. Run of show — the 45-minute standard

Times are cumulative. The **demo cues** are the important column.

| Time | Slides | Say | Demo cue |
|---|---|---|---|
| 0:00 | 1–2 | Title, and "six things to walk away with" | — |
| 0:02 | 3–5 | React is a library, Angular is the framework. **Slide 4 is the real warning**: the risk is four dialects at once. | — |
| 0:05 | 6–7 | The component body runs **once** | **▶ Demo D1** (React reference side-by-side, 3 min) |
| 0:10 | 8 | `effect()` is not `useEffect` — the four questions | **▶ Demo D5** (effect loop, 2 min) |
| 0:13 | 9–10 | Templates are compiled; `@defer` | **▶ Demo D4** (defer + network tab, 2 min) |
| 0:17 | 11–12 | DI replaces imports, context, most hooks | — |
| 0:19 | 13–16 | Signals + RxJS, one rule. Zoneless. | **▶ Demo D3** (live signal counters, 2 min) |
| 0:23 | 17–20 | Translation maps, TypeScript strictness | — (this is the "read later" stretch — go fast) |
| 0:27 | 21–25 | Project shape, state ladder | **▶ Demo D2** (cart store vs Zustand, 3 min) |
| 0:32 | 26–27 | Signal Forms | **▶ Demo D6** (checkout, 3 min) |
| 0:36 | 28–30 | The dialect, habits to unlearn | — |
| 0:38 | **30A–30F** | The addendum: the repo, and working with agents | **▶ Demo D7** (learn lab, 3 min) |
| 0:42 | 31–38 | Production checklist, migration, honest assessment | Skim — say "this is the reference section, read it after" |
| 0:45 | — | **Q&A** | — |

**If you are running long**, cut in this order: slides 17–20 (translation maps —
they read better than they present), then 31–33, then demo D3.

**Never cut:** slide 4 (the four-dialect warning), slide 8 (`effect()`), demo D2
(the store), demo D7 (the lab). Those four carry the argument.

---

## 5. Demo choreography

Each demo below is: **the click path**, **what will happen**, **what to say**,
and **what can go wrong**. Rehearse these; they are the part where you cannot
improvise.

---

### ▶ D1 — "Your component runs once" (3 min) · after slide 6–7

**Switch to the editor.** Have these two side by side (VS Code: open one, then
drag the other tab to the right half).

`catalog-page.react-reference.tsx` | `catalog-page.ts`

**Click path**
1. Point at the React file's `useEffect` block, roughly lines 60–90
2. Point at the Angular file's `httpResource` block

**Say**
> "This is the same screen, written twice. On the left is the React you'd write
> today. Count the pieces of state that can contradict each other: `products`,
> `loading`, `error` — three. On the right, one object.
>
> And look at this line" — *point at `.finally(() => setLoading(false))`* —
> "that runs even when the request was aborted. So a cancelled request turns off
> the spinner for the request that replaced it. That's a real flicker bug, and
> it's in almost every React codebase I've ever read. On the right it can't be
> written."

**Then say the thing that matters most:**
> "The reason the right side is shorter isn't that Angular is cleverer. It's
> that the component class runs **once**. There's no render pass, so there's
> nothing to re-create, nothing to memoise, and no dependency array to get
> wrong."

**Can go wrong:** nothing — it is a static file. This is the safest demo, which
is why it goes first.

---

### ▶ D2 — The store, and "resist the Redux reflex" (3 min) · after slide 24–25

**The single most persuasive demo for a React audience. Do not cut it.**

**Editor.** `cart-store.ts` | `cart-store.react-reference.tsx` side by side.

**Say**
> "Everyone's first question is 'what's the Angular Redux?' The answer is
> usually: you don't need one.
>
> This is the whole cart. A class with signals in it. No provider, no reducer,
> no actions, no selectors."

**Point at these two lines specifically:**
```ts
private readonly _items = signal<readonly CartItem[]>([]);
readonly items = this._items.asReadonly();
```

> "This pair is the important part. `asReadonly()` returns a type with no
> `.set()` method. So a component that tries to write to the cart **doesn't
> compile**. In Zustand or Context that's a code-review rule you enforce by
> hand. Here it's a compile error."

**Now switch to the browser.** Header shows the cart badge.
1. Go to `/`
2. Click **Add** on two different products
3. Point at the badge updating

> "The badge in the header and the cart page read the same service. Neither one
> is wrapped in a provider. `inject(CartStore)` from anywhere gets the same
> instance."

**Can go wrong:** if your cart already has items from rehearsal, the badge count
looks arbitrary. **Run the reset routine first.**

---

### ▶ D3 — Live signals: watch memoisation happen (2 min) · after slide 13–16

**Browser.** Go to `/cart` (make sure it has 2–3 items).

**Click path**
1. Click **Explain** (top right) if the panel is closed
2. Click the **Live signals** tab
3. Note the `cart.subtotal` **Recalcs** number
4. Now use a quantity stepper — press **+** three times
5. Point at the Recalcs number

**Say** — *point specifically at `cart.count` and `cart.subtotal`; those are the
two with real numbers. Rows showing a dash are only being watched, so there is
no count for them — don't claim those "didn't recompute".*

> "Every one of these is a live signal value. The Recalcs column counts how many
> times each `computed` actually re-evaluated.
>
> Watch `cart.subtotal` — I press plus once, and it goes from 1 to 2. One
> change, one recalculation. It isn't recomputing on a timer, or on every
> render, because there is no render.
>
> That's automatic memoisation, and I wrote no `useMemo` and no dependency array
> to get it. This is normally invisible — I built this panel so you could see it
> once."

*(Verified live: pressing + once took `cart.count` 2→3 and `cart.subtotal`
64.49→104.48, each with recalcs going 1→2.)*

**Can go wrong:** the panel polls twice a second and only while it is open. If
numbers look frozen, the panel is closed. Also, if the cart is empty there is
little to show — **add items first**.

---

### ▶ D4 — `@defer` and the network tab (2 min) · after slide 10

> ⚠️ **Use the CATALOG page (`/`), not a product page.** I measured both: on a
> wide screen the product detail is only ~520px tall in two-column layout, so
> its reviews block sits at ~549px — already inside the viewport, so the defer
> fires on load and there is nothing to show. The catalog's recommendations
> strip sits at ~1193px, comfortably below a ~990px fold. **The catalog demo
> works every time; the product one does not.**

**Browser.** Open devtools → **Network** tab. Tick **Disable cache**. Go to `/`.

**Click path**
1. With the network tab visible, **reload**
2. Point out that loading has settled — nothing more is arriving
3. Now **scroll slowly to the bottom**
4. Two things appear in the network tab: a **new JS chunk**, and a request to
   **`/api/products/recommendations`**

**Say**
> "The 'Picked for you' strip at the bottom — its JavaScript wasn't downloaded
> when the page loaded, and neither was its data. Both happened when I scrolled
> it into view.
>
> That's four lines of template: `@defer (on viewport)`. Angular code-split it
> automatically, so the bundler knows about it and our size budgets stay
> honest.
>
> In React that's `React.lazy`, plus `Suspense`, plus an `IntersectionObserver`
> you write and tear down yourself — about 25 lines across three places. It's in
> the React reference file if you want to count them."

**Optional, if the strip shows an error** *(it fails ~16% of the time by
design)*:
> "And there's the error state — that endpoint fails on purpose. A localhost API
> that answers in 2 milliseconds and never fails is the worst possible way to
> learn error handling."

**Can go wrong:**
- **Forgot to reload** → the chunk is cached and you see only the API call.
  The API call alone still makes the point.
- **Very tall screen / low zoom** → if the strip is already visible on load, it
  fires immediately. Zoom to 125% and reload.
- **Used the product page** → see the warning above. Don't.

---

### ▶ D5 — The effect loop (2 min) · after slide 8

**Browser.** Go to `/learn`, scroll to **Demo 3 — An effect that writes the
state it reads**.

**Click path**
1. Confirm the toggle says **Broken**
2. Drag the **Price** slider
3. Point at "Total via effect" and the run counter

**Say**
> "In React you'd write `useEffect(() => setTotal(price * qty), [price, qty])`
> and it would be fine, because the dependency array excludes `total`.
>
> Angular effects have no dependency array — they track everything they read. So
> reading `total` and then writing it is a loop with no exit. That number would
> climb forever; there's a safety cap at 25 in this demo so I don't freeze the
> browser in front of you."

4. Click **Fixed**
> "Same value, as a `computed`. It can't loop, because a computed isn't allowed
> to write anything."

**Then land slide 8's four questions:**
> "So before you ever write an effect: can it be a computed? a resource? a
> linkedSignal? Only if all three are no."

**Can go wrong:** if you dragged the slider while it was on Fixed, nothing
dramatic happens. **Check the toggle says Broken first.**

---

### ▶ D6 — Signal Forms and the server error (3 min) · after slide 26–27

**Visually the most impressive demo. Good one to end the deck portion on.**

**Browser.** Make sure the cart has something in it, then go to `/checkout`.

**Part 1 — validation appears on submit**
1. Click **Place order** with everything empty
2. Five inline errors appear, plus "5 to fix" in the sidebar

> "One click marked every field touched and revealed every message. I didn't
> write that — `submit()` does it."

**Part 2 — the cross-field rule (the good bit)**

> ⚠️ **The click-away in step 2 is not optional.** Inline errors only show once
> a field has been *touched* (blurred) — that is deliberate, so the form doesn't
> shout at someone who hasn't finished typing. If you type the postcode and go
> straight to the country dropdown with the keyboard, the inline error may not
> appear and the demo falls flat. **Click somewhere neutral first.**
> (Verified: without the blur the error still appears in the sidebar summary,
> just not under the input.)

1. Type `12345` into **Postcode** (a valid US ZIP) — the error clears
2. **Click on the City field** (or anywhere neutral) to move focus away
3. Now change **Country** to **United Kingdom**
4. **The postcode error appears — without touching the postcode field again**

> "I changed the country and the *postcode* re-validated itself. The rule reads
> the country field, so it's reactive, like everything else. In react-hook-form
> you'd need a `trigger()` call to make that happen, and remembering it is
> exactly the kind of thing that gets forgotten."

**Part 3 — the server rejects something the client allowed**
1. Fill everything in validly, with email `ada@example.com`
2. Click **Place order**
3. The error lands **under the email field**

> "That email is perfectly valid — the client-side rule accepted it. The server
> rejected it, because 'is this a deliverable domain' is policy the browser
> doesn't have. And the 422 came back and landed on the right input, not in a
> toast in the corner.
>
> Most apps show server validation errors as a generic banner, because wiring
> them to fields is tedious. Here it's the supported path."

**Can go wrong:**
- Empty cart → you get "Nothing to check out" instead. **Add an item first.**
- API not running → you get a network error instead of the 422. Check the api
  terminal.
- Fill the form *before* switching country and part 2 is less dramatic. Do
  postcode → country in that order.

---

### ▶ D7 — The lab (3 min) · with slide 30C

**Browser.** `/learn`.

**Do exactly two demos live. Do not do all eight — you will lose the room.**

**Demo 1 — mutation (the "aha")**
1. Toggle is on **Broken**
2. Click **Add a roast** three times
3. **Wait — count to two out loud.** Nothing happens.
4. Click **Change an unrelated signal**
5. **All three appear at once**

> "I added three items. The screen didn't change. The data was there the whole
> time — the array had them.
>
> Then I touched a completely unrelated counter, and everything appeared.
>
> That's the bug. `push()` changes the array's contents but not its identity,
> and signals compare by identity. So Angular was told nothing happened. And
> because *any* other state change flushes it, in a real app this shows up as
> 'the list sometimes doesn't update' — which is nearly impossible to
> reproduce."

**Demo 2 — track $index (the visceral one)**
1. Scroll to Demo 2, toggle on **Broken**
2. Type `hello` into the **first** row's input
3. Click **Shuffle rows**
4. `hello` **stays in row 1** while the coffee names move around it

> "My text stayed at the position instead of following the item. That's `track
> $index`. Focus, scroll position and selection do the same thing.
>
> In React a bad `key` causes subtle reconciliation bugs. Here Angular writes to
> real DOM nodes, so it's immediate and visible — which is why Angular refuses
> to compile a loop without a `track` at all."

**Then close the section:**
> "There are eight of these. Every one compiles, passes lint, and would pass a
> normal test suite. They're the bugs that reach production — and they're
> exactly what an AI agent will write for you unless you tell it not to."

**Can go wrong:** Demo 1's roast arrives on a 600ms timer. If you click and
immediately talk over it, you may miss the moment. **Click three times, then
pause.**

---

## 6. When something breaks live

Something will. Here is the recovery for each, and the line to say.

| What happened | Fix | Say |
|---|---|---|
| Products don't load | API is down. Check the api terminal; `npm run dev:api` | "The API's not up — which is actually a good demo of the error state." *(the app shows a real error UI, use it)* |
| Recommendations strip shows an error | **That's designed.** It fails ~16% of the time | "That's on purpose — that endpoint fails deliberately so you can see a retry and an error state." **This is a win, not a failure.** |
| Port 4200 or 4000 in use | A previous run is still bound. Kill it, restart | "One second — leftover process." |
| Cart has junk in it | `localStorage.clear()` in console, reload | *(just do it, don't narrate)* |
| Orders page redirects to sign-in | Working as designed — the guard | "That's the route guard. It redirected before it even downloaded the page's code." **Use it as a demo.** |
| A `/learn` demo doesn't misbehave | Check the toggle says **Broken** | — |
| Browser is slow / laggy | Close the Explain panel — it polls while open | — |
| Hot reload broke something | `Ctrl+C`, `npm run dev` again. ~20 seconds | "Let me restart that — dev server got confused." |

**The universal recovery line, and it works every time:**

> "Let me come back to that — it's in the repo and I'll send the exact file
> after."

Then move on. **Do not debug live.** A presenter debugging in front of a room
loses ten minutes and all momentum, and nobody remembers the fix.

---

## 7. Questions you will get — with answers

Ordered by how likely they are. Read these out loud once before presenting.

**"How long until we're productive?"**
> Two to three weeks to productive, two to three months to fluent, for a strong
> React developer. The slow parts are RxJS intuition and knowing which of
> Angular's API generations to use — and the second one is solved by the written
> standard rather than by time. That's why the standard exists.

**"Isn't Angular dying / isn't React the industry standard?"**
> React has the bigger ecosystem, that's just true. Angular's argument is
> different: one coordinated stack — router, HTTP, forms, testing, SSR, i18n,
> a11y — that versions together and upgrades with automated migrations. That
> matters most on large, long-lived, multi-team applications. Slide 37 is
> deliberately honest about what it costs, including that it won't fix
> architectural discipline we don't already have.

**"Why not just stay on React?"** *(often the real question behind the last one)*
> That's a fair question and it should have an answer that isn't "Angular is
> better". The honest test is on slide 37: if the app is small, the team is under
> four people, or the main complaint is "our React code is messy" — Angular
> won't fix that. It pays off where consistency and coordinated upgrades matter
> more than flexibility.

**"Do we have to rewrite everything?"**
> No, and slide 34 is explicit that a big-bang rewrite is the documented failure
> mode — nine months of no features and a business that lost patience. It's
> route by route, both apps behind one proxy, lowest-risk routes first, with a
> hard deletion date for the bridge.

**"How much RxJS do I actually have to learn?"**
> About ten operators, and far less than Angular teams needed three years ago,
> because signals took over state and resources took over fetching. The orders
> page in the demo is the one screen where RxJS genuinely earns its place.

**"Is Signal Forms production-ready? It sounds brand new."**
> It's stable as of v22 — not experimental. And we don't have to migrate
> existing forms: the old and new APIs coexist, and there's a bridge. The rule
> is that the *next new form* we write uses it, not that we schedule a forms
> migration.

**"What about our existing component library / design system?"**
> Genuinely a real cost, and I don't want to hand-wave it. The recommendation on
> slide 35 is to share a design-token layer as CSS custom properties from day
> one, so both apps look identical while they coexist. Component-level reuse
> across the two frameworks is possible via custom elements but is explicitly a
> last resort with a deletion date.

**"Why is there so much boilerplate?"**
> Some of it is real — a 20-line React component is often a 35-line Angular one,
> and slide 37 says so. But a lot of what looks like boilerplate is doing work:
> the `imports` array is checked by the compiler, `OnPush` is why you never write
> `useMemo`, and the DTO mapper is why a backend rename is a one-file change.

**"Can we use AI to write it? Will it know Angular 22?"**
> **This is the question to be ready for, and the addendum slides answer it.**
> Out of the box, not well — most Angular code on the internet is version 8 to
> 14, so an agent produces that dialect confidently. Which is why we ship a
> rules file, a prompting playbook, and a lint config the agent can self-correct
> against. Roughly two-thirds of our standard is machine-checked. The other
> third is a seven-item review checklist, and I'd rather be honest about that
> split than pretend the tooling covers everything.

**"What's this going to cost us in velocity?"**
> Three to four weeks of real slowdown, and we should plan for it rather than
> hope. TypeScript strict mode and Angular at the same time is two migrations.
> Phase 0 in the plan is one to two weeks of foundations before feature work
> restarts.

**"Who decided this?"** / **"Is this decided?"**
> Say the true thing. If it's decided, say who and when. If it isn't, say
> "that's what this session is for" — and mean it. Do not present an
> exploration as a decision or a decision as an exploration; the room can tell,
> and it costs you the rest of the meeting.

---

## 8. When you don't know — scripts

You will get an Angular question you can't answer. **This is fine and expected.**
Have the words ready so you don't freeze.

**Use these:**

> "I don't know. Let me find out and come back to you."

> "I haven't hit that yet. Do you want to pair on it after and we'll both find
> out?"

> "That's beyond what I've built so far — but it's exactly the kind of thing
> `angular.dev` will answer directly."

> "Good question, and I want to give you a real answer instead of a guess.
> Writing it down."

**Actually write it down.** Visibly. Then send the answers within 24 hours.
A presenter who says "I don't know" three times and follows up the next day has
*more* credibility than one who bluffed once.

**Do NOT say:**
- "I think it probably..." *(guessing, and it will be quoted back to you)*
- "That's how React does it so Angular's probably similar" *(often wrong, and it
  is the exact assumption the whole deck is warning against)*
- Anything about performance you have not measured

**Keep a running "asked and unanswered" list on a visible surface.** It signals
you are taking the room seriously, and it becomes your follow-up email.

---

## 9. Your own preparation — what to actually learn first

You do not need to learn Angular to present this. You need to be able to
**explain five things** and **drive seven clicks**. In priority order:

**Must understand cold (2–3 hours):**
1. **The component runs once.** No render pass. Everything else follows.
2. **A signal is a value you read by calling it.** `count()`. Change it with
   `.set()` / `.update()`.
3. **`computed` derives; `effect` syncs to the outside world.** Confusing them
   is the #1 mistake.
4. **Mutation doesn't notify.** Signals compare by identity, so you replace
   rather than mutate.
5. **DI: you ask for a thing, the injector gives it to you.** That's how the
   header and the cart page share state with no provider.

If you can explain those five in your own words, you can present this deck.

**Then, to be comfortable:**
- Read `cart-store.ts` line by line, with its React reference beside it. It is
  ~200 lines and it is the single most useful file to know.
- Do all eight `/learn` demos yourself, twice.
- Skim `docs/diagnosis-runbook.md` §B — it is the section on things silently not
  updating, and it is where most audience "but what if" questions land.

**Don't bother before presenting:** RxJS operators beyond knowing that
`switchMap` cancels; the production checklist details; SSR; NgRx. If asked,
those are "in the guide, section N" answers.

---

## 10. Rehearsal script

Do this **once**, out loud, alone, the day before. It takes 25 minutes and it is
the difference between a good session and an awkward one.

1. Open the deck. Talk through slides 1–8 **out loud**, at real pace.
2. Do demo **D1** — actually switch windows, actually point.
3. Talk through slides 9–16.
4. Do demo **D3** and **D4**.
5. Talk through slides 21–27.
6. Do demo **D2** and **D6**.
7. Talk through the addendum slides.
8. Do demo **D7**.
9. Read the five questions in §7 you are least confident about, **out loud**.

**Time yourself.** If you are over 45 minutes, cut slides 17–20 and 31–33 first.

**The two things rehearsal will catch that reading won't:** window-switching is
slower than you think, and you will discover you don't actually know what a word
on a slide means. Both are much better found alone.

---

## 11. The closing

End on the addendum, not the deck's slide 38. The deck ends on "three things to
hold on to", which is a fine ending for a document and a weak one for a room.

**Say roughly this:**

> "Three things.
>
> One — the shift is conceptual, not syntactic. Components run once, DI replaces
> imports, templates are compiled. Learn those three and the API surface follows.
>
> Two — the real hazard isn't learning Angular, it's ending up with four
> generations of Angular in one codebase. That's why there's a written standard,
> and why most of it is enforced in lint instead of in a wiki page.
>
> Three — most of our code is going to be AI-written, and models default to
> Angular 8-through-14. So the standard is now a prompt, not a style guide. The
> rules file is in the repo. Copy it into your project.
>
> Everything I showed you is running locally, in a repo you can clone. `npm
> install`, `npm run dev`. Read the README first — it has a reading order.
> Start with the cart store.
>
> What have I got wrong?"

**That last question is the most valuable thing you can ask.** You are not the
Angular expert in the room forever — you are the person who went first. Inviting
correction is what makes that sustainable, and it converts the room from an
audience into participants.

---

## Appendix: one-page cheat card

Print this. It is the only thing you should need at the podium.

```
BEFORE:  npm run dev    ·  localStorage.clear()  ·  cart has 2 items
         both terminals visible · editor tabs ready · zoom 110%

DEMOS                                          CUE
D1  React ref side-by-side (editor)            after slide 6
D5  Effect loop → drag slider                  after slide 8
D4  @defer → network tab, reload, scroll       after slide 10
D3  Live signals → /cart → Explain → recalcs   after slide 16
D2  cart-store.ts + badge                      after slide 25
D6  Checkout: submit empty → ZIP → switch to UK → ada@example.com
                                               after slide 27
D7  /learn demo 1 (wait!) + demo 2 (type, shuffle)
                                               with slide 30C

NEVER CUT:  slide 4 · slide 8 · D2 · D7

IF IT BREAKS: "Let me come back to that — it's in the repo."
              Do not debug live.

IF YOU DON'T KNOW: "I don't know. Let me find out and come back to you."
                   Write it down visibly.

RECOMMENDATIONS ERROR = DESIGNED. Say so, it's a win.
ORDERS REDIRECT = THE GUARD. Say so, it's a demo.
```
