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

## Round 2 — direct composition and shared table component

- Source: 398106 → 391414 characters; cumulative reduction 10.91% (47920 characters).
- Student routes, directory, profile and settings now composed directly; removed obsolete student editors. 19 standard tables now share a semantic table component.
- 32 exact output comparisons passed using a minimal DOM stub, including pending levels, archived students, no-exam profiles, recovery snapshots, and teaching pages.
- Round 1 isolated Chromium regression passed (47590322519). Round 2 application regression [{"id":47622706517,"status":"completed","conclusion":"success"}]. Expanded browser parity workflow (18 routes at each viewport) [{"id":47622825582,"status":"in_progress","conclusion":null}].
- Production main remains unchanged. No scoring, persistence or migration semantics deliberately changed; known native-merge notes issue remains a separate repair item.

## Round 3 — unified evidence query scope

- Source: 391414 → 394465 characters (added 3051 for indexing and scope lifecycle); cumulative reduction 10.21%.
- Shared lazy student/exam/record/roster indexes, scoped to synchronous render or analysis. One multi-stream evidence traversal replaces 18 availability queries; existing point, conflict, raw-score and official recommendation semantics preserved on tested inputs. No long-lived derived cache or persistence/schema change.
- 246 JSON/HTML equality checks against Classic, including missing data, archive, official grades, zero, same-day conflict and in-place mutation between scopes.
- Synthetic benchmark: 240 students, 96 exams, 2,880 records; median of three batches, JavaScript runtime (not browser/UI timing). Classic → Essence: group availability 14.8 → 6.6 ms; student profile 5.7 → 1.05 ms; class priorities 2.4 → 2.2 ms; 30-student progression 168 → 14.33 ms. Outputs equal for all four benchmarks. These timings are environment-dependent, not production measurements.
- Round 2 expanded Chromium route parity passed (47622825582). Round 3 isolated browser and calculation parity status: [{"sha":"83f53f9cee489f40a68c257758ebf1b118f0ef79","runs":[{"id":47623914241,"status":"completed","conclusion":"success"}]},{"sha":"6bbf3de12c4f68e5d6214e16b40ee8787f7b5015","runs":[{"id":47624028815,"status":"in_progress","conclusion":null}]}]. Production unchanged; native backup notes merge remains a separate known defect.

## Round 4 — declarative field composition

- Source: 394465 → 394037 characters; cumulative reduction 10.31%.
- Feedback sections and intervention fields now use shared declarations and a renderer; student fields use a shared renderer with explicit locked school ID. Form labels, hints, action handlers, validation and storage behavior intentionally unchanged.
- Assessment editor composes setup, optional event context, collapsible setup, score import preview and grid directly; removed three historical wrappers. Growth action now composed directly.
- 19 exact HTML checks across feedback versions/stages, student forms and growth route; 32 exact assessment editor HTML checks across KET/PET-style and YLE fixtures, locked/unlocked, event/non-event and disclosure states. Previous expanded Round 3 Chromium calculation parity passed (47624028815).
- Round 4 browser runs: {"first":[{"id":47624867563,"status":"in_progress","conclusion":null}],"latest":[{"id":47624922328,"status":"in_progress","conclusion":null}]}. No production changes. This is initial declarative adoption, not a complete schema-driven application rewrite.

## Round 4 verification and preview release gate — 2026-12-06

- Latest Round 4 Chromium workflow completed successfully: https://github.com/Amoslin24/Atlas-Cambridge/actions/runs/47624922328 (tested application commit `1b49cb91416b048d3784ba9cef4874e2f3c60f10`). This confirms the workflow's synthetic browser regression and parity checks, not real student-data acceptance.
- An interactive public preview must use a separate origin or a fully verified independent storage namespace, including all recovery and backup keys. Start with synthetic records only; no automatic import, migration, or writes to Classic. Verify reload, backup/restore and both mobile and desktop before advertising a preview URL.
- Next architecture target: declarative route and feature registry, with explicit access to state, reusable view contracts and unchanged scoring semantics. Compare generated output and saved data against the immutable Classic baseline before counting any code reduction.
- No experimental Pages URL is verified yet. Do not present the Classic URL as the experiment; keep production main unchanged.

## Round 5 — declarative navigation registry

