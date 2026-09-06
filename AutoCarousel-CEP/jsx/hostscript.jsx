// AutoCarousel CEP Host Script Entry Point (ES3)
//@include "CarouselShared.jsx"
//@include "Carousel3D.jsx"
//@include "PathCarousel.jsx"

function acParseJsonArgs(str) {
    var text = String(str || "");
    var index = 0;
    var depth = 0;

    if (text.length < 2 || text.length > 65536) {
        throw new Error("AutoCarousel received an invalid panel request.");
    }

    function fail() {
        throw new Error("AutoCarousel received an invalid panel request.");
    }

    function skipWhitespace() {
        while (index < text.length &&
                (text.charAt(index) === " " ||
                text.charAt(index) === "\t" ||
                text.charAt(index) === "\r" ||
                text.charAt(index) === "\n")) {
            index++;
        }
    }

    function parseStringValue() {
        if (text.charAt(index) !== "\"") fail();
        index++;
        var result = "";
        while (index < text.length) {
            var character = text.charAt(index++);
            if (character === "\"") return result;
            if (character === "\\") {
                if (index >= text.length) fail();
                var escaped = text.charAt(index++);
                if (escaped === "\"" || escaped === "\\" ||
                        escaped === "/") {
                    result += escaped;
                } else if (escaped === "b") {
                    result += "\b";
                } else if (escaped === "f") {
                    result += "\f";
                } else if (escaped === "n") {
                    result += "\n";
                } else if (escaped === "r") {
                    result += "\r";
                } else if (escaped === "t") {
                    result += "\t";
                } else if (escaped === "u") {
                    var hex = text.substr(index, 4);
                    if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail();
                    result += String.fromCharCode(parseInt(hex, 16));
                    index += 4;
                } else {
                    fail();
                }
            } else {
                if (character.charCodeAt(0) < 32) fail();
                result += character;
            }
        }
        fail();
    }

    function parseNumberValue() {
        var start = index;
        if (text.charAt(index) === "-") index++;
        if (text.charAt(index) === "0") {
            index++;
        } else {
            if (!/[1-9]/.test(text.charAt(index))) fail();
            while (/[0-9]/.test(text.charAt(index))) index++;
        }
        if (text.charAt(index) === ".") {
            index++;
            if (!/[0-9]/.test(text.charAt(index))) fail();
            while (/[0-9]/.test(text.charAt(index))) index++;
        }
        if (text.charAt(index) === "e" || text.charAt(index) === "E") {
            index++;
            if (text.charAt(index) === "+" || text.charAt(index) === "-") {
                index++;
            }
            if (!/[0-9]/.test(text.charAt(index))) fail();
            while (/[0-9]/.test(text.charAt(index))) index++;
        }
        var number = Number(text.substring(start, index));
        if (!isFinite(number)) fail();
        return number;
    }

    function parseLiteral(literal, value) {
        if (text.substr(index, literal.length) !== literal) fail();
        index += literal.length;
        return value;
    }

    function parseArrayValue() {
        depth++;
        if (depth > 32) fail();
        var result = [];
        index++;
        skipWhitespace();
        if (text.charAt(index) === "]") {
            index++;
            depth--;
            return result;
        }
        while (index < text.length) {
            result.push(parseValue());
            skipWhitespace();
            if (text.charAt(index) === "]") {
                index++;
                depth--;
                return result;
            }
            if (text.charAt(index) !== ",") fail();
            index++;
            skipWhitespace();
        }
        fail();
    }

    function parseObjectValue() {
        depth++;
        if (depth > 32) fail();
        var result = {};
        index++;
        skipWhitespace();
        if (text.charAt(index) === "}") {
            index++;
            depth--;
            return result;
        }
        while (index < text.length) {
            var key = parseStringValue();
            if (key === "__proto__" || key === "constructor" ||
                    key === "prototype") {
                fail();
            }
            skipWhitespace();
            if (text.charAt(index) !== ":") fail();
            index++;
            skipWhitespace();
            result[key] = parseValue();
            skipWhitespace();
            if (text.charAt(index) === "}") {
                index++;
                depth--;
                return result;
            }
            if (text.charAt(index) !== ",") fail();
            index++;
            skipWhitespace();
        }
        fail();
    }

    function parseValue() {
        skipWhitespace();
        var character = text.charAt(index);
        if (character === "\"") return parseStringValue();
        if (character === "{") return parseObjectValue();
        if (character === "[") return parseArrayValue();
        if (character === "t") return parseLiteral("true", true);
        if (character === "f") return parseLiteral("false", false);
        if (character === "n") return parseLiteral("null", null);
        if (character === "-" || /[0-9]/.test(character)) {
            return parseNumberValue();
        }
        fail();
    }

    var parsed = parseValue();
    skipWhitespace();
    if (index !== text.length || parsed === null ||
            typeof parsed !== "object" || parsed instanceof Array) {
        fail();
    }
    return parsed;
}

