// Minimal headless Chrome over the DevTools Protocol (Node's built-in
// WebSocket, no dependencies). Used by tests/panel_browser.js and
// scripts/build-branding.js.
// Chrome: $AC_CHROME, else Playwright's cached headless shell, else a system
// Chromium (Linux; it needs libnss3).
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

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

// Starts Chrome with one page. Returns {send, evaluate, on, close}.
async function launch() {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), "ac-chrome-"));
    const browser = spawn(findChrome(), ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profile, "--no-first-run", "--allow-file-access-from-files", "about:blank"], { stdio: ["ignore", "ignore", "pipe"], detached: true });
    let errors = "";
    browser.stderr.on("data", (chunk) => { errors += chunk; });
    browser.unref();
    // Port 0 lets Chrome pick a free port and report it in the profile, so
    // parallel runs never reach another run's Chrome.
    let version = null;
    let port = 0;
    for (let i = 0; i < 120 && !version; i++) {
        try {
            port = Number(fs.readFileSync(path.join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]);
            version = await (await fetch("http://127.0.0.1:" + port + "/json/version")).json();
        } catch (error) { await new Promise((r) => setTimeout(r, 250)); }
    }
    if (!version) throw new Error("Chrome did not start. " + errors.slice(0, 400));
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
    async function close() {
        try { await send("Browser.close"); } catch (error) {}
        ws.close();
        setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch (error) {} }, 1500);
    }
    return { send, evaluate, on: (listener) => listeners.push(listener), close };
}

module.exports = { launch, findChrome };
