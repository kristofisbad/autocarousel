var fs = require("fs");
var path = require("path");
var vm = require("vm");

var root = path.join(__dirname, "..");
function read(relativePath) { return fs.readFileSync(path.join(root, relativePath), "utf8"); }
function assert(condition, message) { if (!condition) throw new Error(message); }
function close(a, b, message) { assert(Math.abs(a - b) < 0.000001, message + ": " + a + " != " + b); }

var shared = read("AutoCarousel-CEP/jsx/CarouselShared.jsx");
var threeD = read("AutoCarousel-CEP/jsx/Carousel3D.jsx");
var twoD = read("AutoCarousel-CEP/jsx/PathCarousel.jsx");
var host = read("AutoCarousel-CEP/jsx/hostscript.jsx");
var html = read("AutoCarousel-CEP/index.html");
var app = read("AutoCarousel-CEP/js/app.js");
var css = read("AutoCarousel-CEP/css/style.css");
var preview3D = read("AutoCarousel-CEP/js/carousel3d.js");
var preview2D = read("AutoCarousel-CEP/js/pathCarousel.js");
var manifest = read("AutoCarousel-CEP/CSXS/manifest.xml");
var selfTest = read("tests/AutoCarousel-SelfTest.jsx");

function CompItem() {}
var sandbox = {app: {project: null, beginUndoGroup: function () {}, endUndoGroup: function () {}}, CompItem: CompItem, MarkerValue: function (comment) { this.comment = comment; }, console: console};
vm.runInNewContext(shared + "\n" + threeD + "\n" + twoD + "\n" + host, sandbox);

console.log("Running AutoCarousel v9 smoke tests...");
assert(sandbox.AC_VERSION === 9, "Host version is not v9");
assert(sandbox.AC_META_PREFIX === "AC9|", "Metadata prefix is not v9-only");
assert(sandbox.acExpressionTag("ac_test") === "// AutoCarousel:v9:id=ac_test", "Expression tag changed");

var token = sandbox.acBuildManagedComment("ac_safe", "2D", "ellipse", "Card", {original3D: "0"});
var comment = "User note. " + token + " Keep me.";
var info = sandbox.acReadMetadata(comment);
assert(info.valid && info.data.id === "ac_safe" && info.data.layout === "ellipse", "v9 metadata did not round-trip");
assert(sandbox.acRemoveMetadata(comment, "ac_safe") === "User note. Keep me.", "Metadata removal changed user text");
assert(!sandbox.acReadMetadata("AC_META:v8|id=old|end").present, "v8 metadata was adopted");
assert(sandbox.acRemoveMetadata("AC_META:v8|id=old|end", "old") === "AC_META:v8|id=old|end", "v8 metadata was changed");
assert(!sandbox.acIsOwnedExpression("// AutoCarousel:v8:id=old\nvalue;", "old"), "v8 expression was adopted");

var expectedControls = {ring: ["Card", "Speed", "Radius", "Arc", "Tilt X", "Tilt Y"], globe: ["Spin", "Speed", "Radius", "Tilt X", "Tilt Y"], depth: ["Travel", "Speed", "Length", "Width"], ellipse: ["Card", "Speed", "Width", "Height", "Depth", "Align", "Offset", "Focus"]};
Object.keys(expectedControls).forEach(function (layout) { assert(JSON.stringify(sandbox.acV9ControlNames(layout)) === JSON.stringify(expectedControls[layout]), "Wrong controls for " + layout); });
function schemaController(names, types) {
    return {property: function () { return {numProperties: names.length, property: function (index) { return {name: names[index - 1], matchName: types[index - 1]}; }}; }};
}
var ringTypes = ["ADBE Slider Control", "ADBE Slider Control", "ADBE Slider Control", "ADBE Slider Control", "ADBE Slider Control", "ADBE Slider Control"];
assert(sandbox.acControllerSchemaValid(schemaController(expectedControls.ring, ringTypes), "ring"), "Valid Ring schema was rejected");
var wrongRingTypes = ringTypes.slice(0); wrongRingTypes[0] = "ADBE Checkbox Control";
assert(!sandbox.acControllerSchemaValid(schemaController(expectedControls.ring, wrongRingTypes), "ring"), "Wrong control type was accepted");

var layouts = ["ring", "globe", "depth"];
layouts.forEach(function (layout) {
    [-20.5, 0, 8.25].forEach(function (motion) {
        for (var i = 0; i < 12; i++) {
            var point = sandbox.ac3DLayoutPoint(layout, i, 12, motion, {radius: 600, arc: 240, tiltX: 22, tiltY: -13, length: 1400, width: 500});
            assert(isFinite(point.x) && isFinite(point.y) && isFinite(point.z), layout + " returned an invalid point");
        }
    });
});
var firstFull = sandbox.ac3DLayoutPoint("ring", 0, 8, 0, {radius: 500, arc: 360, tiltX: 0, tiltY: 0});
var wrappedFull = sandbox.ac3DLayoutPoint("ring", 8, 8, 0, {radius: 500, arc: 360, tiltX: 0, tiltY: 0});
close(firstFull.x, wrappedFull.x, "Full ring did not close on X");
close(firstFull.z, wrappedFull.z, "Full ring did not close on Z");

