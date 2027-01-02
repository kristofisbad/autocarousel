# AutoCarousel user manual

AutoCarousel arranges four or more selected layers into a live carousel. The
panel creates and manages carousels; every look setting lives in one effect
on the carousel's controller layer, **Carousel 2D** or **Carousel 3D**.

## Create a carousel

1. Open a composition and select at least four unlocked layers. The order in
   which you select them is the carousel order. For a 2D carousel, select 2D
   layers; a 3D carousel makes its cards 3D.
2. In the panel, choose **New** in the **Carousel** menu.
3. Choose **2D** or **3D**, then a **Shape** and a **Preset**. The preview shows
   the preset, and the badge shows how many selected layers can become cards.
4. Click **Create**.

Create refuses, with one message and without changing anything, when:

- no composition is active;
- fewer than four usable layers are selected (locked layers, cameras,
  lights, nulls, adjustment layers, and layers already in a carousel do not
  count; neither do 3D layers in 2D);
- a card already has an expression on a transform property AutoCarousel
  needs;
- the project uses the Legacy expression engine. Set
  **File > Project Settings > Expressions** to JavaScript.

Create is one undo step. It adds one controller layer named **Carousel 1**,
**Carousel 2**, and so on, and selects it. You can rename the controller. In
2D, Create also stacks the cards in the Timeline so the front card is on top
(see **Order**).

### Shapes and presets

| Shape | 2D presets | 3D presets |
|---|---|---|
| Line | Default, Slider | Default, Slider, Flow, Stack, Scatter, Cover Flow, Card Deck |
| Ellipse | Default, Collage, Fan | Default, Ring, Arc, Helix |
| Path | Default | Default |
| Sphere | | Default, Focus |

A preset only sets starting values. Every value stays editable in Effect
Controls, so any preset can become any other look of the same shape. To use
a different shape, create a new carousel.

- **Flow:** the front card faces you; the others stand close together, turned
  almost edge-on. For cards wider than 420 px, raise Spacing and Z Position by
  the same factor as the width, so cards do not cut through each other
  mid-move.
- **Stack:** cards behind each other with small tilts, each a little higher.
  The controller's X Rotation (−66) leans the row back; Spacing sets how far
  apart the cards are. Cards face the camera.
- **Cover Flow:** the front card faces you; the others stand turned to the
  side, closer together and further back. For wider cards, raise Spacing to
  about half the card width so cards do not cut through each other mid-move.
- **Card Deck:** a stack with small tilts that runs straight back. As Front
  Card advances, the front card slides away to the left and the next one
  comes forward. The controller's Y Rotation (−45) and Spacing, Z Position,
  and Falloff work together here: scale Spacing and Z Position by the same
  factor, and leave Falloff at 20.

## Move, scale, turn, and fade the whole carousel

Use the controller layer's own **Transform** (P, S, R, T), as with any
layer. Position moves the carousel, Scale sizes it with its cards, Rotation
turns it (3D: X, Y, and Z Rotation, for example a tilted ring), and Opacity
fades every card. Some presets set the controller's Position, X Rotation,
or Y Rotation for you. You can keyframe all of these.

To turn every card on its own, select the cards and change their own
Rotation; the carousel adds its placement on top of each card's own Scale,
Opacity, and Rotation.

## Effect Controls

The effect has collapsible sections. The first section is named after the
shape.

### Shape

- **Line: Spacing, Spread, Direction.** Cards sit on a straight line through
  the controller, Spacing pixels apart, with the front card in the middle.
  **Spread** Both Sides (default) puts cards on both sides of the front
  card. Behind puts every card on one side of the front card, in the
  direction of Spacing (a negative Spacing puts them on the other side). As
  Front Card advances, the front card moves forward out of the stack and
  fades out over half a card step, then fades in at the back of the stack.
  Use it for stacks and decks. **Direction** Horizontal (default) runs the
  line left to right; Vertical runs it top to bottom (a negative Spacing runs
  it upward), for vertical scrollers and stacks.
