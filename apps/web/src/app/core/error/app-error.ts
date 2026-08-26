/**
 * ============================================================================
 * AppError — a discriminated union instead of optional-field soup
 * ============================================================================
 *
 * THE SHAPE YOU PROBABLY USED IN REACT
 *
 *   const [data, setData]       = useState(null);
 *   const [loading, setLoading] = useState(false);
 *   const [error, setError]     = useState(null);
 *
 * Three independent booleans/objects can express states that cannot happen:
 * loading AND error, data AND loading, error with stale data still rendered.
 * Nothing stops you, so eventually something does it, and the UI flickers in
 * a way nobody can reproduce.
 *
 * A DISCRIMINATED UNION makes the impossible states unrepresentable. Every
 * value has a `kind`, and TypeScript narrows on it: inside
 * `if (error.kind === 'validation')` the compiler KNOWS `fieldErrors` exists,
 * and it knows `status` does not.
 *
 * This is one of the highest-value TypeScript habits to build early, and it
 * has nothing to do with Angular — it will improve your React code too.
 */
export type AppError =
  /** The request never reached the server. Offline, DNS, connection refused. */
  | { readonly kind: 'network'; readonly message: string }
  /** The server answered with a non-2xx status we do not handle specially. */
  | { readonly kind: 'http'; readonly status: number; readonly message: string }
  /** 422 — the server rejected specific fields. Drives inline form errors. */
  | {
      readonly kind: 'validation';
      readonly message: string;
      readonly fieldErrors: Readonly<Record<string, string>>;
    }
  /** 401/403 — not signed in, or not allowed. */
  | { readonly kind: 'unauthorized'; readonly message: string }
  /** Anything we genuinely did not anticipate. */
  | { readonly kind: 'unknown'; readonly message: string };

/**
 * A human-readable message for any AppError.
 *
 * NOTE THE `default` BRANCH. Assigning to `never` makes the compiler fail the
 * build if someone adds a new variant to `AppError` and forgets to handle it
 * here. This is "exhaustiveness checking", and it is the reason unions beat
 * enums and beat string constants: the compiler maintains your switch
 * statements for you.
 *
 * Try it: add `| { kind: 'timeout' }` to AppError above and run `npm run
 * typecheck`. The error points at this line.
 */
export function describeError(error: AppError): string {
  switch (error.kind) {
    case 'network':
      return 'We could not reach the server. Check that the API is running on port 4000.';
    case 'http':
      return error.status >= 500
        ? 'The server had a problem. Trying again usually works.'
        : error.message;
    case 'validation':
      return error.message;
    case 'unauthorized':
      return 'You need to sign in to see this.';
    case 'unknown':
      return error.message;
    default: {
      const exhaustive: never = error;
      return String(exhaustive);
    }
  }
}

/** Type guard — useful because `httpResource().error()` is typed `unknown`. */
export function isAppError(value: unknown): value is AppError {
  return (
    typeof value === 'object' &&
    value !== null &&
    'kind' in value &&
    typeof (value as { kind: unknown }).kind === 'string'
  );
}

/** Narrow anything thrown into an AppError, so the UI never handles `unknown`. */
export function toAppError(value: unknown): AppError {
  if (isAppError(value)) {
    return value;
  }
  if (value instanceof Error) {
    return { kind: 'unknown', message: value.message };
  }
  return { kind: 'unknown', message: 'Something went wrong.' };
}
