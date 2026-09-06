# AutoCarousel product decisions

Material behavior decisions are recorded here before implementation. Status is
`Accepted`, `Provisional`, or `Superseded`.

## D-001 — Edit is staged behind Update

- Status: Accepted
- Decision: Selecting or changing panel fields never mutates an existing rig.
  The panel loads the exact rig into a staged form and sends values only after
  that load succeeds and the user presses **Update carousel**.
- Reason: A deliberate mutation boundary is predictable, undoable and robust
  against delayed CEP callbacks. Live Effect Controls in AE remain live.

## D-002 — New rigs require four usable cards

- Status: Accepted
- Decision: 3D and 2D Create require at least four unlocked visual cards after
  excluding all AutoCarousel-managed resources. Compatible legacy rigs with
  fewer cards remain discoverable for lifecycle operations.
- Reason: Four cards produce a meaningful carousel while preserving the current
  documented workflow and tests.

## D-003 — New Custom paths must be closed

- Status: Accepted
- Decision: Create rejects an open Custom mask. Existing open legacy rigs remain
  discoverable and removable, but are classified incompatible for structural
  Update until recreated with a closed path.
- Reason: Current-card wrapping, normalized depth and layer-order snapshots all
  assume a closed traversal. Silently closing user geometry would modify its
  meaning.

## D-004 — Layer stacking is an explicit playhead snapshot

- Status: Accepted
- Decision: AutoCarousel will not poll or continuously reorder the timeline.
  The existing static action is renamed **Reorder at playhead** and remains one
  undoable action affecting only proven cards in the target rig.
- Reason: AE layer order is not expression-drivable, and background mutation is
  incompatible with predictable undo and panel responsiveness.

## D-005 — Compatibility claims separate target from verification

- Status: Accepted
- Decision: The code and manifest continue to target AEFT 16.0+ while the
  compatibility matrix marks a version verified only after the full applicable
  real-AE gate is recorded. “Targeted” is not presented as “tested.”
- Reason: The current README claims CC 2019+ but this WSL baseline has only an
  installed AE 2026 host and no fresh interactive run.

## D-006 — Current metadata is one encoded v8 record

- Status: Accepted
- Decision: New helpers and cards use a single bounded, versioned, percent-
  encoded metadata token with an integrity checksum. Current helper ownership
  requires the metadata role and the corresponding immutable marker. Exact
  legacy token adapters remain read-only compatible.
- Reason: Display names can contain delimiters and user comments can contain
  lookalike substrings. One parser/replacer/remover prevents divergent boundary
  handling. The checksum detects corruption; it is not a security secret.

## D-007 — Structured result envelope

- Status: Accepted
- Decision: CEP host operations return a v1 envelope containing `ok`, `code`,
  `summary`, `changed`, `rollback`, `targetInstanceId`, `affectedCount`,
  `skippedCount`, `warnings`, `nextAction`, `details`, and optional `data`.
  Rollback is `not_needed`, `complete`, `failed`, or `unknown`.
- Reason: The panel must distinguish transport failure, rejected preflight,
  partial mutation and verified recovery without inventing success text.

## D-008 — Health and Repair are conservative

- Status: Accepted
- Decision: Discovery classifies rigs as healthy, legacy, repairable, orphaned,
  ambiguous or incompatible. Repair may restore only schema-defined owned
  metadata, marker controls, missing static controls with documented defaults,
  and owned expressions that can be reconstructed unambiguously. It never
  chooses among duplicates or replaces user content.
- Reason: A visible damaged rig is safer than a plausible but incorrect repair.

## D-009 — Exact Custom path reference lives on the owned controller

- Status: Accepted
- Decision: New Custom rigs use an owned Layer Control for the exact source and
  record the selected mask identity. The source layer and its masks are never
  tagged or modified. Duplicate mask names are disambiguated in the panel.
- Reason: Layer Controls survive source renaming/reordering without claiming the
  user's source as an AutoCarousel resource.

