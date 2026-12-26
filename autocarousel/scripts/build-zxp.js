#!/usr/bin/env node
// Builds the release download from AutoCarousel-CEP:
//   dist/AutoCarousel-<version>.zxp   signed extension (verified after signing)
//   dist/AutoCarousel-<version>.zip   the .zxp plus INSTALL.txt and LICENSE.txt
//   dist/version.json                 the version file for the update note, also
//                                     written to release/version.json, the public
//                                     copy versionUrl reads from GitHub
// The version comes from CSXS/manifest.xml; links and the support email from
// release/release.json.
//
//   node scripts/build-zxp.js --setup   one time: download Adobe's ZXPSignCmd into
//                                     .local/ and make a self-signed certificate
//   node scripts/build-zxp.js           build, sign, verify, package
//
// The certificate and its password live outside Git, in
// ~/.config/autocarousel-signing (override with AC_SIGNING_DIR). Back that
// folder up: updates should be signed with the same certificate.
// Signing runs Adobe's Windows ZXPSignCmd from WSL (Adobe advises signing on
// the platform users run).
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { execFileSync, spawnSync } = require("child_process");

const root = path.join(__dirname, "..");
const source = path.join(root, "AutoCarousel-CEP");
const dist = path.join(root, "dist");
const localDir = path.join(root, ".local");
const signCmd = process.env.AC_ZXPSIGNCMD || path.join(localDir, "ZXPSignCmd.exe");
const signingDir = process.env.AC_SIGNING_DIR || path.join(os.homedir(), ".config", "autocarousel-signing");
const certFile = path.join(signingDir, "AutoCarousel.p12");
const passwordFile = path.join(signingDir, "password.txt");
// Pinned to one commit of Adobe-CEP/CEP-Resources and checked by SHA-256, so a
// change upstream (or on the way) can never put a different signing binary here.
const SIGNCMD_URL = "https://raw.githubusercontent.com/Adobe-CEP/CEP-Resources/8897cfaf9801b0ad5321951199dd831a82964583/ZXPSignCMD/4.1.3/x64/ZXPSignCmd.exe";
const SIGNCMD_SHA256 = "ffc2223167225ce61d024eb463fc5ad1a1be16133f99ef334a646f7311916c98";
const TSA = "http://timestamp.digicert.com";

// fail() exits the process, which skips finally blocks, so temp folders are
// removed on every exit path.
const tempDirs = [];
process.on("exit", function () { tempDirs.forEach(function (dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (error) {} }); });
function fail(message) { console.error("error: " + message); process.exit(1); }
function win(p) { return execFileSync("wslpath", ["-w", p], { encoding: "utf8" }).trim(); }
function winTemp() {
    const temp = execFileSync("cmd.exe", ["/c", "echo %TEMP%"], { encoding: "utf8", cwd: "/mnt/c" }).trim();
    return execFileSync("wslpath", [temp], { encoding: "utf8" }).trim();
}
function sign(args) {
    const result = spawnSync(signCmd, args, { encoding: "utf8", cwd: "/mnt/c" });
    return { ok: result.status === 0, out: (result.stdout || "") + (result.stderr || "") };
}

function version() {
    const manifest = fs.readFileSync(path.join(source, "CSXS", "manifest.xml"), "utf8");
    const match = /ExtensionBundleVersion="(\d+\.\d+\.\d+)"/.exec(manifest);
    if (!match) fail("No ExtensionBundleVersion in the manifest.");
    return match[1];
}

function release() {
    return JSON.parse(fs.readFileSync(path.join(root, "..", "release", "release.json"), "utf8"));
}

function fill(template, values) {
    return template.replace(/\{\{(\w+)\}\}/g, function (match, key) {
        if (!(key in values)) fail("Unknown placeholder " + match);
        return values[key];
    });
}

async function setup() {
    fs.mkdirSync(localDir, { recursive: true });
    if (!fs.existsSync(signCmd)) {
        console.log("Downloading Adobe ZXPSignCmd 4.1.3 (x64)...");
        const response = await fetch(SIGNCMD_URL);
        if (!response.ok) fail("Download failed: HTTP " + response.status);
        const bytes = Buffer.from(await response.arrayBuffer());
        const digest = crypto.createHash("sha256").update(bytes).digest("hex");
        if (digest !== SIGNCMD_SHA256) fail("ZXPSignCmd.exe has SHA-256 " + digest + ", expected " + SIGNCMD_SHA256 + "; not saved.");
        fs.writeFileSync(signCmd, bytes, { mode: 0o755 });
    }
    if (fs.existsSync(certFile)) { console.log("Certificate already exists: " + certFile); return; }
    fs.mkdirSync(signingDir, { recursive: true, mode: 0o700 });
    const password = crypto.randomBytes(18).toString("base64url");
    const temp = fs.mkdtempSync(path.join(winTemp(), "ac-cert-"));
    tempDirs.push(temp);
    const tempCert = path.join(temp, "AutoCarousel.p12");
    // "XX" is the ISO 3166 code reserved for user-assigned use.
    const result = sign(["-selfSignedCert", "XX", "None", "AutoCarousel", "AutoCarousel", password, win(tempCert), "-validityDays", "3650"]);
    if (!result.ok || !fs.existsSync(tempCert)) fail("Certificate creation failed:\n" + result.out);
    fs.copyFileSync(tempCert, certFile);
    fs.chmodSync(certFile, 0o600);
    fs.writeFileSync(passwordFile, password + "\n", { mode: 0o600 });
    fs.rmSync(temp, { recursive: true, force: true });
    console.log("Created a self-signed certificate in " + signingDir + " (back this folder up).");
}

