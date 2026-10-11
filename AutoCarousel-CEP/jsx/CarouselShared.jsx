// AutoCarousel v10 shared host code (ExtendScript ES3): ownership, metadata,
// the effect schema, and the rig lifecycle. Shapes and expressions live in
// Carousel3D.jsx and Carousel2D.jsx; the math lives in js/carouselMath.js.
var AC_VERSION = 10;
var AC_META_PREFIX = "AC10|";
var AC_META_END = "|END";
var AC_EXPR_PREFIX = "// AutoCarousel:v10:id=";
var AC_MARKER_PREFIX = "AC10:";
var AC_INSTANCE_COUNTER = 0;
var AC_MIN_CARDS = 4;
var AC_BAKE_POSITION_TOLERANCE = 0.5;
var AC_BAKE_VALUE_TOLERANCE = 0.1;
var AC_SHAPES = {"2D": ["linear", "ellipse", "path"], "3D": ["linear", "ellipse", "path", "sphere"]};
var AC_SHAPE_NAMES = {linear: "Linear", ellipse: "Ellipse", path: "Path", sphere: "Sphere"};
var AC_ORIENT_3D = ["Off", "Towards Camera", "Along Path", "Towards Center"];
var AC_ORIENT_2D = ["Off", "Along Path"];

function acTrim(value) {
    return String(value === undefined || value === null ? "" : value).replace(/^\s+|\s+$/g, "");
}

function acEscExpr(value) {
    return String(value).replace(/\\/g, "\\\\").replace(/\"/g, "\\\"").replace(/[\r\n]/g, " ");
}

function acNumber(value, fallback, minimum, maximum) {
    var parsed = value === "" || value === null || value === undefined ? fallback : Number(value);
    if (isNaN(parsed) || !isFinite(parsed)) parsed = fallback;
    if (minimum !== undefined && parsed < minimum) parsed = minimum;
    if (maximum !== undefined && parsed > maximum) parsed = maximum;
    return parsed;
}

function acContains(list, value) {
    for (var i = 0; i < list.length; i++) if (list[i] === value) return true;
    return false;
}

// ---------------------------------------------------------------------------
// Effect schema. Expressions address parameters by index into this table
// (display names repeat across sections). Group starts and ends are
// parameters too. Changing a table means a new effect match name.

function acSlider(key, name, value, min, max, sliderMin, sliderMax, precision, percent) {
    return {key: key, type: "slider", name: name, "default": value, min: min, max: max, sliderMin: sliderMin, sliderMax: sliderMax, precision: precision, percent: !!percent};
}
function acAngle(key, name, value) { return {key: key, type: "angle", name: name, "default": value}; }
function acGroup(name) { return {type: "group", name: name}; }
function acGroupEnd() { return {type: "groupEnd"}; }

function acSchema(mode, shape) {
    if (!acContains(AC_SHAPES[mode] || [], shape)) throw new Error("Unknown carousel shape.");
    var is3D = mode === "3D";
    var p = [acGroup(AC_SHAPE_NAMES[shape])];
    if (shape === "linear") p.push(acSlider("spacing", "Spacing", 320, -100000, 100000, 0, 2000, 1));
    if (shape === "ellipse") {
        p.push(acSlider("width", "Width", 900, 0, 100000, 0, 4000, 1));
        p.push(is3D ? acSlider("depth", "Depth", 900, 0, 100000, 0, 4000, 1) : acSlider("height", "Height", 400, 0, 100000, 0, 4000, 1));
        p.push(acSlider("arc", "Arc", 360, 0, 360, 0, 360, 1));
    }
    if (shape === "path") {
        p.push({key: "pathLayer", type: "layer", name: "Path Layer"});
        p.push(acSlider("spacing", "Spacing", 250, -100000, 100000, 0, 2000, 1));
    }
    if (shape === "sphere") p.push(acSlider("radius", "Radius", 260, 0, 100000, 0, 2000, 1));
    p.push(acGroupEnd());
    p.push(acGroup("Animation"));
    p.push(acSlider("frontCard", "Front Card", 0, -100000, 100000, -20, 20, 2));
    p.push(acSlider("speed", "Speed", 0, -1000, 1000, -5, 5, 2));
    p.push(acGroupEnd());
    p.push(acGroup("Carousel Transform"));
    p.push(is3D ? {key: "position", type: "point3d", name: "Position", "default": [50, 50, 0]} : {key: "position", type: "point", name: "Position", "default": [50, 50]});
    p.push(acSlider("scale", "Scale", 100, 0, 100000, 0, 400, 1, true));
    if (is3D) {
        p.push(acAngle("rotX", "X Rotation", 0));
        p.push(acAngle("rotY", "Y Rotation", 0));
    }
    p.push(acAngle("rotZ", is3D ? "Z Rotation" : "Rotation", 0));
    p.push(acSlider("opacity", "Opacity", 100, 0, 100, 0, 100, 1, true));
    p.push(acGroupEnd());
    p.push(acGroup("Card Transform"));
    if (is3D) {
        p.push(acAngle("cardRotX", "X Rotation", 0));
        p.push(acAngle("cardRotY", "Y Rotation", 0));
    }
    p.push(acAngle("cardRotZ", is3D ? "Z Rotation" : "Rotation", 0));
    p.push({key: "autoOrient", type: "popup", name: "Auto-Orient", options: is3D ? AC_ORIENT_3D : AC_ORIENT_2D, "default": 1});
    p.push(acGroupEnd());
    p.push(acGroup("Other Cards"));
    p.push(acSlider("otherScale", "Scale", 100, 0, 1000, 0, 200, 1, true));
    p.push(acSlider("otherOpacity", "Opacity", 100, 0, 100, 0, 100, 1, true));
    p.push(acAngle("otherRot", is3D ? "Y Rotation" : "Rotation", 0));
    if (is3D) p.push(acSlider("otherZ", "Z Position", 0, -100000, 100000, -2000, 2000, 1));
    p.push(acSlider("range", "Range", 1, 0, 1000, 0, 10, 2));
    p.push(acGroupEnd());
    p.push(acGroup("Random"));
    p.push(acSlider("randX", "X Position", 0, 0, 100000, 0, 1000, 1));
    p.push(acSlider("randY", "Y Position", 0, 0, 100000, 0, 1000, 1));
    if (is3D) p.push(acSlider("randZ", "Z Position", 0, 0, 100000, 0, 1000, 1));
    p.push(acAngle("randRot", "Rotation", 0));
    p.push(acSlider("seed", "Random Seed", 1, 0, 100000, 0, 1000, 0));
    p.push(acGroupEnd());
    return p;
}

