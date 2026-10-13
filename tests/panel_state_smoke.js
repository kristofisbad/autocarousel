// AutoCarousel panel checks in Node: panel state, preset filtering, the card
// list, the update note, and the preview matching the real card expressions.
var fs = require("fs");
var path = require("path");
var vm = require("vm");
var root = path.join(__dirname, "..", "AutoCarousel-CEP");
function read(file) { return fs.readFileSync(path.join(root, file), "utf8"); }
var failures = [];
function check(condition, message) { if (!condition) failures.push(message); }
function close(a, b, message, tolerance) { check(Math.abs(a - b) <= (tolerance || 1e-6), message + ": " + a + " vs " + b); }

var sandbox = {window: {}};
sandbox.window = sandbox;
vm.runInNewContext(["js/carouselMath.js", "js/carouselSchema.js", "js/presets.js", "js/preview.js", "js/panelState.js", "jsx/CarouselShared.jsx", "jsx/Carousel3D.jsx", "jsx/Carousel2D.jsx"].map(read).join("\n"), sandbox);
var State = sandbox.AutoCarouselPanelState;
var Preview = sandbox.AutoCarouselPreview;

// Create and Manage states.
var create = State.derive({carousels: [], mode: "2D", shape: "sphere", usable: 3});
check(create.view === "create" && create.shape === "linear" && create.countText === "3 usable cards" && create.previewCount === 4, "2D falls back from Sphere and counts cards");
check(State.derive({mode: "3D", shape: "sphere", usable: 1}).countText === "1 usable card", "Singular card count");
check(State.derive({mode: "3D", usable: 40}).previewCount === 12, "Preview card count is capped");
var manage = State.derive({carousels: [{id: "ac_1", mode: "2D", healthy: true}], selectedId: "ac_1"});
check(manage.view === "manage" && manage.showOrder, "2D Manage shows Order");
check(!State.derive({carousels: [{id: "ac_1", mode: "3D", healthy: true}], selectedId: "ac_1"}).showOrder, "3D Manage hides Order");
check(State.shapesFor("3D").map(function (s) { return s.name; }).join() === "Linear,Ellipse,Path,Sphere", "3D shapes");
check(State.shapesFor("2D").map(function (s) { return s.name; }).join() === "Linear,Ellipse,Path", "2D shapes");
check(State.presetsFor(sandbox.AC_PRESETS, "3D", "linear").map(function (p) { return p.name; }).join() === "Default,Slider,Cover Flow,Stack,Cloud", "3D Linear presets");
check(State.presetsFor(sandbox.AC_PRESETS, "2D", "ellipse").map(function (p) { return p.name; }).join() === "Default,Oval Collage,Arc", "2D Ellipse presets");

// Card list moves.
check(State.moveItem(["a", "b", "c", "d"], 0, 2).join("") === "bcad", "Move down");
check(State.moveItem(["a", "b", "c", "d"], 3, 0).join("") === "dabc", "Move up");
check(State.moveItem(["a", "b"], 1, 9).join("") === "ab", "Move past the end stays");

// Update note: only a well-formed, newer, https version file shows a link.
check(State.updateLink("10.0.0", {version: "10.1.0", url: "https://example.com/a"}) === "https://example.com/a", "Newer version shows the note");
check(State.updateLink("10.0.0", {version: "10.0.0", url: "https://example.com/a"}) === "", "Same version shows nothing");
check(State.updateLink("10.2.0", {version: "10.10.0", url: "https://example.com/a"}) === "https://example.com/a", "Versions compare numerically");
check(State.updateLink("10.0.0", {version: "11.0.0", url: "javascript:alert(1)"}) === "", "Non-https links are refused");
check(State.updateLink("10.0.0", null) === "", "Offline shows nothing");

