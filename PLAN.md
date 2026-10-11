# AutoCarousel plan

Current plan. Git history holds how it got here.

**Status:** v10 (one shapeable rig per dimension: Linear, Ellipse, Path,
Sphere) is on `main`; its rig, panel, and docs pass every check below.
Presets are tuned from rendered frames, and `tools/build-zxp.js` builds a
signed, verified download. Still open before the free release: the support
email, a public home for the version file, publishing, and branding.

## Goal

Motion designers making SaaS explainers need many carousel looks (sliders,
Cover Flow, stacks, rings, oval collages, card clouds). Fixed layouts cannot
reach most of them. v10 gives one rig whose look comes from clear,
After Effects-named settings, in the spirit of aescripts Grid Builder:
pick a shape and a preset, click Create, then shape everything in Effect
Controls.

## Non-goals

No blur or other effects on cards, no camera creation, no skew, no
step/auto-advance motion, no grids (rows and columns), no changing a rig's
shape after Create, no 2D↔3D conversion, no number fields in the panel, no
migration of v2–v9 rigs.

## v10 product contract

### Shapes and presets

The Create view offers `2D` / `3D`, then **Shape**, then **Preset** (filtered
by shape and dimension, `Default` first). A preset only fills starting values;
every value stays editable in Effect Controls.

| Shape | 2D presets | 3D presets |
|---|---|---|
| Linear | Default, Slider | Default, Slider, Cover Flow, Stack, Cloud |
| Ellipse | Default, Oval Collage, Arc | Default, Ring, Arc |
| Path | Default | Default |
| Sphere | — | Default, Focus Cloud |

Preset values are defined once in the panel (`js/presets.js`), sent to the
host with Create, and validated and clamped by the host. They are tuned from
rendered frames of seven 420×260 cards in a 1920×1080 comp. Cards turned
along a curve (Along Path, Towards Center) intersect when neighbors sit
closer than a card's width, so presets with many overlapping cards keep
them parallel (Off).

### Controller and effect

- One shape-layer controller per rig, holding exactly one effect
  named **`Carousel 2D`** or **`Carousel 3D`**: a pseudo effect from a bundled
  `.ffx`, with collapsible sections (collapsed by default). The first section is named after the
  shape. Nothing technical is visible; IDs live in metadata (see Ownership).
- Settings, in this order (2D drops what is marked 3D):

| Section | Settings |
|---|---|
| Linear | `Spacing` |
| Ellipse | `Width`, `Height` (2D) or `Depth` (3D), `Arc` |
| Path | `Path Layer` (Layer control), `Spacing` |
| Sphere (3D) | `Radius` |
| Animation | `Front Card`, `Speed` |
| Carousel Transform | `Position`, `Scale`, `X Rotation`/`Y Rotation` (3D), `Z Rotation` (2D: `Rotation`), `Opacity` |
| Card Transform | `X Rotation`/`Y Rotation` (3D), `Z Rotation` (2D: `Rotation`), `Auto-Orient` |
| Other Cards | `Scale`, `Opacity`, `Y Rotation` (3D) or `Rotation` (2D), `Z Position` (3D), `Range` |
| Random | `X Position`, `Y Position`, `Z Position` (3D), `Rotation`, `Random Seed` |

- Display names repeat across sections (`Scale`, `Opacity`, `Position`),
  so expressions must address parameters **by index** from one schema table
  (`acSchema` in `js/carouselSchema.js`), never by display name. Section starts and
  ends are parameters too.
- The `.ffx` files are generated from that table by `tools/build-ffx.js`
  (`tools/ffx.js` writes the RIFX format, learned from presets that ship
  with After Effects). Effect match names are `Pseudo/AC10 <2D|3D> <Shape>`.
  A match name is bound to its parameter layout for an AE session, so any
  schema change needs a new match name.
- Random offsets are amounts, so they are sliders (a Point control would
  draw a meaningless crosshair).

### Setting behavior

- **Front Card:** which card is in front, in card steps. Fractional values
  move between cards. Cards wrap around forever, so keyframing Front Card
  (with `loopOut` if wanted) never runs out of cards. **Speed** adds card
  steps per second (0 = still, sign = direction). New rigs start at 0.
- **Linear:** cards on a straight line through the controller, `Spacing` px
  apart, the front card at the center.
