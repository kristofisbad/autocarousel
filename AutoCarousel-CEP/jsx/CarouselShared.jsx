// AutoCarousel - Shared ExtendScript Helpers (ES3)
var AC_TAG_PREFIX = "// AutoCarousel:";
var AC_TAG_V3 = "// AutoCarousel:v3";
var AC_LEGACY_TAG_PREFIX = "// CoverflowCarousel:";
var AC_META_PREFIX = "AC_META:v8|";
var AC_META_VERSION = 8;
var AC_CONTROLLER_MARKER_PREFIX = "AC Ctrl ";
var AC_PATH_MARKER_PREFIX = "AC Path ";
var AC_INSTANCE_COUNTER = 0;
var AC_MAX_BAKE_SAMPLES = 10000;
var AC_BAKE_POSITION_TOLERANCE = 0.5;
var AC_BAKE_VALUE_TOLERANCE = 0.1;
var AC_OPERATION_STATE = null;

function acResetOperationState() {
    AC_OPERATION_STATE = {
        started: false,
        changed: false,
        rollback: "not_needed",
        details: ""
    };
    return AC_OPERATION_STATE;
}

function acMarkMutationStarted() {
    if (!AC_OPERATION_STATE) acResetOperationState();
    AC_OPERATION_STATE.started = true;
    AC_OPERATION_STATE.changed = true;
    AC_OPERATION_STATE.rollback = "unknown";
}

function acMarkMutationSucceeded() {
    if (!AC_OPERATION_STATE) acResetOperationState();
    AC_OPERATION_STATE.started = true;
    AC_OPERATION_STATE.changed = true;
    AC_OPERATION_STATE.rollback = "not_needed";
}

function acMarkRollbackResult(complete, details) {
    if (!AC_OPERATION_STATE) acResetOperationState();
    AC_OPERATION_STATE.started = true;
    AC_OPERATION_STATE.changed = !complete;
    AC_OPERATION_STATE.rollback = complete ? "complete" : "failed";
    AC_OPERATION_STATE.details = String(details || "");
}

function acGetOperationState() {
    if (!AC_OPERATION_STATE) acResetOperationState();
    return AC_OPERATION_STATE;
}

function acArrayIndexOf(arr, val) {
    if (!arr) return -1;
    for (var i = 0; i < arr.length; i++) {
        if (arr[i] === val) return i;
    }
    return -1;
}

function acMetadataFieldName(key) {
    var fields = {
        AC_ID: "id",
        AC_MODE: "mode",
        AC_NAME: "name",
        AC_ROLE: "role",
        AC_LAYOUT: "layout"
    };
    return fields[key] || "";
}

function acEncodeMetadataValue(value) {
    var text = String(value === undefined || value === null ? "" : value);
    var result = "";
    for (var i = 0; i < text.length; i++) {
        var character = text.charAt(i);
        var code = text.charCodeAt(i);
        if ((code >= 48 && code <= 57) ||
                (code >= 65 && code <= 90) ||
                (code >= 97 && code <= 122) ||
                character === "_" || character === "-" ||
                character === ".") {
            result += character;
        } else {
            var hex = code.toString(16).toUpperCase();
            while (hex.length < 4) hex = "0" + hex;
            result += "%" + hex;
        }
    }
    return result;
}

function acDecodeMetadataValue(value) {
    var text = String(value || "");
    var result = "";
    var index = 0;
    while (index < text.length) {
        if (text.charAt(index) === "%") {
            var hex = text.substr(index + 1, 4);
            if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
                throw new Error("AutoCarousel metadata contains invalid encoding.");
            }
            result += String.fromCharCode(parseInt(hex, 16));
            index += 5;
        } else {
            result += text.charAt(index);
            index++;
        }
    }
    return result;
}

function acMetadataChecksum(value) {
    var text = String(value || "");
    var hash = 5381;
    for (var i = 0; i < text.length; i++) {
        hash = (((hash << 5) + hash) ^ text.charCodeAt(i)) & 0x7fffffff;
    }
    return hash.toString(16);
}

function acIsCommentBoundary(character) {
    return character === "" || character === " " || character === "\t" ||
        character === "\r" || character === "\n" || character === ";";
}

function acMetadataTokenIndexes(comment) {
    var text = String(comment || "");
    var indexes = [];
    var index = text.indexOf(AC_META_PREFIX);
    while (index !== -1) {
        if (index === 0 || acIsCommentBoundary(text.charAt(index - 1))) {
            indexes.push(index);
        }
        index = text.indexOf(AC_META_PREFIX, index + AC_META_PREFIX.length);
    }
    return indexes;
}

function acBuildMetadata(data) {
    var id = acValidateInstanceId(data ? data.id : "");
    var required = ["mode", "name", "role"];
    for (var requiredIndex = 0;
            requiredIndex < required.length;
            requiredIndex++) {
        if (!data || data[required[requiredIndex]] === undefined ||
                data[required[requiredIndex]] === null ||
                String(data[required[requiredIndex]]) === "") {
            throw new Error("AutoCarousel metadata is missing " +
                required[requiredIndex] + ".");
        }
    }
    var order = [
        "id",
        "mode",
        "name",
        "role",
        "layout",
        "pathKind",
        "maskLayer",
        "maskIndex",
        "maskName",
        "original3D"
    ];
    var parts = [];
    for (var i = 0; i < order.length; i++) {
        var key = order[i];
        var fieldValue = key === "id" ? id : data[key];
        if (fieldValue !== undefined && fieldValue !== null &&
                String(fieldValue) !== "") {
            parts.push(key + "=" + acEncodeMetadataValue(fieldValue));
        }
    }
    var payload = parts.join("|");
    return AC_META_PREFIX + payload + "|check=" +
        acMetadataChecksum(payload) + ";";
}

function acReadMetadata(comment) {
    var text = String(comment || "");
    var indexes = acMetadataTokenIndexes(text);
    if (indexes.length === 0) {
        return {present: false, valid: false, duplicate: false, data: null};
    }
    if (indexes.length !== 1) {
        return {present: true, valid: false, duplicate: true, data: null};
    }
    var start = indexes[0];
    var end = text.indexOf(";", start);
    if (end === -1) {
        return {present: true, valid: false, duplicate: false, data: null};
    }
    var body = text.substring(start + AC_META_PREFIX.length, end);
    var checkMarker = "|check=";
    var checkIndex = body.lastIndexOf(checkMarker);
    if (checkIndex === -1) {
        return {present: true, valid: false, duplicate: false, data: null};
    }
    var payload = body.substring(0, checkIndex);
    var checksum = body.substring(checkIndex + checkMarker.length);
    if (!checksum || acMetadataChecksum(payload) !== checksum) {
        return {present: true, valid: false, duplicate: false, data: null};
    }
    var pairs = payload.split("|");
    var data = {};
    for (var i = 0; i < pairs.length; i++) {
        var equals = pairs[i].indexOf("=");
        if (equals < 1) {
            return {present: true, valid: false, duplicate: false, data: null};
        }
        var key = pairs[i].substring(0, equals);
        if (data[key] !== undefined || !/^[a-zA-Z][a-zA-Z0-9]*$/.test(key)) {
            return {present: true, valid: false, duplicate: false, data: null};
        }
        try {
            data[key] = acDecodeMetadataValue(
                pairs[i].substring(equals + 1)
            );
        } catch(decodeError) {
            return {present: true, valid: false, duplicate: false, data: null};
        }
    }
    if (!data.id || !data.mode || !data.name || !data.role) {
        return {present: true, valid: false, duplicate: false, data: null};
    }
    try { acValidateInstanceId(data.id); }
    catch(idError) {
        return {present: true, valid: false, duplicate: false, data: null};
    }
    return {
        present: true,
        valid: true,
        duplicate: false,
        data: data,
        start: start,
        end: end + 1
    };
}

function acAppendCommentToken(comment, token) {
    var text = String(comment || "");
    if (text.length > 0 && !acIsCommentBoundary(
            text.charAt(text.length - 1)
        )) {
        text += " ";
    } else if (text.length > 0 && text.charAt(text.length - 1) !== " ") {
        text += " ";
    }
    return text + token;
}

function acRemoveMetadata(comment, expectedInstanceId) {
    var text = String(comment || "");
    var metadata = acReadMetadata(text);
    if (!metadata.valid || (expectedInstanceId &&
            metadata.data.id !== expectedInstanceId)) {
        return text;
    }
    var before = text.substring(0, metadata.start);
    var after = text.substring(metadata.end);
    if (before.charAt(before.length - 1) === " " && after.charAt(0) === " ") {
        after = after.substring(1);
    }
    return (before + after).replace(/^\s+|\s+$/g, "");
}

function acReplaceMetadata(comment, data) {
    var text = String(comment || "");
    var current = acReadMetadata(text);
    if (current.present && !current.valid) {
        throw new Error("AutoCarousel metadata is corrupt or duplicated.");
    }
    if (current.valid) text = acRemoveMetadata(text, current.data.id);
    return acAppendCommentToken(text, acBuildMetadata(data));
}

function acValidateInstanceId(value) {
    var instanceId = String(value || "");
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(instanceId)) {
        throw new Error("AutoCarousel received an invalid carousel ID.");
    }
    return instanceId;
}

function acBooleanOption(value, fallback, label) {
    if (value === undefined || value === null) return !!fallback;
    if (value === true || value === 1) return true;
    if (value === false || value === 0) return false;
    throw new Error((label || "Boolean option") +
        " must be true or false.");
}

function acCaptureSelection(comp) {
    var snapshot = [];
    if (!comp || !(comp instanceof CompItem)) return snapshot;
    var selected = comp.selectedLayers;
    for (var i = 0; i < selected.length; i++) {
        var selectedProperties = [];
        try {
            var properties = selected[i].selectedProperties;
            for (var p = 0; p < properties.length; p++) {
                selectedProperties.push(properties[p]);
            }
        } catch(propertyError) {}
        snapshot.push({
            layer: selected[i],
            properties: selectedProperties
        });
    }
    return snapshot;
}

function acRestoreSelection(comp, snapshot) {
    if (!comp || !(comp instanceof CompItem)) return;
    for (var i = 1; i <= comp.numLayers; i++) {
        try { comp.layer(i).selected = false; } catch(clearError) {}
    }
    for (i = 0; i < snapshot.length; i++) {
        try {
            snapshot[i].layer.selected = true;
            for (var p = 0; p < snapshot[i].properties.length; p++) {
                try { snapshot[i].properties[p].selected = true; }
                catch(propertyError) {}
            }
        } catch(layerError) {}
    }
}

function acLayerTransformProperty(layer, matchName) {
    if (!layer) return null;
    try {
        var transform = layer.property("ADBE Transform Group");
        if (transform) {
            var nested = transform.property(matchName);
            if (nested) return nested;
        }
    } catch(transformError) {}
    try {
        var direct = layer.property(matchName);
        if (direct) return direct;
    } catch(directError) {}
    var displayNames = {
        "ADBE Position": "Position",
        "ADBE Rotate Z": "Rotation",
        "ADBE Rotate Y": "Y Rotation",
        "ADBE Orientation": "Orientation",
        "ADBE Scale": "Scale",
        "ADBE Opacity": "Opacity",
        "ADBE Point of Interest": "Point of Interest"
    };
    try { return layer.property(displayNames[matchName]); } catch(displayError) {}
    return null;
}

function acManagedLayerProperties(layer) {
    var definitions = [
        {label: "Position", matchName: "ADBE Position", dimensions: layer && layer.threeDLayer ? 3 : 2, tolerance: AC_BAKE_POSITION_TOLERANCE, angles: false},
        {label: "Rotation", matchName: "ADBE Rotate Z", dimensions: 1, tolerance: AC_BAKE_VALUE_TOLERANCE, angles: true},
        {label: "Y Rotation", matchName: "ADBE Rotate Y", dimensions: 1, tolerance: AC_BAKE_VALUE_TOLERANCE, angles: true},
        {label: "Orientation", matchName: "ADBE Orientation", dimensions: 3, tolerance: AC_BAKE_VALUE_TOLERANCE, angles: true},
        {label: "Scale", matchName: "ADBE Scale", dimensions: layer && layer.threeDLayer ? 3 : 2, tolerance: AC_BAKE_VALUE_TOLERANCE, angles: false},
        {label: "Opacity", matchName: "ADBE Opacity", dimensions: 1, tolerance: AC_BAKE_VALUE_TOLERANCE, angles: false},
        {label: "Point of Interest", matchName: "ADBE Point of Interest", dimensions: 3, tolerance: AC_BAKE_POSITION_TOLERANCE, angles: false}
    ];
    var result = [];
    for (var i = 0; i < definitions.length; i++) {
        var property = acLayerTransformProperty(layer, definitions[i].matchName);
        if (property) {
            result.push({
                property: property,
                label: definitions[i].label,
                matchName: definitions[i].matchName,
                dimensions: definitions[i].dimensions,
                tolerance: definitions[i].tolerance,
                angles: definitions[i].angles
            });
        }
    }
    return result;
}

