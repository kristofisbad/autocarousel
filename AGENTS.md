# AutoCarousel project instructions

Sole active source of the AutoCarousel After Effects CEP extension. Checks follow
the `Plain JSX tool loop` in the shared `ae-extendscript-wsl` skill, plus:

- New rigs use only the current version's comment metadata, controller layer
  markers, and owned expression prefixes (v11). Older-version rigs are never
  changed.
- A controller may generate only the visible controls documented in `PLAN.md`.
  Never generate a camera, path helper, solid, or card-layer effect.
- The carousel math lives once in `AutoCarousel-CEP/js/carouselMath.js` (ES3,
  self-contained `acm*` functions); the host embeds their source in card
  expressions.
- `acCreateCarouselCore(comp, cards, options)` in
  `AutoCarousel-CEP/jsx/CarouselShared.jsx` is the undo-free Create that
  `after-effects/motion-mcp` calls (`autocarousel.create`). Keep its
  name, its `options` keys, and its return fields stable.
- The user runs an installed copy, not the repo: after committing and pushing to
  `main`, `ae-pc update autocarousel` mirrors `AutoCarousel-CEP` into the CEP
  extensions folder (see `ae-install.json`).
- Read `README.md` and the relevant files under `tests/` before changing behavior.
- Every behavior change: `node tests/autocarousel_smoke.js`,
  `node tests/panel_state_smoke.js`, `node tests/autocarousel_performance.js`;
  panel changes also `node tests/panel_browser.js [screenshot-dir]` (headless
  Chrome via `AC_CHROME`, Playwright's cached shell, or system Chromium; needs
  `libnss3`); look at its screenshots.
- The effect `.ffx` files are generated: after any schema change in `acSchema`
  (`AutoCarousel-CEP/js/carouselSchema.js`) run `node scripts/build-ffx.js` and
  restart After Effects before testing (AE binds a match name to its layout for
  the session). Once a version is released, a schema change also needs a new
  effect match name.
- Real-AE harness:
  `ae-pc test autocarousel --timeout 900 tests/AutoCarousel-SelfTest.jsx`
  (focused 2D scope: `tests/AutoCarousel-2D-SelfTest.jsx`; `--only` per the
  shared skill). The run copies only this repo, so for the real ProxRig case
  first copy it in (ignored by Git):
  `mkdir -p tests/fixtures && cp ../proxrig/ProxRig.jsx tests/fixtures/`.
  Without it the summary says the case was skipped. Diagnostics go to
  `%TEMP%/AutoCarousel-SelfTest-notes.txt` on the PC; look checks live in
  `tests/AutoCarousel-LookChecks.jsx`.
- After changing presets or shape math, render every preset with
  `node scripts/render-presets.mjs <out-dir> [filter]` and look at the frames.
  It runs only with Windows Node on the After Effects PC; `ae-pc` cannot start
  it. To look at a movement, `ae-pc` can run
  `tests/AutoCarousel-MoveFrames.jsx` (`--shots <dir> --only 3d-linear-flow`).
- Release: `node scripts/build-zxp.js --setup` once (downloads ZXPSignCmd, pinned to one Adobe-CEP commit and checked by SHA-256, into
  ignored `.local/`, makes the certificate in `~/.config/autocarousel-signing`),
  then `node scripts/build-zxp.js` builds `dist/`. Both run only with Windows
  Node on the PC. Never commit `dist/`, `.local/`,
  certificates, or passwords. Bump the version in `CSXS/manifest.xml` and
  `js/app.js` (`CURRENT_VERSION`) together.
- Branding: `node scripts/build-branding.js [--frames <render-presets dir>] [--panel <panel_browser dir>]`
  regenerates the panel icons (committed) and the store images in
  `dist/branding/`. Look at every image. The store images need Segoe UI, so
  render them on Windows (set `AC_CHROME` to a Chrome there); elsewhere they
  fall back to another font.
- Docs: `README.md` (After Effects users: what it does, install, quick start,
  limits; no test commands or internals), `docs/UserManual.md` (every panel
  action and setting), and `PLAN.md` (current contract only) stay aligned with
  shipped behavior.
- Verification is fully automated (Node checks plus the AE self-test). Add no
  manual checklists; list anything that cannot be automated under PLAN.md's
  known limits.
