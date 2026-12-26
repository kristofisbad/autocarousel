// AutoCarousel v11 Node checks: math, schema, effect files, ownership,
// payload validation, presets, and ES3 syntax. Prints one line per failure.
var fs = require("fs");
var path = require("path");
var vm = require("vm");
var childProcess = require("child_process");

var root = path.join(__dirname, "..");
function read(relativePath) { return fs.readFileSync(path.join(root, relativePath), "utf8"); }
var failures = [];
function check(condition, message) { if (!condition) failures.push(message); }
function close(a, b, message, tolerance) { check(Math.abs(a - b) < (tolerance || 1e-6), message + ": " + a + " != " + b); }

var math = read("AutoCarousel-CEP/js/carouselMath.js");
var schemaSource = read("AutoCarousel-CEP/js/carouselSchema.js");
var presetsSource = read("AutoCarousel-CEP/js/presets.js");
var rigStack = read("AutoCarousel-CEP/jsx/RigStack.jsx");
var shared = read("AutoCarousel-CEP/jsx/CarouselShared.jsx");
var threeD = read("AutoCarousel-CEP/jsx/Carousel3D.jsx");
var twoD = read("AutoCarousel-CEP/jsx/Carousel2D.jsx");
var host = read("AutoCarousel-CEP/jsx/hostscript.jsx");
var manifest = read("AutoCarousel-CEP/CSXS/manifest.xml");

function Folder() { this.exists = false; }
function File() { this.exists = false; }
function MarkerValue(comment) {
    this.comment = comment;
    this._params = {};
}
MarkerValue.prototype.setParameters = function (params) {
    this._params = {};
    for (var k in params) if (Object.prototype.hasOwnProperty.call(params, k)) this._params[k] = String(params[k]);
};
MarkerValue.prototype.getParameters = function () {
    var copy = {};
    for (var k in this._params) if (Object.prototype.hasOwnProperty.call(this._params, k)) copy[k] = this._params[k];
    return copy;
};
var sandbox = {app: {project: null, beginUndoGroup: function () {}, endUndoGroup: function () {}}, CompItem: function () {}, MarkerValue: MarkerValue, File: File, Folder: Folder};
sandbox.$ = {global: sandbox, fileName: ""};
vm.runInNewContext([math, schemaSource, presetsSource, rigStack, shared, threeD, twoD, host].join("\n"), sandbox);
var s = sandbox;

// Ownership is v11 only.
check(s.AC_VERSION === 11 && s.AC_META_PREFIX === "AC11|", "Host is not v11");
check(s.acExpressionTag("ac_test") === "// AutoCarousel:v11:id=ac_test", "Expression tag changed");
var token = s.acBuildManagedComment("ac_safe", "3D", "ellipse", "Card", {slot: "2", seed: "12345", original3D: "0"});
var comment = "User note. " + token + " Keep me.";
var info = s.acReadMetadata(comment);
check(info.valid && info.data.id === "ac_safe" && info.data.shape === "ellipse" && info.data.slot === "2", "v11 metadata did not round-trip");
check(s.acRemoveMetadata(comment, "ac_safe") === "User note. Keep me.", "Metadata removal changed user text");
check(!s.acReadMetadata("AC9|id=ac_old|mode=3D|layout=ring|role=Controller|sum=1|END").present, "v9 metadata was read as v11");
check(!s.acReadMetadata("AC10|id=ac_old|mode=3D|shape=ellipse|role=Controller|sum=1|END").present, "v10 metadata was read as v11");
check(!s.acReadMetadata(s.acBuildManagedComment("ac_x", "2D", "sphere", "Controller")).valid, "2D Sphere metadata was accepted");
check(!s.acIsOwnedExpression("// AutoCarousel:v9:id=old\nvalue;", "old"), "v9 expression was adopted");
check(!s.acIsOwnedExpression("// AutoCarousel:v10:id=old\nvalue;", "old"), "v10 expression was adopted");
check(!s.acIsOwnedExpression("// RigStack:v1\nvar rigStackValue = value;\n// AutoCarousel:v10:id=old begin\nrigStackValue = (function (value) {\nreturn value;\n})(rigStackValue);\n// AutoCarousel:v10 end\nrigStackValue;", "old"), "v10 RigStack expression was adopted");

// Controller marker: empty comment + parameters, with 11.0/11.1 comment fallback.
(function () {
    function makeMarkerLayer() {
        var keys = [];
        var prop = {
            get numKeys() { return keys.length; },
            setValueAtTime: function (t, mv) { keys.push({time: t, value: mv}); },
            keyValue: function (i) { return keys[i - 1].value; },
            removeKey: function (i) { keys.splice(i - 1, 1); }
        };
        return {
            keys: keys,
            property: function (name) { return name === "ADBE Marker" ? prop : null; }
        };
    }
    var layer = makeMarkerLayer();
    s.acSetControllerMarker(layer, "ac_mark");
    check(layer.keys.length === 1, "acSetControllerMarker did not write a marker");
    check(layer.keys[0].value.comment === "", "Controller marker comment is not empty");
    check(layer.keys[0].value.getParameters().AutoCarousel === "AC11:ac_mark:Controller", "Controller marker parameters missing AutoCarousel ID");
    check(s.acHasControllerMarker(layer, "ac_mark"), "acHasControllerMarker did not match parameter marker");
    check(!s.acHasControllerMarker(layer, "ac_other"), "acHasControllerMarker matched wrong ID");
    s.acClearControllerMarker(layer, "ac_mark");
    check(layer.keys.length === 0, "acClearControllerMarker did not remove parameter marker");

    // Legacy 11.0/11.1 comment marker.
    var legacy = makeMarkerLayer();
    legacy.property("ADBE Marker").setValueAtTime(0, new MarkerValue("AC11:ac_mark:Controller"));
    check(s.acHasControllerMarker(legacy, "ac_mark"), "acHasControllerMarker did not match 11.0/11.1 comment marker");
    s.acClearControllerMarker(legacy, "ac_mark");
    check(legacy.keys.length === 0, "acClearControllerMarker did not remove 11.0/11.1 comment marker");

    // Expression lookup accepts parameter form, 11.0/11.1 comment form, and missing parameters.
    var lookup = s.acBuildControllerLookup("ac_expr", 2);
    function runLookup(layers) {
        var ctx = {
            thisComp: {
                numLayers: layers.length,
                layer: function (i) { return layers[i - 1]; }
            },
            Error: Error
        };
        return vm.runInNewContext(lookup + "\nctrl;", ctx);
    }
    var other = {id: "other", marker: {numKeys: 1, key: function () { return {comment: "", parameters: {}}; }}};
    var paramCtrl = {id: "param", marker: {numKeys: 1, key: function () { return {comment: "", parameters: {AutoCarousel: "AC11:ac_expr:Controller"}}; }}};
    var legacyCtrl = {id: "legacy", marker: {numKeys: 1, key: function () { return {comment: "AC11:ac_expr:Controller", parameters: {}}; }}};
    var noParamsCtrl = {id: "noparams", marker: {numKeys: 1, key: function () { return {comment: "AC11:ac_expr:Controller"}; }}};
    check(runLookup([other, paramCtrl]).id === "param", "Expression lookup failed for parameter marker");
    check(runLookup([legacyCtrl, other]).id === "legacy", "Expression lookup failed for 11.0/11.1 comment marker");
    check(runLookup([noParamsCtrl, other]).id === "noparams", "Expression lookup failed when marker.parameters is undefined");
}());

