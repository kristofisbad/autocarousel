var fs = require("fs");
var path = require("path");
var vm = require("vm");
var root = path.join(__dirname, "..", "AutoCarousel-CEP", "jsx");
var code = fs.readFileSync(path.join(root, "CarouselShared.jsx"), "utf8") + "\n" + fs.readFileSync(path.join(root, "Carousel3D.jsx"), "utf8") + "\n" + fs.readFileSync(path.join(root, "PathCarousel.jsx"), "utf8");
var sandbox = {app: {}, CompItem: function () {}, MarkerValue: function () {}};
vm.runInNewContext(code, sandbox);
function measure(label, budgetMs, callback) { var started = process.hrtime.bigint(); callback(); var elapsed = Number(process.hrtime.bigint() - started) / 1000000; console.log(label + ": " + elapsed.toFixed(2) + " ms"); if (elapsed > budgetMs) throw new Error(label + " exceeded " + budgetMs + " ms"); }
[4, 20, 60, 100].forEach(function (count) {
    measure("v9 expression generation (" + count + " cards)", 250, function () {
        for (var i = 0; i < count; i++) {
            sandbox.ac3DBuildExpressions("ring", "ac_perf", i, count, {radius: 500, arc: 360, tiltX: 0, tiltY: 0, speed: 1});
            sandbox.acPathBuildExpressions("ac_perf2", i, count, {width: 800, height: 400, depth: 50, align: true, offset: 0, focus: 40, speed: 1});
        }
    });
});
measure("500-layer v9 metadata scan", 100, function () { for (var i = 0; i < 500; i++) sandbox.acReadMetadata(i === 437 ? sandbox.acBuildManagedComment("ac_target", "3D", "ring", "Controller") : "User comment " + i); });
console.log("AutoCarousel v9 performance budgets passed.");
