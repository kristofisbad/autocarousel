# AutoCarousel (v8)

Builds editable 3D or path-based carousels with a live preview.

## Quick start

1. Open the AutoCarousel panel.
2. Choose 3D or 2D Path mode and select a layout.
3. Select at least four unlocked visual layers.
4. Click **Create carousel**.

Select an existing carousel to update, repair, freeze, bake, rename, or remove
it. See the [user manual](docs/UserManual.md) for layouts, controls, and safe
lifecycle actions.

## Install

AutoCarousel targets After Effects CC 2019 or newer. The current release is
packaged as an unsigned CEP extension; see the user manual for tested-version
status and workflow limitations.

1. Copy the `AutoCarousel-CEP` folder to:
   - **Windows:** `%APPDATA%\Adobe\CEP\extensions\`
   - **macOS:** `~/Library/Application Support/Adobe/CEP/extensions/`
2. Enable unsigned extensions for the CEP runtime used by your AE version:

   | After Effects | CEP key |
   |---|---|
   | 16.0–17.0 | `CSXS.9` |
   | 17.1.4–18.3 | `CSXS.10` |
   | 18.4–24.x | `CSXS.11` |
   | 25.x and newer | `CSXS.12` |

   - **Windows:** in Registry Editor, create the string value
     `PlayerDebugMode` = `1` under
     `HKEY_CURRENT_USER\Software\Adobe\<CEP key>`.
   - **macOS:** run
     `defaults write com.adobe.<CEP key> PlayerDebugMode 1` in Terminal.
3. Restart After Effects.
4. Open **Window > Extensions > AutoCarousel**.

Adobe's [CEP 12 cookbook](https://github.com/Adobe-CEP/CEP-Resources/blob/master/CEP_12.x/Documentation/CEP%2012%20HTML%20Extension%20Cookbook.md)
documents the AE/CEP mapping and platform-specific debug setting. Installation
has not yet been verified on every targeted AE and OS combination.
