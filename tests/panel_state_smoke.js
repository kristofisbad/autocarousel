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
vm.runInNewContext(["js/carouselMath.js", "js/carouselSchema.js", "js/presets.js", "js/preview.js", "js/panelState.js", "jsx/RigStack.jsx", "jsx/CarouselShared.jsx", "jsx/Carousel3D.jsx", "jsx/Carousel2D.jsx"].map(read).join("\n"), sandbox);
var State = sandbox.AutoCarouselPanelState;
var Preview = sandbox.AutoCarouselPreview;

// Create and Manage states.
var create = State.derive({carousels: [], mode: "2D", shape: "sphere", usable: 3});
check(create.view === "create" && create.shape === "linear" && create.countText === "3 usable cards" && create.previewCount === 4, "2D falls back from Sphere and counts cards");
check(State.derive({mode: "3D", shape: "sphere", usable: 1}).countText === "1 usable card", "Singular card count");
check(State.derive({mode: "3D", usable: 40}).previewCount === 12, "Preview card count is capped");
var manage = State.derive({carousels: [{id: "ac_1", mode: "2D", healthy: true}], selectedId: "ac_1"});
check(manage.view === "manage" && manage.showOrder && manage.linkedText === "", "2D Manage shows Order and hides Linked at 0");
check(!State.derive({carousels: [{id: "ac_1", mode: "3D", healthy: true}], selectedId: "ac_1"}).showOrder, "3D Manage hides Order");
check(State.derive({carousels: [{id: "ac_1", mode: "3D", healthy: true, proxRigCards: 1}], selectedId: "ac_1"}).linkedText === "Linked: ProxRig reaction on 1 card.", "Linked hint singular");
check(State.derive({carousels: [{id: "ac_1", mode: "3D", healthy: true, proxRigCards: 4}], selectedId: "ac_1"}).linkedText === "Linked: ProxRig reaction on 4 cards.", "Linked hint plural");
check(State.shapesFor("3D").map(function (s) { return s.name; }).join() === "Line,Ellipse,Path,Sphere", "3D shapes");
check(State.shapesFor("2D").map(function (s) { return s.name; }).join() === "Line,Ellipse,Path", "2D shapes");
check(State.presetsFor(sandbox.AC_PRESETS, "3D", "linear").map(function (p) { return p.name; }).join() === "Default,Slider,Flow,Stack,Scatter,Cover Flow,Card Deck", "3D Line presets");
check(State.presetsFor(sandbox.AC_PRESETS, "3D", "ellipse").map(function (p) { return p.name; }).join() === "Default,Ring,Arc,Helix", "3D Ellipse presets");
check(State.presetsFor(sandbox.AC_PRESETS, "2D", "ellipse").map(function (p) { return p.name; }).join() === "Default,Collage,Fan", "2D Ellipse presets");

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
// (controller transform as Create sets it, measured from the comp center;
// no parent; default camera at the preview eye).
function evaluateExpression(expression, mode, shape, values, transform, layerValue) {
    var index = sandbox.acSchemaIndex(mode, shape);
    var schema = sandbox.acSchema(mode, shape);
    var params = {};
    schema.forEach(function (param, i) {
        if (!param.key || param.type === "layer") return;
        var value = values[param.key] !== undefined ? values[param.key] : param["default"];
        params[i + 1] = value;
    });
    var marker = sandbox.acControllerMarker("ac_match");
    // Through the host's own JSON, as payloads arrive (arrays are per context).
    var t = sandbox.acCleanTransform(mode, transform ? vm.runInContext("JSON", sandbox).parse(JSON.stringify(transform)) : undefined);
    var r = mode === "3D" ? t.rotation : [0, 0, t.rotation];
    function rotateScale(v, k) { var q = sandbox.acmRotate([v[0], v[1], v.length > 2 ? v[2] : 0], r[0], r[1], r[2]); return [q[0] * k, q[1] * k, q[2] * k]; }
    var ctrl = {
        index: 1, width: 1920, height: 1080,
        marker: {numKeys: 1, key: function () { return {comment: "", parameters: {AutoCarousel: marker}}; }},
        effect: function () { return function (i) { return {value: params[i]}; }; },
        transform: {opacity: {value: 100}},
        toWorld: function (p) { var q = rotateScale(p, t.scale / 100); return [q[0] + t.position[0], q[1] + t.position[1], q[2] + (t.position[2] || 0)]; },
        // Measured in AE 2026: toWorldVec scales by the inverse of Scale.
        toWorldVec: function (v) { return rotateScale(v, t.scale ? 100 / t.scale : 0); }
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
    {mode: "3D", shape: "linear", name: "One-sided", values: {spacing: -60, sides: 2, otherZ: 300, range: 3, otherOpacity: 50, frontCard: 0.3, randPos: 50, randScale: 20, randRot: 18}},
    {mode: "2D", shape: "linear", name: "One-sided", values: {spacing: 50, sides: 2, otherScale: 80, frontCard: 1.7, randScale: 35}},
    {mode: "2D", shape: "ellipse", name: "Fan", values: {width: 1500, height: -900, arc: 100, autoOrient: 2, randScale: 10, frontCard: 0.5}},
    {mode: "3D", shape: "ellipse", name: "Far", values: {width: 1500, depth: -900, autoOrient: 4, randPos: 40, randRot: 30, frontCard: -0.25}},
    {mode: "3D", shape: "sphere", name: "Tumble", values: {radius: 400, randScale: 40, randRot: 40}},
    {mode: "3D", shape: "linear", name: "Vertical moved", values: {spacing: 120, direction: 2, autoOrient: 3, otherRot: 30}, transform: {position: [100, -50, 300], rotation: [-20, 35, 10], scale: 70}},
    {mode: "2D", shape: "linear", name: "Vertical turned", values: {spacing: -90, direction: 2, autoOrient: 2, otherRot: 15}, transform: {position: [-200, 80], rotation: 25, scale: 130}}
]);
looks.forEach(function (preset) {
    if (preset.shape === "path") return;
    var count = 7;
    var cards = Preview.cards(preset.mode, preset.shape, preset.values, count, preset.transform);
    for (var i = 0; i < count; i++) {
        var label = preset.mode + " " + preset.shape + " " + preset.name + " card " + i;
        var expressions = sandbox.acBuildCardExpressions(preset.mode, preset.shape, "ac_match", i, count, Preview.cardSeed(i), 1);
        var position = evaluateExpression(expressions["ADBE Position"], preset.mode, preset.shape, preset.values, preset.transform, [0, 0, 0]);
        close(position[0], cards[i].center[0], label + " X");
        close(position[1], cards[i].center[1], label + " Y");
        var opacity = evaluateExpression(expressions["ADBE Opacity"], preset.mode, preset.shape, preset.values, preset.transform, 100);
        close(opacity / 100, cards[i].opacity, label + " opacity");
        var scale = evaluateExpression(expressions["ADBE Scale"], preset.mode, preset.shape, preset.values, preset.transform, [100, 100, 100]);
        close(scale[0] / 100, cards[i].scale, label + " scale");
        if (preset.mode === "3D") {
            close(position[2], cards[i].center[2], label + " Z");
            // Orientation carries the card rotation: frame * Rx * Ry * Rz.
            positionValue = position;
            var frame = frameFromEuler(evaluateExpression(expressions["ADBE Orientation"], preset.mode, preset.shape, preset.values, preset.transform, [0, 0, 0]));
            var rot = cards[i].rotation;
            var expected = [0, 1, 2].map(function (c) {
                var local = sandbox.acmRotate([c === 0 ? 1 : 0, c === 1 ? 1 : 0, c === 2 ? 1 : 0], rot[0], rot[1], rot[2]);
                return [0, 1, 2].map(function (r) { return cards[i].frame[0][r] * local[0] + cards[i].frame[1][r] * local[1] + cards[i].frame[2][r] * local[2]; });
            });
            for (var a = 0; a < 3; a++) for (var b = 0; b < 3; b++) close(frame[a][b], expected[a][b], label + " orientation", 1e-6);
        } else {
            close(evaluateExpression(expressions["ADBE Rotate Z"], preset.mode, preset.shape, preset.values, preset.transform, 0), cards[i].angle, label + " rotation", 1e-6);
        }
    }
});

