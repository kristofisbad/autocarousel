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
| Linear | Default, Slider | Default, Slider, Cover Flow, Stack, Cloud |
| Ellipse | Default, Oval Collage, Arc | Default, Ring, Arc |
| Path | Default | Default |
| Sphere | | Default, Focus Cloud |

A preset only sets starting values. Every value stays editable in Effect
Controls, so any preset can become any other look of the same shape. To use
a different shape, create a new carousel.

## Effect Controls

The effect has collapsible sections. The first section is named after the
shape.

### Shape

- **Linear: Spacing.** Cards sit on a straight line through the controller,
  Spacing pixels apart, with the front card in the middle. **Sides** Both
  (default) puts cards on both sides of the front card. Sides One puts every
  card on one side of the front card, in the direction of Spacing (a negative
  Spacing puts them on the other side). As Front Card advances, the front
  card moves forward out of the stack and fades out over half a card step,
  then fades in at the back of the stack. Use it for stacks and decks.
- **Ellipse: Width, Height (2D) or Depth (3D), Arc, Front Card At.** The
  diameters of the ellipse. In 3D it is a horizontal ring. **Arc** 360 closes
  the ellipse; smaller values spread the cards over an open arc. **Front Card
  At** sets where the front card sits. In 2D, Bottom (default) or Top: Top
  flips the ellipse so the arc bows upward with the front card highest, a fan
  of cards (use Arc under 360 and Auto-Orient Along Path). In 3D, Near
  (default, nearest the viewer) or Far (farthest away): Far turns the arc
  into a curved wall bending toward the viewer around the front card.
- **Path: Path Layer, Spacing.** Choose a shape layer whose first path the
  cards follow, Spacing pixels apart along the path, with the front card at
  the path's middle. A closed path loops seamlessly; past the ends of an
  open path, cards continue straight. AutoCarousel only reads the path layer
  and never changes it. While no path layer is chosen (or it is deleted, or
  it is the controller itself), cards sit on a straight line. Use a drawn
  path (Pen tool, or a shape converted to Bezier); group transforms inside
  the path layer are ignored.
- **Sphere (3D): Radius.** Cards spread evenly over a sphere, with card 0 in
  front.

### Animation

- **Front Card:** which card is in front, counted from 0. Fractional values
  move between cards, and the cards wrap around forever, so you can keyframe
  Front Card freely (add `loopOut()` for endless loops). On a Sphere, Front
  Card spins the sphere by one card's share of a turn per step; at 0, card 0
  is in front.
- On open shapes (Linear, Path, and Ellipse with Arc under 360) a card fades
  out just before it wraps to the other end and fades back in, so the wrap
  never pops on screen.
- **Speed:** card steps per second added on top of Front Card. 0 keeps the
  carousel still; negative values move the other way. New carousels start
  at 0.

### Carousel Transform

Moves, scales, rotates, and fades the whole carousel, on top of the
controller layer's own transform. **Position** shows a crosshair at the
carousel's center; Create puts it on the controller. **Scale** also scales
the cards. 3D has **X**, **Y**, and **Z Rotation**; 2D has **Rotation**.

### Card Transform

Rotation added to every card (3D: **X**, **Y**, **Z Rotation**; 2D:
**Rotation**), and **Auto-Orient**:

- **Off:** cards face the carousel's front and turn with Carousel Transform.
- **Towards Camera** (3D): cards face the active camera, or the viewer when
  the composition has no camera, and stay upright.
- **Along Path:** cards line up with the shape's direction (a ring's cards
  face outward, a 2D arc's cards fan out).
- **Towards Center** (3D): cards face the carousel's center.

Cards never appear mirrored: when a card's front would face away from the
viewer, it turns around while it is edge-on.

### Other Cards

Cards away from the front card blend toward these values over **Range** card
steps; the front card itself is never changed.

- **Scale** and **Opacity**, in percent of the front card.
- **Y Rotation** (3D) or **Rotation** (2D): cards on the left and right turn
  opposite ways. Positive values turn them toward the front card, as in
  Cover Flow.
