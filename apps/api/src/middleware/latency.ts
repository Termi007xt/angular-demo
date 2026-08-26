import type { RequestHandler } from 'express';

/**
 * Artificial latency and artificial failure.
 *
 * WHY A TEACHING API DELIBERATELY MISBEHAVES:
 *
 * On localhost every request completes in 2ms and never fails. That is the
 * worst possible environment for learning frontend data handling, because
 * every loading state, every error state, every race condition and every
 * cancellation bug is invisible. Developers then ship the first code that
 * "worked on my machine".
 *
 * These helpers make the interesting cases happen on demand:
 *
 *   slow(1200)  → you can SEE a loading state, and you can see @defer work
 *   flaky(0.4)  → you can SEE the retry interceptor and the error UI
 *   jitter(...) → responses come back OUT OF ORDER, which is what makes
 *                 switchMap necessary in the typeahead
 *
 * The jitter one matters most. A typeahead that calls the API on every
 * keystroke will, on a real network, sometimes render the results for "sh"
 * AFTER the results for "shoe" — because the earlier request finished later.
 * On localhost that never happens, so the bug ships. Here it happens
 * constantly, and `switchMap` visibly fixes it.
 */

/** Delay every response by `ms` milliseconds. */
export function slow(ms: number): RequestHandler {
  return (_req, _res, next) => {
    setTimeout(next, ms);
  };
}

/**
 * Fail with 503 a fraction of the time.
 * @param rate 0..1 — probability of failure. 0.4 means ~40% of calls fail.
 */
export function flaky(rate: number): RequestHandler {
  return (_req, res, next) => {
    if (Math.random() < rate) {
      res.status(503).json({
        message: 'Recommendation engine is warming up. Try again.',
      });
      return;
    }
    next();
  };
}

/**
 * Random delay between `min` and `max` ms, so concurrent requests resolve in
 * an unpredictable order. This is what makes stale-response bugs reproducible.
 */
export function jitter(min: number, max: number): RequestHandler {
  return (_req, _res, next) => {
    setTimeout(next, min + Math.random() * (max - min));
  };
}
