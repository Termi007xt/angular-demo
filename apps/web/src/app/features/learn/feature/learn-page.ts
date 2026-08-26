import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { AnyBoundaryDemo } from '../broken/any-boundary-demo';
import { DerivedStateDemo } from '../broken/derived-state-demo';
import { EffectLoopDemo } from '../broken/effect-loop-demo';
import { InlineObjectDemo } from '../broken/inline-object-demo';
import { LeakySubscriptionDemo } from '../broken/leaky-subscription-demo';
import { MutationDemo } from '../broken/mutation-demo';
import { TemplateMethodDemo } from '../broken/template-method-demo';
import { TrackDemo } from '../broken/track-demo';
import { DemoCard } from '../ui/demo-card';

/**
 * ============================================================================
 * Broken on purpose
 * ============================================================================
 *
 * Eight components that are wrong in eight specific, realistic ways, each with
 * a Break/Fix toggle.
 *
 * WHY THIS PAGE EXISTS. Every one of these bugs is described somewhere in the
 * migration guide, and reading about them does not build instinct. Watching an
 * input lose the text you typed because of `track $index` does. Watching a
 * total balloon because an effect wrote what it read does.
 *
 * Every one of them is also SILENT — no exception, no console error, no failing
 * test. They are the bugs that reach production, and they are the ones an AI
 * agent will write for you if your prompt does not rule them out. Which is why
 * this page doubles as a review checklist: docs/diagnosis-runbook.md maps each
 * symptom here to what to tell your agent.
 */
@Component({
  selector: 'app-learn-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DemoCard,
    MutationDemo,
    TrackDemo,
    EffectLoopDemo,
    TemplateMethodDemo,
    InlineObjectDemo,
    AnyBoundaryDemo,
    LeakySubscriptionDemo,
    DerivedStateDemo,
  ],
  templateUrl: './learn-page.html',
  styleUrl: './learn-page.css',
})
export class LearnPage {
  /**
   * One signal per demo.
   *
   * Deliberately eight plain signals rather than a Map or a record: each is
   * bound with `[(broken)]` two-way syntax, and a Map lookup in a binding
   * would be a method call in a template — the very thing demo 4 is about.
   * Consistency with your own rules is most visible in small choices.
   */
  protected readonly mutation = signal(true);
  protected readonly track = signal(true);
  protected readonly effectLoop = signal(true);
  protected readonly templateMethod = signal(true);
  protected readonly inlineObject = signal(true);
  protected readonly anyBoundary = signal(true);
  protected readonly leak = signal(true);
  protected readonly derived = signal(true);

  protected fixAll(): void {
    this.mutation.set(false);
    this.track.set(false);
    this.effectLoop.set(false);
    this.templateMethod.set(false);
    this.inlineObject.set(false);
    this.anyBoundary.set(false);
    this.leak.set(false);
    this.derived.set(false);
  }

  protected breakAll(): void {
    this.mutation.set(true);
    this.track.set(true);
    this.effectLoop.set(true);
    this.templateMethod.set(true);
    this.inlineObject.set(true);
    this.anyBoundary.set(true);
    this.leak.set(true);
    this.derived.set(true);
  }
}
