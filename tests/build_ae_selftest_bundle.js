const fs = require("fs");
const path = require("path");

const scope = process.argv[2];
const outputPath = process.argv[3];
if ((scope !== "2d" && scope !== "combined") || !outputPath) {
    throw new Error(
        "Usage: node build_ae_selftest_bundle.js <2d|combined> <output.jsx>"
    );
}

const toolRoot = path.join(__dirname, "..");
const jsxRoot = path.join(toolRoot, "AutoCarousel-CEP", "jsx");
const sources = [
    path.join(jsxRoot, "CarouselShared.jsx"),
    path.join(jsxRoot, "Carousel3D.jsx"),
    path.join(jsxRoot, "PathCarousel.jsx"),
    path.join(jsxRoot, "hostscript.jsx"),
    path.join(__dirname, "AutoCarousel-LookChecks.jsx"),
    path.join(__dirname, "AutoCarousel-SelfTest.jsx")
];

function withoutDirectives(source) {
    return source.replace(/^\/\/@(?:target|include).*$/gm, "");
}

const prelude = [
    "//@target aftereffects",
    scope === "2d" ? 'var ACST_SCOPE = "2D";' : "",
    ""
].join("\n");
const body = sources.map((sourcePath) =>
    withoutDirectives(fs.readFileSync(sourcePath, "utf8"))
).join("\n\n");

fs.writeFileSync(outputPath, prelude + body, "utf8");
console.log(outputPath);