function acSanitizeName(name) {
    name = String(name || "").replace(/[\r\n]+/g, " ");
    return name.replace(/^\s+|\s+$/g, "");
}

function acEscExpr(s) {
    return String(s)
        .replace(/\\/g, "\\\\")
        .replace(/"/g, "\\\"")
        .replace(/\r/g, "\\r")
        .replace(/\n/g, "\\n");
}

function acGetControllerName(id, name) {
    return "Carousel Controller [" + (name || id) + "]";
}

function acGetCameraName(id, name) {
    return "Carousel Camera [" + (name || id) + "]";
}

function acGetPathName(id, name) {
    return "Carousel Path [" + (name || id) + "]";
}

function acBuildTagPrefix(id) {
    return AC_TAG_V3 + ":id=" + id;
}

function acGenerateInstanceId(comp) {
    var id = "";
    var exists = true;
    while (exists) {
        AC_INSTANCE_COUNTER++;
        id = "ac_" + new Date().getTime() + "_" + AC_INSTANCE_COUNTER;
        exists = false;
        if (comp && comp instanceof CompItem) {
            var carousels = acFindManagedCarousels(comp);
            for (var i = 0; i < carousels.length; i++) {
                if (carousels[i].id === id) {
                    exists = true;
                    break;
                }
            }
        }
    }
    return id;
}

// Generated expressions are always "<tag>\n<body>", so ownership is decided on
// the first line alone. Comparing the whole tag line (instead of indexOf) keeps
// id "ac_1" from matching id "ac_10"'s expressions.
function acExpressionTagLine(expr) {
    var nl = expr.indexOf("\n");
    return (nl === -1) ? expr : expr.substring(0, nl);
}

// Rigs built before per-instance ids existed get a synthetic "legacy_<name>" id
// from acFindManagedCarousels; their expressions carry no ":id=" token.
function acIsLegacyInstanceId(instanceId) {
    return !!instanceId && String(instanceId).indexOf("legacy_") === 0;
}

function acIsLegacyOwnedExpression(expr) {
    var tagLine = acExpressionTagLine(expr);
    if (tagLine.indexOf(AC_LEGACY_TAG_PREFIX) === 0) return true;
    return (tagLine.indexOf(AC_TAG_PREFIX) === 0 && tagLine.indexOf(":id=") === -1);
}

function acExpressionInstanceId(expr) {
    if (!expr || typeof expr !== "string") return "";
    var tagLine = acExpressionTagLine(expr);
    if (tagLine.indexOf(AC_TAG_PREFIX) !== 0) return "";
    var marker = ":id=";
    var idx = tagLine.indexOf(marker);
    if (idx === -1) return "";
    return tagLine.substring(idx + marker.length);
}

function acIsOwnedExpression(expr, instanceId) {
    if (!expr || typeof expr !== "string") return false;
    if (!instanceId) {
        var anyTag = acExpressionTagLine(expr);
        return (anyTag.indexOf(AC_TAG_PREFIX) === 0 || anyTag.indexOf(AC_LEGACY_TAG_PREFIX) === 0);
    }
    if (acIsLegacyInstanceId(instanceId)) return acIsLegacyOwnedExpression(expr);
    return acExpressionInstanceId(expr) === instanceId;
}

function acLayerHasManagedResource(layer) {
    if (!layer) return false;
    var comment = String(layer.comment || "");
    var current = acReadMetadata(comment);
    if (current.present) return true;
    if (acCommentValue(comment, "AC_ID") ||
            acCommentValue(comment, "AC_CARD_ID")) {
        return true;
    }
    var entries = acManagedLayerProperties(layer);
    for (var i = 0; i < entries.length; i++) {
        try {
            if (entries[i].property.canSetExpression &&
                    acIsOwnedExpression(
                        entries[i].property.expression,
                        null
                    )) {
                return true;
            }
        } catch(expressionError) {}
    }
    try {
        var effects = layer.property("ADBE Effect Parade");
        for (var effectIndex = 1;
                effects && effectIndex <= effects.numProperties;
                effectIndex++) {
            var effectName = String(effects.property(effectIndex).name || "");
            if (effectName.indexOf(AC_CONTROLLER_MARKER_PREFIX) === 0 ||
                    effectName.indexOf(AC_PATH_MARKER_PREFIX) === 0) {
                return true;
            }
        }
    } catch(markerError) {}
    return false;
}

function acCommentMarkerIndex(comment, marker, startIndex) {
    var text = String(comment || "");
    var index = text.indexOf(marker, startIndex || 0);
    while (index !== -1) {
        if (index === 0) return index;
        var before = text.charAt(index - 1);
        if (before === " " || before === "\t" || before === "\r" ||
                before === "\n" || before === ";") {
            return index;
        }
        index = text.indexOf(marker, index + marker.length);
    }
    return -1;
}

function acCommentValue(comment, key) {
    if (!comment) return "";
    var metadataField = acMetadataFieldName(key);
    if (metadataField) {
        var current = acReadMetadata(comment);
        if (current.valid && current.data[metadataField] !== undefined) {
            return current.data[metadataField];
        }
    }
    var marker = key + "=";
    var idx = acCommentMarkerIndex(comment, marker, 0);
    if (idx === -1) return "";
    var value = comment.substring(idx + marker.length);
    var semi = value.indexOf(";");
    if (semi !== -1) value = value.substring(0, semi);
    return value;
}

function acBuildManagedComment(instanceId, mode, instanceName, role, details) {
    var data = {
        id: instanceId,
        mode: mode,
        name: instanceName,
        role: role
    };
    if (details) {
        if (details.layout !== undefined) data.layout = details.layout;
        if (details.pathKind !== undefined) data.pathKind = details.pathKind;
        if (details.maskLayer !== undefined) data.maskLayer = details.maskLayer;
        if (details.maskIndex !== undefined) data.maskIndex = details.maskIndex;
        if (details.maskName !== undefined) data.maskName = details.maskName;
        if (details.original3D !== undefined) data.original3D = details.original3D;
    }
    return acBuildMetadata(data);
}

function acEnsureManagedComment(layer, instanceId, mode, instanceName, role) {
    if (!layer) return;
    var current = acReadMetadata(layer.comment);
    if (current.valid && current.data.id === instanceId &&
            current.data.role === role && current.data.mode === mode &&
            current.data.name === instanceName) {
        return;
    }
    if (current.present && !current.valid) {
        throw new Error("The AutoCarousel metadata on layer \"" +
            layer.name + "\" is corrupt or duplicated.");
    }
    var legacyId = acCommentValue(layer.comment, "AC_ID");
    if (legacyId && legacyId !== instanceId) {
        throw new Error("Layer \"" + layer.name +
            "\" belongs to a different carousel.");
    }
    var existing = layer.comment || "";
    existing = acStripCommentKey(existing, "AC_ID", instanceId);
    existing = acStripCommentKey(existing, "AC_MODE");
    existing = acStripCommentKey(existing, "AC_NAME");
    existing = acStripCommentKey(existing, "AC_ROLE");
    existing = acStripCommentKey(existing, "AC_LAYOUT");
    layer.comment = acReplaceMetadata(existing, {
        id: instanceId,
        mode: mode,
        name: instanceName,
        role: role
    });
}

function acLayerRole(layer) {
    return layer ? acCommentValue(layer.comment, "AC_ROLE") : "";
}

function acStableIdToken(instanceId) {
    var text = String(instanceId || "");
    var hash = 0;
    for (var i = 0; i < text.length; i++) {
        hash = (((hash << 5) - hash) + text.charCodeAt(i)) & 0x7fffffff;
    }
    return text.length.toString(16) + "_" + hash.toString(16);
}

function acMarkerName(prefix, instanceId) {
    return prefix + acStableIdToken(instanceId);
}

function acEnsureMarkerEffect(layer, markerName) {
    if (!layer) return null;
    var effects = layer.property("ADBE Effect Parade");
    if (!effects) return null;
    var existing = effects.property(markerName);
    if (existing) {
        if (existing.matchName !== "ADBE Checkbox Control") {
            throw new Error(
                "A non-AutoCarousel effect is using a reserved marker name."
            );
        }
        var existingProperty = existing.property(1);
        if (!existingProperty || existingProperty.numKeys > 0 ||
                String(existingProperty.expression || "") !== "" ||
                Math.abs(Number(existingProperty.value) - 1) >= 0.0001) {
            throw new Error(
                "An AutoCarousel marker control was edited. " +
                "Restore it to a static value of 1 before updating."
            );
        }
        return existing;
    }
    var marker = effects.addProperty("ADBE Checkbox Control");
    marker.name = markerName;
    marker.property(1).setValue(1);
    return marker;
}

function acEnsureControllerMarker(controller, instanceId) {
    return acEnsureMarkerEffect(
        controller,
        acMarkerName(AC_CONTROLLER_MARKER_PREFIX, instanceId)
    );
}

function acEnsurePathMarker(pathLayer, instanceId) {
    return acEnsureMarkerEffect(
        pathLayer,
        acMarkerName(AC_PATH_MARKER_PREFIX, instanceId)
    );
}

function acLayerHasMarker(layer, markerName) {
    if (!layer || !markerName) return false;
    try {
        var effects = layer.property("ADBE Effect Parade");
        if (!effects) return false;
        var found = null;
        var nameMatches = 0;
        for (var i = 1; i <= effects.numProperties; i++) {
            var effect = effects.property(i);
            if (effect && effect.name === markerName) {
                nameMatches++;
                if (effect.matchName === "ADBE Checkbox Control") {
                    found = effect;
                }
            }
        }
        if (!found || nameMatches !== 1) return false;
        var property = found.property(1);
        return property && property.numKeys === 0 &&
            String(property.expression || "") === "" &&
            Math.abs(Number(property.value) - 1) < 0.0001;
    } catch(markerError) {}
    return false;
}

function acLooksLikeLegacyController(layer) {
    if (!layer || !layer.name ||
            layer.name.indexOf("Carousel Controller [") !== 0) {
        return false;
    }
    try {
        var effects = layer.property("ADBE Effect Parade");
        if (!effects || !effects.property("Active Card") ||
                !effects.property("Auto Move")) {
            return false;
        }
        return !!(effects.property("Carousel Radius") ||
            effects.property("Depth Strength"));
    } catch(legacyEffectError) {}
    return false;
}

function acBuildMarkedLayerLookup(varName, markerName, fallbackName) {
    return "var " + varName + " = null;\n" +
        "try {\n" +
        "    var acn = thisComp.layer(\"" + acEscExpr(fallbackName) + "\");\n" +
        "    if (acn.effect(\"" + acEscExpr(markerName) + "\")(1).value == 1) " +
        varName + " = acn;\n" +
        "} catch (acne) {}\n" +
        "if (" + varName + " == null) {\n" +
        "for (var aci = 1; aci <= thisComp.numLayers; aci++) {\n" +
        "    try {\n" +
        "        var acl = thisComp.layer(aci);\n" +
        "        if (acl.effect(\"" + acEscExpr(markerName) + "\")(1).value == 1) { " +
        varName + " = acl; break; }\n" +
        "    } catch (ace) {}\n" +
        "}\n" +
        "}\n";
}

function acBuildControllerLookup(instanceId, fallbackName) {
    return acBuildMarkedLayerLookup(
        "ctrl",
        acMarkerName(AC_CONTROLLER_MARKER_PREFIX, instanceId),
        fallbackName
    );
}

function acReplaceControllerLookup(expr, instanceId, fallbackName) {
    if (!expr) return expr;
    var start = expr.indexOf("var ctrl = thisComp.layer(");
    if (start === -1) return expr;
    var end = expr.indexOf("\n", start);
    if (end === -1) end = expr.length - 1;
    return expr.substring(0, start) +
        acBuildControllerLookup(instanceId, fallbackName) +
        expr.substring(end + 1);
}

function acStoreOriginalLabel(layer, carouselLabel) {
    if (!layer) return;
    if (acCommentValue(layer.comment, "AC_ORIG_LABEL") !== "") {
        // Already stored original label
    } else {
        var orig = layer.label;
        var newComment = (layer.comment || "");
        if (newComment.length > 0) newComment += " ";
        newComment += "AC_ORIG_LABEL=" + orig + ";";
        layer.comment = newComment;
    }
    if (carouselLabel !== undefined && carouselLabel !== null) {
        layer.label = carouselLabel;
    }
}

function acRestoreOriginalLabel(layer) {
    if (!layer || !layer.comment) return false;
    var storedLabel = acCommentValue(layer.comment, "AC_ORIG_LABEL");
    if (storedLabel !== "") {
        var origLabel = parseInt(storedLabel, 10);
        if (!isNaN(origLabel)) {
            layer.label = origLabel;
        }
        layer.comment = acStripCommentKey(
            layer.comment,
            "AC_ORIG_LABEL"
        );
        return true;
    }
    return false;
}

