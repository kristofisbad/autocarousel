# AutoCarousel — free carousel rigs for After Effects

Content for the public download page and guide. Replace the bracketed notes
(preview images and videos, support address) before publishing.

---

## Every carousel look, one rig

Sliders, Cover Flow, card stacks, 3D rings, oval collages, fanned arcs, cards
along your own path, and 3D card clouds. Pick a shape and a preset, click
**Create**, then shape everything in Effect Controls. Animate one value,
**Front Card**, to move between cards.

[Demo video]

- **Free**, including client work.
- **Live and editable:** every setting is a normal After Effects control you
  can keyframe.
- **Clean:** one controller layer, no cameras, nulls, or effects on your
  cards. Your layers keep their own Scale, Opacity, and Rotation.
- **2D and 3D**, with After Effects-style setting names.
- **Safe:** Remove gives your layers back exactly as they were; Bake turns
  the animation into ordinary keyframes.

## Presets

[Preset preview images: Slider, Cover Flow, Stack, Cloud, Ring, Arc, Oval
Collage, Focus Cloud]

| Shape | 2D | 3D |
|---|---|---|
| Linear | Default, Slider | Default, Slider, Cover Flow, Stack, Cloud |
| Ellipse | Default, Oval Collage, Arc | Default, Ring, Arc |
| Path | Default | Default |
| Sphere | | Default, Focus Cloud |

A preset is only a starting point: any look can be reshaped into another
look of the same shape.

## Requirements

- After Effects 2022 or newer, Windows (macOS expected to work, untested).
- JavaScript expression engine (**File > Project Settings > Expressions**;
  the default for new projects).

## Install

1. Download and unzip **AutoCarousel**.
2. Install `AutoCarousel-<version>.zxp` with the free
   [ZXP Installer](https://aescripts.com/learn/zxp-installer/) (After Effects
   closed).
3. Open **Window > Extensions > AutoCarousel**.

`INSTALL.txt` in the download covers installing without ZXP Installer and
what to do if the panel opens empty.

## Quick start

1. Select four or more layers, in the order you want them.
2. In the panel choose **2D** or **3D**, a **Shape**, and a **Preset**.
3. Click **Create**. A controller layer appears and is selected.
4. In Effect Controls, keyframe **Front Card** (0, 1, 2, ...) to move from
   card to card, or set **Speed** for constant motion.

## The settings

- **Shape section:** Spacing and Sides (Linear), Spacing (Path), Width /
  Height or Depth / Arc / Front Card At (Ellipse), Path Layer (Path),
  Radius (Sphere).
- **Animation:** Front Card and Speed.
- **Carousel Transform:** Position, Scale, Rotation, and Opacity of the whole
  carousel.
- **Card Transform:** extra rotation for every card, and Auto-Orient (Off,
  Towards Camera, Along Path, Towards Center).
- **Other Cards:** Scale, Opacity, Rotation, and Z Position for the cards
  away from the front card, blended over Range card steps. This is how
  Cover Flow, focus, and depth looks are made.
- **Random:** per-card position, scale, and rotation offsets (3D adds X and
  Y Rotation tumble) with a Random Seed.

## Recipes

The user manual lists step-by-step recipes for a testimonial slider, a
diagonal strip, a vertical scroller, an angled row, a tilted billboard
ring, a wheel, a fan of cards, two decks, and a tumbling cloud.

## Managing a carousel

Choose the carousel in the panel's **Carousel** menu to reorder cards by
dragging, release cards, add selected layers, restack 2D cards with
**Order**, **Bake** to keyframes, or **Remove** the rig.

## FAQ

**Can I use it in client work?** Yes. AutoCarousel is free for personal and
commercial work. Please do not resell or re-upload it; share this page
instead.

**Does it work with my own camera?** Yes. 3D carousels render through your
active camera; Towards Camera makes cards face it.

**Can I change the shape later?** No; create a new carousel with the other
shape. All other settings stay editable.

**The panel opens empty.** Some Creative Cloud versions fail to check the
signature of installed panels. Start After Effects once with "Run as
administrator", or see `INSTALL.txt` for Debug Mode.

**Something looks wrong.** Write to [support address] with your After
Effects version, what you did, and a screenshot.