function acHostJsonString(value) {
    var text = String(value || "");
    var output = "\"";
    for (var i = 0; i < text.length; i++) {
        var character = text.charAt(i);
        var code = text.charCodeAt(i);
        if (character === "\"" || character === "\\") {
            output += "\\" + character;
        } else if (character === "\b") {
            output += "\\b";
        } else if (character === "\f") {
            output += "\\f";
        } else if (character === "\n") {
            output += "\\n";
        } else if (character === "\r") {
            output += "\\r";
        } else if (character === "\t") {
            output += "\\t";
        } else if (code < 32) {
            var hex = code.toString(16);
            while (hex.length < 4) hex = "0" + hex;
            output += "\\u" + hex;
        } else {
            output += character;
        }
    }
    return output + "\"";
}

function acHostJsonValue(value, depth) {
    var level = depth || 0;
    if (level > 32) return "null";
    if (value === null || value === undefined) return "null";
    if (typeof value === "string") return acHostJsonString(value);
    if (typeof value === "number") return isFinite(value) ? String(value) : "null";
    if (typeof value === "boolean") return value ? "true" : "false";
    if (value instanceof Array) {
        var arrayText = "[";
        for (var i = 0; i < value.length; i++) {
            if (i > 0) arrayText += ",";
            arrayText += acHostJsonValue(value[i], level + 1);
        }
        return arrayText + "]";
    }
    if (typeof value === "object") {
        var objectText = "{";
        var count = 0;
        for (var key in value) {
            if (typeof value[key] === "function") continue;
            if (count > 0) objectText += ",";
            objectText += acHostJsonString(key) + ":" +
                acHostJsonValue(value[key], level + 1);
            count++;
        }
        return objectText + "}";
    }
    return "null";
}

function acHostErrorText(error) {
    var message = error && error.toString ? error.toString() : String(error);
    if (message.indexOf("Error: ") === 0) message = message.substring(7);
    return message;
}

function acHostErrorCode(error) {
    if (error && error.acCode) return String(error.acCode);
    var message = acHostErrorText(error).toLowerCase();
    if (message.indexOf("active composition") !== -1) return "NO_ACTIVE_COMP";
    if (message.indexOf("select at least") !== -1) return "INVALID_SELECTION";
    if (message.indexOf("duplicate") !== -1 ||
            message.indexOf("more than one") !== -1) {
        return "AMBIGUOUS_OWNERSHIP";
    }
    if (message.indexOf("not found") !== -1 ||
            message.indexOf("missing") !== -1) {
        return "MISSING_RESOURCE";
    }
    if (message.indexOf("invalid panel request") !== -1) {
        return "INVALID_BRIDGE_PAYLOAD";
    }
    return "AE_OPERATION_FAILED";
}

function acHostResult(ok, code, summary, changed, rollback,
        targetInstanceId, affectedCount, skippedCount, warnings,
        nextAction, details, data) {
    return {
        version: 1,
        ok: !!ok,
        code: String(code || (ok ? "OK" : "AE_OPERATION_FAILED")),
        summary: String(summary || ""),
        changed: !!changed,
        rollback: String(rollback || "not_needed"),
        targetInstanceId: String(targetInstanceId || ""),
        affectedCount: Math.max(0, Number(affectedCount) || 0),
        skippedCount: Math.max(0, Number(skippedCount) || 0),
        warnings: warnings || [],
        nextAction: String(nextAction || ""),
        details: String(details || ""),
        data: data === undefined ? null : data
    };
}

function acHostResultString(result) {
    return acHostJsonValue(result, 0);
}

function acHostQuerySuccess(code, summary, data, targetInstanceId,
        warnings) {
    return acHostResultString(acHostResult(
        true,
        code,
        summary,
        false,
        "not_needed",
        targetInstanceId,
        0,
        0,
        warnings || [],
        "",
        "",
        data
    ));
}

function acHostFailure(error, targetInstanceId, nextAction) {
    var state = acGetOperationState();
    var changed = state.started ? state.changed : false;
    var rollback = state.started ? state.rollback : "not_needed";
    var summary = acHostErrorText(error);
    var details = summary;
    if (state.details) details += " " + state.details;
    return acHostResultString(acHostResult(
        false,
        acHostErrorCode(error),
        summary,
        changed,
        rollback,
        targetInstanceId,
        0,
        0,
        [],
        nextAction || "Review the details, correct the issue, and try again.",
        details,
        null
    ));
}

function acHostMutationSuccess(code, summary, targetInstanceId,
        affectedCount, skippedCount, warnings, data) {
    return acHostResultString(acHostResult(
        true,
        code,
        summary,
        true,
        "not_needed",
        targetInstanceId,
        affectedCount,
        skippedCount,
        warnings || [],
        "",
        "",
        data
    ));
}

function acHostCompId(comp) {
    try { return String(comp.id); } catch(e) { return ""; }
}

