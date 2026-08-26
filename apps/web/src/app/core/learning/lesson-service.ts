import { Injectable, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { Lesson } from './lesson';

/**
 * ============================================================================
 * Reading the current route's lesson — and a legitimate use of RxJS
 * ============================================================================
 *
 * This repo's rule (from the migration guide §2.4) is:
 *
 *     Signals for state. RxJS for events and async orchestration.
 *     Bridge at the edges.
 *
 * Router navigation is an EVENT STREAM — it is push-based, it happens over
 * time, and Angular hands it to us as an Observable. So we use RxJS to filter
 * and map it, and then `toSignal()` to bridge into the signal world that the
 * rest of the app lives in.
 *
 * That is the shape you want at every RxJS boundary:
 *
 *     Observable → operators → toSignal() → everything downstream is signals
 *
 * WHAT YOU ARE NOT DOING, and why it matters:
 *
 *     ngOnInit() {
 *       this.router.events.subscribe(e => { this.lesson = …; });   // ❌
 *     }
 *
 * That version leaks (nothing unsubscribes), stores state outside a signal
 * (so in a zoneless app the UI may not update), and needs an `ngOnDestroy`.
 * `toSignal()` handles teardown automatically by tying the subscription to the
 * injection context's lifetime. There is nothing to remember.
 *
 * THE REACT EQUIVALENT would have been `useLocation()` plus a lookup table,
 * or a `useEffect` subscribing to a history listener. `toSignal` is closest in
 * spirit to a `useSyncExternalStore` — an external push source, adapted into
 * something the rendering system can read synchronously.
 */
@Injectable({ providedIn: 'root' })
export class LessonService {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /**
   * The lesson attached to the deepest activated route, or null.
   *
   * `startWith(null)` fires once immediately so the panel is correct on first
   * load, not only after the first navigation — `NavigationEnd` has already
   * happened by the time this service is first injected.
   */
  readonly current = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map(() => this.readDeepestLesson()),
      startWith(null),
      map((lesson) => lesson ?? this.readDeepestLesson()),
    ),
    { initialValue: null as Lesson | null },
  );

  /** Whether the panel is open. Plain UI state, so: a plain signal. */
  private readonly _open = signal(false);
  readonly open = this._open.asReadonly();

  toggle(): void {
    this._open.update((v) => !v);
  }

  setOpen(open: boolean): void {
    this._open.set(open);
  }

  /**
   * Walk to the deepest activated child and read its `data.lesson`.
   *
   * Nested routes each have their own `data`; the one you almost always want
   * is the leaf's. This loop is the standard idiom for it.
   */
  private readDeepestLesson(): Lesson | null {
    let route = this.route;
    while (route.firstChild !== null) {
      route = route.firstChild;
    }

    const data: unknown = route.snapshot.data['lesson'];
    return isLesson(data) ? data : null;
  }
}

function isLesson(value: unknown): value is Lesson {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    'concepts' in value &&
    'comparison' in value
  );
}
