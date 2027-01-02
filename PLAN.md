# AutoCarousel plan

Current plan. Git history holds how it got here.

**Status:** v11.2 (11.2.1) is released on GitHub, free, and only there: no
Gumroad or aescripts listing.

## Goal

Motion designers making SaaS explainers need many carousel looks (sliders,
card flows, stacks, rings, oval collages, card clouds). Fixed layouts cannot
reach most of them. One rig gives every look from clear, After Effects-named
settings, in the spirit of aescripts Grid Builder: pick a shape and a preset,
click Create, then shape everything in Effect Controls.

## Non-goals

No blur or other effects on cards, no camera creation, no skew, no
step/auto-advance motion, no grids (rows and columns), no changing a rig's
shape after Create, no 2D↔3D conversion, no number fields in the panel, no
migration of v2–v10 rigs.

## Product contract

### Shapes and presets

The Create view offers `2D` / `3D`, then **Shape**, then **Preset** (filtered
by shape and dimension, `Default` first). A preset only fills starting values;
every value stays editable in Effect Controls.

| Shape | 2D presets | 3D presets |
|---|---|---|
| Line | Default, Slider | Default, Slider, Flow, Stack, Scatter, Cover Flow, Card Deck |
| Ellipse | Default, Collage, Fan | Default, Ring, Arc, Helix |
| Path | Default | Default |
| Sphere | — | Default, Focus |

Preset values are defined once in the panel (`js/presets.js`), sent to the
host with Create, and validated and clamped by the host. A preset may also
set the controller layer's transform (`transform`: offset from the comp
center, rotation, scale; validated by `acCleanTransform`), which is how the
tilted 3D Ellipse presets, the Arc and Fan offsets, and the turns
of Stack and Card Deck are made. They are tuned from
rendered frames of seven 420×260 cards in a 1920×1080 comp. Cards turned
along a curve (Facing Path, Center) intersect when neighbors sit
closer than a card's width, so presets with many overlapping cards keep
them parallel (Off, or Facing Camera in Stack and Card Deck).

`Flow` and `Cover Flow` swap cards without them cutting through each other
because Falloff 0.5 finishes the turn before two cards meet halfway: that
needs `Spacing >= card width * cos(Y Rotation)`, and in the tighter `Flow`
also enough `Z Position` for the turning card to clear its neighbor.

`Stack` is a `Behind` line leaned back 66 degrees: however many cards there
are, each is 100 px further back than the one before it, more than their
random tilts reach, and the front card leaves forward. `Card Deck` is a `Behind` line
turned 45 degrees with `Spacing = Z Position / Falloff`: line and Z offsets
add up to straight back for the stack, and to straight left for the front
card while it leaves. Falloff 20 keeps that true for up to 20 cards.

### Controller and effect

- One shape-layer controller per rig, holding exactly one effect
  named **`Carousel 2D`** or **`Carousel 3D`**: a pseudo effect from a bundled
  `.ffx`, with collapsible sections (collapsed by default). The first section is named after the
  shape. Nothing technical is visible; IDs live in metadata (see Ownership).
- Settings, in this order (2D drops what is marked 3D), with short, generic
  names (3D: Ellipse 16 settings, Line 15, Path 14, Sphere 13; 2D: Line and Ellipse 14, Path 13):

| Section | Settings |
|---|---|
| Line | `Spacing`, `Spread` (`Both Sides` / `Behind`), `Direction` (`Horizontal` / `Vertical`) |
| Ellipse | `Width`, `Height` (2D) or `Depth` (3D), `Arc`, `Rise` (3D) |
| Path | `Path` (Layer control), `Spacing` |
| Sphere (3D) | `Radius` |
| Animation | `Front Card`, `Speed` |
| Cards | `Facing` (3D `Off` / `Camera` / `Path` / `Center` / `Outward`; 2D `Off` / `Path`) |
| Other Cards | `Scale`, `Opacity`, `Y Rotation` (3D) or `Rotation` (2D), `Z Position` (3D), `Falloff` |
| Random | `Position`, `Scale`, `Rotation`, `Seed` |