function acHostAssertExpectedComp(comp, opts) {
    var expected = opts && opts.expectedCompId ?
        String(opts.expectedCompId) : "";
    if (expected && expected !== acHostCompId(comp)) {
        var error = new Error(
            "The active composition changed before the action reached After Effects."
        );
        error.acCode = "COMPOSITION_CHANGED";
        throw error;
    }
}

function acHostSelectionSummary(comp) {
    var selected = comp && comp.selectedLayers ? comp.selectedLayers : [];
    var usable3D = 0;
    var usablePath = 0;
    for (var i = 0; i < selected.length; i++) {
        if (ac3DIsVisualLayer(selected[i])) usable3D++;
        if (acPathIsVisualCard(selected[i])) usablePath++;
    }
    return {
        selectedCount: selected.length,
        usable3D: usable3D,
        usablePath: usablePath
    };
}

function cepGetManagedCarousels() {
    acResetOperationState();
    try {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return acHostQuerySuccess(
                "NO_ACTIVE_COMP",
                "No active composition.",
                {compId: "", compName: "", items: []}
            );
        }
        var carousels = acFindManagedCarousels(comp);
        var selectionSummary = acHostSelectionSummary(comp);
        return acHostQuerySuccess(
            "CAROUSELS_LISTED",
            "Found " + carousels.length + " managed carousel" +
                (carousels.length === 1 ? "." : "s."),
            {
                compId: acHostCompId(comp),
                compName: comp.name || "",
                compWidth: comp.width || 0,
                compHeight: comp.height || 0,
                selectedCount: selectionSummary.selectedCount,
                usable3D: selectionSummary.usable3D,
                usablePath: selectionSummary.usablePath,
                items: carousels
            }
        );
    } catch(e) {
        return acHostFailure(e, "", "Select a composition and refresh.");
    }
}

function cepGetActiveSelectionInfo() {
    acResetOperationState();
    try {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return acHostQuerySuccess(
                "NO_ACTIVE_COMP",
                "No active composition.",
                {instanceId: "", compId: "", compName: ""}
            );
        }
        var selectedInstanceId = "";
        var sel = comp.selectedLayers;
        if (sel.length === 1) {
            var l = sel[0];
            if (l.comment) {
                var selectedId = acCommentValue(l.comment, "AC_ID");
                if (selectedId) selectedInstanceId = selectedId;
            }
            if (!selectedInstanceId) {
                var carousels = acFindManagedCarousels(comp);
                for (var i = 0; i < carousels.length; i++) {
                    if (carousels[i].layerIndex === l.index) {
                        selectedInstanceId = carousels[i].id;
                        break;
                    }
                }
            }
        }
        var compId = "";
        try { compId = String(comp.id); } catch(compIdError) {}
        var activeSummary = acHostSelectionSummary(comp);
        return acHostQuerySuccess(
            "SELECTION_READ",
            selectedInstanceId ? "Selected carousel identified." :
                "No managed carousel is selected.",
            {
                instanceId: selectedInstanceId,
                compId: compId,
                compName: comp.name || "",
                compWidth: comp.width || 0,
                compHeight: comp.height || 0,
                selectedCount: activeSummary.selectedCount,
                usable3D: activeSummary.usable3D,
                usablePath: activeSummary.usablePath
            },
            selectedInstanceId
        );
    } catch(e) {
        return acHostFailure(e, "", "Click in the active composition and retry.");
    }
}

function cepGetMaskLayers() {
    acResetOperationState();
    try {
        var result = [];
        var comp = app.project ? app.project.activeItem : null;
        if (comp instanceof CompItem) {
            for (var ci = 1; ci <= comp.numLayers; ci++) {
                try {
                    var maskGroup = comp.layer(ci).property(
                        "ADBE Mask Parade"
                    );
                    if (maskGroup.numProperties > 0) {
                        for (var maskIndex = 1;
                                maskIndex <= maskGroup.numProperties;
                                maskIndex++) {
                            var mask = maskGroup.property(maskIndex);
                            var shapeProperty = mask ?
                                mask.property("ADBE Mask Shape") : null;
                            var shape = shapeProperty ? shapeProperty.value : null;
                            result.push({
                                layerIndex: ci,
                                layerName: comp.layer(ci).name,
                                maskIndex: maskIndex,
                                maskName: mask && mask.name ? mask.name :
                                    "Mask " + maskIndex,
                                closed: !!(shape && shape.closed === true)
                            });
                        }
                    }
                } catch(e) {}
            }
        }
        return acHostQuerySuccess(
            "MASK_LAYERS_LISTED",
            "Found " + result.length + " mask layer" +
                (result.length === 1 ? "." : "s."),
            {
                compId: comp instanceof CompItem ? acHostCompId(comp) : "",
                compName: comp instanceof CompItem ? comp.name || "" : "",
                layers: result
            }
        );
    } catch(e) {
        return acHostFailure(e, "", "Select a composition and refresh masks.");
    }
}

function acHostEffectValue(layer, name, fallback) {
    try {
        var effects = ac3DEffects(layer);
        var effect = effects ? effects.property(name) : null;
        if (effect) return effect.property(1).value;
    } catch(e) {}
    return fallback;
}