// RigStack v1 & ProxRig v10 sharing.
var proxRigPath = path.join(root, "..", "proxrig", "ProxRig.jsx");
if (fs.existsSync(proxRigPath)) {
    var proxSource = fs.readFileSync(proxRigPath, "utf8");
    var startTag = "// ---- RigStack v1 (shared with AutoCarousel) ----";
    var endTag = "// ---- end of RigStack v1 ----";
    var pStart = proxSource.indexOf(startTag);
    var pEnd = proxSource.indexOf(endTag);
    var rStart = rigStack.indexOf(startTag);
    var rEnd = rigStack.indexOf(endTag);
    check(pStart !== -1 && pEnd !== -1 && rStart !== -1 && rEnd !== -1 &&
        proxSource.substring(pStart, pEnd + endTag.length) === rigStack.substring(rStart, rEnd + endTag.length),
        "RigStack.jsx is not byte-identical to ProxRig.jsx");
} else {
    console.log("Note: ../proxrig/ProxRig.jsx not found; skipped byte-identical RigStack check.");
}
var proxBlock = "// ProxRig:v10:pr_1:scale begin\nrigStackValue = (function (value) {\nreturn [value[0] * 1.2, value[1] * 1.2];\n})(rigStackValue);\n// ProxRig:v10 end";
var proxOnlyExpr = s.rigStackWith("", proxBlock);
check(s.rigStackParse(proxOnlyExpr) !== null && s.acIsProxRigOnlyStack(proxOnlyExpr), "ProxRig-only RigStack was not accepted");
var acExpr = s.acBuildCardExpressions("2D", "linear", "ac_share", 0, 4, 12345, 1)["ADBE Scale"];
var propStub = {canSetExpression: true, expression: proxOnlyExpr, expressionEnabled: false, expressionError: ""};
s.acSetOwnedExpression(propStub, acExpr, "Card 1", "ac_share");
var combinedParsed = s.rigStackParse(propStub.expression);
check(combinedParsed && combinedParsed.blocks.length === 2 &&
    combinedParsed.blocks[0].owner === "AutoCarousel" && combinedParsed.blocks[1].owner === "ProxRig",
    "Create-side splice did not keep ProxRig after AutoCarousel");
check(s.acIsOwnedExpression(propStub.expression, "ac_share"), "Combined RigStack was not recognized as owned");
check(!s.acIsProxRigOnlyStack(propStub.expression), "Combined RigStack was misclassified as ProxRig-only");
var afterRemove = s.rigStackWithout(propStub.expression, "AutoCarousel");
var afterRemoveParsed = s.rigStackParse(afterRemove);
check(afterRemoveParsed && afterRemoveParsed.blocks.length === 1 && afterRemoveParsed.blocks[0].owner === "ProxRig",
    "Remove AutoCarousel did not keep ProxRig block");
check(s.rigStackWithout(acExpr, "AutoCarousel") === "", "Remove AutoCarousel alone did not clear expression");
["value * 2;", "// AutoCarousel:v10:id=old\nvalue;", "// RigStack:v1\nvar rigStackValue = value;\n// Foreign:v1 begin\n// Foreign:v1 end\nrigStackValue;"].forEach(function (badExpr) {
    var refused = false;
    try { s.acSetOwnedExpression({canSetExpression: true, expression: badExpr, expressionError: ""}, acExpr, "Bad", "ac_share"); } catch (e) { refused = true; }
    check(refused && !s.acIsProxRigOnlyStack(badExpr), "Foreign or v10 expression was not refused: " + badExpr);
});

