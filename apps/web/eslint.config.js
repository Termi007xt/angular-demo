// @ts-check
const eslint = require('@eslint/js');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

/**
 * ============================================================================
 * THE TEAM DIALECT, MADE MACHINE-CHECKABLE
 * ============================================================================
 *
 * This file is the enforcement half of §8 of the migration guide. A written
 * standard that is not automated lasts about one quarter.
 *
 * IT MATTERS MORE THAN USUAL FOR YOU, because most of your code will be
 * AI-written. Angular's training-data distribution is dominated by versions
 * 8–14: NgModules, *ngIf, @Input(), constructor injection, class-based guards.
 * An unguided agent reproduces that dialect confidently and fluently.
 *
 * So this config has two jobs:
 *
 *   1. Stop the old dialect reaching main.
 *   2. Give an agent a FEEDBACK LOOP. `npm run lint` produces rule names and
 *      line numbers — machine-readable correction an agent can act on without
 *      you reviewing every line by hand. Tell your agent to run it and fix
 *      what it reports before handing work back.
 *
 * WHAT LINT CANNOT CATCH — and this is worth knowing precisely, because it
 * tells you where human review is still mandatory:
 *
 *   · mutating an array instead of replacing it     (demo 1)
 *   · an effect() that derives state or fetches     (demo 3)
 *   · storing what should be derived                (demo 8)
 *   · a missing DTO→domain mapper
 *   · a wrong RxJS operator (mergeMap where switchMap belongs)
 *
 * Those are semantic. They need eyes, or a test. See docs/diagnosis-runbook.md.
 */
module.exports = tseslint.config(
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      ...tseslint.configs.recommended,
      ...tseslint.configs.stylistic,
      ...angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      /* --- The dialect: modern Angular only ------------------------------ */

      // Never write an NgModule.
      '@angular-eslint/prefer-standalone': 'error',

      // inject() rather than constructor parameter injection.
      '@angular-eslint/prefer-inject': 'error',

      // input()/output() rather than @Input()/@Output().
      '@angular-eslint/prefer-signals': 'error',
      '@angular-eslint/prefer-output-emitter-ref': 'error',

      // An empty or trivial lifecycle hook is dead weight. (Note: a lifecycle
      // hook that does real work is fine — see the Ticker in the /learn lab,
      // which legitimately needs ngOnInit to read a required input.)
      '@angular-eslint/no-empty-lifecycle-method': 'error',

      // Selector hygiene: app- prefix, kebab-case elements, camelCase attrs.
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: 'app', style: 'kebab-case' },
      ],
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: 'app', style: 'camelCase' },
      ],

      /* --- TypeScript rules that carry real weight ----------------------- */

      // `any` is banned. It propagates silently and switches off type checking
      // for everything it touches — including templates. See /learn demo 6.
      '@typescript-eslint/no-explicit-any': 'error',

      // Every `!` is a place you told the compiler to stop helping.
      '@typescript-eslint/no-non-null-assertion': 'error',

      // Unused code accumulates fastest in generated code.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },

  {
    files: ['**/*.html'],
    extends: [
      ...angular.configs.templateRecommended,
      ...angular.configs.templateAccessibility,
    ],
    rules: {
      /**
       * Accessibility rules are ERRORS, not warnings.
       *
       * The production checklist in the migration guide lists a11y, and a11y
       * warnings are the single most-ignored category of lint output in
       * frontend work. Promoting them removes the choice.
       */
      // @if / @for / @switch only — never *ngIf / *ngFor / *ngSwitch.
      '@angular-eslint/template/prefer-control-flow': 'error',

      /**
       * `no-call-expression` is DELIBERATELY OFF. This is a considered
       * decision, not an oversight, and it is worth understanding.
       *
       * The rule exists to catch the /learn demo 4 bug: calling a method from
       * a template re-invokes it on every change detection cycle.
       *
       * But it predates signals, and READING A SIGNAL IS A CALL EXPRESSION.
       * `count()`, `user()`, `items()`, `product().name` — every single one
       * trips it. Enabled here, it produced 241 warnings across this codebase,
       * every one of them on correct, idiomatic v22 code.
       *
       * A rule that fires 241 times on correct code is worse than no rule: the
       * team learns that lint output is noise, and then misses the errors that
       * matter. Signal-to-noise is a real property of a lint config, and it
       * has to be defended.
       *
       * SO WHAT CATCHES DEMO 4 INSTEAD? Human review. It is on the PR
       * checklist in docs/agent-rules/CLAUDE.md and in the diagnosis runbook.
       * Being honest about which rules you cannot automate is more useful than
       * pretending the config covers everything — see the "what lint cannot
       * catch" list at the top of this file.
       *
       * If a future @angular-eslint release ships a signals-aware version of
       * this rule, turn it back on.
       */
      '@angular-eslint/template/no-call-expression': 'off',
    },
  },

  {
    // React reference files are read-only teaching material, never compiled.
    ignores: [
      '**/*.react-reference.tsx',
      'dist/**',
      '.angular/**',
      'node_modules/**',
    ],
  },
);
