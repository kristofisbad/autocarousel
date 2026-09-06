// AutoCarousel - 3D Carousel Implementation (ES3)

var AC_3D_TAG_V8 = "// AutoCarousel:v8";
var AC_3D_MIN_CARDS = 4;

var AC3D_FX_PROGRESS = "Progress";
var AC3D_FX_AUTO = "Auto animate";
var AC3D_FX_SPEED = "Speed";
var AC3D_FX_LOOP = "Loop duration";
var AC3D_FX_ORIGIN = "Time origin";
var AC3D_FX_SIZE = "Size";
var AC3D_FX_SPREAD = "Spread";
var AC3D_FX_TILT = "Tilt";
var AC3D_FX_BACK_FADE = "Back fade";
var AC3D_FX_OPENING = "Opening";
var AC3D_FX_DIRECTION = "Reverse direction";
var AC3D_FX_CAMERA = "Camera distance";

function acBuild3DTagPrefix(id) {
    return AC_3D_TAG_V8 + ":id=" + id;
}

function ac3DNormalizeLayout(layout) {
    var value = String(layout || "ring").toLowerCase();
    if (value === "globe" || value === "tilted" || value === "depth") {
        return value;
    }
    return "ring";
}

function ac3DLayoutName(layout) {
    var value = ac3DNormalizeLayout(layout);
    if (value === "globe") return "Globe";
    if (value === "tilted") return "Tilted Ring";
    if (value === "depth") return "Depth Flow";
    return "Ring";
}

function ac3DNumber(value, fallback, minValue, maxValue) {
    var parsed = (value === "" || value === null || value === undefined) ?
        fallback : Number(value);
    if (isNaN(parsed) || !isFinite(parsed)) parsed = fallback;
    if (minValue !== undefined && parsed < minValue) parsed = minValue;
    if (maxValue !== undefined && parsed > maxValue) parsed = maxValue;
    return parsed;
}

function ac3DModulo(value, divisor) {
    return ((value % divisor) + divisor) % divisor;
}

function ac3DCardIndex(expr) {
    if (!expr) return -1;
    var match = expr.match(/var cardIndex = ([0-9]+);/);
    return match ? parseInt(match[1], 10) : -1;
}

function ac3DCardTotal(expr) {
    if (!expr) return -1;
    var match = expr.match(/var totalCards = ([0-9]+);/);
    return match ? parseInt(match[1], 10) : -1;
}

function ac3DTransformProperty(layer, matchName, displayName) {
    if (!layer) return null;
    try {
        var transform = layer.property("ADBE Transform Group");
        if (transform) {
            var matched = transform.property(matchName);
            if (matched) return matched;
        }
    } catch(e) {}
    try { return layer.property(displayName); } catch(displayErr) {}
    return null;
}

function ac3DPosition(layer) {
    return ac3DTransformProperty(layer, "ADBE Position", "Position");
}

function ac3DScale(layer) {
    return ac3DTransformProperty(layer, "ADBE Scale", "Scale");
}

function ac3DOrientation(layer) {
    return ac3DTransformProperty(layer, "ADBE Orientation", "Orientation");
}

function ac3DYRotation(layer) {
    return ac3DTransformProperty(layer, "ADBE Rotate Y", "Y Rotation");
}

function ac3DOpacity(layer) {
    return ac3DTransformProperty(layer, "ADBE Opacity", "Opacity");
}

function ac3DPointOfInterest(layer) {
    return ac3DTransformProperty(
        layer,
        "ADBE Point of Interest",
        "Point of Interest"
    );
}

function ac3DCameraOption(camera, matchName, displayName) {
    if (!camera) return null;
    try {
        var options = camera.property("ADBE Camera Options Group");
        if (options) {
            var matched = options.property(matchName);
            if (matched) return matched;
            matched = options.property(displayName);
            if (matched) return matched;
        }
    } catch(e) {}
    try {
        return camera.property("Camera Options").property(displayName);
    } catch(displayErr) {}
    return null;
}

function ac3DEffects(layer) {
    if (!layer) return null;
    try { return layer.property("ADBE Effect Parade"); } catch(e) {}
    try { return layer.property("Effects"); } catch(displayErr) {}
    return null;
}

function ac3DLayerSize(layer, sampleTime) {
    var width = 0;
    var height = 0;
    try {
        var rect = layer.sourceRectAtTime(sampleTime, true);
        width = Math.abs(rect.width);
        height = Math.abs(rect.height);
    } catch(e) {
        try { width = Math.abs(layer.width); } catch(widthErr) { width = 0; }
        try { height = Math.abs(layer.height); } catch(heightErr) { height = 0; }
    }

    var scale = ac3DScale(layer);
    var scaleValue = null;
    try { scaleValue = scale ? scale.valueAtTime(sampleTime, false) : null; } catch(scaleTimeErr) {}
    if (!scaleValue) {
        try { scaleValue = scale ? scale.value : null; } catch(scaleErr) { scaleValue = null; }
    }
    if (scaleValue && scaleValue.length >= 2) {
        width *= Math.abs(scaleValue[0]) / 100;
        height *= Math.abs(scaleValue[1]) / 100;
    }
    if (width < 1) width = 100;
    if (height < 1) height = 100;
    return {width: width, height: height};
}

function ac3DLayoutPoint(layout, cardIndex, totalCards, progress, settings) {
    var mode = ac3DNormalizeLayout(layout);
    var total = Math.floor(ac3DNumber(totalCards, 1, 1, 100000));
    var index = ac3DModulo(Math.floor(ac3DNumber(cardIndex, 0)), total);
    var current = ac3DNumber(progress, 0);
    var size = ac3DNumber(settings && settings.size, 500, 1);
    var spread = ac3DNumber(settings && settings.spread, 360, 1, 360);
    var tilt = ac3DNumber(settings && settings.tilt, 20, -89, 89) * Math.PI / 180;
    var opening = ac3DNumber(settings && settings.opening, 25, 0, 80);
    var reverse = settings && settings.reverseDirection ? -1 : 1;
    var x = 0;
    var y = 0;
    var z = 0;
    var opacity = 100;

    if (mode === "globe") {
        var golden = Math.PI * (3 - Math.sqrt(5));
        var unitY = 1 - 2 * (index + 0.5) / total;
        var unitRadius = Math.sqrt(Math.max(0, 1 - unitY * unitY));
        var theta = index * golden + current * (2 * Math.PI / total) * reverse;
        var baseX = Math.cos(theta) * unitRadius * size;
        var baseY = unitY * size;
        var baseZ = Math.sin(theta) * unitRadius * size;
        x = baseX;
        y = baseY * Math.cos(tilt) - baseZ * Math.sin(tilt);
        z = baseY * Math.sin(tilt) + baseZ * Math.cos(tilt);
        var backFade = ac3DNumber(settings && settings.backFade, 35, 0, 100);
        var backAmount = Math.max(0, z / size);
        opacity = 100 - backAmount * backFade;
    } else if (mode === "tilted") {
        var available = 360 * (1 - opening / 100);
        var tiltedStep = total > 1 ? available / (total - 1) : 0;
        var tiltedAngle = (index * tiltedStep - current * tiltedStep * reverse) * Math.PI / 180;
        var ringX = size * Math.sin(tiltedAngle);
        x = ringX * Math.cos(tilt);
        y = ringX * Math.sin(tilt);
        z = -size * 0.58 * Math.cos(tiltedAngle);
    } else if (mode === "depth") {
        var phase = ac3DModulo(index - current * reverse, total) / total;
        var depthSpread = ac3DNumber(settings && settings.spread, 220, 0);
        x = Math.sin(index * 2.3999632297) * depthSpread;
        y = Math.cos(index * 2.3999632297) * depthSpread * 0.35;
        z = -size / 2 + phase * size;
        var edge = Math.min(phase, 1 - phase);
        opacity = Math.min(100, Math.max(0, edge / 0.1 * 100));
    } else {
        var ringStep = Math.abs(spread - 360) < 0.001 ? spread / total : (total > 1 ? spread / (total - 1) : 0);
        var ringAngle = (index * ringStep - current * ringStep * reverse) * Math.PI / 180;
        x = size * Math.sin(ringAngle);
        z = -size * Math.cos(ringAngle);
    }

    return {x: x, y: y, z: z, opacity: opacity};
}