// 1-based parameter index of each key, as expressions and scripts use it.
function acSchemaIndex(mode, shape) {
    var schema = acSchema(mode, shape);
    var index = {};
    for (var i = 0; i < schema.length; i++) if (schema[i].key) index[schema[i].key] = i + 1;
    return index;
}

function acEffectName(mode) { return "Carousel " + mode; }
function acEffectMatchName(mode, shape) { return "Pseudo/AC10 " + mode + " " + AC_SHAPE_NAMES[shape]; }
function acFfxFileName(mode, shape) { return "Carousel " + mode + " " + AC_SHAPE_NAMES[shape] + ".ffx"; }

// ---------------------------------------------------------------------------
// Metadata stored in layer comments: AC10|key=value|...|sum=N|END

function acEncodeMetadata(value) {
    var text = String(value === undefined || value === null ? "" : value);
    var result = "";
    for (var i = 0; i < text.length; i++) {
        var code = text.charCodeAt(i);
        var charValue = text.charAt(i);
        if ((code >= 48 && code <= 57) || (code >= 65 && code <= 90) ||
                (code >= 97 && code <= 122) || charValue === "_" ||
                charValue === "-" || charValue === ".") {
            result += charValue;
        } else {
            var hex = code.toString(16).toUpperCase();
            while (hex.length < 4) hex = "0" + hex;
            result += "%" + hex;
        }
    }
    return result;
}

function acDecodeMetadata(value) {
    return String(value || "").replace(/%([0-9A-Fa-f]{4})/g, function (match, hex) {
        return String.fromCharCode(parseInt(hex, 16));
    });
}

function acMetadataChecksum(value) {
    var hash = 5381;
    for (var i = 0; i < value.length; i++) hash = ((hash * 33) + value.charCodeAt(i)) % 2147483647;
    return String(hash);
}

function acValidateInstanceId(value) {
    var id = String(value || "");
    if (!/^ac_[A-Za-z0-9_-]+$/.test(id)) throw new Error("Invalid AutoCarousel instance ID.");
    return id;
}

function acBuildManagedComment(instanceId, mode, shape, role, details) {
    var id = acValidateInstanceId(instanceId);
    var data = details || {};
    var fields = [
        "id=" + acEncodeMetadata(id),
        "mode=" + acEncodeMetadata(mode),
        "shape=" + acEncodeMetadata(shape),
        "role=" + acEncodeMetadata(role)
    ];
    var optional = ["slot", "seed", "original3D"];
    for (var i = 0; i < optional.length; i++) {
        if (data[optional[i]] !== undefined) fields.push(optional[i] + "=" + acEncodeMetadata(data[optional[i]]));
    }
    var body = fields.join("|");
    return AC_META_PREFIX + body + "|sum=" + acMetadataChecksum(body) + AC_META_END;
}

function acMetadataBounds(comment) {
    var text = String(comment || "");
    var starts = [];
    var offset = 0;
    while (offset < text.length) {
        var start = text.indexOf(AC_META_PREFIX, offset);
        if (start === -1) break;
        var before = start === 0 ? " " : text.charAt(start - 1);
        if (/\s/.test(before)) starts.push(start);
        offset = start + AC_META_PREFIX.length;
    }
    if (starts.length !== 1) return {present: starts.length > 0, duplicate: starts.length > 1};
    var end = text.indexOf(AC_META_END, starts[0]);
    if (end === -1) return {present: true, valid: false};
    return {present: true, valid: true, start: starts[0], end: end + AC_META_END.length};
}

function acReadMetadata(comment) {
    var bounds = acMetadataBounds(comment);
    if (!bounds.present || !bounds.valid || bounds.duplicate) return {present: !!bounds.present, valid: false, duplicate: !!bounds.duplicate, data: {}};
    var token = String(comment).substring(bounds.start + AC_META_PREFIX.length, bounds.end - AC_META_END.length);
    var pieces = token.split("|");
    var data = {};
    var bodyParts = [];
    var checksum = "";
    for (var i = 0; i < pieces.length; i++) {
        var equals = pieces[i].indexOf("=");
        if (equals < 1) return {present: true, valid: false, data: {}};
        var key = pieces[i].substring(0, equals);
        var value = pieces[i].substring(equals + 1);
        if (key === "sum") checksum = value;
        else {
            if (data[key] !== undefined) return {present: true, valid: false, data: {}};
            data[key] = acDecodeMetadata(value);
            bodyParts.push(pieces[i]);
        }
    }
    var valid = checksum === acMetadataChecksum(bodyParts.join("|")) &&
        /^ac_[A-Za-z0-9_-]+$/.test(data.id || "") &&
        (data.mode === "3D" || data.mode === "2D") &&
        acContains(AC_SHAPES[data.mode], data.shape) &&
        (data.role === "Controller" || (data.role === "Card" && /^[0-9]+$/.test(data.slot || "") && /^[0-9]+$/.test(data.seed || "")));
    return {present: true, valid: valid, duplicate: false, data: data, start: bounds.start, end: bounds.end};
}

function acAppendMetadata(comment, token) {
    var text = acTrim(comment || "");
    return text ? text + " " + token : token;
}

function acRemoveMetadata(comment, expectedInstanceId) {
    var text = String(comment || "");
    var info = acReadMetadata(text);
    if (!info.valid || (expectedInstanceId && info.data.id !== expectedInstanceId)) return text;
    var start = info.start;
    var end = info.end;
    if (start > 0 && /\s/.test(text.charAt(start - 1))) start--;
    else if (end < text.length && /\s/.test(text.charAt(end))) end++;
    return text.substring(0, start) + text.substring(end);
}

function acReplaceMetadata(layer, token) {
    var info = acReadMetadata(layer.comment);
    var stripped = info.valid ? acRemoveMetadata(layer.comment, info.data.id) : layer.comment;
    layer.comment = acAppendMetadata(stripped, token);
}

// ---------------------------------------------------------------------------
// Ownership: expression tag, controller marker, and lookups.

function acExpressionTag(instanceId) {
    return AC_EXPR_PREFIX + acValidateInstanceId(instanceId);
}

