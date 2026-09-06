# AutoCarousel user manual

AutoCarousel arranges selected After Effects layers into an editable 3D or 2D
carousel. Settings are staged in the panel: changing a field previews the idea,
and **Create carousel** or **Update carousel** applies it as one undoable action.

## Create a carousel

1. Open an active composition and select at least four unlocked visual layers.
2. Choose **3D** or **2D path**, then choose a layout.
3. Review the usable-card summary and preview.
4. Click **Create carousel**.

Locked layers, cameras, lights, existing AutoCarousel cards and helper layers
are skipped. 2D path mode also requires 2D cards. If fewer than four usable
cards remain, nothing is changed.

The preview uses the active composition shape and, once the selection is valid,
the usable card count. Until four usable cards are selected, it shows a labeled
four-card example so the layout still reads as a carousel. Circle and Oval
previews closely match their generated paths. A Custom mask preview is clearly
an illustration because the panel does not copy arbitrary mask points.

## Edit an existing carousel

Choose a carousel from the selector. AutoCarousel loads its settings before
enabling **Update carousel**, so a delayed response cannot submit values for a
different rig. A newly created carousel is selected automatically.

Carousels with the same display name are identified by their Timeline layer
number. Use **Rename** to give them clearer names. Renaming an AutoCarousel
helper directly in the Timeline does not normally break the rig.

The health message describes the selected rig:

- **Healthy:** ready to update.
- **Legacy:** an older compatible rig; its established controls are preserved.
- **Repairable:** uniquely owned information is missing and **Repair** can
  restore only the safe generated parts.
- **Orphaned, ambiguous, or incompatible:** AutoCarousel will not guess. Use the
  displayed next action or copy the diagnostics.

## 3D layouts

- **Ring:** cards travel around a circular or spread ring.
- **Globe:** cards distribute around a sphere.
- **Tilted ring:** an open ring with adjustable tilt and opening.
- **Depth flow:** cards travel through depth.

**Progress** sets the base position. **Auto animate** adds continuous motion
from a captured start time. **Loop duration** is the time for a full cycle, and
**Reverse direction** changes motion direction without requiring a negative
duration. Existing Speed-based rigs keep their original control and behavior.

**Camera distance** and focus stay linked. **Fit cards** stages a size and camera
calculation for the selected rig; click **Update carousel** to apply it. Fit uses
the cards' bounds and Scale at the current time, works in portrait or landscape
compositions, and applies the chosen per-side pixel padding. Raster halos such
as Glow and Blur are outside `sourceRectAtTime()` bounds and may need extra
padding.

## 2D path layouts

- **Circle:** width controls the diameter.
- **Oval:** independent width and height with a smooth curved path.
- **Custom mask:** follows one exact closed mask on one exact layer.

For a Custom mask, choose the listed **Layer / Mask** entry. Duplicate names are
disambiguated in the list. Open masks are shown but cannot be selected for a new
rig. AutoCarousel references the source without changing, tagging, renaming, or
reordering it.

Path controls include **Depth**, **Follow path rotation**, **Rotation offset**,
**Start angle**, **Highlight current card**, focused-card size and other-card
fade. Linear, Smooth and Strong curves shape the scale and fade response. These
effects remain relative to each card's own Scale, Rotation and Opacity, including
cards with different or mirrored base scales.

**Reorder at playhead** takes one undoable Timeline stacking snapshot for the
current moment. It is intentionally not a continuous background action.

## Presets and repeated work

Balanced, Compact and Showcase stage useful starting values. The panel also
remembers the last submitted new-carousel settings on that computer. Presets
and remembered values never modify the project until Create or Update is
pressed.

Adding, removing, or reordering rig membership is not offered in this version.
Recreate the rig when its card set must change; this avoids silently replacing
card expressions or animation.

## Freeze, Bake and Remove

These actions show the exact captured target before confirmation and affect only
resources proven to belong to that carousel.

- **Freeze at playhead** keeps the evaluated appearance as static values and
  removes live AutoCarousel behavior. It refuses controlled properties that
  already have keyframes.
- **Bake work area** samples the work area and writes reduced keyframes, or one
  static value when the property does not animate. User keys inside the range
  are refused; adjacent animation is preserved.
- **Remove carousel** removes the live rig without keeping its motion.

User expressions, effects, keys, markers, comments, vector artwork and unrelated
layers are never intentionally replaced. If a generated helper contains user
additions, AutoCarousel keeps it as an ordinary detached layer. A baked or
frozen camera can likewise remain as a normal camera. Each action is a single AE
undo step.

## Diagnostics and limitations

Status messages say what happened, how many items were affected or skipped, and
what to do next. **Copy diagnostics** copies the last structured result for a
bug report.

- Live expressions may not follow retimed outer precompositions like native
  keys. Bake before offsetting or stretching that outer precomp.
- Custom paths must remain closed and available while the rig is live.
- Very large expression-driven rigs can be slower to preview; Bake the work area
  when live editing is finished.
- Older compatible rigs remain discoverable, but unsupported damage is never
  repaired by guessing.
