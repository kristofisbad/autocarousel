// AutoCarousel v11 CEP host bridge (ExtendScript ES3)
//@include "../js/carouselMath.js"
//@include "../js/carouselSchema.js"
//@include "RigStack.jsx"
//@include "CarouselShared.jsx"
//@include "Carousel3D.jsx"
//@include "Carousel2D.jsx"

// The folder holding this file, captured while it loads; the effect files
// live in ../ffx.
var AC_HOST_FOLDER = (function () {
    try {
        var file = new File($.fileName);
        return file.exists ? file.parent : null;
    } catch (error) { return null; }
}());

function acParseJsonArgs(source) {
    var text = String(source || "");
    var index = 0;
    var depth = 0;
    function fail() { throw new Error("AutoCarousel received an invalid panel request."); }
    function whitespace() { while (/\s/.test(text.charAt(index))) index++; }
    function stringValue() {
        if (text.charAt(index) !== "\"") fail();
        index++;
        var result = "";
        while (index < text.length) {
            var character = text.charAt(index++);
            if (character === "\"") return result;
            if (character === "\\") {
                var escaped = text.charAt(index++);
                if (escaped === "\"" || escaped === "\\" || escaped === "/") result += escaped;
                else if (escaped === "b") result += "\b";
                else if (escaped === "f") result += "\f";
                else if (escaped === "n") result += "\n";
                else if (escaped === "r") result += "\r";
                else if (escaped === "t") result += "\t";
                else if (escaped === "u") {
                    var hex = text.substr(index, 4);
                    if (!/^[0-9A-Fa-f]{4}$/.test(hex)) fail();
                    result += String.fromCharCode(parseInt(hex, 16));
                    index += 4;
                } else fail();
            } else {
                if (character.charCodeAt(0) < 32) fail();
                result += character;
            }
        }
        fail();
    }
    function numberValue() {
        var start = index;
        if (text.charAt(index) === "-") index++;
        if (text.charAt(index) === "0") index++;
        else {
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
            if (text.charAt(index) === "+" || text.charAt(index) === "-") index++;
            if (!/[0-9]/.test(text.charAt(index))) fail();
            while (/[0-9]/.test(text.charAt(index))) index++;
        }
        var result = Number(text.substring(start, index));
        if (!isFinite(result)) fail();
        return result;
    }
    function literal(word, value) { if (text.substr(index, word.length) !== word) fail(); index += word.length; return value; }
    function arrayValue() {
        depth++; if (depth > 16) fail();
        var result = []; index++; whitespace();
        if (text.charAt(index) === "]") { index++; depth--; return result; }
        while (index < text.length) {
            result.push(value()); whitespace();
            if (text.charAt(index) === "]") { index++; depth--; return result; }
            if (text.charAt(index) !== ",") fail(); index++; whitespace();
        }
        fail();
    }
    function objectValue() {
        depth++; if (depth > 16) fail();
        var result = {}; index++; whitespace();
        if (text.charAt(index) === "}") { index++; depth--; return result; }
        while (index < text.length) {
            var key = stringValue();
            if (key === "__proto__" || key === "constructor" || key === "prototype") fail();
            whitespace(); if (text.charAt(index) !== ":") fail(); index++; whitespace();
            result[key] = value(); whitespace();
            if (text.charAt(index) === "}") { index++; depth--; return result; }
            if (text.charAt(index) !== ",") fail(); index++; whitespace();
        }
        fail();
    }
    function value() {
        whitespace();
        var character = text.charAt(index);
        if (character === "\"") return stringValue();
        if (character === "{") return objectValue();
        if (character === "[") return arrayValue();
        if (character === "t") return literal("true", true);
        if (character === "f") return literal("false", false);
        if (character === "n") return literal("null", null);
        if (character === "-" || /[0-9]/.test(character)) return numberValue();
        fail();
    }
    if (text.length < 2 || text.length > 65536) fail();
    var parsed = value(); whitespace();
    if (index !== text.length || parsed === null || typeof parsed !== "object" || parsed instanceof Array) fail();
    return parsed;
}

function acHostJsonString(value) {
    var text = String(value === undefined || value === null ? "" : value);
    var result = "\"";
    for (var i = 0; i < text.length; i++) {
        var character = text.charAt(i);
        var code = text.charCodeAt(i);
        if (character === "\"" || character === "\\") result += "\\" + character;
        else if (character === "\n") result += "\\n";
        else if (character === "\r") result += "\\r";
        else if (character === "\t") result += "\\t";
        else if (code < 32) {
            var hex = code.toString(16); while (hex.length < 4) hex = "0" + hex;
            result += "\\u" + hex;
        } else result += character;
    }
    return result + "\"";
}

function acHostJsonValue(value, depth) {
    var level = depth || 0;
    if (level > 20 || value === null || value === undefined) return "null";
    if (typeof value === "string") return acHostJsonString(value);
    if (typeof value === "number") return isFinite(value) ? String(value) : "null";
    if (typeof value === "boolean") return value ? "true" : "false";
    if (value instanceof Array) {
        var arrayText = "[";
        for (var i = 0; i < value.length; i++) arrayText += (i ? "," : "") + acHostJsonValue(value[i], level + 1);
        return arrayText + "]";
    }
    var objectText = "{";
    var count = 0;
    for (var key in value) {
        if (typeof value[key] === "function") continue;
        objectText += (count ? "," : "") + acHostJsonString(key) + ":" + acHostJsonValue(value[key], level + 1);
        count++;
    }
    return objectText + "}";
}

function acHostResponse(ok, code, summary, data) {
    return acHostJsonValue({version: AC_VERSION, ok: !!ok, code: code, summary: summary, data: data === undefined ? null : data}, 0);
}

