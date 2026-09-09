# AutoCarousel v9 simplification plan

## Status

The v9 implementation, automated Node verification, and user-run After Effects
self-tests are complete on the feature branch. The combined harness passed 7/7
and the focused 2D harness passed 4/4. The critical manual panel and visual pass
is still required before release. This file is the canonical build record.

The implementation agent must read `AGENTS.md`, this plan, the current user
manual, and the relevant tests before changing source. Keep this plan updated
as milestones are completed. Do not broaden the product without a new user
decision.

## Objective

Turn AutoCarousel into a smaller, clearer After Effects carousel tool with two
first-class modes:

- true 3D layouts: Ring, Globe, and Depth Flow;
- a 2D ellipse layout that covers both circles and ovals.

The CEP panel should create and manage rigs. After creation, the generated
controller's Effect Controls should contain only short, useful artistic
controls. Internal ownership, lookup, timing, and schema data must never appear
as user controls.

The redesign is intentionally breaking. The user confirmed that old
AutoCarousel projects do not need to remain editable.

## Product decisions

These decisions are approved and should be treated as requirements.

1. Keep both 3D and 2D carousel workflows.
2. Keep Ring, Globe, and Depth Flow as distinct 3D algorithms.
3. Keep one 2D ellipse algorithm. Equal Width and Height produces a circle;
   unequal values produce an oval.
4. Remove Custom Mask entirely.
5. Remove Tilted Ring as a named layout. Ring with a partial Arc and Tilt X/Y
   must reproduce that result.
6. Remove Full Ring and Arc as separate choices. `Arc = 360` is a full ring;
   smaller values produce an open arc.
7. Remove Balanced, Compact, Showcase, and all other named presets that only
   store values available through ordinary controls.
8. Remove old-rig migration and compatibility code. Old rigs must be ignored
   and left untouched, never partially adopted or removed.
9. Do not create an AutoCarousel camera. Use the composition's active camera
   when present and After Effects' default view otherwise.
10. Remove camera, blur, focus-distance, fit-padding, and card-facing controls.
    3D cards face the rendered view automatically.
11. Replace Auto/Loop/Reverse/Time Origin combinations with one visible
    controller `Speed` control. It does not appear in Create because the panel
    shows only values represented by its static preview. New rigs start at zero;
    positive and negative values select direction after creation.
12. Use short labels. Do not add explanatory sentences to labels; put units or
    one-line guidance in tooltips and status text.
13. Do not duplicate live rig controls in the panel after creation.
14. Remove Update. Every retained artistic control must update the rig live
    from the controller layer.
15. Keep only Create, Select, Order for 2D, Bake, and Remove as normal panel
    actions.
16. Merge Freeze and Bake into one `Bake` action with `Frame` and `Work area`
    choices shown only when Bake is invoked.
17. Remove normal Repair, Rename, presets, Fit, and Copy Diagnostics actions.
    A renamed controller must continue to work through immutable ownership.
18. Technical IDs, checksums, lookup markers, time values, curve selectors,
    and schema state must live in comments, layer markers, expression literals,
    or host-side code. They must not be Slider, Checkbox, or Layer Controls.
19. Preserve non-destructive ownership, one-step Undo, multiple instances,
    Bake reduction, and safe Remove behavior.
20. Keep the current minimum of four usable selected cards for Create.

## Scope

### Included

- A compact create state for each retained layout.
- A compact manage state for existing rigs.
- A new v9 ownership and expression contract with no visible technical effects.
- Live controller controls with the exact names and order defined below.
- Parametric 2D circle/oval geometry without a Custom path source.
- Whole-layout Tilt X and Tilt Y for Ring and Globe.
- Camera-free 3D creation and render-facing card orientation.
- Multiple independent carousels in one composition.
- Frame and work-area baking.
- Safe removal and restoration of original card state.
- Updated Node fixtures, AE self-tests, manual tests, README, and user manual.
- Removal or consolidation of obsolete implementation documents after their
  still-relevant facts have been preserved.

### Excluded

- Custom masks or arbitrary Bezier paths.
- Editing card membership after creation.
- Switching an existing rig to a different layout.
- Automatic Timeline reordering in the background.
- Generated cameras or camera animation.
- Depth blur or generated blur effects.
- User presets, preset persistence, and remembered form state.
- Repairing damaged rigs.
- Migrating or updating v2-v8 rigs.
- Supporting fewer than four cards for new rigs.
- Adding a framework, bundler, package manager, or runtime dependency.

