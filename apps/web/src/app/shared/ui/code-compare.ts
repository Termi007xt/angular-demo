import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Side-by-side React vs Angular code.
 *
 * Note `white-space: pre` and `{{ code() }}` interpolation rather than
 * `[innerHTML]`. Angular ESCAPES interpolated values automatically, so code
 * containing `<div>` renders as text instead of becoming markup.
 *
 * THIS IS A SECURITY PROPERTY, not a formatting detail. In React you get the
 * same protection from `{value}` and lose it with `dangerouslySetInnerHTML`.
 * Angular's equivalent escape hatch is `[innerHTML]` combined with
 * `DomSanitizer.bypassSecurityTrust*`. The team rule from the guide: any
 * `bypassSecurityTrust*` call requires a named reviewer sign-off. There is not
 * a single one in this repo.
 */
@Component({
  selector: 'app-code-compare',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cmp">
      <div class="cmp__side cmp__side--react">
        <div class="cmp__head">
          <span class="cmp__tag cmp__tag--react">React</span>
          <span class="cmp__title">{{ reactTitle() }}</span>
        </div>
        <pre class="cmp__code"><code>{{ react() }}</code></pre>
      </div>

      <div class="cmp__side cmp__side--angular">
        <div class="cmp__head">
          <span class="cmp__tag cmp__tag--angular">Angular</span>
          <span class="cmp__title">{{ angularTitle() }}</span>
        </div>
        <pre class="cmp__code"><code>{{ angular() }}</code></pre>
      </div>
    </div>

    @if (takeaway() !== '') {
      <p class="cmp__takeaway"><strong>Takeaway:</strong> {{ takeaway() }}</p>
    }
  `,
  styles: `
    .cmp { display: grid; gap: 0.75rem; }
    @media (min-width: 1500px) {
      .cmp { grid-template-columns: 1fr 1fr; }
    }
    .cmp__side {
      border: 1px solid var(--line);
      border-radius: 10px;
      overflow: hidden;
      background: var(--code-bg);
    }
    .cmp__head {
      display: flex; align-items: center; gap: 0.5rem;
      padding: 0.4rem 0.6rem;
      border-bottom: 1px solid var(--line);
      background: var(--surface);
    }
    .cmp__tag {
      font-size: 0.65rem; font-weight: 700; letter-spacing: 0.06em;
      text-transform: uppercase; padding: 0.12rem 0.4rem; border-radius: 4px;
    }
    .cmp__tag--react { background: #1c3f4d; color: #7fdbe8; }
    .cmp__tag--angular { background: #4a1d2b; color: #ff9bb0; }
    .cmp__title { font-size: 0.72rem; color: var(--muted); }
    .cmp__code {
      margin: 0; padding: 0.7rem 0.8rem;
      overflow-x: auto;
      font-size: 0.72rem; line-height: 1.55;
      font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
      color: var(--code-fg);
    }
    .cmp__takeaway {
      margin: 0.7rem 0 0; font-size: 0.78rem; line-height: 1.5;
      color: var(--text); background: var(--accent-soft);
      padding: 0.6rem 0.75rem; border-radius: 8px;
    }
    .cmp__takeaway strong { color: var(--accent-strong); }
  `,
})
export class CodeCompare {
  readonly reactTitle = input('');
  readonly angularTitle = input('');
  readonly react = input.required<string>();
  readonly angular = input.required<string>();
  readonly takeaway = input('');
}