function acCalculate3DFit(comp, layers, layoutOrSpread, settings) {
    if (!comp || !(comp instanceof CompItem) || !layers || layers.length < 1) {
        throw new Error("Select at least one usable layer before fitting the layout.");
    }

    var layout = "ring";
    var fitSettings = settings || {};
    if (typeof layoutOrSpread === "string") {
        layout = ac3DNormalizeLayout(layoutOrSpread);
    } else if (layoutOrSpread !== undefined) {
        fitSettings.spread = layoutOrSpread;
    }

    var maxWidth = 0;
    var maxHeight = 0;
    var padding = ac3DNumber(fitSettings.padding, 0, 0, 1000);
    var sampleTime = comp.time;
    for (var i = 0; i < layers.length; i++) {
        var layerSize = ac3DLayerSize(layers[i], sampleTime);
        if (layerSize.width > maxWidth) maxWidth = layerSize.width;
        if (layerSize.height > maxHeight) maxHeight = layerSize.height;
    }
    maxWidth += padding * 2;
    maxHeight += padding * 2;

    var count = layers.length;
    var gap = Math.max(maxWidth, maxHeight) * 1.2;
    var size;
    if (layout === "globe") {
        var minUnitDistance = 2;
        for (var a = 0; a < count; a++) {
            var pointA = ac3DLayoutPoint("globe", a, count, 0, {size: 1, tilt: 0, backFade: 0});
            for (var b = a + 1; b < count; b++) {
                var pointB = ac3DLayoutPoint("globe", b, count, 0, {size: 1, tilt: 0, backFade: 0});
                var dx = pointA.x - pointB.x;
                var dy = pointA.y - pointB.y;
                var dz = pointA.z - pointB.z;
                var distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
                if (distance < minUnitDistance) minUnitDistance = distance;
            }
        }
        size = gap / Math.max(0.05, minUnitDistance);
    } else if (layout === "tilted") {
        var opening = ac3DNumber(fitSettings.opening, 25, 0, 80);
        var radians = 2 * Math.PI * (1 - opening / 100);
        size = gap * Math.max(1, count - 1) / Math.max(0.25, radians);
    } else if (layout === "depth") {
        size = gap * Math.max(3, count - 1);
    } else {
        var angle = ac3DNumber(fitSettings.spread, 360, 10, 360);
        var angleRad = angle * Math.PI / 180;
        var steps = Math.abs(angle - 360) < 0.001 ? count : Math.max(1, count - 1);
        size = gap * steps / angleRad;
    }
    size = Math.max(size, maxHeight * 0.65, 100);

    var compWidth = comp.width || 1920;
    var compHeight = comp.height || 1080;
    var viewport = Math.min(compWidth, compHeight);
    var viewDistance = size + Math.max(
        viewport * 0.65,
        Math.max(maxWidth, maxHeight) * 2.5
    );
    return {
        size: Math.round(size),
        radius: Math.round(size),
        viewDistance: Math.round(viewDistance),
        count: count
    };
}

function ac3DIsVisualLayer(layer) {
    if (!layer || layer.locked) return false;
    if (acLayerHasManagedResource(layer)) return false;
    try { if (layer.nullLayer || layer.adjustmentLayer || layer.guideLayer) return false; } catch(layerKindErr) {}
    try { if (layer.hasVideo === false) return false; } catch(videoErr) {}
    try { if (layer.property("ADBE Camera Options Group")) return false; } catch(cameraErr) {}
    try { if (layer.property("ADBE Light Options Group")) return false; } catch(lightErr) {}
    var position = ac3DPosition(layer);
    return !!(position && position.canSetExpression);
}

function acGetSelected3DFitLayers(comp) {
    var layers = [];
    if (!comp || !(comp instanceof CompItem)) return layers;
    var selected = comp.selectedLayers;
    for (var i = 0; i < selected.length; i++) {
        if (ac3DIsVisualLayer(selected[i])) layers.push(selected[i]);
    }
    return layers;
}

function acGet3DCardLayers(comp, instanceId) {
    var layers = [];
    if (!comp || !(comp instanceof CompItem)) return layers;
    for (var i = 1; i <= comp.numLayers; i++) {
        var layer = comp.layer(i);
        var position = ac3DPosition(layer);
        if (position && position.canSetExpression &&
                acIsOwnedExpression(position.expression, instanceId) &&
                ac3DCardIndex(position.expression) >= 0) {
            layers.push(layer);
        }
    }
    layers.sort(function(a, b) {
        return ac3DCardIndex(ac3DPosition(a).expression) -
            ac3DCardIndex(ac3DPosition(b).expression);
    });
    return layers;
}

function ac3DLayoutFromController(controller) {
    var layout = acCommentValue(controller ? controller.comment : "", "AC_LAYOUT");
    return ac3DNormalizeLayout(layout);
}

function ac3DCardToken(instanceId) {
    return "AC_CARD_ID=" + instanceId + ";";
}

function ac3DOriginal3DKey(instanceId) {
    return "AC_ORIG_3D_" + acStableIdToken(instanceId);
}

function ac3DTagCard(layer, instanceId, original3D, instanceName) {
    var current = acReadMetadata(layer ? layer.comment : "");
    if (current.valid && current.data.id === instanceId &&
            current.data.role === "Card") {
        return;
    }
    if (current.present) {
        throw new Error("Layer \"" + layer.name +
            "\" already contains AutoCarousel metadata.");
    }
    layer.comment = acAppendCommentToken(
        layer.comment || "",
        acBuildManagedComment(
            instanceId,
            "3D",
            instanceName || instanceId,
            "Card",
            {original3D: original3D ? "1" : "0"}
        )
    );
}

function ac3DStripToken(comment, key, expectedValue) {
    return acStripCommentKey(comment, key, expectedValue);
}

function ac3DClearCardTag(layer, instanceId, restore3D) {
    if (!layer) return false;
    var current = acReadMetadata(layer.comment || "");
    if (current.valid && current.data.id === instanceId &&
            current.data.role === "Card") {
        if (restore3D && current.data.original3D === "0") {
            try { layer.threeDLayer = false; } catch(currentRestoreError) {}
        }
        layer.comment = acRemoveMetadata(layer.comment, instanceId);
        return true;
    }
    if (acCommentValue(layer.comment || "", "AC_CARD_ID") !== instanceId) {
        return false;
    }
    var originalKey = ac3DOriginal3DKey(instanceId);
    var original3D = acCommentValue(layer.comment, originalKey);
    layer.comment = ac3DStripToken(layer.comment, "AC_CARD_ID", instanceId);
    layer.comment = ac3DStripToken(layer.comment, originalKey);
    if (restore3D && original3D === "0") {
        try { layer.threeDLayer = false; } catch(e) {}
    }
    return true;
}

