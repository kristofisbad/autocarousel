# AutoCarousel rig schema

This document defines the v8 ownership and control contract. The executable
schema belongs in `CarouselShared.jsx`; this is its reviewable specification.

## Metadata

New managed records use a bounded token:

`AC_META:v8|<encoded fields>|check=<checksum>;`

Every field value is percent-encoded before concatenation. The parser accepts a
record only at a token boundary, rejects duplicate required fields, validates
the checksum and validates the ID grammar. Cleanup replaces/removes only the
exact owned token. User text before or after it is preserved byte-for-byte apart
from one adjacent separator space inserted/removed by AutoCarousel.

Required helper fields: `id`, `mode`, `name`, `role`. Optional fields are
schema-defined, currently `layout`, `pathKind`, `maskLayer`, `maskIndex`, and
`maskName`. Card metadata uses role `Card` and records original 2D/3D state.

Legacy adapters continue to detect exact-boundary `AC_ID=`, `AC_MODE=`,
`AC_NAME=`, `AC_ROLE=`, `AC_LAYOUT=`, `AC_CARD_ID=`, `AC_ORIG_3D_*=` and
`AC_ORIG_LABEL=` tokens. New writes never emit the split legacy form.

## Resource roles

| Role | Cardinality | Ownership proof for v8 | Cleanup policy | Repair policy |
|---|---:|---|---|---|
| Controller | exactly 1 | valid v8 metadata + exact controller marker | Delete only if no user content; otherwise clear owned behavior and detach | Restore metadata/marker or schema controls only when unique |
| Camera | exactly 1 for 3D | valid v8 metadata; owned camera expressions | Delete on Remove if pristine; detach after Bake/Freeze or when user content exists | Rebuild owned camera expressions when unique; never replace user expressions |
| Path | exactly 1 for generated 2D; 0 for Custom | valid v8 metadata + exact path marker | Delete only if pristine; otherwise detach | Restore metadata/marker/shape only when unique and source data is intact |
| Custom source | external, exactly 1 reference | owned Layer Control on Controller; source itself is unowned | Never modify or delete | Refuse missing/ambiguous source or mask |
| Card | 4+ for new rigs; 1+ legacy lifecycle | owned Position expression + matching card metadata for v8 | Clear/bake/freeze only exact owned expressions and metadata | Rebuild only an unambiguous missing owned expression |

## Result schema

Every CEP host response is a JSON object with:

| Field | Type | Meaning |
|---|---|---|
| `version` | number | Result schema version, initially 1 |
| `ok` | boolean | Operation completed as specified |
| `code` | string | Stable machine-readable result/error code |
| `summary` | string | Short user-facing outcome |
| `changed` | boolean | Host state was changed and retained |
| `rollback` | string | `not_needed`, `complete`, `failed`, or `unknown` |
| `targetInstanceId` | string | Immutable target, empty for untargeted queries |
| `affectedCount` | number | Proven resources/cards changed |
| `skippedCount` | number | Inputs/resources intentionally skipped |
| `warnings` | string[] | Non-fatal issues |
| `nextAction` | string | Concrete user recovery or next step |
| `details` | string | Copyable technical information |
| `data` | object/array/null | Operation-specific payload |

## Controller controls

Cardinality is exactly one unless marked optional. `animation` says whether
Update must preserve keys/expressions rather than flatten them.

### Shared/new motion controls

| Display name | matchName | Default | Animation | Legacy aliases |
|---|---|---:|---|---|
| Progress | `ADBE Slider Control` | 0 | yes | `Active Card` |
| Auto animate | `ADBE Checkbox Control` | 0 | yes | `Auto Move` |
| Speed / Speed (cards/sec) | `ADBE Slider Control` | 0.5 | legacy compatibility | legacy motion input; retained in current helper schema |
| Loop duration | `ADBE Slider Control` | 8 | yes | derived from `Speed` / `Speed (cards/sec)` |
| Time origin | `ADBE Slider Control` | create time | no | comp time 0 implicit |
| Reverse direction | `ADBE Checkbox Control` | 0 | yes | negative speed where applicable |

### 3D controls

| Layout | Display name | matchName | Default | Animation | Cleanup/repair |
|---|---|---|---:|---|---|
| all | Size | `ADBE Slider Control` | 500 | yes | owned; repair default allowed |
| all | Camera distance | `ADBE Slider Control` | 1200 | yes | owned; repair default allowed |
| Ring | Spread | `ADBE Slider Control` | 360 | yes | owned; alias `Carousel Spread` |
| Globe/Tilted | Tilt | `ADBE Slider Control` | 20 | yes | owned |
| Globe | Back fade | `ADBE Slider Control` | 35 | yes | owned |
| Tilted | Opening | `ADBE Slider Control` | 25 | yes | owned |
| Depth Flow | Spread | `ADBE Slider Control` | 220 | yes | owned |

Legacy 3D aliases include `Carousel Radius`, `Active Card`, `Auto Move`,
`Speed (cards/sec)` and `Carousel Spread`. They are preserved in place.

### 2D controls

| Display name | matchName | Default | Animation | Legacy aliases |
|---|---|---:|---|---|
| Depth | `ADBE Slider Control` | 50 | yes | `Depth Strength` + `Back Card Size` pair |
| Follow Path Direction | `ADBE Slider Control` | 100 | yes | none |
| Path Start Position | `ADBE Slider Control` | 0 | yes | none |
| Highlight Active Card | `ADBE Checkbox Control` | 0 | yes | none |
| Active Card Scale | `ADBE Slider Control` | 15 | yes | none |
| Active Card Opacity | `ADBE Slider Control` | 20 | yes | none |
| Rotation offset | `ADBE Slider Control` | 0 | yes | expression fallback 0 |
| Scale curve (set in panel) | `ADBE Slider Control` | 1 | no | bounded indices 1–3 |
| Fade curve (set in panel) | `ADBE Slider Control` | 1 | no | bounded indices 1–3 |
| Custom path source | `ADBE Layer Control` | selected layer | no | name lookup for legacy Custom rigs |
| Custom mask index (set in panel) | `ADBE Slider Control` | selected mask | no | mask 1 implicit for legacy rigs |

## Health classification

Evaluation order is `ambiguous`, `incompatible`, `orphaned`, `repairable`,
`legacy`, `healthy` so a more dangerous state cannot be hidden by a less severe
label.

- `healthy`: current metadata, exact required helpers/controls and usable owned
  card expressions.
- `legacy`: a recognized older format whose required legacy resources are
  currently usable.
- `repairable`: unique ownership is proven and only a schema-approved owned
  resource is missing or stale.
- `orphaned`: card expressions/helper metadata prove an ID but the controller or
  indispensable external reference is missing.
- `ambiguous`: duplicate ownership, duplicate reserved controls/markers, or more
  than one candidate for an exact role.
- `incompatible`: wrong control type, corrupt current metadata, unsupported open
  path, or user content occupying a required owned slot.
