import { HttpClient } from '@angular/common/http';
import {
  EnvironmentProviders,
  Injectable,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { APP_CONFIG, AppConfig, FALLBACK_CONFIG } from './app-config';

/**
 * ============================================================================
 * Fetch /config.json BEFORE the app renders
 * ============================================================================
 *
 * `provideAppInitializer` runs a function during bootstrap and — if it returns
 * a Promise — Angular waits for it before rendering the first component.
 *
 * THE REACT EQUIVALENT, and why it was awkward:
 *
 *   function Root() {
 *     const [config, setConfig] = useState(null);
 *     useEffect(() => { fetch('/config.json').then(r => r.json()).then(setConfig); }, []);
 *     if (!config) return <Splash />;              // ← every app grows this
 *     return <ConfigContext.Provider value={config}><App /></ConfigContext.Provider>;
 *   }
 *
 * That works, but the `if (!config) return <Splash />` line leaks into your
 * type system forever: every downstream consumer sees `Config | null` even
 * though config is guaranteed present by the time they render.
 *
 * Here the gate is at bootstrap, so `inject(APP_CONFIG)` is simply `AppConfig`.
 * No null. No splash-state branch in application code.
 *
 * WHAT `makeEnvironmentProviders` IS
 * It bundles several providers into one value you can drop into
 * `app.config.ts`. This is the `provideX()` convention you see everywhere in
 * modern Angular — `provideRouter()`, `provideHttpClient()` — and it is the
 * replacement for the old `SomeModule.forRoot()` pattern. When you write a
 * feature that needs its own providers, ship it as a `provideThing()` function.
 */

/**
 * Holds the config between "the initializer fetched it" and "something
 * injected APP_CONFIG".
 *
 * WHY A SERVICE RATHER THAN A MODULE-LEVEL `let`
 * A module-level variable would work in this app and break in a server-side
 * rendered one, where a single Node process serves many users and module
 * state is shared between them. Keeping it in a DI-scoped service means each
 * injector gets its own — the habit costs nothing here and saves a genuinely
 * nasty bug later.
 */
@Injectable({ providedIn: 'root' })
class RuntimeConfigHolder {
  private value: AppConfig | null = null;

  set(config: AppConfig): void {
    this.value = config;
  }

  require(): AppConfig {
    if (this.value === null) {
      // Reaching here means something injected APP_CONFIG before the
      // initializer finished — which should be impossible. Throwing beats
      // silently returning defaults, because a silent default is a bug you
      // find in production instead of at startup.
      throw new Error(
        'APP_CONFIG was injected before the runtime config finished loading.',
      );
    }
    return this.value;
  }
}

/** DTO (what the wire sends) → domain (what our app means). */
function toAppConfig(dto: unknown): AppConfig {
  // `unknown`, not `any`. We received JSON from outside the type system, so we
  // have to actually check it. `any` here would switch off type checking for
  // everything downstream — including templates.
  //
  // A production app would use Zod or Valibot to parse-and-type in one step.
  // This hand-rolled version is deliberate: it shows what the library is doing
  // for you, in about fifteen lines.
  if (typeof dto !== 'object' || dto === null) {
    return FALLBACK_CONFIG;
  }

  const raw = dto as Record<string, unknown>;
  const flags = raw['feature_flags'];

  return {
    apiBaseUrl: typeof raw['api_base_url'] === 'string' ? raw['api_base_url'] : FALLBACK_CONFIG.apiBaseUrl,
    currency: typeof raw['currency'] === 'string' ? raw['currency'] : FALLBACK_CONFIG.currency,
    featureFlags:
      typeof flags === 'object' && flags !== null
        ? (flags as Readonly<Record<string, boolean>>)
        : FALLBACK_CONFIG.featureFlags,
  };
}

export function provideRuntimeConfig(): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideAppInitializer(async () => {
      // `inject()` works here because an initializer runs inside an injection
      // context. This is the one rule that replaces React's rules of hooks:
      // not "don't call it conditionally", but "call it somewhere Angular has
      // an injector available" — field initialisers, constructors, and
      // functions Angular invokes for you, like this one.
      const http = inject(HttpClient);
      const holder = inject(RuntimeConfigHolder);

      try {
        const dto = await firstValueFrom(http.get<unknown>('/config.json'));
        holder.set(toAppConfig(dto));
      } catch {
        console.warn(
          '[config] /config.json could not be loaded — is the API running on :4000? Falling back to defaults.',
        );
        holder.set(FALLBACK_CONFIG);
      }
    }),

    {
      provide: APP_CONFIG,
      useFactory: (): AppConfig => inject(RuntimeConfigHolder).require(),
    },
  ]);
}