## CEP panel contract

The panel has two mutually exclusive states: Create and Manage. It must not
show an Advanced section.

### Shared header

Show:

- `Carousel` selector with `New` first and each discovered v9 instance after
  it;
- a one-line status;
- usable selected-card count in Create state;
- the existing visual preview when it accurately represents the retained
  layout.

Controller display names are generated automatically, for example
`AutoCarousel Ring 1`. There is no naming field. Users may rename the
controller layer in the Timeline without breaking ownership or expressions.

### Create state

Show two mode buttons:

- `3D`
- `2D`

For 3D, show `Layout` with exactly:

- `Ring`
- `Globe`
- `Depth Flow`

Show only the fields for the selected layout.

#### Ring creation fields

1. `Radius`
2. `Arc`
3. `Tilt X`
4. `Tilt Y`

#### Globe creation fields

1. `Radius`
2. `Tilt X`
3. `Tilt Y`

#### Depth Flow creation fields

1. `Length`
2. `Width`

#### 2D creation fields

1. `Width`
2. `Height`
3. `Depth`
4. `Align`
5. `Offset`
6. `Focus`

Every displayed value must be visible in the static preview. Numeric fields use
one compact number input; both the number and label support drag scrubbing, with
modifier-key precision and label double-click reset, without adding slider rows
or widening the panel. Radius changes the fitted 3D preview size, while bounded
preview scaling keeps extreme values legible. Preview colors remain attached to
card identity when depth sorting changes. `Align` is a checkbox.

The primary button is `Create`. Create validates the composition and selection
before opening an undo group. On success it selects the new controller and
switches the panel to Manage state.

### Manage state

Do not mirror Effect Controls in the panel. Show:

- the selected carousel name;
- `Ready` or a short actionable broken-state message;
- `Select`;
- `Order` only for a healthy 2D rig;
- `Bake`;
- `Remove`.

`Bake` opens a small choice or confirmation with:

- `Frame`
- `Work area`

Do not keep this choice as a permanent panel setting. Destructive confirmation
must capture the exact instance and composition before it opens. Changing the
selection or active composition must never redirect the pending action.

There is no health taxonomy in the normal UI. Internally distinguish enough
state to refuse unsafe operations. Do not offer Repair. If ownership is
ambiguous, explain that the rig cannot be changed safely.

## After Effects control contract

The controller layer may contain only the following visible Effect Controls,
in exactly this order. A technical control is a plan violation even if its name
starts with an underscore.

### 3D Ring

1. `Card`
2. `Speed`
3. `Radius`
4. `Arc`
5. `Tilt X`
6. `Tilt Y`

### 3D Globe

1. `Spin`
2. `Speed`
3. `Radius`
4. `Tilt X`
5. `Tilt Y`

### 3D Depth Flow

1. `Travel`
2. `Speed`
3. `Length`
4. `Width`

### 2D

1. `Card`
2. `Speed`
3. `Width`
4. `Height`
5. `Depth`
6. `Align`
7. `Offset`
8. `Focus`

Do not add a visible version, layout, ID, marker, time origin, direction,
curve, camera, source, count, or debugging control. Do not add generated Effect
Controls to card layers.

## Control behavior

- `Card`: base card offset. Integers center exact cards; fractional values
  interpolate between them. It is the primary keyframeable motion control for
  Ring and 2D.
- `Spin`: Globe's base rotational offset, expressed in card steps so its
  interaction with Speed remains consistent.
- `Travel`: Depth Flow's base travel offset, expressed in card steps.
- `Speed`: card steps per second. `0` is static, positive moves forward, and
  negative moves backward. Motion uses a deterministic time reference without
  a visible Time Origin control. Speed is intended as a steady live rate;
  custom speed ramps should be made by keyframing Card, Spin, or Travel.
- `Radius`: layout radius in composition pixels.
- `Arc`: Ring coverage in degrees. Clamp to a safe positive minimum through
  `360`. `360` closes the ring; lower values create an open arc.
- `Tilt X` and `Tilt Y`: rotate the complete layout around its center in a
  documented, consistent order. They change layout geometry, not the card's
  own artwork rotation.