function acFindControllerInstances(comp) {
    var result = [];
    if (!comp || !(comp instanceof CompItem)) return result;

    for (var i = 1; i <= comp.numLayers; i++) {
        var l = comp.layer(i);
        var isController = false;
        var mode = "3D";
        var id = "";
        var name = "";

        // Comment-less pre-ID rigs are accepted only when their control
        // signature also matches. A user layer with a similar name is not
        // enough to establish ownership.
        if (acLooksLikeLegacyController(l)) {
            isController = true;
            var match = l.name.match(/^Carousel Controller \[(.+)\]$/);
            if (match) name = match[1];
        }

        // Check metadata comment or effects
        if (l.comment) {
            id = acCommentValue(l.comment, "AC_ID") || id;
            mode = acCommentValue(l.comment, "AC_MODE") || mode;
            name = acCommentValue(l.comment, "AC_NAME") || name;
        }

        // Only controller metadata identifies an instance. Helper layers carry
        // the same immutable id but must not appear as extra carousels.
        var role = acLayerRole(l);
        if (id && role === "Controller") {
            var currentMetadata = acReadMetadata(l.comment);
            if (currentMetadata.present) {
                isController = currentMetadata.valid &&
                    !currentMetadata.duplicate && acLayerHasMarker(
                        l,
                        acMarkerName(AC_CONTROLLER_MARKER_PREFIX, id)
                    );
            } else {
                isController = true;
            }
        } else if (id && !role &&
                acCommentValue(l.comment, "AC_MODE") !== "") {
            // Compatibility with v2 controllers, which predate AC_ROLE.
            isController = true;
        } else if (role && role !== "Controller") {
            isController = false;
        }

        if (isController) {
            if (!id) id = "legacy_" + name;
            // Determine mode from layer dimension or effects if not in comment
            if (acCommentValue(l.comment, "AC_MODE") === "") {
                mode = l.threeDLayer ? "3D" : "Path";
            }
            result.push({
                id: id,
                name: name || id,
                mode: mode,
                layerIndex: l.index,
                layerName: l.name
            });
        }
    }
    return result;
}

// Accepts either a real instance id or a user-facing carousel name and returns
// the managed instance it refers to. Ids win over names, so a name that happens
// to collide with another rig's id cannot hijack it.
function acGetActiveInstanceInfo(comp, idOrName) {
    if (!comp || !(comp instanceof CompItem) || !idOrName) return null;
    var carousels = acFindManagedCarousels(comp);
    var i;
    for (i = 0; i < carousels.length; i++) {
        if (carousels[i].id === idOrName) return carousels[i];
    }
    for (i = 0; i < carousels.length; i++) {
        if (carousels[i].name === idOrName) return carousels[i];
    }
    return null;
}

// Bake/Remove/Sync must match expressions on the real instance id. Legacy
// callers or reopened panels may only know the display name, so resolve it here
// rather than trusting the caller.
function acResolveInstance(comp, idOrName) {
    var carousels = acFindManagedCarousels(comp);
    var idMatches = 0;
    for (var exactIndex = 0;
            exactIndex < carousels.length;
            exactIndex++) {
        if (carousels[exactIndex].id === idOrName) idMatches++;
    }
    if (idMatches > 1) {
        throw new Error(
            "Duplicate controller ownership was found for instance \"" +
            idOrName + "\". Remove the duplicate helper before updating."
        );
    }
    var info = acGetActiveInstanceInfo(comp, idOrName);
    if (!info) {
        throw new Error("No managed carousel matching \"" + idOrName + "\" was found in this composition. " +
            "Check the Carousel Name, or select the composition that holds the rig.");
    }
    if (info.id !== idOrName) {
        var nameMatches = 0;
        for (var i = 0; i < carousels.length; i++) {
            if (carousels[i].name === idOrName) nameMatches++;
        }
        if (nameMatches > 1) {
            throw new Error("More than one managed carousel is named \"" +
                idOrName + "\". Select the exact instance in the CEP panel.");
        }
    }
    return info;
}

// A generated layer is tagged with its rig's id in the comment, which survives
// the user renaming the layer.
function acLayerBelongsToInstance(layer, instanceId) {
    if (!layer || !layer.comment || !instanceId) return false;
    return acCommentValue(layer.comment, "AC_ID") === instanceId;
}

function acHelperHasProvenOwnership(layer, instanceId) {
    if (!layer || !instanceId) return false;
    var metadata = acReadMetadata(layer.comment || "");
    if (!metadata.valid) {
        return acLayerBelongsToInstance(layer, instanceId);
    }
    if (metadata.data.id !== instanceId || metadata.data.role === "Card") {
        return false;
    }
    if (metadata.data.role === "Controller") {
        return acLayerHasMarker(
            layer,
            acMarkerName(AC_CONTROLLER_MARKER_PREFIX, instanceId)
        );
    }
    if (metadata.data.role === "Path") {
        return acLayerHasMarker(
            layer,
            acMarkerName(AC_PATH_MARKER_PREFIX, instanceId)
        );
    }
    if (metadata.data.role === "Camera") {
        var entries = acManagedLayerProperties(layer);
        for (var i = 0; i < entries.length; i++) {
            try {
                if (entries[i].property.canSetExpression &&
                        acIsOwnedExpression(
                            entries[i].property.expression,
                            instanceId
                        )) {
                    return true;
                }
            } catch(expressionError) {}
        }
    }
    return false;
}

function acFindGeneratedLayer(comp, instanceId, role) {
    if (!comp || !(comp instanceof CompItem)) return null;
    var markerName = "";
    if (role === "Controller") {
        markerName = acMarkerName(AC_CONTROLLER_MARKER_PREFIX, instanceId);
    } else if (role === "Path") {
        markerName = acMarkerName(AC_PATH_MARKER_PREFIX, instanceId);
    }
    var found = null;
    for (var i = 1; i <= comp.numLayers; i++) {
        var layer = comp.layer(i);
        var metadata = acReadMetadata(layer.comment || "");
        var tagged = metadata.valid ?
            (acHelperHasProvenOwnership(layer, instanceId) &&
            acLayerRole(layer) === role) :
            (acLayerBelongsToInstance(layer, instanceId) &&
            acLayerRole(layer) === role);
        var marked = markerName && acLayerHasMarker(layer, markerName);
        if (tagged || marked) {
            if (found) return null;
            found = layer;
        }
    }
    return found;
}

// Locates a rig's controller layer. The AC_ID comment is checked first so a
// controller the user renamed is still found; the name forms are the fallback
// for legacy rigs that carry no comment.
function acFindControllerLayer(comp, instanceId, instanceName) {
    if (!comp || !(comp instanceof CompItem)) return null;
    var i, l;
    var found = null;
    var markerName = acMarkerName(AC_CONTROLLER_MARKER_PREFIX, instanceId);
    for (i = 1; i <= comp.numLayers; i++) {
        l = comp.layer(i);
        var controllerMetadata = acReadMetadata(l.comment || "");
        var tagged = (controllerMetadata.valid ?
                acHelperHasProvenOwnership(l, instanceId) :
                acLayerBelongsToInstance(l, instanceId)) &&
                (acLayerRole(l) === "Controller" ||
                (!acLayerRole(l) &&
                acCommentValue(l.comment, "AC_MODE") !== ""));
        if (tagged || acLayerHasMarker(l, markerName)) {
            if (found) return null;
            found = l;
        }
    }
    if (found) return found;
    if (acIsLegacyInstanceId(instanceId)) {
        var legacyName = acGetControllerName(instanceId, instanceName);
        for (i = 1; i <= comp.numLayers; i++) {
            l = comp.layer(i);
            if (l.name === legacyName && acLooksLikeLegacyController(l)) {
                return l;
            }
        }
    }
    return null;
}

function acFindCleanupInstance(comp, idOrName) {
    var info = null;
    try {
        info = acResolveInstance(comp, idOrName);
        if (info) return info;
    } catch (resolveErr) {
        if (String(resolveErr).indexOf("More than one managed carousel") !== -1) {
            throw resolveErr;
        }
    }

    var i, layer, id, name, mode;
    for (i = 1; i <= comp.numLayers; i++) {
        layer = comp.layer(i);
        id = acCommentValue(layer.comment, "AC_ID");
        name = acCommentValue(layer.comment, "AC_NAME");
        mode = acCommentValue(layer.comment, "AC_MODE") || "3D";
        if (id && (id === idOrName || name === idOrName)) {
            return {
                id: id,
                name: name || id,
                mode: mode,
                layerIndex: layer.index,
                layerName: layer.name
            };
        }
    }

    for (i = 1; i <= comp.numLayers; i++) {
        layer = comp.layer(i);
        var entries = acManagedLayerProperties(layer);
        for (var p = 0; p < entries.length; p++) {
            var prop = entries[p].property;
            if (!prop.canSetExpression || !prop.expression) continue;
            id = acExpressionInstanceId(prop.expression);
            if (id && id === idOrName) {
                return {
                    id: id,
                    name: id,
                    mode: "3D",
                    layerIndex: layer.index,
                    layerName: layer.name
                };
            }
        }
    }
    return null;
}

function acCopyBakeValue(value, dimensions) {
    if (dimensions === 1 || value === null || value === undefined ||
            typeof value.length !== "number") {
        return value;
    }
    var copy = [];
    for (var i = 0; i < dimensions; i++) copy.push(value[i]);
    return copy;
}

function acBakeValueDistance(first, second, angles) {
    if (first !== null && first !== undefined &&
            typeof first.length === "number") {
        if (second === null || second === undefined ||
                typeof second.length !== "number" ||
                first.length !== second.length) {
            return 1000000000;
        }
        var sum = 0;
        for (var i = 0; i < first.length; i++) {
            var difference = first[i] - second[i];
            if (angles) {
                while (difference > 180) difference -= 360;
                while (difference < -180) difference += 360;
            }
            sum += difference * difference;
        }
        return Math.sqrt(sum);
    }
    var scalarDifference = first - second;
    if (angles) {
        while (scalarDifference > 180) scalarDifference -= 360;
        while (scalarDifference < -180) scalarDifference += 360;
    }
    return Math.abs(scalarDifference);
}

function acInterpolateBakeValue(first, second, amount) {
    if (first === null || first === undefined ||
            typeof first.length !== "number") {
        return first + (second - first) * amount;
    }
    var value = [];
    for (var i = 0; i < first.length; i++) {
        value.push(first[i] + (second[i] - first[i]) * amount);
    }
    return value;
}

function acUnwrapBakeAngles(values) {
    if (!values || values.length === 0) return values;
    var result = [acCopyBakeValue(
        values[0],
        values[0] && typeof values[0].length === "number" ?
            values[0].length : 1
    )];
    for (var i = 1; i < values.length; i++) {
        var previous = result[i - 1];
        if (values[i] !== null && values[i] !== undefined &&
                typeof values[i].length === "number") {
            var nextArray = [];
            for (var d = 0; d < values[i].length; d++) {
                var component = values[i][d];
                while (component - previous[d] > 180) component -= 360;
                while (component - previous[d] < -180) component += 360;
                nextArray.push(component);
            }
            result.push(nextArray);
        } else {
            var nextScalar = values[i];
            while (nextScalar - previous > 180) nextScalar -= 360;
            while (nextScalar - previous < -180) nextScalar += 360;
            result.push(nextScalar);
        }
    }
    return result;
}

function acReducedBakeIndexes(times, values, tolerance) {
    if (values.length <= 1) return [0];
    var isStatic = true;
    for (var i = 1; i < values.length; i++) {
        if (acBakeValueDistance(values[0], values[i], false) > tolerance) {
            isStatic = false;
            break;
        }
    }
    if (isStatic) return [0];

    var keep = [];
    for (i = 0; i < values.length; i++) keep.push(false);
    keep[0] = true;
    keep[values.length - 1] = true;
    var stack = [[0, values.length - 1]];
    while (stack.length > 0) {
        var range = stack.pop();
        var start = range[0];
        var end = range[1];
        var duration = times[end] - times[start];
        var largestError = -1;
        var largestIndex = -1;
        for (var sample = start + 1; sample < end; sample++) {
            var fraction = duration <= 0 ? 0 :
                (times[sample] - times[start]) / duration;
            var expected = acInterpolateBakeValue(
                values[start],
                values[end],
                fraction
            );
            var error = acBakeValueDistance(values[sample], expected, false);
            if (error > largestError) {
                largestError = error;
                largestIndex = sample;
            }
        }
        if (largestIndex >= 0 && largestError > tolerance) {
            keep[largestIndex] = true;
            stack.push([start, largestIndex]);
            stack.push([largestIndex, end]);
        }
    }
    var indexes = [];
    for (i = 0; i < keep.length; i++) {
        if (keep[i]) indexes.push(i);
    }
    return indexes;
}

function acPropertyHasKeyInRange(property, start, end) {
    for (var i = 1; i <= property.numKeys; i++) {
        var keyTime = property.keyTime(i);
        if (keyTime >= start - 0.0001 && keyTime <= end + 0.0001) {
            return true;
        }
    }
    return false;
}