var circleTop = sandbox.acEllipsePoint(0, 800, 800);
var ovalRight = sandbox.acEllipsePoint(0.25, 1000, 400);
close(circleTop.x, 0, "Circle top X"); close(circleTop.y, -400, "Circle top Y");
close(ovalRight.x, 500, "Oval right X"); close(ovalRight.y, 0, "Oval right Y");
var emphasis = sandbox.acEllipseEmphasis(0, 0, 0, 60);
assert(emphasis.scale > 1 && emphasis.opacity === 1, "Focused card emphasis is incorrect");
close(sandbox.acEllipseCard(0, 4, 0, {width: 800, height: 400}).angle, 0, "Ellipse top tangent");
close(sandbox.acEllipseCard(1, 4, 0, {width: 800, height: 400}).angle, Math.PI / 2, "Ellipse right tangent");
assert(sandbox.acReducedBakeIndexes([0, 1, 2], [5, 5, 5], 0.001).length === 1, "Static Bake samples were not collapsed");
var parsedArgs = sandbox.acParseJsonArgs('{"mode":"2D","speed":-1.5,"align":true}');
assert(parsedArgs.mode === "2D" && parsedArgs.speed === -1.5 && parsedArgs.align, "Bridge parser changed valid input");
var rejectedBridge = false;
try { sandbox.acParseJsonArgs('{"__proto__":{"owned":true}}'); } catch (bridgeError) { rejectedBridge = true; }
assert(rejectedBridge, "Bridge parser accepted a prototype key");

var expr3D = sandbox.ac3DBuildExpressions("ring", "ac_expr", 1, 6, {radius: 500, arc: 360, tiltX: 0, tiltY: 0, speed: 0});
var expr2D = sandbox.acPathBuildExpressions("ac_path", 1, 6, {width: 800, height: 400, depth: 50, align: true, offset: 0, focus: 30, speed: 0});
[expr3D.position, expr3D.orientation, expr2D.position, expr2D.rotation, expr2D.scale, expr2D.opacity].forEach(function (expression) {
    assert(expression.indexOf("// AutoCarousel:v9:id=") === 0, "Expression lacks v9 ownership");
    assert(expression.indexOf("marker.key") !== -1, "Expression does not use immutable marker lookup");
    new vm.Script("(function () {\n" + expression + "\n})");
});
assert(expr2D.rotation.indexOf("toWorldVec") !== -1 && expr2D.rotation.indexOf("det") !== -1, "2D tangent expression is not parent-safe");
assert(expr2D.scale.indexOf("value[0]") !== -1 && expr2D.opacity.indexOf("value *") !== -1, "2D expressions do not preserve base Scale/Opacity");

var preview3DSandbox = {window: {}}; var preview2DSandbox = {window: {}};
vm.runInNewContext(preview3D, preview3DSandbox); vm.runInNewContext(preview2D, preview2DSandbox);
var smallRadiusScale = preview3DSandbox.window.Carousel3DPreview.displayScaleForRadius(100);
var defaultRadiusScale = preview3DSandbox.window.Carousel3DPreview.displayScaleForRadius(500);
var largeRadiusScale = preview3DSandbox.window.Carousel3DPreview.displayScaleForRadius(2500);
assert(smallRadiusScale < defaultRadiusScale && defaultRadiusScale < largeRadiusScale, "Radius must visibly change the fitted preview size");
close(defaultRadiusScale, 1, "Default Radius preview scale drift");
layouts.forEach(function (layout) {
    var settings = {radius: 550, arc: 215, tiltX: 17, tiltY: -21, length: 1200, width: 480};
    var browserPoint = preview3DSandbox.window.Carousel3DPreview.pointFor(layout, 3, 9, 1.25, settings);
    var hostPoint = sandbox.ac3DLayoutPoint(layout, 3, 9, 1.25, settings);
    close(browserPoint.x, hostPoint.x, layout + " preview X drift"); close(browserPoint.y, hostPoint.y, layout + " preview Y drift"); close(browserPoint.z, hostPoint.z, layout + " preview Z drift");
});
var browserEllipse = preview2DSandbox.window.PathCarouselPreview.cardFor(2, 7, 1.5, {width: 900, height: 350, depth: 70, focus: 45});
var hostEllipse = sandbox.acEllipseCard(2, 7, 1.5, {width: 900, height: 350, depth: 70, focus: 45});
close(browserEllipse.x, hostEllipse.x, "2D preview X drift"); close(browserEllipse.y, hostEllipse.y, "2D preview Y drift"); close(browserEllipse.scale, hostEllipse.scale, "2D preview scale drift"); close(browserEllipse.opacity, hostEllipse.opacity, "2D preview opacity drift");