- `Length`: total Z travel distance for Depth Flow.
- `Width`: lateral spread for Depth Flow and horizontal diameter for 2D.
- `Height`: vertical diameter for 2D. Equal Width and Height is a circle.
- `Depth`: 2D front/back scale strength. `0` produces equal card sizes; `100`
  produces the strongest safe built-in difference. Use one fixed smooth curve.
- `Align`: when enabled, cards follow the analytic ellipse tangent. When
  disabled, each card keeps its original rotation.
- `Offset`: rotation offset in degrees. It applies on top of original rotation
  and, when Align is enabled, on top of tangent alignment.
- `Focus`: one `0-100` emphasis amount. `0` preserves equal emphasis. Higher
  values use one fixed smooth falloff to enlarge the focused card modestly and
  fade non-focused cards modestly. Do not expose separate scale, opacity, or
  curve controls.

Tooltips may state units and the special values `Speed = 0`, `Arc = 360`, and
`Width = Height`. Keep visible labels exactly as listed.

## Geometry contract

### Ring

- Generate a full or partial ring from one Arc value.
- Use Card and Speed to move cards through stable card slots.
- Apply Tilt X and Tilt Y to positions after base ring geometry is calculated.
- Face cards toward the rendered view with no user-facing facing mode.
- Do not create or modify a camera.

### Globe

- Retain deterministic spherical distribution.
- Spin must rotate the distribution without changing card membership.
- Apply Tilt X and Tilt Y using the same axis meaning and rotation order as
  Ring.
- Use one fixed back-card visibility treatment or none; do not expose Back Fade.
- Face cards toward the rendered view and do not create a camera.

### Depth Flow

- Retain its distinct forward/back travel algorithm.
- Length controls Z travel; Width controls built-in lateral spread.
- Keep one fixed edge fade if needed to hide loop discontinuities.
- Do not expose spread, fade, direction, camera, or blur variants.

### 2D ellipse

- Replace generated/custom path traversal with analytic ellipse math.
- Position uses Width, Height, Card, Speed, and controller position.
- Derive tangent rotation analytically for Align; no mask or path helper is
  needed.
- Derive Depth from normalized position on the ellipse with one smooth curve.
- Preserve every card's original Scale, Rotation, Opacity, parenting, and
  local offset as the base value for expressions.
- Keep cards 2D.
- `Order` takes one Timeline stacking snapshot at the current playhead and
  touches only cards owned by the selected instance.

## Generated resources and ownership

Each v9 carousel should generate only:

- one shape-layer controller;
- owned expressions on selected cards;
- no camera;
- no separate path layer;
- no footage, solids, project folders, or generated project items.

The controller shape layer may contain a minimal non-rendering visual marker
for Timeline identification. It must not affect the composition render.

Store host ownership metadata in the controller and card `comment` fields using
one bounded v9 token. Store expression-visible immutable identity in a layer
marker or another non-Effect-Control mechanism. Expressions should use a fast
generated-name lookup first and an immutable-marker fallback after user rename.
Measure the fallback in a large composition before accepting it.

Use new expression and metadata versions, for example `// AutoCarousel:v9` and
`AC_META:v9`. Detect only v9 as managed by the new implementation. Unknown and
v2-v8 resources are ordinary user content and must remain untouched.

Create must save enough original state to restore safely:

- 2D/3D switch;
- original expressions and enabled state for properties the tool owns;
- original Scale, Rotation/Orientation, Opacity, Position, label, selection,
  lock state, and other values that lifecycle actions temporarily change;
- ownership identity and card order.

Use exact token removal. Never blank a complete user comment.

## Lifecycle behavior

### Create

- Require an active composition and at least four unlocked visual layers.
- Exclude all v9 managed controllers and cards from eligible input.
- For 2D, require 2D cards.
- Build and validate the complete mutation plan before the first mutation.
- Open one undo group before creating the controller or changing cards.
- Roll back partial work on failure and report failure rather than success.

### Select

- Select only the owned controller for the chosen instance.
- Preserve other user selection when that is safer and does not make the
  action ambiguous.

### Order

- Available only for 2D.
- Snapshot card stacking for the current playhead.
- Preserve the relative order of unrelated layers.
- Never poll, schedule, or continuously rewrite layer order.

### Bake: Frame

- Evaluate every owned property at the captured playhead.
- Remove only v9 owned expressions.
- Write static values without redundant keys.
- Restore ordinary card state and delete the pristine controller.
- If the controller contains user additions, detach it instead of deleting it.