function acHostError(error) {
    var summary = error && error.description ? String(error.description) : String(error);
    if (summary.indexOf("Error: ") === 0) summary = summary.substring(7);
    var lower = summary.toLowerCase();
    var code = lower.indexOf("active composition") !== -1 ? "NO_ACTIVE_COMP" :
        (lower.indexOf("select") !== -1 ? "INVALID_SELECTION" :
        (lower.indexOf("expressions to javascript") !== -1 ? "LEGACY_ENGINE" :
        (lower.indexOf("ambiguous") !== -1 || lower.indexOf("safely") !== -1 ? "UNSAFE_OWNERSHIP" : "AE_OPERATION_FAILED")));
    // The line and file point a developer at the throw; the panel shows only the summary.
    return acHostResponse(false, code, summary, error && typeof error.line === "number" ?
        {line: error.line, fileName: error.fileName ? String(error.fileName) : ""} : null);
}

function acHostCompId(comp) {
    try { return String(comp.id); } catch (error) { return ""; }
}

// Each mutating request carries the comp it was made for; a different
// active comp refuses it.
function acHostTarget(jsonText) {
    var options = acParseJsonArgs(jsonText);
    var comp = acActiveComp();
    var expected = options.expectedCompId ? String(options.expectedCompId) : "";
    if (expected && expected !== acHostCompId(comp)) throw new Error("The active composition changed before the action reached After Effects.");
    return options;
}

function acHostUseExtensionRoot(options) {
    if (typeof options.extensionRoot !== "string" || !options.extensionRoot) return;
    var folder = new Folder(options.extensionRoot + "/ffx");
    if (folder.exists && !(typeof AC_FFX_ROOT === "string" && AC_FFX_ROOT)) AC_FFX_ROOT = folder.fsName;
}

function cepGetContext() {
    var comp;
    try {
        comp = acActiveComp();
    } catch (error) {
        return acHostResponse(true, "CONTEXT", "Open a composition and select at least four cards.", {compId: "", usable3D: 0, usable2D: 0, carousels: []});
    }
    var data = {compId: acHostCompId(comp), usable3D: 0, usable2D: 0, carousels: []};
    var problems = [];
    try {
        var selected = comp.selectedLayers || [];
        for (var i = 0; i < selected.length; i++) {
            try {
                if (!acIsVisualLayer(selected[i])) continue;
                data.usable3D++;
                if (!selected[i].threeDLayer) data.usable2D++;
            } catch (layerError) { problems.push(String(layerError.message || layerError)); }
        }
    } catch (selectionError) { problems.push(String(selectionError.message || selectionError)); }
    try { data.carousels = acFindManagedCarousels(comp); } catch (carouselError) { problems.push(String(carouselError.message || carouselError)); }
    return acHostResponse(true, "CONTEXT", problems.length ? "Could not read every layer: " + problems[0] : "", data);
}

function cepCreateCarousel(jsonText) {
    try {
        var options = acHostTarget(jsonText);
        acHostUseExtensionRoot(options);
        var result = acCreateCarousel({mode: options.mode, shape: options.shape, values: options.values, transform: options.transform});
        return acHostResponse(true, "CREATED", "Created " + result.name + " with " + result.cards + " cards.", result);
    } catch (error) { return acHostError(error); }
}

function cepSelectController(jsonText) {
    try {
        var options = acHostTarget(jsonText);
        var name = acSelectController(options.id);
        return acHostResponse(true, "SELECTED", "", {id: options.id, name: name});
    } catch (error) { return acHostError(error); }
}

function cepSelectCard(jsonText) {
    try {
        var options = acHostTarget(jsonText);
        var name = acSelectCard(options.id, options.layerId);
        return acHostResponse(true, "SELECTED", "", {name: name});
    } catch (error) { return acHostError(error); }
}

function cepOrderCarousel(jsonText) {
    try {
        var options = acHostTarget(jsonText);
        var result = acOrderCarousel(options.id);
        return acHostResponse(true, "ORDERED", "Ordered " + result.cards + " cards at the playhead.", result);
    } catch (error) { return acHostError(error); }
}

function cepBakeCarousel(jsonText) {
    try {
        var options = acHostTarget(jsonText);
        var result = acBakeCarouselInstance(options.id, options.kind);
        return acHostResponse(true, "BAKED", options.kind === "frame" ? "Baked the current frame." : "Baked the work area.", result);
    } catch (error) { return acHostError(error); }
}

function cepRemoveCarousel(jsonText) {
    try {
        var options = acHostTarget(jsonText);
        var result = acRemoveCarouselInstance(options.id);
        return acHostResponse(true, "REMOVED", "Removed the carousel and restored " + result.cards + " cards.", result);
    } catch (error) { return acHostError(error); }
}

function cepReorderCards(jsonText) {
    try {
        var options = acHostTarget(jsonText);
        var result = acReorderCards(options.id, options.layerIds);
        return acHostResponse(true, "REORDERED", "", result);
    } catch (error) { return acHostError(error); }
}

function cepReleaseCard(jsonText) {
    try {
        var options = acHostTarget(jsonText);
        var result = acReleaseCard(options.id, options.layerId);
        return acHostResponse(true, "RELEASED", "Released " + result.name + ".", result);
    } catch (error) { return acHostError(error); }
}

function cepAddCards(jsonText) {
    try {
        var options = acHostTarget(jsonText);
        var result = acAddSelectedCards(options.id);
        return acHostResponse(true, "ADDED", "Added " + result.added + (result.added === 1 ? " card." : " cards."), result);
    } catch (error) { return acHostError(error); }
}