function acHostPathDepthInfo(layer) {
    var effects = ac3DEffects(layer);
    var unifiedEffect = null;
    var strengthEffect = null;
    var backSizeEffect = null;
    try { unifiedEffect = effects ? effects.property("Depth") : null; }
    catch(unifiedError) {}
    try {
        strengthEffect = effects ? effects.property("Depth Strength") : null;
    } catch(strengthError) {}
    try {
        backSizeEffect = effects ? effects.property("Back Card Size") : null;
    } catch(backSizeError) {}

    function validStaticSlider(effect) {
        if (!effect || effect.matchName !== "ADBE Slider Control") {
            return false;
        }
        var property = effect.property(1);
        return !!property && property.numKeys === 0 && !property.expression;
    }

    if (unifiedEffect && !strengthEffect && !backSizeEffect) {
        return {
            value: acPathNumber(
                acHostEffectValue(layer, "Depth", 50),
                50,
                0,
                100
            ),
            editable: validStaticSlider(unifiedEffect)
        };
    }

    var strength = acPathNumber(
        acHostEffectValue(layer, "Depth Strength", 100),
        100,
        0,
        100
    );
    var backSize = acPathNumber(
        acHostEffectValue(layer, "Back Card Size", 50),
        50,
        0,
        100
    );
    return {
        value: acPathEffectiveDepth(strength, backSize),
        editable: !unifiedEffect && validStaticSlider(strengthEffect) &&
            validStaticSlider(backSizeEffect)
    };
}

function acHost3DViewDistance(camera, controller) {
    var liveDistance = acHostEffectValue(controller, AC3D_FX_CAMERA, -1);
    if (liveDistance >= 1) return liveDistance;
    if (!camera) return 1200;
    try {
        var position = ac3DPosition(camera);
        var expr = position ? position.expression || "" : "";
        var match = expr.match(/\[0,\s*0,\s*(-?[0-9]+(?:\.[0-9]+)?)\]\s*;/);
        if (match) return Math.abs(parseFloat(match[1]));
    } catch(e) {}
    return 1200;
}

function acHost3DCardFacing(comp, instanceId) {
    var cards = acGet3DCardLayers(comp, instanceId);
    if (cards.length < 1) return "Follow Ring";
    var rotation = ac3DOrientation(cards[0]);
    if (rotation && rotation.expression &&
            acIsOwnedExpression(rotation.expression, instanceId)) {
        if (rotation.expression.indexOf("// AC_FACING=Face Camera") !== -1) {
            return "Face Camera";
        }
        return "Follow Ring";
    }
    rotation = ac3DYRotation(cards[0]);
    if (!rotation || !rotation.expression ||
            !acIsOwnedExpression(rotation.expression, instanceId)) {
        return "Keep Original";
    }
    var body = rotation.expression.replace(/^\s+|\s+$/g, "");
    if (body.substring(body.length - 2) === "0;") return "Face Camera";
    return "Follow Ring";
}

function cepGet3DCarouselSettings(jsonStr) {
    acResetOperationState();
    var targetId = "";
    try {
        var opts = acParseJsonArgs(jsonStr);
        targetId = opts.instanceId || "";
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            throw new Error("No active composition.");
        }
        acHostAssertExpectedComp(comp, opts);
        var info = acResolveInstance(comp, opts.instanceId);
        targetId = info.id;
        if (info.mode !== "3D") {
            throw new Error("The selected carousel is not 3D.");
        }
        var controller = acFindControllerLayer(comp, info.id, info.name);
        if (!controller) throw new Error("Controller not found.");
        if (acHelperHasDuplicateKnownEffectName(controller, info.id)) {
            throw new Error(
                "The carousel controls contain duplicate managed names."
            );
        }
        var camera = acFindGeneratedLayer(comp, info.id, "Camera");
        var layout = ac3DLayoutFromController(controller);
        var legacy = !acCommentValue(controller.comment, "AC_LAYOUT");
        var current3DMetadata = acReadMetadata(controller.comment);
        acValidateControllerSchema(
            controller,
            info.id,
            "3D",
            layout,
            legacy
        );
        var focusBlur = 0;
        var blurAmount = 200;
        if (camera) {
            try {
                var depthProperty = ac3DCameraOption(camera, "ADBE Camera Depth of Field", "Depth of Field");
                var apertureProperty = ac3DCameraOption(camera, "ADBE Camera Aperture", "Aperture");
                if (depthProperty) focusBlur = depthProperty.value;
                if (apertureProperty) blurAmount = apertureProperty.value * 4;
            } catch(cameraErr) {}
        }
        var size = acHostEffectValue(
            controller,
            legacy ? "Carousel Radius" : AC3D_FX_SIZE,
            500
        );
        var data = {
            compId: acHostCompId(comp),
            layout: layout,
            legacy: legacy,
            count: acGet3DCardLayers(comp, info.id).length,
            activeCard: acHostEffectValue(
                controller,
                legacy ? "Active Card" : AC3D_FX_PROGRESS,
                0
            ),
            autoMove: !!acHostEffectValue(
                controller,
                legacy ? "Auto Move" : AC3D_FX_AUTO,
                0
            ),
            speed: acHostEffectValue(
                controller,
                legacy ? "Speed (cards/sec)" : AC3D_FX_SPEED,
                0.5
            ),
            loopDuration: current3DMetadata.valid ? acHostEffectValue(
                controller,
                AC3D_FX_LOOP,
                8
            ) : null,
            size: size,
            radius: size,
            spread: acHostEffectValue(
                controller,
                legacy ? "Carousel Spread" : AC3D_FX_SPREAD,
                layout === "depth" ? 220 : 360
            ),
            tilt: acHostEffectValue(controller, AC3D_FX_TILT, 20),
            backFade: acHostEffectValue(controller, AC3D_FX_BACK_FADE, 35),
            opening: acHostEffectValue(controller, AC3D_FX_OPENING, 25),
            reverseDirection: !!acHostEffectValue(
                controller,
                AC3D_FX_DIRECTION,
                0
            ),
            viewDistance: acHost3DViewDistance(camera, controller),
            cardFacing: acHost3DCardFacing(comp, info.id),
            depthBlur: !!focusBlur,
            blurAmount: blurAmount
        };
        return acHostQuerySuccess(
            "SETTINGS_LOADED",
            "Loaded 3D carousel settings.",
            data,
            info.id
        );
    } catch(e) {
        return acHostFailure(e, targetId, "Repair or select another carousel.");
    }
}

