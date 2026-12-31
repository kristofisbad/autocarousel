#!/usr/bin/env node
// Renders every preset (or those whose "mode shape name" contains the
// filter) to a PNG for inspection: builds each preset in After Effects with
// tests/AutoCarousel-RenderPreset.jsx, then screenshots the AE window.
// Uses the skill's AE runner, so it shares the AE session lease.
// Windows only: run it with Windows Node on the PC that has After Effects.
//
// Usage: node scripts/render-presets.mjs <out-dir> [filter] [--zoom 0.5] [--looks looks.json]
// --looks renders a JSON list of {mode, shape, name, values, transform} instead of the
// presets, to try setting combinations.
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const skill = join(root, ".claude", "skills", "ae-extendscript-wsl", "scripts");
// scripts/ae-window-shot.ps1 captures the AE main window, cropped to the comp.
const args = process.argv.slice(2);
const zoomAt = args.indexOf("--zoom");
const zoom = zoomAt === -1 ? 0.5 : Number(args.splice(zoomAt, 2)[1]);
const looksAt = args.indexOf("--looks");
const looksFile = looksAt === -1 ? "" : resolve(args.splice(looksAt, 2)[1]);
const outDir = resolve(args[0] || "");
const filter = (args[1] || "").toLowerCase();
if (!args[0]) { console.error("Usage: node scripts/render-presets.mjs <out-dir> [filter] [--zoom 0.5] [--looks looks.json]"); process.exit(2); }
if (process.platform !== "win32") { console.error("error: render-presets drives After Effects, so it runs on the Windows PC (Windows Node), not here."); process.exit(2); }
mkdirSync(outDir, { recursive: true });

const cep = join(root, "AutoCarousel-CEP");
const sources = ["js/carouselMath.js", "js/carouselSchema.js", "js/presets.js", "jsx/RigStack.jsx", "jsx/CarouselShared.jsx", "jsx/Carousel3D.jsx", "jsx/Carousel2D.jsx"]
    .map((file) => readFileSync(join(cep, file), "utf8"))
    .concat(readFileSync(join(root, "tests", "AutoCarousel-RenderPreset.jsx"), "utf8"))
    .map((source) => source.replace(/^\/\/@(?:target|include).*$/gm, ""))
    .join("\n\n");
const ffxRoot = join(cep, "ffx");
const presets = looksFile ? JSON.parse(readFileSync(looksFile, "utf8")) : (() => { const box = {}; vm.runInNewContext(readFileSync(join(cep, "js", "presets.js"), "utf8"), box); return box.AC_PRESETS; })();
const bundlePath = join(outDir, "render-step.jsx");

function slug(text) { return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }

function step(acrp) {
    writeFileSync(bundlePath, "//@target aftereffects\nvar AC_FFX_ROOT = " + JSON.stringify(ffxRoot) + ";\nvar ACRP = " + JSON.stringify(acrp) + ";\n" + sources, "utf8");
    const run = spawnSync(process.execPath, [join(skill, "run-ae-selftest.mjs"), "--timeout", "300", "--keep-open", bundlePath], { encoding: "utf8" });
    process.stdout.write(run.stdout);
    if (run.status !== 0) throw new Error("AE step failed (exit " + run.status + "): " + run.stderr);
}

function screenshot(name) {
    const out = join(outDir, name + ".png");
    const script = join(root, "scripts", "ae-window-shot.ps1");
    // The comp background, comp.bgColor [0.12, 0.13, 0.15] in the render step.
    const shot = spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-Out", out, "-CropColor", "31,33,38"], { encoding: "utf8" });
    if (shot.status !== 0) throw new Error("Screenshot failed: " + shot.stdout + shot.stderr);
}

let failed = false;
try {
    presets.forEach((preset, index) => {
        const label = preset.mode + " " + preset.shape + " " + preset.name;
        if (filter && !label.toLowerCase().includes(filter)) return;
        step(looksFile ? { action: "setup", preset, zoom } : { action: "setup", index, zoom });
        screenshot(slug(label));
        console.log("rendered " + label);
    });
} catch (error) {
    failed = true;
    console.error(error.message);
} finally {
    try { step({ action: "cleanup" }); } catch (error) { failed = true; console.error(error.message); }
    spawnSync(process.execPath, [join(skill, "run-ae-selftest.mjs"), "--quit-started"], { stdio: "inherit" });
}
console.log("Frames: " + outDir);
if (failed) process.exit(1);