function acBakeSampleTimes(comp) {
    var start = comp.workAreaStart;
    var end = start + comp.workAreaDuration;
    var frame = comp.frameDuration;
    if (!(frame > 0)) frame = 1 / 30;
    if (!(end > start)) {
        throw new Error("Set a non-empty work area before keeping the carousel result.");
    }
    var count = Math.max(1, Math.floor((end - start) / frame + 0.0001));
    if (count + 2 > AC_MAX_BAKE_SAMPLES) {
        throw new Error("The work area is too long to keep safely. Shorten it and try again.");
    }
    var times = [];
    for (var i = 0; i <= count; i++) times.push(start + i * frame);
    if (times[times.length - 1] < end - 0.0001) times.push(end);
    return times;
}

function acBuildBakePlan(layer, entry, times, instanceId) {
    var property = entry.property;
    if (acPropertyHasKeyInRange(
            property,
            times[0],
            times[times.length - 1]
        )) {
        throw new Error("Layer \"" + layer.name + "\" has user " +
            entry.label + " keys inside the work area. Keep stopped without changing them.");
    }
    var values = [];
    for (var i = 0; i < times.length; i++) {
        values.push(acCopyBakeValue(
            property.valueAtTime(times[i], false),
            entry.dimensions
        ));
    }
    if (entry.angles) values = acUnwrapBakeAngles(values);
    return {
        layer: layer,
        property: property,
        label: entry.label,
        dimensions: entry.dimensions,
        tolerance: entry.tolerance,
        angles: entry.angles,
        times: times,
        values: values,
        expression: String(property.expression || ""),
        expressionEnabled: property.expressionEnabled,
        originalValue: acCopyBakeValue(
            property.valueAtTime(times[0], true),
            entry.dimensions
        ),
        originalKeyCount: property.numKeys,
        instanceId: instanceId
    };
}

function acRemoveBakeKeys(property, start, end) {
    for (var i = property.numKeys; i >= 1; i--) {
        var keyTime = property.keyTime(i);
        if (keyTime >= start - 0.0001 && keyTime <= end + 0.0001) {
            property.removeKey(i);
        }
    }
}

function acBakeKeyIndexAtTime(property, time) {
    if (property.numKeys < 1) return 0;
    var index = property.nearestKeyIndex(time);
    return Math.abs(property.keyTime(index) - time) <= 0.0001 ? index : 0;
}

function acConfigureBakeKeys(property, times, values) {
    for (var i = 0; i < times.length; i++) {
        var index = acBakeKeyIndexAtTime(property, times[i]);
        if (!index) continue;
        property.setInterpolationTypeAtKey(
            index,
            KeyframeInterpolationType.LINEAR,
            KeyframeInterpolationType.LINEAR
        );
        if (property.isSpatial && values[i] &&
                typeof values[i].length === "number") {
            var incoming = [];
            var outgoing = [];
            for (var d = 0; d < values[i].length; d++) {
                incoming.push(0);
                outgoing.push(0);
            }
            try {
                property.setSpatialContinuousAtKey(index, false);
                property.setSpatialAutoBezierAtKey(index, false);
                property.setSpatialTangentsAtKey(index, incoming, outgoing);
            } catch(spatialError) {}
        }
    }
}

function acWriteBakePlan(plan, indexes) {
    var property = plan.property;
    property.expression = "";
    if (indexes.length === 1 && plan.originalKeyCount === 0) {
        property.setValue(plan.values[indexes[0]]);
        return 0;
    }
    if (indexes.length === 1) {
        indexes = [0, plan.times.length - 1];
    }
    var times = [];
    var values = [];
    for (var i = 0; i < indexes.length; i++) {
        times.push(plan.times[indexes[i]]);
        values.push(plan.values[indexes[i]]);
    }
    property.setValuesAtTimes(times, values);
    acConfigureBakeKeys(property, times, values);
    return times.length;
}

function acBakePlanMatches(plan) {
    for (var i = 0; i < plan.times.length; i++) {
        var actual = acCopyBakeValue(
            plan.property.valueAtTime(plan.times[i], false),
            plan.dimensions
        );
        if (acBakeValueDistance(actual, plan.values[i], plan.angles) >
                plan.tolerance + 0.05) {
            return false;
        }
    }
    return true;
}

function acRestoreBakePlan(plan) {
    try {
        acRemoveBakeKeys(
            plan.property,
            plan.times[0],
            plan.times[plan.times.length - 1]
        );
        if (plan.originalKeyCount === 0) {
            plan.property.setValue(plan.originalValue);
        }
        plan.property.expression = plan.expression;
        plan.property.expressionEnabled = plan.expressionEnabled;
        if (String(plan.property.expression || "") !== plan.expression ||
                plan.property.expressionEnabled !== plan.expressionEnabled ||
                plan.property.numKeys !== plan.originalKeyCount) {
            return false;
        }
        if (plan.originalKeyCount === 0) {
            var restoredValue = acCopyBakeValue(
                plan.property.valueAtTime(plan.times[0], true),
                plan.dimensions
            );
            if (acBakeValueDistance(
                    restoredValue,
                    plan.originalValue,
                    plan.angles
                ) > plan.tolerance + 0.05) {
                return false;
            }
        }
        return true;
    } catch(restoreError) {
        return false;
    }
}

function acWriteBakePlans(plans) {
    var applied = [];
    var keyframes = 0;
    try {
        for (var i = 0; i < plans.length; i++) {
            var plan = plans[i];
            var indexes = acReducedBakeIndexes(
                plan.times,
                plan.values,
                plan.tolerance
            );
            applied.push(plan);
            var written = acWriteBakePlan(plan, indexes);
            keyframes += written;
            if (!acBakePlanMatches(plan)) {
                acRemoveBakeKeys(
                    plan.property,
                    plan.times[0],
                    plan.times[plan.times.length - 1]
                );
                if (plan.originalKeyCount === 0) {
                    plan.property.setValue(plan.originalValue);
                }
                var dense = [];
                for (var d = 0; d < plan.times.length; d++) dense.push(d);
                keyframes += acWriteBakePlan(plan, dense) - written;
                if (!acBakePlanMatches(plan)) {
                    throw new Error("After Effects could not reproduce the carousel motion safely.");
                }
            }
        }
    } catch(error) {
        var rollbackComplete = true;
        for (var r = applied.length - 1; r >= 0; r--) {
            if (!acRestoreBakePlan(applied[r])) rollbackComplete = false;
        }
        acMarkRollbackResult(
            rollbackComplete,
            rollbackComplete ?
                "Bake expressions, values and keys were restored and verified." :
                "One or more Bake properties could not be restored exactly."
        );
        throw error;
    }
    return keyframes;
}

function acStripCommentKey(comment, key, expectedValue) {
    var text = comment || "";
    var marker = key + "=";
    var index = acCommentMarkerIndex(text, marker, 0);
    while (index !== -1) {
        var end = text.indexOf(";", index);
        if (end === -1) break;
        var value = text.substring(index + marker.length, end);
        if (expectedValue === undefined || value === expectedValue) {
            var before = text.substring(0, index);
            var after = text.substring(end + 1);
            if (before.charAt(before.length - 1) === " " &&
                    after.charAt(0) === " ") {
                after = after.substring(1);
            }
            text = before + after;
            index = acCommentMarkerIndex(text, marker, 0);
        } else {
            index = acCommentMarkerIndex(text, marker, end + 1);
        }
    }
    return text.replace(/^\s+|\s+$/g, "");
}

function acDetachManagedHelper(layer, instanceId) {
    if (!layer) return;
    var comment = acRemoveMetadata(layer.comment || "", instanceId);
    comment = acStripCommentKey(comment, "AC_ID", instanceId);
    comment = acStripCommentKey(comment, "AC_MODE");
    comment = acStripCommentKey(comment, "AC_NAME");
    comment = acStripCommentKey(comment, "AC_ROLE");
    comment = acStripCommentKey(comment, "AC_LAYOUT");
    layer.comment = comment;
    try {
        var effects = layer.property("ADBE Effect Parade");
        var markerNames = [
            acMarkerName(AC_CONTROLLER_MARKER_PREFIX, instanceId),
            acMarkerName(AC_PATH_MARKER_PREFIX, instanceId)
        ];
        for (var i = 0; i < markerNames.length; i++) {
            var marker = null;
            var markerMatches = 0;
            for (var effectIndex = 1;
                    effects && effectIndex <= effects.numProperties;
                    effectIndex++) {
                var candidate = effects.property(effectIndex);
                if (candidate && candidate.name === markerNames[i]) {
                    markerMatches++;
                    if (candidate.matchName === "ADBE Checkbox Control") {
                        marker = candidate;
                    }
                }
            }
            if (markerMatches === 1 && marker) {
                var markerProperty = marker.property(1);
                if (!markerProperty || markerProperty.numKeys > 0 ||
                        String(markerProperty.expression || "") !== "" ||
                        Math.abs(Number(markerProperty.value) - 1) >= 0.0001) {
                    continue;
                }
                marker.remove();
            }
        }
    } catch(markerError) {}
}

function acKnownHelperEffectName(name, instanceId, role, mode) {
    var known = [];
    if (role === "Controller" && mode === "3D") {
        known = [
            "Progress",
            "Auto animate",
            "Speed",
            "Loop duration",
            "Time origin",
            "Size",
            "Spread",
            "Tilt",
            "Back fade",
            "Opening",
            "Reverse direction",
            "Camera distance",
            "Active Card",
            "Auto Move",
            "Speed (cards/sec)",
            "Carousel Radius",
            "Carousel Spread"
        ];
    } else if (role === "Controller" && mode === "Path") {
        known = [
            "Active Card",
            "Auto Move",
            "Speed (cards/sec)",
            "Loop duration",
            "Time origin",
            "Reverse direction",
            "Depth",
            "Depth Strength",
            "Back Card Size",
            "Follow Path Direction",
            "Path Start Position",
            "Highlight Active Card",
            "Active Card Scale",
            "Active Card Opacity",
            "Rotation offset",
            "Scale curve (set in panel)",
            "Fade curve (set in panel)",
            "Custom path source",
            "Custom mask index (set in panel)"
        ];
    } else if (!role) {
        // Compatibility for older managed controllers that predate AC_ROLE.
        known = [
            "Progress",
            "Auto animate",
            "Speed",
            "Loop duration",
            "Time origin",
            "Size",
            "Spread",
            "Tilt",
            "Back fade",
            "Opening",
            "Reverse direction",
            "Camera distance",
            "Active Card",
            "Auto Move",
            "Speed (cards/sec)",
            "Carousel Radius",
            "Carousel Spread",
            "Depth",
            "Depth Strength",
            "Back Card Size",
            "Follow Path Direction",
            "Path Start Position",
            "Highlight Active Card",
            "Active Card Scale",
            "Active Card Opacity",
            "Rotation offset",
            "Scale curve (set in panel)",
            "Fade curve (set in panel)",
            "Custom path source",
            "Custom mask index (set in panel)"
        ];
    }
    if (role === "Controller" || !role) {
        known.push(acMarkerName(AC_CONTROLLER_MARKER_PREFIX, instanceId));
    }
    if (role === "Path" || !role) {
        known.push(acMarkerName(AC_PATH_MARKER_PREFIX, instanceId));
    }
    for (var i = 0; i < known.length; i++) {
        if (name === known[i]) return true;
    }
    return false;
}

function acKnownHelperEffectHasExpectedType(
    effect,
    instanceId,
    role,
    mode
) {
    if (!effect || !acKnownHelperEffectName(
            effect.name,
            instanceId,
            role,
            mode
        )) {
        return false;
    }
    var checkbox = effect.name === "Auto animate" ||
        effect.name === "Reverse direction" ||
        effect.name === "Auto Move" ||
        effect.name === "Highlight Active Card" ||
        effect.name === acMarkerName(
            AC_CONTROLLER_MARKER_PREFIX,
            instanceId
        ) || effect.name === acMarkerName(
            AC_PATH_MARKER_PREFIX,
            instanceId
        );
    if (effect.name === "Custom path source") {
        return effect.matchName === "ADBE Layer Control";
    }
    return effect.matchName === (checkbox ?
        "ADBE Checkbox Control" : "ADBE Slider Control");
}

function acSchemaControl(name, matchName, defaultValue, animation,
        aliases, cleanupPolicy, repairPolicy) {
    return {
        role: "ControllerControl",
        name: name,
        matchName: matchName,
        cardinality: 1,
        defaultValue: defaultValue,
        animation: !!animation,
        aliases: aliases || [],
        cleanupPolicy: cleanupPolicy || "remove_with_pristine_helper",
        repairPolicy: repairPolicy || "restore_static_default"
    };
}