- No setting repeats a layer transform: the controller layer's own
  Position, Scale, Rotation (3D: X/Y/Z), and Opacity move, size, turn, and
  fade the whole carousel, and each card's own Rotation turns that card.
- Display names repeat across sections (`Scale`, `Opacity`, `Rotation`),
  so expressions must address parameters **by index** from one schema table
  (`acSchema` in `js/carouselSchema.js`), never by display name. Section starts and
  ends are parameters too.
- The `.ffx` files are generated from that table by `scripts/build-ffx.js`
  (`scripts/ffx.js` writes the RIFX format, learned from presets that ship
  with After Effects). Effect match names are `Pseudo/AC10r5 <2D|3D> <Shape>`
  (`r5` is the schema revision; rigs made by v10.x keep playing and, like v2-v9 rigs,
  are user content that v11.2 never discovers or changes. v11.0 rigs (`r4`)
  keep playing too, but share the v11 metadata, so they are listed as changed
  by hand and only Remove works on them).
  A match name is bound to its parameter layout for an AE session, so any
  schema change needs a new match name.
- Random offsets are amounts, so they are sliders (a Point control would
  draw a meaningless crosshair).

### Setting behavior

- **Front Card:** which card is in front, in card steps. Fractional values
  move between cards. Cards wrap around forever, so keyframing Front Card
  (with `loopOut` if wanted) never runs out of cards. On open shapes
  (Line, Path, Ellipse with Arc under 360) a card fades out over the last
  half card step before the wrap and back in after it (`acmEdgeFade`). **Speed** adds card
  steps per second (0 = still, sign = direction). New rigs start at 0.
- **Line:** cards on a straight line through the controller, `Spacing` px
  apart, the front card at the center. `Direction` `Vertical` runs the line
  down the controller's Y axis instead of X. `Spread` `Behind` puts every
  card behind the front card (slots `[-0.5, n - 0.5)` instead of `[-n/2, n/2)`): the
  front card leaves forward, fading over half a card step, and fades back
  in at the back of the stack; at whole Front Card values every card is
  fully visible.
- **Ellipse:** `Width` × `Height` (2D) or `Width` × `Depth` (3D, horizontal
  ring) diameters. `Arc` 360 closes it; less spreads the cards over an open
  arc (`Arc` / card count degrees apart). The front card is at the bottom
  (2D) or nearest the viewer (3D). A negative `Height` (2D) or `Depth` (3D)
  flips the bulge: the 2D arc bows upward with the front card highest (a fan),
  the 3D arc bends toward the viewer around a far front card. `Rise` (3D) moves
  each card `Rise` px further down the controller's Y axis per card step
  from the front card (a helix); a ring with Rise counts as open, so it
  fades at the wrap.
- **Path:** cards follow the first path found in the chosen shape layer,
  evenly spaced by arc length, `Spacing` px apart, the front card at the
  path's midpoint. A closed path loops seamlessly; past the ends of an open
  path, cards continue straight. Group transforms inside the path layer are
  ignored, and parametric shapes need converting to Bezier. The path layer is user
  content: read only, never modified. With no valid layer (none, deleted, or
  the Layer control pointing at the controller itself), cards fall back to
  a horizontal Line.
- **Sphere:** cards spread evenly over a sphere of `Radius` (Fibonacci points,
  shifted so card 0 is on the equator facing the viewer at Front Card 0);
  Front Card spins the sphere around Y by one card share of a turn per
  step, so on a sphere it is a spin amount, not a guarantee that that card
  is nearest the viewer.
- **Controller transform:** cards are placed in the controller layer's
  space (`toWorld`), so its Position, Scale, and Rotation carry the whole
  carousel and its Opacity multiplies every card's. Create puts the
  controller at the comp center plus the preset's offset.