- **Ellipse:** `Width` × `Height` (2D) or `Width` × `Depth` (3D, horizontal
  ring) diameters. `Arc` 360 closes it; less spreads the cards over an open
  arc (`Arc` / card count degrees apart). The front card is at the bottom
  (2D) or nearest the viewer (3D).
- **Path:** cards follow the first path found in the chosen shape layer,
  evenly spaced by arc length, `Spacing` px apart, the front card at the
  path's midpoint. A closed path loops seamlessly; past the ends of an open
  path, cards continue straight. Group transforms inside the path layer are
  ignored, and parametric shapes need converting to Bezier. The path layer is user
  content: read only, never modified. With no valid layer (none, deleted, or
  the Layer control pointing at the controller itself), cards fall back to
  Linear.
- **Sphere:** cards spread evenly over a sphere of `Radius` (Fibonacci points,
  shifted so card 0 is on the equator facing the viewer at Front Card 0);
  Front Card spins the sphere around Y by one card share of a turn per
  step, so on a sphere it is a spin amount, not a guarantee that that card
  is nearest the viewer.
- **Carousel Transform:** moves, scales, rotates, or fades the whole
  carousel, on top of the controller layer's own transform. `Position` is a
  point in the controller's effect space; Create sets it to the controller
  center. (A preset's point default is absolute, measured against the
  1920×1080 size stored in the `.ffx`, so `Reset` gives the center of a
  1080p comp.)
- **Card Transform:** rotation added to every card. `Auto-Orient` follows
  After Effects' own wording: 3D `Off` / `Towards Camera` / `Along Path` /
  `Towards Center`; 2D `Off` / `Along Path`. `Towards Camera` uses the
  active camera, or faces the viewer when the comp has none. Cards must
  never appear mirrored or flipped: when a card's front would face away
  from the eye, it turns 180° around its own up axis, which happens while
  it is edge-on. Two measured AE facts (AE 2026,
  2026-10-11): in expressions `thisComp.activeCamera` is never `null`; with
  no camera it is AE's default camera at `[w/2, h/2, -1777.78]` (1280 wide).
  And `lookAt` aims the layer's +Z at the target while a layer's front faces
  −Z, so v9's Orientation shows every card's back, upside down (the reported
  Ring case: all 8 cards mirrored, facing −1).
- **Other Cards:** cards away from the front card blend toward these values
  over `Range` card steps (default 1). Rotation is signed by side (left and
  right cards turn opposite ways) for Cover Flow. The front card is never
  changed.
- **Random:** a stable random offset per card (`X/Y/Z Position`, `Rotation`
  maximum), repeatable through `Random Seed`. Each card has its own seed
  in its metadata, so the offset follows the card through reorders and does
  not depend on the layer index.
- Each card keeps its own Scale, Opacity, and Rotation as the base the rig
  adds to.

### Generated resources and safety

- Generated: the controller (shape layer), its one effect, owned
  expressions on card transforms (3D: Position, Orientation, X/Y/Z Rotation,
  Scale, Opacity; 2D: Position, Rotation, Scale, Opacity), and ownership
  metadata. Never a camera, solid, null, path helper, project item, or card
  effect.
- **Ownership:** v10 comment metadata, controller marker, and expression
  prefix (`// AutoCarousel:v10:id=…`). A renamed controller keeps working.
  v2–v9 rigs and unknown resources are user content: never discovered,
  changed, or removed.
- **Create** needs an active comp, 4+ unlocked visual layers (2D: 2D
  layers), no existing transform expressions, and the project's expression
  engine set to JavaScript. Otherwise it refuses with one clear message
  (e.g. "Set File > Project Settings > Expressions to JavaScript."). It
  validates first, is atomic, uses one undo group, and selects the
  controller. Card order is the selection order.
- **Order** (2D only) restacks cards so the one nearest the front card is
  on top, as a snapshot at the playhead. 2D Create runs the same stacking
  once. **Bake** (`Frame` / `Work area`)
  writes the evaluated values (static values stay one value, keys are
  reduced) and refuses user keys in the range. **Remove** clears owned
  expressions and restores each card's original 2D/3D state. Both touch
  owned resources only; a controller with user additions (effects,
  content, markers, keys, expressions, comment text) is detached rather than
  deleted.
