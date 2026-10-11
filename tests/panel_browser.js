// AutoCarousel panel check in headless Chrome: loads index.html with a fake
// CSInterface (a scripted host), drives Create, Manage, the card list, the
// dialogs, and the update note, then saves screenshots at narrow and wide
// sizes. Prints one line per failure and the screenshot folder.
//
// Usage: node tests/panel_browser.js [screenshot-dir]
// Chrome: $AC_CHROME, else Playwright's cached headless shell, else a system
// Chromium (Linux; it needs libnss3).
// No dependencies: it speaks the DevTools Protocol over Node's WebSocket.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const root = path.join(__dirname, "..");
const shotDir = path.resolve(process.argv[2] || path.join(os.tmpdir(), "autocarousel-panel"));
const failures = [];
function check(condition, message) { if (!condition) failures.push(message); }

function findChrome() {
    if (process.env.AC_CHROME) return process.env.AC_CHROME;
    const cache = path.join(os.homedir(), ".cache", "ms-playwright");
    if (fs.existsSync(cache)) {
        const shells = fs.readdirSync(cache).filter((name) => /^chromium_headless_shell-\d+$/.test(name)).sort().reverse();
        for (const name of shells) {
            const candidate = path.join(cache, name, "chrome-headless-shell-linux64", "chrome-headless-shell");
            if (fs.existsSync(candidate)) return candidate;
        }
    }
    for (const candidate of ["/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome"]) if (fs.existsSync(candidate)) return candidate;
    throw new Error("No headless Chrome found; set AC_CHROME (a Linux Chrome; it needs libnss3).");
}

const FAKE_CSINTERFACE = `
function CSInterface() {}
CSInterface.prototype.evalScript = function (script, callback) {
    var match = /^(\\w+)\\(([\\s\\S]*)\\)$/.exec(script);
    var name = match[1];
    var arg = match[2] ? JSON.parse(JSON.parse(match[2])) : {};
    setTimeout(function () { callback(window.__acHost.call(name, arg)); }, 5);
};
CSInterface.prototype.getSystemPath = function () { return "C:/fake/extension"; };
CSInterface.prototype.openURLInDefaultBrowser = function (url) { window.__acHost.opened.push(url); };
`;

const FAKE_HOST = `
window.__acHost = {
    calls: [], opened: [], compId: "", usable3D: 0, usable2D: 0, carousels: [], next: 1, layer: 100,
    find: function (id) { for (var i = 0; i < this.carousels.length; i++) if (this.carousels[i].id === id) return this.carousels[i]; return null; },
    cards: function (count) { var list = []; for (var i = 0; i < count; i++) { this.layer++; list.push({layerId: this.layer, name: "Card " + this.layer}); } return list; },
    call: function (name, arg) {
        this.calls.push({name: name, arg: arg});
        var r = this.handle(name, arg);
        return JSON.stringify({version: 10, ok: r.ok !== false, code: name, summary: r.summary || "", data: r.data || null});
    },
    handle: function (name, arg) {
        var carousel = arg.id ? this.find(arg.id) : null;
        if (name === "cepGetContext") return {summary: this.compId ? "" : "Open a composition and select at least four cards.", data: {compId: this.compId, usable3D: this.usable3D, usable2D: this.usable2D, carousels: JSON.parse(JSON.stringify(this.carousels))}};
        if (name === "cepCreateCarousel") {
            var usable = arg.mode === "2D" ? this.usable2D : this.usable3D;
            if (usable < 4) return {ok: false, summary: "Select at least four unlocked visual layers."};
            var c = {id: "ac_" + this.next, name: "Carousel " + this.next, mode: arg.mode, shape: arg.shape, healthy: true, cards: this.cards(usable)};
            c.cardCount = c.cards.length; this.next++; this.carousels.push(c);
            return {summary: "Created " + c.name + " with " + c.cardCount + " cards.", data: {id: c.id, name: c.name}};
        }
        if (!carousel && name !== "cepGetContext") return {ok: false, summary: "The carousel no longer exists in this composition."};
        if (name === "cepReorderCards") {
            var byId = {}; carousel.cards.forEach(function (card) { byId[card.layerId] = card; });
            carousel.cards = arg.layerIds.map(function (id) { return byId[id]; });
            return {};
        }
        if (name === "cepReleaseCard") {
            if (carousel.cards.length <= 4) return {ok: false, summary: "A carousel needs at least four cards."};
            carousel.cards = carousel.cards.filter(function (card) { return card.layerId !== arg.layerId; });
            return {summary: "Released a card."};
        }
        if (name === "cepAddCards") { carousel.cards = carousel.cards.concat(this.cards(2)); return {summary: "Added 2 cards."}; }
        if (name === "cepBakeCarousel" || name === "cepRemoveCarousel") { this.carousels = this.carousels.filter(function (c) { return c !== carousel; }); return {summary: name === "cepBakeCarousel" ? "Baked the current frame." : "Removed the carousel and restored 4 cards."}; }
        return {};
    }
};
`;

