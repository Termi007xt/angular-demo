import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * ============================================================================
 * `<ng-content>` — this is what `children` becomes
 * ============================================================================
 *
 * REACT:
 *   function EmptyState({ title, children }) {
 *     return <div className="empty"><h3>{title}</h3><p>{children}</p></div>;
 *   }
 *   <EmptyState title="No orders">Place one and it will show up here.</EmptyState>
 *
 * ANGULAR: `<ng-content />` is the slot where projected content lands.
 *
 *   <app-empty-state title="No orders">
 *     Place one and it will show up here.
 *   </app-empty-state>
 *
 * THE BIG DIFFERENCE, and it trips people up:
 *
 * In React, `children` is a VALUE. You can inspect it, count it, wrap each
 * child, conditionally render it twice, pass it to another component.
 *
 * In Angular, projected content is COMPILED IN PLACE in the parent and simply
 * displayed at the `<ng-content>` slot. You cannot render `<ng-content>` twice,
 * and you cannot inspect what was passed. It is a hole, not a variable.
 *
 * MULTIPLE SLOTS work via `select`, which is React's "pass several elements as
 * separate props" pattern, done with CSS selectors:
 *
 *   <ng-content select="[slot=actions]" />
 *   <ng-content />                        <!-- everything else -->
 *
 * IF YOU GENUINELY NEED CHILDREN-AS-A-VALUE — conditional rendering, repeating,
 * passing down — that is `<ng-template>` + `TemplateRef`, which is Angular's
 * answer to render props. It is more ceremony than React's version. Reach for
 * it only when a slot truly cannot do the job.
 */
@Component({
  selector: 'app-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="empty">
      <div class="empty__icon" aria-hidden="true">{{ icon() }}</div>
      <h3 class="empty__title">{{ title() }}</h3>
      <p class="empty__body">
        <!-- Default content: shown when the consumer projects nothing. -->
        <ng-content>Nothing here yet.</ng-content>
      </p>
      <div class="empty__actions">
        <!-- A named slot. Consumers opt in with <button slot="actions"> -->
        <ng-content select="[slot=actions]" />
      </div>
    </div>
  `,
  styles: `
    .empty {
      text-align: center;
      padding: 3rem 1.5rem;
      border: 1px dashed var(--line);
      border-radius: 14px;
      background: var(--surface);
    }
    .empty__icon { font-size: 2rem; margin-bottom: 0.5rem; }
    .empty__title { margin: 0 0 0.35rem; font-size: 1.05rem; }
    .empty__body { margin: 0; color: var(--muted); font-size: 0.92rem; }
    .empty__actions:not(:empty) { margin-top: 1.1rem; }
  `,
})
export class EmptyState {
  readonly title = input.required<string>();
  readonly icon = input('◦');
}