- **Card list edits** (add, release, reorder) rewrite only owned
  expressions, keep every setting and keyframe, and use one undo group. A rig
  never drops below 4 cards. Releasing a card restores it; it never deletes a
  layer.

### Panel

One CEP panel in the existing dark style.

- **Header:** `Carousel` selector (`New`, then each v10 rig) and one message
  line that shows text only when there is something to say.
- **Create:** `2D` / `3D`, `Shape`, `Preset`, the static preview of the
  chosen preset, the usable card count, `Create`. No number fields.
- **Manage** (a rig chosen in the selector, which also selects its
  controller): `Order` (2D only), `Bake`, `Remove`, then the card list:
  - drag ≡ to change the carousel order (not the timeline order);
  - the number matches `Front Card`;
  - clicking a name selects that layer;
  - × releases the card;
  - `Add Selected Layers` appends the selected layers.
- **Update note:** the panel fetches one small public version file
  (`{"version": "x.y.z", "url": "https://…"}`, `VERSION_URL` in `app.js`,
  empty until the public host exists). When a newer version exists it shows
  a quiet note with a link. Nothing about the user is sent; offline,
  nothing is shown.
- A refresh runs on any panel click (capture phase, at most once a second)
  and rebuilds a part of the panel only when its data changed. A message
  describes the context it was made in and clears when the comp, the usable
  selection, or the rigs change.
- Keep the existing panel rules: action buttons are never disabled by AE
  context (the click revalidates and reports), and a pending Bake or Remove
  is bound to the captured rig and comp. No visible version number.

### Compatibility

After Effects 2022 or newer (manifest host range `22.0+`), JavaScript
expression engine, CEP. Tested on Windows with the installed AE (26.x); macOS
is expected to work and is marked untested.

## Code layout

| File | Role |
|---|---|
| `AutoCarousel-CEP/jsx/CarouselShared.jsx` | Ownership, metadata, Create, lifecycle (Bake, Remove, card list edits), the card expression prelude |
| `AutoCarousel-CEP/jsx/Carousel3D.jsx` | 3D expressions |
| `AutoCarousel-CEP/jsx/Carousel2D.jsx` | 2D expressions and Order |
| `AutoCarousel-CEP/jsx/hostscript.jsx` | Bridge endpoints; validates every payload value |
| `AutoCarousel-CEP/ffx/` | One generated pseudo-effect `.ffx` per dimension and shape |
| `tools/ffx.js`, `tools/build-ffx.js` | `.ffx` writer and generator (`--check` reports stale files) |
| `AutoCarousel-CEP/js/carouselSchema.js` | The effect schema (ES3, single source): host, `.ffx` generator, and panel preview |
| `AutoCarousel-CEP/js/presets.js` | Preset values (single source) |
| `AutoCarousel-CEP/js/preview.js` | Static preview; places cards with the same math and order of operations as the expressions |
| `AutoCarousel-CEP/js/carouselMath.js` | The one source of the carousel math (ES3): the panel preview loads it, the host includes it, and the host copies each function's source into the card expressions |
| `AutoCarousel-CEP/js/app.js`, `panelState.js`, `index.html`, `css/style.css` | Panel (renders rebuild only when their data changed, so a refresh never replaces a control under the pointer) |
| `tools/build-zxp.js` | Builds, signs (Adobe ZXPSignCmd, self-signed certificate), verifies, and packages the download into `dist/` |
| `release/` | `release.json` (author, support email, download page, version-file URL; empty until known), `LICENSE.txt` and `INSTALL.txt` templates |
| `docs/WebGuide.md` | Content for the public download page and guide |
| `tools/render-presets.mjs`, `tools/ae-window-shot.ps1` | Preset frames for inspection (see Verification) |
| `tests/` | See Verification |

Host code stays ES3. Keep the rig code independent of the panel so the panel
alone can move to UXP later.

## Verification

Fully automated and deliberately lean: no manual checklist, and no tests
that only mirror implementation details. Tests print one line per failure
plus a one-line summary.