function acHostPathPosition(layer) {
    try {
        var transform = layer.property("ADBE Transform Group");
        if (transform) return transform.property("ADBE Position");
    } catch(transformErr) {}
    try { return layer.property("Position"); } catch(positionErr) {}
    return null;
}

function acHostPathCardIndex(expression) {
    if (!expression) return -1;
    var match = expression.match(/var cardIndex\s*=\s*([0-9]+)\s*;/);
    return match ? parseInt(match[1], 10) : -1;
}

function acHostPathCards(comp, instanceId) {
    var cards = [];
    for (var i = 1; i <= comp.numLayers; i++) {
        var layer = comp.layer(i);
        var position = acHostPathPosition(layer);
        if (position && position.canSetExpression &&
                acIsOwnedExpression(position.expression, instanceId) &&
                acHostPathCardIndex(position.expression) >= 0) {
            cards.push(layer);
        }
    }
    cards.sort(function(a, b) {
        return acHostPathCardIndex(acHostPathPosition(a).expression) -
            acHostPathCardIndex(acHostPathPosition(b).expression);
    });
    return cards;
}

function acHostPathUsesGeneratedLayer(cards, instanceId) {
    var markerName = acMarkerName(AC_PATH_MARKER_PREFIX, instanceId);
    for (var i = 0; i < cards.length; i++) {
        var position = acHostPathPosition(cards[i]);
        if (position && position.expression &&
                position.expression.indexOf(markerName) !== -1) return true;
    }
    return false;
}

function acHostPathShapeInfo(comp, instanceId, instanceName, usesGeneratedLayer) {
    var pathLayer = acFindGeneratedLayer(comp, instanceId, "Path");
    if (!pathLayer && acIsLegacyInstanceId(instanceId)) {
        try { pathLayer = comp.layer(acGetPathName(instanceId, instanceName)); }
        catch(pathErr) { pathLayer = null; }
    }
    if (!pathLayer) {
        if (usesGeneratedLayer) {
            throw new Error("The generated path layer is missing. Recreate or repair the rig.");
        }
        return {shape: "custom", width: 600, height: 350};
    }

    try {
        var masks = pathLayer.property("ADBE Mask Parade");
        var shapeValue = masks.property(1).property("ADBE Mask Shape").value;
        var vertices = shapeValue.vertices;
        var minX = vertices[0][0];
        var maxX = minX;
        var minY = vertices[0][1];
        var maxY = minY;
        for (var i = 1; i < vertices.length; i++) {
            minX = Math.min(minX, vertices[i][0]);
            maxX = Math.max(maxX, vertices[i][0]);
            minY = Math.min(minY, vertices[i][1]);
            maxY = Math.max(maxY, vertices[i][1]);
        }
        var shapeName = "";
        var pathMetadata = acReadMetadata(pathLayer.comment);
        var hasCurvedTangents = false;
        var shapeInTangents = shapeValue.inTangents || [];
        var shapeOutTangents = shapeValue.outTangents || [];
        for (var curveIndex = 0;
                curveIndex < vertices.length;
                curveIndex++) {
            var shapeIn = shapeInTangents[curveIndex] || [0, 0];
            var shapeOut = shapeOutTangents[curveIndex] || [0, 0];
            if (Math.abs(shapeIn[0]) > 0.001 ||
                    Math.abs(shapeIn[1]) > 0.001 ||
                    Math.abs(shapeOut[0]) > 0.001 ||
                    Math.abs(shapeOut[1]) > 0.001) {
                hasCurvedTangents = true;
                break;
            }
        }
        if (vertices.length === 4 && hasCurvedTangents &&
                pathMetadata.valid &&
                (pathMetadata.data.pathKind === "circle" ||
                pathMetadata.data.pathKind === "oval")) {
            shapeName = pathMetadata.data.pathKind;
        } else if (vertices.length === 36) {
            shapeName = "oval";
        } else if (vertices.length === 4) {
            shapeName = "legacy";
            if (hasCurvedTangents) shapeName = "circle";
        } else {
            throw new Error("The generated path geometry is not a supported Circle or Oval.");
        }
        return {
            shape: shapeName,
            width: Math.max(1, maxX - minX),
            height: Math.max(1, maxY - minY)
        };
    } catch(shapeErr) {
        throw new Error("Could not read the generated path: " + shapeErr.toString());
    }
}

