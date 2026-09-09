// AutoCarousel v9 analytic 2D ellipse (ExtendScript ES3)

function acPathSettings(options) {
    var opts = options || {};
    return {
        width: acNumber(opts.width, 800, 1, 100000),
        height: acNumber(opts.height, 400, 1, 100000),
        depth: acNumber(opts.depth, 50, 0, 100),
        align: acBoolean(opts.align, false, "Align"),
        offset: acNumber(opts.offset, 0, -100000, 100000),
        focus: acNumber(opts.focus, 35, 0, 100),
        speed: acNumber(opts.speed, 0, -10000, 10000)
    };
}

function acPathModulo(value, divisor) {
    if (!divisor) return 0;
    return ((value % divisor) + divisor) % divisor;
}

function acEllipsePoint(turn, width, height) {
    var angle = acNumber(turn, 0) * Math.PI * 2;
    return {x: Math.sin(angle) * acNumber(width, 800, 1) / 2, y: -Math.cos(angle) * acNumber(height, 400, 1) / 2, angle: angle};
}

function acEllipseEmphasis(cardIndex, motion, depth, focus, totalCards) {
    var count = Math.max(1, Math.round(acNumber(totalCards, 1)));
    var phase = acPathModulo((acNumber(cardIndex, 0) - acNumber(motion, 0)) / count, 1);
    var angle = phase * Math.PI * 2;
    var front = (1 - Math.cos(angle)) / 2;
    front = front * front * (3 - 2 * front);
    var depthFactor = 1 - acNumber(depth, 0, 0, 100) * 0.0045 * (1 - front);
    var wrappedMotion = acPathModulo(acNumber(motion, 0), count);
    var rawDistance = Math.abs(acPathModulo(acNumber(cardIndex, 0), count) - wrappedMotion);
    var distance = Math.min(rawDistance, count - rawDistance);
    var focusWeight = Math.max(0, 1 - distance);
    focusWeight = focusWeight * focusWeight * (3 - 2 * focusWeight);
    var focusAmount = acNumber(focus, 0, 0, 100) / 100;
    return {scale: depthFactor * (1 + 0.15 * focusAmount * focusWeight), opacity: 1 - 0.25 * focusAmount * (1 - focusWeight), focus: focusWeight};
}

function acEllipseCard(cardIndex, totalCards, motion, settings) {
    var opts = settings || {};
    var count = Math.max(1, Math.round(acNumber(totalCards, 1)));
    var phase = acPathModulo((acNumber(cardIndex, 0) - acNumber(motion, 0)) / count, 1);
    var point = acEllipsePoint(phase, opts.width, opts.height);
    var emphasis = acEllipseEmphasis(cardIndex, motion, opts.depth, opts.focus, count);
    return {x: point.x, y: point.y, angle: Math.atan2(Math.sin(point.angle) * acNumber(opts.height, 400), Math.cos(point.angle) * acNumber(opts.width, 800)), scale: emphasis.scale, opacity: emphasis.opacity, focus: emphasis.focus};
}

function acPathExpressionCommon(instanceId, cardIndex, totalCards, defaults) {
    return acExpressionTag(instanceId) + "\ntry {\n" +
        acBuildControllerLookup(instanceId) +
        "function acv(n, f) { try { return ctrl.effect(n)(1).value; } catch (e) { return f; } }\n" +
        "function acmod(v, d) { return ((v % d) + d) % d; }\n" +
        "var cardIndex = " + cardIndex + ";\n" +
        "var totalCards = " + totalCards + ";\n" +
        "var motion = acv(\"Card\", 0) + time * acv(\"Speed\", " + defaults.speed + ");\n" +
        "var phase = acmod((cardIndex - motion) / totalCards, 1);\n" +
        "var angle = phase * Math.PI * 2;\n" +
        "var width = Math.max(1, acv(\"Width\", " + defaults.width + "));\n" +
        "var height = Math.max(1, acv(\"Height\", " + defaults.height + "));\n";
}

