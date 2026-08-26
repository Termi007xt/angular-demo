import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

interface Row {
  readonly id: number;
  readonly label: string;
}

/**
 * DEMO 2 — `track $index` on data that reorders.
 *
 * THE BUG: `track` tells Angular which DOM node belongs to which item. With
 * `$index`, "the item at position 0" is the identity — so when the list
 * reorders, Angular keeps the DOM nodes where they are and just rewrites their
 * text.
 *
 * Anything the DOM node owns that Angular does not manage — the text you typed
 * into an uncontrolled input, focus, scroll position, text selection, CSS
 * animation state — stays with the POSITION instead of following the ITEM.
 *
 * WHY THIS IS WORSE THAN REACT'S VERSION: React's `key` has the same
 * semantics, but React reconciles a virtual tree and often re-renders enough
 * to mask it. Angular updates the real DOM directly, so the damage is
 * immediate and visible. That is why `track` is MANDATORY here and `key` is
 * merely warned about there.
 */
@Component({
  selector: 'app-track-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="hint">
      Type something into the first input, then press Shuffle. In
      <strong>Broken</strong> mode your text stays in row 1 while the coffee
      names move around it. In <strong>Fixed</strong> mode the text travels with
      its row.
    </p>

    <div class="row">
      <button type="button" class="btn btn--sm" (click)="shuffle()">Shuffle rows</button>
    </div>

    @if (broken()) {
      <!-- ❌ track $index — identity is the POSITION -->
      <ul class="list">
        @for (row of rows(); track $index) {
          <li class="item">
            <span class="item__label">{{ row.label }}</span>
            <input class="field__input item__input" placeholder="Type a note…" />
          </li>
        }
      </ul>
    } @else {
      <!-- ✅ track row.id — identity is the ITEM -->
      <ul class="list">
        @for (row of rows(); track row.id) {
          <li class="item">
            <span class="item__label">{{ row.label }}</span>
            <input class="field__input item__input" placeholder="Type a note…" />
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .hint { margin: 0 0 0.7rem; font-size: 0.8rem; color: var(--muted); line-height: 1.55; }
    .row { margin-bottom: 0.7rem; }
    .list { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.4rem; }
    .item { display: grid; grid-template-columns: 9rem minmax(0, 1fr); gap: 0.6rem; align-items: center; }
    .item__label { font-size: 0.84rem; }
    .item__input { padding: 0.3rem 0.5rem; font-size: 0.82rem; }
  `,
})
export class TrackDemo {
  readonly broken = input.required<boolean>();

  protected readonly rows = signal<readonly Row[]>([
    { id: 1, label: 'Ethiopia Guji' },
    { id: 2, label: 'Colombia Huila' },
    { id: 3, label: 'Kenya Nyeri' },
    { id: 4, label: 'Brazil Cerrado' },
  ]);

  protected shuffle(): void {
    this.rows.update((rows) => {
      // Rotate rather than randomise, so the movement is predictable and the
      // effect is obvious rather than confusing.
      const [first, ...rest] = rows;
      return first === undefined ? rows : [...rest, first];
    });
  }
}