function ac3DBuildControlReader(controllerName, instanceId) {
    return acBuildControllerLookup(instanceId, controllerName) +
        "function acv(n, f) { try { return ctrl.effect(n)(1).value; } catch (e) { return f; } }\n";
}

function ac3DBuildMotionLines(defaults, totalCards) {
    return "var progress = acv(\"" + AC3D_FX_PROGRESS + "\", " + defaults.progress + ");\n" +
        "if (acv(\"" + AC3D_FX_AUTO + "\", " + (defaults.autoMove ? 1 : 0) + ") == 1) {\n" +
        "    var loopDuration = Math.max(0.01, acv(\"" +
            AC3D_FX_LOOP + "\", " + defaults.loopDuration + "));\n" +
        "    var timeOrigin = acv(\"" + AC3D_FX_ORIGIN + "\", " +
            defaults.timeOrigin + ");\n" +
        "    progress += (time - timeOrigin) * " + totalCards +
            " / loopDuration;\n" +
        "}\n" +
        "var direction = acv(\"" + AC3D_FX_DIRECTION + "\", " + (defaults.reverseDirection ? 1 : 0) + ") == 1 ? -1 : 1;\n";
}

// Kept only for v2/v3 Ring rigs. New v4 rigs use Orientation and the
// layout-specific builders below.
function acBuild3DRotationExpression(instanceId, controllerName, cardIndex, totalCards, orientation) {
    var tagPrefix = acBuildTagPrefix(instanceId);
    if (orientation === "Face Camera") return tagPrefix + "\n0;";
    return tagPrefix + "\n" +
        acBuildControllerLookup(instanceId, controllerName) +
        "var arcAngle = ctrl.effect(\"Carousel Spread\")(\"Slider\").value;\n" +
        "var currIdx = ctrl.effect(\"Active Card\")(\"Slider\").value;\n" +
        "var autoMove = ctrl.effect(\"Auto Move\")(\"Checkbox\").value;\n" +
        "if (autoMove == 1) { currIdx += time * ctrl.effect(\"Speed (cards/sec)\")(\"Slider\").value; }\n" +
        "var cardIndex = " + cardIndex + ";\n" +
        "var totalCards = " + totalCards + ";\n" +
        "var stepAngle = arcAngle == 360 ? arcAngle / totalCards : arcAngle / Math.max(1, totalCards - 1);\n" +
        "cardIndex * stepAngle - currIdx * stepAngle;";
}

function ac3DBuildPositionExpression(layout, instanceId, controllerName, cardIndex, totalCards, defaults) {
    var tag = acBuild3DTagPrefix(instanceId);
    var expression = tag + "\n" +
        ac3DBuildControlReader(controllerName, instanceId) +
        ac3DBuildMotionLines(defaults, totalCards) +
        "var cardIndex = " + cardIndex + ";\n" +
        "var totalCards = " + totalCards + ";\n" +
        "var size = Math.max(1, acv(\"" + AC3D_FX_SIZE + "\", " + defaults.size + "));\n" +
        "var x = 0; var y = 0; var z = 0;\n";

    if (layout === "globe") {
        expression +=
            "var golden = Math.PI * (3 - Math.sqrt(5));\n" +
            "var unitY = 1 - 2 * (cardIndex + 0.5) / totalCards;\n" +
            "var unitRadius = Math.sqrt(Math.max(0, 1 - unitY * unitY));\n" +
            "var theta = cardIndex * golden + progress * (2 * Math.PI / totalCards) * direction;\n" +
            "var bx = Math.cos(theta) * unitRadius * size;\n" +
            "var by = unitY * size;\n" +
            "var bz = Math.sin(theta) * unitRadius * size;\n" +
            "var tilt = acv(\"" + AC3D_FX_TILT + "\", " + defaults.tilt + ") * Math.PI / 180;\n" +
            "x = bx; y = by * Math.cos(tilt) - bz * Math.sin(tilt); z = by * Math.sin(tilt) + bz * Math.cos(tilt);\n";
    } else if (layout === "tilted") {
        expression +=
            "var opening = Math.max(0, Math.min(80, acv(\"" + AC3D_FX_OPENING + "\", " + defaults.opening + ")));\n" +
            "var available = 360 * (1 - opening / 100);\n" +
            "var stepAngle = totalCards > 1 ? available / (totalCards - 1) : 0;\n" +
            "var angle = (cardIndex * stepAngle - progress * stepAngle * direction) * Math.PI / 180;\n" +
            "var ringX = size * Math.sin(angle);\n" +
            "var tilt = acv(\"" + AC3D_FX_TILT + "\", " + defaults.tilt + ") * Math.PI / 180;\n" +
            "x = ringX * Math.cos(tilt); y = ringX * Math.sin(tilt); z = -size * 0.58 * Math.cos(angle);\n";
    } else if (layout === "depth") {
        expression +=
            "var phase = ((cardIndex - progress * direction) % totalCards + totalCards) % totalCards / totalCards;\n" +
            "var spread = Math.max(0, acv(\"" + AC3D_FX_SPREAD + "\", " + defaults.spread + "));\n" +
            "x = Math.sin(cardIndex * 2.3999632297) * spread;\n" +
            "y = Math.cos(cardIndex * 2.3999632297) * spread * 0.35;\n" +
            "z = -size / 2 + phase * size;\n";
    } else {
        expression +=
            "var spread = Math.max(10, Math.min(360, acv(\"" + AC3D_FX_SPREAD + "\", " + defaults.spread + ")));\n" +
            "var stepAngle = Math.abs(spread - 360) < 0.001 ? spread / totalCards : spread / Math.max(1, totalCards - 1);\n" +
            "var angle = (cardIndex * stepAngle - progress * stepAngle * direction) * Math.PI / 180;\n" +
            "x = size * Math.sin(angle); z = -size * Math.cos(angle);\n";
    }

    var fallbackCenter = defaults.center || [0, 0, 0];
    expression +=
        "var center = ctrl == null ? [" + fallbackCenter[0] + ", " + fallbackCenter[1] + ", " + fallbackCenter[2] + "] : ctrl.toWorld(ctrl.anchorPoint);\n" +
        "var target = center + [x, y, z];\n" +
        "thisLayer.hasParent ? thisLayer.parent.fromWorld(target) : target;";
    return expression;
}

function ac3DBuildOpacityExpression(layout, instanceId, controllerName, cardIndex, totalCards, defaults) {
    var expression = acBuild3DTagPrefix(instanceId) + "\n" +
        ac3DBuildControlReader(controllerName, instanceId) +
        ac3DBuildMotionLines(defaults, totalCards) +
        "var cardIndex = " + cardIndex + ";\n" +
        "var totalCards = " + totalCards + ";\n";
    if (layout === "globe") {
        expression +=
            "var size = Math.max(1, acv(\"" + AC3D_FX_SIZE + "\", " + defaults.size + "));\n" +
            "var golden = Math.PI * (3 - Math.sqrt(5));\n" +
            "var unitY = 1 - 2 * (cardIndex + 0.5) / totalCards;\n" +
            "var unitRadius = Math.sqrt(Math.max(0, 1 - unitY * unitY));\n" +
            "var theta = cardIndex * golden + progress * (2 * Math.PI / totalCards) * direction;\n" +
            "var by = unitY * size; var bz = Math.sin(theta) * unitRadius * size;\n" +
            "var tilt = acv(\"" + AC3D_FX_TILT + "\", " + defaults.tilt + ") * Math.PI / 180;\n" +
            "var z = by * Math.sin(tilt) + bz * Math.cos(tilt);\n" +
            "var fade = Math.max(0, Math.min(100, acv(\"" + AC3D_FX_BACK_FADE + "\", " + defaults.backFade + ")));\n" +
            "value * (1 - Math.max(0, z / size) * fade / 100);";
    } else {
        expression +=
            "var phase = ((cardIndex - progress * direction) % totalCards + totalCards) % totalCards / totalCards;\n" +
            "var edge = Math.min(phase, 1 - phase);\n" +
            "value * Math.min(1, Math.max(0, edge / 0.1));";
    }
    return expression;
}