function acPathBuildExpressions(instanceId, cardIndex, totalCards, options, initialPosition) {
    var defaults = acPathSettings(options);
    var initial = initialPosition || [0, 0];
    var common = acPathExpressionCommon(instanceId, cardIndex, totalCards, defaults);
    var position = common +
        "var center = ctrl.toWorld(ctrl.anchorPoint);\n" +
        "var world = [center[0] + Math.sin(angle) * width / 2, center[1] - Math.cos(angle) * height / 2, 0];\n" +
        "var target = thisLayer.hasParent ? thisLayer.parent.fromWorld(world) : world;\n" +
        "var base = [" + acNumber(initial[0], 0) + ", " + acNumber(initial[1], 0) + "];\n" +
        "[target[0] + value[0] - base[0], target[1] + value[1] - base[1]];\n" +
        "} catch (acError) { value; }";
    var rotation = common +
        "var offset = acv(\"Offset\", " + defaults.offset + ");\n" +
        "if (acv(\"Align\", " + (defaults.align ? 1 : 0) + ") != 1) value + offset; else {\n" +
        "    var worldDX = Math.cos(angle) * width / 2;\n" +
        "    var worldDY = Math.sin(angle) * height / 2;\n" +
        "    var localDX = worldDX; var localDY = worldDY;\n" +
        "    if (thisLayer.hasParent) {\n" +
        "        var basisX = thisLayer.parent.toWorldVec([1, 0, 0]);\n" +
        "        var basisY = thisLayer.parent.toWorldVec([0, 1, 0]);\n" +
        "        var det = basisX[0] * basisY[1] - basisX[1] * basisY[0];\n" +
        "        if (Math.abs(det) < 0.000001) throw new Error(\"Non-invertible parent basis\");\n" +
        "        localDX = (worldDX * basisY[1] - worldDY * basisY[0]) / det;\n" +
        "        localDY = (worldDY * basisX[0] - worldDX * basisX[1]) / det;\n" +
        "    }\n" +
        "    value + Math.atan2(localDY, localDX) * 180 / Math.PI + offset;\n" +
        "}\n" +
        "} catch (acError) { value; }";
    var emphasis =
        "var front = (1 - Math.cos(angle)) / 2; front = front * front * (3 - 2 * front);\n" +
        "var depthFactor = 1 - Math.max(0, Math.min(100, acv(\"Depth\", " + defaults.depth + "))) * 0.0045 * (1 - front);\n" +
        "var wrappedMotion = acmod(motion, totalCards);\n" +
        "var rawDistance = Math.abs(acmod(cardIndex, totalCards) - wrappedMotion);\n" +
        "var distance = Math.min(rawDistance, totalCards - rawDistance);\n" +
        "var focusWeight = Math.max(0, 1 - distance); focusWeight = focusWeight * focusWeight * (3 - 2 * focusWeight);\n" +
        "var focusAmount = Math.max(0, Math.min(100, acv(\"Focus\", " + defaults.focus + "))) / 100;\n";
    var scale = common + emphasis +
        "var factor = depthFactor * (1 + 0.15 * focusAmount * focusWeight);\n" +
        "[value[0] * factor, value[1] * factor];\n" +
        "} catch (acError) { value; }";
    var opacity = common + emphasis +
        "var factor = 1 - 0.25 * focusAmount * (1 - focusWeight);\n" +
        "value * factor;\n" +
        "} catch (acError) { value; }";
    return {position: position, rotation: rotation, scale: scale, opacity: opacity};
}

function acPathAddControls(controller, settings) {
    var effects = acEffects(controller);
    acAddSlider(effects, "Card", 0);
    acAddSlider(effects, "Speed", settings.speed);
    acAddSlider(effects, "Width", settings.width);
    acAddSlider(effects, "Height", settings.height);
    acAddSlider(effects, "Depth", settings.depth);
    acAddCheckbox(effects, "Align", settings.align);
    acAddSlider(effects, "Offset", settings.offset);
    acAddSlider(effects, "Focus", settings.focus);
}

function acPathValidateParentScales(cards) {
    for (var i = 0; i < cards.length; i++) {
        var parent = cards[i].parent;
        var depth = 0;
        while (parent && depth < 100) {
            var scale = acLayerTransformProperty(parent, "ADBE Scale");
            if (scale && (Math.abs(scale.value[0]) < 0.0001 || Math.abs(scale.value[1]) < 0.0001)) throw new Error("Layer \"" + cards[i].name + "\" has a parent with 0% Scale.");
            parent = parent.parent;
            depth++;
        }
    }
}

function buildPathCarousel(options) {
    var comp = acActiveComp();
    var settings = acPathSettings(options);
    var cards = acSelectedCards(comp, "2D");
    if (cards.length < AC_MIN_CARDS) throw new Error("Select at least four unlocked 2D visual layers.");
    acPathValidateParentScales(cards);
    acValidateCardsForExpressions(cards, "2D");
    var instanceId = options && options.instanceId ? acValidateInstanceId(options.instanceId) : acGenerateInstanceId(comp);
    if (acFindControllerById(comp, instanceId)) throw new Error("That carousel ID already exists.");
    var selection = acCaptureSelection(comp);
    var controller = null;
    var applied = [];
    app.beginUndoGroup("AutoCarousel Create 2D");
    try {
        controller = comp.layers.addShape();
        controller.name = acUniqueControllerName(comp, "ellipse");
        controller.threeDLayer = false;
        acLayerTransformProperty(controller, "ADBE Position").setValue([comp.width / 2, comp.height / 2]);
        controller.comment = acAppendMetadata(controller.comment, acBuildManagedComment(instanceId, "2D", "ellipse", "Controller"));
        acSetControllerMarker(controller, instanceId);
        acPathAddControls(controller, settings);
        for (var i = 0; i < cards.length; i++) {
            acStoreCardMetadata(cards[i], instanceId, "2D", "ellipse");
            applied.push(cards[i]);
            var position = acLayerTransformProperty(cards[i], "ADBE Position");
            var initial = position.value;
            var expressions = acPathBuildExpressions(instanceId, i, cards.length, settings, initial);
            acSetOwnedExpression(position, expressions.position, cards[i].name + " Position");
            acSetOwnedExpression(acLayerTransformProperty(cards[i], "ADBE Rotate Z"), expressions.rotation, cards[i].name + " Rotation");
            acSetOwnedExpression(acLayerTransformProperty(cards[i], "ADBE Scale"), expressions.scale, cards[i].name + " Scale");
            acSetOwnedExpression(acLayerTransformProperty(cards[i], "ADBE Opacity"), expressions.opacity, cards[i].name + " Opacity");
        }
        for (var l = 1; l <= comp.numLayers; l++) comp.layer(l).selected = false;
        controller.selected = true;
    } catch (error) {
        for (var r = 0; r < applied.length; r++) {
            var props = acControlledProperties(applied[r], "2D");
            for (var p = 0; p < props.length; p++) if (acIsOwnedExpression(props[p].expression, instanceId)) props[p].expression = "";
            acRestoreCardMetadata(applied[r], instanceId, false);
        }
        if (controller) try { controller.remove(); } catch (removeError) {}
        acRestoreSelection(comp, selection);
        throw error;
    } finally {
        app.endUndoGroup();
    }
    return {id: instanceId, name: controller.name, mode: "2D", layout: "ellipse", cards: cards.length};
}