function build() {
    if (!fs.existsSync(signCmd)) fail("ZXPSignCmd is missing; run node scripts/build-zxp.js --setup");
    if (!fs.existsSync(certFile) || !fs.existsSync(passwordFile)) fail("No signing certificate; run node scripts/build-zxp.js --setup");
    const v = version();
    const info = release();
    const warnings = [];
    if (!info.supportEmail) warnings.push("release.json has no supportEmail; the download says so.");
    if (!info.productUrl) warnings.push("release.json has no productUrl; the download says so.");
    if (!info.versionUrl) warnings.push("release.json has no versionUrl; the update note stays off.");

    // Stage a clean copy (no symbolic links or hidden files, per Adobe's
    // signing notes) in a folder ZXPSignCmd can read.
    const temp = fs.mkdtempSync(path.join(winTemp(), "ac-zxp-"));
    tempDirs.push(temp);
    const stage = path.join(temp, "AutoCarousel");
    fs.cpSync(source, stage, { recursive: true, dereference: true, filter: function (file) { return !path.basename(file).startsWith("."); } });
    const appFile = path.join(stage, "js", "app.js");
    const app = fs.readFileSync(appFile, "utf8");
    if (!/var CURRENT_VERSION = "\d+\.\d+\.\d+";/.test(app)) fail("app.js has no CURRENT_VERSION.");
    let staged = app.replace(/var CURRENT_VERSION = "\d+\.\d+\.\d+";/, "var CURRENT_VERSION = " + JSON.stringify(v) + ";");
    if (info.versionUrl) {
        const before = staged;
        staged = staged.replace('var VERSION_URL = window.AutoCarouselVersionUrl || "";', "var VERSION_URL = " + JSON.stringify(info.versionUrl) + ";");
        if (staged === before) fail("app.js has no VERSION_URL line to set.");
    }
    fs.writeFileSync(appFile, staged);

    fs.mkdirSync(dist, { recursive: true });
    const zxp = path.join(temp, "AutoCarousel-" + v + ".zxp");
    const password = fs.readFileSync(passwordFile, "utf8").trim();
    const cert = path.join(temp, "cert.p12");
    fs.copyFileSync(certFile, cert);
    let signed = sign(["-sign", win(stage), win(zxp), win(cert), password, "-tsa", TSA]);
    if (!signed.ok) {
        warnings.push("Timestamping failed, so the signature expires with the certificate: " + signed.out.trim());
        signed = sign(["-sign", win(stage), win(zxp), win(cert), password]);
    }
    fs.rmSync(cert, { force: true });
    if (!signed.ok || !fs.existsSync(zxp)) fail("Signing failed:\n" + signed.out);
    const verified = sign(["-verify", win(zxp), "-certinfo"]);
    if (!verified.ok || !/Signature verified successfully/i.test(verified.out)) fail("The signed package does not verify:\n" + verified.out);

    // Check the package holds the whole extension.
    const listing = execFileSync("unzip", ["-Z1", zxp], { encoding: "utf8" }).split("\n");
    ["CSXS/manifest.xml", "index.html", "jsx/hostscript.jsx", "js/carouselMath.js", "ffx/Carousel 3D Sphere.ffx", "icons/icon-dark.png", "mimetype"].forEach(function (needle) {
        if (listing.indexOf(needle) === -1) fail("The package is missing " + needle);
    });

    const values = {
        VERSION: v,
        YEAR: String(new Date().getFullYear()),
        AUTHOR: info.author || "the author",
        SUPPORT_EMAIL: info.supportEmail || "(support email coming soon)",
        PRODUCT_URL: info.productUrl || "(download page coming soon)"
    };
    const packageDir = path.join(temp, "AutoCarousel-" + v);
    fs.mkdirSync(packageDir);
    fs.copyFileSync(zxp, path.join(packageDir, path.basename(zxp)));
    ["INSTALL.txt", "LICENSE.txt"].forEach(function (name) {
        fs.writeFileSync(path.join(packageDir, name), fill(fs.readFileSync(path.join(root, "..", "release", name), "utf8"), values).replace(/\n/g, "\r\n"));
    });
    const zip = path.join(dist, "AutoCarousel-" + v + ".zip");
    fs.rmSync(zip, { force: true });
    zipFolder(packageDir, zip);
    fs.copyFileSync(zxp, path.join(dist, path.basename(zxp)));
    const versionFile = JSON.stringify({ version: v, url: info.productUrl || "" }, null, 2) + "\n";
    fs.writeFileSync(path.join(dist, "version.json"), versionFile);
    // The tracked copy is the public one (versionUrl reads it from GitHub):
    // committing it after the download is live announces the update.
    fs.writeFileSync(path.join(root, "..", "release", "version.json"), versionFile);
    fs.rmSync(temp, { recursive: true, force: true });

    console.log("Signed and verified: dist/" + path.basename(zxp));
    console.log("Download: dist/" + path.basename(zip));
    console.log("Version file: dist/version.json and release/version.json (commit it once the download is live)");
    warnings.forEach(function (line) { console.log("WARNING " + line); });
}

// Zips a folder's files at the archive root with PowerShell's
// Compress-Archive (no zip tool in WSL). Root-level entries avoid the
// backslash folder names Windows PowerShell writes, which break on macOS.
function zipFolder(folder, out) {
    const result = spawnSync("powershell.exe", ["-NoProfile", "-Command", "Compress-Archive -Path '" + win(folder) + "\\*' -DestinationPath '" + win(out) + "' -Force"], { encoding: "utf8", cwd: "/mnt/c" });
    if (result.status !== 0 || !fs.existsSync(out)) fail("Zipping failed: " + result.stderr);
}

if (process.argv.includes("--setup")) setup().catch(function (error) { fail(error.message); });
else build();
