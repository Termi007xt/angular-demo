import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { LessonService } from '../../core/learning/lesson-service';
import { SignalInspector } from '../../core/learning/signal-inspector';
import { CodeCompare } from './code-compare';

type Tab = 'concepts' | 'compare' | 'gotchas' | 'questions' | 'signals';

/**
 * The in-app teaching panel.
 *
 * It reads the current route's `Lesson` from `LessonService` and renders it
 * next to the real screen, so the explanation and the thing being explained
 * are never more than a glance apart.
 *
 * WORTH NOTICING IN THIS COMPONENT:
 *
 *   - `@if` / `@for` / `@switch` — the built-in control flow. No imports
 *     needed (unlike `*ngIf`, which required CommonModule). Better types,
 *     better performance, and `@empty` / `@else if` come free.
 *
 *   - `@for (… ; track concept.name)` — `track` is mandatory. Angular will not
 *     compile a `@for` without it. React's `key` is "strongly encouraged";
 *     Angular's `track` is enforced, because getting it wrong here causes
 *     visible DOM thrash rather than subtle reconciliation bugs.
 *
 *   - The tab state is a plain `signal<Tab>`. Local UI state does not belong
 *     in a service — the escalation ladder starts at "component signal", and
 *     most components stop there.
 */
@Component({
  selector: 'app-explain-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CodeCompare],
  templateUrl: './explain-panel.html',
  styleUrl: './explain-panel.css',
})
export class ExplainPanel {
  private readonly lessons = inject(LessonService);
  private readonly inspector = inject(SignalInspector);

  protected readonly lesson = this.lessons.current;
  protected readonly open = this.lessons.open;
  protected readonly entries = this.inspector.entries;

  protected readonly tab = signal<Tab>('concepts');

  /**
   * A tiny `computed` that exists to keep logic out of the template.
   *
   * The template could have written
   * `@if (lesson() !== null && lesson()!.gotchas.length > 0)`, but that needs
   * a non-null assertion — which this repo lints as an error. Pulling it into
   * a computed is both safer and more readable, and costs one line.
   */
  protected readonly gotchaCount = computed(() => this.lesson()?.gotchas.length ?? 0);
  protected readonly questionCount = computed(() => this.lesson()?.questions.length ?? 0);

  constructor() {
    /**
     * Sync the inspector's polling to whether this panel is open.
     *
     * A LEGITIMATE `effect()`: it synchronises one system to another rather
     * than deriving a value or fetching data.
     *
     * It lives here rather than inside SignalInspector on purpose. If the
     * inspector injected LessonService to read `open` itself, every service
     * that uses the inspector — including CartStore — would transitively
     * depend on the router. See the long note in signal-inspector.ts: a test
     * caught exactly that, and this is the inverted design that fixed it.
     */
    effect(() => this.inspector.setEnabled(this.open()));
  }

  protected close(): void {
    this.lessons.setOpen(false);
  }

  protected select(tab: Tab): void {
    this.tab.set(tab);
  }
}