// Shape math.
function shape(cfg, i, n, m) { return s.acmShape(cfg, i, n, m); }
close(s.acmSlot(0, 0, 6), 0, "Front card slot");
close(s.acmSlot(5, 0, 6), -1, "Slot wraps to the left");
close(s.acmSlot(3, 0, 6), -3, "Slot half-way wraps to the negative side");
close(s.acmSlot(2, 8.5, 6), -0.5, "Fractional motion keeps wrapping forever");
var line = shape({shape: "linear", spacing: 300}, 2, 6, 0);
close(line.p[0], 600, "Line spacing");
var ring = shape({shape: "ellipse", dim: "3D", width: 1000, depth: 600, arc: 360}, 0, 8, 0);
close(ring.p[2], -300, "3D Ellipse front card is nearest the viewer");
var ring2 = shape({shape: "ellipse", dim: "3D", width: 1000, depth: 600, arc: 360}, 2, 8, 0);
close(ring2.p[0], 500, "3D Ellipse quarter turn reaches the side");
var oval = shape({shape: "ellipse", dim: "2D", width: 800, height: 400, arc: 360}, 0, 4, 0);
close(oval.p[1], 200, "2D Ellipse front card is at the bottom");
var closed = shape({shape: "ellipse", dim: "2D", width: 800, height: 400, arc: 360}, 1, 4, 4);
var start = shape({shape: "ellipse", dim: "2D", width: 800, height: 400, arc: 360}, 1, 4, 0);
close(closed.p[0], start.p[0], "Ellipse loops after one turn");
for (var k = 0; k < 12; k++) {
    var sphere = shape({shape: "sphere", dim: "3D", radius: 300}, k, 12, 1.25);
    close(Math.sqrt(s.acmDot(sphere.p, sphere.p)), 300, "Sphere point " + k + " on the radius", 1e-6);
}
var table = s.acmPathTable([[0, 0], [100, 0], [100, 100], [0, 100]], [[0, 0], [0, 0], [0, 0], [0, 0]], [[0, 0], [0, 0], [0, 0], [0, 0]], true);
close(table.total, 400, "Closed path length");
close(s.acmPathAt(table, 450).p[0], 50, "Closed path wraps by arc length");
var open = s.acmPathTable([[0, 0], [100, 0]], [[0, 0], [0, 0]], [[0, 0], [0, 0]], false);
close(s.acmPathAt(open, 150).p[0], 150, "Open path continues straight past its end");
var curve = s.acmPathTable([[0, 0], [100, 0]], [[0, 0], [0, -60]], [[0, 60], [0, 0]], false);
check(curve.total > 100, "Bezier tangents bend the path");
close(s.acmWeight(0.5, 1), 0.5, "Other Cards weight");
close(s.acmEdgeFade(3.5, 7, true), 0, "An open shape hides the card at the wrap");
close(s.acmEdgeFade(3.25, 7, true), 0.5, "An open shape fades the card before the wrap");
close(s.acmEdgeFade(3, 7, true), 1, "An open shape keeps the other cards");
close(s.acmEdgeFade(3.5, 7, false), 1, "A closed shape never fades");
close(s.acmWeight(3, 1), 1, "Other Cards weight clamps");
// Spread Behind: every Line card behind the front card; the front card leaves
// forward and fades before it wraps to the back, where it fades in.
for (var c1 = 0; c1 < 7; c1++) close(s.acmSlot(c1, 0, 7, true), c1, "One-sided slot " + c1);
close(s.acmSlot(0, 0.4, 7, true), -0.4, "One-sided front card leaves forward");
close(s.acmSlot(0, 0.6, 7, true), 6.4, "One-sided front card wraps to the back");
close(s.acmEdgeFade(-0.5, 7, true, true), 0, "One-sided hides the leaving card at the wrap");
close(s.acmEdgeFade(6.5, 7, true, true), 0, "One-sided hides the card arriving at the back");
close(s.acmEdgeFade(0, 7, true, true) + s.acmEdgeFade(6, 7, true, true), 2, "One-sided keeps the front and the last card");
var oneSided = shape({shape: "linear", spacing: -40, sides: 2}, 3, 7, 0);
check(oneSided.p[0] === -120 && oneSided.side === 1, "Spread Behind places Line cards on one side");
var vertical = shape({shape: "linear", spacing: -40, direction: 2}, 2, 7, 0);
check(vertical.p[0] === 0 && vertical.p[1] === -80 && vertical.t[1] === 1, "Direction Vertical runs the Line along Y");
// Negative Height/Depth flips the Ellipse bulge (same as old Front Top/Far).
var top = shape({shape: "ellipse", dim: "2D", width: 800, height: -400, arc: 90}, 0, 5, 0);
var topSide = shape({shape: "ellipse", dim: "2D", width: 800, height: -400, arc: 90}, 1, 5, 0);
check(top.p[1] === -200 && topSide.p[1] > top.p[1] && topSide.p[0] > 0, "Negative Height bows the arc upward");
check(topSide.t[1] > 0, "Negative Height turns the right cards clockwise along the path");
close(shape({shape: "ellipse", dim: "3D", width: 1000, depth: -600, arc: 360}, 0, 8, 0).p[2], 300, "3D Ellipse negative Depth puts the front card farthest away");
// Helix: Rise and Outward (orient 5).
var flatRing = shape({shape: "ellipse", dim: "3D", width: 1000, depth: 600, arc: 360}, 2, 8, 0.5);
var flatZero = shape({shape: "ellipse", dim: "3D", width: 1000, depth: 600, arc: 360, rise: 0}, 2, 8, 0.5);
check(JSON.stringify(flatZero.p) === JSON.stringify(flatRing.p) && JSON.stringify(flatZero.t) === JSON.stringify(flatRing.t), "Rise 0 does not reproduce old p and t");
var flatArc0 = shape({shape: "ellipse", dim: "3D", width: 1000, depth: 600, arc: 0}, 2, 8, 0.5);
var flatArc0Rise0 = shape({shape: "ellipse", dim: "3D", width: 1000, depth: 600, arc: 0, rise: 0}, 2, 8, 0.5);
check(JSON.stringify(flatArc0Rise0.p) === JSON.stringify(flatArc0.p) && JSON.stringify(flatArc0Rise0.t) === JSON.stringify(flatArc0.t), "Rise 0 arc 0 does not reproduce old p and t");
var helix = shape({shape: "ellipse", dim: "3D", width: 1000, depth: 600, arc: 360, rise: 70}, 2, 8, 0.5);
close(helix.p[0], flatRing.p[0], "Rise changed X");
close(helix.p[1], 1.5 * 70, "Rise puts card s at y = s*rise");
close(helix.p[2], flatRing.p[2], "Rise changed Z");
var helixK = 360 / 8 * Math.PI / 180;
var helixAngle = 1.5 * helixK;
var expectedHelixT = s.acmNorm([Math.cos(helixAngle) * 500 * helixK, 70, Math.sin(helixAngle) * 300 * helixK]);
for (var ti = 0; ti < 3; ti++) close(helix.t[ti], expectedHelixT[ti], "Helix tangent component " + ti);
close(helix.r[1], 0, "Helix radial is horizontal");
var zeroRad = shape({shape: "ellipse", dim: "3D", width: 0, depth: 0, arc: 360, rise: 70}, 2, 8, 0);
close(s.acmDot(zeroRad.r, zeroRad.r), 1, "Zero-width/depth ellipse still gives a unit radial");
var outFrame = s.acmFrame(5, helix.p, helix.t, helix.r);
var normR = s.acmNorm(helix.r);
for (var oi = 0; oi < 3; oi++) close(outFrame[0][oi], normR[oi], "Orient 5 X is normalized radial " + oi);
for (var oa = 0; oa < 3; oa++) {
    close(s.acmDot(outFrame[oa], outFrame[oa]), 1, "Orient 5 axis " + oa + " unit");
    close(s.acmDot(outFrame[oa], outFrame[(oa + 1) % 3]), 0, "Orient 5 axes orthogonal " + oa);
}
var centerRising = s.acmFrame(4, helix.p, helix.t, helix.r);
close(centerRising[2][1], 0, "Orient 4 with rising card uses horizontal radial");
// Random Scale stays within its amount and repeats per seed.
var scales = [];
for (var rs = 0; rs < 50; rs++) scales.push(s.acmRandomScale(3, 10000 + rs * 7919, 30));
check(Math.min.apply(null, scales) >= 0.7 && Math.max.apply(null, scales) <= 1.3 && Math.max.apply(null, scales) - Math.min.apply(null, scales) > 0.3, "Random Scale is not spread within its amount");
close(s.acmRandomScale(3, 10000, 0), 1, "Random Scale 0 keeps the size");
check(s.acmRandomScale(1, 1, 100) >= 0, "Random Scale never goes negative");
check(s.acmRandom(1, 12345, 1) === s.acmRandom(1, 12345, 1) && s.acmRandom(1, 12345, 1) !== s.acmRandom(2, 12345, 1), "Random is not repeatable per seed");

