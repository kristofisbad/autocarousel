# AutoCarousel master build plan

This is the internal implementation plan for the AutoCarousel v8 safety and
workflow build. User-facing behavior belongs in `README.md` and
`docs/UserManual.md`; implementation evidence and release gates stay here and
in the companion state documents.

## Delivery rules

- Complete phases in order and keep the repository runnable between phases.
- Record a material product decision in `PRODUCT_DECISIONS.md` before coding it.
- Add or update the behavioral fixture before changing intentional behavior.
- Update `PROJECT_STATE.md` at each checkpoint with commands and actual results.
- Mark host-only checks `BLOCKED_HOST_INTERACTION` until they have a dated,
  reproducible After Effects result. Never infer a pass from Node coverage.
- Commit only AutoCarousel task files after all eight repository smoke suites
  and applicable static checks pass.

## Phase status

| Phase | Scope | Status | Exit evidence |
|---|---|---|---|
| 0 | Baseline, decisions, schema, behavior and compatibility matrices | Complete | Baseline recorded; six internal documents exist |
| 1 | Versioned encoded metadata and ownership safety | Complete | Adversarial metadata and managed-input fixtures pass |
| 2 | Central control schema, preflight, transactions, structured results | Complete | Schema and envelope fixtures pass |
| 3 | Race-safe panel state, health, target capture, naming and Rename | Complete automated | Panel-state and health fixtures pass; manual UI gate pending |
| 4 | Parent-safe path geometry, smooth ellipse and exact custom mask references | Implemented | Node and transformed-parent AE fixtures pass; expanded visual gate pending |
| 5 | 3D camera, time policy and Fit | Implemented | Camera, motion and Fit fixtures pass; real-AE visual gate pending |
| 6 | Repair and lifecycle, including Freeze | Implemented | Node and focused/combined AE lifecycle fixtures pass |
| 7 | Preflight workflow, presets, persistence and advanced customization | Complete scoped | Membership editing intentionally deferred by D-012 |
| 8 | Preview parity, accessibility and diagnostics | Complete automated | Static/pure fixtures pass; keyboard and responsive manual gate pending |
| 9 | Version alignment, packaging, compatibility and performance | In progress | Versions and Node budgets aligned; host/OS verification pending |

## Phase 0 — baseline and decisions

- [x] Read repository instructions, complete AutoCarousel source, user docs,
  manual plan, Node smoke test and AE self-test.
- [x] Inspect the worktree and preserve unrelated sibling-tool changes.
- [x] Run all eight repository smoke suites.
- [x] Inventory installed host and declared compatibility.
- [x] Resolve staged Update, card minimum, open-path policy, stacking scope and
  compatibility claim policy.
- [x] Finish and cross-check all six internal documents.

## Phase 1 — ownership and metadata safety

- [x] Add one versioned encoded metadata token with checksum validation.
- [x] Keep explicit adapters for `AC_ID=`, `AC_MODE=`, `AC_NAME=`, `AC_ROLE=`,
  `AC_LAYOUT=`, `AC_CARD_ID=` and `AC_ORIG_LABEL=` legacy metadata.
- [x] Centralize owned-token parsing, replacement and removal.
- [x] Require current controller/path metadata plus the appropriate immutable marker.
- [x] Exclude every managed helper and managed card from Create eligibility.
- [x] Add adversarial delimiters, non-ASCII names, token lookalikes, duplicate
  ownership and selected-helper fixtures.

## Phase 2 — schema, preflight and structured results

- [x] Implement the central schema defined in `RIG_SCHEMA.md`.
- [x] Validate required control cardinality, matchName and value property before
  any Update mutation.
- [x] Build mutation plans before opening the undo group.
- [x] Return a versioned result envelope from every CEP host entry point.
- [x] Track mutation and rollback truthfully; never prepend “Nothing changed”
  unless the host proves it.
- [x] Add partial-failure and rollback verification fixtures.

## Phase 3 — panel state and health

- [x] Correlate every async request with a monotonic request token and comp
  context signature.
- [x] Disable Edit submission until the exact selected rig settings load.
- [x] Discover healthy, legacy, repairable, orphaned, ambiguous and
  incompatible instances.
- [x] Capture immutable target ID/name/mode when opening a destructive dialog.
- [x] Auto-select the exact ID returned by Create.
- [x] Disambiguate duplicate display names without showing internal IDs.
- [x] Add a transactional Rename action.

## Phase 4 — path geometry

- [x] Solve tangent direction into each card's parent basis before setting its
  local Rotation.
- [x] Calculate new-controller center from card anchor positions in comp space.
- [x] Generate a four-segment cubic Bezier ellipse; preserve polygonal legacy
  ellipses without silent migration.
- [x] Reference a Custom source through an owned Layer Control and record the
  exact mask; do not modify the source.
- [x] Reject open new Custom paths and ambiguous mask selection.
- [x] Keep depth normalized independently of each card's base Scale.
- [x] Rename static stacking to describe its playhead snapshot behavior.

## Phase 5 — 3D behavior

- [x] Bind owned camera focus to live camera distance.
- [x] Define and implement an explicit time origin and loop-duration policy.
- [x] Improve Fit for portrait comps, mixed bounds, stroke-aware bounds where
  AE exposes them, and user padding.
- [x] Cover every layout in forward and reverse motion in automated expression fixtures.

## Phase 6 — lifecycle and Repair

- [x] Expose conservative Repair for schema-approved repairable damage.
- [x] Expose orphaned and ambiguous rigs without guessing ownership.
- [x] Add Freeze at the playhead.
- [x] Revalidate Bake/Keep/Remove transactions, adjacent keys, static-value
  reduction, duplicate helpers and user additions.

## Phase 7 — friendly workflow and customization

- [x] Show a read-only Create preflight summary.
- [x] Add presets and locally stored last-used settings.
- [x] Add Fit padding, loop duration, path direction, rotation offset and
  scale/fade curves.
- [ ] Add card membership/reorder controls only after migration and ownership
  fixtures prove them safe.
- [x] Keep advanced options progressively disclosed.

## Phase 8 — preview, accessibility and diagnostics

- [x] Feed active-comp dimensions and usable-card count to preview.
- [x] Share host/panel pure fixtures and label unavoidable approximations.
- [x] Add explicit labels, pressed state and focus management; manual keyboard test pending.
- [x] Add copyable structured diagnostics.

## Phase 9 — packaging, compatibility and performance

- [x] Align README, manifest, visible UI and package versions.
- [x] Publish version-aware Windows/macOS installation steps.
- [ ] Record real results for every claimed AE/CEP runtime.
- [x] Measure 4, 20, 60 and 100 cards plus a 500-layer composition in Node.
- [x] Include renamed-helper lookup and Bake sampling measurements.
- [x] Run focused 2D and combined AE self-tests on the installed AE 26.3x87.
- [x] Run all eight repository smoke gates after implementation.
- [x] Verify Windows AE 26.3 per-user install, v8 menu registration and a narrow
  floating-panel render.
- [ ] Run the critical manual plan, responsive panel, accessibility and
  installation gates.
- [x] Review diff/status and final automated verification.

The user explicitly deferred the remaining manual/cross-platform gates and
requested commit/push on 2026-09-01. Git delivery outcome belongs in the final
handoff rather than this pre-commit plan.

## Release blockers

- Any unresolved P0/P1 defect.
- Any lifecycle transition without an automated fixture and real-AE record.
- Any unverified compatibility claim presented as verified.
- Any operation that can mutate an unproven resource or overwrite user work.
- Any response that misstates change or rollback state.