- **Ellipse: Width, Height (2D) or Depth (3D), Arc, Rise (3D).** The diameters of
  the ellipse. In 3D it is a horizontal ring. **Arc** 360 closes the ellipse;
  smaller values spread the cards over an open arc. By default the front card
  sits at the bottom (2D) or nearest the viewer (3D). A negative **Height**
  (2D) or **Depth** (3D) flips the ellipse: in 2D the arc bows upward with
  the front card highest, a fan of cards (use Arc under 360 and Facing Path);
  in 3D the arc bends toward the viewer around a far front card. **Rise** (3D) moves each card that many
  pixels down from the one before it (negative: up), so the ring climbs like
  a spiral staircase; a ring with Rise fades cards where it wraps, like an
  open arc. For cards hinged on one vertical edge (the Helix preset), set
  Width and Depth to the card width and Facing to Outward.
- **Path: Path, Spacing.** Choose a shape layer whose first path the cards
  follow, Spacing pixels apart along the path, with the front card at the
  path's middle. A closed path loops seamlessly; past the ends of an open
  path, cards continue straight. AutoCarousel only reads the path layer and
  never changes it. While no path layer is chosen (or it is deleted, or it is
  the controller itself), cards sit on a straight line. Use a drawn path (Pen
  tool, or a shape converted to Bezier); group transforms inside the path
  layer are ignored.
- **Sphere (3D): Radius.** Cards spread evenly over a sphere, with card 0 in
  front.

### Animation

- **Front Card:** which card is in front, counted from 0. Fractional values
  move between cards, and the cards wrap around forever, so you can keyframe
  Front Card freely (add `loopOut()` for endless loops). On a Sphere, Front
  Card spins the sphere by one card's share of a turn per step; at 0, card 0
  is in front.
- On open shapes (Line, Path, and Ellipse with Arc under 360 or a Rise) a card fades
  out just before it wraps to the other end and fades back in, so the wrap
  never pops on screen.
- **Speed:** card steps per second added on top of Front Card. 0 keeps the
  carousel still; negative values move the other way. New carousels start
  at 0.

### Cards

**Facing** sets which way the cards face:

- **Off:** cards face the carousel's front and turn with the controller.
- **Camera** (3D): cards face the active camera, or the viewer when the
  composition has no camera, and stay upright.
- **Path:** cards line up with the shape's direction (a ring's cards face
  outward, a 2D arc's cards fan out).
- **Center** (3D): cards face the carousel's center (on a rising Ellipse,
  its vertical axis).
- **Outward** (3D): each card turns edge-on to the center, its width
  pointing away from it, like pages fanning around a book's spine.

Cards never appear mirrored: when a card's front would face away from the
viewer, it turns around while it is edge-on.

### Other Cards

Cards away from the front card blend toward these values over **Falloff**
card steps; the front card itself is never changed.

- **Scale** and **Opacity**, in percent of the front card.
- **Y Rotation** (3D) or **Rotation** (2D): cards on the left and right turn
  opposite ways. Positive values turn them toward the front card, as in the
  Flow preset.
- **Z Position** (3D): pushes other cards back.
- **Falloff:** how many card steps the blend takes. 1 means the neighbors are
  already fully blended.

### Random

A stable random offset per card. **Position** sets the largest offset on every
axis (X and Y in 2D; X, Y, and Z in 3D), and **Rotation** sets the largest
tilt or turn on every axis (Z in 2D; X, Y, and Z in 3D). **Scale** (percent,
0 to 100, default 0) makes each card up to that percent bigger or smaller.
Cards still never appear mirrored. **Seed** picks another arrangement; the
same seed always gives the same arrangement.

## Recipes

Looks built from a preset plus a few settings, checked in After Effects with
seven 420×260 cards in a 1920×1080 comp. Pick the shape and preset in the
panel, click **Create**, then change these settings. "Controller" means the
controller layer's own Transform; "Cards" with a rotation means each card
layer's own Rotation (select all cards and set it once). For bigger or
smaller cards, scale Spacing, Width, Height, and Depth with them.

