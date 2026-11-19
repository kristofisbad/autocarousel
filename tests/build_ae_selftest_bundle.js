const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const scope = process.argv[2];
const outputPath = process.argv[3];
if ((scope !== "2d" && scope !== "combined") || !outputPath) {
    throw new Error(
        "Usage: node build_ae_selftest_bundle.js <2d|combined> <output.jsx>"
    );
}

const toolRoot = path.join(__dirname, "..");
const cepRoot = path.join(toolRoot, "AutoCarousel-CEP");
const sources = [
    path.join(cepRoot, "js", "carouselMath.js"),
    path.join(cepRoot, "js", "carouselSchema.js"),
    path.join(cepRoot, "js", "presets.js"),
    path.join(cepRoot, "jsx", "RigStack.jsx"),
    path.join(cepRoot, "jsx", "CarouselShared.jsx"),
    path.join(cepRoot, "jsx", "Carousel3D.jsx"),
    path.join(cepRoot, "jsx", "Carousel2D.jsx"),
    path.join(cepRoot, "jsx", "hostscript.jsx"),
    path.join(cepRoot, "jsx", "hostscript.jsx"),
    path.join(__dirname, "AutoCarousel-LookChecks.jsx"),
    path.join(__dirname, "AutoCarousel-SelfTest.jsx")
];

function withoutDirectives(source) {
    return source.replace(/^\/\/@(?:target|include).*$/gm, "");
}

// The bundle runs from a temp folder, so it carries the effect folder's
// Windows path.
let ffxRoot = path.join(cepRoot, "ffx");
try { ffxRoot = execFileSync("wslpath", ["-w", ffxRoot], { encoding: "utf8" }).trim(); } catch (error) {}
let proxRigPath = path.join(toolRoot, "..", "proxrig", "ProxRig.jsx");
if (fs.existsSync(proxRigPath)) {
    try { proxRigPath = execFileSync("wslpath", ["-w", proxRigPath], { encoding: "utf8" }).trim(); } catch (error) {}
} else {
    proxRigPath = "";
}

const prelude = [
    "//@target aftereffects",
    "var AC_FFX_ROOT = " + JSON.stringify(ffxRoot) + ";",
    proxRigPath ? "var AC_PROXRIG_PATH = " + JSON.stringify(proxRigPath) + ";" : "",
    scope === "2d" ? 'var ACST_SCOPE = "2D";' : "",
    ""
].join("\n");
const body = sources.map((sourcePath) =>
    withoutDirectives(fs.readFileSync(sourcePath, "utf8"))
).join("\n\n");

fs.writeFileSync(outputPath, prelude + body, "utf8");
console.log(outputPath);
