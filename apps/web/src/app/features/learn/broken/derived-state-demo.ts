import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

interface Line {
  readonly id: number;
  readonly name: string;
  readonly qty: number;
}

let nextId = 3;

/**
 * DEMO 8 — storing what you could derive.
 *
 * THE BUG: `itemCount` is kept as its own signal and updated by hand wherever
 * the lines change. `add()` remembers to update it. `removeLast()` — written
 * three weeks later by someone else — does not.
 *
 * The two values now disagree, and nothing detects it. The screen shows a cart
 * with 2 items and a badge saying 4.
 *
 * THIS IS THE MOST COMMON STATE BUG THERE IS, in any framework. It is why
 * "derive, never duplicate" is worth treating as an absolute rule rather than
 * a preference: a `computed` cannot drift, because there is nothing to keep
 * in sync.
 *
 * REACT PARALLEL: exactly the same trap with `useState` for a total alongside
 * `useState` for the list. `useMemo` was the fix there; `computed` is the fix
 * here. The difference is only that `computed` is cheap enough that there is
 * never a reason not to use it.
 */
@Component({
  selector: 'app-derived-state-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      <button type="button" class="btn btn--sm" (click)="add()">Add line</button>
      <button type="button" class="btn btn--ghost btn--sm" (click)="removeLast()">
        Remove last
      </button>
      <button type="button" class="btn btn--ghost btn--sm" (click)="reset()">Reset</button>
    </div>

    <ul class="list">
      @for (line of lines(); track line.id) {
        <li>{{ line.qty }} × {{ line.name }}</li>
      } @empty {
        <li class="muted">Empty.</li>
      }
    </ul>

    @if (broken()) {
      <p class="readout">
        Badge says: <strong [class.bad]="storedCount() !== realCount()">{{ storedCount() }}</strong>
        · Actually in the list: <strong>{{ realCount() }}</strong>
        @if (storedCount() !== realCount()) {
          <span class="warn">← they have drifted apart</span>
        }
      </p>
    } @else {
      <p class="readout">
        Badge says: <strong class="good">{{ realCount() }}</strong>
        <span class="note">— derived, so it cannot disagree with anything</span>
      </p>
    }
  `,
  styles: `
    .row { display: flex; gap: 0.5rem; margin-bottom: 0.7rem; flex-wrap: wrap; }
    .list { margin: 0 0 0.7rem; padding-left: 1.1rem; font-size: 0.86rem; }
    .muted { color: var(--muted); font-style: italic; list-style: none; margin-left: -1.1rem; }
    .readout { margin: 0; font-size: 0.84rem; }
    .bad { color: var(--danger-text); }
    .good { color: var(--success); }
    .warn { color: var(--danger-text); font-weight: 600; margin-left: 0.3rem; }
    .note { color: var(--muted); font-size: 0.78rem; }
  `,
})
export class DerivedStateDemo {
  readonly broken = input.required<boolean>();

  protected readonly lines = signal<readonly Line[]>([
    { id: 1, name: 'Aeropress Go', qty: 1 },
    { id: 2, name: 'V60 filters', qty: 2 },
  ]);

  /**
   * ❌ A stored copy of something derivable, maintained by hand.
   */
  protected readonly storedCount = signal(3);

  /**
   * ✅ Derived. Always correct, by construction.
   */
  protected readonly realCount = computed(() =>
    this.lines().reduce((total, line) => total + line.qty, 0),
  );

  protected add(): void {
    const line: Line = { id: nextId++, name: 'House blend', qty: 1 };
    this.lines.update((lines) => [...lines, line]);

    // The author of `add` remembered to keep the copy in sync.
    this.storedCount.update((n) => n + line.qty);
  }

  protected removeLast(): void {
    this.lines.update((lines) => lines.slice(0, -1));

    // …and the author of `removeLast` did not. This is not a strawman: it is
    // what happens when two people touch a file six weeks apart, and nothing
    // in the type system or the tests says the two values are related.
  }

  protected reset(): void {
    this.lines.set([
      { id: 1, name: 'Aeropress Go', qty: 1 },
      { id: 2, name: 'V60 filters', qty: 2 },
    ]);
    this.storedCount.set(3);
  }
}