function cepGetPathCarouselSettings(jsonStr) {
    acResetOperationState();
    var targetId = "";
    try {
        var opts = acParseJsonArgs(jsonStr);
        targetId = opts.instanceId || "";
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            throw new Error("No active composition.");
        }
        acHostAssertExpectedComp(comp, opts);
        var info = acResolveInstance(comp, opts.instanceId);
        targetId = info.id;
        if (info.mode !== "Path") {
            throw new Error("The selected carousel is not 2D.");
        }
        var controller = acFindControllerLayer(comp, info.id, info.name);
        if (!controller) throw new Error("Controller not found.");
        if (acHelperHasDuplicateKnownEffectName(controller, info.id)) {
            throw new Error(
                "The carousel controls contain duplicate managed names."
            );
        }
        acValidateControllerSchema(
            controller,
            info.id,
            "Path",
            "",
            acIsLegacyInstanceId(info.id)
        );
        var cards = acHostPathCards(comp, info.id);
        var shapeInfo = acHostPathShapeInfo(
            comp,
            info.id,
            info.name,
            acHostPathUsesGeneratedLayer(cards, info.id)
        );
        var depthInfo = acHostPathDepthInfo(controller);
        var currentPathMetadata = acReadMetadata(controller.comment);
        var data = {
            compId: acHostCompId(comp),
            shape: shapeInfo.shape,
            count: cards.length,
            activeCard: acHostEffectValue(controller, "Active Card", 0),
            autoMove: !!acHostEffectValue(controller, "Auto Move", 0),
            speed: acHostEffectValue(controller, "Speed (cards/sec)", 0.5),
            loopDuration: currentPathMetadata.valid ? acHostEffectValue(
                controller,
                AC_PATH_FX_LOOP,
                8
            ) : null,
            reverseDirection: currentPathMetadata.valid ?
                !!acHostEffectValue(
                    controller,
                    AC_PATH_FX_DIRECTION,
                    0
                ) : false,
            pathWidth: shapeInfo.width,
            pathHeight: shapeInfo.height,
            depth: depthInfo.value,
            depthEditable: depthInfo.editable,
            depthStrength: acHostEffectValue(
                controller,
                "Depth Strength",
                100
            ),
            backCardSize: acHostEffectValue(
                controller,
                "Back Card Size",
                50
            ),
            followPathDir: acHostEffectValue(
                controller,
                "Follow Path Direction",
                100
            ),
            startPosDeg: acHostEffectValue(
                controller,
                "Path Start Position",
                0
            ),
            highlightActive: !!acHostEffectValue(
                controller,
                "Highlight Active Card",
                0
            ),
            activeCardScale: acHostEffectValue(
                controller,
                "Active Card Scale",
                15
            ),
            activeCardOpac: acHostEffectValue(
                controller,
                "Active Card Opacity",
                20
            ),
            rotationOffset: currentPathMetadata.valid ? acHostEffectValue(
                controller,
                "Rotation offset",
                0
            ) : 0,
            scaleCurve: currentPathMetadata.valid ? acHostEffectValue(
                controller,
                "Scale curve (set in panel)",
                1
            ) : 1,
            fadeCurve: currentPathMetadata.valid ? acHostEffectValue(
                controller,
                "Fade curve (set in panel)",
                1
            ) : 1
        };
        return acHostQuerySuccess(
            "SETTINGS_LOADED",
            "Loaded 2D carousel settings.",
            data,
            info.id
        );
    } catch(e) {
        return acHostFailure(e, targetId, "Repair or select another carousel.");
    }
}