function acIsOwnedExpression(expression, instanceId) {
    if (!expression) return false;
    if (!/^ac_[A-Za-z0-9_-]+$/.test(String(instanceId || ""))) return false;
    var firstLineEnd = expression.indexOf("\n");
    var firstLine = firstLineEnd === -1 ? expression : expression.substring(0, firstLineEnd);
    return firstLine === acExpressionTag(instanceId);
}

function acControllerMarker(instanceId) {
    return AC_MARKER_PREFIX + acValidateInstanceId(instanceId) + ":Controller";
}

function acMarkerProperty(layer) {
    try { return layer.property("ADBE Marker"); } catch (error) { return null; }
}

function acSetControllerMarker(layer, instanceId) {
    var markers = acMarkerProperty(layer);
    if (!markers) throw new Error("The controller cannot store ownership markers.");
    markers.setValueAtTime(0, new MarkerValue(acControllerMarker(instanceId)));
}

function acHasControllerMarker(layer, instanceId) {
    var markers = acMarkerProperty(layer);
    if (!markers) return false;
    var expected = acControllerMarker(instanceId);
    for (var i = 1; i <= markers.numKeys; i++) {
        try { if (markers.keyValue(i).comment === expected) return true; } catch (error) {}
    }
    return false;
}

function acClearControllerMarker(layer, instanceId) {
    var markers = acMarkerProperty(layer);
    if (!markers) return;
    var expected = acControllerMarker(instanceId);
    for (var i = markers.numKeys; i >= 1; i--) {
        try { if (markers.keyValue(i).comment === expected) markers.removeKey(i); } catch (error) {}
    }
}

// Finds the controller by its marker; tries the index it had when the
// expression was written first, then scans the comp.
function acBuildControllerLookup(instanceId, indexHint) {
    var marker = acEscExpr(acControllerMarker(instanceId));
    return "function acIsCtrl(l) {\n" +
        "    for (var k = 1; k <= l.marker.numKeys; k++) if (l.marker.key(k).comment == \"" + marker + "\") return true;\n" +
        "    return false;\n" +
        "}\n" +
        "var ctrl = null;\n" +
        "try { var acHint = thisComp.layer(" + Math.max(1, Math.round(acNumber(indexHint, 1))) + "); if (acIsCtrl(acHint)) ctrl = acHint; } catch (acHintError) {}\n" +
        "for (var aci = 1; aci <= thisComp.numLayers && ctrl === null; aci++) if (acIsCtrl(thisComp.layer(aci))) ctrl = thisComp.layer(aci);\n" +
        "if (ctrl === null) throw new Error(\"AutoCarousel controller missing\");\n";
}

// Source of the shared math, copied into every card expression.
var AC_MATH_SOURCE = null;
function acMathSource() {
    if (AC_MATH_SOURCE === null) {
        var functions = [acmSlot, acmWeight, acmRandom, acmAdd, acmSub, acmMul, acmDot, acmCross, acmNorm, acmRotate, acmShape, acmPathTable, acmPathAt, acmFrame, acmCameraFrame, acmFaceEye, acmToParent, acmEuler, acmBlend];
        var parts = [];
        for (var i = 0; i < functions.length; i++) parts.push(functions[i].toString());
        AC_MATH_SOURCE = parts.join("\n");
    }
    return AC_MATH_SOURCE;
}

function acLayerTransformProperty(layer, matchName) {
    try {
        var transform = layer.property("ADBE Transform Group");
        return transform ? transform.property(matchName) : null;
    } catch (error) { return null; }
}

function acEffects(layer) {
    try { return layer.property("ADBE Effect Parade"); } catch (error) { return null; }
}

function acRigEffect(controller, mode, shape) {
    var effects = acEffects(controller);
    if (!effects) return null;
    var expected = acEffectMatchName(mode, shape);
    var found = null;
    for (var i = 1; i <= effects.numProperties; i++) {
        if (effects.property(i).matchName === expected) {
            if (found) return null;
            found = effects.property(i);
        }
    }
    return found;
}

function acGenerateInstanceId(comp) {
    var id;
    do {
        AC_INSTANCE_COUNTER++;
        id = "ac_" + new Date().getTime() + "_" + AC_INSTANCE_COUNTER;
    } while (comp && acFindControllerById(comp, id));
    return id;
}

function acFindControllerById(comp, instanceId) {
    if (!comp) return null;
    for (var i = 1; i <= comp.numLayers; i++) {
        var layer = comp.layer(i);
        var info = acReadMetadata(layer.comment);
        if (info.valid && info.data.id === instanceId && info.data.role === "Controller" && acHasControllerMarker(layer, instanceId)) return layer;
    }
    return null;
}

// Owned cards in carousel order (by slot).
function acOwnedCards(comp, instanceId) {
    var cards = [];
    for (var i = 1; i <= comp.numLayers; i++) {
        var info = acReadMetadata(comp.layer(i).comment);
        if (info.valid && info.data.id === instanceId && info.data.role === "Card") cards.push({layer: comp.layer(i), slot: Number(info.data.slot)});
    }
    cards.sort(function (a, b) { return a.slot - b.slot; });
    var layers = [];
    for (var j = 0; j < cards.length; j++) layers.push(cards[j].layer);
    return layers;
}

function acControllerIdentityCounts(comp, instanceId) {
    var metadataCount = 0;
    var markerCount = 0;
    for (var i = 1; i <= comp.numLayers; i++) {
        var layer = comp.layer(i);
        var metadata = acReadMetadata(layer.comment);
        if (metadata.valid && metadata.data.id === instanceId && metadata.data.role === "Controller") metadataCount++;
        if (acHasControllerMarker(layer, instanceId)) markerCount++;
    }
    return {metadata: metadataCount, markers: markerCount};
}

function acControlledProperties(layer, mode) {
    var names = mode === "3D" ?
        ["ADBE Position", "ADBE Orientation", "ADBE Rotate X", "ADBE Rotate Y", "ADBE Rotate Z", "ADBE Scale", "ADBE Opacity"] :
        ["ADBE Position", "ADBE Rotate Z", "ADBE Scale", "ADBE Opacity"];
    var result = [];
    for (var i = 0; i < names.length; i++) {
        var property = acLayerTransformProperty(layer, names[i]);
        if (property) result.push(property);
    }
    return result;
}

