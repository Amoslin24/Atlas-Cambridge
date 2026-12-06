# Atlas Essence: isolated experiment

Baseline: Atlas Classic V1.12.4, main commit adb050dbac461695c79c8628b8e304ea3b42d798.

Do not merge this experiment until all parity and data-preservation checks have been completed. No production deployment. The branch-local workflow serves both implementations on localhost with synthetic fixture data only.

## Round 1

- Source characters: 439334 → 398106 (9.38% reduction).
- UTF-8 bytes: 489890 → 441589.
- Removed superseded definitions and historical wrapper chains; preserved Cambridge scoring, data keys and schema, migration, teaching and feedback rules.
- 10 initial page-output checks and 18 follow-up comparisons passed in a minimal DOM stub, not a full browser. Isolated Chromium regression: https://github.com/Amoslin24/Atlas-Cambridge/actions/runs/47590322519 .

## Acceptance

Functional parity, data preservation and readability take priority over the stretch goal of 130–180k source characters. Existing production behavior is the baseline, except known defects must be fixed and tested separately (not hidden in a size-reduction experiment). Next candidates: consolidate profile/directory and settings wrappers; extract reusable view components; consolidate evidence indexing; verify all native/legacy backup paths, especially teaching notes. Measure total readable application source, never only minified bundle size. No real student records in repository or CI.