- **Cards:** `Facing` 3D `Off` / `Camera` / `Path` / `Center` / `Outward`;
  2D `Off` / `Path`. `Center` and `Outward` use the horizontal direction
  from the ring's axis (`acmShape` returns it as `r`; other shapes use the
  position): `Center` faces the axis, `Outward` turns the card's width away
  from it, so with Width = Depth = card width the cards' inner edges meet on
  the axis (the `Helix` preset). `Camera` uses the
  active camera, or faces the viewer when the comp has none. Cards must
  never appear mirrored or flipped: when a card's front would face away
  from the eye, it turns 180° around its own up axis, which happens while
  it is edge-on. Two AE facts the expressions rely on: in expressions
  `thisComp.activeCamera` is never `null`; with no camera it is AE's default
  camera at `[w/2, h/2, -1777.78]` (1280 wide). And `lookAt` aims the
  layer's +Z at the target while a layer's front faces −Z, so Orientation
  must not use `lookAt` directly or every card shows its back, upside down.
- **Other Cards:** cards away from the front card blend toward these values
  over `Falloff` card steps (default 1). Rotation is signed by side (left and
  right cards turn opposite ways) for Flow. The front card is never
  changed.
- **Random:** a stable random offset per card (`Position` as a maximum
  offset on every axis, `Scale` as a maximum percent bigger or smaller,
  `Rotation` maximum degrees on every axis; 3D X/Y are folded into
  Orientation like Other Cards rotation), repeatable through `Seed`. Each card has its own seed
  in its metadata, so the offset follows the card through reorders and does
  not depend on the layer index.
- Each card keeps its own Scale, Opacity, and Rotation as the base the rig
  adds to.

### Generated resources and safety

- Generated: the controller (shape layer), its one effect, owned
  expressions on card transforms (3D: Position, Orientation, Scale,
  Opacity, with the rig's card rotation folded into Orientation so the
  card's own X/Y/Z Rotation stay free; 2D: Position, Rotation, Scale,
  Opacity), and ownership metadata. Never a camera, solid, null, path helper, project item, or card
  effect.
- **Ownership:** v11 comment metadata, controller marker (empty comment,
  ID in marker parameters; 11.0/11.1 comment markers still recognised), and
  expression prefix (`// AutoCarousel:v11:id=…`). A renamed controller
  keeps working. v2–v10 rigs and unknown resources are user content: never
  discovered, changed, or removed.
- **Create** needs an active comp, 4+ unlocked visual layers (2D: 2D
  layers) whose Position is not separated into dimensions, no existing
  transform expressions, and the project's expression
  engine set to JavaScript. Otherwise it refuses with one clear message
  (e.g. "Set File > Project Settings > Expressions to JavaScript."). It
  validates first, is atomic, uses one undo group, and selects the
  controller. Card order is the selection order.
- **Core create (other tools):** `acCreateCarouselCore(comp, cards, options)`
  in `jsx/CarouselShared.jsx` is Create without the panel. `options` is
  `{mode, shape, values, transform, instanceId}`; it validates, rolls back,
  and writes the same resources, opens no undo group, and returns
  `{id, name, mode, shape, cards, controller, cardLayers}`. The panel's
  `acCreateCarousel` wraps it in the `AutoCarousel Create` undo group and
  selects the controller. `after-effects/motion-mcp` pins it
  (`autocarousel.create`, pinned to commit `1306e9d`): keep the name, the
  `options` keys, and the return fields stable or change both repositories
  together.
- **Order** (2D only) restacks cards so the one nearest the front card is
  on top, as a snapshot at the playhead. 2D Create runs the same stacking
  once. **Bake** (`Frame` / `Work area`)
  writes the evaluated values (static values stay one value, keys are
  reduced) and refuses user keys in the range. **Remove** clears owned
  expressions and restores each card's original 2D/3D state; it also works
  on a rig changed by hand (it only touches resources tagged with the rig's
  ID), so a damaged rig always has a way out. Both touch
  owned resources only; a controller with user additions (effects,
  content, markers, keys, expressions, comment text) is detached rather than
  deleted.