## D-010 — Keep, Bake and Freeze terminology

- Status: Accepted
- Decision: **Bake work area** is the explicit sampling action and uses reduced
  keys/static values. **Freeze at playhead** retains one evaluated state.
  “Keep” describes their shared non-destructive cleanup policy rather than a
  third algorithm: remove only owned live behavior and retain user additions.
- Reason: This separates time-range and single-frame outcomes while preserving
  the established “keep the visual result” promise.

## D-011 — Auto motion time policy

- Status: Superseded by D-014
- Decision: New rigs will store an explicit time origin and positive loop
  duration. Progress is the user-animatable base offset; Auto animate adds a
  continuous elapsed-time offset from the origin. Direction is explicit rather
  than encoded only in a negative duration.
- Reason: A comp-zero `time * speed` rule makes toggling and creation-time intent
  unclear and cannot offer a stable loop-duration control.

## D-012 — Safe defaults before membership editing

- Status: Accepted
- Decision: Presets, padding and appearance customization may ship before card
  add/remove/reorder. Membership editing remains blocked until immutable card
  metadata and migration fixtures cover every lifecycle transition.
- Reason: Re-indexing expressions is structural and has a higher loss/cross-rig
  risk than static control customization.

## D-013 — Fit padding is a per-side pixel margin

- Status: Accepted
- Decision: Fit padding is measured in composition pixels per side. Fit uses
  `sourceRectAtTime(..., true)` when available, includes the card's absolute
  Scale, and bases camera margin on the smaller composition dimension so
  portrait and landscape comps follow the same rule.
- Reason: A pixel value is predictable against card bounds and avoids a hidden
  percentage reference that changes between portrait and landscape comps.

## D-014 — New auto motion uses duration and a captured origin

- Status: Accepted
- Decision: New v8 rigs store **Loop duration** and **Time origin** controls.
  Auto motion advances one full card cycle per positive duration from that
  captured origin; direction is a separate control. Older Speed-based rigs
  retain their controls and expressions through the legacy adapter.
- Reason: Duration states exactly when a loop repeats, while a captured origin
  makes creation and panel-controlled enabling deterministic.

## D-015 — Appearance curves use named bounded presets

- Status: Accepted
- Decision: Depth scale and non-current-card fade offer Linear, Smooth and
  Strong curve presets. The stored value is a bounded owned numeric index with a baked
  expression fallback; arbitrary expression text is never accepted from CEP.
- Reason: Named presets provide useful control without evaluating untrusted
  code or exposing implementation controls.

## D-016 — Presets and last-used settings stay panel-local

- Status: Accepted
- Decision: AutoCarousel ships a small fixed preset list and stores the most
  recently submitted new-rig settings in CEP `localStorage`. Presets never
  mutate a rig until Create or Update is pressed, and no preference metadata is
  written into the AE project.
- Reason: Repeat setup becomes faster without creating hidden project state or
  broadening the host ownership model.

## D-017 — Display names preserve user punctuation

- Status: Accepted
- Decision: v8 carousel display names preserve Unicode, quotes, semicolons,
  colons and backslashes. Leading/trailing whitespace is trimmed and line breaks
  are normalized to spaces because generated Timeline names are single-line.
- Reason: Encoded metadata, restricted bridge parsing and expression escaping
  remove the old delimiter risk. Silently deleting ordinary punctuation would
  corrupt user intent without improving ownership safety.

## D-018 — Invalid Create selections preview the four-card minimum

- Status: Accepted
- Decision: In Create mode, the preview shows four clearly labeled example
  cards while fewer than four usable cards are selected. Once the selection is
  valid, it uses the actual usable-card count. Edit mode always uses the owned
  rig's real count, including compatible legacy rigs with fewer than four cards.
- Reason: Zero or one selected layer cannot communicate the appearance of a
  carousel, while four is already AutoCarousel's documented creation minimum.
  The visible example label prevents the fallback from looking like an actual
  selection count.
