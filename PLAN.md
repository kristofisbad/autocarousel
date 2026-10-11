# AutoCarousel plan

Current product contract. Git history holds how it got here.

**Status:** v9 is on `main` and passes the Node checks and the AE self-tests
(combined 7/7, 2D 4/4).

## What it does

A CEP panel that turns four or more selected layers into a live carousel: 3D
Ring, Globe, or Depth Flow, or a 2D ellipse. All artistic controls live on
one controller layer.

## Rules

- **Layouts:** Ring (partial or full via `Arc`, tilted via `Tilt X/Y`), Globe,
  Depth Flow, and a 2D ellipse (equal Width and Height makes a circle). There
  is no Custom Mask, no presets, and no separate Tilted, Full, or Arc layout.
- **No camera** is ever created. 3D cards face the active camera, or AE's
  default view.
- **Controller Effect Controls**, exactly in this order, and nothing
  technical:
  - Ring: `Card`, `Speed`, `Radius`, `Arc`, `Tilt X`, `Tilt Y`
  - Globe: `Spin`, `Speed`, `Radius`, `Tilt X`, `Tilt Y`
  - Depth Flow: `Travel`, `Speed`, `Length`, `Width`
  - 2D: `Card`, `Speed`, `Width`, `Height`, `Depth`, `Align`, `Offset`,
    `Focus`
- **Controls:** `Card`, `Spin`, and `Travel` are offsets in card steps
  (keyframe them for custom motion). `Speed` is card steps per second (0 is
  static, the sign sets direction, new rigs start at 0). `Arc` 360 closes the
  ring. `Depth` 0–100 is front/back scale. `Align` follows the ellipse
  tangent. `Offset` is in degrees. `Focus` 0–100 enlarges and fades by
  distance from the focused card. Every control updates live; there is no
  Update action.
- **Generated resources:** one shape-layer controller (non-rendering) plus
  owned expressions on the cards. No camera, path layer, solids, or project
  items. Card layers get no Effect Controls. IDs, time origin, and schema
  live in comments, markers, and expression literals, never in controls.
- **Ownership:** `// AutoCarousel:v9:id=…` and `AC_META:v9`. A renamed
  controller keeps working. v2–v8 and unknown resources are user content and
  are never touched.
- **Create** needs an active comp and 4+ unlocked visual layers (2D needs 2D
  layers). It validates first, is atomic and one undo step, then selects the
  controller.
- **Order** (2D only) snapshots card stacking at the playhead and touches
  only owned cards.
- **Bake** asks `Frame` or `Work area` when invoked. Frame writes static
  values. Work area samples, reduces keys, and refuses user keys in range.
  Then it removes the live rig; a controller with user additions is detached,
  not deleted.
- **Remove** restores the original card properties and labels and removes
  only v9 state.
- A pending confirmation is bound to the captured instance and comp.
  Selection changes never redirect it. Every action is one undo step.

## Panel

- Shared header: a `Carousel` selector (`New`, then each v9 rig), one status
  line, the selected card count, and a live preview.
- **Create:** `3D` / `2D`, then `Layout` (`Ring`, `Globe`, `Depth Flow`) and
  only that layout's fields:
  - Ring: `Radius`, `Arc`, `Tilt X`, `Tilt Y`
  - Globe: `Radius`, `Tilt X`, `Tilt Y`
  - Depth Flow: `Length`, `Width`
  - 2D: `Width`, `Height`, `Depth`, `Align`, `Offset`, `Focus`

  Numbers are compact inputs with drag-scrub on the value and label,
  modifier precision, and double-click reset. Then `Create`.
- **Manage:** the rig name, `Ready` or a short broken-state message,
  `Select`, `Order` (healthy 2D only), `Bake`, and `Remove`. It doesn't mirror
  Effect Controls and has no Repair, Rename, Fit, presets, or diagnostics.
- The menu entry is **Window > Extensions > AutoCarousel**, with no visible
  version.

## Tests

- `tests/autocarousel_smoke.js`, `tests/panel_state_smoke.js`, and
  `tests/autocarousel_performance.js` cover the geometry math, controls,
  ownership, panel state, and the 500-layer scan budget.
- AE harness: `node tests/build_ae_selftest_bundle.js combined <out.jsx>` (or
  `2d`), then run it in AE.
- Verification is automated only; there is no manual test checklist.
- Known limits that automation cannot cover: pressing Undo (AE scripts cannot
  trigger it, so Node checks assert one undo group per action), macOS, and AE
  versions other than the installed one.