- **Card list edits** (add, release, reorder) rewrite only owned
  expressions, keep every setting and keyframe, and use one undo group. A rig
  never drops below 4 cards. Releasing a card restores it; it never deletes a
  layer.

### Expression cost

Budget basis (script-side `valueAtTime`, which overstates cross-property
reads): each distinct effect read costs about 0.05 ms and each
`toWorld`-family call about 0.07 ms; embedded math and the marker lookup
are nearly free. So each expression embeds only the math functions it uses
(`AC_MATH_DEPENDENCIES`, without comments or indentation), reads only what it needs, reads often-neutral
settings first (Other Cards, Random) and skips the rest while they are
neutral, and Path maps vertices through two affine maps (7 transform
calls). `matchName` is undefined in expressions, so the path search probes
by match-name lookups.

### Panel

One CEP panel in the existing dark style.

- **Header:** `Carousel` selector (`New`, then each v11 rig) and one message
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
  empty in the source, set by `scripts/build-zxp.js` from
  `release/release.json`). When a newer version exists it shows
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
| `AutoCarousel-CEP/jsx/RigStack.jsx` | Shared RigStack v1 expression block parser/builder (verbatim from ProxRig) |
| `AutoCarousel-CEP/jsx/CarouselShared.jsx` | Ownership, metadata, Create (panel `acCreateCarousel` and undo-free `acCreateCarouselCore`), lifecycle (Bake, Remove, card list edits), the card expression prelude |
| `AutoCarousel-CEP/jsx/Carousel3D.jsx` | 3D expressions |
| `AutoCarousel-CEP/jsx/Carousel2D.jsx` | 2D expressions and Order |
| `AutoCarousel-CEP/jsx/hostscript.jsx` | Bridge endpoints; validates every payload value |
| `AutoCarousel-CEP/ffx/` | One generated pseudo-effect `.ffx` per dimension and shape |
| `scripts/ffx.js`, `scripts/build-ffx.js` | `.ffx` writer and generator (`--check` reports stale files) |
| `AutoCarousel-CEP/js/carouselSchema.js` | The effect schema (ES3, single source): host, `.ffx` generator, and panel preview |
| `AutoCarousel-CEP/js/presets.js` | Preset values (single source) |
| `AutoCarousel-CEP/js/preview.js` | Static preview; places cards with the same math and order of operations as the expressions |
| `AutoCarousel-CEP/js/carouselMath.js` | The one source of the carousel math (ES3): the panel preview loads it, the host includes it, and the host copies each function's source into the card expressions |
| `AutoCarousel-CEP/js/app.js`, `panelState.js`, `index.html`, `css/style.css` | Panel (renders rebuild only when their data changed, so a refresh never replaces a control under the pointer) |
| `scripts/build-zxp.js` | Builds, signs (Adobe ZXPSignCmd, self-signed certificate), verifies, and packages the download into `dist/` |
| `release/` | `release.json` (author, support email, download page, version-file URL; empty until known), `LICENSE.txt` and `INSTALL.txt` templates |
| `docs/WebGuide.md` | Content for the public download page and guide |
| `branding/`, `scripts/build-branding.js` | Icon (SVG), cover and screenshot templates in the panel's colors and font; the builder renders the panel icons into `AutoCarousel-CEP/icons/` and the store images into `dist/branding/` |
| `scripts/chrome.js` | Headless Chrome over the DevTools Protocol, shared by the panel test and the branding builder |
| `scripts/render-presets.mjs`, `scripts/ae-window-shot.ps1` | Preset frames for inspection (see Verification) |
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
     files current (`scripts/build-ffx.js --check`), payload validation,
     presets, ES3 syntax, balanced undo groups, manifest range.
   - `tests/panel_state_smoke.js`: panel states, shapes and presets, card
     moves, the update note, and the preview matching the generated
     expressions (position, scale, orientation, rotations) for every
     non-Path preset and for extra looks that use Spread, Direction, negative
     Height/Depth, the Random Scale and Rotation, and a moved, turned, and scaled
     controller.
   - The same file ray-checks Flow, Stack, Cover Flow, and Card Deck with 5 and 9
     landscape and portrait cards through one step: no cards cut through
     each other, the front card on top, nothing out of frame.
   - `tests/autocarousel_performance.js`: expression generation, the
     500-layer metadata scan, and the path math.
