// Writes After Effects animation presets (.ffx) holding one pseudo effect.
//
// An .ffx is a big-endian RIFF ("RIFX", form "FaFX"). The pseudo effect's
// definition travels inside it (LIST sspc), so it applies on any machine
// without PresetEffects.xml. Layout, learned from presets that ship with
// After Effects:
//
//   head                       format header
//   LIST besc
//     beso                     preset settings
//     LIST tdsp                path to the effect: Effect Parade > effect 0
//     tdsn                     effect display name
//     LIST tdsp                end-of-path sentinel
//     LIST sspc                the effect itself
//       fnam                   (empty)
//       LIST parT              parameter definitions: parn count, then
//                              tdmn match name + pard record per parameter
//                              (+ pdnm: popup choices or checkbox label)
//       LIST tdgp              stored values; parameters at their default
//                              are omitted, as After Effects does
//       pgui
//
// pard is the AE SDK PF_ParamDef: 148 bytes, type at byte 15, name at 16,
// parameter flags at 48, type-specific body from 56.
"use strict";

const PARD_SIZE = 148;
const TYPE = { layer: 0, angle: 3, checkbox: 4, point: 6, popup: 7, builtIn: 9, slider: 10, group: 13, groupEnd: 14, point3d: 18 };
const CANNOT_TIME_VARY = 0x02;
const UI_HIDDEN_GROUP_END = 0x08;

function chunk(id, data) {
    const header = Buffer.alloc(8);
    header.write(id, 0, 4, "latin1");
    header.writeUInt32BE(data.length, 4);
    const parts = [header, data];
    if (data.length % 2) parts.push(Buffer.alloc(1));
    return Buffer.concat(parts);
}

function list(type, children) {
    return chunk("LIST", Buffer.concat([Buffer.from(type, "latin1")].concat(children)));
}

function u32(value) {
    const buffer = Buffer.alloc(4);
    buffer.writeUInt32BE(value >>> 0, 0);
    return buffer;
}

function fixedName(text, size) {
    const encoded = Buffer.from(text, "utf8");
    if (encoded.length >= size) throw new Error("Name too long for " + size + " bytes: " + text);
    const buffer = Buffer.alloc(size);
    encoded.copy(buffer);
    return buffer;
}

function utf8(text) {
    const encoded = Buffer.from(text, "utf8");
    return Buffer.concat([Buffer.from("Utf8", "latin1"), u32(encoded.length), encoded]);
}

function tdmn(matchName) {
    return chunk("tdmn", fixedName(matchName, 40));
}

function fixed16(value) {
    return Math.round(value * 65536);
}

function pard(param) {
    const b = Buffer.alloc(PARD_SIZE);
    const type = TYPE[param.type];
    if (type === undefined) throw new Error("Unknown parameter type: " + param.type);
    b[15] = type;
    if (param.name) fixedName(param.name, 32).copy(b, 16);
    switch (param.type) {
        case "slider": {
            const value = param.default;
            b.writeDoubleBE(value, 56);
            b.writeFloatBE(param.min, 104);
            b.writeFloatBE(param.max, 108);
            b.writeFloatBE(param.sliderMin, 112);
            b.writeFloatBE(param.sliderMax, 116);
            b.writeFloatBE(value, 120);
            b.writeUInt16BE(param.precision, 124);
            b.writeUInt16BE(param.percent ? 1 : 0, 126);
            break;
        }
        case "angle":
            b.writeInt32BE(fixed16(param.default), 56);
            b.writeInt32BE(fixed16(param.default), 60);
            break;
        case "checkbox":
            b.writeUInt32BE(param.default ? 1 : 0, 56);
            b[60] = param.default ? 1 : 0;
            break;
        case "point":
            // Defaults are percent of the layer size; the value is a fraction.
            b.writeInt32BE(Math.round(param.default[0] / 100 * 128), 56);
            b.writeInt32BE(Math.round(param.default[1] / 100 * 128), 60);
            b.writeInt32BE(fixed16(param.default[0]), 68);
            b.writeInt32BE(fixed16(param.default[1]), 72);
            break;
        case "point3d":
            for (let i = 0; i < 3; i++) {
                b.writeDoubleBE(param.default[i] / 100, 56 + i * 8);
                b.writeDoubleBE(param.default[i], 80 + i * 8);
            }
            break;
        case "popup":
            b.writeUInt32BE(param.default, 56);
            b.writeInt16BE(param.options.length, 60);
            b.writeInt16BE(param.default, 62);
            break;
        case "layer":
            b.writeUInt32BE(CANNOT_TIME_VARY, 48);
            b.writeInt32BE(-1, 128);
            break;
        case "group":
            b.writeUInt32BE(CANNOT_TIME_VARY, 48);
            break;
        case "groupEnd":
            b[7] = UI_HIDDEN_GROUP_END;
            b.writeUInt32BE(CANNOT_TIME_VARY, 48);
            break;
        case "builtIn":
            break;
        default:
            break;
    }
    return chunk("pard", b);
}