function acCardsAreLive(cards, instanceId, mode, shape) {
    if (cards.length < AC_MIN_CARDS) return false;
    for (var i = 0; i < cards.length; i++) {
        var metadata = acReadMetadata(cards[i].comment);
        if (!metadata.valid || metadata.data.mode !== mode || metadata.data.shape !== shape || Number(metadata.data.slot) !== i) return false;
        if (mode === "3D" && !cards[i].threeDLayer) return false;
        var properties = acControlledProperties(cards[i], mode);
        if (properties.length !== (mode === "3D" ? 7 : 4)) return false;
        for (var p = 0; p < properties.length; p++) {
            if (!acIsOwnedExpression(properties[p].expression, instanceId) || properties[p].expressionEnabled === false) return false;
        }
    }
    return true;
}

function acRigIsHealthy(comp, controller, data, cards) {
    var identity = acControllerIdentityCounts(comp, data.id);
    var effect = acRigEffect(controller, data.mode, data.shape);
    return identity.metadata === 1 && identity.markers === 1 && acHasControllerMarker(controller, data.id) &&
        effect !== null && effect.numProperties === acSchema(data.mode, data.shape).length + 1 &&
        acCardsAreLive(cards, data.id, data.mode, data.shape);
}

// Every v10 rig in the comp, for the panel.
function acFindManagedCarousels(comp) {
    var result = [];
    if (!comp) return result;
    for (var i = 1; i <= comp.numLayers; i++) {
        var controller = comp.layer(i);
        var info = acReadMetadata(controller.comment);
        if (!info.valid || info.data.role !== "Controller") continue;
        var cards = acOwnedCards(comp, info.data.id);
        var list = [];
        for (var c = 0; c < cards.length; c++) list.push({layerId: cards[c].id, name: cards[c].name});
        result.push({id: info.data.id, name: controller.name, mode: info.data.mode, shape: info.data.shape, healthy: acRigIsHealthy(comp, controller, info.data, cards), cardCount: cards.length, cards: list, index: controller.index});
    }
    return result;
}

function acResolveInstance(comp, instanceId) {
    var matches = [];
    for (var i = 1; i <= comp.numLayers; i++) {
        var info = acReadMetadata(comp.layer(i).comment);
        if (info.valid && info.data.id === instanceId && info.data.role === "Controller") matches.push(comp.layer(i));
    }
    if (matches.length !== 1) throw new Error(matches.length ? "Ownership is ambiguous; the rig cannot be changed safely." : "The carousel no longer exists in this composition.");
    var controller = matches[0];
    var meta = acReadMetadata(controller.comment).data;
    var cards = acOwnedCards(comp, instanceId);
    if (!acRigIsHealthy(comp, controller, meta, cards)) throw new Error("This carousel is incomplete and cannot be changed safely.");
    return {id: instanceId, controller: controller, mode: meta.mode, shape: meta.shape, cards: cards, effect: acRigEffect(controller, meta.mode, meta.shape)};
}

// ---------------------------------------------------------------------------
// Context and validation.

function acActiveComp() {
    var comp = app.project ? app.project.activeItem : null;
    if (!comp || !(comp instanceof CompItem)) throw new Error("Open an active composition first.");
    return comp;
}

function acRequireJavaScriptEngine() {
    var engine = "";
    try { engine = String(app.project.expressionEngine); } catch (error) {}
    if (engine.toLowerCase().indexOf("javascript") === -1) throw new Error("Set File > Project Settings > Expressions to JavaScript.");
}

function acIsVisualLayer(layer) {
    if (!layer || layer.locked) return false;
    try { if (layer.nullLayer || layer.adjustmentLayer) return false; } catch (error) {}
    try { if (layer.matchName === "ADBE Camera Layer" || layer.matchName === "ADBE Light Layer") return false; } catch (error2) {}
    var comment = String(layer.comment || "");
    if (acReadMetadata(comment).present || comment.indexOf("AC_META:") !== -1 || /(^|\s)AC[0-9]+\|/.test(comment)) return false;
    var names = ["ADBE Position", "ADBE Orientation", "ADBE Rotate Z", "ADBE Scale", "ADBE Opacity"];
    for (var i = 0; i < names.length; i++) {
        var property = acLayerTransformProperty(layer, names[i]);
        if (property && property.expression && property.expression.indexOf("// AutoCarousel:") === 0) return false;
    }
    return true;
}

function acSelectedCards(comp, mode) {
    var selected = comp.selectedLayers || [];
    var cards = [];
    for (var i = 0; i < selected.length; i++) {
        if (!acIsVisualLayer(selected[i])) continue;
        if (mode === "2D" && selected[i].threeDLayer) continue;
        cards.push(selected[i]);
    }
    return cards;
}

function acCaptureSelection(comp) {
    var indexes = [];
    for (var i = 1; i <= comp.numLayers; i++) if (comp.layer(i).selected) indexes.push(comp.layer(i).index);
    return indexes;
}

function acRestoreSelection(comp, indexes) {
    for (var i = 1; i <= comp.numLayers; i++) comp.layer(i).selected = false;
    for (var j = 0; j < indexes.length; j++) if (indexes[j] <= comp.numLayers) comp.layer(indexes[j]).selected = true;
}

function acSelectOnly(comp, layer) {
    for (var i = 1; i <= comp.numLayers; i++) comp.layer(i).selected = false;
    layer.selected = true;
}

function acUniqueControllerName(comp) {
    var number = 1;
    var used = true;
    while (used) {
        used = false;
        for (var i = 1; i <= comp.numLayers; i++) if (comp.layer(i).name === "Carousel " + number) used = true;
        if (used) number++;
    }
    return "Carousel " + number;
}

// Checks that the transform properties a card needs can take expressions.
function acValidateCardsForExpressions(cards, mode) {
    for (var i = 0; i < cards.length; i++) {
        var names = ["ADBE Position", "ADBE Rotate Z", "ADBE Scale", "ADBE Opacity"];
        if (mode === "3D" && cards[i].threeDLayer) names = names.concat(["ADBE Orientation", "ADBE Rotate X", "ADBE Rotate Y"]);
        for (var p = 0; p < names.length; p++) {
            var property = acLayerTransformProperty(cards[i], names[p]);
            if (!property) throw new Error("Layer \"" + cards[i].name + "\" lacks a required transform property.");
            if (!property.canSetExpression) throw new Error("Layer \"" + cards[i].name + "\" cannot receive expressions.");
            if (property.expression) throw new Error("Layer \"" + cards[i].name + "\" already has a transform expression. Nothing was changed.");
        }
    }
}

