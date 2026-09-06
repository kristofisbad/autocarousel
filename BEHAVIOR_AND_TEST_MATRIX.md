# AutoCarousel behavior and test matrix

Statuses distinguish host-independent evidence from real After Effects or
manual evidence. `PASS_NODE` never implies `PASS_AE`.

## Product behavior

| Area | Automated evidence | Real AE/manual evidence | Current |
|---|---|---|---|
| Create preflight | usable/skipped counts, managed-input exclusion, four-card minimum | atomic Create fixtures pass; visible summary manual pending | PASS_NODE + PASS_AE_AUTO |
| Immutable identity | uniqueness, exact metadata, Create result target | duplicate/import project workflow | PASS_NODE / manual pending |
| Metadata safety | adversarial delimiters, quotes, non-ASCII, lookalikes, corruption, duplicate tokens | shared and focused fixtures pass | PASS_NODE + PASS_AE_AUTO |
| Update schema | missing, duplicate and wrong-type controls refused before mutation | damaged-control fixtures pass; manual Undo pending | PASS_NODE + PASS_AE_AUTO |
| Update preservation | keyed/expression-controlled values and card order fixtures | animated/expression control fixtures pass | PASS_NODE + PASS_AE_AUTO |
| Structured results | all required fields, transport/malformed separation, mutation/rollback wording | induced host error and Undo | PASS_NODE / AE pending |
| Panel races | delayed/out-of-order gates, settings invalidation, comp context | rapid selection/composition switch | PASS_NODE / manual pending |
| Destructive target | immutable target snapshot and missing-comp refusal | change selection after opening dialog | PASS_NODE / manual pending |
| Health and Repair | healthy/legacy/repairable/orphaned/ambiguous/incompatible fixtures | Repair lifecycle passes; damaged panel workflow manual pending | PASS_NODE + PASS_AE_AUTO |
| Rename/disambiguation | exact metadata rename and layer-number UI assertions | duplicate-name Timeline workflow | PASS_NODE / manual pending |
| Parent Path geometry | comp-space transform math, parent-basis expression assertions | transformed-parent expressions pass; expanded nested/mixed/mirrored visuals pending | PASS_NODE + PASS_AE_AUTO / manual pending |
| Smooth ellipse | four vertices and cubic tangent assertions; legacy detection | AE geometry fixture passes; subjective visual pending | PASS_NODE + PASS_AE_AUTO |
| Custom path | exact layer/mask, commas/quotes, open rejection, multi-mask transport | transformed source and duplicate-name fixtures pass | PASS_NODE + PASS_AE_AUTO |
| Relative depth | base-value expression and normalized-range fixtures | different/mirrored scales | PASS_NODE / AE pending |
| Camera | live focus expression and distance setting fixtures | owned-camera and live-control fixtures pass; visual focus pull pending | PASS_NODE + PASS_AE_AUTO |
| Auto motion | origin/duration/direction expressions and staged toggle policy | evaluated time motion passes; manual toggle/scrub continuity pending | PASS_NODE + PASS_AE_AUTO |
| Fit | portrait, mixed bounds, extents and padding calculations | real stroke/text/mixed-card framing | PASS_NODE / AE pending |
| Freeze | refusal policy and real-AE harness route | focused/combined lifecycle fixture passes | PASS_NODE + PASS_AE_AUTO |
| Bake | static reduction, sampling, adjacent keys, conflicts and rollback paths | focused/combined Bake fixtures pass | PASS_NODE + PASS_AE_AUTO |
| Remove | duplicate helper detachment, user additions and damaged rigs | focused/combined lifecycle fixtures pass | PASS_NODE + PASS_AE_AUTO |
| Preview | comp ratio, real valid counts, labeled four-card invalid-selection example, host-math cases and visible Custom approximation | visual comparison and DPI | PASS_NODE / manual pending |
| Accessibility | labels, `aria-pressed`, dialog focus/escape, native controls | complete keyboard path | PASS_NODE / manual pending |
| Diagnostics | structured last-result and copy action assertions | clipboard workflow | PASS_NODE / manual pending |
| Performance | 4/20/60/100 cards, 500 comments, lookup, 3,601 Bake samples | AE playback and panel latency | PASS_NODE / AE pending |

## Required fixture catalog

| Fixture | Durable location | Status |
|---|---|---|
| Adversarial metadata names and lookalike tokens | `autocarousel_smoke.js`, AE shared helpers | PASS_NODE + PASS_AE_AUTO |
| Managed helper/card selected as input | Node fake comp, AE validation fixtures | PASS_NODE + PASS_AE_AUTO |
| Rotated/non-uniform parent-space Path | Node transform/expression fixtures, AE parent fixture | PASS_NODE; expanded visual AE pending |
| Cards with different parents and mirrored cards | expression assertions and manual plan | PARTIAL; AE pending |
| Missing/duplicate/wrong-type controls | Node schema fixtures, AE helper-damage fixture | PASS_NODE; AE pending |
| Orphaned and ambiguous rigs | Node health fixtures | PASS_NODE; panel manual pending |
| Off-center/large/small/open/closed/multi-mask paths | Node geometry/bridge fixtures, AE custom fixture | PASS_NODE; visual AE pending |
| Different base scales | Path expression/parity fixtures | PASS_NODE; visual AE pending |
| Delayed/out-of-order CEP responses | `panel_state_smoke.js` | PASS_NODE |
| Composition switching | result comp guard + panel state fixture | PASS_NODE; manual pending |
| Destructive target capture | `panel_state_smoke.js` + app integration | PASS_NODE; manual pending |
| Camera focus and distance | 3D expression fixture | PASS_NODE; AE pending |
| Auto toggle and duration continuity | source/fixture assertions | PASS_NODE; AE pending |
| Partial failure and rollback | operation-state and lifecycle fixtures | PASS_NODE; induced AE failure pending |
| Portrait and mixed-size Fit | Node Fit fixture | PASS_NODE; AE pending |
| Preview/host parity | host/panel math fixtures | PASS_NODE; visual pending |
| Large-composition performance | `autocarousel_performance.js` | PASS_NODE; AE pending |

## Verification gates

| Gate | Expected | Current |
|---|---|---|
| AutoCarousel smoke | exit 0 | PASS |
| Panel-state smoke | exit 0 | PASS |
| Performance budgets | exit 0 | PASS |
| Focused 2D AE self-test v6 | 95 passed / 0 failed / 0 skipped | PASS, AE 26.3x87 |
| Combined AE self-test v13 | 127 passed / 0 failed / 1 skip | PASS, AE 26.3x87; pre-v2 project remains manual |
| JSX syntax and ES3 scan | clean | PASS |
| CEP JS syntax | clean | PASS |
| Critical manual plan | every Critical check pass | NOT_RUN |
| Floating/docked responsive UI | narrow, short, wide, high DPI | PARTIAL: narrow floating PASS on AE 26.3; docked/wide/high-DPI pending |
| Windows/macOS install | every claimed runtime | PARTIAL: Windows AE 26.3 per-user PASS; macOS/oldest host pending |
| All eight repository smoke suites | exit 0 each | PASS, baseline and final |
