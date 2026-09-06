# AutoCarousel - Remaining Manual Test Plan

This plan contains only checks that automation cannot reliably judge. The
focused 2D gate covers backend creation, ownership, expressions, Circle/Oval
variants, card-count extremes, Update, Reorder, Freeze, Bake, Remove, labels, damaged rigs,
transformed parents, Custom masks, and multiple-instance safety without running
any 3D fixtures.

The normal release check is:

1. Run the automated gate.
2. Complete the 20-30 minute critical manual pass.
3. Run the extended checks only for a release, a relevant code change, or a
   supported-environment change.

## Record the test run

- AutoCarousel commit:
- After Effects version:
- Operating system:
- Project expression engine:
- Display scaling:
- Tester and date:
- Automated report totals:

Use `PASS`, `FAIL`, `BLOCKED`, or `N/A`. For a failure, record the exact action,
expected and actual results, screenshot, affected mode/control, and whether Undo
recovered the project.

## 1. Automated gate

- [ ] **AUTO-01 (Critical) - 2D self-test:** In a new empty project, run
  `tools/autocarousel/tests/AutoCarousel-2D-SelfTest.jsx`.
  Expected for 2D self-test v6: `95 passed`, `0 failed`, `0 skipped`.

Do not evaluate visual polish if the automated gate has a real failure. The
focused gate has no intentional skips and requires no 3D setup or 3D testing.

## 2. Minimal manual project

Create one 1920 x 1080, 30 fps, 8-second composition with a work area from
2-5 seconds. Add:

- Six visibly different 2D cards using a mixture of text, shape, solid, footage,
  and precomposition layers
- Different original label colors
- One off-center anchor and one transformed card
- One unrelated layer with a user expression
- One closed-mask source layer that can be moved, rotated, and scaled

Save a clean copy before testing destructive actions.

## 3. Critical manual pass

These checks exercise the real CEP panel, visual output, and project lifecycle.
They should take roughly 20-30 minutes.

### Panel and CEP bridge

- [ ] **UI-01 (Critical) - Install and open:** Open AutoCarousel from
  `Window > Extensions > AutoCarousel`.
  Expected: the HTML panel loads once with no blank page or host-script error.
- [ ] **UI-02 (Critical) - Resize and dock:** Test a narrow dock, a short dock,
  and a large floating panel.
  Expected: scrolling works and mode, primary action, status, and utilities
  remain reachable without obstructive clipping. The primary Create/Update
  action remains accessible while scrolling a short dock.
- [ ] **UI-03 - Mode and preview:** Switch between 3D and Path and change every
  visible slider, number field, dropdown, and checkbox before creating a rig.
  Expected: controls and preview update immediately while the AE project remains
  unchanged. With fewer than four usable cards it shows a visibly labeled
  four-card example; with a valid selection it uses the active composition ratio
  and current usable card count. Custom mask preview is visibly labeled as
  illustrative.
- [ ] **UI-03B - Terminology and control hierarchy:** Check both modes, Create
  and Edit states, More settings, and Manage carousel.
  Expected: the panel consistently says 3D carousel or 2D carousel, uses
  sentence-case labels and shows one lock notice. The redundant Reset path size
  action is absent; Custom mask hides generated-path dimensions; existing rigs
  hide the create-only Carousel name and Reverse order fields.
  Create mode has no redundant New or Fit button, and Manage carousel is hidden
  until an existing rig is selected. Both modes use the same spacing, Segoe UI
  system-font stack, and restrained brick-red accent treatment; carmine appears
  only while pressing a primary action or confirming Remove. Input boundaries,
  off toggles, slider tracks,
  secondary actions, and accordion boundaries remain visibly distinct against
  the panel background.
- [ ] **UI-03A - Display scaling:** Compare the preview at 100%, 125%, 150%, and
  200% Windows display scaling.
  Expected: preview cards, strokes, and text remain as sharp as the surrounding
  panel UI, with no size jump when switching between 3D and Path.
