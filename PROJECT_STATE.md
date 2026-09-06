# AutoCarousel project state

Last updated: 2026-09-01
Repository baseline: `98f5c64458a5f686e2b641f15cb151e625821c6f`
Current phase: Phase 9 — verification and delivery

Delivery note: on 2026-09-01 the user explicitly requested commit and push with
the remaining manual/cross-platform gates deferred for optional later testing.
Those gates remain recorded as unverified; this note does not convert them to
passes.

## Current outcome

AutoCarousel v8 implementation is feature-complete for the scoped build. The
ownership format, executable schema, structured bridge, health/Repair/Rename,
panel request gating, exact Custom masks, parent-safe Path expressions, motion
policy, Fit, Freeze/Bake/Remove lifecycle, presets, preview context,
accessibility state and diagnostics are implemented. Node smoke, panel-state,
performance, focused AE and combined AE fixtures are green at this checkpoint.

Docked/high-DPI UI, keyboard, expanded visual geometry and cross-OS checks
remain release gates rather than inferred passes. Windows AE 26.3 per-user
installation, menu registration and a narrow floating-panel render passed. The
repository still contains unrelated changes in `tools/Figma To Ae` and
`tools/Project Alpha`; they remain outside this task and must not be staged or
committed.

## Version and runtime state

- User, expression, manifest and visible panel version: v8 / 8.0.0.
- Metadata ownership version: `AC_META:v8`.
- Structured host result version: 1.
- CEP manifest/runtime floor: CSXS 9.0.
- Declared AE target: AEFT 16.0–99.9.
- Installed local Windows host: Adobe After Effects 2026.
- WSL environment: Linux 6.18.33.2-microsoft-standard-WSL2, x86_64.
- Node: v24.18.0.
- Focused AE harness: 2D self-test v6, expected 95 passed / 0 failed /
  0 skipped; **PASS** on AE 26.3x87.
- Combined AE harness: self-test v13, expected 127 passed / 0 failed /
  1 intentional legacy-fixture skip; **PASS** on AE 26.3x87.

## Baseline evidence

All eight repository smoke suites passed before implementation on 2026-08-31
at the recorded baseline commit. The baseline expected focused/combined AE
counts were 89/121; those harnesses were not run because they require an empty
interactive AE project.

## Implemented checkpoints

### Ownership and schema

- One bounded, percent-encoded, checksummed metadata record with exact token
  boundaries and explicit legacy adapters.
- Managed helpers/cards excluded from Create eligibility.
- Immutable role proof, marker proof and conservative helper cleanup.
- Central per-mode/layout control schema with cardinality, matchName, defaults,
  animation policy, aliases, cleanup and Repair policy.
- Update preflights the complete schema before mutation and preserves animated
  or expression-controlled values according to policy.

### Transactions and panel targeting

- Every CEP entry point returns the complete structured result envelope.
- Composition IDs guard every targeted mutation.
- Panel list/settings/mask/selection requests use independent monotonic gates.
- Edit remains disabled until the exact settings response succeeds.
- Create returns and selects its exact new instance.
- Freeze/Bake/Remove dialogs capture an immutable target and composition.
- Duplicate display names use readable layer-number disambiguation.

### Geometry and behavior

- New Ovals are four-segment cubic ellipses; legacy polygonal Ovals remain
  detectable.
- Path controller center is calculated in comp space through parent chains.
- Follow rotation solves the desired world tangent through the parent X/Y basis
  for rotated, non-uniform and mirrored parent transforms.
- Custom paths use an exact Layer Control and mask index/name; open masks are
  rejected and the source remains untouched.
- New motion uses Loop duration, Time origin and separate direction controls;
  legacy Speed controls remain adapters.
- Camera focus follows live camera distance.
- Fit uses current extents, base Scale, portrait-safe framing and per-side
  pixel padding.

### Lifecycle and workflow

- Health states: healthy, legacy, repairable, orphaned, ambiguous and
  incompatible.
- Repair restores only unique schema-approved generated data.
- Freeze captures the playhead without writing redundant keys.
- Bake retains static reduction and adjacent-key preservation; Remove handles
  every proven ambiguous owned helper without choosing one.
- Presets and last-used new-rig settings are panel-local and staged.
- Preflight summary, Fit padding, direction, rotation offset and bounded
  scale/fade curves are available.
- Preview uses active-comp dimensions and usable/owned card counts. Invalid
  Create selections use a visibly labeled four-card example; Custom mask
  approximation is also visibly labeled.
- Copyable diagnostics and explicit pressed/loading states are present.

Card membership editing remains intentionally deferred by product decision
D-012 because structural migration coverage is not yet sufficient.

## Current automated evidence

Run from `tools/autocarousel` on 2026-09-01:

| Command | Result |
|---|---|
| `node tests/autocarousel_smoke.js` | PASS |
| `node tests/panel_state_smoke.js` | PASS |
| `node tests/autocarousel_performance.js` | PASS |
| CEP JavaScript `node --check` | PASS |
| Changed JSX copied to `.js` and `node --check` | PASS |
| Changed JSX prohibited ES3 syntax scan | PASS, no matches |
| Focused 2D self-test v6, AE 26.3x87 | PASS, 95 / 0 / 0 |
| Combined self-test v13, AE 26.3x87 | PASS, 127 / 0 / 1 manual-only skip |
| All eight repository smoke suites, final run | PASS |
| Windows per-user CEP deployment and v8 menu registration | PASS |
| Narrow floating panel render in AE 26.3 | PASS |
| Four-card example preview with no usable selection | PASS in real AE panel |

Real-AE reports:

- `C:\Users\<user>\AppData\Local\Temp\AutoCarousel-2D-SelfTest-acst_1788275261757.txt`
- `C:\Users\<user>\AppData\Local\Temp\AutoCarousel-SelfTest-acst_1788275914261.txt`

Windows panel evidence:

- v8 deployed to
  `C:\Users\<user>\AppData\Roaming\Adobe\CEP\extensions\AutoCarousel-CEP-v8`.
- Installed `CarouselShared.jsx` SHA-256 matched the repository exactly.
- AE registered menu command `AutoCarousel v8` as command ID 5020.
- The panel rendered in a fresh empty AE workspace at a narrow floating size;
  preview, mode tabs, controls, Create action, scrollbar and status were visible.
- The protected system v1 copy was not changed. A read-only backup is at
  `C:\Users\<user>\AppData\Local\Temp\AutoCarousel-CEP-before-v8`.

The performance fixture covers 4/20/60/100-card 3D and Path expression
generation, a 500-layer ownership scan, renamed-helper fallback lookup and a
60-second/60-fps Bake sampling range. Node timings are development budgets, not
claims about AE playback speed.

## Host interaction queue

1. Complete the critical manual plan, including transformed/mixed/mirrored
   parent geometry, motion continuity, Undo and save/reopen.
2. Check docked short/wide/high-DPI layouts and complete keyboard operation.
3. Test the claimed macOS and oldest supported AE rows before calling them
   verified.

## Deferred verification queue

Complete the remaining manual UI, visual, performance and cross-version checks
when desired; keep their matrix entries unverified until then. Git delivery
outcome is reported in the handoff rather than pre-recorded here.