// Orientation: AE applies Rx * Ry * Rz (measured in AE 2026); Euler inverts it.
var worst = 0;
for (var r = 0; r < 300; r++) {
    var angles = [(r * 37) % 360 - 180, (r * 53) % 170 - 85, (r * 71) % 360 - 180];
    var frame = [s.acmRotate([1, 0, 0], angles[0], angles[1], angles[2]), s.acmRotate([0, 1, 0], angles[0], angles[1], angles[2]), s.acmRotate([0, 0, 1], angles[0], angles[1], angles[2])];
    var back = s.acmEuler(frame);
    var again = s.acmRotate([0.3, -0.7, 0.2], back[0], back[1], back[2]);
    var expected = s.acmRotate([0.3, -0.7, 0.2], angles[0], angles[1], angles[2]);
    for (var d = 0; d < 3; d++) worst = Math.max(worst, Math.abs(again[d] - expected[d]));
}
check(worst < 1e-9, "Euler does not invert the AE rotation order");
var aeProbe = s.acmRotate([1, 0, 0], 30, 40, 50);
close(aeProbe[1], 0.87, "Rotation order matches AE's Orientation", 0.001);
var away = s.acmFaceEye([[1, 0, 0], [0, 1, 0], [0, 0, -1]], [0, 0, 0], [0, 0, -1000]);
check(away[2][2] === 1 && away[0][0] === -1 && away[1][1] === 1, "A card facing away is not turned to the viewer");

// Schema: order, names, and indices the expressions use.
var expectedNames = {
    "3D linear": "Line|Spacing|Spread|Direction|-|Animation|Front Card|Speed|-|Cards|Facing|-|Other Cards|Scale|Opacity|Y Rotation|Z Position|Falloff|-|Random|Position|Scale|Rotation|Seed|-",
    "3D ellipse": "Ellipse|Width|Depth|Arc|Rise|-|Animation|Front Card|Speed|-|Cards|Facing|-|Other Cards|Scale|Opacity|Y Rotation|Z Position|Falloff|-|Random|Position|Scale|Rotation|Seed|-",
    "3D path": "Path|Path|Spacing|-|Animation|Front Card|Speed|-|Cards|Facing|-|Other Cards|Scale|Opacity|Y Rotation|Z Position|Falloff|-|Random|Position|Scale|Rotation|Seed|-",
    "3D sphere": "Sphere|Radius|-|Animation|Front Card|Speed|-|Cards|Facing|-|Other Cards|Scale|Opacity|Y Rotation|Z Position|Falloff|-|Random|Position|Scale|Rotation|Seed|-",
    "2D linear": "Line|Spacing|Spread|Direction|-|Animation|Front Card|Speed|-|Cards|Facing|-|Other Cards|Scale|Opacity|Rotation|Falloff|-|Random|Position|Scale|Rotation|Seed|-",
    "2D ellipse": "Ellipse|Width|Height|Arc|-|Animation|Front Card|Speed|-|Cards|Facing|-|Other Cards|Scale|Opacity|Rotation|Falloff|-|Random|Position|Scale|Rotation|Seed|-",
    "2D path": "Path|Path|Spacing|-|Animation|Front Card|Speed|-|Cards|Facing|-|Other Cards|Scale|Opacity|Rotation|Falloff|-|Random|Position|Scale|Rotation|Seed|-"
};
check(s.AC_ORIENT_3D.join(",") === "Off,Camera,Path,Center,Outward", "3D Facing options drifted: " + s.AC_ORIENT_3D.join(","));
check(s.acEffectMatchName("3D", "ellipse") === "Pseudo/AC10r5 3D Ellipse", "Effect match name is not AC10r5");
Object.keys(expectedNames).forEach(function (key) {
    var parts = key.split(" ");
    var names = s.acSchema(parts[0], parts[1]).map(function (p) { return p.type === "groupEnd" ? "-" : p.name; }).join("|");
    check(names === expectedNames[key] || (expectedNames[key].split("|").length < 10 && names.indexOf(expectedNames[key]) === 0), "Schema drifted for " + key + ": " + names);
});
var threw = false;
try { s.acSchema("2D", "sphere"); } catch (error) { threw = true; }
check(threw, "2D Sphere schema exists");
["2D", "3D"].forEach(function (mode) {
    s.AC_SHAPES[mode].forEach(function (shapeName) {
        var index = s.acSchemaIndex(mode, shapeName);
        var schema = s.acSchema(mode, shapeName);
        Object.keys(index).forEach(function (key) { check(schema[index[key] - 1].key === key, "Index points at the wrong parameter: " + key); });
        check(s.acEffectMatchName(mode, shapeName).length + 5 < 40, "Effect match name too long for " + mode + " " + shapeName);
        var expressions = s.acBuildCardExpressions(mode, shapeName, "ac_expr", 1, 6, 12345, 1);
        Object.keys(expressions).forEach(function (matchName) {
            var expression = expressions[matchName];
            var parsedExpr = s.rigStackParse(expression);
            check(parsedExpr !== null && parsedExpr.blocks.length === 1 && parsedExpr.blocks[0].owner === "AutoCarousel", mode + " " + shapeName + " " + matchName + " is not a valid RigStack");
            check(s.acIsOwnedExpression(expression, "ac_expr"), "Expression lacks v11 ownership");
            check(expression.indexOf("keyValue(") === -1, mode + " " + shapeName + " " + matchName + " uses scripting-only keyValue(");
            check(expression.indexOf("marker.key") !== -1, "Expression does not find the controller by marker");
            check(expression.indexOf("parameters[\"AutoCarousel\"]") !== -1, "Expression does not check marker parameters");
            check(expression.indexOf(s.acCompactSource(s.acmSlot)) !== -1, "Expression does not embed the shared math");
            check(expression.length < 12 * 1024, mode + " " + shapeName + " " + matchName + " expression is too large: " + expression.length);
            check(!/effect\("(Spacing|Speed|Front Card)"\)/.test(expression), "Expression reads a parameter by name");
            try { new vm.Script("(function () { var value = 0;\n" + expression + "\n})"); } catch (error) { failures.push(mode + " " + shapeName + " " + matchName + " does not parse: " + error.message); }
        });
        check(Object.keys(expressions).length === 4, "Wrong number of owned expressions for " + mode);
        check(expressions["ADBE Position"].indexOf(s.acCompactSource(s.acmShape)) !== -1, "Position does not embed the shape math");
    });
});
var ellipse3dExpr = s.acBuildCardExpressions("3D", "ellipse", "ac_expr", 1, 6, 12345, 1);
check(ellipse3dExpr["ADBE Opacity"].indexOf("acv(" + s.acSchemaIndex("3D", "ellipse").rise + ") !== 0") !== -1, "3D Ellipse opacity does not reference the rise index");
// Merged Random uses one amount on all axes with the old channels (1,2,3 for Position; 6,7,4 for Rotation).
var linear3dExpr = s.acBuildCardExpressions("3D", "linear", "ac_expr", 1, 6, 12345, 1);
var linear2dExpr = s.acBuildCardExpressions("2D", "linear", "ac_expr", 1, 6, 12345, 1);
check(linear3dExpr["ADBE Position"].indexOf("acmRandom(rs, cs, 1)") !== -1 && linear3dExpr["ADBE Position"].indexOf("acmRandom(rs, cs, 2)") !== -1 && linear3dExpr["ADBE Position"].indexOf("acmRandom(rs, cs, 3)") !== -1, "3D Random Position does not use channels 1, 2, 3");
check(linear3dExpr["ADBE Orientation"].indexOf("[6, 7, 4]") !== -1, "3D Random Rotation does not use channels 6, 7, 4");
check(linear2dExpr["ADBE Position"].indexOf("acmRandom(rs, cs, 1)") !== -1 && linear2dExpr["ADBE Position"].indexOf("acmRandom(rs, cs, 2)") !== -1, "2D Random Position does not use channels 1, 2");
check(linear2dExpr["ADBE Rotate Z"].indexOf("acmRandom(acv(" + s.acSchemaIndex("2D", "linear").seed + "), cs, 4)") !== -1, "2D Random Rotation does not use channel 4");