function acSetOwnedExpression(property, expression, label, instanceId) {
    if (!property || !property.canSetExpression) throw new Error(label + " cannot receive an expression.");
    if (property.expression && !acIsOwnedExpression(property.expression, instanceId)) throw new Error(label + " already has an expression; AutoCarousel did not overwrite it.");
    property.expression = expression;
    try { property.expressionEnabled = true; } catch (enableError) {}
    if (property.expressionError) {
        var expressionError = property.expressionError;
        throw new Error(label + " expression failed: " + expressionError);
    }
}

// ---------------------------------------------------------------------------
// The effect: applied from the bundled .ffx, then filled with values.

function acFfxFolder() {
    if (typeof AC_FFX_ROOT === "string" && AC_FFX_ROOT) return new Folder(AC_FFX_ROOT);
    if (typeof AC_HOST_FOLDER !== "undefined" && AC_HOST_FOLDER) return new Folder(AC_HOST_FOLDER.parent.fsName + "/ffx");
    return null;
}

function acFfxFile(mode, shape) {
    var folder = acFfxFolder();
    var file = folder ? new File(folder.fsName + "/" + acFfxFileName(mode, shape)) : null;
    if (!file || !file.exists) throw new Error("AutoCarousel is missing its effect file. Reinstall the extension.");
    return file;
}

// Clamps panel values to the schema. Unknown keys and types are refused.
function acCleanValues(mode, shape, values) {
    var schema = acSchema(mode, shape);
    var input = values || {};
    var clean = {};
    for (var key in input) {
        if (!input.hasOwnProperty(key)) continue;
        var param = null;
        for (var i = 0; i < schema.length; i++) if (schema[i].key === key) param = schema[i];
        if (!param || param.type === "layer") throw new Error("Unknown setting: " + key + ".");
        var value = input[key];
        if (param.type === "slider") clean[key] = acNumber(value, param["default"], param.min, param.max);
        else if (param.type === "angle") clean[key] = acNumber(value, 0, -100000, 100000);
        else if (param.type === "popup") clean[key] = Math.round(acNumber(value, 1, 1, param.options.length));
        else if (param.type === "point" || param.type === "point3d") {
            if (!(value instanceof Array) || value.length !== (param.type === "point" ? 2 : 3)) throw new Error("Invalid value for " + param.name + ".");
            clean[key] = [];
            for (var d = 0; d < value.length; d++) clean[key].push(acNumber(value[d], 0, -100000, 100000));
        }
    }
    return clean;
}

function acApplyEffect(controller, mode, shape) {
    var comp = controller.containingComp;
    acSelectOnly(comp, controller);
    var before = acEffects(controller).numProperties;
    controller.applyPreset(acFfxFile(mode, shape));
    var effects = acEffects(controller);
    if (effects.numProperties !== before + 1) throw new Error("The carousel effect could not be applied.");
    var effect = acRigEffect(controller, mode, shape);
    if (!effect || effect.numProperties !== acSchema(mode, shape).length + 1) throw new Error("The carousel effect does not match this version.");
    return effect;
}

// Point values are offsets from the controller; the effect stores them in
// the layer's effect space, whose origin is the layer's top-left corner.
// A preset's point default is absolute (it is measured against the size
// stored in the .ffx), so Create always writes Position.
function acSetEffectValues(controller, mode, shape, values) {
    var effect = acRigEffect(controller, mode, shape);
    var index = acSchemaIndex(mode, shape);
    var center = [controller.width / 2, controller.height / 2];
    for (var key in values) {
        if (!values.hasOwnProperty(key)) continue;
        var value = values[key];
        if (key === "position") value = mode === "3D" ? [value[0] + center[0], value[1] + center[1], value[2]] : [value[0] + center[0], value[1] + center[1]];
        effect.property(index[key]).setValue(value);
    }
}

// ---------------------------------------------------------------------------
// Cards.

function acNewCardSeed() {
    return Math.floor(Math.random() * 90000) + 10000;
}

function acStoreCardMetadata(layer, instanceId, mode, shape, slot, seed, original3D) {
    acReplaceMetadata(layer, acBuildManagedComment(instanceId, mode, shape, "Card", {slot: String(slot), seed: String(seed), original3D: original3D ? "1" : "0"}));
}

function acRestoreCardMetadata(layer, instanceId, restore3D) {
    var info = acReadMetadata(layer.comment);
    if (!info.valid || info.data.id !== instanceId || info.data.role !== "Card") return;
    if (restore3D && info.data.original3D !== undefined) layer.threeDLayer = info.data.original3D === "1";
    layer.comment = acRemoveMetadata(layer.comment, instanceId);
}

function acCardSeed(layer) {
    return Number(acReadMetadata(layer.comment).data.seed);
}

function acBuildCardExpressions(mode, shape, instanceId, slot, count, seed, controllerIndex) {
    return mode === "3D" ?
        ac3DCardExpressions(shape, instanceId, slot, count, seed, controllerIndex) :
        ac2DCardExpressions(shape, instanceId, slot, count, seed, controllerIndex);
}

// Writes the owned expressions of one card (replacing only owned ones).
function acWriteCard(layer, mode, shape, instanceId, slot, count, seed, controllerIndex) {
    var expressions = acBuildCardExpressions(mode, shape, instanceId, slot, count, seed, controllerIndex);
    for (var matchName in expressions) {
        if (!expressions.hasOwnProperty(matchName)) continue;
        acSetOwnedExpression(acLayerTransformProperty(layer, matchName), expressions[matchName], layer.name, instanceId);
    }
}

function acClearOwnedExpressions(layer, mode, instanceId) {
    var properties = acControlledProperties(layer, mode);
    for (var p = 0; p < properties.length; p++) if (acIsOwnedExpression(properties[p].expression, instanceId)) properties[p].expression = "";
}

// Rewrites every card for its slot; the effect, settings, and keys stay.
function acRewriteCards(info, cards) {
    for (var i = 0; i < cards.length; i++) {
        var meta = acReadMetadata(cards[i].comment).data;
        acStoreCardMetadata(cards[i], info.id, info.mode, info.shape, i, Number(meta.seed), meta.original3D === "1");
        acWriteCard(cards[i], info.mode, info.shape, info.id, i, cards.length, Number(meta.seed), info.controller.index);
    }
}

// ---------------------------------------------------------------------------
// Create.