// Flow, Stack, Cover Flow, and Card Deck: casts rays from the eye through one card step.
// Two cards that swap order between rays cut through each other.
var ZOOM = 2666.67;
function cardAxes(card) {
    return [[1, 0, 0], [0, 1, 0]].map(function (axis) {
        var q = sandbox.acmRotate(axis, card.rotation[0], card.rotation[1], card.rotation[2]);
        return [0, 1, 2].map(function (k) { return card.frame[0][k] * q[0] + card.frame[1][k] * q[1] + card.frame[2][k] * q[2]; });
    });
}
function rayHit(card, half, ray) {
    var eye = [0, 0, -ZOOM];
    var t = sandbox.acmDot(sandbox.acmSub(card.center, eye), card.normal) / sandbox.acmDot(ray, card.normal);
    var p = sandbox.acmSub(sandbox.acmAdd(eye, sandbox.acmMul(ray, t)), card.center);
    return Math.abs(sandbox.acmDot(p, card.axes[0])) <= half[0] && Math.abs(sandbox.acmDot(p, card.axes[1])) <= half[1] ? t : null;
}
["Flow", "Stack", "Cover Flow", "Card Deck"].forEach(function (name) {
    var preset = sandbox.AC_PRESETS.filter(function (p) { return p.name === name; })[0];
    [[5, [210, 130]], [9, [210, 130]], [9, [130, 210]]].forEach(function (setup) {
        for (var step = 0; step <= 10; step++) {
            var values = {frontCard: step / 10};
            Object.keys(preset.values).forEach(function (key) { values[key] = preset.values[key]; });
            var label = name + " " + setup[0] + " cards " + setup[1].join("x") + " at " + step / 10;
            var cards = Preview.cards("3D", "linear", values, setup[0], preset.transform).filter(function (card) { return card.opacity > 0.02; });
            cards.forEach(function (card) { card.axes = cardAxes(card); card.normal = sandbox.acmCross(card.axes[0], card.axes[1]); });
            var order = {};
            var cut = {};
            var outside = false;
            // One ray every 32 px, two rows and columns past a 1920x1080 frame.
            for (var x = -1024; x <= 1024; x += 32) for (var y = -608; y <= 608; y += 32) {
                var hits = [];
                cards.forEach(function (card) { var t = rayHit(card, setup[1], [x / ZOOM, y / ZOOM, 1]); if (t !== null) hits.push([t, card.index]); });
                if (hits.length && (Math.abs(x) > 960 || Math.abs(y) > 540)) outside = true;
                hits.sort(function (a, b) { return a[0] - b[0]; });
                if ((step === 0 || step === 10) && hits.length && x === 0 && y === 0) check(hits[0][1] === step / 10, label + ": front card is not on top");
                for (var a = 0; a < hits.length; a++) for (var b = a + 1; b < hits.length; b++) {
                    order[hits[a][1] + ">" + hits[b][1]] = true;
                    if (order[hits[b][1] + ">" + hits[a][1]]) cut[hits[b][1] + "/" + hits[a][1]] = true;
                }
            }
            check(!Object.keys(cut).length, label + ": cards cut through each other: " + Object.keys(cut).join(" "));
            check(!outside, label + ": a card leaves the frame");
        }
    });
});
// The deck's front card slides left, in front of the next one.
(function () {
    var deck = sandbox.AC_PRESETS.filter(function (p) { return p.name === "Card Deck"; })[0];
    var values = {frontCard: 0.25};
    Object.keys(deck.values).forEach(function (key) { values[key] = deck.values[key]; });
    var cards = Preview.cards("3D", "linear", values, 9, deck.transform);
    check(cards[0].center[0] < -80 && Math.abs(cards[1].center[0]) < 1 && cards[0].center[2] < cards[1].center[2] - 100, "Card Deck front card does not slide away in front");
}());

if (failures.length) {
    failures.slice(0, 40).forEach(function (line) { console.log("FAIL " + line); });
    console.log("AutoCarousel panel state: " + failures.length + " failed.");
    process.exit(1);
}
console.log("AutoCarousel panel state: all checks passed.");