// Effect files are generated from the schema and current.
try {
    childProcess.execFileSync(process.execPath, [path.join(root, "scripts", "build-ffx.js"), "--check"], {encoding: "utf8"});
} catch (error) { failures.push("Effect files are stale; run node scripts/build-ffx.js: " + String(error.stdout).trim()); }

// Payload validation.
// Payloads reach the host through its own parser, as in the panel bridge.
function payload(value) { return s.acParseJsonArgs(JSON.stringify(value)); }
var clean = s.acCleanValues("3D", "ellipse", payload({width: -5, arc: 999, autoOrient: 9, speed: "2"}));
check(clean.width === 0 && clean.arc === 360 && clean.autoOrient === 5 && clean.speed === 2, "Values are not clamped to the schema");
["{\"pathLayer\": 3}", "{\"unknown\": 1}", "{\"position\": [1, 2, 3]}", "{\"rotX\": 10}"].forEach(function (text) {
    var refused = false;
    try { s.acCleanValues("3D", text.indexOf("pathLayer") !== -1 ? "path" : "ellipse", s.acParseJsonArgs(text)); } catch (error) { refused = true; }
    check(refused, "Accepted invalid values " + text);
});
var transform = s.acCleanTransform("3D", payload({position: [1, 2, 3], rotation: [10, 20, 30], scale: -4}));
check(JSON.stringify(transform) === JSON.stringify({position: [1, 2, 3], rotation: [10, 20, 30], scale: 1}), "Controller transform is not cleaned: " + JSON.stringify(transform));
check(JSON.stringify(s.acCleanTransform("2D", undefined)) === JSON.stringify({position: [0, 0], rotation: 0, scale: 100}), "Missing controller transform has no defaults");
[["2D", {position: [1, 2, 3]}], ["2D", {rotation: [1, 2, 3]}], ["3D", {rotation: 5}], ["3D", {opacity: 50}]].forEach(function (entry) {
    var refused = false;
    try { s.acCleanTransform(entry[0], payload(entry[1])); } catch (error) { refused = true; }
    check(refused, "Accepted invalid " + entry[0] + " transform " + JSON.stringify(entry[1]));
});
var parsed = s.acParseJsonArgs('{"mode":"2D","values":{"speed":-1.5},"layerIds":[3,4]}');
check(parsed.mode === "2D" && parsed.values.speed === -1.5 && parsed.layerIds[1] === 4, "Bridge parser changed valid input");
var rejectedBridge = false;
try { s.acParseJsonArgs('{"__proto__":{"owned":true}}'); } catch (bridgeError) { rejectedBridge = true; }
check(rejectedBridge, "Bridge parser accepted a prototype key");
check(s.acReducedBakeIndexes([0, 1, 2], [5, 5, 5], 0.001).length === 1, "Static Bake samples were not collapsed");
(function () {
    function lerpAt(times, values, keys, time) {
        for (var k = 0; k < keys.length - 1; k++) {
            var t0 = times[keys[k]], t1 = times[keys[k + 1]];
            if (time >= t0 && time <= t1) {
                var amount = t1 === t0 ? 0 : (time - t0) / (t1 - t0);
                var a = values[keys[k]], b = values[keys[k + 1]];
                if (Array.isArray(a)) return a.map(function (v, d) { return v + (b[d] - v) * amount; });
                return a + (b - a) * amount;
            }
        }
        return values[keys[keys.length - 1]];
    }
    function reproduces(name, times, values, tolerance) {
        var keys = s.acReducedBakeIndexes(times, values, tolerance);
        check(keys.length > 2, name + " collapsed to " + keys.length + " keys");
        check(keys[0] === 0 && keys[keys.length - 1] === values.length - 1, name + " dropped an end key");
        for (var i = 0; i < values.length; i++) {
            check(s.acValueDistance(lerpAt(times, values, keys, times[i]), values[i]) <= tolerance + 1e-9, name + " sample " + i + " drifted");
        }
    }
    var times = [], arc = [], ease = [], line = [];
    for (var i = 0; i < 60; i++) {
        var u = i / 59, angle = Math.PI * u;
        times.push(i / 30);
        arc.push([960 + 450 * Math.cos(angle), 540 + 450 * Math.sin(angle)]);
        ease.push(100 * (u * u * (3 - 2 * u)));
        line.push([100 + 10 * i, 200 - 4 * i]);
    }
    // Arrays must come from the sandbox realm for the host's instanceof Array checks.
    arc = s.acParseJsonArgs(JSON.stringify({v: arc})).v;
    line = s.acParseJsonArgs(JSON.stringify({v: line})).v;
    reproduces("Arc Bake", times, arc, 0.5);
    reproduces("Ease Bake", times, ease, 0.1);
    check(s.acReducedBakeIndexes(times, line, 0.5).length === 2, "Straight Bake samples did not reduce to 2 keys");
    // A 10,000-sample hold with one late move: correct, strictly increasing
    // keys, and far from the quadratic cost of rechecking every extension.
    var holdTimes = [], hold = [];
    for (var h = 0; h < 10000; h++) {
        holdTimes.push(h / 30);
        hold.push(h < 9900 ? 5 : 5 + (h - 9900) * (h - 9900) * 0.01);
    }
    var fitCalls = 0, realFits = s.acBakeSegmentFits;
    s.acBakeSegmentFits = function () { fitCalls++; return realFits.apply(null, arguments); };
    var holdStarted = Date.now();
    var holdKeys = s.acReducedBakeIndexes(holdTimes, hold, 0.1);
    s.acBakeSegmentFits = realFits;
    check(Date.now() - holdStarted < 2000, "Long-hold Bake reduction took " + (Date.now() - holdStarted) + " ms");
    check(holdKeys[0] === 0 && holdKeys[holdKeys.length - 1] === 9999, "Long-hold Bake dropped an end key");
    for (var hk = 1; hk < holdKeys.length; hk++) check(holdKeys[hk] > holdKeys[hk - 1], "Long-hold Bake keys are not strictly increasing");
    for (var hs = 0; hs < hold.length; hs += 7) {
        check(Math.abs(lerpAt(holdTimes, hold, holdKeys, holdTimes[hs]) - hold[hs]) <= 0.1 + 1e-9, "Long-hold Bake sample " + hs + " drifted");
    }
})();

