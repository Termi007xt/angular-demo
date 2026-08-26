import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthStore } from '../../../core/auth/auth-store';

/**
 * A deliberately fake sign-in: type any name and you are "signed in".
 *
 * It exists to make two things demonstrable:
 *   1. the auth interceptor attaching a bearer token (watch the API terminal)
 *   2. the functional route guard redirecting, and then returning you to where
 *      you were trying to go
 *
 * `returnTo` comes from the guard as a query param. Reading it via
 * `input()` works because withComponentInputBinding() binds query params to
 * inputs too — not just path params. That is easy to miss and genuinely
 * useful.
 */
@Component({
  selector: 'app-sign-in-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="signin">
      <h1 class="signin__title">Sign in</h1>
      <p class="signin__lede">
        There is no real authentication here. Type any name — it becomes a
        bearer token that the auth interceptor attaches to every request. Watch
        the api terminal to see it arrive.
      </p>

      <form (submit)="$event.preventDefault(); go()">
        <div class="field">
          <label class="field__label" for="name">Your name</label>
          <input
            id="name"
            class="field__input"
            type="text"
            [value]="name()"
            (input)="onInput($event)"
            placeholder="Ada Lovelace"
            autocomplete="name"
          />
        </div>

        <button type="submit" class="btn" [disabled]="name().trim() === ''">
          Sign in
        </button>
      </form>
    </section>
  `,
  styles: `
    .signin {
      max-width: 26rem;
      margin: 3rem auto;
      padding: 1.6rem 1.7rem;
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: var(--radius);
    }
    .signin__title { margin: 0 0 0.4rem; font-size: 1.3rem; }
    .signin__lede {
      margin: 0 0 1.2rem;
      color: var(--muted);
      font-size: 0.86rem;
      line-height: 1.6;
    }
  `,
})
export class SignInPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  /**
   * Bound from `?returnTo=…` by withComponentInputBinding().
   * Optional, so a plain `input<string>()` with no default — its type is
   * `string | undefined`, which the guard below handles explicitly.
   */
  readonly returnTo = input<string>();

  protected readonly name = signal('');

  protected onInput(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.name.set(target.value);
    }
  }

  protected go(): void {
    const name = this.name().trim();
    if (name === '') {
      return;
    }

    this.auth.signIn(name);

    const destination = this.returnTo();
    void this.router.navigateByUrl(destination ?? '/orders');
  }
}
