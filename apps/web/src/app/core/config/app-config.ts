import { InjectionToken } from '@angular/core';

/**
 * ============================================================================
 * RUNTIME CONFIGURATION — the InjectionToken pattern
 * ============================================================================
 *
 * WHAT THIS IS
 * An `InjectionToken` is a typed key you can inject. It is how you make
 * something injectable that is NOT a class — a config object, a feature-flag
 * map, a base URL, a third-party SDK instance.
 *
 * HOW YOU WOULD HAVE DONE THIS IN REACT
 *
 *   // Option A — a module of constants
 *   export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
 *
 *   // Option B — context
 *   const ConfigContext = createContext<Config | null>(null);
 *   <ConfigContext.Provider value={config}>…</ConfigContext.Provider>
 *   const config = useContext(ConfigContext);  // possibly null, forever
 *
 * WHAT THIS BUYS YOU OVER BOTH
 *
 *   Option A is substituted at BUILD time. Every environment therefore needs
 *   its own build, which means the artifact you tested is not the artifact you
 *   shipped. This token is filled at RUNTIME from /config.json, so one build
 *   promotes dev → staging → prod untouched.
 *
 *   Option B works, but `useContext` returns `Config | null` and every
 *   consumer has to handle a null that can never actually happen. There is
 *   also no way to swap it in a unit test without rendering a provider tree.
 *   With DI, `inject(APP_CONFIG)` is typed `AppConfig`, non-null, and a test
 *   swaps it with one line:
 *
 *     TestBed.configureTestingModule({
 *       providers: [{ provide: APP_CONFIG, useValue: testConfig }],
 *     });
 *
 * WHY THE STRING ARGUMENT
 * `'APP_CONFIG'` is a human-readable label used only in error messages. It is
 * not an identifier — two tokens with the same string are still different
 * tokens. Token identity is the object itself, which is why this pattern has
 * none of the collision problems a string-keyed registry would have.
 */

/**
 * The DOMAIN shape of configuration — camelCase, the vocabulary our UI uses.
 * The API sends `snake_case` (see `RuntimeConfigDto`), and the mapper in
 * load-runtime-config.ts translates. Even for something this small, the
 * boundary is typed. That is the habit.
 */
export interface AppConfig {
  readonly apiBaseUrl: string;
  readonly currency: string;
  readonly featureFlags: Readonly<Record<string, boolean>>;
}

export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG');

/**
 * Used when /config.json cannot be reached.
 *
 * A workshop app that refuses to start because the API is down is a bad
 * workshop app. In a real product you would decide deliberately between
 * "fail loudly" and "degrade" — and you would write that decision in an ADR
 * rather than leaving it to whoever wrote the loader.
 */
export const FALLBACK_CONFIG: AppConfig = {
  apiBaseUrl: '/api',
  currency: 'USD',
  featureFlags: {
    recommendations: true,
    gift_wrap: true,
    explain_panel: true,
  },
};