// Presets: valid keys and values, Default first per dimension and shape.
var seen = {};
s.AC_PRESETS.forEach(function (preset) {
    var key = preset.mode + " " + preset.shape;
    if (!seen[key]) check(preset.name === "Default", "Default is not first for " + key);
    seen[key] = true;
    try {
        var cleaned = s.acCleanValues(preset.mode, preset.shape, preset.values);
        Object.keys(preset.values).forEach(function (valueKey) {
            check(JSON.stringify(cleaned[valueKey]) === JSON.stringify(preset.values[valueKey]), "Preset " + key + " " + preset.name + " " + valueKey + " is out of range");
        });
        if (preset.transform) {
            var cleanTransform = s.acCleanTransform(preset.mode, preset.transform);
            Object.keys(preset.transform).forEach(function (transformKey) {
                check(JSON.stringify(cleanTransform[transformKey]) === JSON.stringify(preset.transform[transformKey]), "Preset " + key + " " + preset.name + " transform " + transformKey + " is out of range");
            });
        }
    } catch (error) { failures.push("Preset " + key + " " + preset.name + ": " + error.message); }
});
["2D linear", "2D ellipse", "2D path", "3D linear", "3D ellipse", "3D path", "3D sphere"].forEach(function (key) { check(seen[key], "No preset for " + key); });