| Look | Create with | Then set |
|---|---|---|
| Testimonial slider | 2D, Line, Default | Line: Spacing 560. Other Cards: Scale 80, Opacity 35 |
| Diagonal strip | 3D, Line, Default | Line: Spacing 380. Controller: Z Rotation −25. Card layers: Z Rotation 25. Other Cards: Opacity 70 |
| Vertical scroller | 3D, Line, Default | Line: Spacing 300, Direction Vertical. Other Cards: Scale 85, Opacity 45, Z Position 150 |
| Angled row | 3D, Line, Default | Line: Spacing 440. Controller: Y Rotation −35. Other Cards: Opacity 80 |
| Tilted billboard ring | 3D, Ellipse, Default | Ellipse: Width 1300, Depth 1300. Controller: Scale 85, X Rotation 22. Cards: Facing Camera |
| Wheel | 2D, Ellipse, Default | Ellipse: Width 760, Height 760. Controller: Scale 80. Cards: Facing Path |
| Fan of cards | 2D, Ellipse, Default | Ellipse: Width 1500, Height −1100, Arc 90. Controller: Position 960, 960. Cards: Facing Path |
| Stacked deck | 2D, Line, Default | Line: Spacing −30, Spread Behind, Direction Vertical. Other Cards: Scale 85, Falloff 4 |
| Side deck | 3D, Line, Default | Line: Spacing 80, Spread Behind. Controller: Position 660, 540, 0. Other Cards: Opacity 70, Z Position 400, Falloff 4 |
| Tumbling cloud | 3D, Line, Scatter | Random: Rotation 25 |

In a 2D Ellipse with positive Height, the front card sits Height ÷ 2 below the
controller; move the controller up by that much to bring a big ellipse's
front card back into frame. With negative Height it sits that far above. To animate any
of them, keyframe **Animation > Front Card** (for example 0 at one second and
3 at three seconds) or set **Speed**.

## Manage a carousel

Choose a carousel in the **Carousel** menu. This also selects its controller.

- **Card list:** cards in carousel order. The number is the Front Card value
  that brings that card to the front. Drag ≡ to change the carousel order
  (the Timeline order stays as it is), or focus ≡ and press the up or down
  arrow. Click a name to select that layer. Click × to release a card: it
  gets its original state back and stays in the composition. A carousel keeps
  at least four cards.
- **Add Selected Layers** adds the selected layers at the end of the list.
- **Order** (2D only) restacks the cards in the Timeline so the card nearest
  the front card is on top, as a snapshot at the playhead. Use it after
  changing Front Card or the card order.
- **Bake** asks **Frame** or **Work area**. Frame keeps the current frame as
  plain values; Work area writes keyframes for the work area (static values
  stay plain values). Bake refuses to overwrite keyframes you set on the
  same properties. The live rig is then removed.
- **Remove** asks first, then removes the live rig and gives every card its
  original state back.

Card list edits keep every setting and keyframe on the controller, and each
action is one undo step. Bake and Remove act on the carousel and composition
you chose when you clicked them; if the composition changed in the meantime,
they refuse.

When cards in the selected carousel also carry **ProxRig** reactions, the
panel shows `Linked: ProxRig reaction on N cards.` (`1 card` for one) above the card list.
**Remove** leaves ProxRig reactions in place; **Bake** bakes only the
carousel motion and keeps ProxRig's reactions so they react to the baked
keyframes or values.

If you added your own effects, content, keyframes, or markers to the
controller, Bake and Remove leave the controller as an ordinary layer and
remove only AutoCarousel's effect.

The message line under the menu explains what happened or why an action was
refused. When a newer version of AutoCarousel exists, a quiet note with a
download link appears below it.

## Limitations

- Carousels from older AutoCarousel versions are not changed or migrated.
  Versions before 11 keep playing and are not listed in the panel; rigs from
  11.0 are listed with a note and only **Remove** works on them.
- A carousel changed by hand (for example a card layer deleted, the
  controller duplicated, or a generated expression edited) is listed with a
  note; only **Remove** works on it, and it cleans up everything AutoCarousel
  added.
- Live expressions do not follow an outer precomposition's time stretch the
  way keyframes do. Bake before retiming a precomposed carousel.
