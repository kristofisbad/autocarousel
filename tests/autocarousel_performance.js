// AutoCarousel v10 performance budgets: expression generation and the
// 500-layer metadata scan. Prints one line per measurement.
var fs = require("fs");
var path = require("path");
var vm = require("vm");
var root = path.join(__dirname, "..", "AutoCarousel-CEP");
var code = ["js/carouselMath.js", "js/carouselSchema.js", "jsx/RigStack.jsx", "jsx/CarouselShared.jsx", "jsx/Carousel3D.jsx", "jsx/Carousel2D.jsx"].map(function (file) {
    return fs.readFileSync(path.join(root, file), "utf8");
}).join("\n");
function MarkerValue(comment) { this.comment = comment; this._params = {}; }
MarkerValue.prototype.setParameters = function (params) { this._params = params || {}; };
MarkerValue.prototype.getParameters = function () { return this._params; };
var sandbox = {app: {}, CompItem: function () {}, MarkerValue: MarkerValue};
sandbox.$ = {global: sandbox};
vm.runInNewContext(code, sandbox);
var failed = 0;
function measure(label, budgetMs, callback) {
    var started = process.hrtime.bigint();
    callback();
    var elapsed = Number(process.hrtime.bigint() - started) / 1000000;
    console.log(label + ": " + elapsed.toFixed(2) + " ms");
    if (elapsed > budgetMs) { console.log("FAIL " + label + " exceeded " + budgetMs + " ms"); failed++; }
}
[4, 20, 60, 100].forEach(function (count) {
    measure("expression generation (" + count + " cards, 3D path + 2D ellipse)", 400, function () {
        for (var i = 0; i < count; i++) {
            sandbox.acBuildCardExpressions("3D", "path", "ac_perf", i, count, 12345, 1);
            sandbox.acBuildCardExpressions("2D", "ellipse", "ac_perf2", i, count, 12345, 1);
        }
    });
});
measure("500-layer metadata scan", 100, function () {
    for (var i = 0; i < 500; i++) sandbox.acReadMetadata(i === 437 ? sandbox.acBuildManagedComment("ac_target", "3D", "ellipse", "Controller") : "User comment " + i);
});
// One evaluation of the embedded path math for a 40-vertex path, per card.
var points = [], tangents = [];
for (var v = 0; v < 40; v++) { points.push([Math.cos(v / 40 * 6.283) * 500, Math.sin(v / 40 * 6.283) * 300]); tangents.push([10, 5]); }
measure("path table + lookup x 100 cards", 200, function () {
    for (var c = 0; c < 100; c++) sandbox.acmPathAt(sandbox.acmPathTable(points, tangents, tangents, true), c * 37);
});
if (failed) { console.log("AutoCarousel performance: " + failed + " over budget."); process.exit(1); }
console.log("AutoCarousel performance: all budgets met.");