// Host stays ES3; generated resources stay within the contract.
var prohibited = [/\blet\b/, /\bconst\b/, /=>/, /`/, /\.forEach\(/, /\.map\(/];
[["carouselMath.js", math], ["carouselSchema.js", schemaSource], ["presets.js", presetsSource], ["RigStack.jsx", rigStack], ["CarouselShared.jsx", shared], ["Carousel3D.jsx", threeD], ["Carousel2D.jsx", twoD], ["hostscript.jsx", host]].forEach(function (entry) {
    prohibited.forEach(function (pattern) { check(!pattern.test(entry[1]), "Prohibited ExtendScript syntax in " + entry[0] + ": " + pattern); });
});
var activeHost = rigStack + shared + threeD + twoD + host;
["addCamera(", "addSolid(", "addNull(", "addLight(", "PathCarousel", "AC9|", "AC10|"].forEach(function (needle) { check(activeHost.indexOf(needle) === -1, "Host contains " + needle); });
check(host.indexOf('//@include "../js/carouselMath.js"') !== -1 && host.indexOf('//@include "../js/carouselSchema.js"') !== -1, "Host does not include the shared math and schema");
check((shared.match(/acUndoBegin\(/g) || []).length === (shared.match(/acUndoEnd\(/g) || []).length &&
    (shared.match(/app\.beginUndoGroup\(/g) || []).length === 1 && (shared.match(/app\.endUndoGroup\(/g) || []).length === 1, "Undo groups are unbalanced");
// The shared undo depth: a group nested inside another (a Motion MCP batch)
// never reaches AE, and the depth returns to 0.
(function () {
    var events = [];
    var savedApp = sandbox.app;
    sandbox.app = {beginUndoGroup: function (n) { events.push("begin:" + n); }, endUndoGroup: function () { events.push("end"); }};
    sandbox.acUndoBegin("outer"); sandbox.acUndoBegin("inner"); sandbox.acUndoEnd(); sandbox.acUndoEnd();
    check(events.join(",") === "begin:outer,end", "A nested undo group reached AE: " + events.join(","));
    check(sandbox.__aeUndoDepth === 0, "The shared undo depth did not return to 0");
    sandbox.app = savedApp;
}());
check(/<Host Name="AEFT" Version="\[22\.0,/.test(manifest), "Manifest host range is not 22.0+");
(manifest.match(/<Icon Type="\w+">\.\/([^<]+)<\/Icon>/g) || []).forEach(function (entry) {
    var file = /\.\/([^<]+)</.exec(entry)[1];
    check(fs.existsSync(path.join(root, "AutoCarousel-CEP", file)), "Manifest icon missing: " + file);
});
check((manifest.match(/<Icon Type=/g) || []).length === 4, "Manifest does not list the four panel icons");
var bundleVersion = (/ExtensionBundleVersion="([\d.]+)"/.exec(manifest) || [])[1];
check(read("AutoCarousel-CEP/js/app.js").indexOf('var CURRENT_VERSION = "' + bundleVersion + '";') !== -1, "app.js CURRENT_VERSION differs from the manifest version " + bundleVersion);
["LICENSE.txt", "INSTALL.txt"].forEach(function (name) {
    var template = read("../release/" + name);
    (template.match(/\{\{\w+\}\}/g) || []).forEach(function (token) { check(/^\{\{(VERSION|YEAR|AUTHOR|SUPPORT_EMAIL|PRODUCT_URL)\}\}$/.test(token), name + " has an unknown placeholder " + token); });
});
var releaseInfo = JSON.parse(read("../release/release.json"));
check(["author", "supportEmail", "productUrl", "versionUrl"].every(function (key) { return typeof releaseInfo[key] === "string"; }), "release.json is missing a field");

// acCreateCarouselCore & acCreateCarousel: explicit cards, no selection read,
// no undo group, selection preservation, validation, and rollback on failure.
(function () {
    var undoEvents = [];
    var prevApp = s.app;
    var prevFile = s.File;
    var prevFolder = s.Folder;
    var prevFfxRoot = s.AC_FFX_ROOT;
    var ffxDir = path.join(root, "AutoCarousel-CEP", "ffx");

    function TestFolder(p) { this.fsName = p; this.exists = fs.existsSync(p); }
    function TestFile(p) { this.fsName = p; this.exists = fs.existsSync(p); }

    function makeProp(matchName, initialValue) {
        var val = initialValue;
        return {
            matchName: matchName,
            canSetExpression: true,
            expression: "",
            expressionEnabled: false,
            expressionError: "",
            numKeys: 0,
            setValue: function (v) { val = v; },
            valueAtTime: function () { return val; }
        };
    }

    function makeLayer(id, name, is3D) {
        var transformProps = {
            "ADBE Position": makeProp("ADBE Position", [0, 0, 0]),
            "ADBE Orientation": makeProp("ADBE Orientation", [0, 0, 0]),
            "ADBE Rotate X": makeProp("ADBE Rotate X", 0),
            "ADBE Rotate Y": makeProp("ADBE Rotate Y", 0),
            "ADBE Rotate Z": makeProp("ADBE Rotate Z", 0),
            "ADBE Scale": makeProp("ADBE Scale", [100, 100, 100]),
            "ADBE Opacity": makeProp("ADBE Opacity", 100)
        };
        var markerKeys = [];
        var markerProp = {
            get numKeys() { return markerKeys.length; },
            setValueAtTime: function (t, mv) { markerKeys.push({time: t, value: mv}); },
            keyValue: function (i) { return markerKeys[i - 1].value; },
            removeKey: function (i) { markerKeys.splice(i - 1, 1); }
        };
        var effects = [];
        var effectParade = {
            get numProperties() { return effects.length; },
            property: function (i) { return effects[i - 1]; }
        };
        var layer = {
            id: id,
            name: name,
            comment: "",
            locked: false,
            nullLayer: false,
            adjustmentLayer: false,
            matchName: "ADBE AV Layer",
            threeDLayer: !!is3D,
            selected: false,
            containingComp: null,
            index: 1,
            _removed: false,
            property: function (propName) {
                if (propName === "ADBE Transform Group") {
                    return {
                        property: function (m) {
                            if (m === "ADBE Orientation" && !layer.threeDLayer) return null;
                            return transformProps[m] || null;
                        }
                    };
                }
                if (propName === "ADBE Marker") return markerProp;
                if (propName === "ADBE Effect Parade") return effectParade;
                return null;
            },
            applyPreset: function (file) {
                var m = /Carousel (2D|3D) (Line|Ellipse|Path|Sphere)\.ffx$/.exec(file.fsName);
                if (!m) throw new Error("Unexpected ffx: " + file.fsName);
                var mode = m[1];
                var shapeMap = {Line: "linear", Ellipse: "ellipse", Path: "path", Sphere: "sphere"};
                var shape = shapeMap[m[2]];
                var schema = s.acSchema(mode, shape);
                var fxProps = [];
                for (var i = 0; i < schema.length; i++) fxProps.push(makeProp(schema[i].key || ("g" + i), schema[i]["default"] || 0));
                effects.push({
                    matchName: s.acEffectMatchName(mode, shape),
                    numProperties: schema.length + 1,
                    property: function (idx) { return fxProps[idx - 1]; }
                });
            },
            moveAfter: function () {},
            remove: function () {
                layer._removed = true;
                if (layer.containingComp) layer.containingComp._removeLayer(layer);
            }
        };
        return layer;
    }

    function makeComp(layers, allowSelectedLayersRead) {
        var comp = new s.CompItem();
        comp.width = 1920;
        comp.height = 1080;
        comp.time = 0;
        comp._layers = layers.slice();
        function reindex() {
            for (var i = 0; i < comp._layers.length; i++) {
                comp._layers[i].index = i + 1;
                comp._layers[i].containingComp = comp;
            }
        }
        reindex();
        comp._removeLayer = function (l) {
            var idx = comp._layers.indexOf(l);
            if (idx !== -1) { comp._layers.splice(idx, 1); reindex(); }
        };
        Object.defineProperty(comp, "numLayers", { get: function () { return comp._layers.length; } });
        comp.layer = function (i) { return comp._layers[i - 1]; };
        Object.defineProperty(comp, "selectedLayers", {
            get: function () {
                if (!allowSelectedLayersRead) throw new Error("selectedLayers was read by core");
                return comp._layers.filter(function (l) { return l.selected; });
            }
        });
        comp.layers = {
            addShape: function () {
                var ctrl = makeLayer(900 + comp._layers.length, "Shape Layer", false);
                comp._layers.unshift(ctrl);
                reindex();
                return ctrl;
            }
        };
        return comp;
    }

    s.Folder = TestFolder;
    s.File = TestFile;
    s.AC_FFX_ROOT = ffxDir;
    s.app = {
        project: { expressionEngine: "javascript-1.0", activeItem: null },
        beginUndoGroup: function (name) { undoEvents.push("begin:" + name); },
        endUndoGroup: function () { undoEvents.push("end"); }
    };

    function sbArray(items) {
        var a = vm.runInNewContext("[]", s);
        for (var i = 0; i < items.length; i++) a.push(items[i]);
        return a;
    }

    try {
        // 1. Core create (3D) with explicit cards, no selectedLayers read, no undo group, selection preserved.
        var cards = [makeLayer(1, "C1", false), makeLayer(2, "C2", false), makeLayer(3, "C3", false), makeLayer(4, "C4", false)];
        cards[0].selected = true;
        cards[2].selected = true;
        var comp = makeComp(cards, false);
        var coreRes = s.acCreateCarouselCore(comp, sbArray(cards), {mode: "3D", shape: "ellipse", values: {width: 800}});
        check(undoEvents.length === 0, "acCreateCarouselCore opened an undo group: " + undoEvents.join(","));
        check(coreRes && coreRes.controller && coreRes.cardLayers && coreRes.cardLayers.length === 4 && coreRes.cards === 4, "acCreateCarouselCore return shape mismatch");
        check(cards[0].selected === true && cards[1].selected === false && cards[2].selected === true && cards[3].selected === false && coreRes.controller.selected === false, "acCreateCarouselCore changed layer selection");
        check(cards.every(function (c) { return c.threeDLayer && s.acIsOwnedExpression(c.property("ADBE Transform Group").property("ADBE Position").expression, coreRes.id); }), "acCreateCarouselCore did not wire 3D cards");

        // 2. Core validation: <4 cards, locked, 3D in 2D mode, duplicate.
        var badCards = [makeLayer(10, "A", false), makeLayer(11, "B", false), makeLayer(12, "C", false)];
        var comp2 = makeComp(badCards, false);
        var threwMin = false;
        try { s.acCreateCarouselCore(comp2, sbArray(badCards), {mode: "3D", shape: "linear"}); } catch (e) { threwMin = true; }
        check(threwMin, "acCreateCarouselCore accepted < 4 cards");

        var cards2d = [makeLayer(20, "D1", false), makeLayer(21, "D2", true), makeLayer(22, "D3", false), makeLayer(23, "D4", false)];
        var comp2d = makeComp(cards2d, false);
        var threw3dIn2d = false;
        try { s.acCreateCarouselCore(comp2d, sbArray(cards2d), {mode: "2D", shape: "linear"}); } catch (e) { threw3dIn2d = true; }
        check(threw3dIn2d, "acCreateCarouselCore accepted 3D card in 2D mode");

        // 3. Core rollback on failure (expressionError on 3rd card).
        var rbCards = [makeLayer(30, "R1", false), makeLayer(31, "R2", false), makeLayer(32, "R3", false), makeLayer(33, "R4", false)];
        rbCards[1].selected = true;
        var scaleProp = rbCards[2].property("ADBE Transform Group").property("ADBE Scale");
        Object.defineProperty(scaleProp, "expressionError", { get: function () { return scaleProp.expression ? "syntax error" : ""; } });
        var compRb = makeComp(rbCards, false);
        var rbThrew = false;
        try { s.acCreateCarouselCore(compRb, sbArray(rbCards), {mode: "3D", shape: "linear"}); } catch (e) { rbThrew = true; }
        check(rbThrew, "acCreateCarouselCore did not rethrow on expression failure");
        check(compRb.numLayers === 4, "acCreateCarouselCore rollback did not remove controller");
        check(rbCards.every(function (c) {
            return c.comment === "" && c.threeDLayer === false && c.property("ADBE Transform Group").property("ADBE Position").expression === "";
        }), "acCreateCarouselCore rollback did not restore cards");
        check(rbCards[1].selected === true && rbCards[0].selected === false, "acCreateCarouselCore rollback changed selection");
        check(undoEvents.length === 0, "acCreateCarouselCore rollback touched undo group");

        // 4. Panel wrapper acCreateCarousel: reads selection, opens/closes undo group, selects controller.
        var wrapCards = [makeLayer(40, "W1", false), makeLayer(41, "W2", false), makeLayer(42, "W3", false), makeLayer(43, "W4", false)];
        wrapCards.forEach(function (c) { c.selected = true; });
        var compWrap = makeComp(wrapCards, true);
        s.app.project.activeItem = compWrap;
        var wrapRes = s.acCreateCarousel({mode: "2D", shape: "ellipse"});
        check(undoEvents.join(",") === "begin:AutoCarousel Create,end", "acCreateCarousel did not wrap in one undo group: " + undoEvents.join(","));
        check(wrapRes.controller === undefined && wrapRes.cardLayers === undefined && wrapRes.cards === 4, "acCreateCarousel return shape changed");
        check(compWrap.layer(1).selected === true && wrapCards.every(function (c) { return !c.selected; }), "acCreateCarousel did not select only controller");
    } finally {
        s.app = prevApp;
        s.File = prevFile;
        s.Folder = prevFolder;
        s.AC_FFX_ROOT = prevFfxRoot;
    }
}());

if (failures.length) {
    failures.forEach(function (line) { console.log("FAIL " + line); });
    console.log("AutoCarousel smoke: " + failures.length + " failed.");
    process.exit(1);
}
console.log("AutoCarousel smoke: all checks passed.");
