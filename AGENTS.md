# AutoCarousel project instructions

This repository is the sole active source of the AutoCarousel After Effects CEP extension.

- Use the shared `ae-extendscript-wsl` skill for After Effects, ExtendScript, CEP, and expression work.
- Keep ExtendScript files ES3-compatible; keep browser JavaScript separate from host code.
- Preserve user-authored AE resources. New rigs use only the current version's comment metadata, controller layer markers, and owned expression prefixes (v10). Older-version rigs are never changed.
- A controller may generate only the visible controls documented in `PLAN.md`. Never generate a camera, path helper, solid, or card-layer effect.
- Read `README.md` and the relevant files under `tests/` before changing behavior.
- Run `node tests/autocarousel_smoke.js`, `node tests/panel_state_smoke.js`, and `node tests/autocarousel_performance.js` for every behavior change, and `node tests/panel_browser.js [screenshot-dir]` for panel changes (headless Linux Chrome: `AC_CHROME`, Playwright's cached headless shell, or a system Chromium; it needs `libnss3`). Look at its screenshots.
- The effect `.ffx` files are generated: after any schema change in `acSchema` (`AutoCarousel-CEP/js/carouselSchema.js`), run `node tools/build-ffx.js` and restart After Effects before testing (AE binds a match name to its layout for the session). Once a version is released, a schema change also needs a new effect match name.
- The carousel math lives once in `AutoCarousel-CEP/js/carouselMath.js` (ES3, self-contained `acm*` functions); the host embeds their source in card expressions.
- Build a real-AE harness with `node tests/build_ae_selftest_bundle.js combined /tmp/AutoCarousel-SelfTest.jsx` or the focused `2d` scope. Node checks do not replace After Effects verification. Run a built bundle from WSL with `node .claude/skills/ae-extendscript-wsl/scripts/run-ae-selftest.mjs --timeout 900 <bundle.jsx>`, adding `--only <part of a case name>` to run only the cases a change affects (every case when shared host code changes or before a release); the harness writes diagnostics (such as look-check findings) to `%TEMP%/AutoCarousel-SelfTest-notes.txt`. Look checks live in `tests/AutoCarousel-LookChecks.jsx`.
- After changing presets or shape math, render every preset with `node tools/render-presets.mjs <out-dir> [filter]` and look at the frames.
- Release: `node tools/build-zxp.js --setup` once (downloads Adobe's ZXPSignCmd into ignored `.local/`, makes the certificate in `~/.config/autocarousel-signing`), then `node tools/build-zxp.js` builds `dist/`. Never commit `dist/`, `.local/`, certificates, or passwords. Bump the version in `CSXS/manifest.xml` and `js/app.js` (`CURRENT_VERSION`) together.
- Branding: `node tools/build-branding.js [--frames <render-presets dir>] [--panel <panel_browser dir>]` regenerates the panel icons (committed) and the store images in `dist/branding/`. Look at every image.
- Keep `README.md` (for After Effects users: what it does, install, quick start, limits; no test commands or internals), `docs/UserManual.md` (every panel action and setting), and `PLAN.md` (current contract only) aligned with shipped behavior.
- Verification is fully automated: Node checks plus the AE self-test. Do not add manual test checklists; cover new behavior with automated checks and list anything that cannot be automated under PLAN.md's known limits.
- After focused verification, review the diff, commit only task files, and push the working branch.