// The preview places cards exactly where the generated expressions do
// (controller at the origin, no parent, default camera at the preview eye).
function evaluateExpression(expression, mode, shape, values, layerValue) {
    var index = sandbox.acSchemaIndex(mode, shape);
    var schema = sandbox.acSchema(mode, shape);
    var params = {};
    schema.forEach(function (param, i) {
        if (!param.key || param.type === "layer") return;
        var value = values[param.key] !== undefined ? values[param.key] : param["default"];
        if (param.key === "position") {
            // Create writes Position as the controller center plus the preset offset.
            var offset = values.position || [0, 0, 0];
            value = mode === "3D" ? [960 + offset[0], 540 + offset[1], offset[2] || 0] : [960 + offset[0], 540 + offset[1]];
        }
        params[i + 1] = value;
    });
    var marker = sandbox.acControllerMarker("ac_match");
    var ctrl = {
        index: 1, width: 1920, height: 1080,
        marker: {numKeys: 1, key: function () { return {comment: marker}; }},
        effect: function () { return function (i) { return {value: params[i]}; }; },
        toWorld: function (p) { return [p[0], p[1], p.length > 2 ? p[2] : 0]; },
        toWorldVec: function (v) { return v.slice(); }
    };
    var context = {
        time: 0, value: layerValue,
        thisComp: {numLayers: 1, layer: function () { return ctrl; }, activeCamera: {toWorld: function () { return [0, 0, -2666.67]; }, toWorldVec: function (v) { return v.slice(); }}},
        thisLayer: {hasParent: false}, transform: {position: {value: positionValue}}, Math: Math, Error: Error
    };
    return vm.runInNewContext(expression, context);
}
// Orientation reads the card's own Position (already evaluated).
var positionValue = [0, 0, 0];
function frameFromEuler(e) {
    return [sandbox.acmRotate([1, 0, 0], e[0], e[1], e[2]), sandbox.acmRotate([0, 1, 0], e[0], e[1], e[2]), sandbox.acmRotate([0, 0, 1], e[0], e[1], e[2])];
}
// Presets plus looks that use every setting the presets leave neutral.
var looks = sandbox.AC_PRESETS.concat([
    {mode: "3D", shape: "linear", name: "One-sided", values: {spacing: -60, sides: 2, otherZ: 300, range: 3, otherOpacity: 50, frontCard: 0.3, randScale: 20, randRotX: 15, randRotY: 25, randRot: 8}},
    {mode: "2D", shape: "linear", name: "One-sided", values: {spacing: 50, sides: 2, otherScale: 80, frontCard: 1.7, randScale: 35}},
    {mode: "2D", shape: "ellipse", name: "Fan", values: {width: 1500, height: 900, arc: 100, frontAt: 2, autoOrient: 2, randScale: 10, frontCard: 0.5}},
    {mode: "3D", shape: "ellipse", name: "Far", values: {width: 1500, depth: 900, frontAt: 2, autoOrient: 4, randRotX: 30, frontCard: -0.25}},
    {mode: "3D", shape: "sphere", name: "Tumble", values: {radius: 400, randScale: 40, randRotX: 40, randRotY: 40}}
]);
looks.forEach(function (preset) {
    if (preset.shape === "path") return;
    var count = 7;
    var cards = Preview.cards(preset.mode, preset.shape, preset.values, count);
    for (var i = 0; i < count; i++) {
        var label = preset.mode + " " + preset.shape + " " + preset.name + " card " + i;
        var expressions = sandbox.acBuildCardExpressions(preset.mode, preset.shape, "ac_match", i, count, Preview.cardSeed(i), 1);
        var position = evaluateExpression(expressions["ADBE Position"], preset.mode, preset.shape, preset.values, [0, 0, 0]);
        close(position[0], cards[i].center[0], label + " X");
        close(position[1], cards[i].center[1], label + " Y");
        var opacity = evaluateExpression(expressions["ADBE Opacity"], preset.mode, preset.shape, preset.values, 100);
        close(opacity / 100, cards[i].opacity, label + " opacity");
        var scale = evaluateExpression(expressions["ADBE Scale"], preset.mode, preset.shape, preset.values, [100, 100, 100]);
        close(scale[0] / 100, cards[i].scale, label + " scale");
        if (preset.mode === "3D") {
            close(position[2], cards[i].center[2], label + " Z");
            // Orientation carries the card rotation: frame * Rx * Ry * Rz.
            positionValue = position;
            var frame = frameFromEuler(evaluateExpression(expressions["ADBE Orientation"], preset.mode, preset.shape, preset.values, [0, 0, 0]));
            var rot = cards[i].rotation;
            var expected = [0, 1, 2].map(function (c) {
                var local = sandbox.acmRotate([c === 0 ? 1 : 0, c === 1 ? 1 : 0, c === 2 ? 1 : 0], rot[0], rot[1], rot[2]);
                return [0, 1, 2].map(function (r) { return cards[i].frame[0][r] * local[0] + cards[i].frame[1][r] * local[1] + cards[i].frame[2][r] * local[2]; });
            });
            for (var a = 0; a < 3; a++) for (var b = 0; b < 3; b++) close(frame[a][b], expected[a][b], label + " orientation", 1e-6);
        } else {
            close(evaluateExpression(expressions["ADBE Rotate Z"], preset.mode, preset.shape, preset.values, 0), cards[i].angle, label + " rotation", 1e-6);
        }
    }
});

if (failures.length) {
    failures.slice(0, 40).forEach(function (line) { console.log("FAIL " + line); });
    console.log("AutoCarousel panel state: " + failures.length + " failed.");
    process.exit(1);
}
console.log("AutoCarousel panel state: all checks passed.");