async function main() {
    const chrome = findChrome();
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), "ac-chrome-"));
    const pageUrl = "file://" + path.join(root, "AutoCarousel-CEP", "index.html");
    const port = 9400 + Math.floor(Math.random() * 400);
    const browser = spawn(chrome, ["--headless=new", "--remote-debugging-port=" + port, "--user-data-dir=" + profile, "--no-first-run", "--allow-file-access-from-files", "about:blank"], { stdio: ["ignore", "ignore", "pipe"], detached: true, cwd: root });
    let chromeErrors = "";
    browser.stderr.on("data", (chunk) => { chromeErrors += chunk; });
    browser.unref();
    let version = null;
    for (let i = 0; i < 120 && !version; i++) {
        try { version = await (await fetch("http://127.0.0.1:" + port + "/json/version")).json(); } catch (error) { await new Promise((r) => setTimeout(r, 250)); }
    }
    if (!version) throw new Error("Chrome did not start. " + chromeErrors.slice(0, 400));
    browser.stderr.destroy();
    const target = await (await fetch("http://127.0.0.1:" + port + "/json/new?about:blank", { method: "PUT" })).json();
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
    let id = 0;
    const pending = new Map();
    const listeners = [];
    ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (message.id && pending.has(message.id)) {
            const { resolve, reject } = pending.get(message.id);
            pending.delete(message.id);
            if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
        } else listeners.forEach((listener) => listener(message));
    };
    function send(method, params) {
        return new Promise((resolve, reject) => { id++; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params: params || {} })); });
    }
    async function evaluate(expression) {
        const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
        if (result.exceptionDetails) throw new Error("Page error: " + (result.exceptionDetails.exception && result.exceptionDetails.exception.description || result.exceptionDetails.text));
        return result.result.value;
    }
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    async function settle() { await wait(120); }
    async function click(selector) {
        const box = await evaluate(`(function () { var el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; var b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }())`);
        if (!box) throw new Error("Missing " + selector);
        await send("Input.dispatchMouseEvent", { type: "mousePressed", x: box[0], y: box[1], button: "left", clickCount: 1 });
        await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box[0], y: box[1], button: "left", clickCount: 1 });
        await settle();
    }
    async function select(selector, value) {
        await evaluate(`(function () { var el = document.querySelector(${JSON.stringify(selector)}); el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event("change")); }())`);
        await settle();
    }
    async function size(width, height) {
        await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
        await evaluate("window.dispatchEvent(new Event('resize'))");
        await settle();
    }
    async function shot(name) {
        const result = await send("Page.captureScreenshot", { format: "png" });
        fs.mkdirSync(shotDir, { recursive: true });
        fs.writeFileSync(path.join(shotDir, name + ".png"), Buffer.from(result.data, "base64"));
    }
    const lastCall = (name) => evaluate(`(function () { var c = window.__acHost.calls.filter(function (x) { return x.name === ${JSON.stringify(name)}; }); return c.length ? c[c.length - 1].arg : null; }())`);
    const host = (code) => evaluate("(function () { var h = window.__acHost; " + code + " }())");
    const text = (selector) => evaluate(`(function () { var el = document.querySelector(${JSON.stringify(selector)}); return el && !el.closest("[hidden]") ? el.textContent : null; }())`);
    const visible = (selector) => evaluate(`(function () { var el = document.querySelector(${JSON.stringify(selector)}); return !!el && !el.closest("[hidden]") && el.getClientRects().length > 0; }())`);

    try {
        await send("Page.enable");
        await send("Runtime.enable");
        const errors = [];
        listeners.push((m) => { if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); });
        await send("Fetch.enable", { patterns: [{ urlPattern: "*CSInterface.js*", requestStage: "Request" }] });
        listeners.push((m) => {
            if (m.method === "Fetch.requestPaused") send("Fetch.fulfillRequest", { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: "text/javascript" }], body: Buffer.from(FAKE_CSINTERFACE).toString("base64") });
        });
        const versionFile = "data:application/json," + encodeURIComponent(JSON.stringify({ version: "10.1.0", url: "https://example.com/autocarousel" }));
        await send("Page.addScriptToEvaluateOnNewDocument", { source: FAKE_HOST + "window.AutoCarouselVersionUrl = " + JSON.stringify(versionFile) + ";" });
        await size(300, 680);
        await send("Page.navigate", { url: pageUrl });
        await wait(800);

        // No comp: one message, Create stays clickable and refuses.
        check(await text("#statusLine") === "Open a composition and select at least four cards.", "No-comp message missing");
        check(await visible("#updateNote"), "Update note did not appear for a newer version");
        await click("#updateLink");
        check((await host("return h.opened;")).join() === "https://example.com/autocarousel", "Update link did not open the download");
        check(!(await evaluate("document.body.textContent")).includes("10.0") && !(await evaluate("document.body.textContent")).includes("10.1"), "A version number is visible");
        await click("#createBtn");
        check((await text("#statusLine")).includes("at least four"), "Create without cards did not report");

        // A comp with six usable cards.
        await host("h.compId = '7'; h.usable3D = 6; h.usable2D = 5;");
        await wait(1100);
        await click("#presetSelect");
        check(await text("#selectedCount") === "6 usable cards", "Usable count wrong: " + await text("#selectedCount"));
        check(await text("#statusLine") === null, "Message line shows text with nothing to say");
        const shapes3D = await evaluate("Array.from(document.querySelectorAll('#shapeSelect option')).map(function (o) { return o.textContent; }).join()");
        check(shapes3D === "Linear,Ellipse,Path,Sphere", "3D shapes: " + shapes3D);
        const linearPresets = await evaluate("Array.from(document.querySelectorAll('#presetSelect option')).map(function (o) { return o.textContent; }).join()");
        check(linearPresets === "Default,Slider,Cover Flow,Stack,Cloud", "3D Linear presets: " + linearPresets);
        await click("#mode2dBtn");
        const shapes2D = await evaluate("Array.from(document.querySelectorAll('#shapeSelect option')).map(function (o) { return o.textContent; }).join()");
        check(shapes2D === "Linear,Ellipse,Path", "2D shapes: " + shapes2D);
        check(await text("#selectedCount") === "5 usable cards", "2D usable count wrong");
        await select("#shapeSelect", "ellipse");
        check((await evaluate("Array.from(document.querySelectorAll('#presetSelect option')).map(function (o) { return o.textContent; }).join()")) === "Default,Oval Collage,Arc", "2D Ellipse presets wrong");
        const inked = await evaluate("(function () { var c = document.getElementById('previewCanvas'); var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; var n = 0; for (var i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n / (d.length / 4); }())");
        check(inked > 0.02, "Preview drew nothing");
        for (const [mode, shape, preset, name] of [["3D", "linear", "2", "create-3d-coverflow"], ["3D", "ellipse", "1", "create-3d-ring"], ["3D", "sphere", "1", "create-3d-focus-cloud"], ["2D", "ellipse", "1", "create-2d-oval-collage"], ["2D", "path", "0", "create-2d-path"]]) {
            await click(mode === "3D" ? "#mode3dBtn" : "#mode2dBtn");
            await select("#shapeSelect", shape);
            await select("#presetSelect", preset);
            await wait(80);
            await shot(name + "-300");
        }

        // Create 3D Ellipse Ring: payload carries the preset values.
        await click("#mode3dBtn");
        await select("#shapeSelect", "ellipse");
        await select("#presetSelect", "1");
        await click("#createBtn");
        await wait(200);
        const created = await lastCall("cepCreateCarousel");
        check(created && created.mode === "3D" && created.shape === "ellipse" && created.values.autoOrient === 3 && created.expectedCompId === "7" && created.extensionRoot === "C:/fake/extension", "Create payload wrong: " + JSON.stringify(created));
        check(await visible("#manageState") && !(await visible("#createState")), "Manage view not shown after Create");
        check((await text("#statusLine")) === "Created Carousel 1 with 6 cards.", "Create message wrong");
        check(!(await visible("#orderBtn")), "Order shown for a 3D rig");
        const numbers = await evaluate("Array.from(document.querySelectorAll('.card-number')).map(function (n) { return n.textContent; }).join()");
        check(numbers === "0,1,2,3,4,5", "Card numbers: " + numbers);
        await shot("manage-3d-300");

        // Drag the first card below the third.
        const ids = await host("return h.carousels[0].cards.map(function (c) { return c.layerId; });");
        const boxes = await evaluate("Array.from(document.querySelectorAll('.card-row')).map(function (r) { var b = r.getBoundingClientRect(); return [b.left, b.top, b.height]; })");
        const handle = await evaluate("(function () { var b = document.querySelector('.card-row .handle').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }())");
        await send("Input.dispatchMouseEvent", { type: "mousePressed", x: handle[0], y: handle[1], button: "left", clickCount: 1 });
        await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: handle[0], y: boxes[2][1] + boxes[2][2] * 0.6, button: "left" });
        await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: handle[0], y: boxes[2][1] + boxes[2][2] * 0.8, button: "left" });
        await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: handle[0], y: boxes[2][1] + boxes[2][2] * 0.8, button: "left", clickCount: 1 });
        await wait(250);
        const dragged = await lastCall("cepReorderCards");
        check(dragged && JSON.stringify(dragged.layerIds) === JSON.stringify([ids[1], ids[2], ids[0], ids[3], ids[4], ids[5]]), "Drag reorder sent " + JSON.stringify(dragged && dragged.layerIds));
        const firstName = await evaluate("document.querySelector('.card-name').textContent");
        check(firstName === "Card " + ids[1], "List did not follow the new order: " + firstName);

        // Keyboard reorder on the handle.
        await evaluate("document.querySelector('.card-row .handle').focus()");
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowDown", code: "ArrowDown", windowsVirtualKeyCode: 40 });
        await send("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowDown", code: "ArrowDown", windowsVirtualKeyCode: 40 });
        await wait(250);
        const keyed = await lastCall("cepReorderCards");
        check(keyed && keyed.layerIds[1] === ids[1], "Keyboard reorder failed");

        // Select, release, add.
        await click(".card-row:nth-child(2) .card-name");
        const selected = await lastCall("cepSelectCard");
        check(selected && selected.layerId === ids[1], "Name click did not select its layer");
        await click(".card-row:nth-child(1) .release");
        check(((await lastCall("cepReleaseCard")) || {}).layerId === ids[2], "Release sent the wrong card");
        check((await evaluate("document.querySelectorAll('.card-row').length")) === 5, "Released card still listed");
        await click("#addCardsBtn");
        check((await evaluate("document.querySelectorAll('.card-row').length")) === 7, "Added cards not listed");
        for (let i = 0; i < 3; i++) await click(".card-row:nth-child(1) .release");
        await click(".card-row:nth-child(1) .release");
        check((await text("#statusLine")) === "A carousel needs at least four cards.", "Below-four refusal not reported");

        // Buttons are never disabled by context.
        check((await evaluate("Array.from(document.querySelectorAll('button')).filter(function (b) { return b.disabled; }).length")) === 0, "A button is disabled");

        // Bake: the dialog is bound to the captured rig.
        await size(420, 680);
        await shot("manage-3d-420");
        await click("#bakeBtn");
        check(await visible("#dialogOverlay") && await visible("#frameBtn"), "Bake dialog not shown");
        await shot("bake-dialog-420");
        await host("h.compId = '7';");
        await click("#frameBtn");
        const baked = await lastCall("cepBakeCarousel");
        check(baked && baked.id === "ac_1" && baked.kind === "frame" && baked.expectedCompId === "7", "Bake payload wrong");
        check(await visible("#createState"), "Create view not back after Bake");

        // A 2D rig shows Order; Remove asks first.
        await click("#mode2dBtn");
        await select("#shapeSelect", "linear");
        await click("#createBtn");
        await wait(200);
        check(await visible("#orderBtn"), "Order hidden for a 2D rig");
        await click("#orderBtn");
        check(((await lastCall("cepOrderCarousel")) || {}).id === "ac_2", "Order payload wrong");
        await shot("manage-2d-420");
        await size(260, 600);
        await shot("manage-2d-260");
        await click("#removeBtn");
        check(await visible("#confirmRemoveBtn"), "Remove did not ask first");
        await click("#cancelBtn");
        check(!(await visible("#dialogOverlay")) && (await lastCall("cepRemoveCarousel")) === null, "Cancel removed the rig");
        await click("#removeBtn");
        await click("#confirmRemoveBtn");
        check(((await lastCall("cepRemoveCarousel")) || {}).id === "ac_2", "Remove payload wrong");

        // Choosing a rig in the selector selects its controller.
        await host("h.carousels.push({id: 'ac_9', name: 'Old friend', mode: '3D', shape: 'linear', healthy: false, cardCount: 4, cards: h.cards(4)});");
        await wait(1100);
        await click("#carouselSelect");
        await select("#carouselSelect", "ac_9");
        await wait(150);
        check(((await lastCall("cepSelectController")) || {}).id === "ac_9", "Choosing a rig did not select its controller");
        check((await text("#statusLine")) === "This carousel is incomplete and cannot be changed safely.", "Unhealthy rig not explained");
        await select("#carouselSelect", "");
        await size(260, 600);
        await shot("create-3d-260");
        check(errors.length === 0, "Page errors: " + errors.join(" | "));
    } finally {
        try { await send("Browser.close"); } catch (error) {}
        ws.close();
        setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch (error) {} }, 1500);
    }
}

main().then(() => {
    failures.forEach((line) => console.log("FAIL " + line));
    console.log("AutoCarousel panel: " + (failures.length ? failures.length + " failed" : "all checks passed") + ". Screenshots: " + shotDir);
    if (failures.length) process.exitCode = 1;
}, (error) => {
    console.log("FAIL " + error.message);
    process.exitCode = 1;
});
