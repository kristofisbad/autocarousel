# AutoCarousel v9 manual test plan

Use a disposable project. Record the AutoCarousel commit, After Effects version, OS, expression engine, display scaling, tester, and date. Mark each check PASS, FAIL, BLOCKED, or N/A.

## Automated host gate

From After Effects, run `tests/AutoCarousel-SelfTest.jsx` for the combined gate
or `tests/AutoCarousel-2D-SelfTest.jsx` for the focused 2D gate. Both checked-in
files load their required host sources directly.

For a single generated file with stable bundle line numbers, run:

```bash
node tests/build_ae_selftest_bundle.js combined /tmp/AutoCarousel-v9-SelfTest.jsx
```

Run the generated JSX in After Effects. Repeat with the `2d` scope when the change is limited to 2D. Record the exact pass/fail totals; do not use an expected historic total.

## Critical panel pass

- [ ] Open the extension from **Window > Extensions > AutoCarousel v9** without a blank panel or bridge error.
- [ ] Check a narrow dock, short dock, large floating panel, and 100%, 150%, and 200% display scaling. Content remains reachable and the preview stays sharp.
- [ ] Use the keyboard to reach the selector, mode buttons, every visible Create field, and all Manage actions. Focus is visible; Escape closes a dialog and returns focus to its opener.
- [ ] Confirm Speed is absent from Create, every displayed value changes the
  static preview, and the generated controller starts with Speed at zero.
- [ ] Drag every numeric value and label, then test Shift for coarse movement,
  Alt for fine movement, arrow-key adjustment, click-to-type, and label
  double-click reset. The panel stays the same width, uses plain input
  backgrounds, and values remain within their limits.
- [ ] With no composition and with fewer than four cards, Create is disabled or refused without mutation.
- [ ] Rapidly switch carousel selections and active compositions. Stale refreshes do not replace current state, and a captured Bake or Remove refuses a changed composition.

## 3D

- [ ] Create Ring at Arc 360 and several partial arcs with 4, 12, and 48 cards.
  Test Radius and Tilt X/Y in Create: Radius visibly changes the preview size,
  and each card keeps its color while depth order changes. Then test signed
  Speed from Effect Controls.
- [ ] Create Globe and Depth Flow, then test Speed at negative, zero, and
  positive values from Effect Controls.
- [ ] Verify every 3D controller has exactly the documented effects in order and no technical effect.
- [ ] Test without a camera and with an existing animated camera. No camera is created or modified, and cards face the rendered view without expression warnings.
- [ ] Rename the controller and duplicate its display name. Selection and lifecycle actions still target the correct rig.

## 2D

- [ ] Create equal Width/Height circles and wide/tall ovals with 4, 12, and 48 cards.
- [ ] Test Depth, Align, Offset, and Focus in Create. Confirm Align and Offset
  visibly rotate preview cards. Test Card and signed Speed from Effect Controls.
- [ ] Use cards with different anchors, Scale, Rotation, Opacity, labels, and parent chains, including rotated, non-uniform, and mirrored parents. Base appearance is preserved and tangent alignment does not flip or drift.
- [ ] Use Order at several Card values. Only cards owned by that instance are targeted.
- [ ] Confirm no mask, path helper, solid, footage, or Project-panel item is created.

## Lifecycle and persistence

- [ ] Create multiple 3D and 2D instances in one composition, including duplicate controller names. Actions never cross-target.
- [ ] Bake Frame and compare the evaluated appearance before and after. Confirm keyed controlled properties are refused.
- [ ] Bake Work area and compare start, middle, end, and loop seam. Key reduction does not flatten real motion.
- [ ] Remove a live rig. Original labels, 2D/3D state, parenting, keys, comments, and unrelated resources remain.
- [ ] Add user shape content or an effect to a controller, then Bake or Remove. The controller is detached, not deleted, and the user addition survives.
- [ ] For Create, Order, both Bake choices, and Remove, one Undo restores the exact prior state.
- [ ] Save/reopen, duplicate a composition, and import a project containing multiple rigs. Instances remain isolated.
- [ ] Add old v2-v8 tags and lookalike user comments. They remain undiscovered and untouched.

## Performance

- [ ] Record Create and Bake time for 4, 20, 60, and 100 lightweight cards.
- [ ] In a 500-layer composition, refresh and select renamed controllers without incorrect lookup or a UI stall.
- [ ] Record live playback behavior for 20 and 60 cards.

Release acceptance requires all critical checks to pass, no expression warning, no cross-instance change, no loss of user-authored content, and a recorded environment plus commit.