function cepFit3DLayout(jsonStr) {
    acResetOperationState();
    var targetId = "";
    try {
        var opts = acParseJsonArgs(jsonStr);
        targetId = opts.instanceId && opts.instanceId !== "new" ?
            opts.instanceId : "";
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            throw new Error("No active composition.");
        }
        acHostAssertExpectedComp(comp, opts);
        var layers;
        if (opts.instanceId && opts.instanceId !== "new") {
            var info = acResolveInstance(comp, opts.instanceId);
            targetId = info.id;
            layers = acGet3DCardLayers(comp, info.id);
        } else {
            layers = acGetSelected3DFitLayers(comp);
        }
        var fitSettings = {
            spread: opts.spread,
            opening: opts.opening,
            padding: opts.padding
        };
        var fit = acCalculate3DFit(comp, layers, opts.layout || "ring", fitSettings);
        fit.compId = acHostCompId(comp);
        return acHostQuerySuccess(
            "FIT_CALCULATED",
            "Calculated Fit for " + fit.count +
                (fit.count === 1 ? " card." : " cards."),
            fit,
            targetId
        );
    } catch(e) {
        return acHostFailure(e, targetId, "Select usable cards and retry Fit.");
    }
}

function cepCreateCarousel(jsonStr) {
    acResetOperationState();
    var targetId = "";
    try {
        var opts = acParseJsonArgs(jsonStr);
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            throw new Error("Please select an active composition.");
        }
        acHostAssertExpectedComp(comp, opts);
        targetId = acValidateInstanceId(
            opts.instanceId || acGenerateInstanceId(comp)
        );
        opts.instanceId = targetId;
        var selectedCount = comp.selectedLayers.length;
        var usableCount = 0;
        var selectedIndex;
        if (opts.mode === "3D") {
            for (selectedIndex = 0;
                    selectedIndex < selectedCount;
                    selectedIndex++) {
                if (ac3DIsVisualLayer(comp.selectedLayers[selectedIndex])) {
                    usableCount++;
                }
            }
            var result3D = build3DCarousel(opts);
            return acHostMutationSuccess(
                "CAROUSEL_CREATED",
                result3D,
                targetId,
                usableCount,
                selectedCount - usableCount,
                [],
                {instanceId: targetId, mode: "3D"}
            );
        } else if (opts.mode === "Path") {
            for (selectedIndex = 0;
                    selectedIndex < selectedCount;
                    selectedIndex++) {
                if (acPathIsVisualCard(comp.selectedLayers[selectedIndex])) {
                    usableCount++;
                }
            }
            var resultPath = buildPathCarousel(opts);
            return acHostMutationSuccess(
                "CAROUSEL_CREATED",
                resultPath,
                targetId,
                usableCount,
                selectedCount - usableCount,
                [],
                {instanceId: targetId, mode: "Path"}
            );
        }
        throw new Error("Choose either 3D carousel or 2D carousel.");
    } catch(e) {
        return acHostFailure(e, targetId, "Correct the selection or settings and retry Create.");
    }
}

function cepUpdateCarousel(jsonStr) {
    acResetOperationState();
    var targetId = "";
    try {
        var opts = acParseJsonArgs(jsonStr);
        targetId = opts.instanceId || "";
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            throw new Error("Please select an active composition.");
        }
        acHostAssertExpectedComp(comp, opts);
        var info = acResolveInstance(comp, targetId);
        targetId = info.id;
        if (opts.mode === "3D") {
            var count3D = acGet3DCardLayers(comp, targetId).length;
            var result3D = update3DCarousel(opts);
            return acHostMutationSuccess(
                "CAROUSEL_UPDATED",
                result3D,
                targetId,
                count3D,
                0,
                [],
                {instanceId: targetId, mode: "3D"}
            );
        } else if (opts.mode === "Path") {
            var countPath = acHostPathCards(comp, targetId).length;
            var resultPath = updatePathCarousel(opts);
            return acHostMutationSuccess(
                "CAROUSEL_UPDATED",
                resultPath,
                targetId,
                countPath,
                0,
                [],
                {instanceId: targetId, mode: "Path"}
            );
        }
        throw new Error("Choose either 3D carousel or 2D carousel.");
    } catch(e) {
        return acHostFailure(e, targetId, "Repair the rig or correct the staged settings.");
    }
}

function acHostOwnedCardCount(comp, instanceId) {
    var count = 0;
    for (var i = 1; i <= comp.numLayers; i++) {
        var layer = comp.layer(i);
        var position = acLayerTransformProperty(layer, "ADBE Position");
        if (position && position.canSetExpression &&
                acIsOwnedExpression(position.expression, instanceId)) {
            count++;
        }
    }
    return count;
}

function cepBakeCarousel(jsonStr) {
    acResetOperationState();
    var targetId = "";
    try {
        var opts = acParseJsonArgs(jsonStr);
        var instanceId = opts.instanceId || opts.instanceName;
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            throw new Error("Please select an active composition.");
        }
        acHostAssertExpectedComp(comp, opts);
        var info = acResolveInstance(comp, instanceId);
        targetId = info.id;
        var affected = acHostOwnedCardCount(comp, targetId);
        var result = acBakeCarouselInstance(targetId);
        return acHostMutationSuccess(
            "CAROUSEL_BAKED",
            result,
            targetId,
            affected,
            0,
            [],
            {instanceId: targetId}
        );
    } catch(e) {
        return acHostFailure(e, targetId, "Resolve the conflict or shorten the work area and retry.");
    }
}