### Bake: Work area

- Sample the captured work area.
- Refuse user keys inside the target range before mutation.
- Reduce sampled keys within verified visual tolerances.
- Preserve adjacent user animation and dimensionality.
- Remove only v9 owned live behavior after a successful write.

### Remove

- Remove only v9 owned expressions and state.
- Restore original card properties and labels.
- Delete a pristine owned controller; detach one containing user content.
- Do not retain the carousel's evaluated motion.

Every lifecycle mutation is one After Effects undo step and must reach
`app.endUndoGroup()` through `finally`.

## Removal inventory

Delete code, UI, tests, and documentation for:

- Custom Mask discovery, layer/mask dropdowns, mask refresh, Layer Controls,
  mask identity, custom-path previews, and path-source validation;
- generated path helpers and Circle/Oval path-shape switching;
- Tilted Ring layout and Opening;
- Ring Full/Arc selector;
- Balanced, Compact, Showcase, Apply, and `localStorage` settings;
- carousel name input and Rename action;
- Update and its staged settings form, settings loading, and layout lock state;
- Fit cards, Fit padding, and camera-distance calculation;
- generated cameras, camera focus, card-facing modes, depth blur, and blur
  strength;
- Auto animate, Loop duration, Time origin, and Reverse direction controls;
- Back Fade;
- separate highlight toggle, active-card scale, other-card fade, scale curve,
  and fade curve controls;
- visible marker, ID, version, source, mask-index, and debugging effects;
- Repair and its schema-default reconstruction paths;
- legacy IDs, tags, aliases, control schemas, layout inference, and migration
  adapters for v2-v8;
- Copy Diagnostics as a normal product action;
- dead CSS, handlers, bridge endpoints, helpers, tests, and documentation left
  after these features are removed.

Do not delete a shared helper merely because its name appears in this list.
First prove that no retained v9 creation or lifecycle path uses it.

## Architecture direction

- Keep CEP browser code and ExtendScript host code separate.
- Keep browser-side preview math in parity with host expression math through
  shared fixtures, not runtime code sharing.
- Keep ExtendScript ES3-compatible and wrapped to avoid leaking globals.
- Prefer small per-layout geometry builders plus shared ownership and lifecycle
  helpers.
- Replace the broad legacy schema with one explicit v9 schema per retained
  layout.
- Keep the structured host response envelope only to the degree needed for
  reliable success, refusal, rollback, counts, and next action. Remove fields
  used solely by deleted Repair/diagnostics workflows.
- Keep asynchronous panel request gates for operations that can still race,
  especially instance discovery and composition changes.
- Do not add dependencies or build tooling.

## Expected file impact

- `AutoCarousel-CEP/index.html`: rebuild the form around Create and Manage
  states; remove obsolete controls and dialogs.
- `AutoCarousel-CEP/css/style.css`: remove dead selectors and keep a compact,
  responsive dockable layout.
- `AutoCarousel-CEP/js/app.js`: remove presets, settings editing, Custom masks,
  Update, Fit, Repair, Rename, and diagnostics; retain create/manage state,
  preview, target capture, and lifecycle actions.
- `AutoCarousel-CEP/js/carousel3d.js`: implement retained preview layouts and
  Tilt X/Y parity.
- `AutoCarousel-CEP/js/pathCarousel.js`: replace path/mask preview logic with
  analytic ellipse preview logic.
- `AutoCarousel-CEP/jsx/Carousel3D.jsx`: implement the exact v9 control lists,
  camera-free geometry, and fixed facing behavior.
- `AutoCarousel-CEP/jsx/PathCarousel.jsx`: remove mask/path traversal and build
  the analytic 2D ellipse rig with the exact eight controls.
- `AutoCarousel-CEP/jsx/CarouselShared.jsx`: reduce ownership, schema, lookup,
  Bake, and Remove to v9 requirements.
- `AutoCarousel-CEP/jsx/hostscript.jsx`: remove obsolete CEP endpoints and keep
  only discovery, selection context, Create, Order, Bake, and Remove routes.
- `AutoCarousel-CEP/CSXS/manifest.xml`: align the visible/package version with
  the breaking v9 release.
- `README.md` and `docs/UserManual.md`: document the reduced user workflow and
  exact controls.
- `tests/`: replace legacy/custom/update/repair fixtures with v9 contract,
  safety, geometry, camera, panel, lifecycle, and performance coverage.