2. **Panel in headless Chrome:** `tests/panel_browser.js` loads `index.html`
   with a scripted host, drives Create, Manage, the card list (drag and
   keyboard), the dialogs, and the update note, asserts the payloads and
   that no button is disabled, and saves screenshots at 260, 300, and 420 px
   to look at. Needs a Linux Chrome with `libnss3`.
3. **AE self-test** (`tests/AutoCarousel-SelfTest.jsx`, run unattended with
   `ae-pc test autocarousel`; it loads the code under test from its own
   location), 28
   cases in temporary comps: every shape in both dimensions at defaults
   with look checks; every preset with its controller transform; Spread
   Behind (placement, fades, Order), a 2D fan with negative Height, and Random
   Scale and Rotation (range, variation, never mirrored); Direction
   Vertical and a moved, turned, scaled, and faded controller; Path follow
   and fallback; a closed path
   loop; Bake and Remove; detach; add, release, and reorder keeping
   settings and keys; refusals (too few cards, existing expressions, the
   Legacy engine); isolation from a second rig and old resources; 2D
   Order; parented cards; Facing Camera with a camera; the reported tilted
   Ring in every Facing mode; and the panel bridge endpoints.
4. **Look checks** (`tests/AutoCarousel-LookChecks.jsx`, inside the AE
   self-test) sample card corners on screen and in world space: mirrored,
   turned away, not upright, sudden flip (ignored while a card is
   edge-on), wrong front card, out of frame.
5. **Rendered frames:** `node scripts/render-presets.mjs <out-dir> [filter] [--looks looks.json]`
   builds each preset in AE (`tests/AutoCarousel-RenderPreset.jsx`, seven
   colored cards, viewer maximized) and screenshots the AE window cropped to
   the comp by its background color (`scripts/ae-window-shot.ps1`, so frames
   match whatever the window size or DPI; `--looks` renders custom setting
   lists, as for the user manual's recipes; `renderQueue.render()` and `saveFrameToPng`
   were unreliable from the runner in AE 26.5). It needs Windows Node on the
   After Effects PC. Inspect every frame after changing presets or shape math.
6. **Package** (Windows only): `node scripts/build-zxp.js` signs with a timestamp, runs
   `ZXPSignCmd -verify`, checks the package lists the whole extension, and
   stamps the manifest version into the staged `app.js`. The smoke test
   checks that `app.js`, the manifest, and the release templates agree.

**Known limits** (not automatable): pressing Undo (scripts cannot; the
checks assert one undo group per action), macOS, AE versions other than the
installed one, and taste in preset values.

## Sharing with ProxRig

AutoCarousel v11 and ProxRig v10 can rig the same card layers, so a carousel
lays the cards out and a ProxRig driver (a cursor, a null, any layer) makes
them react as they pass it. This contract is identical in both repositories'
`PLAN.md`; change it in both or neither. Cascade is not part of it.

- **One shared expression per property.** A property either tool needs that
  the other already owns gets one combined expression made of blocks, always
  in this order whatever was applied first:

  ```
  // RigStack:v1
  var rigStackValue = value;
  // AutoCarousel:v11:id=<rig> begin
  rigStackValue = (function (value) { ...layout...; return result; })(rigStackValue);
  // AutoCarousel:v11 end
  // ProxRig:v10:<id>:<kind> begin
  rigStackValue = (function (value) { ...react(value)... })(rigStackValue);
  // ProxRig:v10 end
  rigStackValue;
  ```

  Each block is the tool's own expression as a function body that ends in
  `return` (with its own `try`/`catch` returning `value`), called with the
  previous block's result as `value`, so neither tool's math changes and
  their variable names cannot collide. **Both tools always write this form**,
  even when they are alone on a property, so either tool can insert or
  remove its own block by the markers without parsing the other's code.
