import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthStore } from './core/auth/auth-store';
import { APP_CONFIG } from './core/config/app-config';
import { LessonService } from './core/learning/lesson-service';
import { CartStore } from './features/cart/data-access/cart-store';
import { ExplainPanel } from './shared/ui/explain-panel';
import { ToastHost } from './shared/ui/toast-host';

/**
 * ============================================================================
 * The root component — the shell
 * ============================================================================
 *
 * This is `App.jsx`. It renders the chrome (header, nav, cart badge) and a
 * `<router-outlet />` where the routed screen goes.
 *
 * FIVE THINGS TO NOTICE, in rough order of "surprising to a React developer":
 *
 * 1. `imports: [...]` on the component itself.
 *    A standalone component declares what its template is allowed to use.
 *    If you use `<app-explain-panel>` without importing `ExplainPanel`, you
 *    get a COMPILE ERROR, not a silently-unrendered element.
 *
 *    This is the closest thing Angular has to an `import` statement in JSX —
 *    except it is checked by the template compiler rather than the bundler.
 *    (If a template says a component is unused, `extendedDiagnostics` fails
 *    the build for that too. Dead imports do not accumulate.)
 *
 * 2. `inject()` in field initialisers.
 *    No constructor parameters. `private readonly cart = inject(CartStore)`.
 *    This works because field initialisers run inside an injection context.
 *    Constructor-parameter injection still works but is the older dialect —
 *    if an agent writes `constructor(private cart: CartStore)`, that is a
 *    tell that it is drawing on pre-v14 training data.
 *
 * 3. There is no `useEffect` here, and no lifecycle hook.
 *    A React shell usually has at least one effect (sync the title, restore
 *    a session, subscribe to auth). All of that lives in services here, and
 *    the shell just reads signals.
 *
 * 4. `protected` members.
 *    Angular templates can read `protected` members of their own component.
 *    Marking template-only members `protected` documents that nothing outside
 *    should touch them, and `strictInputAccessModifiers` enforces the
 *    equivalent rule for inputs.
 *
 * 5. The class body runs ONCE.
 *    Everything below is set up at construction. Nothing here re-runs when
 *    something changes — only the specific template bindings that depend on a
 *    changed signal get updated.
 */
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ExplainPanel, ToastHost],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly config = inject(APP_CONFIG);
  private readonly lessons = inject(LessonService);

  protected readonly cart = inject(CartStore);
  protected readonly auth = inject(AuthStore);

  protected readonly panelOpen = this.lessons.open;
  protected readonly hasLesson = computed(() => this.lessons.current() !== null);

  /**
   * A feature flag read from runtime config.
   *
   * Change `explain_panel` to false in the API's /config.json, reload, and the
   * teaching panel button disappears — with no rebuild. That is the practical
   * payoff of runtime config over `process.env.REACT_APP_*`.
   */
  protected readonly explainPanelEnabled = this.config.featureFlags['explain_panel'] ?? true;

  constructor() {
    // Open the panel by default on wide screens only. Reading window size once
    // at construction is fine here — this is an initial preference, not
    // responsive behaviour. Anything that must respond to resizing belongs in
    // CSS, not in TypeScript.
    if (this.explainPanelEnabled && window.innerWidth >= 1180) {
      this.lessons.setOpen(true);
    }
  }

  protected togglePanel(): void {
    this.lessons.toggle();
  }
}