function acRigSchema(mode, layout, legacy, depthVariant, modernMotion) {
    var resources = [
        {role: "Controller", cardinality: 1,
            cleanupPolicy: "delete_or_detach",
            repairPolicy: "unique_schema_only"},
        {role: "Card", cardinality: "1+",
            cleanupPolicy: "owned_behavior_only",
            repairPolicy: "unambiguous_expression_only"}
    ];
    var controls = [];
    if (mode === "3D") {
        resources.push({role: "Camera", cardinality: 1,
            cleanupPolicy: "delete_or_detach",
            repairPolicy: "unique_schema_only"});
        if (legacy) {
            controls.push(acSchemaControl(
                "Active Card", "ADBE Slider Control", 0, true
            ));
            controls.push(acSchemaControl(
                "Auto Move", "ADBE Checkbox Control", 0, true
            ));
            controls.push(acSchemaControl(
                "Speed (cards/sec)", "ADBE Slider Control", 0.5, true
            ));
            controls.push(acSchemaControl(
                "Carousel Radius", "ADBE Slider Control", 500, true
            ));
            controls.push(acSchemaControl(
                "Carousel Spread", "ADBE Slider Control", 360, true
            ));
        } else {
            controls.push(acSchemaControl(
                "Progress", "ADBE Slider Control", 0, true,
                ["Active Card"]
            ));
            controls.push(acSchemaControl(
                "Auto animate", "ADBE Checkbox Control", 0, true,
                ["Auto Move"]
            ));
            controls.push(acSchemaControl(
                "Speed", "ADBE Slider Control", 0.5, true,
                ["Speed (cards/sec)"]
            ));
            if (modernMotion) {
                controls.push(acSchemaControl(
                    "Loop duration", "ADBE Slider Control", 8, true
                ));
                controls.push(acSchemaControl(
                    "Time origin", "ADBE Slider Control", 0, false
                ));
            }
            controls.push(acSchemaControl(
                "Size", "ADBE Slider Control", 500, true,
                ["Carousel Radius"]
            ));
            if (layout === "ring" || layout === "depth") {
                controls.push(acSchemaControl(
                    "Spread", "ADBE Slider Control",
                    layout === "depth" ? 220 : 360, true,
                    ["Carousel Spread"]
                ));
            }
            if (layout === "globe" || layout === "tilted") {
                controls.push(acSchemaControl(
                    "Tilt", "ADBE Slider Control", 20, true
                ));
            }
            if (layout === "globe") {
                controls.push(acSchemaControl(
                    "Back fade", "ADBE Slider Control", 35, true
                ));
            }
            if (layout === "tilted") {
                controls.push(acSchemaControl(
                    "Opening", "ADBE Slider Control", 25, true
                ));
            }
            controls.push(acSchemaControl(
                "Reverse direction", "ADBE Checkbox Control", 0, true
            ));
            controls.push(acSchemaControl(
                "Camera distance", "ADBE Slider Control", 1200, true
            ));
        }
    } else if (mode === "Path") {
        resources.push({role: "Path", cardinality: "0..1",
            cleanupPolicy: "delete_or_detach",
            repairPolicy: "unique_schema_only"});
        controls.push(acSchemaControl(
            "Active Card", "ADBE Slider Control", 0, true,
            ["Progress"]
        ));
        controls.push(acSchemaControl(
            "Auto Move", "ADBE Checkbox Control", 0, true,
            ["Auto animate"]
        ));
        controls.push(acSchemaControl(
            "Speed (cards/sec)", "ADBE Slider Control", 0.5, true,
            ["Speed"]
        ));
        if (modernMotion) {
            controls.push(acSchemaControl(
                "Loop duration", "ADBE Slider Control", 8, true
            ));
            controls.push(acSchemaControl(
                "Time origin", "ADBE Slider Control", 0, false
            ));
            controls.push(acSchemaControl(
                "Reverse direction", "ADBE Checkbox Control", 0, true
            ));
        }
        if (depthVariant === "legacy") {
            controls.push(acSchemaControl(
                "Depth Strength", "ADBE Slider Control", 100, true,
                ["Depth"]
            ));
            controls.push(acSchemaControl(
                "Back Card Size", "ADBE Slider Control", 50, true
            ));
        } else {
            controls.push(acSchemaControl(
                "Depth", "ADBE Slider Control", 50, true,
                ["Depth Strength", "Back Card Size"]
            ));
        }
        controls.push(acSchemaControl(
            "Follow Path Direction", "ADBE Slider Control", 100, true
        ));
        controls.push(acSchemaControl(
            "Path Start Position", "ADBE Slider Control", 0, true
        ));
        controls.push(acSchemaControl(
            "Highlight Active Card", "ADBE Checkbox Control", 0, true
        ));
        controls.push(acSchemaControl(
            "Active Card Scale", "ADBE Slider Control", 15, true
        ));
        controls.push(acSchemaControl(
            "Active Card Opacity", "ADBE Slider Control", 20, true
        ));
        if (modernMotion) {
            controls.push(acSchemaControl(
                "Rotation offset", "ADBE Slider Control", 0, true
            ));
            controls.push(acSchemaControl(
                "Scale curve (set in panel)",
                "ADBE Slider Control", 1, false
            ));
            controls.push(acSchemaControl(
                "Fade curve (set in panel)",
                "ADBE Slider Control", 1, false
            ));
        }
        if (layout === "custom") {
            controls.push(acSchemaControl(
                "Custom path source", "ADBE Layer Control", 0, false,
                [], "remove_with_pristine_helper", "manual_only"
            ));
            controls.push(acSchemaControl(
                "Custom mask index (set in panel)",
                "ADBE Slider Control", 1, false,
                [], "remove_with_pristine_helper", "manual_only"
            ));
        }
    }
    return {
        version: AC_META_VERSION,
        mode: mode,
        layout: layout || "",
        legacy: !!legacy,
        resources: resources,
        controls: controls
    };
}

function acEffectNameCount(effects, name) {
    var count = 0;
    for (var i = 1; effects && i <= effects.numProperties; i++) {
        var effect = effects.property(i);
        if (effect && effect.name === name) count++;
    }
    return count;
}

function acSchemaError(message) {
    var error = new Error(message);
    error.acCode = "CONTROL_SCHEMA_INVALID";
    return error;
}

function acValidateControllerSchema(controller, instanceId, mode,
        layout, legacy) {
    var effects = null;
    try { effects = controller.property("ADBE Effect Parade"); }
    catch(effectGroupError) {}
    if (!effects) {
        throw acSchemaError("The carousel controls group is missing.");
    }

    var depthVariant = "current";
    if (mode === "Path") {
        var depthCount = acEffectNameCount(effects, "Depth");
        var strengthCount = acEffectNameCount(effects, "Depth Strength");
        var backCount = acEffectNameCount(effects, "Back Card Size");
        if (depthCount === 1 && strengthCount === 0 && backCount === 0) {
            depthVariant = "current";
        } else if (depthCount === 0 && strengthCount === 1 &&
                backCount === 1) {
            depthVariant = "legacy";
        } else {
            throw acSchemaError(
                "The 2D carousel Depth controls are missing, duplicated, " +
                "or mixed between current and legacy formats."
            );
        }
    }

    var schemaLayout = layout;
    var controllerMetadata = acReadMetadata(controller.comment);
    if (mode === "Path") {
        if (controllerMetadata.valid &&
                controllerMetadata.data.pathKind === "custom") {
            schemaLayout = "custom";
        }
    }
    var schema = acRigSchema(
        mode,
        schemaLayout,
        legacy,
        depthVariant,
        controllerMetadata.valid
    );
    var resolved = {};
    for (var specIndex = 0;
            specIndex < schema.controls.length;
            specIndex++) {
        var spec = schema.controls[specIndex];
        var matches = [];
        for (var effectIndex = 1;
                effectIndex <= effects.numProperties;
                effectIndex++) {
            var effect = effects.property(effectIndex);
            if (effect && effect.name === spec.name) matches.push(effect);
        }
        if (matches.length !== spec.cardinality) {
            throw acSchemaError(
                "The carousel requires exactly one \"" + spec.name +
                "\" control; found " + matches.length + "."
            );
        }
        if (matches[0].matchName !== spec.matchName) {
            throw acSchemaError(
                "The \"" + spec.name + "\" control has type " +
                matches[0].matchName + "; expected " + spec.matchName + "."
            );
        }
        var valueProperty = null;
        try { valueProperty = matches[0].property(1); }
        catch(valuePropertyError) {}
        if (!valueProperty) {
            throw acSchemaError(
                "The \"" + spec.name + "\" control has no usable value property."
            );
        }
        resolved[spec.name] = {
            effect: matches[0],
            property: valueProperty,
            spec: spec
        };
    }
    if (mode === "Path" && schemaLayout === "custom") {
        var sourceProperty = resolved["Custom path source"].property;
        var maskIndexProperty =
            resolved["Custom mask index (set in panel)"].property;
        if (sourceProperty.numKeys > 0 || sourceProperty.expression ||
                maskIndexProperty.numKeys > 0 || maskIndexProperty.expression) {
            throw acSchemaError(
                "Custom path source controls must remain static and panel-managed."
            );
        }
        var sourceIndex = Math.round(Number(sourceProperty.value));
        var maskIndex = Math.round(Number(maskIndexProperty.value));
        var sourceComp = null;
        try { sourceComp = controller.containingComp; } catch(compError) {}
        var sourceLayer = null;
        try {
            if (sourceComp && sourceIndex > 0) {
                sourceLayer = sourceComp.layer(sourceIndex);
            }
        } catch(sourceError) {}
        if (!sourceLayer || maskIndex < 1) {
            throw acSchemaError("The exact Custom path source is missing.");
        }
        var sourceMasks = sourceLayer.property("ADBE Mask Parade");
        var sourceMask = sourceMasks && maskIndex <= sourceMasks.numProperties ?
            sourceMasks.property(maskIndex) : null;
        var sourceShapeProperty = sourceMask ?
            sourceMask.property("ADBE Mask Shape") : null;
        var sourceShape = sourceShapeProperty ? sourceShapeProperty.value : null;
        if (!sourceShape || sourceShape.closed !== true) {
            throw acSchemaError(
                "The exact Custom path mask is missing or open."
            );
        }
    }
    return {
        schema: schema,
        controls: resolved,
        depthVariant: depthVariant,
        instanceId: instanceId
    };
}

function acHealthCandidateIndex(candidates, instanceId) {
    for (var i = 0; i < candidates.length; i++) {
        if (candidates[i].id === instanceId) return i;
    }
    return -1;
}

function acAddHealthCandidate(candidates, instanceId, name, mode) {
    if (!instanceId || acIsLegacyInstanceId(instanceId)) return null;
    try { acValidateInstanceId(instanceId); } catch(idError) { return null; }
    var index = acHealthCandidateIndex(candidates, instanceId);
    if (index === -1) {
        candidates.push({
            id: instanceId,
            name: name || "Damaged carousel",
            mode: mode || "Path"
        });
        return candidates[candidates.length - 1];
    }
    var candidate = candidates[index];
    if (name && candidate.name === "Damaged carousel") candidate.name = name;
    if (mode) candidate.mode = mode;
    return candidate;
}

function acHealthRoleLayers(comp, instanceId, role) {
    var result = [];
    for (var i = 1; i <= comp.numLayers; i++) {
        var layer = comp.layer(i);
        var metadata = acReadMetadata(layer.comment);
        if (metadata.valid && metadata.data.id === instanceId &&
                metadata.data.role === role) {
            result.push(layer);
        }
    }
    return result;
}

function acHealthOwnedCardCount(comp, instanceId) {
    var count = 0;
    for (var i = 1; i <= comp.numLayers; i++) {
        var entries = acManagedLayerProperties(comp.layer(i));
        var owned = false;
        for (var propertyIndex = 0;
                propertyIndex < entries.length;
                propertyIndex++) {
            try {
                if (entries[propertyIndex].property.canSetExpression &&
                        acIsOwnedExpression(
                            entries[propertyIndex].property.expression,
                            instanceId
                        )) {
                    owned = true;
                    break;
                }
            } catch(expressionError) {}
        }
        if (owned) count++;
    }
    return count;
}

function acHealthSchemaState(controller, instanceId, mode, layout, legacy) {
    try {
        acValidateControllerSchema(
            controller,
            instanceId,
            mode,
            layout,
            legacy
        );
        return {state: "ok", reason: ""};
    } catch(schemaError) {
        var message = schemaError && schemaError.toString ?
            schemaError.toString() : String(schemaError);
        if (message.indexOf("found 0") !== -1) {
            return {state: "missing", reason: message};
        }
        if (message.indexOf("duplicat") !== -1 ||
                message.indexOf("found 2") !== -1 ||
                message.indexOf("found 3") !== -1) {
            return {state: "ambiguous", reason: message};
        }
        return {state: "incompatible", reason: message};
    }
}

