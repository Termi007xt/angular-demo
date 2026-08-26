# ADR-0007: Runtime configuration, not build-time environments

**Status:** Accepted · 2026-08-25

## Context

Two ways to give a frontend its environment-specific values:

**Build-time** — Angular's `environment.ts` files, or React's
`process.env.REACT_APP_*` / `import.meta.env`. Values are substituted during
the build, so each environment needs its own build.

**Runtime** — fetch a config document at bootstrap and provide it through DI.
One artifact promotes unchanged from dev to staging to production.

The team's instinct will be build-time, because that is what CRA and Vite made
normal.

## Decision

**Fetch `/config.json` before bootstrap completes and provide it via an
`InjectionToken`.** No `environment.ts` files.

```ts
export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG');
// provideAppInitializer fetches and stores it; the token's factory returns it
```

Feature flags travel the same way.

## Consequences

**Good.** The artifact you tested is the artifact you ship — the class of bug
where "staging passed and production broke" because they were different builds
simply cannot occur. Flipping a feature flag is a config change and a reload,
not a rebuild and a redeploy. `inject(APP_CONFIG)` is typed and non-null, so
no consumer handles a `Config | null` that cannot happen.

**Bad.** One network round-trip before the first render. On a local or
same-origin fetch this is negligible, and it replaces the splash-screen
branch that a React `useEffect`-based config loader forces into every app.

**Failure mode chosen deliberately.** If `/config.json` cannot be reached, the
app logs a warning and starts with defaults rather than refusing to boot. For a
workshop app that is right. **A production app should decide this explicitly
and record it** — "fail loudly" is often the better answer when a wrong config
is worse than no app.

**Secrets.** Anything in this file is public. There is no such thing as a
private frontend constant. Nothing sensitive goes here, ever.

## Notes

Implementation: `core/config/app-config.ts` and
`core/config/load-runtime-config.ts`. The loader also demonstrates parsing an
`unknown` response rather than casting it — the same boundary discipline as
ADR-0008.