- **Z Position** (3D): pushes other cards back.
- **Range:** how many card steps the blend takes. 1 means the neighbors are
  already fully blended.

### Random

A stable random offset per card. **X Position**, **Y Position**,
**Z Position** (3D), and **Rotation** (2D) or **Z Rotation** (3D) set the
largest offset. **Scale** (percent, 0 to 100, default 0) makes each card up
to that percent bigger or smaller. In 3D, **X Rotation** and **Y Rotation**
(degrees, default 0) tumble each card by up to that many degrees. Cards still
never appear mirrored. **Random Seed** picks another arrangement; the same
seed always gives the same arrangement.

## Recipes

Looks built from a preset plus a few settings, checked in After Effects with
seven 420×260 cards in a 1920×1080 comp. Pick the shape and preset in the
panel, click **Create**, then change these settings in Effect Controls. For
bigger or smaller cards, scale Spacing, Width, Height, and Depth with them.

| Look | Create with | Then set |
|---|---|---|
| Testimonial slider | 2D, Linear, Default | Linear: Spacing 560. Other Cards: Scale 80, Opacity 35 |
| Diagonal strip | 3D, Linear, Default | Linear: Spacing 380. Carousel Transform: Z Rotation −25. Card Transform: Z Rotation 25. Other Cards: Opacity 70 |
| Vertical scroller | 3D, Linear, Default | Linear: Spacing 300. Carousel Transform: Z Rotation 90. Card Transform: Z Rotation −90. Other Cards: Scale 85, Opacity 45, Z Position 150 |
| Angled row | 3D, Linear, Default | Linear: Spacing 440. Carousel Transform: Y Rotation −35. Other Cards: Opacity 80 |
| Tilted billboard ring | 3D, Ellipse, Default | Ellipse: Width 1300, Depth 1300. Carousel Transform: Scale 85, X Rotation 22. Card Transform: Auto-Orient Towards Camera |
| Wheel | 2D, Ellipse, Default | Ellipse: Width 760, Height 760. Carousel Transform: Scale 80. Card Transform: Auto-Orient Along Path |
| Fan of cards | 2D, Ellipse, Default | Ellipse: Width 1500, Height 1100, Arc 90, Front Card At Top. Carousel Transform: Position 960, 960. Card Transform: Auto-Orient Along Path |
| Stacked deck | 2D, Linear, Default | Linear: Spacing −30, Sides One. Carousel Transform: Rotation 90. Card Transform: Rotation −90. Other Cards: Scale 85, Range 4 |
| Side deck | 3D, Linear, Default | Linear: Spacing 80, Sides One. Carousel Transform: Position 660, 540, 0. Other Cards: Opacity 70, Z Position 400, Range 4 |
| Tumbling cloud | 3D, Linear, Cloud | Random: X Rotation 20, Y Rotation 25 |

In a 2D Ellipse with Front Card At Bottom, the front card sits Height ÷ 2
below the Position crosshair; move Position up by that much to bring a big
ellipse's front card back into frame. With Top it sits that far above. To animate any of them, keyframe **Animation > Front Card** (for example 0
at one second and 3 at three seconds) or set **Speed**.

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

If you added your own effects, content, keyframes, or markers to the
controller, Bake and Remove leave the controller as an ordinary layer and
remove only AutoCarousel's effect.

The message line under the menu explains what happened or why an action was
refused. When a newer version of AutoCarousel exists, a quiet note with a
download link appears below it.

## Limitations

- Carousels from older AutoCarousel versions are not listed, changed, or
  migrated.
- A carousel changed by hand (for example a card layer deleted, the
  controller duplicated, or a generated expression edited) is listed with a
  note; only **Remove** works on it, and it cleans up everything AutoCarousel
  added.
- Live expressions do not follow an outer precomposition's time stretch the
  way keyframes do. Bake before retiming a precomposed carousel.
- Point controls reset to the center of a 1920×1080 composition; in other
  sizes, set **Position** by hand after a reset.