function acClassifyCurrentCarousel(comp, candidate) {
    var controllers = acHealthRoleLayers(comp, candidate.id, "Controller");
    var cameras = acHealthRoleLayers(comp, candidate.id, "Camera");
    var paths = acHealthRoleLayers(comp, candidate.id, "Path");
    var cards = acHealthOwnedCardCount(comp, candidate.id);
    var result = {
        id: candidate.id,
        name: candidate.name,
        mode: candidate.mode,
        layerIndex: controllers.length === 1 ? controllers[0].index : 0,
        layerName: controllers.length === 1 ? controllers[0].name : "",
        health: "healthy",
        healthReason: "Rig is ready.",
        canRepair: false,
        cardCount: cards
    };
    if (controllers.length > 1 || cameras.length > 1 || paths.length > 1) {
        result.health = "ambiguous";
        result.healthReason = "More than one owned helper has the same role.";
        return result;
    }
    if (controllers.length === 0) {
        result.health = "orphaned";
        result.healthReason = "The owned controller is missing.";
        return result;
    }
    var controller = controllers[0];
    var metadata = acReadMetadata(controller.comment);
    var layout = metadata.valid ? metadata.data.layout || "" : "";
    var marker = acMarkerName(AC_CONTROLLER_MARKER_PREFIX, candidate.id);
    if (acEffectNameCount(controller.property("ADBE Effect Parade"), marker) > 1 ||
            acHelperHasDuplicateKnownEffectName(controller, candidate.id)) {
        result.health = "ambiguous";
        result.healthReason = "Owned controls or markers are duplicated.";
        return result;
    }
    var schemaState = acHealthSchemaState(
        controller,
        candidate.id,
        candidate.mode,
        layout,
        false
    );
    if (schemaState.state === "ambiguous") {
        result.health = "ambiguous";
        result.healthReason = schemaState.reason;
        return result;
    }
    if (schemaState.state === "incompatible") {
        result.health = "incompatible";
        result.healthReason = schemaState.reason;
        return result;
    }
    if (schemaState.state === "missing" && candidate.mode === "Path" &&
            metadata.valid && metadata.data.pathKind === "custom") {
        result.health = "incompatible";
        result.healthReason =
            "The exact Custom path reference controls are incomplete.";
        return result;
    }
    if (cards === 0) {
        result.health = "orphaned";
        result.healthReason = "No owned card expressions remain.";
        return result;
    }
    if (candidate.mode === "3D" && cameras.length !== 1) {
        result.health = "orphaned";
        result.healthReason = "The owned camera is missing.";
        return result;
    }
    if (candidate.mode === "3D" &&
            !acHelperHasProvenOwnership(cameras[0], candidate.id)) {
        result.health = "incompatible";
        result.healthReason = "The camera no longer has proven owned behavior.";
        return result;
    }
    var pathKind = metadata.valid ? metadata.data.pathKind || "" : "";
    if (candidate.mode === "Path" && pathKind !== "custom" &&
            paths.length !== 1) {
        result.health = "orphaned";
        result.healthReason = "The owned generated path is missing.";
        return result;
    }
    var pathMarkerMissing = candidate.mode === "Path" &&
        pathKind !== "custom" && !acLayerHasMarker(
            paths[0],
            acMarkerName(AC_PATH_MARKER_PREFIX, candidate.id)
        );
    if (!acLayerHasMarker(controller, marker) || pathMarkerMissing ||
            schemaState.state === "missing") {
        result.health = "repairable";
        result.healthReason = !acLayerHasMarker(controller, marker) ?
            "The owned controller marker is missing." : pathMarkerMissing ?
                "The owned path marker is missing." : schemaState.reason;
        result.canRepair = true;
    }
    return result;
}

function acFindManagedCarousels(comp) {
    var controllers = acFindControllerInstances(comp);
    var candidates = [];
    var result = [];
    if (!comp || !(comp instanceof CompItem)) return result;
    var i;
    for (i = 1; i <= comp.numLayers; i++) {
        var layer = comp.layer(i);
        var metadata = acReadMetadata(layer.comment);
        if (metadata.valid) {
            acAddHealthCandidate(
                candidates,
                metadata.data.id,
                metadata.data.name,
                metadata.data.mode
            );
        }
        var entries = acManagedLayerProperties(layer);
        for (var entryIndex = 0;
                entryIndex < entries.length;
                entryIndex++) {
            var expressionId = "";
            try {
                expressionId = acExpressionInstanceId(
                    entries[entryIndex].property.expression
                );
            } catch(expressionError) {}
            if (expressionId) {
                acAddHealthCandidate(
                    candidates,
                    expressionId,
                    "",
                    layer.threeDLayer ? "3D" : "Path"
                );
            }
        }
    }
    for (i = 0; i < candidates.length; i++) {
        var legacyController = null;
        for (var rawIndex = 0;
                rawIndex < controllers.length;
                rawIndex++) {
            if (controllers[rawIndex].id === candidates[i].id) {
                var rawLayer = comp.layer(controllers[rawIndex].layerIndex);
                if (!acReadMetadata(rawLayer.comment).present) {
                    legacyController = controllers[rawIndex];
                    break;
                }
            }
        }
        if (legacyController) {
            legacyController.health = "legacy";
            legacyController.healthReason =
                "Recognized legacy rig; lifecycle compatibility is preserved.";
            legacyController.canRepair = false;
            legacyController.cardCount = acHealthOwnedCardCount(
                comp,
                legacyController.id
            );
            result.push(legacyController);
        } else {
            result.push(acClassifyCurrentCarousel(comp, candidates[i]));
        }
    }
    for (i = 0; i < controllers.length; i++) {
        if (acHealthCandidateIndex(candidates, controllers[i].id) !== -1) {
            continue;
        }
        controllers[i].health = "legacy";
        controllers[i].healthReason =
            "Recognized legacy rig; lifecycle compatibility is preserved.";
        controllers[i].canRepair = false;
        controllers[i].cardCount = acHealthOwnedCardCount(
            comp,
            controllers[i].id
        );
        result.push(controllers[i]);
    }
    return result;
}

function acRepairCarouselInstance(idOrName) {
    var comp = app.project ? app.project.activeItem : null;
    if (!comp || !(comp instanceof CompItem)) {
        throw new Error("Please select an active composition.");
    }
    var info = acGetActiveInstanceInfo(comp, idOrName);
    if (!info) throw new Error("The carousel could not be found.");
    if (info.health !== "repairable" || !info.canRepair) {
        var healthError = new Error(
            "This carousel is " + info.health +
            " and cannot be repaired automatically."
        );
        healthError.acCode = "REPAIR_NOT_SAFE";
        throw healthError;
    }
    var controllers = acHealthRoleLayers(comp, info.id, "Controller");
    if (controllers.length !== 1) {
        throw new Error("Repair requires exactly one owned controller.");
    }
    var controller = controllers[0];
    var metadata = acReadMetadata(controller.comment);
    var layout = metadata.valid ? metadata.data.layout || "" : "";
    var effects = controller.property("ADBE Effect Parade");
    var depthVariant = "current";
    if (info.mode === "Path") {
        var depthCount = acEffectNameCount(effects, "Depth");
        var strengthCount = acEffectNameCount(effects, "Depth Strength");
        var backCount = acEffectNameCount(effects, "Back Card Size");
        if (depthCount === 0 && strengthCount === 1 && backCount === 1) {
            depthVariant = "legacy";
        } else if (!(depthCount <= 1 && strengthCount === 0 &&
                backCount === 0)) {
            throw new Error("The Depth controls are ambiguous or incompatible.");
        }
    }
    var schema = acRigSchema(
        info.mode,
        info.mode === "Path" && metadata.valid ?
            metadata.data.pathKind || "" : layout,
        false,
        depthVariant,
        metadata.valid
    );
    var missing = [];
    for (var specIndex = 0;
            specIndex < schema.controls.length;
            specIndex++) {
        var spec = schema.controls[specIndex];
        var count = acEffectNameCount(effects, spec.name);
        if (count > 1) {
            throw new Error("The \"" + spec.name +
                "\" control is duplicated; Repair did not guess.");
        }
        if (count === 1) {
            var existing = effects.property(spec.name);
            if (!existing || existing.matchName !== spec.matchName) {
                throw new Error("The \"" + spec.name +
                    "\" control has an incompatible type.");
            }
        } else {
            if (spec.repairPolicy === "manual_only") {
                throw new Error("The \"" + spec.name +
                    "\" control needs manual reconstruction.");
            }
            missing.push(spec);
        }
    }
    var controllerMarker = acMarkerName(
        AC_CONTROLLER_MARKER_PREFIX,
        info.id
    );
    var addControllerMarker = !acLayerHasMarker(controller, controllerMarker);
    var pathLayer = null;
    var addPathMarker = false;
    if (info.mode === "Path" && metadata.valid &&
            metadata.data.pathKind !== "custom") {
        var paths = acHealthRoleLayers(comp, info.id, "Path");
        if (paths.length === 1) {
            pathLayer = paths[0];
            addPathMarker = !acLayerHasMarker(
                pathLayer,
                acMarkerName(AC_PATH_MARKER_PREFIX, info.id)
            );
        }
    }
    var added = [];
    var lockStates = [
        {layer: controller, locked: controller.locked}
    ];
    if (pathLayer) lockStates.push({layer: pathLayer, locked: pathLayer.locked});
    acMarkMutationStarted();
    app.beginUndoGroup("Repair AutoCarousel [" + info.name + "]");
    try {
        for (var lockIndex = 0; lockIndex < lockStates.length; lockIndex++) {
            if (lockStates[lockIndex].locked) {
                lockStates[lockIndex].layer.locked = false;
            }
        }
        for (specIndex = 0; specIndex < missing.length; specIndex++) {
            var created = effects.addProperty(missing[specIndex].matchName);
            created.name = missing[specIndex].name;
            created.property(1).setValue(missing[specIndex].defaultValue);
            added.push({layer: controller, name: missing[specIndex].name});
        }
        if (addControllerMarker) {
            acEnsureMarkerEffect(controller, controllerMarker);
            added.push({layer: controller, name: controllerMarker});
        }
        if (addPathMarker) {
            var repairedPathMarker = acMarkerName(
                AC_PATH_MARKER_PREFIX,
                info.id
            );
            acEnsureMarkerEffect(
                pathLayer,
                repairedPathMarker
            );
            added.push({layer: pathLayer, name: repairedPathMarker});
        }
        acValidateControllerSchema(
            controller,
            info.id,
            info.mode,
            layout,
            false
        );
        acMarkMutationSucceeded();
    } catch(error) {
        var rollbackComplete = true;
        for (var removeIndex = added.length - 1;
                removeIndex >= 0;
                removeIndex--) {
            try {
                var addedEffects = added[removeIndex].layer.property(
                    "ADBE Effect Parade"
                );
                var addedEffect = addedEffects ?
                    addedEffects.property(added[removeIndex].name) : null;
                if (!addedEffect) {
                    rollbackComplete = false;
                } else {
                    addedEffect.remove();
                }
            }
            catch(removeError) { rollbackComplete = false; }
        }
        acMarkRollbackResult(
            rollbackComplete,
            rollbackComplete ? "Repair changes were removed." :
                "Some Repair changes could not be removed."
        );
        throw error;
    } finally {
        for (var restoreIndex = 0;
                restoreIndex < lockStates.length;
                restoreIndex++) {
            try {
                lockStates[restoreIndex].layer.locked =
                    lockStates[restoreIndex].locked;
            } catch(lockError) {}
        }
        app.endUndoGroup();
    }
    return "Repaired carousel \"" + info.name + "\".";
}

function acRenameCarouselInstance(idOrName, requestedName) {
    var comp = app.project ? app.project.activeItem : null;
    if (!comp || !(comp instanceof CompItem)) {
        throw new Error("Please select an active composition.");
    }
    var info = acResolveInstance(comp, idOrName);
    if (acIsLegacyInstanceId(info.id)) {
        throw new Error("Legacy carousel names cannot be changed safely.");
    }
    var newName = acSanitizeName(requestedName);
    if (!newName) throw new Error("Enter a carousel name.");
    var snapshots = [];
    for (var i = 1; i <= comp.numLayers; i++) {
        var layer = comp.layer(i);
        var metadata = acReadMetadata(layer.comment);
        if (!metadata.valid || metadata.data.id !== info.id) continue;
        snapshots.push({layer: layer, comment: layer.comment, name: layer.name});
    }
    if (snapshots.length === 0) {
        throw new Error("No current AutoCarousel metadata was found.");
    }
    acMarkMutationStarted();
    app.beginUndoGroup("Rename AutoCarousel [" + info.name + "]");
    try {
        for (i = 0; i < snapshots.length; i++) {
            var current = acReadMetadata(snapshots[i].layer.comment);
            var data = current.data;
            data.name = newName;
            snapshots[i].layer.comment = acReplaceMetadata(
                snapshots[i].layer.comment,
                data
            );
            if (data.role === "Controller" && snapshots[i].name ===
                    acGetControllerName(info.id, info.name)) {
                snapshots[i].layer.name = acGetControllerName(info.id, newName);
            } else if (data.role === "Camera" && snapshots[i].name ===
                    acGetCameraName(info.id, info.name)) {
                snapshots[i].layer.name = acGetCameraName(info.id, newName);
            } else if (data.role === "Path" && snapshots[i].name ===
                    acGetPathName(info.id, info.name)) {
                snapshots[i].layer.name = acGetPathName(info.id, newName);
            }
        }
        acMarkMutationSucceeded();
    } catch(error) {
        var rollbackComplete = true;
        for (var restoreIndex = snapshots.length - 1;
                restoreIndex >= 0;
                restoreIndex--) {
            try {
                snapshots[restoreIndex].layer.comment =
                    snapshots[restoreIndex].comment;
                snapshots[restoreIndex].layer.name = snapshots[restoreIndex].name;
            } catch(restoreError) { rollbackComplete = false; }
        }
        acMarkRollbackResult(
            rollbackComplete,
            rollbackComplete ? "Rename changes were restored." :
                "Some Rename changes could not be restored."
        );
        throw error;
    } finally {
        app.endUndoGroup();
    }
    return "Renamed carousel to \"" + newName + "\".";
}