// Value record for parameter 0 (the effect's own input layer), as AE writes it.
const INPUT_TDB4 = Buffer.from(
    "db990001000100000001000000005da83f1a36e2eb1c432d3ff00000000000003ff00000000000003ff0000000" +
    "0000003ff00000000000000000000404000000000000000000000000000000000000000000000000000000000000" +
    "000000000000000000000000000000000000000000000000000000000000000000", "hex");
const HEAD = Buffer.from("000000030000005f0000000101020000", "hex");
const BESO = Buffer.from(
    "00000001000000010000000000005da8001df8520000000007800438078004383ff00000000000003ff0000000" +
    "00000000000000ffffffff", "hex");

function paramMatchName(matchName, index) {
    return matchName + "-" + String(index).padStart(4, "0");
}

// effect: {matchName: "Pseudo/...", name, params: [{type, name, ...}]}
function buildFfx(effect) {
    if (!/^Pseudo\//.test(effect.matchName)) throw new Error("Pseudo effect match names start with Pseudo/.");
    if (INPUT_TDB4.length !== 124 || BESO.length !== 56) throw new Error("Template size changed.");
    const all = [{ type: "layer" }].concat(effect.params);
    const definitions = [chunk("parn", u32(all.length + 1))];
    all.forEach(function (param, index) {
        definitions.push(tdmn(paramMatchName(effect.matchName, index)));
        definitions.push(pard(param));
        if (param.type === "popup") definitions.push(chunk("pdnm", utf8(param.options.join("|"))));
        if (param.type === "checkbox") definitions.push(chunk("pdnm", utf8(param.label || "")));
    });
    definitions.push(tdmn("ADBE Effect Built In Params"));
    definitions.push(pard({ type: "builtIn" }));
    const values = [
        chunk("tdsb", u32(1)),
        chunk("tdsn", utf8(effect.name)),
        tdmn(paramMatchName(effect.matchName, 0)),
        list("tdbs", [
            chunk("tdsb", u32(3)),
            chunk("tdsn", utf8("")),
            chunk("tdb4", INPUT_TDB4),
            chunk("cdat", Buffer.alloc(40)),
            chunk("tdpi", u32(0)),
            chunk("tdps", u32(0))
        ]),
        tdmn("ADBE Group End")
    ];
    const pathTo = function (entries) {
        return list("tdsp", [chunk("tdot", u32(0xffffffff)), chunk("tdpl", u32(entries.length))].concat(entries.map(function (entry) {
            return list("tdsi", [chunk("tdix", u32(entry[0])), tdmn(entry[1])]);
        })));
    };
    const besc = list("besc", [
        chunk("beso", BESO),
        pathTo([[0xffffffff, "ADBE Effect Parade"], [0, effect.matchName]]),
        chunk("tdsn", utf8(effect.name)),
        pathTo([[0xffffffff, "ADBE End of path sentinel"]]),
        list("sspc", [
            chunk("fnam", utf8("")),
            list("parT", definitions),
            list("tdgp", values),
            chunk("pgui", Buffer.alloc(16))
        ])
    ]);
    const body = Buffer.concat([Buffer.from("FaFX", "latin1"), chunk("head", HEAD), besc]);
    return Buffer.concat([Buffer.from("RIFX", "latin1"), u32(body.length), body]);
}

module.exports = { buildFfx, TYPE };