- **Order is fixed:** AutoCarousel (layout) first, ProxRig (reaction) second.
  ProxRig's Scale, Rotate, and Opacity reactions build on the carousel's
  values, and its Move pulls from the carousel position. ProxRig measures
  distance from evaluated Position, which already includes the carousel.
- **Each tool edits only its own block.** It adds, rewrites, or removes its
  block by exact begin/end markers and never touches the other's. Removing
  the last block leaves no expression; removing one of two leaves the other
  alone in the stack.
- **Refusals change only for the partner:** a property holding a `RigStack:v1`
  expression whose blocks are all AutoCarousel v11 or ProxRig v10 is
  shareable. Any
  other expression, and any older AutoCarousel (v2-v10) or ProxRig (v9 and
  earlier) expression, is still refused as user content and never changed.
  Older versions of either tool see the stack as foreign and refuse it.
- **Bake:** AutoCarousel Bake samples only its own block (it evaluates the
  stack without the ProxRig block), writes keys, removes its block, and keeps
  ProxRig's block, which then reacts to the keys. ProxRig Bake refuses while
  an AutoCarousel block is present: `Bake the carousel first.`
- **ProxRig Delay** measures its lag with the carousel block on. On cards
  that keep moving the lag is a snapshot; this is a known limit.
- **Overlaps on one card:** 3D AutoCarousel turns cards through Orientation
  and ProxRig Rotate writes Z Rotation, so those never stack. 2D Rotation,
  Position, Scale, and Opacity stack.
- **Two panels, one linked hint.** The tools stay separate panels. When the
  selected AutoCarousel rig has cards carrying a ProxRig block, the
  AutoCarousel panel shows one line, `Linked: ProxRig reaction on N cards.` (`1 card` for one).
  The ProxRig panel adds nothing.
- **Tests (both repos):** a shared fixture of stacked expressions (both
  apply orders, remove either, re-apply, Update of either side, foreign and
  older-version expressions refused) in each Node smoke test;
  AutoCarousel's AE self-test builds both real rigs on one comp and checks
  evaluated values against carousel-only plus reaction-only math; ProxRig's
  uses a synthetic AutoCarousel block.

## Acceptance

Done when every check above passes and these reference looks can be made
from presets plus setting changes:

- a testimonial slider and a diagonal strip;
- a card flow (Flow);
- a stacked deck;
- an arc of fanned cards;
- a tilted 3D ring;
- an oval collage with random tilt and mixed sizes;
- a fan of cards bowing upward with the front card on top;
- a one-sided deck receding behind the front card;
- a 3D card cloud with a focused front card.
- a helix of cards hinged on one vertical edge, climbing like a spiral
  staircase (Helix).

## Open items

- **Releases** are on this repository's GitHub releases page (`productUrl`);
  support is its issues page (`supportEmail` in `release/release.json`). The version file is
  `release/version.json` in this public repository (`versionUrl` reads it
  from raw.githubusercontent.com on `main`); `scripts/build-zxp.js` rewrites it
  on every build, and committing it after the download is live announces the
  update. With an empty `url` the panel shows no update note.
  Signing uses a self-signed certificate in `~/.config/autocarousel-signing`
  (outside Git; back it up so updates keep the same signer). macOS users may
  need the Debug Mode fallback in `INSTALL.txt` (Adobe's 2024 known issue:
  sign on the platform users run; this build signs on Windows).
- **CEP retirement:** CEP is disabled by default in December 2028 and removed
  in December 2029. Move the panel to UXP once After Effects UXP support is
  stable; the rig code stays independent of the panel.
- **Older rigs (v2–v10)** stay user content and are never discovered or
  changed. The owner wants them fixable later, which would be a separate tool;
  it is not part of the panel.