function acHelperHasDuplicateKnownEffectName(layer, instanceId) {
    if (!layer) return false;
    var role = acLayerRole(layer);
    var mode = acCommentValue(layer.comment, "AC_MODE");
    var effects = null;
    try { effects = layer.property("ADBE Effect Parade"); }
    catch(effectGroupError) {}
    if (!effects) return false;
    var seenNames = {};
    for (var i = 1; i <= effects.numProperties; i++) {
        var effect = effects.property(i);
        if (!effect || !acKnownHelperEffectName(
                effect.name,
                instanceId,
                role,
                mode
            )) {
            continue;
        }
        if (seenNames[effect.name]) return true;
        seenNames[effect.name] = true;
    }
    return false;
}

function acPropertyTreeHasUserAnimation(group, instanceId) {
    if (!group || typeof group.numProperties !== "number") return false;
    for (var i = 1; i <= group.numProperties; i++) {
        var property = null;
        try { property = group.property(i); } catch(propertyError) {}
        if (!property) continue;
        try {
            if (property.canSetExpression && property.expression &&
                    !acIsOwnedExpression(property.expression, instanceId)) {
                return true;
            }
        } catch(expressionError) {}
        try {
            if (typeof property.numKeys === "number" &&
                    property.numKeys > 0) {
                return true;
            }
        } catch(keyError) {}
        if (acPropertyTreeHasUserAnimation(property, instanceId)) return true;
    }
    return false;
}

// A generated helper may later become a place where the user adds unrelated
// effects, vector artwork, markers, or animation. Preserve and detach that
// layer instead of deleting those additions with the rig.
function acHelperHasUserContent(layer, instanceId) {
    if (!layer) return false;
    var role = acLayerRole(layer);
    var mode = acCommentValue(layer.comment, "AC_MODE");
    var comment = acRemoveMetadata(layer.comment || "", instanceId);
    comment = acStripCommentKey(comment, "AC_ID", instanceId);
    comment = acStripCommentKey(comment, "AC_MODE");
    comment = acStripCommentKey(comment, "AC_NAME");
    comment = acStripCommentKey(comment, "AC_ROLE");
    comment = acStripCommentKey(comment, "AC_LAYOUT");
    if (comment.replace(/^\s+|\s+$/g, "") !== "") return true;

    try {
        var layerMarkers = layer.property("ADBE Marker");
        if (layerMarkers && layerMarkers.numKeys > 0) return true;
    } catch(layerMarkerError) {}

    try {
        var vectors = layer.property("ADBE Root Vectors Group");
        if (vectors && vectors.numProperties > 0) return true;
    } catch(vectorError) {}

    try {
        var effects = layer.property("ADBE Effect Parade");
        if (acHelperHasDuplicateKnownEffectName(layer, instanceId)) {
            return true;
        }
        if (effects) {
            for (var effectIndex = 1;
                    effectIndex <= effects.numProperties;
                    effectIndex++) {
                var effect = effects.property(effectIndex);
                if (effect && !acKnownHelperEffectHasExpectedType(
                        effect,
                        instanceId,
                        role,
                        mode
                    )) {
                    return true;
                }
                if (effect && acPropertyTreeHasUserAnimation(
                        effect,
                        instanceId
                    )) {
                    return true;
                }
            }
        }
    } catch(effectError) {}

    try {
        var masks = layer.property("ADBE Mask Parade");
        if (masks && masks.numProperties > 0) {
            if (role !== "Path" || masks.numProperties > 1) {
                return true;
            }
            if (acPropertyTreeHasUserAnimation(masks, instanceId)) return true;
        }
    } catch(maskError) {}

    var groups = [
        "ADBE Transform Group",
        "ADBE Camera Options Group",
        "ADBE Material Options Group",
        "ADBE Geometry Options Group"
    ];
    for (var groupIndex = 0; groupIndex < groups.length; groupIndex++) {
        try {
            if (acPropertyTreeHasUserAnimation(
                    layer.property(groups[groupIndex]),
                    instanceId
                )) {
                return true;
            }
        } catch(groupError) {}
    }
    try {
        var timeRemap = layer.property("ADBE Time Remapping");
        if (timeRemap && (timeRemap.numKeys > 0 ||
                (timeRemap.expression &&
                !acIsOwnedExpression(timeRemap.expression, instanceId)))) {
            return true;
        }
    } catch(timeRemapError) {}
    return false;
}

function acDetachGeneratedLayerSafely(layer, instanceId) {
    if (!layer) return 0;
    var wasLocked = false;
    var expressionSnapshots = [];
    try {
        wasLocked = layer.locked;
        if (wasLocked) layer.locked = false;
        var preservedEntries = acManagedLayerProperties(layer);
        for (var preserveIndex = 0;
                preserveIndex < preservedEntries.length;
                preserveIndex++) {
            var preservedProperty = preservedEntries[preserveIndex].property;
            if (preservedProperty.canSetExpression &&
                    acIsOwnedExpression(
                        preservedProperty.expression,
                        instanceId
                    )) {
                expressionSnapshots.push({
                    property: preservedProperty,
                    expression: preservedProperty.expression,
                    enabled: preservedProperty.expressionEnabled
                });
                preservedProperty.expression = "";
            }
        }
        acDetachManagedHelper(layer, instanceId);
        if (wasLocked) layer.locked = true;
        return 2;
    } catch(preserveError) {
        for (var snapshotIndex = expressionSnapshots.length - 1;
                snapshotIndex >= 0;
                snapshotIndex--) {
            try {
                expressionSnapshots[snapshotIndex].property.expression =
                    expressionSnapshots[snapshotIndex].expression;
                expressionSnapshots[snapshotIndex].property.expressionEnabled =
                    expressionSnapshots[snapshotIndex].enabled;
            } catch(expressionRestoreError) {}
        }
        try { if (wasLocked) layer.locked = true; } catch(preserveLockError) {}
        return 0;
    }
}

function acRemoveGeneratedLayer(layer, instanceId) {
    if (!layer) return 0;
    var wasLocked = false;
    if (acHelperHasUserContent(layer, instanceId)) {
        return acDetachGeneratedLayerSafely(layer, instanceId);
    }
    try {
        wasLocked = layer.locked;
        if (wasLocked) layer.locked = false;
        layer.remove();
        return 1;
    } catch(removeError) {
        try { layer.locked = wasLocked; } catch(removeLockRestoreError) {}
        return acDetachGeneratedLayerSafely(layer, instanceId);
    }
    try { if (wasLocked) layer.locked = true; } catch(lockError) {}
    return 0;
}

function acHelperRoleCounts(comp, instanceId, instanceName) {
    var counts = {Controller: 0, Path: 0, Camera: 0};
    var legacy = acIsLegacyInstanceId(instanceId);
    var controllerName = acGetControllerName(instanceId, instanceName);
    var pathName = acGetPathName(instanceId, instanceName);
    var cameraName = acGetCameraName(instanceId, instanceName);
    for (var i = 1; i <= comp.numLayers; i++) {
        var layer = comp.layer(i);
        var role = (acReadMetadata(layer.comment || "").valid ?
            acHelperHasProvenOwnership(layer, instanceId) :
            acLayerBelongsToInstance(layer, instanceId)) ?
            acLayerRole(layer) : "";
        if (!role && acLayerBelongsToInstance(layer, instanceId) &&
                acCommentValue(layer.comment, "AC_MODE") !== "") {
            role = "Controller";
        }
        if (!role && legacy) {
            if (layer.name === controllerName ||
                    layer.name === "Carousel Controller [" + instanceId + "]") {
                role = "Controller";
            } else if (layer.name === pathName ||
                    layer.name === "Carousel Path [" + instanceId + "]") {
                role = "Path";
            } else if (layer.name === cameraName ||
                    layer.name === "Carousel Camera [" + instanceId + "]") {
                role = "Camera";
            }
        }
        if (counts[role] !== undefined) counts[role]++;
    }
    return counts;
}

function acFinishBakedInstance(comp, info, affectedLayers) {
    var instanceId = info.id;
    var instanceName = info.name;
    var controllerName = acGetControllerName(instanceId, instanceName);
    var cameraName = acGetCameraName(instanceId, instanceName);
    var pathName = acGetPathName(instanceId, instanceName);
    var legacy = acIsLegacyInstanceId(instanceId);
    var removedHelpers = 0;
    var detachedHelpers = 0;
    var keptHelpers = 0;
    var keptCameras = 0;
    var helperCounts = acHelperRoleCounts(comp, instanceId, instanceName);

    for (var a = 0; a < affectedLayers.length; a++) {
        acRestoreOriginalLabel(affectedLayers[a]);
        if (typeof ac3DClearCardTag === "function") {
            ac3DClearCardTag(affectedLayers[a], instanceId, false);
        }
    }

    for (var i = comp.numLayers; i >= 1; i--) {
        var layer = comp.layer(i);
        var tagged = acLayerBelongsToInstance(layer, instanceId);
        var role = tagged ? acLayerRole(layer) : "";
        var isLegacyController = legacy &&
            (layer.name === controllerName ||
            layer.name === "Carousel Controller [" + instanceId + "]");
        var isLegacyPath = legacy &&
            (layer.name === pathName ||
            layer.name === "Carousel Path [" + instanceId + "]");
        var isLegacyCamera = legacy &&
            (layer.name === cameraName ||
            layer.name === "Carousel Camera [" + instanceId + "]");

        if ((tagged && (role === "Controller" || role === "Path")) ||
                isLegacyController || isLegacyPath) {
            var helperRole = role;
            if (!helperRole) {
                helperRole = isLegacyController ? "Controller" : "Path";
            }
            var removal = helperCounts[helperRole] > 1 ?
                acDetachGeneratedLayerSafely(layer, instanceId) :
                acRemoveGeneratedLayer(layer, instanceId);
            if (removal === 1) removedHelpers++;
            else if (removal === 2) detachedHelpers++;
            else keptHelpers++;
        } else if ((tagged && role === "Camera") || isLegacyCamera) {
            acDetachManagedHelper(layer, instanceId);
            keptCameras++;
        }
    }
    return {
        removedHelpers: removedHelpers,
        detachedHelpers: detachedHelpers,
        keptHelpers: keptHelpers,
        keptCameras: keptCameras
    };
}

function acWithBakeLayersUnlocked(layers, callback) {
    var states = [];
    for (var i = 0; i < layers.length; i++) {
        states.push({layer: layers[i], locked: layers[i].locked});
        if (layers[i].locked) layers[i].locked = false;
    }
    try {
        return callback();
    } finally {
        for (i = 0; i < states.length; i++) {
            try { states[i].layer.locked = states[i].locked; } catch(lockError) {}
        }
    }
}

function acBakeCarouselInstance(idOrName) {
    var comp = app.project ? app.project.activeItem : null;
    if (!comp || !(comp instanceof CompItem)) {
        throw new Error("Please select an active composition.");
    }

    var info = acResolveInstance(comp, idOrName);
    var instanceId = info.id;
    var instanceName = info.name;
    var times = acBakeSampleTimes(comp);
    var plans = [];
    var affectedLayers = [];

    for (var i = 1; i <= comp.numLayers; i++) {
        var layer = comp.layer(i);
        var entries = acManagedLayerProperties(layer);
        var layerHasBake = false;
        for (var p = 0; p < entries.length; p++) {
            var property = entries[p].property;
            if (property.canSetExpression &&
                    acIsOwnedExpression(property.expression, instanceId)) {
                plans.push(acBuildBakePlan(
                    layer,
                    entries[p],
                    times,
                    instanceId
                ));
                layerHasBake = true;
            }
        }
        if (layerHasBake && acArrayIndexOf(affectedLayers, layer) === -1) {
            affectedLayers.push(layer);
        }
    }

    if (plans.length === 0) {
        throw new Error("Carousel \"" + instanceName +
            "\" has no live expressions left to keep.");
    }

    var keyframesCreated = 0;
    var finishResult = null;
    acMarkMutationStarted();
    app.beginUndoGroup("Keep Carousel Result [" + instanceName + "]");
    try {
        acWithBakeLayersUnlocked(affectedLayers, function() {
            keyframesCreated = acWriteBakePlans(plans);
            finishResult = acFinishBakedInstance(comp, info, affectedLayers);
        });
    } catch(bakeError) {
        var bakeState = acGetOperationState();
        if (bakeState.rollback === "unknown") {
            acMarkRollbackResult(
                false,
                "Bake rollback could not be proven after the host error."
            );
        }
        throw bakeError;
    } finally {
        app.endUndoGroup();
    }

    acMarkMutationSucceeded();

    var resultText = "Kept carousel \"" + instanceName + "\" on " +
        affectedLayers.length + (affectedLayers.length === 1 ?
            " layer" : " layers") + " as " +
        (keyframesCreated > 0 ? keyframesCreated + " reduced keyframes" :
            "static values") + ". Live controls were removed.";
    if (finishResult && finishResult.keptCameras > 0) {
        resultText += " The baked camera remains as a normal layer.";
    }
    if (finishResult && finishResult.detachedHelpers > 0) {
        resultText += " " + finishResult.detachedHelpers +
            (finishResult.detachedHelpers === 1 ?
                " helper remains as a normal layer." :
                " helpers remain as normal layers.");
    }
    if (finishResult && finishResult.keptHelpers > 0) {
        resultText += " After Effects could not clean " +
            finishResult.keptHelpers +
            (finishResult.keptHelpers === 1 ? " helper." : " helpers.");
    }
    return resultText;
}