function ac3DBuildOrientationExpression(layout, facing, instanceId, controllerName, cardIndex, totalCards, defaults) {
    var fallbackCenter = defaults.center || [0, 0, 0];
    var expression = acBuild3DTagPrefix(instanceId) + "\n" +
        "// AC_FACING=" + facing + "\n" +
        ac3DBuildControlReader(controllerName, instanceId) +
        "var cardIndex = " + cardIndex + ";\n" +
        "var totalCards = " + totalCards + ";\n" +
        "var here = thisLayer.toWorld(thisLayer.anchorPoint);\n";
    if (facing === "Face Camera") {
        expression +=
            "var distance = Math.max(1, acv(\"" + AC3D_FX_CAMERA + "\", " + defaults.viewDistance + "));\n" +
            "var center = ctrl == null ? [" + fallbackCenter[0] + ", " + fallbackCenter[1] + ", " + fallbackCenter[2] + "] : ctrl.toWorld(ctrl.anchorPoint);\n" +
            "var target = center + [0, 0, -distance];\n";
    } else {
        expression +=
            "var target = ctrl == null ? [" + fallbackCenter[0] + ", " + fallbackCenter[1] + ", " + fallbackCenter[2] + "] : ctrl.toWorld(ctrl.anchorPoint);\n";
    }
    expression +=
        "var direction = target - here;\n" +
        "if (length(direction) < 0.0001) { value; } else {\n" +
        "    var localDirection = thisLayer.hasParent ? thisLayer.parent.fromWorldVec(direction) : direction;\n" +
        "    lookAt([0, 0, 0], localDirection);\n" +
        "}";
    return expression;
}

function ac3DCreateSettings(opts) {
    var layout = ac3DNormalizeLayout(opts.layout);
    var cardOrientation = opts.cardOrientation || "Follow Ring";
    if (cardOrientation !== "Follow Ring" &&
            cardOrientation !== "Face Camera" &&
            cardOrientation !== "Keep Original") {
        throw new Error("Card facing must be Follow layout, Face camera, or Keep as is.");
    }
    return {
        layout: layout,
        progress: ac3DNumber(opts.startIdx, 0),
        autoMove: acBooleanOption(opts.autoMove, false, "Auto animate"),
        speed: ac3DNumber(opts.speed, 0.5, -100, 100),
        loopDuration: ac3DNumber(opts.loopDuration, 8, 0.01, 86400),
        timeOrigin: ac3DNumber(opts.timeOrigin, 0, -1000000, 1000000),
        size: ac3DNumber(opts.size !== undefined ? opts.size : opts.radius, 500, 1, 100000),
        spread: ac3DNumber(opts.spread, layout === "depth" ? 220 : 360, layout === "depth" ? 0 : 10, layout === "depth" ? 100000 : 360),
        tilt: ac3DNumber(opts.tilt, 20, -89, 89),
        backFade: ac3DNumber(opts.backFade, 35, 0, 100),
        opening: ac3DNumber(opts.opening, 25, 0, 80),
        reverseDirection: acBooleanOption(
            opts.reverseDirection,
            false,
            "Reverse direction"
        ),
        viewDistance: ac3DNumber(opts.viewDistance, 1200, 1, 100000),
        cardOrientation: cardOrientation,
        focusBlur: acBooleanOption(opts.focusBlur, false, "Depth blur"),
        blurStrength: ac3DNumber(opts.blurStrength, 200, 0, 10000)
    };
}

function ac3DValidateCreateLayers(layers, settings) {
    for (var i = 0; i < layers.length; i++) {
        var layer = layers[i];
        var parent = layer.parent;
        var parentDepth = 0;
        while (parent && parentDepth < 100) {
            var parentScale = ac3DScale(parent);
            var parentScaleValue = null;
            try { parentScaleValue = parentScale ? parentScale.value : null; } catch(parentScaleErr) {}
            if (parentScaleValue) {
                for (var scaleIndex = 0; scaleIndex < parentScaleValue.length; scaleIndex++) {
                    if (Math.abs(parentScaleValue[scaleIndex]) < 0.0001) {
                        throw new Error("Layer \"" + layer.name +
                            "\" has a parent with 0% Scale. AutoCarousel cannot calculate a safe 3D position.");
                    }
                }
            }
            parent = parent.parent;
            parentDepth++;
        }
        var position = ac3DPosition(layer);
        if (!position || !position.canSetExpression) {
            throw new Error("Layer \"" + layer.name + "\" cannot receive a Position expression.");
        }
        if (position.expression) {
            throw new Error("Layer \"" + layer.name +
                "\" already has a Position expression. AutoCarousel did not overwrite it.");
        }
        if (layer.threeDLayer && settings.cardOrientation !== "Keep Original") {
            var orientation = ac3DOrientation(layer);
            if (orientation && orientation.expression) {
                throw new Error("Layer \"" + layer.name +
                    "\" already has an Orientation expression. Choose Keep as is or remove it first.");
            }
        }
        if (settings.layout === "globe" || settings.layout === "depth") {
            var opacity = ac3DOpacity(layer);
            if (!opacity || !opacity.canSetExpression) {
                throw new Error("Layer \"" + layer.name + "\" cannot receive an Opacity expression.");
            }
            if (opacity.expression) {
                throw new Error("Layer \"" + layer.name +
                    "\" already has an Opacity expression. AutoCarousel did not overwrite it.");
            }
        }
    }
}

function ac3DAddSlider(effects, name, value) {
    var effect = effects.addProperty("ADBE Slider Control");
    effect.name = name;
    effect.property(1).setValue(value);
    return effect;
}

function ac3DAddCheckbox(effects, name, value) {
    var effect = effects.addProperty("ADBE Checkbox Control");
    effect.name = name;
    effect.property(1).setValue(value ? 1 : 0);
    return effect;
}

function ac3DAddControllerEffects(controller, settings) {
    var effects = ac3DEffects(controller);
    if (!effects) throw new Error("The generated controls layer cannot hold effects.");
    ac3DAddSlider(effects, AC3D_FX_PROGRESS, settings.progress);
    ac3DAddCheckbox(effects, AC3D_FX_AUTO, settings.autoMove);
    ac3DAddSlider(effects, AC3D_FX_SPEED, settings.speed);
    ac3DAddSlider(effects, AC3D_FX_LOOP, settings.loopDuration);
    ac3DAddSlider(effects, AC3D_FX_ORIGIN, settings.timeOrigin);
    ac3DAddSlider(effects, AC3D_FX_SIZE, settings.size);
    if (settings.layout === "ring" || settings.layout === "depth") {
        ac3DAddSlider(effects, AC3D_FX_SPREAD, settings.spread);
    }
    if (settings.layout === "globe" || settings.layout === "tilted") {
        ac3DAddSlider(effects, AC3D_FX_TILT, settings.tilt);
    }
    if (settings.layout === "globe") {
        ac3DAddSlider(effects, AC3D_FX_BACK_FADE, settings.backFade);
    }
    if (settings.layout === "tilted") {
        ac3DAddSlider(effects, AC3D_FX_OPENING, settings.opening);
    }
    ac3DAddCheckbox(effects, AC3D_FX_DIRECTION, settings.reverseDirection);
    ac3DAddSlider(effects, AC3D_FX_CAMERA, settings.viewDistance);
}