- [ ] **UI-03C - Keyboard operation:** Tab through mode, disclosure, action,
  and dialog controls. Open More settings and Manage carousel with the keyboard,
  then open a confirmation and press Escape.
  Expected: collapsed content is skipped, focus is always visible, Cancel gets
  initial dialog focus, Escape closes the dialog, and focus returns to its
  opening action.
- [ ] **UI-04 (Critical) - Error transport:** Attempt 3D Create with no active
  composition and with fewer than four usable selected cards. Attempt 2D Create
  with fewer than four cards.
  Expected: the panel shows a readable error and AE is not mutated.
- [ ] **UI-05 (Critical) - Response and composition races:** Rapidly switch
  carousel selections while settings load, then switch active compositions and
  immediately press Refresh masks or select another rig.
  Expected: stale settings never appear, Update stays disabled until the exact
  new settings load, and a mutation aimed at the prior composition is refused.

### 3D Carousel

- [ ] **3D-01 (Critical) - Create every layout:** Select four cards and create
  Ring, Globe, Tilted Ring, and Depth Flow carousels in separate clean comps.
  Expected: each composition resembles its count-aware preview, one shape-layer
  controls helper and one owned camera appear, and no expression warning appears.
- [ ] **3D-02 - Visual controls:** Scrub Current card, Rotation, or Travel and
  test Auto animate, Loop duration, forward/reverse direction, Size/Depth, Ring Full/Arc and
  Spread, Globe Tilt/Back fade, Tilted Ring Opening/Tilt, Depth Flow
  Spread/Direction, card facing where shown, Depth blur, and Blur amount.
  Expected: motion, orientation, camera framing, and blur look intentional with
  no jumps or invalid values.
- [ ] **3D-03 (Critical) - Update through the panel:** Change Size, Spread,
  camera distance, orientation, and blur, then click Update.
  Expected: the existing rig changes, its layout selector stays locked, no
  duplicate helper appears, and existing Progress keys remain.
- [ ] **3D-04 (Critical) - Fit cards:** Select cards with different dimensions
  and Scale values and create a rig; verify it fits automatically. Select that
  existing rig, click Fit cards, and Update.
  Expected: Size and Camera distance are calculated from the real cards, the
  result is framed safely, and no card Scale value is changed.
- [ ] **3D-05 - Existing settings and legacy Ring:** Select each configured 3D carousel and a v2/v3 Ring from the
  Carousel dropdown.
  Expected: its current layout, motion, camera, facing, and blur settings load
  into the panel; the legacy Ring is inferred correctly and Update does not
  rename or migrate its Effect Controls.

### 2D Carousel

- [ ] **PATH-01 (Critical) - Generated path:** Create a Circle 2D carousel,
  then Update it to Oval with several very different width/height combinations
  and back to Circle with several sizes.
  Expected: the controller and generated path are Shape layers, no helper source
  is added to the Project panel, the cards visually follow each generated shape,
  remain 2D, and show no expression warning.
- [ ] **PATH-02 - Path controls:** Test Start angle, Depth, Follow path
  rotation, Highlight current card, Current card size boost,
  Other cards fade, Current card, Auto animate, Loop duration, and both directions.
  Expected: the visible result matches the control labels and remains stable
  around the path seam. The focused card must remain at Start angle while
  Current card changes, including fractional, negative, and very large values.
- [ ] **PATH-03 (Critical) - Custom mask:** Create a new Path carousel using
  the closed-mask source, then move, rotate, and scale the source.
  Expected: cards follow the transformed mask in composition space, the source
  is preserved, and no generated path helper is added.
- [ ] **PATH-04 - Preview comparison:** Compare the HTML preview with the
  generated Circle, Oval, and Custom results. Compare small and large Circles,
  plus tall and flat Ovals, to confirm equal relative depth response.
  Expected: direction, active card, overall proportions, depth scale,
  follow-path rotation, current-card scale, and opacity agree closely
  enough to guide setup. Custom mask geometry is intentionally illustrative;
  its control response should still agree with the created rig.