// options: {mode, shape, values, instanceId}
function acCreateCarousel(options) {
    var opts = options || {};
    var mode = opts.mode === "2D" ? "2D" : "3D";
    var shape = String(opts.shape || "linear");
    if (!acContains(AC_SHAPES[mode], shape)) throw new Error("Choose a shape for " + mode + ".");
    var comp = acActiveComp();
    acRequireJavaScriptEngine();
    var values = acCleanValues(mode, shape, opts.values);
    var cards = acSelectedCards(comp, mode);
    if (cards.length < AC_MIN_CARDS) throw new Error(mode === "2D" ? "Select at least four unlocked 2D visual layers." : "Select at least four unlocked visual layers.");
    acValidateCardsForExpressions(cards, mode);
    acFfxFile(mode, shape);
    var instanceId = opts.instanceId ? acValidateInstanceId(opts.instanceId) : acGenerateInstanceId(comp);
    if (acFindControllerById(comp, instanceId)) throw new Error("That carousel ID already exists.");
    var selection = acCaptureSelection(comp);
    var controller = null;
    var applied = [];
    app.beginUndoGroup("AutoCarousel Create");
    try {
        controller = comp.layers.addShape();
        controller.name = acUniqueControllerName(comp);
        controller.threeDLayer = mode === "3D";
        acLayerTransformProperty(controller, "ADBE Position").setValue(mode === "3D" ? [comp.width / 2, comp.height / 2, 0] : [comp.width / 2, comp.height / 2]);
        controller.comment = acAppendMetadata(controller.comment, acBuildManagedComment(instanceId, mode, shape, "Controller"));
        acSetControllerMarker(controller, instanceId);
        acApplyEffect(controller, mode, shape);
        if (!values.position) values.position = mode === "3D" ? [0, 0, 0] : [0, 0];
        acSetEffectValues(controller, mode, shape, values);
        for (var i = 0; i < cards.length; i++) {
            var original3D = cards[i].threeDLayer;
            acStoreCardMetadata(cards[i], instanceId, mode, shape, i, acNewCardSeed(), original3D);
            applied.push(cards[i]);
            if (mode === "3D") cards[i].threeDLayer = true;
        }
        for (var c = 0; c < cards.length; c++) acWriteCard(cards[c], mode, shape, instanceId, c, cards.length, acCardSeed(cards[c]), controller.index);
        acSelectOnly(comp, controller);
    } catch (error) {
        for (var r = 0; r < applied.length; r++) {
            acClearOwnedExpressions(applied[r], mode, instanceId);
            acRestoreCardMetadata(applied[r], instanceId, true);
        }
        if (controller) try { controller.remove(); } catch (removeError) {}
        acRestoreSelection(comp, selection);
        throw error;
    } finally {
        app.endUndoGroup();
    }
    return {id: instanceId, name: controller.name, mode: mode, shape: shape, cards: cards.length};
}

// ---------------------------------------------------------------------------
// Card list edits: reorder, release, add. Settings and keys stay untouched.

function acCardByLayerId(cards, layerId) {
    for (var i = 0; i < cards.length; i++) if (String(cards[i].id) === String(layerId)) return cards[i];
    return null;
}

function acReorderCards(instanceId, layerIds) {
    var comp = acActiveComp();
    var info = acResolveInstance(comp, instanceId);
    if (!(layerIds instanceof Array) || layerIds.length !== info.cards.length) throw new Error("The card list changed. Choose the carousel again.");
    var ordered = [];
    for (var i = 0; i < layerIds.length; i++) {
        var card = acCardByLayerId(info.cards, layerIds[i]);
        for (var j = 0; j < ordered.length; j++) if (ordered[j] === card) card = null;
        if (!card) throw new Error("The card list changed. Choose the carousel again.");
        ordered.push(card);
    }
    app.beginUndoGroup("AutoCarousel Reorder Cards");
    try {
        acRewriteCards(info, ordered);
    } finally {
        app.endUndoGroup();
    }
    return {cards: ordered.length};
}

function acReleaseCard(instanceId, layerId) {
    var comp = acActiveComp();
    var info = acResolveInstance(comp, instanceId);
    var card = acCardByLayerId(info.cards, layerId);
    if (!card) throw new Error("That card is not in this carousel.");
    if (info.cards.length - 1 < AC_MIN_CARDS) throw new Error("A carousel needs at least four cards.");
    var rest = [];
    for (var i = 0; i < info.cards.length; i++) if (info.cards[i] !== card) rest.push(info.cards[i]);
    app.beginUndoGroup("AutoCarousel Release Card");
    try {
        acClearOwnedExpressions(card, info.mode, instanceId);
        acRestoreCardMetadata(card, instanceId, info.mode === "3D");
        acRewriteCards(info, rest);
    } finally {
        app.endUndoGroup();
    }
    return {name: card.name, cards: rest.length};
}

function acAddSelectedCards(instanceId) {
    var comp = acActiveComp();
    var info = acResolveInstance(comp, instanceId);
    var added = acSelectedCards(comp, info.mode);
    var fresh = [];
    for (var i = 0; i < added.length; i++) if (added[i] !== info.controller) fresh.push(added[i]);
    if (!fresh.length) throw new Error(info.mode === "2D" ? "Select unlocked 2D layers that are not in a carousel." : "Select unlocked layers that are not in a carousel.");
    acValidateCardsForExpressions(fresh, info.mode);
    var all = info.cards.concat(fresh);
    var selection = acCaptureSelection(comp);
    app.beginUndoGroup("AutoCarousel Add Cards");
    try {
        for (var j = 0; j < fresh.length; j++) {
            acStoreCardMetadata(fresh[j], instanceId, info.mode, info.shape, info.cards.length + j, acNewCardSeed(), fresh[j].threeDLayer);
            if (info.mode === "3D") fresh[j].threeDLayer = true;
        }
        acRewriteCards(info, all);
    } catch (error) {
        for (var r = 0; r < fresh.length; r++) {
            acClearOwnedExpressions(fresh[r], info.mode, instanceId);
            acRestoreCardMetadata(fresh[r], instanceId, true);
        }
        acRewriteCards(info, info.cards);
        throw error;
    } finally {
        acRestoreSelection(comp, selection);
        app.endUndoGroup();
    }
    return {added: fresh.length, cards: all.length};
}

// ---------------------------------------------------------------------------
// Bake and Remove.

function acCopyValue(value) {
    if (value instanceof Array) {
        var copy = [];
        for (var i = 0; i < value.length; i++) copy.push(value[i]);
        return copy;
    }
    return value;
}

function acValueDistance(a, b) {
    if (a instanceof Array && b instanceof Array) {
        var total = 0;
        for (var i = 0; i < Math.min(a.length, b.length); i++) total += Math.pow(a[i] - b[i], 2);
        return Math.sqrt(total);
    }
    return Math.abs(a - b);
}