- `AGENTS.md`: remove the stale local legacy-copy wording and identify this
  repository as the sole active source.

## Documentation consolidation

After implementation and verification:

- keep this `PLAN.md` as the current roadmap and completed decision record;
- keep a concise user-facing `README.md`;
- keep `docs/UserManual.md` only if the final workflow needs more explanation
  than the README;
- keep one focused manual test plan;
- move durable technical invariants into `AGENTS.md` or one technical reference;
- remove or archive obsolete `MASTER_BUILD_PLAN.md`, `PROJECT_STATE.md`,
  `PRODUCT_DECISIONS.md`, `BEHAVIOR_AND_TEST_MATRIX.md`,
  `COMPATIBILITY_MATRIX.md`, and `RIG_SCHEMA.md` after relevant current facts
  are migrated.

Do not preserve documents merely because they describe removed v8 behavior.

## Implementation milestones

### Phase 0 — baseline and contract

- [x] Create a feature branch from clean `main`.
- [x] Record the current automated baseline.
- [x] Add fixtures asserting the exact allowed panel and AE control names.
- [x] Add negative fixtures proving v2-v8 and unrelated resources are untouched.
- [x] Record the v9 version and ownership contract.

### Phase 1 — v9 ownership and minimal controller

- [x] Implement v9 metadata and non-Effect-Control identity markers.
- [x] Create one controller shape layer with no camera or path helper.
- [x] Prove user rename fallback and multiple-instance isolation in automated
  fixtures and the updated AE harness.
- [x] Prove zero generated visible technical effects in automated fixtures.

### Phase 2 — 3D layouts

- [x] Implement Ring with Radius, Arc, Tilt X, and Tilt Y.
- [x] Implement Globe with Radius, Tilt X, and Tilt Y.
- [x] Implement Depth Flow with Length and Width.
- [x] Implement Card/Spin/Travel plus signed Speed.
- [x] Implement fixed render-facing orientation without a generated camera.
- [x] Update 3D preview parity and tests.

### Phase 3 — 2D ellipse

- [x] Implement analytic Width/Height positioning.
- [x] Implement Card and signed Speed.
- [x] Implement Depth with one fixed smooth curve.
- [x] Implement Align and Offset from the analytic tangent.
- [x] Implement one Focus amount with fixed scale/fade behavior.
- [x] Implement Order at playhead.
- [x] Remove every Custom Mask and generated path dependency.
- [x] Update 2D preview parity and tests.

### Phase 4 — compact panel

- [x] Implement the exact Create fields per layout.
- [x] Implement compact Manage state with Select, conditional Order, Bake, and
  Remove.
- [x] Remove Update and every duplicated live setting.
- [x] Remove presets, persistence, naming, Fit, Repair, and diagnostics UI.
- [ ] Verify keyboard operation, resize behavior, focus return, and captured
  destructive targets.

### Phase 5 — lifecycle

- [x] Adapt Frame baking from the verified Freeze behavior.
- [x] Adapt Work area baking and key reduction.
- [x] Implement v9-only Remove and state restoration.
- [x] Add controller detachment coverage to the real-AE manual gate.
- [ ] Verify one-step Undo for every mutation.

### Phase 6 — deletion and consolidation

- [x] Remove all dead source and tests listed in the removal inventory.
- [x] Remove old compatibility and Repair architecture.
- [x] Remove dead CSS and panel assets.
- [x] Consolidate documentation after migrating current facts.
- [x] Confirm no removed labels, endpoints, tags, or features remain in active
  source.

### Phase 7 — verification and delivery

- [x] Run all Node smoke, panel, syntax, ownership, geometry, lifecycle, and
  performance tests.
- [x] Run focused and combined v9 self-tests in After Effects 2026 (4/4 focused,
  7/7 combined).
- [ ] Complete the critical manual panel and visual pass.
- [ ] Verify save/reopen, duplicate comps, multiple rigs, Undo, Bake, and Remove.
- [x] Update version, README, manual, and compatibility claims from actual
  evidence.
- [x] Review the final diff, commit focused milestones, and push the branch.

## Automated verification requirements

At minimum, automated coverage must prove:

- CEP JavaScript parses in the minimum targeted Chromium syntax level.
- Every JSX file parses and contains no prohibited ES3 syntax.
- Panel markup contains only the approved fields and actions.
- Every layout creates exactly the approved visible Effect Controls in the
  approved order.
