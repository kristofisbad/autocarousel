# AutoCarousel compatibility matrix

Target support and verified support are deliberately separate. A target means
the manifest and code are intended to run there. A verified row requires dated
real-host evidence; Node syntax or a newer AE result does not verify an older AE.

## Runtime policy

- CEP manifest minimum: CSXS 9.0. Adobe's CEP 12 integration table maps AE 16
  and 17.0 to CEP 9, AE 17.1.4 to CEP 10, AE 18.4 to CEP 11, and AE 25.0 to
  CEP 12.
- AE host target: AEFT 16.0 through the current major supported by CEP.
- User-facing minimum remains After Effects CC 2019 until a real oldest-host
  gate disproves it or a required API raises the minimum.
- ExtendScript host code remains ES3.
- CEP code must stay compatible with the Chromium bundled by the minimum
  claimed AE/CEP runtime; no framework, bundler or dependency is assumed.

## Host matrix

| Host | OS | CEP | Install | Panel | Focused 2D | Combined AE | Manual critical | Status/evidence |
|---|---|---:|---|---|---|---|---|---|
| After Effects CC 2019 / AE 16.x | Windows | 9 | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | Targeted, not verified |
| After Effects CC 2019 / AE 16.x | macOS | 9 | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | Targeted, not verified |
| After Effects 2026 / 26.3x87 | Windows via WSL host | current installed | PASS per-user | PARTIAL: narrow floating PASS | PASS 95/0/0 | PASS 127/0/1 | NOT_RUN | Automated host and basic panel render verified 2026-09-01; not release-verified until remaining manual gates pass |
| Future AE within manifest upper range | Windows/macOS | unknown | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | Capability target only; never claim verified |

Adobe reference: [CEP 12 HTML Extension Cookbook](https://github.com/Adobe-CEP/CEP-Resources/blob/master/CEP_12.x/Documentation/CEP%2012%20HTML%20Extension%20Cookbook.md).
The README's intervening-version installation rows are an inference from these
documented integration transitions and must still be tested per host.

## Required record for a verified row

- Exact `app.version`, OS version and architecture.
- Project expression engine.
- CEP/CSXS runtime and extension install location.
- AutoCarousel commit and visible/package version.
- Focused and combined self-test totals with report path.
- Critical manual plan result, including Undo and reopen.
- Narrow/short/wide/high-DPI panel results.
- Installation steps actually used.
- Performance measurements for the release fixture sizes.

## Known compatibility-sensitive behavior

- Existing v2/v3-style Ring controls and `// CoverflowCarousel:` expressions
  must remain detectable.
- Existing AutoCarousel expression versions remain instance-resolvable through
  exact first-line tags.
- New 3D and Path expressions use `// AutoCarousel:v8`; the detector remains
  version-less and keeps earlier exact first-line versions live.
- Existing Null/Solid helpers remain lifecycle-compatible; new helpers are Shape
  layers.
- Legacy Custom rigs may reference the source by unique editable layer name and
  mask 1; new rigs use an exact owned reference without modifying the source.
- Expression timing in retimed outer precomps is not generally equivalent to
  native keyframe retiming; Bake before retiming remains the safe workflow.

## Host-independent performance record

Node v24.18.0 under WSL2, 2026-09-01. These measure deterministic generation and
scan costs, not AE rendering or expression-engine playback.

| Fixture | Result |
|---|---|
| 3D expression generation, 4/20/60/100 cards | PASS, all under 2 ms in recorded runs |
| Path expression generation, 4/20/60/100 cards | PASS, all under 2 ms in recorded runs |
| 500-layer metadata scan | PASS, approximately 2 ms |
| 60 seconds at 60 fps Bake sample-time generation | PASS, 3,601 samples under 1 ms |
| Renamed-helper expression fallback | PASS |

Budgets are intentionally generous (1–1.5 seconds) to avoid treating machine
noise as a release failure. Real AE playback, Bake duration and 500-layer panel
refresh remain `NOT_RUN` until measured in the host.

## After Effects 2026 automated record

- Host: After Effects 26.3x87 on Windows, launched from WSL2.
- Focused 2D v6: 95 passed, 0 failed, 0 skipped.
- Combined v13: 127 passed, 0 failed, 1 intentional manual-only pre-v2 project
  skip.
- Reports: `AutoCarousel-2D-SelfTest-acst_1788275261757.txt` and
  `AutoCarousel-SelfTest-acst_1788275914261.txt` in Windows `%LOCALAPPDATA%\Temp`.
- CEP install: per-user `AutoCarousel-CEP-v8`; installed shared-host hash matched
  the repository, menu command ID 5020 registered, and the narrow floating panel
  rendered without a blank/error state. A protected older system v1 copy was
  left untouched.
- Still required for this row: critical manual plan, docked/wide/high-DPI UI,
  keyboard workflow, save/reopen, expanded visual geometry and real-host
  performance.
