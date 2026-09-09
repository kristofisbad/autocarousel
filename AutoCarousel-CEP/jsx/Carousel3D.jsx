// AutoCarousel v9 3D layouts (ExtendScript ES3)

function ac3DLayoutName(layout) {
    if (layout === "ring") return "Ring";
    if (layout === "globe") return "Globe";
    if (layout === "depth") return "Depth Flow";
    throw new Error("Layout must be Ring, Globe, or Depth Flow.");
}

function ac3DSettings(options) {
    var opts = options || {};
    var layout = String(opts.layout || "ring").toLowerCase();
    ac3DLayoutName(layout);
    return {
        layout: layout,
        radius: acNumber(opts.radius, 500, 1, 100000),
        arc: acNumber(opts.arc, 360, 1, 360),
        tiltX: acNumber(opts.tiltX, 0, -180, 180),
        tiltY: acNumber(opts.tiltY, 0, -180, 180),
        length: acNumber(opts.length, 1400, 1, 100000),
        width: acNumber(opts.width, 600, 0, 100000),
        speed: acNumber(opts.speed, 0, -10000, 10000)
    };
}

function ac3DModulo(value, divisor) {
    if (!divisor) return 0;
    return ((value % divisor) + divisor) % divisor;
}

function ac3DRotate(point, tiltX, tiltY) {
    var rx = acNumber(tiltX, 0) * Math.PI / 180;
    var ry = acNumber(tiltY, 0) * Math.PI / 180;
    var y1 = point.y * Math.cos(rx) - point.z * Math.sin(rx);
    var z1 = point.y * Math.sin(rx) + point.z * Math.cos(rx);
    var x2 = point.x * Math.cos(ry) + z1 * Math.sin(ry);
    var z2 = -point.x * Math.sin(ry) + z1 * Math.cos(ry);
    return {x: x2, y: y1, z: z2};
}

function ac3DLayoutPoint(layout, cardIndex, totalCards, motion, settings) {
    var count = Math.max(1, Math.round(acNumber(totalCards, 1)));
    var index = acNumber(cardIndex, 0);
    var offset = acNumber(motion, 0);
    var opts = settings || {};
    var point = {x: 0, y: 0, z: 0};
    if (layout === "ring") {
        var radius = acNumber(opts.radius, 500, 1, 100000);
        var arc = acNumber(opts.arc, 360, 1, 360);
        var slot = ac3DModulo(index - offset, count);
        var angle = arc >= 359.999 ? slot * Math.PI * 2 / count : (-arc / 2 + slot * arc / Math.max(1, count - 1)) * Math.PI / 180;
        point.x = Math.sin(angle) * radius;
        point.z = Math.cos(angle) * radius;
    } else if (layout === "globe") {
        var globeRadius = acNumber(opts.radius, 500, 1, 100000);
        var globeIndex = ac3DModulo(index, count);
        var unitY = 1 - 2 * (globeIndex + 0.5) / count;
        var unitRadius = Math.sqrt(Math.max(0, 1 - unitY * unitY));
        var golden = Math.PI * (3 - Math.sqrt(5));
        var theta = globeIndex * golden - offset * Math.PI * 2 / count;
        point.x = Math.cos(theta) * unitRadius * globeRadius;
        point.y = unitY * globeRadius;
        point.z = Math.sin(theta) * unitRadius * globeRadius;
    } else if (layout === "depth") {
        var phase = ac3DModulo((index - offset) / count, 1);
        point.z = (phase - 0.5) * acNumber(opts.length, 1400, 1, 100000);
        point.x = Math.sin(phase * Math.PI * 2) * acNumber(opts.width, 600, 0, 100000) / 2;
    } else {
        throw new Error("Unknown 3D layout.");
    }
    return ac3DRotate(point, opts.tiltX, opts.tiltY);
}