function cepFreezeCarousel(jsonStr) {
    acResetOperationState();
    var targetId = "";
    try {
        var opts = acParseJsonArgs(jsonStr);
        var instanceId = opts.instanceId || opts.instanceName;
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            throw new Error("Please select an active composition.");
        }
        acHostAssertExpectedComp(comp, opts);
        var info = acResolveInstance(comp, instanceId);
        targetId = info.id;
        var affected = acHostOwnedCardCount(comp, targetId);
        var result = acFreezeCarouselInstance(targetId);
        return acHostMutationSuccess(
            "CAROUSEL_FROZEN",
            result,
            targetId,
            affected,
            0,
            [],
            {instanceId: targetId, time: comp.time}
        );
    } catch(e) {
        return acHostFailure(e, targetId, "Remove keys or use Bake work area, then retry.");
    }
}

function cepRemoveCarousel(jsonStr) {
    acResetOperationState();
    var targetId = "";
    try {
        var opts = acParseJsonArgs(jsonStr);
        var instanceId = opts.instanceId || opts.instanceName;
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            throw new Error("Please select an active composition.");
        }
        acHostAssertExpectedComp(comp, opts);
        var info = acFindCleanupInstance(comp, instanceId);
        if (!info) {
            throw new Error("No managed carousel matching \"" +
                instanceId + "\" was found in this composition.");
        }
        targetId = info.id;
        var affected = acHostOwnedCardCount(comp, targetId);
        var result = acRemoveCarouselInstance(targetId);
        return acHostMutationSuccess(
            "CAROUSEL_REMOVED",
            result,
            targetId,
            affected,
            0,
            [],
            {instanceId: targetId}
        );
    } catch(e) {
        return acHostFailure(e, targetId, "Refresh the carousel list and inspect the target rig.");
    }
}

function cepSyncLayerStacking(jsonStr) {
    acResetOperationState();
    var targetId = "";
    try {
        var opts = acParseJsonArgs(jsonStr);
        var instanceId = opts.instanceId || opts.instanceName;
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            throw new Error("Please select an active composition.");
        }
        acHostAssertExpectedComp(comp, opts);
        var info = acResolveInstance(comp, instanceId);
        targetId = info.id;
        var affected = acHostPathCards(comp, targetId).length;
        var result = syncPathLayerStacking(targetId);
        return acHostMutationSuccess(
            "LAYER_ORDER_SYNCED",
            result,
            targetId,
            affected,
            0,
            [],
            {instanceId: targetId}
        );
    } catch(e) {
        return acHostFailure(e, targetId, "Repair the rig or select another 2D carousel.");
    }
}

function cepRepairCarousel(jsonStr) {
    acResetOperationState();
    var targetId = "";
    try {
        var opts = acParseJsonArgs(jsonStr);
        targetId = opts.instanceId || "";
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            throw new Error("Please select an active composition.");
        }
        acHostAssertExpectedComp(comp, opts);
        var result = acRepairCarouselInstance(targetId);
        return acHostMutationSuccess(
            "CAROUSEL_REPAIRED",
            result,
            targetId,
            1,
            0,
            [],
            {instanceId: targetId}
        );
    } catch(e) {
        return acHostFailure(e, targetId, "Inspect the health details or recreate the rig.");
    }
}

function cepRenameCarousel(jsonStr) {
    acResetOperationState();
    var targetId = "";
    try {
        var opts = acParseJsonArgs(jsonStr);
        targetId = opts.instanceId || "";
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            throw new Error("Please select an active composition.");
        }
        acHostAssertExpectedComp(comp, opts);
        var result = acRenameCarouselInstance(targetId, opts.name);
        return acHostMutationSuccess(
            "CAROUSEL_RENAMED",
            result,
            targetId,
            1,
            0,
            [],
            {instanceId: targetId, name: acSanitizeName(opts.name)}
        );
    } catch(e) {
        return acHostFailure(e, targetId, "Enter another name or refresh the target.");
    }
}

function cepSelectController(jsonStr) {
    acResetOperationState();
    var targetId = "";
    try {
        var opts = acParseJsonArgs(jsonStr);
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            throw new Error("No active composition.");
        }
        acHostAssertExpectedComp(comp, opts);
        var info = acResolveInstance(comp, opts.instanceId);
        targetId = info.id;
        var ctrl = acFindControllerLayer(comp, info.id, info.name);
        if (ctrl) {
            for (var i = 1; i <= comp.numLayers; i++) comp.layer(i).selected = false;
            ctrl.selected = true;
            return acHostMutationSuccess(
                "CONTROLLER_SELECTED",
                "Controller selected.",
                targetId,
                1,
                0,
                [],
                {instanceId: targetId}
            );
        } else {
            throw new Error("Controller not found.");
        }
    } catch(e) {
        return acHostFailure(e, targetId, "Repair the rig or select another carousel.");
    }
}
