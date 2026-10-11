#!/usr/bin/env node
// Builds AutoCarousel-CEP/ffx/*.ffx from the effect schema in
// CarouselShared.jsx. `--check` exits 1 when a committed file is stale.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { buildFfx } = require("./ffx.js");

const root = path.join(__dirname, "..");
const outDir = path.join(root, "AutoCarousel-CEP", "ffx");

function loadHost() {
    const sandbox = { $: { global: {} }, app: {}, CompItem: function () {}, MarkerValue: function () {} };
    vm.runInNewContext(fs.readFileSync(path.join(root, "AutoCarousel-CEP", "jsx", "CarouselShared.jsx"), "utf8"), sandbox);
    return sandbox;
}

function effects() {
    const host = loadHost();
    const list = [];
    Object.keys(host.AC_SHAPES).forEach(function (mode) {
        host.AC_SHAPES[mode].forEach(function (shape) {
            const params = host.acSchema(mode, shape).map(function (param) {
                return JSON.parse(JSON.stringify(param));
            });
            list.push({
                file: host.acFfxFileName(mode, shape),
                bytes: buildFfx({ matchName: host.acEffectMatchName(mode, shape), name: host.acEffectName(mode), params: params })
            });
        });
    });
    return list;
}

if (require.main === module) {
    const check = process.argv.includes("--check");
    let stale = 0;
    if (!check) fs.mkdirSync(outDir, { recursive: true });
    effects().forEach(function (effect) {
        const target = path.join(outDir, effect.file);
        if (check) {
            if (!fs.existsSync(target) || !fs.readFileSync(target).equals(effect.bytes)) {
                console.log("stale: " + effect.file);
                stale++;
            }
        } else {
            fs.writeFileSync(target, effect.bytes);
            console.log(path.relative(root, target));
        }
    });
    if (stale) process.exit(1);
}

module.exports = { effects };