function acReducedBakeIndexes(times, values, tolerance) {
    if (values.length <= 1) return [0];
    if (values.length === 2) return acValueDistance(values[0], values[1]) <= tolerance ? [0] : [0, 1];
    var allEqual = true;
    for (var equalIndex = 1; equalIndex < values.length; equalIndex++) {
        if (acValueDistance(values[0], values[equalIndex]) > tolerance) {
            allEqual = false;
            break;
        }
    }
    if (allEqual) return [0];
    var keep = [0];
    for (var i = 1; i < values.length - 1; i++) {
        var span = times[i + 1] - times[i - 1];
        var amount = span === 0 ? 0 : (times[i] - times[i - 1]) / span;
        var a = values[i - 1];
        var b = values[i + 1];
        var interpolated;
        if (a instanceof Array) {
            interpolated = [];
            for (var d = 0; d < a.length; d++) interpolated.push(a[d] + (b[d] - a[d]) * amount);
        } else interpolated = a + (b - a) * amount;
        if (acValueDistance(values[i], interpolated) > tolerance) keep.push(i);
    }
    keep.push(values.length - 1);
    return keep;
}

function acBakeTimes(comp, kind) {
    if (kind === "frame") return [comp.time];
    var start = comp.workAreaStart;
    var end = start + comp.workAreaDuration;
    if (end <= start) throw new Error("The work area must have a positive duration.");
    var step = comp.frameDuration;
    var count = Math.floor((end - start) / step + 0.5);
    if (count > 10000) throw new Error("The work area is too long to bake safely.");
    var times = [];
    for (var i = 0; i <= count; i++) times.push(Math.min(end, start + i * step));
    if (times[times.length - 1] < end - 0.000001) times.push(end);
    return times;
}

function acPropertyHasKeyInRange(property, start, end) {
    for (var i = 1; i <= property.numKeys; i++) {
        var time = property.keyTime(i);
        if (time >= start - 0.000001 && time <= end + 0.000001) return true;
    }
    return false;
}

