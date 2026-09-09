# AutoCarousel v9 user manual

AutoCarousel arranges at least four selected visual layers into a live 3D or 2D carousel. Creation is one After Effects undo step. The generated controller holds the artistic controls; the panel does not duplicate them.

## Create state

Choose **New** in the Carousel selector, then choose **3D** or **2D**.

The 3D layouts are:

- **Ring:** Radius, Arc, Tilt X, and Tilt Y.
- **Globe:** Radius, Tilt X, and Tilt Y.
- **Depth Flow:** Length and Width.

The 2D ellipse uses Width, Height, Depth, Align, Offset, and Focus. Matching
Width and Height values make a circle; different values make an oval. Every
Create value is represented in the static preview. Speed is deliberately kept
in the controller's Effect Controls and defaults to zero.

Numeric fields stay compact: drag the number or its label to scrub, click the
number to type an exact value, hold Shift while dragging or pressing an arrow
key for larger changes, or hold Alt for finer changes. Double-click a label to
restore its default. The 3D preview uses bounded display scaling so Radius stays
visible without letting extreme values overwhelm the preview. Each card keeps
its preview color when settings change its depth order.

Create skips locked layers, cameras, lights, adjustment layers, existing managed resources, and 3D layers in 2D mode. It refuses to overwrite transform expressions or use fewer than four eligible cards.

## Controller controls

Ring controllers contain Card, Speed, Radius, Arc, Tilt X, and Tilt Y. Globe controllers contain Spin, Speed, Radius, Tilt X, and Tilt Y. Depth Flow controllers contain Travel, Speed, Length, and Width.

The 2D controller contains Card, Speed, Width, Height, Depth, Align, Offset, and Focus.

Card, Spin, and Travel are base offsets in card steps. Fractional values interpolate between slots. Speed is card steps per second: zero stops automatic motion, positive and negative values choose direction. New rigs start at zero Speed. For custom motion ramps, animate Card, Spin, or Travel instead of Speed.

Ring Arc accepts a safe positive value through 360 degrees. A value of 360 closes the ring; lower values make an open arc. Ring and Globe apply Tilt X followed by Tilt Y to the whole layout.

In 2D, Depth adds a fixed smooth front/back size difference. Align follows the analytic ellipse tangent, including under rotated, non-uniform, or mirrored parents. Offset adds degrees to the card's original rotation. Focus modestly enlarges the focused card and fades the others while retaining each card's original Scale and Opacity as its base.

AutoCarousel does not create or modify cameras. 3D cards face the active render camera when one exists and use their base orientation when the composition has no active camera.

## Manage state

Choose a discovered v9 carousel from the selector. The panel shows only its name, status, and valid actions.

- **Select** selects the controller.
- **Order** is available for healthy 2D rigs and takes one stacking snapshot at the current playhead.
- **Bake > Frame** replaces live expressions with the evaluated current values. It refuses controlled properties that already contain keyframes.
- **Bake > Work area** samples the work area and writes reduced keyframes.
- **Remove** clears only expressions and metadata owned by the selected v9 instance and restores the cards' original 2D/3D state and labels.

Bake and Remove capture the exact carousel and composition before their dialog opens. A composition change causes the action to be refused.

If the controller contains user-added effects or shape content, lifecycle cleanup detaches it as an ordinary layer instead of deleting it. User comments outside AutoCarousel's metadata token are preserved.

## Limitations

Old v2-v8 rigs are neither migrated nor managed. Damaged or ambiguous v9 ownership is shown as unsafe and is not repaired by guessing.

Live expression timing may not follow an outer precomposition's offset or stretch like native keyframes. Bake before retiming an already-rigged precomposition.

A Work area Bake should be checked visually before deleting the project backup. Host-specific layout, render-facing orientation, expression behavior, Undo, save/reopen, and CEP scaling require the real-After-Effects release pass described in the repository's manual test plan.
