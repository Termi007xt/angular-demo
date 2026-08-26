/**
 * ============================================================================
 * The Lesson model — teaching content as typed data
 * ============================================================================
 *
 * WHY THIS EXISTS AS DATA RATHER THAN PROSE IN A COMMENT
 *
 * This repo teaches at three scopes, and each has exactly one home:
 *
 *   "why is THIS LINE like that"      → an inline // comment in the code
 *   "what is THIS SCREEN teaching"    → a Lesson object, rendered in the app
 *   "how do these fit together"       → docs/*.md
 *
 * One source per scope means nothing can drift out of sync with anything else.
 * If the screen-level narrative also lived in comments, the explain panel and
 * the comments would disagree within a month.
 *
 * A SIDE BENEFIT: because lessons are typed data, adding a screen without
 * teaching content is a COMPILE ERROR at the route table. The curriculum
 * cannot silently develop holes.
 */

/** One Angular concept demonstrated on a screen. */
export interface Concept {
  /** e.g. "httpResource" */
  readonly name: string;
  /** What it does, in one sentence. */
  readonly whatItIs: string;
  /** Why Angular chose this design — the part that makes it stick. */
  readonly whyAngularDoesThis: string;
  /** The React code or API you would have reached for instead. */
  readonly reactEquivalent: string;
  /** Repo-relative path to read next. */
  readonly file: string;
}

/** A mistake this screen is positioned to prevent. */
export interface Gotcha {
  /** What you would SEE going wrong. */
  readonly symptom: string;
  /** What is actually happening. */
  readonly cause: string;
  /** What to do about it. */
  readonly fix: string;
}

/** A question a React developer predictably asks on this screen. */
export interface QA {
  readonly question: string;
  readonly answer: string;
}

/** A side-by-side code comparison. */
export interface CodeSample {
  readonly reactTitle: string;
  readonly react: string;
  readonly angularTitle: string;
  readonly angular: string;
  /** The one sentence a reader should leave with. */
  readonly takeaway: string;
}

export interface Lesson {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly concepts: readonly Concept[];
  readonly comparison: CodeSample;
  readonly gotchas: readonly Gotcha[];
  readonly questions: readonly QA[];
}

/**
 * Route `data` carrying a lesson.
 *
 * Angular's `Route['data']` is typed `Data` (an index signature of `any`),
 * which would let a typo through silently. Declaring our own interface and
 * using it at the route table restores type safety at the one place it
 * matters.
 */
export interface LessonRouteData {
  readonly lesson: Lesson;
}
