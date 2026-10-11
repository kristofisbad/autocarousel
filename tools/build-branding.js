#!/usr/bin/env node
// Renders AutoCarousel's branding from branding/ in headless Chrome:
//   AutoCarousel-CEP/icons/*.png      panel icons (23 px, committed)
//   dist/branding/icon-512.png        store icon
//   dist/branding/cover.png           1280x720 cover
//   dist/branding/thumbnail.png       600x600 square thumbnail
//   dist/branding/screenshot-*.png    1280x720 store screenshots, when given
//                                     preset renders and panel screenshots
//
// Usage: node tools/build-branding.js [--frames <render-presets dir>] [--panel <panel_browser dir>]
"use strict";
const fs = require("fs");
const path = require("path");
const { launch } = require("./chrome.js");

const root = path.join(__dirname, "..");
const brand = path.join(root, "branding");
const out = path.join(root, "dist", "branding");
const icons = path.join(root, "AutoCarousel-CEP", "icons");
const args = process.argv.slice(2);
function option(name) { const at = args.indexOf(name); return at === -1 ? "" : path.resolve(args[at + 1]); }
const framesDir = option("--frames");
const panelDir = option("--panel");
// The comp area inside a tools/render-presets.mjs window capture.
const CROP = "480,322,960,540";
// The top of a 300 px wide tests/panel_browser.js screenshot, down to Create.
const PANEL_CROP = "0,0,300,500";

const SCREENSHOTS = [
    { name: "1-cover-flow", title: "Cover Flow in <span>one click</span>", caption: "Pick a shape and a preset, click Create, shape everything in Effect Controls.", render: "3d-linear-cover-flow", panel: "create-3d-coverflow-300" },
    { name: "2-ring", title: "Tilted <span>3D ring</span>", caption: "Cards face outward and never show their back.", render: "3d-ellipse-ring", panel: "create-3d-ring-300" },
    { name: "3-oval-collage", title: "Oval <span>collage</span>", caption: "Random tilt and position per card, repeatable with Random Seed.", render: "2d-ellipse-oval-collage", panel: "create-2d-oval-collage-300" },
    { name: "4-focus-cloud", title: "3D card <span>cloud</span>", caption: "Other Cards scales and fades everything but the front card.", render: "3d-sphere-focus-cloud", panel: "create-3d-focus-cloud-300" },
    { name: "5-stack", title: "Stacked <span>deck</span>", caption: "Animate Front Card to deal through the stack.", render: "3d-linear-stack", panel: "manage-3d-300" },
    { name: "6-arc", title: "Fanned <span>arc</span>", caption: "Cards follow the curve with Auto-Orient: Along Path.", render: "2d-ellipse-arc" }
];

async function main() {
    const page = await launch();
    async function shoot(file, width, height, url, transparent) {
        await page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
        await page.send("Emulation.setDefaultBackgroundColorOverride", { color: transparent ? { r: 0, g: 0, b: 0, a: 0 } : { r: 32, g: 33, b: 36, a: 1 } });
        await page.send("Page.navigate", { url });
        for (let i = 0; i < 100; i++) {
            const ready = await page.evaluate("document.readyState === 'complete' && Array.from(document.images).every(function (img) { return img.complete; }) && document.querySelectorAll('.frame').length === document.querySelectorAll('.frame img').length");
            if (ready) break;
            await new Promise((r) => setTimeout(r, 100));
        }
        await page.evaluate("document.fonts ? document.fonts.ready.then(function () { return true; }) : true");
        await new Promise((r) => setTimeout(r, 300));
        const shot = await page.send("Page.captureScreenshot", { format: "png" });
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, Buffer.from(shot.data, "base64"));
        console.log(path.relative(root, file));
    }
    const fileUrl = (file, query) => "file://" + path.join(brand, file) + (query ? "?" + new URLSearchParams(query) : "");
    try {
        await page.send("Page.enable");
        for (const name of ["icon-normal", "icon-rollover", "icon-dark", "icon-dark-rollover"]) await shoot(path.join(icons, name + ".png"), 23, 23, fileUrl("icon.svg"), true);
        await shoot(path.join(out, "icon-512.png"), 512, 512, fileUrl("icon.svg"), true);
        await shoot(path.join(out, "cover.png"), 1280, 720, fileUrl("cover.html", { w: 1280 }));
        await shoot(path.join(out, "thumbnail.png"), 600, 600, fileUrl("cover.html", { w: 600, square: 1 }));
        if (framesDir || panelDir) {
            for (const shot of SCREENSHOTS) {
                const render = framesDir ? path.join(framesDir, shot.render + ".png") : "";
                const panel = panelDir && shot.panel ? path.join(panelDir, shot.panel + ".png") : "";
                if (render && !fs.existsSync(render)) throw new Error("Missing render " + render + "; run tools/render-presets.mjs");
                if (panel && !fs.existsSync(panel)) throw new Error("Missing panel screenshot " + panel + "; run tests/panel_browser.js");
                await shoot(path.join(out, "screenshot-" + shot.name + ".png"), 1280, 720, fileUrl("screenshot.html", { title: shot.title, caption: shot.caption, render: render ? "file://" + render : "", panel: panel ? "file://" + panel : "", crop: CROP, panelCrop: PANEL_CROP }));
            }
        }
    } finally {
        await page.close();
    }
}

main().catch((error) => { console.error("error: " + error.message); process.exitCode = 1; });