- No generated camera, path layer, solid, footage, or project item is created.
- Ring `Arc = 360` closes cleanly and partial Arc values remain evenly spaced.
- Tilt X/Y preview and host geometry agree.
- Globe and Depth Flow loop without invalid numeric values.
- 2D equal dimensions produce a circle and unequal dimensions produce an oval.
- Align tangent math works with unparented, parented, rotated, non-uniform, and
  mirrored parent chains.
- Depth and Focus preserve original Scale and Opacity as base values.
- Speed zero/positive/negative behavior is deterministic.
- Multiple instances with duplicate display names never cross-target.
- Renaming a controller does not break its cards.
- Old v2-v8 tags and unrelated lookalike comments remain untouched.
- Frame Bake, Work area Bake, Remove, and rollback preserve user-authored data.
- Large-composition fallback lookup and 4/20/60/100-card generation remain
  inside recorded budgets.

## Real After Effects verification

Use a fresh disposable project and test:

- Ring full, partial, and tilted results with 4, 12, and 48 cards;
- Globe and Depth Flow with positive, zero, and negative Speed;
- 2D circle and several wide/tall ovals;
- all controls at minimum, default, and maximum useful values;
- comps with no camera and comps with an existing animated camera;
- cards with different sizes, anchors, scales, rotations, parents, and labels;
- duplicate controller names and manual controller rename;
- multiple 3D and 2D instances in one composition;
- Order at several 2D playhead positions;
- Frame Bake and Work area Bake against the live result;
- Remove, one-step Undo, save/reopen, comp duplication, and project import;
- a controller with user-added shape content or effects;
- narrow, short, wide, docked, floating, and high-DPI panel layouts;
- complete keyboard operation and confirmation cancellation;
- expression errors and practical playback with 20 and 60 lightweight cards.

Record exact AE version, OS, expression engine, commit, test totals, and manual
results. Node tests do not substitute for this gate.

## Acceptance criteria

The redesign is complete only when all of the following are true:

- The panel offers both 3D and 2D modes.
- 3D offers only Ring, Globe, and Depth Flow.
- 2D uses one Width/Height ellipse model and has no Custom Mask path.
- No named value preset or reproducible duplicate layout remains.
- Create state shows no more than the approved fields for its active layout.
- Manage state has only Select, conditional Order, Bake, and Remove.
- Each generated controller has exactly its approved visible controls and no
  technical controls.
- No AutoCarousel camera or separate path helper is generated.
- Every retained control updates the rig live without an Update action.
- Old rigs are ignored and untouched.
- User-authored expressions, effects, keys, comments, labels, layers, and
  project items survive every lifecycle action.
- Create, Order, both Bake choices, and Remove are each one undo step.
- Automated tests pass and the critical real-AE/manual gates are recorded.
- User documentation describes only shipped v9 behavior.
- The final working tree is clean and every completed milestone is committed
  and pushed.

## Risks and safeguards

- Removing generated cameras makes results depend on the composition's render
  camera. Test default and existing-camera cases before accepting framing and
  facing behavior.
- Signed Speed is smaller than the old motion UI but changing a steady rate can
  change phase. Keep Card/Spin/Travel as the explicit animation controls and
  document Speed as a constant-rate convenience.
- Moving 2D dimensions into live expressions increases per-frame work. Measure
  expression cost at realistic card counts.
- Removing compatibility must not turn old rigs into cleanup candidates. New
  ownership checks must require exact v9 proof.
- Removing Repair makes conservative refusal more important. A broken rig must
  remain visible and untouched rather than being guessed into a valid state.
- Deleting old code can accidentally remove mature Bake and ownership safety.
  Preserve proven generic behavior with focused tests before deleting its old
  callers.

## Instructions for the implementation agent

1. Work only in this repository and keep unrelated work untouched.
2. Follow the phases in order and update their checkboxes from evidence.
3. Add or change tests before changing intentional behavior.
4. Keep a runnable checkpoint after each phase.
5. Do not restore a removed feature to make an old fixture pass; replace the
   obsolete fixture with the v9 contract.
6. Do not expose internal state as an Effect Control to save implementation
   time.
7. Do not claim host behavior from Node tests.
8. Stop for user input only if a decision would change the approved visible
   controls, layouts, or lifecycle actions.
9. Commit focused milestones and push after verification.