function acBakeCarouselInstance(instanceId, kind) {
    var comp = acActiveComp();
    var info = acResolveInstance(comp, instanceId);
    if (kind !== "frame" && kind !== "workArea") throw new Error("Choose Frame or Work area.");
    var times = acBakeTimes(comp, kind);
    var plans = [];
    for (var i = 0; i < info.cards.length; i++) {
        var properties = acControlledProperties(info.cards[i], info.mode);
        for (var p = 0; p < properties.length; p++) {
            var property = properties[p];
            if (!acIsOwnedExpression(property.expression, instanceId)) continue;
            if (kind === "frame" && property.numKeys > 0) throw new Error("Frame Bake cannot replace existing keyframes on \"" + info.cards[i].name + "\".");
            if (kind === "workArea" && acPropertyHasKeyInRange(property, times[0], times[times.length - 1])) throw new Error("Work area Bake cannot replace existing keyframes on \"" + info.cards[i].name + "\".");
            var values = [];
            for (var t = 0; t < times.length; t++) values.push(acCopyValue(property.valueAtTime(times[t], false)));
            plans.push({property: property, values: values});
        }
    }
    app.beginUndoGroup(kind === "frame" ? "AutoCarousel Bake Frame" : "AutoCarousel Bake Work Area");
    try {
        for (var j = 0; j < plans.length; j++) {
            var plan = plans[j];
            plan.property.expression = "";
            if (kind === "frame") plan.property.setValue(plan.values[0]);
            else {
                var start = times[0];
                var end = times[times.length - 1];
                for (var key = plan.property.numKeys; key >= 1; key--) {
                    var keyTime = plan.property.keyTime(key);
                    if (keyTime >= start - 0.000001 && keyTime <= end + 0.000001) plan.property.removeKey(key);
                }
                var tolerance = plan.values[0] instanceof Array ? AC_BAKE_POSITION_TOLERANCE : AC_BAKE_VALUE_TOLERANCE;
                var indexes = acReducedBakeIndexes(times, plan.values, tolerance);
                if (indexes.length === 1 && plan.property.numKeys === 0) plan.property.setValue(plan.values[0]);
                else {
                    if (indexes.length === 1) indexes.push(times.length - 1);
                    for (var k = 0; k < indexes.length; k++) {
                        plan.property.setValueAtTime(times[indexes[k]], plan.values[indexes[k]]);
                        try {
                            var generatedKey = plan.property.nearestKeyIndex(times[indexes[k]]);
                            plan.property.setInterpolationTypeAtKey(generatedKey, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
                        } catch (interpolationError) {}
                    }
                }
            }
        }
        for (var c = 0; c < info.cards.length; c++) acRestoreCardMetadata(info.cards[c], instanceId, false);
        acRemoveOrDetachController(info.controller, instanceId);
    } finally {
        app.endUndoGroup();
    }
    return {cards: info.cards.length, properties: plans.length, kind: kind};
}

// A controller the user added effects, content, markers, keys, expressions,
// or comment text to is detached instead of deleted.
function acControllerHasUserContent(controller, data) {
    var effects = acEffects(controller);
    if (!effects || effects.numProperties !== 1) return true;
    if (acTrim(acRemoveMetadata(controller.comment, data.id))) return true;
    var markers = acMarkerProperty(controller);
    if (markers && markers.numKeys > 1) return true;
    var transformNames = ["ADBE Position", "ADBE Anchor Point", "ADBE Scale", "ADBE Rotate Z", "ADBE Orientation", "ADBE Rotate X", "ADBE Rotate Y", "ADBE Opacity"];
    for (var i = 0; i < transformNames.length; i++) {
        var transformProperty = acLayerTransformProperty(controller, transformNames[i]);
        if (transformProperty && (transformProperty.expression || transformProperty.numKeys > 0)) return true;
    }
    try {
        var contents = controller.property("ADBE Root Vectors Group");
        if (contents && contents.numProperties > 0) return true;
    } catch (error) {}
    return false;
}

function acRemoveOrDetachController(controller, instanceId) {
    var info = acReadMetadata(controller.comment);
    if (!info.valid || info.data.id !== instanceId) return;
    if (acControllerHasUserContent(controller, info.data)) {
        var effect = acRigEffect(controller, info.data.mode, info.data.shape);
        if (effect) effect.remove();
        acClearControllerMarker(controller, instanceId);
        controller.comment = acRemoveMetadata(controller.comment, instanceId);
    } else controller.remove();
}

function acRemoveCarouselInstance(instanceId) {
    var comp = acActiveComp();
    var info = acResolveInstance(comp, instanceId);
    app.beginUndoGroup("AutoCarousel Remove");
    try {
        for (var i = 0; i < info.cards.length; i++) {
            acClearOwnedExpressions(info.cards[i], info.mode, instanceId);
            acRestoreCardMetadata(info.cards[i], instanceId, info.mode === "3D");
        }
        acRemoveOrDetachController(info.controller, instanceId);
    } finally {
        app.endUndoGroup();
    }
    return {cards: info.cards.length};
}

function acSelectController(instanceId) {
    var comp = acActiveComp();
    var matches = [];
    for (var m = 1; m <= comp.numLayers; m++) {
        var metadata = acReadMetadata(comp.layer(m).comment);
        if (metadata.valid && metadata.data.id === instanceId && metadata.data.role === "Controller") matches.push(comp.layer(m));
    }
    if (matches.length !== 1) throw new Error("The controller cannot be selected safely because ownership is ambiguous.");
    acSelectOnly(comp, matches[0]);
    return matches[0].name;
}

function acSelectCard(instanceId, layerId) {
    var comp = acActiveComp();
    var card = acCardByLayerId(acOwnedCards(comp, instanceId), layerId);
    if (!card) throw new Error("That card is not in this carousel.");
    acSelectOnly(comp, card);
    return card.name;
}

// Front-card distance (card steps) of each card at a time, from the effect.
function acCardDistances(info, time) {
    var index = acSchemaIndex(info.mode, info.shape);
    var motion = info.effect.property(index.frontCard).valueAtTime(time, false) + time * info.effect.property(index.speed).valueAtTime(time, false);
    var distances = [];
    for (var i = 0; i < info.cards.length; i++) distances.push(Math.abs(acmSlot(i, motion, info.cards.length)));
    return distances;
}

// ---------------------------------------------------------------------------
// Card expression prelude. Every expression starts with the ownership tag,
// then the shared math, then reads the effect by parameter index. With
// geometry, it also computes g = {p, t, distance, side} (carousel space)
// and w (Other Cards weight).

function acCardPrelude(mode, shape, instanceId, slot, count, seed, controllerIndex, geometry) {
    var index = acSchemaIndex(mode, shape);
    var text = acExpressionTag(instanceId) + "\n" + acMathSource() + "\n";
    if (geometry && shape === "path") {
        text += "function acFindPath(group, depth) {\n" +
            "    for (var i = 1; i <= group.numProperties; i++) {\n" +
            "        var item = group(i);\n" +
            "        try { var candidate = item(\"ADBE Vector Shape\"); if (candidate.points().length > 1) return candidate; } catch (e) {}\n" +
            "        if (depth < 4) { try { var inner = acFindPath(item(\"ADBE Vectors Group\"), depth + 1); if (inner !== null) return inner; } catch (e2) {} }\n" +
            "    }\n" +
            "    return null;\n" +
            "}\n" +
            "function acTo3(v) { return [v[0], v[1], v.length > 2 ? v[2] : 0]; }\n";
    }
    text += "try {\n" + acBuildControllerLookup(instanceId, controllerIndex) +
        "var fx = ctrl.effect(\"" + acEffectName(mode) + "\");\n" +
        "function acv(i) { return fx(i).value; }\n" +
        "var n = " + count + "; var ci = " + slot + "; var cs = " + seed + ";\n" +
        "var rs = acv(" + index.seed + ");\n";
    if (!geometry) return text;
    text += "var m = acv(" + index.frontCard + ") + time * acv(" + index.speed + ");\n";
    var cfg = ["shape: \"" + (shape === "path" ? "linear" : shape) + "\"", "dim: \"" + mode + "\""];
    var keys = ["spacing", "width", "height", "depth", "arc", "radius"];
    for (var k = 0; k < keys.length; k++) if (index[keys[k]]) cfg.push(keys[k] + ": acv(" + index[keys[k]] + ")");
    text += "var cfg = {" + cfg.join(", ") + "};\n" + "var g = null;\n";
    if (shape === "path") {
        var toCtrl = mode === "3D" ?
            ["acTo3(ctrl.fromWorld(acTo3(acPL.toWorld([q[0], q[1], 0]))))", "acTo3(ctrl.fromWorldVec(acTo3(acPL.toWorldVec([q[0], q[1], 0]))))"] :
            ["acTo3(ctrl.fromWorld(acPL.toWorld([q[0], q[1]])))", "acTo3(ctrl.fromWorldVec(acPL.toWorldVec([q[0], q[1], 0])))"];
        text += "var acPL = null;\n" +
            "try { acPL = fx(" + index.pathLayer + "); } catch (acPathError) { acPL = null; }\n" +
            "if (acPL && acPL.index !== ctrl.index) {\n" +
            "    var acPath = null;\n" +
            "    try { acPath = acFindPath(acPL(\"ADBE Root Vectors Group\"), 0); } catch (acFindError) { acPath = null; }\n" +
            "    if (acPath !== null) {\n" +
            "        var acPts = acPath.points(), acIn = acPath.inTangents(), acOut = acPath.outTangents();\n" +
            "        var cPts = [], cIn = [], cOut = [];\n" +
            "        for (var pi = 0; pi < acPts.length; pi++) {\n" +
            "            var q = acPts[pi]; cPts.push(" + toCtrl[0] + ");\n" +
            "            q = acIn[pi]; cIn.push(" + toCtrl[1] + ");\n" +
            "            q = acOut[pi]; cOut.push(" + toCtrl[1] + ");\n" +
            "        }\n" +
            "        var acTable = acmPathTable(cPts, cIn, cOut, acPath.isClosed());\n" +
            "        if (acTable.total > 0) {\n" +
            "            var acS = acmSlot(ci, m, n);\n" +
            "            var acAt = acmPathAt(acTable, acTable.total / 2 + acS * cfg.spacing);\n" +
            "            g = {p: acAt.p, t: acAt.t, distance: Math.abs(acS), side: acS < 0 ? -1 : 1};\n" +
            "        }\n" +
            "    }\n" +
            "}\n";
    }
    text += "if (g === null) g = acmShape(cfg, ci, n, m);\n" +
        "var w = acmWeight(g.distance, acv(" + index.range + "));\n";
    return text;
}

var AC_EXPRESSION_END = "\n} catch (acError) { value; }";