- Source: 394037 → 394329 characters (+292); cumulative reduction from Classic: 10.25%. This round improves structure rather than source size.
- One `ROUTES` declaration now owns six main routes, 20 specialized views, view guards, settings navigation reset and assessment post-render hook. The previous navigation table, four subroute dispatchers, `go` wrapper and `render` wrapper are removed. Existing page functions, storage schema, scoring and evidence calculations remain unchanged.
- Two inline scripts passed JavaScript syntax checks. Full Classic parity/browser regression for application commit `71c495bb6287c7d94fb2cecc861128492a8fda30`: https://github.com/Amoslin24/Atlas-Cambridge/actions/runs/47642321297 (pending at the time of this record). Do not promote R5 preview until it passes.
- Round 4 preview was added at `essence/index.html` on main without changing Classic `index.html`. All nine storage keys have independent preview prefixes. The synthetic same-origin storage sentinel/browser test passed at 390 and 1280 pixels: https://github.com/Amoslin24/Atlas-Cambridge/actions/runs/47641595496 . Live Pages delivery has not been independently verified; use synthetic data only.

## Round 6A — Universal UI primitives

- Source: 394329 → 393662 characters (-667); cumulative reduction vs Classic 10.40%. Four shared renderer functions (`panelHeading`, `growthEntry`, `scoreTrack`, `axisTrack`) replace 34 duplicated call sites: 26 panel headings, 4 growth entry blocks and 4 score tracks across student profile, parent report, cohort analysis, migration, evidence and teaching views. The axis wrapper deliberately preserves distinct official/practice low-score color policies; escaping and generated markup are retained.
- Seven exact primitive output comparisons passed, including missing score, true zero, nonzero official axis minimum, grouped heading actions and entry markup. Both application scripts parsed successfully. No intentional changes to scoring, data model, storage, styles, or interactions.
- Round 6 application commit `a7b773e24fdcf2f10da9cb0397273fbcd4ad1610`; Classic parity/browser regression: https://github.com/Amoslin24/Atlas-Cambridge/actions/runs/47644991759 (pending at record time). Do not publish until verified.
- Round 5 full Classic parity passed (47642321297), was promoted to main preview-only commit `0e208bbffe7834198ce52b2de9561d37002bbf59`, and its independent same-origin preview browser test passed (47644546297). Classic root file unchanged. Live Pages availability is still not independently verified.
- Next: continue profile component extraction into score cards, history/secondary panels and shared evidence cards; then evaluate schema-driven page composition. Measure total readable code and preserve behavior, not just shared markup count.

## Round 6B — declarative student profile composition

- Source: 393662 → 394488 characters (+826); cumulative reduction vs Classic 10.21%. Added a shared render context and an ordered `PROFILE_SECTIONS` registry of nine view components, with `composeViews` as the reusable composition function. Header, assessment selector, score section, trend, comparison, exam history and growth entry extracted from the original monolithic profile. The order of rendering, selected exam behavior and existing event handlers are preserved by design. No scoring, data schema or storage changes.
- 10 exact HTML comparisons against R6A profile with deterministic stub dependencies passed: normal practice, no exam, missing record, absent, full score with estimated Scale, official, archived/escaped name, unavailable comparison, single-skill scope and zero overall. Both inline scripts parsed successfully. These are isolated view tests, not full-browser acceptance.
- R6A full Classic parity workflow completed successfully (47644991759). R6B application commit `97959ffa67252c393bd6ddf3ef6037e9c0367f8c`; full regression https://github.com/Amoslin24/Atlas-Cambridge/actions/runs/47646978738 pending at record time. Do not promote R6B before acceptance.
- Next: reuse `composeViews` for another complex view and consolidate duplicate report/profile evidence presentation only where display and calculation contracts agree. The 50% source-reduction goal remains a stretch objective, not an achieved outcome.

## Round 6C — shared profile/report score-axis model

- Source: 394488 → 394296 characters (-192); cumulative reduction vs Classic 10.25%. Shared `partAxes`, `officialAxes` and `officialAxisRange` now serve both teacher profile and parent report. Scope, missing-value labels, official score ranges and low-score display policies remain distinct. No deliberate scoring, storage or schema changes.
- 93 exact model comparisons passed for synthetic KET, Movers and FCE fixtures, including zero, missing, invalid string marks, incomplete official skills and scoped reports. Both inline scripts parsed successfully. Full regression: https://github.com/Amoslin24/Atlas-Cambridge/actions/runs/47659790468 (pending at record time), application commit `f99204cf745fb07bddfdf4667346070530e78f20`. Do not promote before full acceptance.
- R6B Classic parity passed (47646978738); promoted to preview-only main commit `0b91772ad282f5b9e03925540b8b7e4283040ecf`. Nine isolated storage keys retained; same-origin preview regression triggered at `8637800bb4bfb3589933acb8683f3c7d9759e5a2`. Live Pages delivery is not independently verified; use synthetic data only.
- Next: inspect repeated calculation and evidence indexing paths; assess component and data-model consolidation by measurable source reduction and parity, not additional abstractions alone.