- [ ] **PATH-04A - Existing settings:** Select configured generated-path and
  Custom-mask carousels from the Carousel dropdown.
  Expected: the actual shape, card count, motion, depth, rotation, and highlight
  settings load into the panel. Generated paths allow Circle/Oval only; an
  existing Custom-mask rig keeps its source and locks Path shape. A retired
  generated shape appears as Legacy path, locks geometry, and still permits
  live-control Update, Bake work area, and Remove. An older two-control depth rig
  loads the same effective Depth value; if either old depth control is animated,
  panel Depth is disabled and Update preserves that animation.
- [ ] **PATH-04B - Original appearance preservation:** Give the cards different
  Scale, Rotation, and Opacity values before Create. Set Depth and
  Follow path rotation to 0 and disable Highlight current card.
  Expected: each card retains its own Scale, Rotation, and Opacity. Re-enable
  each control and confirm it modifies those original values rather than
  replacing them.
- [ ] **PATH-05 - Stacking snapshot:** Use **Reorder at playhead** at several current
  card positions.
  Expected: front cards appear above back cards and unrelated layer order does
  not visibly change.
- [ ] **PATH-06 (Critical) - Parent geometry:** Compare unparented, singly
  parented, nested-parent, mixed-parent, rotated/non-uniform and mirrored-scale
  card groups on Circle, flat Oval and tall Oval paths in both directions.
  Expected: anchors stay on the same comp-space path and Follow path rotation
  faces the visible tangent without flips, drift, or expression warnings.

### Multiple instances and destructive actions

- [ ] **LIFE-01 (Critical) - Panel instance selection:** Create one 3D and one
  Path carousel with the same display name. Switch between them in the instance
  dropdown and use Select Controller.
  Expected: the correct mode and exact controller are selected every time.
- [ ] **LIFE-02 (Critical) - Bake through the panel:** Animate one carousel,
  preview the work area, click Bake work area, and compare it at the start, middle,
  and end.
  Expected: the baked animation visually matches the live result, contains no
  expression warning, and no longer responds to its controller.
- [ ] **LIFE-03 (Critical) - Remove through the panel:** Remove the other live
  instance.
  Expected: only that rig disappears; the baked animation, unrelated expression,
  custom mask source, comments, and original labels remain correct.
- [ ] **LIFE-04 (Critical) - Confirmation dialogs:** Cancel and then confirm
  Freeze at playhead, Bake work area, and Remove once.
  Expected: Cancel performs no action and Confirm runs exactly once.
- [ ] **LIFE-05 (Critical) - Captured destructive target:** Open each destructive
  confirmation, then change Timeline selection and active composition before
  confirming.
  Expected: the dialog continues to display its captured target; a changed
  composition is refused and no newly selected rig is affected.
- [ ] **LIFE-06 (Critical) - Health and Repair:** Delete one owned marker, then
  separately test a missing controller, duplicate helper, wrong-type control and
  user addition on a helper.
  Expected: only the missing marker case is Repairable and returns to Healthy.
  Orphaned, Ambiguous and Incompatible cases remain visible and are never guessed.
- [ ] **LIFE-07 (Critical) - Freeze:** Enable Auto animate, move the playhead and
  Freeze. Repeat after adding a key to one controlled property.
  Expected: the first result exactly matches the playhead with static values;
  the keyed case is refused before overwriting the key.

### Undo and persistence

- [ ] **STATE-01 (Critical) - Undo:** In separate clean attempts, perform
  Create, Update, Repair, Freeze, Bake, and Remove, pressing Undo once after each operation.
  Expected: each single Undo restores the exact prior layers, expressions,
  controls, keys, labels, comments, selection, and helper state.
- [ ] **STATE-02 (Critical) - Save and reopen:** Save a project containing a
  live 3D rig, live Path rig, baked rig, renamed controller, and duplicate
  display names. Close and reopen AE and the CEP panel.
  Expected: expressions remain healthy, every live instance appears once, the
  correct mode is retained, and Update/Freeze/Bake/Remove still target exact instances.