function ac3DLayoutCenter(comp, layers) {
    for (var parentCheck = 0; parentCheck < layers.length; parentCheck++) {
        if (layers[parentCheck].parent) {
            // ExtendScript cannot reliably ask a parented AVLayer for its
            // unprojected world position. Comp center is deterministic; the
            // user can move the generated controls layer afterwards.
            return [comp.width / 2, comp.height / 2, 0];
        }
    }
    var sumX = 0;
    var sumY = 0;
    var sumZ = 0;
    for (var i = 0; i < layers.length; i++) {
        var position = ac3DPosition(layers[i]);
        var value = position ? position.value : [0, 0, 0];
        sumX += value[0];
        sumY += value[1];
        sumZ += value.length > 2 ? value[2] : 0;
    }
    return [sumX / layers.length, sumY / layers.length, sumZ / layers.length];
}

function ac3DSetCameraOptions(camera, settings) {
    var depth = ac3DCameraOption(camera, "ADBE Camera Depth of Field", "Depth of Field");
    var focus = ac3DCameraOption(camera, "ADBE Camera Focus Distance", "Focus Distance");
    var aperture = ac3DCameraOption(camera, "ADBE Camera Aperture", "Aperture");
    if (depth && depth.numKeys === 0 && !depth.expression) depth.setValue(settings.focusBlur ? 1 : 0);
    if (focus && focus.numKeys === 0 && !focus.expression) focus.setValue(settings.viewDistance);
    if (aperture && aperture.numKeys === 0 && !aperture.expression) aperture.setValue(settings.blurStrength / 4);
}

function ac3DBuildCameraExpressions(controller, instanceId, settings) {
    var tag = acBuild3DTagPrefix(instanceId);
    var reader = ac3DBuildControlReader(controller.name, instanceId);
    return {
        position: tag + "\n" + reader +
            "if (ctrl == null) {\n" +
            "    value;\n" +
            "} else {\n" +
            "    var distance = Math.max(1, acv(\"" +
                AC3D_FX_CAMERA + "\", " + settings.viewDistance + "));\n" +
            "    ctrl.toWorld(ctrl.anchorPoint) + [0, 0, -distance];\n" +
            "}",
        pointOfInterest: tag + "\n" + reader +
            "ctrl == null ? value : ctrl.toWorld(ctrl.anchorPoint);",
        focusDistance: tag + "\n" + reader +
            "Math.max(1, acv(\"" + AC3D_FX_CAMERA + "\", " +
                settings.viewDistance + "));"
    };
}

function ac3DSetCameraExpressions(camera, controller, instanceId, settings) {
    var expressions = ac3DBuildCameraExpressions(
        controller,
        instanceId,
        settings
    );
    var position = ac3DPosition(camera);
    var pointOfInterest = ac3DPointOfInterest(camera);
    var focusDistance = ac3DCameraOption(
        camera,
        "ADBE Camera Focus Distance",
        "Focus Distance"
    );
    position.expression = expressions.position;
    pointOfInterest.expression = expressions.pointOfInterest;
    if (focusDistance && !focusDistance.expression) {
        focusDistance.expression = expressions.focusDistance;
    }
    if (position.expressionError) {
        throw new Error("Carousel camera Position expression failed: " +
            position.expressionError);
    }
    if (pointOfInterest.expressionError) {
        throw new Error("Carousel camera Point of Interest expression failed: " +
            pointOfInterest.expressionError);
    }
    if (focusDistance && focusDistance.expressionError) {
        throw new Error("Carousel camera Focus Distance expression failed: " +
            focusDistance.expressionError);
    }
}

function ac3DValidateAssignedExpression(property, layerName, label) {
    if (property && property.expressionError) {
        throw new Error("Layer \"" + layerName + "\" " + label +
            " expression failed: " + property.expressionError);
    }
}

function build3DCarousel(opts) {
    var comp = app.project ? app.project.activeItem : null;
    if (!comp || !(comp instanceof CompItem)) {
        throw new Error("Please select an active composition.");
    }

    var selectionSnapshot = acCaptureSelection(comp);
    var selected = comp.selectedLayers;
    var layers = [];
    var skipped = 0;
    for (var i = 0; i < selected.length; i++) {
        if (ac3DIsVisualLayer(selected[i])) layers.push(selected[i]);
        else skipped++;
    }
    layers.sort(function(a, b) { return a.index - b.index; });
    if (acBooleanOption(opts.revOrder, false, "Reverse order")) {
        layers.reverse();
    }
    if (layers.length < AC_3D_MIN_CARDS) {
        throw new Error("Select at least " + AC_3D_MIN_CARDS +
            " unlocked visual layers. AutoCarousel found " + layers.length + " usable layer" +
            (layers.length === 1 ? "." : "s."));
    }

    var settings = ac3DCreateSettings(opts);
    settings.timeOrigin = opts.timeOrigin === undefined ?
        comp.time : settings.timeOrigin;
    ac3DValidateCreateLayers(layers, settings);
    if (acBooleanOption(opts.autoFit, false, "Auto fit")) {
        var fit = acCalculate3DFit(comp, layers, settings.layout, settings);
        settings.size = fit.size;
        settings.viewDistance = fit.viewDistance;
    }

    var instanceId = acValidateInstanceId(
        opts.instanceId || acGenerateInstanceId(comp)
    );
    var instanceName = acSanitizeName(opts.instanceName) || "3D Carousel";
    var controllerName = acGetControllerName(instanceId, instanceName);
    var cameraName = acGetCameraName(instanceId, instanceName);
    var snapshots = [];
    for (var snapshotIndex = 0; snapshotIndex < layers.length; snapshotIndex++) {
        snapshots.push({
            layer: layers[snapshotIndex],
            threeD: layers[snapshotIndex].threeDLayer,
            comment: layers[snapshotIndex].comment || ""
        });
    }

    var controller = null;
    var camera = null;
    acMarkMutationStarted();
    app.beginUndoGroup("Create " + ac3DLayoutName(settings.layout) + " Carousel");
    try {
        var center = ac3DLayoutCenter(comp, layers);
        settings.center = center;

        controller = comp.layers.addShape();
        controller.name = controllerName;
        controller.threeDLayer = true;
        ac3DPosition(controller).setValue(center);
        controller.label = 14;
        controller.guideLayer = true;
        controller.comment = acBuildManagedComment(
            instanceId,
            "3D",
            instanceName,
            "Controller",
            {layout: settings.layout}
        );
        ac3DAddControllerEffects(controller, settings);
        acEnsureControllerMarker(controller, instanceId);

        camera = comp.layers.addCamera(cameraName, [center[0], center[1]]);
        ac3DPosition(camera).setValue([center[0], center[1], center[2] - settings.viewDistance]);
        ac3DPointOfInterest(camera).setValue(center);
        camera.label = 14;
        camera.comment = acBuildManagedComment(
            instanceId,
            "3D",
            instanceName,
            "Camera",
            {layout: settings.layout}
        );
        ac3DSetCameraOptions(camera, settings);
        ac3DSetCameraExpressions(camera, controller, instanceId, settings);

        for (var cardIndex = 0; cardIndex < layers.length; cardIndex++) {
            var layer = layers[cardIndex];
            var original3D = layer.threeDLayer;
            layer.threeDLayer = true;
            ac3DTagCard(layer, instanceId, original3D, instanceName);
            ac3DPosition(layer).expression = ac3DBuildPositionExpression(
                settings.layout,
                instanceId,
                controller.name,
                cardIndex,
                layers.length,
                settings
            );
            ac3DValidateAssignedExpression(
                ac3DPosition(layer),
                layer.name,
                "Position"
            );
            if (settings.cardOrientation !== "Keep Original") {
                ac3DOrientation(layer).expression = ac3DBuildOrientationExpression(
                    settings.layout,
                    settings.cardOrientation,
                    instanceId,
                    controller.name,
                    cardIndex,
                    layers.length,
                    settings
                );
                ac3DValidateAssignedExpression(
                    ac3DOrientation(layer),
                    layer.name,
                    "Orientation"
                );
            }
            if (settings.layout === "globe" || settings.layout === "depth") {
                ac3DOpacity(layer).expression = ac3DBuildOpacityExpression(
                    settings.layout,
                    instanceId,
                    controller.name,
                    cardIndex,
                    layers.length,
                    settings
                );
                ac3DValidateAssignedExpression(
                    ac3DOpacity(layer),
                    layer.name,
                    "Opacity"
                );
            }
        }
    } catch(buildErr) {
        var rollbackComplete = true;
        for (var restoreIndex = 0; restoreIndex < snapshots.length; restoreIndex++) {
            var snapshot = snapshots[restoreIndex];
            try {
                var restorePosition = ac3DPosition(snapshot.layer);
                var restoreOrientation = ac3DOrientation(snapshot.layer);
                var restoreOpacity = ac3DOpacity(snapshot.layer);
                if (restorePosition && acIsOwnedExpression(restorePosition.expression, instanceId)) restorePosition.expression = "";
                if (restoreOrientation && acIsOwnedExpression(restoreOrientation.expression, instanceId)) restoreOrientation.expression = "";
                if (restoreOpacity && acIsOwnedExpression(restoreOpacity.expression, instanceId)) restoreOpacity.expression = "";
                snapshot.layer.comment = snapshot.comment;
                snapshot.layer.threeDLayer = snapshot.threeD;
            } catch(restoreErr) { rollbackComplete = false; }
        }
        try { if (camera) camera.remove(); }
        catch(removeCameraErr) { rollbackComplete = false; }
        try { if (controller) controller.remove(); }
        catch(removeControllerErr) { rollbackComplete = false; }
        acMarkRollbackResult(
            rollbackComplete,
            rollbackComplete ?
                "Create snapshots and generated helpers were restored." :
                "One or more Create rollback steps failed."
        );
        throw buildErr;
    } finally {
        acRestoreSelection(comp, selectionSnapshot);
        app.endUndoGroup();
    }

    acMarkMutationSucceeded();

    return "Created " + ac3DLayoutName(settings.layout) + " with " + layers.length +
        " cards" + (skipped ? "; skipped " + skipped + " unusable selected layer" +
        (skipped === 1 ? "." : "s.") : ".");
}