var approvedLabels = ["Carousel", "New", "3D", "2D", "Layout", "Ring", "Globe", "Depth Flow", "Radius", "Arc", "Tilt X", "Tilt Y", "Length", "Width", "Height", "Depth", "Align", "Offset", "Focus", "Create", "Select", "Order", "Bake", "Remove", "Frame", "Work area"];
approvedLabels.forEach(function (label) { assert(html.indexOf(">" + label + "<") !== -1 || html.indexOf('value="' + label + '"') !== -1, "Panel is missing " + label); });
var forbidden = ["Custom mask", "Tilted Ring", "Balanced", "Compact", "Showcase", "Update carousel", "Repair", "Rename", "Fit cards", "Copy diagnostics", "Freeze", "Auto animate", "Loop duration", "Time origin", "Reverse direction", "Back fade", "Camera distance", "Depth blur", "More settings"];
forbidden.forEach(function (label) { assert(html.indexOf(label) === -1, "Removed panel label remains: " + label); });
assert((html.match(/id="mainActionBtn"/g) || []).length === 1, "Panel must have one Create action");
assert(html.indexOf("id=\"manageState\"") !== -1 && html.indexOf("id=\"createState\"") !== -1, "Create/Manage states are missing");
assert(app.indexOf("cepUpdateCarousel") === -1 && app.indexOf("localStorage") === -1, "Removed panel behavior remains");
assert(html.indexOf(">Speed<") === -1 && html.indexOf("speedInput") === -1 && app.indexOf("speedInput") === -1, "Speed must live only in AE Effect Controls");
assert(app.indexOf("speed:") === -1 && sandbox.ac3DSettings({layout: "ring"}).speed === 0 && sandbox.acPathSettings({}).speed === 0, "Create must leave controller Speed at zero");
assert((html.match(/data-scrub-step=/g) || []).length === 10, "Every numeric visual field must be scrubbable");
assert(app.indexOf("setupScrubbableFields") !== -1 && app.indexOf("event.shiftKey") !== -1 && app.indexOf("event.altKey") !== -1, "Compact precision scrubbing is incomplete");
assert(app.indexOf('input.addEventListener("mousedown"') !== -1 && app.indexOf("primaryMouseButton") !== -1, "Numeric values must support CEP-compatible direct dragging");
assert(css.indexOf("--fill") === -1 && css.indexOf("linear-gradient(90deg") === -1, "Scrub fields must keep a plain, quiet background");
assert(app.indexOf("draw.rotate") !== -1 && app.indexOf("alignInput") !== -1 && app.indexOf("offsetInput") !== -1, "2D Align/Offset are not represented in the preview");
assert(app.indexOf("sourceIndex: i") !== -1 && app.indexOf("cards[i].sourceIndex % 2") !== -1, "Preview colors must stay attached to card identity through depth sorting");

var activeSource = shared + threeD + twoD + host + app + html + css;
["AC_META:v8", "CoverflowCarousel", "cepRepairCarousel", "cepRenameCarousel", "cepFreezeCarousel", "cepUpdateCarousel", "cepGetMaskLayers", "addCamera(", "addSolid(", "addNull(", "Custom path source"].forEach(function (needle) { assert(activeSource.indexOf(needle) === -1, "Removed implementation remains: " + needle); });
assert(threeD.indexOf("addShape()") !== -1 && twoD.indexOf("addShape()") !== -1, "Controllers must be shape layers");
assert(threeD.indexOf("finally") !== -1 && twoD.indexOf("finally") !== -1 && shared.indexOf("finally") !== -1, "Lifecycle mutations must close undo groups through finally");
assert(manifest.indexOf('ExtensionBundleVersion="9.0.0"') !== -1, "Manifest is not v9");
[
    '//@include "../AutoCarousel-CEP/jsx/CarouselShared.jsx"',
    '//@include "../AutoCarousel-CEP/jsx/Carousel3D.jsx"',
    '//@include "../AutoCarousel-CEP/jsx/PathCarousel.jsx"'
].forEach(function (directive) {
    assert(selfTest.indexOf(directive) !== -1, "Direct AE self-test is missing " + directive);
});

var prohibited = [/\blet\b/, /\bconst\b/, /=>/, /`/];
[shared, threeD, twoD, host].forEach(function (source) { prohibited.forEach(function (pattern) { assert(!pattern.test(source), "Prohibited ExtendScript syntax: " + pattern); }); });

console.log("AutoCarousel v9 smoke tests passed.");