function ac3DExpressionCommon(instanceId, layout, cardIndex, totalCards, defaults) {
    var motionName = layout === "globe" ? "Spin" : (layout === "depth" ? "Travel" : "Card");
    return acExpressionTag(instanceId) + "\ntry {\n" +
        acBuildControllerLookup(instanceId) +
        "function acv(n, f) { try { return ctrl.effect(n)(1).value; } catch (e) { return f; } }\n" +
        "var cardIndex = " + cardIndex + ";\n" +
        "var totalCards = " + totalCards + ";\n" +
        "var motion = acv(\"" + motionName + "\", 0) + time * acv(\"Speed\", " + defaults.speed + ");\n";
}

function ac3DBuildExpressions(layout, instanceId, cardIndex, totalCards, options) {
    var defaults = ac3DSettings(options || {layout: layout});
    defaults.layout = layout;
    var expression = ac3DExpressionCommon(instanceId, layout, cardIndex, totalCards, defaults) +
        "function acmod(v, d) { return ((v % d) + d) % d; }\n" +
        "var x = 0; var y = 0; var z = 0;\n";
    if (layout === "ring") {
        expression +=
            "var radius = Math.max(1, acv(\"Radius\", " + defaults.radius + "));\n" +
            "var arc = Math.max(1, Math.min(360, acv(\"Arc\", " + defaults.arc + ")));\n" +
            "var slot = acmod(cardIndex - motion, totalCards);\n" +
            "var angle = arc >= 359.999 ? slot * Math.PI * 2 / totalCards : (-arc / 2 + slot * arc / Math.max(1, totalCards - 1)) * Math.PI / 180;\n" +
            "x = Math.sin(angle) * radius; z = Math.cos(angle) * radius;\n";
    } else if (layout === "globe") {
        expression +=
            "var radius = Math.max(1, acv(\"Radius\", " + defaults.radius + "));\n" +
            "var gi = acmod(cardIndex, totalCards);\n" +
            "var unitY = 1 - 2 * (gi + 0.5) / totalCards;\n" +
            "var unitRadius = Math.sqrt(Math.max(0, 1 - unitY * unitY));\n" +
            "var theta = gi * Math.PI * (3 - Math.sqrt(5)) - motion * Math.PI * 2 / totalCards;\n" +
            "x = Math.cos(theta) * unitRadius * radius; y = unitY * radius; z = Math.sin(theta) * unitRadius * radius;\n";
    } else if (layout === "depth") {
        expression +=
            "var phase = acmod((cardIndex - motion) / totalCards, 1);\n" +
            "z = (phase - 0.5) * Math.max(1, acv(\"Length\", " + defaults.length + "));\n" +
            "x = Math.sin(phase * Math.PI * 2) * Math.max(0, acv(\"Width\", " + defaults.width + ")) / 2;\n";
    } else throw new Error("Unknown 3D layout.");
    if (layout === "ring" || layout === "globe") {
        expression +=
            "var rx = acv(\"Tilt X\", " + defaults.tiltX + ") * Math.PI / 180;\n" +
            "var ry = acv(\"Tilt Y\", " + defaults.tiltY + ") * Math.PI / 180;\n" +
            "var y1 = y * Math.cos(rx) - z * Math.sin(rx);\n" +
            "var z1 = y * Math.sin(rx) + z * Math.cos(rx);\n" +
            "var x1 = x; x = x1 * Math.cos(ry) + z1 * Math.sin(ry); z = -x1 * Math.sin(ry) + z1 * Math.cos(ry); y = y1;\n";
    }
    var position = expression +
        "var center = ctrl.toWorld(ctrl.anchorPoint);\n" +
        "var world = [center[0] + x, center[1] + y, center[2] + z];\n" +
        "thisLayer.hasParent ? thisLayer.parent.fromWorld(world) : world;\n" +
        "} catch (acError) { value; }";
    var orientation = acExpressionTag(instanceId) + "\ntry {\n" +
        acBuildControllerLookup(instanceId) +
        "var cam = thisComp.activeCamera;\n" +
        "if (cam === null) value; else {\n" +
        "    var worldPos = thisLayer.toWorld(anchorPoint);\n" +
        "    var cameraPos = cam.toWorld([0, 0, 0]);\n" +
        "    var direction = cameraPos - worldPos;\n" +
        "    if (thisLayer.hasParent) direction = thisLayer.parent.fromWorldVec(direction);\n" +
        "    lookAt([0, 0, 0], direction);\n" +
        "}\n" +
        "} catch (acError) { value; }";
    return {position: position, orientation: orientation};
}