function acFreezeCarouselInstance(idOrName) {
    var comp = app.project ? app.project.activeItem : null;
    if (!comp || !(comp instanceof CompItem)) {
        throw new Error("Please select an active composition.");
    }
    var info = acResolveInstance(comp, idOrName);
    var instanceId = info.id;
    var sampleTime = comp.time;
    var plans = [];
    var affectedLayers = [];
    for (var i = 1; i <= comp.numLayers; i++) {
        var layer = comp.layer(i);
        var entries = acManagedLayerProperties(layer);
        var layerAffected = false;
        for (var propertyIndex = 0;
                propertyIndex < entries.length;
                propertyIndex++) {
            var entry = entries[propertyIndex];
            var property = entry.property;
            if (!property.canSetExpression || !acIsOwnedExpression(
                    property.expression,
                    instanceId
                )) {
                continue;
            }
            if (property.numKeys > 0) {
                throw new Error("Layer \"" + layer.name + "\" has " +
                    entry.label + " keyframes. Freeze stopped instead of " +
                    "overwriting them; use Bake work area.");
            }
            plans.push({
                property: property,
                dimensions: entry.dimensions,
                value: acCopyBakeValue(
                    property.valueAtTime(sampleTime, false),
                    entry.dimensions
                ),
                oldValue: acCopyBakeValue(
                    property.valueAtTime(sampleTime, true),
                    entry.dimensions
                ),
                expression: String(property.expression || ""),
                enabled: property.expressionEnabled,
                tolerance: entry.tolerance,
                angles: entry.angles
            });
            layerAffected = true;
        }
        if (layerAffected) affectedLayers.push(layer);
    }
    if (plans.length === 0) {
        throw new Error("Carousel \"" + info.name +
            "\" has no live expressions left to freeze.");
    }
    var applied = 0;
    var finishResult = null;
    acMarkMutationStarted();
    app.beginUndoGroup("Freeze AutoCarousel [" + info.name + "]");
    try {
        acWithBakeLayersUnlocked(affectedLayers, function() {
            for (var planIndex = 0;
                    planIndex < plans.length;
                    planIndex++) {
                plans[planIndex].property.expression = "";
                plans[planIndex].property.setValue(plans[planIndex].value);
                applied++;
                var frozenValue = acCopyBakeValue(
                    plans[planIndex].property.value,
                    plans[planIndex].dimensions
                );
                if (acBakeValueDistance(
                        frozenValue,
                        plans[planIndex].value,
                        plans[planIndex].angles
                    ) > plans[planIndex].tolerance + 0.05) {
                    throw new Error(
                        "After Effects could not preserve the playhead value."
                    );
                }
            }
            finishResult = acFinishBakedInstance(
                comp,
                info,
                affectedLayers
            );
        });
        acMarkMutationSucceeded();
    } catch(freezeError) {
        var rollbackComplete = finishResult === null;
        for (var restoreIndex = applied - 1;
                restoreIndex >= 0;
                restoreIndex--) {
            try {
                plans[restoreIndex].property.setValue(
                    plans[restoreIndex].oldValue
                );
                plans[restoreIndex].property.expression =
                    plans[restoreIndex].expression;
                plans[restoreIndex].property.expressionEnabled =
                    plans[restoreIndex].enabled;
            } catch(restoreError) { rollbackComplete = false; }
        }
        acMarkRollbackResult(
            rollbackComplete,
            rollbackComplete ? "Frozen property values were restored." :
                "Some Freeze changes could not be restored."
        );
        throw freezeError;
    } finally {
        app.endUndoGroup();
    }
    var result = "Froze carousel \"" + info.name + "\" at " +
        sampleTime.toFixed(3) + " seconds on " + affectedLayers.length +
        (affectedLayers.length === 1 ? " layer." : " layers.");
    if (finishResult && finishResult.keptCameras > 0) {
        result += " The frozen camera remains as a normal layer.";
    }
    return result;
}

function acCleanupLiveInstance(comp, info) {
    var instanceId = info.id;
    var instanceName = info.name;
    var controllerName = acGetControllerName(instanceId, instanceName);
    var cameraName = acGetCameraName(instanceId, instanceName);
    var pathName = acGetPathName(instanceId, instanceName);
    var legacyInstance = acIsLegacyInstanceId(instanceId);
    var expressionsCleared = 0;
    var layersToRemove = [];
    var detachedHelpers = 0;
    var keptHelpers = 0;
    var layerPlans = [];
    var helperCounts = acHelperRoleCounts(comp, instanceId, instanceName);

    var allowDisplayNameFallback = legacyInstance;

    for (var i = comp.numLayers; i >= 1; i--) {
        var layer = comp.layer(i);
        if (acHelperHasProvenOwnership(layer, instanceId) &&
                acLayerRole(layer) !== "Card") {
            var taggedRole = acLayerRole(layer);
            if (!taggedRole &&
                    acCommentValue(layer.comment, "AC_MODE") !== "") {
                taggedRole = "Controller";
            }
            layersToRemove.push({
                layer: layer,
                forceDetach: helperCounts[taggedRole] > 1
            });
            continue;
        }
        if (allowDisplayNameFallback && (layer.name === controllerName ||
            layer.name === cameraName || layer.name === pathName)) {
            var legacyRole = layer.name === controllerName ? "Controller" :
                (layer.name === pathName ? "Path" : "Camera");
            layersToRemove.push({
                layer: layer,
                forceDetach: helperCounts[legacyRole] > 1
            });
            continue;
        }

        var entries = acManagedLayerProperties(layer);
        var ownedProperties = [];
        for (var p = 0; p < entries.length; p++) {
            var property = entries[p].property;
            if (property.canSetExpression &&
                    acIsOwnedExpression(property.expression, instanceId)) {
                ownedProperties.push({
                    property: property,
                    expression: property.expression,
                    expressionEnabled: property.expressionEnabled
                });
            }
        }

        var isCameraLayer = false;
        try {
            isCameraLayer = !!layer.property("ADBE Camera Options Group");
        } catch(cameraCheckError) {}
        if (ownedProperties.length > 0 && isCameraLayer) {
            layersToRemove.push({layer: layer, forceDetach: false});
            continue;
        }

        var hasCardTag = false;
        if (typeof ac3DCardToken === "function") {
            var cardMetadata = acReadMetadata(layer.comment || "");
            hasCardTag = (cardMetadata.valid &&
                cardMetadata.data.id === instanceId &&
                cardMetadata.data.role === "Card") ||
                acCommentValue(
                    layer.comment || "",
                    "AC_CARD_ID"
                ) === instanceId;
        }
        if (ownedProperties.length > 0 || hasCardTag) {
            layerPlans.push({
                layer: layer,
                properties: ownedProperties,
                label: layer.label,
                comment: layer.comment || "",
                threeDLayer: layer.threeDLayer,
                locked: layer.locked,
                restore3D: ownedProperties.length > 0
            });
            if (ownedProperties.length > 0) expressionsCleared++;
        }
    }

    var appliedPlans = 0;
    try {
        for (var planIndex = 0;
                planIndex < layerPlans.length;
                planIndex++) {
            if (layerPlans[planIndex].layer.locked) {
                layerPlans[planIndex].layer.locked = false;
            }
        }
        for (planIndex = 0;
                planIndex < layerPlans.length;
                planIndex++) {
            var plan = layerPlans[planIndex];
            appliedPlans++;
            for (var propertyIndex = 0;
                    propertyIndex < plan.properties.length;
                    propertyIndex++) {
                plan.properties[propertyIndex].property.expression = "";
            }
            if (plan.properties.length > 0) {
                acRestoreOriginalLabel(plan.layer);
            }
            if (typeof ac3DClearCardTag === "function") {
                ac3DClearCardTag(
                    plan.layer,
                    instanceId,
                    plan.restore3D
                );
            }
        }
    } catch(cleanupError) {
        var rollbackComplete = true;
        for (var restorePlanIndex = appliedPlans - 1;
                restorePlanIndex >= 0;
                restorePlanIndex--) {
            var restorePlan = layerPlans[restorePlanIndex];
            try { restorePlan.layer.threeDLayer = restorePlan.threeDLayer; }
            catch(threeDRestoreError) { rollbackComplete = false; }
            try { restorePlan.layer.label = restorePlan.label; }
            catch(labelRestoreError) { rollbackComplete = false; }
            try { restorePlan.layer.comment = restorePlan.comment; }
            catch(commentRestoreError) { rollbackComplete = false; }
            for (var restorePropertyIndex = 0;
                    restorePropertyIndex < restorePlan.properties.length;
                    restorePropertyIndex++) {
                try {
                    var propertyPlan = restorePlan.properties[
                        restorePropertyIndex
                    ];
                    propertyPlan.property.expression = propertyPlan.expression;
                    propertyPlan.property.expressionEnabled =
                        propertyPlan.expressionEnabled;
                } catch(propertyRestoreError) { rollbackComplete = false; }
            }
        }
        acMarkRollbackResult(
            rollbackComplete,
            rollbackComplete ?
                "Remove layer state and expressions were restored." :
                "One or more Remove rollback steps failed."
        );
        throw cleanupError;
    } finally {
        for (var lockPlanIndex = 0;
                lockPlanIndex < layerPlans.length;
                lockPlanIndex++) {
            try {
                layerPlans[lockPlanIndex].layer.locked =
                    layerPlans[lockPlanIndex].locked;
            } catch(lockRestoreError) {}
        }
    }

    for (var r = 0; r < layersToRemove.length; r++) {
        var removal = layersToRemove[r].forceDetach ?
            acDetachGeneratedLayerSafely(
                layersToRemove[r].layer,
                instanceId
            ) :
            acRemoveGeneratedLayer(
                layersToRemove[r].layer,
                instanceId
            );
        if (removal === 2) detachedHelpers++;
        else if (removal === 0) keptHelpers++;
    }
    return {
        expressionsCleared: expressionsCleared,
        helpersRemoved: layersToRemove.length - detachedHelpers - keptHelpers,
        helpersDetached: detachedHelpers,
        helpersKept: keptHelpers
    };
}

function acRemoveCarouselInstance(idOrName) {
    var comp = app.project ? app.project.activeItem : null;
    if (!comp || !(comp instanceof CompItem)) {
        throw new Error("Please select an active composition.");
    }

    var info = acFindCleanupInstance(comp, idOrName);
    if (!info) {
        throw new Error("No managed carousel matching \"" + idOrName +
            "\" was found in this composition.");
    }

    var result = null;
    acMarkMutationStarted();
    app.beginUndoGroup("Remove Carousel Rig [" + info.name + "]");
    try {
        result = acCleanupLiveInstance(comp, info);
    } catch(removeError) {
        var removeState = acGetOperationState();
        if (removeState.rollback === "unknown") {
            acMarkRollbackResult(
                false,
                "Remove rollback could not be proven after the host error."
            );
        }
        throw removeError;
    } finally {
        app.endUndoGroup();
    }

    acMarkMutationSucceeded();

    var message = "Removed carousel \"" + info.name + "\" from " +
        result.expressionsCleared +
        (result.expressionsCleared === 1 ? " layer." : " layers.");
    if (result.helpersDetached > 0) {
        message += " " + result.helpersDetached +
            (result.helpersDetached === 1 ? " helper was" : " helpers were") +
            " kept as " + (result.helpersDetached === 1 ? "a normal layer" :
                "normal layers") + " to preserve existing contents.";
    }
    if (result.helpersKept > 0) {
        message += " After Effects could not clean " + result.helpersKept +
            (result.helpersKept === 1 ? " managed helper." :
                " managed helpers.");
    }
    return message;
}
