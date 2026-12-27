# AutoCarousel

AutoCarousel turns four or more layers into a live carousel in After Effects.
Pick a shape and a preset, click **Create**, then shape the whole look in
Effect Controls: sliders, card flows, stacks, rings, helixes, oval collages,
arcs, paths, and card clouds, in 2D or 3D.

## Requirements

- After Effects 2022 or newer.
- The project's expression engine set to JavaScript
  (**File > Project Settings > Expressions**). This is the default for new
  projects.
- Tested on Windows. macOS is expected to work but is untested.

## Install

1. Download `AutoCarousel-<version>.zip` from the
   [latest release](https://github.com/kristofisbad/autocarousel/releases/latest)
   and unzip it.
2. Quit After Effects and install `AutoCarousel-<version>.zxp` with the free
   [ZXP Installer](https://aescripts.com/learn/zxp-installer/).
3. Start After Effects and open **Window > Extensions > AutoCarousel**.

`INSTALL.txt` in the download explains installing without ZXP Installer and
what to do if the panel opens empty.

## Quick start

1. Open a composition and select at least four layers, in the order you want
   them in the carousel (2D carousels need 2D layers).
2. In the panel, keep **Carousel** on **New**, choose **2D** or **3D**, a
   **Shape**, and a **Preset**. The preview shows the preset's look.
3. Click **Create**. AutoCarousel adds one controller layer and selects it.
4. Open Effect Controls on the controller and adjust **Carousel 2D** or
   **Carousel 3D**. Animate **Front Card** to move between cards, or set
   **Speed** for constant motion.

To change a carousel later, choose it in the **Carousel** menu: reorder,
add, or release cards, or use **Order**, **Bake**, and **Remove**. The
[user manual](docs/UserManual.md) explains every setting.

## Good to know

- AutoCarousel never creates cameras, solids, nulls, or effects on your
  cards. It adds one controller layer and expressions on the cards'
  transforms.
- Each card keeps its own Scale, Opacity, and Rotation; the carousel adds
  to them.
- Cards never show their back: a card turns to keep its front to the
  viewer while it is edge-on.
- **Remove** restores the cards. **Bake** keeps the current frame or the work
  area as ordinary values or keyframes and removes the live rig.
- Carousels made with older AutoCarousel versions are left untouched and are
  not listed in the panel.
- A shape cannot be changed after Create; make a new carousel instead.
- AutoCarousel works with **ProxRig** on the same cards: AutoCarousel lays the
  cards out and ProxRig makes them react.

## License and support

AutoCarousel is free, including client work; it may not be resold or
re-uploaded. See `LICENSE.txt` in the download. Support and bug reports:
[GitHub issues](https://github.com/kristofisbad/autocarousel/issues).