### Practical performance

- [ ] **PERF-01 - Normal project:** Create a 20-card carousel, preview Auto Move,
  resize the panel, and adjust live controls.
  Expected: the panel remains responsive and playback is usable for an
  expression-driven setup. Record approximate fps and any noticeable delay.
- [ ] **PERF-02 - Bake benefit:** Bake the same 20-card animation and compare
  playback.
  Expected: the baked result is visually equivalent and is not slower than the
  live rig.
- [ ] **PERF-03 - Release sizes:** Record Create, settings refresh and Bake time
  for 4, 20, 60 and 100 lightweight cards, then refresh in a 500-layer comp with
  renamed generated helpers.
  Expected: no incorrect lookup, UI freeze or runaway delay. Record actual
  seconds/fps and the tested hardware; do not substitute Node timings.

## 4. Extended release and compatibility checks

Run only the checks relevant to the change or release environment.

- [ ] **EXT-01 - Supported environments:** Test the oldest supported AE version,
  current AE version, supported operating systems, and common display-scaling
  values.
- [ ] **EXT-02 - Selection-order reality check:** Select layers out of stacking
  order and verify the intended primary/order behavior against
  `comp.selectedLayers` in the tested AE version.
- [ ] **EXT-03 - Special CEP input:** Through the panel, test Carousel and mask
  names containing spaces, quotes, commas, backslashes, non-ASCII characters,
  and duplicate names.
- [ ] **EXT-04 - Mask variants:** Visually test an open path, multiple masks,
  an animated mask, and a transformed/parented mask source. Confirm the used
  mask and any unsupported behavior are clear.
- [ ] **EXT-05 - Helper damage through UI:** Rename controller/camera/path
  helpers, then repeat with one helper deleted, a duplicated controller, an
  animated live control, and an incompatible same-name replacement control.
  Confirm Update refuses ambiguity without mutation and Remove/Keep detaches
  user state instead of deleting or guessing.
- [ ] **EXT-06 - Precompose and retime:** Precompose an already-rigged card,
  offset and stretch the precomp layer, and compare live expressions with a
  version baked before retiming. Confirm the documented expression-time
  limitation.
- [ ] **EXT-07 - Stress:** Test 4, 5, 12, 24, and 48 lightweight cards in every
  3D layout while watching
  playback, panel responsiveness, memory, and expression warnings.
- [ ] **EXT-08 - Repeated interaction:** Rapidly click Create, Update, Reorder,
  Freeze, Bake, and Remove, and repeatedly close/reopen the panel.
  Expected: no duplicate operations, stale modal callback, accumulating timer,
  or duplicate instance entry.
- [ ] **EXT-09 - Project operations:** Duplicate comps, import a project
  containing rigs into another rigged project, collect files, and reopen.
  Expected: ownership remains isolated and duplicate IDs never cause silent
  cross-instance changes.
- [ ] **EXT-10 - Legacy fixture:** On a disposable copy of the last supported
  pre-v2 project, test discovery, Update, Bake, Remove, and preservation of user
  expressions. Record any compatibility limit explicitly.

## 5. Release acceptance

AutoCarousel is ready for normal use when:

- The focused automated gate reports `95 passed`, `0 failed`, `0 skipped`.
- A full release also runs combined self-test v13 and reports `127 passed`,
  `0 failed`, `1 skipped`.
- Every Critical manual check passes.
- No action causes an AE hang, CEP freeze, expression warning, cross-instance
  change, or loss of user-authored content.
- Non-critical failures are fixed or documented as explicit limitations.
- The test record includes the AutoCarousel commit and AE environment.

## Test summary

| Area | Result | Notes |
|---|---|---|
| Automated self-test |  |  |
| CEP panel and bridge |  |  |
| 3D visual workflow |  |  |
| Path visual workflow |  |  |
| Freeze, Bake and Remove |  |  |
| Undo and reopen |  |  |
| Performance |  |  |
| Extended/legacy, if run |  |  |

Final decision: **PASS / FAIL / BLOCKED**
