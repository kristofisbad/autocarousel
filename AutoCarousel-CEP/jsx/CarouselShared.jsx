// AutoCarousel v9 shared host helpers (ExtendScript ES3)
var AC_VERSION = 9;
var AC_META_PREFIX = "AC9|";
var AC_META_END = "|END";
var AC_EXPR_PREFIX = "// AutoCarousel:v9:id=";
var AC_MARKER_PREFIX = "AC9:";
var AC_INSTANCE_COUNTER = 0;
var AC_MIN_CARDS = 4;
var AC_BAKE_POSITION_TOLERANCE = 0.5;
var AC_BAKE_VALUE_TOLERANCE = 0.1;

function acArrayIndexOf(items, value) {
    for (var i = 0; i < items.length; i++) if (items[i] === value) return i;
    return -1;
}

function acTrim(value) {
    return String(value === undefined || value === null ? "" : value).replace(/^\s+|\s+$/g, "");
}

function acSanitizeName(value) {
    return acTrim(String(value || "").replace(/[\r\n]/g, " "));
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

function acBoolean(value, fallback, label) {
    if (value === undefined || value === null || value === "") return fallback;
    if (value === true || value === false) return value;
    if (value === 1 || value === 0) return value === 1;
    throw new Error((label || "Option") + " must be true or false.");
}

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

function acBuildManagedComment(instanceId, mode, layout, role, details) {
    var id = acValidateInstanceId(instanceId);
    var data = details || {};
    var fields = [
        "id=" + acEncodeMetadata(id),
        "mode=" + acEncodeMetadata(mode),
        "layout=" + acEncodeMetadata(layout),
        "role=" + acEncodeMetadata(role)
    ];
    var optional = ["original3D"];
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
        ((data.mode === "3D" && (data.layout === "ring" || data.layout === "globe" || data.layout === "depth")) ||
            (data.mode === "2D" && data.layout === "ellipse")) &&
        (data.role === "Controller" || data.role === "Card");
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

function acBuildControllerLookup(instanceId) {
    var marker = acEscExpr(acControllerMarker(instanceId));
    return "var ctrl = null;\n" +
        "for (var aci = 1; aci <= thisComp.numLayers && ctrl === null; aci++) {\n" +
        "    var acl = thisComp.layer(aci);\n" +
        "    for (var acm = 1; acm <= acl.marker.numKeys; acm++) {\n" +
        "        if (acl.marker.key(acm).comment == \"" + marker + "\") { ctrl = acl; break; }\n" +
        "    }\n" +
        "}\n" +
        "if (ctrl === null) throw new Error(\"AutoCarousel controller missing\");\n";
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

function acAddSlider(effects, name, value) {
    var effect = effects.addProperty("ADBE Slider Control");
    effect.name = name;
    effect.property(1).setValue(value);
    return effect;
}

function acAddCheckbox(effects, name, value) {
    var effect = effects.addProperty("ADBE Checkbox Control");
    effect.name = name;
    effect.property(1).setValue(value ? 1 : 0);
    return effect;
}

function acV9ControlNames(layout) {
    if (layout === "ring") return ["Card", "Speed", "Radius", "Arc", "Tilt X", "Tilt Y"];
    if (layout === "globe") return ["Spin", "Speed", "Radius", "Tilt X", "Tilt Y"];
    if (layout === "depth") return ["Travel", "Speed", "Length", "Width"];
    if (layout === "ellipse") return ["Card", "Speed", "Width", "Height", "Depth", "Align", "Offset", "Focus"];
    return [];
}

function acControllerSchemaValid(controller, layout) {
    var expected = acV9ControlNames(layout);
    var effects = acEffects(controller);
    if (!expected.length || !effects || effects.numProperties < expected.length) return false;
    for (var i = 0; i < expected.length; i++) {
        var effect = effects.property(i + 1);
        var expectedType = expected[i] === "Align" ? "ADBE Checkbox Control" : "ADBE Slider Control";
        if (effect.name !== expected[i] || effect.matchName !== expectedType) return false;
    }
    return true;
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

function acOwnedCards(comp, instanceId) {
    var cards = [];
    for (var i = 1; i <= comp.numLayers; i++) {
        var info = acReadMetadata(comp.layer(i).comment);
        if (info.valid && info.data.id === instanceId && info.data.role === "Card") cards.push(comp.layer(i));
    }
    return cards;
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

function acCardsAreLive(cards, instanceId, mode, layout) {
    if (cards.length < AC_MIN_CARDS) return false;
    for (var i = 0; i < cards.length; i++) {
        var metadata = acReadMetadata(cards[i].comment);
        if (!metadata.valid || metadata.data.mode !== mode || metadata.data.layout !== layout) return false;
        var properties = acControlledProperties(cards[i], mode);
        if (properties.length !== (mode === "3D" ? 2 : 4)) return false;
        for (var p = 0; p < properties.length; p++) {
            if (!acIsOwnedExpression(properties[p].expression, instanceId) || properties[p].expressionEnabled === false) return false;
        }
    }
    return true;
}

function acFindManagedCarousels(comp) {
    var result = [];
    if (!comp) return result;
    for (var i = 1; i <= comp.numLayers; i++) {
        var controller = comp.layer(i);
        var info = acReadMetadata(controller.comment);
        if (!info.valid || info.data.role !== "Controller") continue;
        var cards = acOwnedCards(comp, info.data.id);
        var markerOK = acHasControllerMarker(controller, info.data.id);
        var schemaOK = acControllerSchemaValid(controller, info.data.layout);
        var cardsOK = acCardsAreLive(cards, info.data.id, info.data.mode, info.data.layout);
        var identity = acControllerIdentityCounts(comp, info.data.id);
        result.push({id: info.data.id, name: controller.name, mode: info.data.mode, layout: info.data.layout, healthy: markerOK && schemaOK && cardsOK && identity.metadata === 1 && identity.markers === 1, cardCount: cards.length, index: controller.index});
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
    var identity = acControllerIdentityCounts(comp, instanceId);
    if (identity.metadata !== 1 || identity.markers !== 1 || !acHasControllerMarker(controller, instanceId) || !acControllerSchemaValid(controller, meta.layout) || !acCardsAreLive(cards, instanceId, meta.mode, meta.layout)) throw new Error("This carousel is incomplete and cannot be changed safely.");
    return {id: instanceId, controller: controller, mode: meta.mode, layout: meta.layout, cards: cards};
}

function acActiveComp() {
    var comp = app.project ? app.project.activeItem : null;
    if (!comp || !(comp instanceof CompItem)) throw new Error("Open an active composition first.");
    return comp;
}

function acIsVisualLayer(layer) {
    if (!layer || layer.locked) return false;
    try { if (layer.nullLayer || layer.adjustmentLayer) return false; } catch (error) {}
    try { if (layer.matchName === "ADBE Camera Layer" || layer.matchName === "ADBE Light Layer") return false; } catch (error2) {}
    var comment = String(layer.comment || "");
    var info = acReadMetadata(comment);
    if (info.present || comment.indexOf("AC_META:") !== -1) return false;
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

function acUniqueControllerName(comp, layout) {
    var names = {ring: "Ring", globe: "Globe", depth: "Depth Flow", ellipse: "2D"};
    var base = "AutoCarousel " + names[layout] + " ";
    var number = 1;
    var used = true;
    while (used) {
        used = false;
        for (var i = 1; i <= comp.numLayers; i++) if (comp.layer(i).name === base + number) used = true;
        if (used) number++;
    }
    return base + number;
}

function acStoreCardMetadata(layer, instanceId, mode, layout) {
    var token = acBuildManagedComment(instanceId, mode, layout, "Card", {original3D: layer.threeDLayer ? "1" : "0"});
    layer.comment = acAppendMetadata(layer.comment, token);
}

function acRestoreCardMetadata(layer, instanceId, restore3D) {
    var info = acReadMetadata(layer.comment);
    if (!info.valid || info.data.id !== instanceId || info.data.role !== "Card") return;
    if (restore3D && info.data.original3D !== undefined) layer.threeDLayer = info.data.original3D === "1";
    layer.comment = acRemoveMetadata(layer.comment, instanceId);
}

function acSetOwnedExpression(property, expression, label) {
    if (!property || !property.canSetExpression) throw new Error(label + " cannot receive an expression.");
    if (property.expression) throw new Error(label + " already has an expression; AutoCarousel did not overwrite it.");
    property.expression = expression;
    try { property.expressionEnabled = true; } catch (enableError) {}
    if (property.expressionError) {
        var expressionError = property.expressionError;
        property.expression = "";
        throw new Error(label + " expression failed: " + expressionError);
    }
}

function acControlledProperties(layer, mode) {
    var names = mode === "3D" ? ["ADBE Position", "ADBE Orientation"] : ["ADBE Position", "ADBE Rotate Z", "ADBE Scale", "ADBE Opacity"];
    var result = [];
    for (var i = 0; i < names.length; i++) {
        var property = acLayerTransformProperty(layer, names[i]);
        if (property) result.push(property);
    }
    return result;
}

function acValidateCardsForExpressions(cards, mode) {
    for (var i = 0; i < cards.length; i++) {
        var properties;
        var expected;
        if (mode === "3D" && !cards[i].threeDLayer) {
            properties = [acLayerTransformProperty(cards[i], "ADBE Position")];
            expected = 1;
        } else {
            properties = acControlledProperties(cards[i], mode);
            expected = mode === "3D" ? 2 : 4;
        }
        if (properties.length !== expected) throw new Error("Layer \"" + cards[i].name + "\" lacks a required transform property.");
        for (var p = 0; p < properties.length; p++) {
            if (!properties[p].canSetExpression) throw new Error("Layer \"" + cards[i].name + "\" cannot receive expressions.");
            if (properties[p].expression) throw new Error("Layer \"" + cards[i].name + "\" already has a transform expression. Nothing was changed.");
        }
    }
}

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

function acControllerHasUserContent(controller, layout) {
    var effects = acEffects(controller);
    if (!effects || effects.numProperties !== acV9ControlNames(layout).length) return true;
    var metadata = acReadMetadata(controller.comment);
    if (metadata.valid && acTrim(acRemoveMetadata(controller.comment, metadata.data.id))) return true;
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
    if (acControllerHasUserContent(controller, info.data.layout)) {
        var effects = acEffects(controller);
        var generatedCount = acV9ControlNames(info.data.layout).length;
        for (var i = generatedCount; i >= 1; i--) effects.property(i).remove();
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
            var properties = acControlledProperties(info.cards[i], info.mode);
            for (var p = 0; p < properties.length; p++) if (acIsOwnedExpression(properties[p].expression, instanceId)) properties[p].expression = "";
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
    for (var i = 1; i <= comp.numLayers; i++) comp.layer(i).selected = false;
    matches[0].selected = true;
    return matches[0].name;
}

function acLayerAnchorInComp(layer, time) {
    var position = acLayerTransformProperty(layer, "ADBE Position").valueAtTime(time, false);
    return layer.parent ? acTransformPointThroughParents(position, layer.parent, time) : position;
}

function acTransformPointThroughParents(point, parent, time) {
    if (!parent) return point;
    var anchor = acLayerTransformProperty(parent, "ADBE Anchor Point").valueAtTime(time, false);
    var position = acLayerTransformProperty(parent, "ADBE Position").valueAtTime(time, false);
    var scale = acLayerTransformProperty(parent, "ADBE Scale").valueAtTime(time, false);
    var rotation = acLayerTransformProperty(parent, "ADBE Rotate Z").valueAtTime(time, false) * Math.PI / 180;
    var x = (point[0] - anchor[0]) * scale[0] / 100;
    var y = (point[1] - anchor[1]) * scale[1] / 100;
    var next = [position[0] + x * Math.cos(rotation) - y * Math.sin(rotation), position[1] + x * Math.sin(rotation) + y * Math.cos(rotation)];
    return parent.parent ? acTransformPointThroughParents(next, parent.parent, time) : next;
}

function acOrderEllipse(instanceId) {
    var comp = acActiveComp();
    var info = acResolveInstance(comp, instanceId);
    if (info.mode !== "2D") throw new Error("Order is available only for 2D carousels.");
    var sortable = [];
    for (var i = 0; i < info.cards.length; i++) {
        var position = acLayerAnchorInComp(info.cards[i], comp.time);
        sortable.push({layer: info.cards[i], depth: position[1]});
    }
    sortable.sort(function (a, b) { return b.depth - a.depth; });
    app.beginUndoGroup("AutoCarousel Order");
    try {
        for (var j = sortable.length - 2; j >= 0; j--) sortable[j].layer.moveBefore(sortable[j + 1].layer);
    } finally {
        app.endUndoGroup();
    }
    return {cards: sortable.length};
}
