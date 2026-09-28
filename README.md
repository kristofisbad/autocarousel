# AutoCarousel (v9)

AutoCarousel creates editable 3D and 2D carousel rigs in Adobe After Effects. It supports Ring, Globe, Depth Flow, and a flexible ellipse that becomes a circle when Width and Height match.

## Install

AutoCarousel targets After Effects CC 2019 or newer and is packaged as an unsigned CEP extension.

1. Copy `AutoCarousel-CEP` to:
   - Windows: `C:\Program Files (x86)\Common Files\Adobe\CEP\extensions\`
     (all users; needs write access) or `%APPDATA%\Adobe\CEP\extensions\`
     (current user only). Install it in only one of them.
   - macOS: `~/Library/Application Support/Adobe/CEP/extensions/`
2. Enable `PlayerDebugMode` for the CEP runtime used by your After Effects version.
3. Restart After Effects.
4. Open **Window > Extensions > AutoCarousel**.

## Create

1. Open a composition and select at least four unlocked visual layers.
2. Choose **3D** or **2D**.
3. For 3D, choose Ring, Globe, or Depth Flow and enter the layout values.
4. Click **Create**.

The new controller is selected automatically. Adjust its Effect Controls to update the rig live. AutoCarousel never creates a camera or a path helper.

The Create panel shows only values represented by its static preview. Drag a
number or its label to adjust it, click the number to type an exact value, use
Shift for larger changes or Alt for finer changes, and double-click the label
to reset it. New rigs start with Speed at zero; set motion from the controller's
Effect Controls. Radius visibly changes the preview size, while preview-card
colors remain stable as their depth order changes.

## Manage

Choose a rig from **Carousel**:

- **Select** selects its controller.
- **Order** takes a 2D Timeline stacking snapshot at the playhead.
- **Bake** keeps either the current frame or the work-area animation.
- **Remove** removes live behavior and restores the cards.

Old AutoCarousel rigs are ignored and left untouched. User-renamed v9 controllers remain discoverable. See the [user manual](docs/UserManual.md) for control behavior, baking, and limitations.