1. **Node checks** (seconds):
   - `tests/autocarousel_smoke.js`: shape and path math, the AE rotation
     order, schema order and indices, generated expressions (ownership tag,
     marker lookup, embedded math, no parameter names, they parse), effect
     files current (`tools/build-ffx.js --check`), payload validation,
     presets, ES3 syntax, balanced undo groups, manifest range.
   - `tests/panel_state_smoke.js`: panel states, shapes and presets, card
     moves, the update note, and the preview matching the generated
     expressions (position, scale, orientation, rotations) for every
     non-Path preset.
   - `tests/autocarousel_performance.js`: expression generation, the
     500-layer metadata scan, and the path math.
2. **Panel in headless Chrome:** `tests/panel_browser.js` loads `index.html`
   with a scripted host, drives Create, Manage, the card list (drag and
   keyboard), the dialogs, and the update note, asserts the payloads and
   that no button is disabled, and saves screenshots at 260, 300, and 420 px
   to look at. Needs a Linux Chrome with `libnss3`.
3. **AE self-test** (`tests/AutoCarousel-SelfTest.jsx`, bundled by
   `tests/build_ae_selftest_bundle.js`, run unattended through
   `.claude/skills/ae-extendscript-wsl/scripts/run-ae-selftest.mjs`), 20
   cases in temporary comps: every shape in both dimensions at defaults
   with look checks; every preset; Path follow and fallback; a closed path
   loop; Bake and Remove; detach; add, release, and reorder keeping
   settings and keys; refusals (too few cards, existing expressions, the
   Legacy engine); isolation from a second rig and old resources; 2D
   Order; parented cards; Towards Camera with a camera; the reported tilted
   Ring in every Auto-Orient mode; and the panel bridge endpoints.
4. **Look checks** (`tests/AutoCarousel-LookChecks.jsx`, inside the AE
   self-test) sample card corners on screen and in world space: mirrored,
   turned away, not upright, sudden flip (ignored while a card is
   edge-on), wrong front card, out of frame.
5. **Rendered frames:** `node tools/render-presets.mjs <out-dir> [filter]`
   builds each preset in AE (`tests/AutoCarousel-RenderPreset.jsx`, seven
   colored cards, viewer maximized) and screenshots the AE window
   (`tools/ae-window-shot.ps1`; `renderQueue.render()` and `saveFrameToPng`
   were unreliable from the runner in AE 26.5). Inspect every frame after
   changing presets or shape math.
6. **Package:** `node tools/build-zxp.js` signs with a timestamp, runs
   `ZXPSignCmd -verify`, checks the package lists the whole extension, and
   stamps the manifest version into the staged `app.js`. The smoke test
   checks that `app.js`, the manifest, and the release templates agree.

Last full run: AE 2026, 2026-10-11, AE self-test 20 passed, 0 failed; all
Node and panel checks passed.

**Known limits** (not automatable): pressing Undo (scripts cannot; the
checks assert one undo group per action), macOS, AE versions other than the
installed one, and taste in preset values.

## Remaining work

1. **Release (free).** Done: signed `.zxp` build, install text, freeware
   license, web guide content. Open, needing the user:
   - a support email (shared by all of the user's scripts) in
     `release/release.json` and `docs/WebGuide.md`;
   - a public home for the version file (for example a small public GitHub
     repository holding only `version.json`), then `versionUrl` and
     `productUrl` in `release/release.json`;
   - publish on Gumroad (pay what you want, minimum 0), then submit to
     aescripts.

   Signing uses a self-signed certificate in `~/.config/autocarousel-signing`
   (outside Git; back it up so updates keep the same signer). macOS users
   may need the Debug Mode fallback in `INSTALL.txt` (Adobe's 2024 known
   issue: sign on the platform users run; this build signs on Windows).
2. **Branding (last).** Icon, cover image, and store screenshots, in the
   panel's colors. The demo video and preset previews are made by the user
   with the finished tool.

## Acceptance

v10 is done when every check above passes and these reference looks can be
made from presets plus setting changes:

- a testimonial slider and a diagonal strip;
- Cover Flow;
- a stacked deck;
- an arc of fanned cards;
- a tilted 3D ring;
- an oval collage with random tilt;
- a 3D card cloud with a focused front card.

## Open items

- Support email address and the public URL for the version file (see
  Remaining work).
- CEP is disabled by default in December 2028 and removed in December 2029.
  Plan the panel's move to UXP once After Effects UXP support is stable.