function ac3DEffect(controller, name) {
    var effects = ac3DEffects(controller);
    if (!effects) return null;
    try { return effects.property(name); } catch(e) {}
    return null;
}

function ac3DEffectValue(controller, name, fallback) {
    var effect = ac3DEffect(controller, name);
    try {
        var property = effect ? effect.property(1) : null;
        return property ? property.value : fallback;
    } catch(effectError) {}
    return fallback;
}

function ac3DExpressionFallbackCenter(expression, fallback) {
    var match = String(expression || "").match(
        /var center = ctrl == null \? \[([-+0-9.eE]+),\s*([-+0-9.eE]+),\s*([-+0-9.eE]+)\]/
    );
    if (!match) return fallback;
    var center = [
        parseFloat(match[1]),
        parseFloat(match[2]),
        parseFloat(match[3])
    ];
    if (!isFinite(center[0]) || !isFinite(center[1]) ||
            !isFinite(center[2])) {
        return fallback;
    }
    return center;
}

function ac3DUpdateSettings(controller, cards, layout, opts, legacy, comp) {
    var settings = ac3DCreateSettings(opts);
    settings.layout = layout;
    var progressName = legacy ? "Active Card" : AC3D_FX_PROGRESS;
    var autoName = legacy ? "Auto Move" : AC3D_FX_AUTO;
    var speedName = legacy ? "Speed (cards/sec)" : AC3D_FX_SPEED;
    var sizeName = legacy ? "Carousel Radius" : AC3D_FX_SIZE;
    var spreadName = legacy ? "Carousel Spread" : AC3D_FX_SPREAD;

    if (opts.startIdx === undefined) {
        settings.progress = ac3DEffectValue(
            controller,
            progressName,
            settings.progress
        );
    }
    if (opts.autoMove === undefined) {
        settings.autoMove = !!ac3DEffectValue(
            controller,
            autoName,
            settings.autoMove ? 1 : 0
        );
    }
    if (opts.speed === undefined) {
        settings.speed = ac3DEffectValue(
            controller,
            speedName,
            settings.speed
        );
    }
    var oldAutoMove = !!ac3DEffectValue(
        controller,
        legacy ? "Auto Move" : AC3D_FX_AUTO,
        settings.autoMove ? 1 : 0
    );
    if (!legacy) {
        if (opts.loopDuration === undefined) {
            settings.loopDuration = ac3DEffectValue(
                controller,
                AC3D_FX_LOOP,
                settings.loopDuration
            );
        }
        if (opts.timeOrigin === undefined) {
            settings.timeOrigin = ac3DEffectValue(
                controller,
                AC3D_FX_ORIGIN,
                settings.timeOrigin
            );
        }
        if (opts.autoMove !== undefined && settings.autoMove !== oldAutoMove) {
            if (settings.autoMove) {
                settings.timeOrigin = comp.time;
            } else if (opts.startIdx === undefined) {
                settings.progress += (comp.time - settings.timeOrigin) *
                    cards.length / Math.max(0.01, settings.loopDuration);
            }
        }
    }
    if (opts.size === undefined && opts.radius === undefined) {
        settings.size = ac3DEffectValue(
            controller,
            sizeName,
            settings.size
        );
    }
    if (opts.spread === undefined) {
        settings.spread = ac3DEffectValue(
            controller,
            spreadName,
            settings.spread
        );
    }
    if (!legacy) {
        if (opts.tilt === undefined) {
            settings.tilt = ac3DEffectValue(
                controller,
                AC3D_FX_TILT,
                settings.tilt
            );
        }
        if (opts.backFade === undefined) {
            settings.backFade = ac3DEffectValue(
                controller,
                AC3D_FX_BACK_FADE,
                settings.backFade
            );
        }
        if (opts.opening === undefined) {
            settings.opening = ac3DEffectValue(
                controller,
                AC3D_FX_OPENING,
                settings.opening
            );
        }
        if (opts.reverseDirection === undefined) {
            settings.reverseDirection = !!ac3DEffectValue(
                controller,
                AC3D_FX_DIRECTION,
                settings.reverseDirection ? 1 : 0
            );
        }
        if (opts.viewDistance === undefined) {
            settings.viewDistance = ac3DEffectValue(
                controller,
                AC3D_FX_CAMERA,
                settings.viewDistance
            );
        }
    }

    settings.center = [comp.width / 2, comp.height / 2, 0];
    if (cards.length > 0) {
        settings.center = ac3DExpressionFallbackCenter(
            ac3DPosition(cards[0]).expression,
            settings.center
        );
    }
    return settings;
}