function ac3DAddControls(controller, settings) {
    var effects = acEffects(controller);
    if (settings.layout === "ring") {
        acAddSlider(effects, "Card", 0); acAddSlider(effects, "Speed", settings.speed);
        acAddSlider(effects, "Radius", settings.radius); acAddSlider(effects, "Arc", settings.arc);
        acAddSlider(effects, "Tilt X", settings.tiltX); acAddSlider(effects, "Tilt Y", settings.tiltY);
    } else if (settings.layout === "globe") {
        acAddSlider(effects, "Spin", 0); acAddSlider(effects, "Speed", settings.speed);
        acAddSlider(effects, "Radius", settings.radius); acAddSlider(effects, "Tilt X", settings.tiltX);
        acAddSlider(effects, "Tilt Y", settings.tiltY);
    } else {
        acAddSlider(effects, "Travel", 0); acAddSlider(effects, "Speed", settings.speed);
        acAddSlider(effects, "Length", settings.length); acAddSlider(effects, "Width", settings.width);
    }
}

function build3DCarousel(options) {
    var comp = acActiveComp();
    var settings = ac3DSettings(options);
    var cards = acSelectedCards(comp, "3D");
    if (cards.length < AC_MIN_CARDS) throw new Error("Select at least four unlocked visual layers.");
    acValidateCardsForExpressions(cards, "3D");
    var instanceId = options && options.instanceId ? acValidateInstanceId(options.instanceId) : acGenerateInstanceId(comp);
    if (acFindControllerById(comp, instanceId)) throw new Error("That carousel ID already exists.");
    var selection = acCaptureSelection(comp);
    var controller = null;
    var applied = [];
    app.beginUndoGroup("AutoCarousel Create " + ac3DLayoutName(settings.layout));
    try {
        controller = comp.layers.addShape();
        controller.name = acUniqueControllerName(comp, settings.layout);
        controller.threeDLayer = true;
        acLayerTransformProperty(controller, "ADBE Position").setValue([comp.width / 2, comp.height / 2, 0]);
        controller.comment = acAppendMetadata(controller.comment, acBuildManagedComment(instanceId, "3D", settings.layout, "Controller"));
        acSetControllerMarker(controller, instanceId);
        ac3DAddControls(controller, settings);
        for (var i = 0; i < cards.length; i++) {
            acStoreCardMetadata(cards[i], instanceId, "3D", settings.layout);
            applied.push(cards[i]);
            cards[i].threeDLayer = true;
            var expressions = ac3DBuildExpressions(settings.layout, instanceId, i, cards.length, settings);
            var position = acLayerTransformProperty(cards[i], "ADBE Position");
            var orientation = acLayerTransformProperty(cards[i], "ADBE Orientation");
            acSetOwnedExpression(position, expressions.position, cards[i].name + " Position");
            acSetOwnedExpression(orientation, expressions.orientation, cards[i].name + " Orientation");
        }
        for (var l = 1; l <= comp.numLayers; l++) comp.layer(l).selected = false;
        controller.selected = true;
    } catch (error) {
        for (var r = 0; r < applied.length; r++) {
            var props = acControlledProperties(applied[r], "3D");
            for (var p = 0; p < props.length; p++) if (acIsOwnedExpression(props[p].expression, instanceId)) props[p].expression = "";
            acRestoreCardMetadata(applied[r], instanceId, true);
        }
        if (controller) try { controller.remove(); } catch (removeError) {}
        acRestoreSelection(comp, selection);
        throw error;
    } finally {
        app.endUndoGroup();
    }
    return {id: instanceId, name: controller.name, mode: "3D", layout: settings.layout, cards: cards.length};
}
