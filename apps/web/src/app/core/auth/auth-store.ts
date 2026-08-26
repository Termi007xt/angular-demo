import { Injectable, computed, effect, signal } from '@angular/core';

const STORAGE_KEY = 'bean-and-brew.user';

/**
 * ============================================================================
 * A fake auth store — and the canonical signal-service shape
 * ============================================================================
 *
 * There is no real authentication here. "Signing in" means typing a name.
 * What matters is the SHAPE, because this is the pattern every stateful
 * service in an Angular app should follow.
 *
 * THE PATTERN: private write, public read
 *
 *   private readonly _userName = signal<string | null>(null);   // only we write
 *   readonly userName = this._userName.asReadonly();            // everyone reads
 *
 * WHY IT MATTERS
 * In React with Zustand or Context, any consumer that can read the state can
 * usually also call the setter. The discipline is cultural. Here it is
 * structural: `asReadonly()` returns a `Signal<T>`, not a `WritableSignal<T>`,
 * so a component that tries `auth.userName.set('x')` fails to COMPILE.
 *
 * It removes the "who changed this?" question permanently, and it costs one
 * extra line per piece of state.
 *
 * WHY THIS IS A SERVICE AND NOT A COMPONENT FIELD
 * The rule of thumb from the guide: when you catch yourself writing a React
 * custom hook, ask "is this a service?" — it usually is. `useAuth()` becomes
 * `inject(AuthStore)`. The difference is that every consumer gets the SAME
 * instance without a provider wrapping the tree, and a test can replace it
 * with one line.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  /**
   * Read the persisted name during field initialisation.
   *
   * This runs ONCE, when the service is constructed — not on every render,
   * because there is no render. A React `useState(() => localStorage.getItem(…))`
   * lazy initialiser is the closest equivalent, and you needed the function
   * form there specifically to avoid re-reading storage on every render. That
   * concern does not exist here.
   */
  private readonly _userName = signal<string | null>(readStoredName());

  /** The public, read-only view. */
  readonly userName = this._userName.asReadonly();

  /**
   * Derived state. Note it is `computed`, not a second `signal` kept in sync.
   *
   * "Never store what you can derive" is the single most useful state rule
   * there is. Two signals that must agree WILL disagree eventually.
   */
  readonly isSignedIn = computed(() => this._userName() !== null);

  /** The token our fake API expects. Derived, again — nothing to keep in sync. */
  readonly token = computed(() => {
    const name = this._userName();
    return name === null ? null : encodeURIComponent(name);
  });

  constructor() {
    /**
     * ⚠️ THIS IS THE LEGITIMATE USE OF `effect()`. Read this carefully,
     * because misusing `effect()` is the #1 mistake React developers make in
     * Angular.
     *
     * `effect()` is NOT `useEffect`. It does not mean "after render". It means
     * "re-run whenever the signals I read change".
     *
     * It is for SYNCHRONISING TO SOMETHING OUTSIDE ANGULAR. Here, that outside
     * thing is `localStorage`. Other legitimate examples: logging, a canvas,
     * document.title, a third-party charting library.
     *
     * Before you write an effect, ask in this order:
     *   1. Can it be a `computed()`?      ← the answer ~70% of the time
     *   2. Can it be an `httpResource()`? ← if you are fetching
     *   3. Can it be a `linkedSignal()`?  ← if it is state that resets
     *   4. Only then: `effect()`
     *
     * The team rule from the guide: every `effect()` gets a one-line comment
     * naming the external system it syncs to. This one syncs to localStorage.
     *
     * Note there is NO dependency array. The effect tracks `_userName()`
     * because it read it. Add another signal read and it tracks that too.
     * Nothing to list, nothing to get wrong, no exhaustive-deps lint rule.
     */
    effect(() => {
      const name = this._userName();
      try {
        if (name === null) {
          localStorage.removeItem(STORAGE_KEY);
        } else {
          localStorage.setItem(STORAGE_KEY, name);
        }
      } catch {
        // Private browsing / storage disabled. Not worth failing over.
      }
    });
  }

  signIn(name: string): void {
    const trimmed = name.trim();
    if (trimmed !== '') {
      this._userName.set(trimmed);
    }
  }

  signOut(): void {
    this._userName.set(null);
  }
}

function readStoredName(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