function update3DCarousel(opts) {
    var comp = app.project ? app.project.activeItem : null;
    if (!comp || !(comp instanceof CompItem)) {
        throw new Error("Please select an active composition.");
    }
    if (!opts.instanceId) {
        throw new Error("No instance ID provided for update.");
    }

    var info = acResolveInstance(comp, opts.instanceId);
    var instanceId = info.id;
    var instanceName = info.name;
    var controller = acFindControllerLayer(comp, instanceId, instanceName);
    if (!controller) {
        throw new Error("Controller layer for \"" + instanceName +
            "\" not found.");
    }
    if (acHelperHasDuplicateKnownEffectName(controller, instanceId)) {
        throw new Error(
            "The carousel controls contain duplicate managed names. " +
            "Rename the extra control before updating."
        );
    }
    var layout = ac3DLayoutFromController(controller);
    var legacy = !acCommentValue(controller.comment, "AC_LAYOUT");
    acValidateControllerSchema(
        controller,
        instanceId,
        "3D",
        layout,
        legacy
    );
    if (opts.layout !== undefined &&
            ac3DNormalizeLayout(opts.layout) !== layout) {
        throw new Error("Layout is locked after creation. Create a new " +
            "carousel to use a different layout.");
    }
    var cards = acGet3DCardLayers(comp, instanceId);
    if (cards.length < 1) {
        throw new Error("This carousel has no managed card Position " +
            "expressions left to update.");
    }
    var camera = acFindGeneratedLayer(comp, instanceId, "Camera");
    if (!camera && acIsLegacyInstanceId(instanceId)) {
        try {
            camera = comp.layer(acGetCameraName(instanceId, instanceName));
        } catch(cameraLookupError) {
            camera = null;
        }
    }
    if (!camera) {
        throw new Error("The owned camera is missing. Update stopped " +
            "without changes; use Remove carousel to clean up this damaged rig.");
    }

    var settings = ac3DUpdateSettings(
        controller,
        cards,
        layout,
        opts,
        legacy,
        comp
    );

    if (!legacy) {
        var cameraPosition = ac3DPosition(camera);
        var cameraTarget = ac3DPointOfInterest(camera);
        if (cameraPosition && cameraPosition.expression &&
                !acIsOwnedExpression(cameraPosition.expression, instanceId)) {
            throw new Error("The carousel camera has a user Position expression. Update did not overwrite it.");
        }
        if (cameraTarget && cameraTarget.expression &&
                !acIsOwnedExpression(cameraTarget.expression, instanceId)) {
            throw new Error("The carousel camera has a user Point of Interest expression. Update did not overwrite it.");
        }
    }
    var cameraChecks = [
        ac3DCameraOption(camera, "ADBE Camera Depth of Field", "Depth of Field"),
        ac3DCameraOption(camera, "ADBE Camera Focus Distance", "Focus Distance"),
        ac3DCameraOption(camera, "ADBE Camera Aperture", "Aperture")
    ];
    for (var cameraCheckIndex = 0; cameraCheckIndex < cameraChecks.length; cameraCheckIndex++) {
        if (cameraChecks[cameraCheckIndex] &&
                cameraChecks[cameraCheckIndex].expression &&
                !acIsOwnedExpression(
                    cameraChecks[cameraCheckIndex].expression,
                    instanceId
                )) {
            throw new Error("The carousel camera has a user Camera Options " +
                "expression. Update stopped without changes.");
        }
    }

    if (opts.cardOrientation !== undefined && opts.cardOrientation !== "Keep Original") {
        for (var validationIndex = 0; validationIndex < cards.length; validationIndex++) {
            var orientation = legacy ? ac3DYRotation(cards[validationIndex]) :
                ac3DOrientation(cards[validationIndex]);
            if (orientation && orientation.expression &&
                    !acIsOwnedExpression(orientation.expression, instanceId)) {
                throw new Error("Layer \"" + cards[validationIndex].name +
                    "\" has a user facing expression. Update did not overwrite it.");
            }
        }
    }

    var valuePlans = [];
    var expressionPlans = [];
    var expressionPlanKeys = {};
    var preservedAnimated = 0;

    function planStaticValue(property, value) {
        if (!property) return;
        if (property.numKeys > 0 || property.expression) {
            preservedAnimated++;
            return;
        }
        valuePlans.push({
            property: property,
            oldValue: property.value,
            newValue: value
        });
    }

    function planEffect(name, value, requested) {
        if (!requested) return;
        var effect = ac3DEffect(controller, name);
        planStaticValue(effect ? effect.property(1) : null, value);
    }

    function planExpression(layer, property, expression, label) {
        if (!property || !property.canSetExpression) {
            throw new Error("Layer \"" + layer.name + "\" cannot receive a " +
                label + " expression.");
        }
        var matchName = "";
        try { matchName = property.matchName || ""; }
        catch(matchNameError) {}
        var key = String(layer.index) + "|" + (matchName || label);
        var existingIndex = expressionPlanKeys[key];
        if (existingIndex !== undefined) {
            expressionPlans[existingIndex].newExpression = expression;
            expressionPlans[existingIndex].desiredEnabled = expression ?
                (expressionPlans[existingIndex].oldExpression ?
                    expressionPlans[existingIndex].oldEnabled : true) : false;
            return;
        }
        expressionPlanKeys[key] = expressionPlans.length;
        var oldExpression = String(property.expression || "");
        var oldEnabled = property.expressionEnabled;
        expressionPlans.push({
            layer: layer,
            property: property,
            label: label,
            oldExpression: oldExpression,
            oldEnabled: oldEnabled,
            newExpression: expression,
            desiredEnabled: expression ? (oldExpression ? oldEnabled : true) : false
        });
    }

    if (legacy) {
        planEffect(
            "Carousel Radius",
            settings.size,
            opts.size !== undefined || opts.radius !== undefined
        );
        planEffect("Carousel Spread", settings.spread,
            opts.spread !== undefined);
        planEffect("Active Card", settings.progress,
            opts.startIdx !== undefined);
        planEffect("Auto Move", settings.autoMove ? 1 : 0,
            opts.autoMove !== undefined);
        planEffect("Speed (cards/sec)", settings.speed,
            opts.speed !== undefined);
    } else {
        planEffect(AC3D_FX_PROGRESS, settings.progress,
            opts.startIdx !== undefined);
        planEffect(AC3D_FX_AUTO, settings.autoMove ? 1 : 0,
            opts.autoMove !== undefined);
        planEffect(AC3D_FX_SPEED, settings.speed,
            opts.speed !== undefined);
        planEffect(AC3D_FX_LOOP, settings.loopDuration,
            opts.loopDuration !== undefined);
        planEffect(AC3D_FX_ORIGIN, settings.timeOrigin,
            opts.timeOrigin !== undefined || opts.autoMove !== undefined);
        if (opts.autoMove !== undefined && !settings.autoMove &&
                opts.startIdx === undefined) {
            planEffect(AC3D_FX_PROGRESS, settings.progress, true);
        }
        planEffect(AC3D_FX_SIZE, settings.size,
            opts.size !== undefined || opts.radius !== undefined);
        planEffect(AC3D_FX_SPREAD, settings.spread,
            opts.spread !== undefined);
        planEffect(AC3D_FX_TILT, settings.tilt,
            opts.tilt !== undefined);
        planEffect(AC3D_FX_BACK_FADE, settings.backFade,
            opts.backFade !== undefined);
        planEffect(AC3D_FX_OPENING, settings.opening,
            opts.opening !== undefined);
        planEffect(AC3D_FX_DIRECTION, settings.reverseDirection ? 1 : 0,
            opts.reverseDirection !== undefined);
        planEffect(AC3D_FX_CAMERA, settings.viewDistance,
            opts.viewDistance !== undefined);
    }

    if (opts.focusBlur !== undefined) {
        planStaticValue(cameraChecks[0], settings.focusBlur ? 1 : 0);
    }
    if (opts.blurStrength !== undefined) {
        planStaticValue(cameraChecks[2], settings.blurStrength / 4);
    }

    if (legacy) {
        for (var legacyLayerIndex = 1;
                legacyLayerIndex <= comp.numLayers;
                legacyLayerIndex++) {
            var legacyLayer = comp.layer(legacyLayerIndex);
            var legacyEntries = acManagedLayerProperties(legacyLayer);
            for (var legacyEntryIndex = 0;
                    legacyEntryIndex < legacyEntries.length;
                    legacyEntryIndex++) {
                var legacyProperty = legacyEntries[legacyEntryIndex].property;
                if (legacyProperty.canSetExpression &&
                        acIsOwnedExpression(
                            legacyProperty.expression,
                            instanceId
                        )) {
                    planExpression(
                        legacyLayer,
                        legacyProperty,
                        acReplaceControllerLookup(
                            legacyProperty.expression,
                            instanceId,
                            controller.name
                        ),
                        legacyEntries[legacyEntryIndex].label
                    );
                }
            }
        }
    } else {
        var cameraExpressions = ac3DBuildCameraExpressions(
            controller,
            instanceId,
            settings
        );
        planExpression(
            camera,
            ac3DPosition(camera),
            cameraExpressions.position,
            "Position"
        );
        planExpression(
            camera,
            ac3DPointOfInterest(camera),
            cameraExpressions.pointOfInterest,
            "Point of Interest"
        );
        planExpression(
            camera,
            cameraChecks[1],
            cameraExpressions.focusDistance,
            "Focus Distance"
        );
    }

    if (opts.cardOrientation !== undefined) {
        for (var cardIndex = 0; cardIndex < cards.length; cardIndex++) {
            var card = cards[cardIndex];
            var position = ac3DPosition(card);
            var ownedCardIndex = ac3DCardIndex(position.expression);
            var totalCards = ac3DCardTotal(position.expression);
            if (legacy) {
                var yRotation = ac3DYRotation(card);
                if (settings.cardOrientation === "Keep Original") {
                    if (yRotation && acIsOwnedExpression(
                            yRotation.expression,
                            instanceId
                        )) {
                        planExpression(card, yRotation, "", "Y Rotation");
                    }
                } else {
                    planExpression(
                        card,
                        yRotation,
                        acBuild3DRotationExpression(
                            instanceId,
                            controller.name,
                            ownedCardIndex,
                            totalCards,
                            settings.cardOrientation
                        ),
                        "Y Rotation"
                    );
                }
            } else {
                var orientation = ac3DOrientation(card);
                var legacyYRotation = ac3DYRotation(card);
                if (settings.cardOrientation === "Keep Original") {
                    if (orientation && acIsOwnedExpression(
                            orientation.expression,
                            instanceId
                        )) {
                        planExpression(card, orientation, "", "Orientation");
                    }
                } else {
                    planExpression(
                        card,
                        orientation,
                        ac3DBuildOrientationExpression(
                            layout,
                            settings.cardOrientation,
                            instanceId,
                            controller.name,
                            ownedCardIndex,
                            totalCards,
                            settings
                        ),
                        "Orientation"
                    );
                }
                if (legacyYRotation && acIsOwnedExpression(
                        legacyYRotation.expression,
                        instanceId
                    )) {
                    planExpression(
                        card,
                        legacyYRotation,
                        "",
                        "Y Rotation"
                    );
                }
            }
        }
    }

    var effects = ac3DEffects(controller);
    var markerName = acMarkerName(AC_CONTROLLER_MARKER_PREFIX, instanceId);
    var markerBefore = null;
    try { markerBefore = effects ? effects.property(markerName) : null; }
    catch(markerLookupError) {}
    var lockStates = [];
    var appliedValues = 0;
    var appliedExpressions = 0;

    function unlockOnce(layer) {
        for (var lockIndex = 0; lockIndex < lockStates.length; lockIndex++) {
            if (lockStates[lockIndex].layer.index === layer.index) return;
        }
        lockStates.push({layer: layer, locked: layer.locked});
        if (layer.locked) layer.locked = false;
    }

    acMarkMutationStarted();
    app.beginUndoGroup("Update " + ac3DLayoutName(layout) + " Carousel");
    try {
        unlockOnce(controller);
        unlockOnce(camera);
        for (var expressionLayerIndex = 0;
                expressionLayerIndex < expressionPlans.length;
                expressionLayerIndex++) {
            unlockOnce(expressionPlans[expressionLayerIndex].layer);
        }

        for (var valueIndex = 0;
                valueIndex < valuePlans.length;
                valueIndex++) {
            appliedValues++;
            valuePlans[valueIndex].property.setValue(
                valuePlans[valueIndex].newValue
            );
        }

        for (var expressionIndex = 0;
                expressionIndex < expressionPlans.length;
                expressionIndex++) {
            var expressionPlan = expressionPlans[expressionIndex];
            appliedExpressions++;
            expressionPlan.property.expression = expressionPlan.newExpression;
            if (expressionPlan.property.expressionError) {
                throw new Error("Layer \"" + expressionPlan.layer.name +
                    "\" " + expressionPlan.label +
                    " expression failed: " +
                    expressionPlan.property.expressionError);
            }
            expressionPlan.property.expressionEnabled =
                expressionPlan.desiredEnabled;
        }
        acEnsureControllerMarker(controller, instanceId);
    } catch(updateError) {
        var rollbackComplete = true;
        for (var restoreExpressionIndex = appliedExpressions - 1;
                restoreExpressionIndex >= 0;
                restoreExpressionIndex--) {
            try {
                expressionPlans[restoreExpressionIndex].property.expression =
                    expressionPlans[restoreExpressionIndex].oldExpression;
                expressionPlans[restoreExpressionIndex].property.expressionEnabled =
                    expressionPlans[restoreExpressionIndex].oldEnabled;
            } catch(expressionRestoreError) { rollbackComplete = false; }
        }
        for (var restoreValueIndex = appliedValues - 1;
                restoreValueIndex >= 0;
                restoreValueIndex--) {
            try {
                valuePlans[restoreValueIndex].property.setValue(
                    valuePlans[restoreValueIndex].oldValue
                );
            } catch(valueRestoreError) { rollbackComplete = false; }
        }
        try {
            if (!markerBefore && effects) {
                var addedMarker = effects.property(markerName);
                if (addedMarker) addedMarker.remove();
            }
        } catch(markerRestoreError) { rollbackComplete = false; }
        acMarkRollbackResult(
            rollbackComplete,
            rollbackComplete ?
                "Update values and expressions were restored." :
                "One or more Update rollback steps failed."
        );
        throw updateError;
    } finally {
        for (var restoreLockIndex = 0;
                restoreLockIndex < lockStates.length;
                restoreLockIndex++) {
            try {
                lockStates[restoreLockIndex].layer.locked =
                    lockStates[restoreLockIndex].locked;
            } catch(lockRestoreError) {}
        }
        app.endUndoGroup();
    }

    acMarkMutationSucceeded();

    return "Updated " + ac3DLayoutName(layout) + " carousel \"" +
        instanceName + "\"." + (preservedAnimated > 0 ?
        " Preserved " + preservedAnimated +
        " animated or expression-controlled control" +
        (preservedAnimated === 1 ? "." : "s.") : "");
}
