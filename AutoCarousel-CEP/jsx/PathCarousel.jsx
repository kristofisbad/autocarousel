// AutoCarousel - Path Carousel Implementation (ES3)
var AC_PATH_MIN_CARDS = 4;
var AC_PATH_TAG_V8 = "// AutoCarousel:v8";
var AC_PATH_SAFE_MARKER = "// AC_PATH_SAFE_FALLBACK";
var AC_PATH_FX_LOOP = "Loop duration";
var AC_PATH_FX_ORIGIN = "Time origin";
var AC_PATH_FX_DIRECTION = "Reverse direction";

function acPathNumber(value, fallback, minValue, maxValue) {
    var parsed = (value === "" || value === null || value === undefined) ?
        fallback : Number(value);
    if (isNaN(parsed) || !isFinite(parsed)) parsed = fallback;
    if (minValue !== undefined && parsed < minValue) parsed = minValue;
    if (maxValue !== undefined && parsed > maxValue) parsed = maxValue;
    return parsed;
}

function acPathEffectiveDepth(depthStrength, backCardSize) {
    var strength = acPathNumber(depthStrength, 100, 0, 100);
    var backSize = acPathNumber(backCardSize, 50, 0, 100);
    return strength * (100 - backSize) / 100;
}

function acValidatePathShapeOption(shapeName) {
    if (shapeName !== "circle" && shapeName !== "oval" && shapeName !== "custom") {
        throw new Error("Path shape must be Circle, Oval, or Custom mask.");
    }
}

function acPathSettings(opts) {
    var radius = acPathNumber(opts.radius, 400, 50, 2000);
    var depth = opts.depth === undefined ? acPathEffectiveDepth(
        opts.depthStrength,
        opts.backCardSize
    ) : acPathNumber(opts.depth, 50, 0, 100);
    return {
        startIdx: acPathNumber(opts.startIdx, 0, -1000000, 1000000),
        autoMove: acBooleanOption(opts.autoMove, false, "Auto animate"),
        speed: acPathNumber(opts.speed, 0.5, -100, 100),
        loopDuration: acPathNumber(opts.loopDuration, 8, 0.01, 86400),
        timeOrigin: acPathNumber(opts.timeOrigin, 0, -1000000, 1000000),
        reverseDirection: acBooleanOption(
            opts.reverseDirection,
            false,
            "Reverse direction"
        ),
        pathWidth: acPathNumber(opts.pathWidth, radius * 2, 100, 4000),
        pathHeight: acPathNumber(opts.pathHeight, 350, 100, 4000),
        depth: depth,
        followPathDir: acPathNumber(opts.followPathDir, 100, 0, 100),
        startPosDeg: acPathNumber(opts.startPosDeg, 0, 0, 360),
        highlightActive: acBooleanOption(
            opts.highlightActive,
            false,
            "Highlight current card"
        ),
        activeCardScale: acPathNumber(opts.activeCardScale, 15, 0, 100),
        activeCardOpac: acPathNumber(opts.activeCardOpac, 20, 0, 100),
        rotationOffset: acPathNumber(opts.rotationOffset, 0, -360, 360),
        scaleCurve: acPathNumber(opts.scaleCurve, 1, 1, 3),
        fadeCurve: acPathNumber(opts.fadeCurve, 1, 1, 3),
        reverseOrder: acBooleanOption(opts.revOrder, false, "Reverse order")
    };
}

function acBuildPathTagPrefix(instanceId) {
    return AC_PATH_TAG_V8 + ":id=" + instanceId;
}

function acBuildPathShape(shapeName, centerX, centerY, pathWidth, pathHeight) {
    var shapeVal = new Shape();
    shapeVal.closed = true;
    var width = pathWidth || 800;

    if (shapeName === "circle" || !shapeName) {
        var radius = width / 2;
        var kTan = radius * 0.5523;
        shapeVal.vertices = [
            [centerX, centerY - radius],
            [centerX + radius, centerY],
            [centerX, centerY + radius],
            [centerX - radius, centerY]
        ];
        shapeVal.inTangents = [[-kTan, 0], [0, -kTan], [kTan, 0], [0, kTan]];
        shapeVal.outTangents = [[kTan, 0], [0, kTan], [-kTan, 0], [0, -kTan]];
    } else if (shapeName === "oval") {
        var rx = width / 2;
        var ry = (pathHeight || 350) / 2;
        var kx = rx * 0.5522847498;
        var ky = ry * 0.5522847498;
        shapeVal.vertices = [
            [centerX, centerY - ry],
            [centerX + rx, centerY],
            [centerX, centerY + ry],
            [centerX - rx, centerY]
        ];
        shapeVal.inTangents = [[-kx, 0], [0, -ky], [kx, 0], [0, ky]];
        shapeVal.outTangents = [[kx, 0], [0, ky], [-kx, 0], [0, -ky]];
    } else {
        throw new Error("Unsupported generated path shape: " + shapeName);
    }
    return shapeVal;
}

function acPathValueAtTime(property, time) {
    if (property && property.valueAtTime) {
        return property.valueAtTime(time, false);
    }
    return property ? property.value : null;
}

function acPathTransformPoint(point, layer, time) {
    if (!layer) return [point[0], point[1]];
    var transform = layer.property("ADBE Transform Group");
    var anchor = acPathValueAtTime(
        transform.property("ADBE Anchor Point"),
        time
    );
    var position = acPathValueAtTime(
        transform.property("ADBE Position"),
        time
    );
    var scale = acPathValueAtTime(transform.property("ADBE Scale"), time);
    var rotation = acPathValueAtTime(
        transform.property("ADBE Rotate Z"),
        time
    ) * Math.PI / 180;
    var localX = (point[0] - anchor[0]) * scale[0] / 100;
    var localY = (point[1] - anchor[1]) * scale[1] / 100;
    var parentPoint = [
        position[0] + localX * Math.cos(rotation) -
            localY * Math.sin(rotation),
        position[1] + localX * Math.sin(rotation) +
            localY * Math.cos(rotation)
    ];
    return layer.parent ? acPathTransformPoint(
        parentPoint,
        layer.parent,
        time
    ) : parentPoint;
}

function acPathLayerAnchorInComp(layer, time) {
    var transform = layer.property("ADBE Transform Group");
    var anchor = acPathValueAtTime(
        transform.property("ADBE Anchor Point"),
        time
    );
    return acPathTransformPoint(anchor, layer, time);
}

function acPathDepthRange(shapeName, pathWidth, pathHeight) {
    if (shapeName === "oval") {
        return Math.max(1, (pathHeight || 350) / 2);
    }
    if (shapeName === "custom") return 500;
    return Math.max(1, (pathWidth || 800) / 2);
}

function acReplacePathDepthRange(expr, depthRange) {
    if (!expr || expr.indexOf("// AC_PATH_DEPTH_RANGE") === -1) return expr;
    return expr.replace(
        /var depthRange = [-+0-9.eE]+; \/\/ AC_PATH_DEPTH_RANGE/,
        "var depthRange = " + depthRange + "; // AC_PATH_DEPTH_RANGE"
    );
}

function acBuildPathExpressions(config) {
    var tagPrefix = acBuildPathTagPrefix(config.instanceId);
    var commonExpr = tagPrefix + "\n" + AC_PATH_SAFE_MARKER + "\ntry {\n" +
        "var cardIndex = " + config.cardIndex + ";\n" +
        "var totalCards = " + config.totalCards + ";\n" +
        acBuildControllerLookup(config.instanceId, config.controllerName) +
        "var startPosDeg = ctrl.effect(\"Path Start Position\")(\"Slider\").value;\n" +
        "var startPosT = startPosDeg / 360;\n" +
        "var currIdx = ctrl.effect(\"Active Card\")(\"Slider\").value;\n" +
        "var autoMove = ctrl.effect(\"Auto Move\")(\"Checkbox\").value;\n" +
        "if (autoMove == 1) {\n" +
        "    var loopDuration = Math.max(0.01, ctrl.effect(\"Loop duration\")(\"Slider\").value);\n" +
        "    var timeOrigin = ctrl.effect(\"Time origin\")(\"Slider\").value;\n" +
        "    currIdx += (time - timeOrigin) * totalCards / loopDuration;\n" +
        "}\n" +
        "var direction = ctrl.effect(\"Reverse direction\")(\"Checkbox\").value == 1 ? -1 : 1;\n" +
        "var motionIndex = currIdx * direction;\n" +
        "var wrappedIdx = ((motionIndex % totalCards) + totalCards) % totalCards;\n" +
        "var t = (cardIndex / totalCards) - (motionIndex / totalCards) + startPosT;\n" +
        "t = t - Math.floor(t);\n" +
        acBuildPathLayerLookup(
            config.instanceId,
            config.pathName,
            config.isCustom
        ) +
        "var pathProp = pathLayer.mask(pathMaskIndex).maskPath;\n" +
        "var rawDist = Math.abs(cardIndex - wrappedIdx);\n" +
        "var circularDist = Math.min(rawDist, totalCards - rawDist);\n" +
        "var isHighlight = ctrl.effect(\"Highlight Active Card\")(\"Checkbox\").value;\n" +
        "var focusT = (isHighlight == 1) ? Math.max(0, Math.min(1, 1 - circularDist / 1.5)) : 0;\n";

    var posExpr = commonExpr +
        "var bakedAnchor = [" + config.anchorX + ", " + config.anchorY + "];\n" +
        "var rawPoint = pathProp.pointOnPath(t);\n" +
        "var pathCompPoint = pathLayer.toComp([rawPoint[0], rawPoint[1]]);\n" +
        "var ctrlWorldPos = ctrl.toWorld(ctrl.anchorPoint);\n" +
        "var panX = ctrlWorldPos[0] - bakedAnchor[0];\n" +
        "var panY = ctrlWorldPos[1] - bakedAnchor[1];\n" +
        "var finalPos = [pathCompPoint[0] + panX, pathCompPoint[1] + panY];\n" +
        "var initialPos = [" + config.initialX + ", " + config.initialY + "];\n" +
        "var initialHasParent = " + config.initialHasParent + ";\n" +
        "var localOffset = (thisLayer.hasParent && !initialHasParent) ? [value[0] - thisLayer.parent.fromWorld([initialPos[0], initialPos[1], 0])[0], value[1] - thisLayer.parent.fromWorld([initialPos[0], initialPos[1], 0])[1]] : [value[0] - initialPos[0], value[1] - initialPos[1]];\n" +
        "if (thisLayer.hasParent) {\n" +
        "    var p = thisLayer.parent.fromWorld([finalPos[0], finalPos[1], 0]);\n" +
        "    [p[0] + localOffset[0], p[1] + localOffset[1]];\n" +
        "} else {\n" +
        "    [finalPos[0] + localOffset[0], finalPos[1] + localOffset[1]];\n" +
        "}\n" +
        "} catch (acPathError) { value; }";

    var rotExpr = commonExpr +
        "var rawPoint = pathProp.pointOnPath(t);\n" +
        "var tangent = pathProp.tangentOnPath(t);\n" +
        "var tangentStart = pathLayer.toComp([rawPoint[0], rawPoint[1]]);\n" +
        "var tangentEnd = pathLayer.toComp([rawPoint[0] + tangent[0], rawPoint[1] + tangent[1]]);\n" +
        "var worldDX = tangentEnd[0] - tangentStart[0];\n" +
        "var worldDY = tangentEnd[1] - tangentStart[1];\n" +
        "var localDX = worldDX;\n" +
        "var localDY = worldDY;\n" +
        "if (thisLayer.hasParent) {\n" +
        "    var basisX = thisLayer.parent.toWorldVec([1, 0, 0]);\n" +
        "    var basisY = thisLayer.parent.toWorldVec([0, 1, 0]);\n" +
        "    var det = basisX[0] * basisY[1] - basisX[1] * basisY[0];\n" +
        "    if (Math.abs(det) < 0.000001) throw new Error(\"Non-invertible parent basis\");\n" +
        "    localDX = (worldDX * basisY[1] - worldDY * basisY[0]) / det;\n" +
        "    localDY = (worldDY * basisX[0] - worldDX * basisX[1]) / det;\n" +
        "}\n" +
        "var angle = Math.atan2(localDY, localDX) * 180 / Math.PI;\n" +
        "var rotFollow = ctrl.effect(\"Follow Path Direction\")(\"Slider\").value / 100;\n" +
        "var rotationOffset = ctrl.effect(\"Rotation offset\")(\"Slider\").value;\n" +
        "value + angle * rotFollow + rotationOffset;\n" +
        "} catch (acPathError) { value; }";

    var scaleExpr = commonExpr +
        "var bakedAnchor = [" + config.anchorX + ", " + config.anchorY + "];\n" +
        "var rawPoint = pathProp.pointOnPath(t);\n" +
        "var pathCompPoint = pathLayer.toComp([rawPoint[0], rawPoint[1]]);\n" +
        "var ctrlWorldPos = ctrl.toWorld(ctrl.anchorPoint);\n" +
        "var panX = ctrlWorldPos[0] - bakedAnchor[0];\n" +
        "var panY = ctrlWorldPos[1] - bakedAnchor[1];\n" +
        "var finalPos = [pathCompPoint[0] + panX, pathCompPoint[1] + panY];\n" +
        "var projected = finalPos[1] - ctrlWorldPos[1];\n" +
        "var depthRange = " + config.depthRange + "; // AC_PATH_DEPTH_RANGE\n" +
        "var norm = Math.max(-1, Math.min(1, projected / depthRange));\n" +
        "var normPos = (norm + 1) / 2;\n" +
        "var scaleCurve = Math.round(ctrl.effect(\"Scale curve (set in panel)\")(\"Slider\").value);\n" +
        "if (scaleCurve == 2) normPos = normPos * normPos * (3 - 2 * normPos);\n" +
        "else if (scaleCurve == 3) normPos = normPos * normPos;\n" +
        "var depth = ctrl.effect(\"Depth\")(\"Slider\").value;\n" +
        "var depthScale = 100 - depth * (1 - normPos);\n" +
        "var focusScaleBoost = ctrl.effect(\"Active Card Scale\")(\"Slider\").value;\n" +
        "var scaleFactor = depthScale * (1 + focusT * focusScaleBoost / 100) / 100;\n" +
        "[value[0] * scaleFactor, value[1] * scaleFactor];\n" +
        "} catch (acPathError) { value; }";

    var opacExpr = commonExpr +
        "var fadeCurve = Math.round(ctrl.effect(\"Fade curve (set in panel)\")(\"Slider\").value);\n" +
        "if (fadeCurve == 2) focusT = focusT * focusT * (3 - 2 * focusT);\n" +
        "else if (fadeCurve == 3) focusT = focusT * focusT;\n" +
        "var otherCardsFade = ctrl.effect(\"Active Card Opacity\")(\"Slider\").value;\n" +
        "var opacityFactor = (isHighlight == 1) ? 1 - otherCardsFade * (1 - focusT) / 100 : 1;\n" +
        "value * opacityFactor;\n" +
        "} catch (acPathError) { value; }";

    return {
        position: posExpr,
        rotation: rotExpr,
        scale: scaleExpr,
        opacity: opacExpr
    };
}

function acUpgradePathExpressionFallback(expr, instanceId) {
    if (!expr || expr.indexOf(AC_PATH_SAFE_MARKER) !== -1) return expr;
    var firstLineEnd = expr.indexOf("\n");
    var firstLine = firstLineEnd === -1 ? "" :
        expr.substring(0, firstLineEnd);
    var body = firstLineEnd === -1 ? "value;" :
        expr.substring(firstLineEnd + 1);
    var tagLine = firstLine.indexOf("// AutoCarousel:") === 0 ?
        firstLine : acBuildPathTagPrefix(instanceId);
    return tagLine + "\n" +
        AC_PATH_SAFE_MARKER + "\ntry {\n" + body +
        "\n} catch (acPathError) { value; }";
}

function acBuildPathLayerLookup(instanceId, pathName, isCustom) {
    if (isCustom) {
        return "var pathLayer = ctrl.effect(\"Custom path source\")(\"Layer\");\n" +
            "var pathMaskIndex = Math.round(ctrl.effect(\"Custom mask index (set in panel)\")(\"Slider\").value);\n";
    }
    return acBuildMarkedLayerLookup(
        "pathLayer",
        acMarkerName(AC_PATH_MARKER_PREFIX, instanceId),
        pathName
    ) + "var pathMaskIndex = 1;\n";
}

function acReplaceGeneratedPathLookup(expr, instanceId, fallbackName) {
    if (!expr) return expr;
    var start = expr.indexOf("var pathProp = thisComp.layer(");
    if (start === -1) return expr;
    var end = expr.indexOf("\n", start);
    if (end === -1) end = expr.length - 1;
    return expr.substring(0, start) +
        acBuildPathLayerLookup(instanceId, fallbackName, false) +
        "var pathProp = pathLayer.mask(1).maskPath;\n" +
        expr.substring(end + 1);
}

function acValidatePathCreateLayers(comp, layers, opts) {
    for (var i = 0; i < layers.length; i++) {
        var layer = layers[i];
        if (layer.threeDLayer) {
            throw new Error("Path Carousel supports 2D card layers only. Layer \"" +
                layer.name + "\" is 3D.");
        }
        var parent = layer.parent;
        var parentDepth = 0;
        while (parent && parentDepth < 100) {
            var parentScale = null;
            try {
                parentScale = parent.property("ADBE Transform Group").property("ADBE Scale").value;
            } catch(parentScaleErr) {
                parentScale = null;
            }
            if (parentScale && (Math.abs(parentScale[0]) < 0.0001 ||
                    Math.abs(parentScale[1]) < 0.0001)) {
                throw new Error("Layer \"" + layer.name +
                    "\" has a parent with 0% Scale. AutoCarousel cannot calculate a safe 2D position.");
            }
            parent = parent.parent;
            parentDepth++;
        }
        var requiredProperties = [
            {matchName: "ADBE Position", label: "Position"},
            {matchName: "ADBE Rotate Z", label: "Rotation"},
            {matchName: "ADBE Scale", label: "Scale"},
            {matchName: "ADBE Opacity", label: "Opacity"}
        ];
        for (var p = 0; p < requiredProperties.length; p++) {
            var prop = acLayerTransformProperty(
                layer,
                requiredProperties[p].matchName
            );
            if (!prop || !prop.canSetExpression) {
                throw new Error("Layer \"" + layer.name + "\" cannot receive a " +
                    requiredProperties[p].label + " expression.");
            }
            if (prop.expression) {
                throw new Error("Layer \"" + layer.name + "\" already has a " +
                    requiredProperties[p].label +
                    " expression. AutoCarousel did not overwrite it.");
            }
        }
    }
}

function acPathIsVisualCard(layer) {
    if (!layer || layer.locked || layer.threeDLayer) return false;
    if (acLayerHasManagedResource(layer)) return false;
    try {
        if (layer.nullLayer || layer.adjustmentLayer || layer.guideLayer) {
            return false;
        }
    } catch(layerKindError) {}
    try { if (layer.hasVideo === false) return false; } catch(videoError) {}
    try {
        if (layer.property("ADBE Camera Options Group") ||
                layer.property("ADBE Light Options Group")) {
            return false;
        }
    } catch(cameraLightError) {}
    return true;
}

function acPathExpressionSnapshot(layer) {
    var matchNames = [
        "ADBE Position",
        "ADBE Rotate Z",
        "ADBE Scale",
        "ADBE Opacity"
    ];
    var properties = [];
    for (var i = 0; i < matchNames.length; i++) {
        var property = acLayerTransformProperty(layer, matchNames[i]);
        properties.push({
            property: property,
            expression: property ? String(property.expression || "") : "",
            expressionEnabled: property ? property.expressionEnabled : false
        });
    }
    return {
        layer: layer,
        properties: properties,
        comment: String(layer.comment || "")
    };
}

function acRestorePathExpressionSnapshot(snapshot) {
    for (var i = 0; i < snapshot.properties.length; i++) {
        var saved = snapshot.properties[i];
        if (!saved.property) continue;
        saved.property.expression = saved.expression;
        saved.property.expressionEnabled = saved.expressionEnabled;
    }
    snapshot.layer.comment = snapshot.comment;
}

function acPathTagCard(layer, instanceId, instanceName) {
    var current = acReadMetadata(layer ? layer.comment : "");
    if (current.present) {
        throw new Error("Layer \"" + layer.name +
            "\" already contains AutoCarousel metadata.");
    }
    layer.comment = acAppendCommentToken(
        layer.comment || "",
        acBuildManagedComment(
            instanceId,
            "Path",
            instanceName || instanceId,
            "Card"
        )
    );
}

function acSetOwnedPathExpression(property, expression, label) {
    property.expression = expression;
    if (property.expressionError) {
        throw new Error(label + " expression failed: " +
            property.expressionError);
    }
}

function buildPathCarousel(opts) {
    var comp = app.project ? app.project.activeItem : null;
    if (!comp || !(comp instanceof CompItem)) {
        throw new Error("Please select an active composition.");
    }

    var shapeName = opts.shape || "circle";
    acValidatePathShapeOption(shapeName);
    var settings = acPathSettings(opts);
    settings.timeOrigin = opts.timeOrigin === undefined ?
        comp.time : settings.timeOrigin;

    var instanceId = acValidateInstanceId(
        opts.instanceId || acGenerateInstanceId(comp)
    );
    var instanceName = acSanitizeName(opts.instanceName) || "AutoCarousel 1";

    var controllerName = acGetControllerName(instanceId, instanceName);
    var targetPathName = acGetPathName(instanceId, instanceName);

    var selectionSnapshot = acCaptureSelection(comp);
    var selected = comp.selectedLayers;
    if (selected.length < AC_PATH_MIN_CARDS) {
        throw new Error("Select at least " + AC_PATH_MIN_CARDS +
            " layers to create a 2D carousel.");
    }

    var layers = [];
    var skipped = 0;
    for (var i = 0; i < selected.length; i++) {
        if (acPathIsVisualCard(selected[i])) {
            layers.push(selected[i]);
        } else {
            skipped++;
        }
    }
    layers.sort(function(a, b) { return a.index - b.index; });
    if (settings.reverseOrder) {
        layers.reverse();
    }

    if (layers.length < AC_PATH_MIN_CARDS) {
        throw new Error("Select at least " + AC_PATH_MIN_CARDS +
            " unlocked visual 2D layers to create a 2D carousel. AutoCarousel found " +
            layers.length + " usable layer" + (layers.length === 1 ? "." : "s."));
    }

    // Validate Custom Path layer if chosen
    var customLayer = null;
    var customMask = null;
    var customMaskIndex = 1;
    var customMaskName = "";
    if (opts.shape === "custom") {
        if ((!opts.customLayerName || opts.customLayerName === "") &&
                !(opts.customLayerIndex > 0)) {
            throw new Error("Custom Path mode requires selecting a Path Layer with a valid mask.");
        }
        if (opts.customLayerIndex > 0 &&
                opts.customLayerIndex <= comp.numLayers) {
            try { customLayer = comp.layer(opts.customLayerIndex); }
            catch(indexError) { customLayer = null; }
        }
        if (!customLayer && opts.customLayerName) {
            var customNameMatches = 0;
            for (var customLayerSearch = 1;
                    customLayerSearch <= comp.numLayers;
                    customLayerSearch++) {
                if (comp.layer(customLayerSearch).name ===
                        opts.customLayerName) {
                    customNameMatches++;
                }
            }
            if (customNameMatches > 1) {
                throw new Error("More than one layer is named \"" +
                    opts.customLayerName + "\". Refresh masks and choose " +
                    "the exact layer and mask.");
            }
            try { customLayer = comp.layer(opts.customLayerName); }
            catch(nameError) { customLayer = null; }
        }
        if (!customLayer) {
            throw new Error("The selected custom mask layer was not found in the composition.");
        }
        if (opts.customLayerName && customLayer.name !== opts.customLayerName) {
            throw new Error("The custom mask layer changed before Create. Refresh masks and choose it again.");
        }
        if (customLayer.threeDLayer) {
            throw new Error("The custom mask source must be a 2D layer.");
        }
        opts.customLayerName = customLayer.name;
        var maskParade = customLayer.property("ADBE Mask Parade");
        if (!maskParade || maskParade.numProperties < 1) {
            throw new Error("Layer \"" + opts.customLayerName + "\" has no mask path.");
        }
        customMaskIndex = acPathNumber(
            opts.customMaskIndex,
            1,
            1,
            maskParade.numProperties
        );
        if (customMaskIndex !== Math.floor(customMaskIndex)) {
            throw new Error("Choose one exact custom mask.");
        }
        customMask = maskParade.property(customMaskIndex);
        if (!customMask) throw new Error("The selected custom mask was not found.");
        customMaskName = String(customMask.name || ("Mask " + customMaskIndex));
        if (opts.customMaskName && customMaskName !== opts.customMaskName) {
            throw new Error("The custom mask changed before Create. Refresh masks and choose it again.");
        }
        var customShapeProperty = customMask.property("ADBE Mask Shape");
        var customShape = customShapeProperty ? customShapeProperty.value : null;
        if (!customShape || customShape.closed !== true) {
            throw new Error("New Custom paths must use a closed mask.");
        }
        for (var customCardIndex = 0;
                customCardIndex < layers.length;
                customCardIndex++) {
            if (layers[customCardIndex].index === customLayer.index) {
                throw new Error("The custom mask source cannot also be a carousel card. Deselect it and keep the card layers selected.");
            }
        }
        targetPathName = opts.customLayerName;
    }

    acValidatePathCreateLayers(comp, layers, opts);

    var snapshots = [];
    for (var snapshotIndex = 0;
            snapshotIndex < layers.length;
            snapshotIndex++) {
        snapshots.push(acPathExpressionSnapshot(layers[snapshotIndex]));
    }
    var controller = null;
    var generatedPath = null;

    acMarkMutationStarted();
    app.beginUndoGroup("Create Path Carousel [" + instanceName + "]");

    try {
        var sumX = 0, sumY = 0;
        for (var k = 0; k < layers.length; k++) {
            var pVal = acPathLayerAnchorInComp(layers[k], comp.time);
            sumX += pVal[0];
            sumY += pVal[1];
        }
        var avgX = sumX / layers.length;
        var avgY = sumY / layers.length;
        var anchorPt = [avgX, avgY];

        // Source-free Shape helpers do not add Project-panel footage items.
        controller = comp.layers.addShape();
        controller.name = controllerName;
        controller.threeDLayer = false;
        controller.property("ADBE Transform Group").property("ADBE Position").setValue(anchorPt);
        controller.label = 14; // Fuchsia
        controller.comment = acBuildManagedComment(
            instanceId,
            "Path",
            instanceName,
            "Controller",
            opts.shape === "custom" ? {
                pathKind: "custom",
                maskLayer: customLayer.name,
                maskIndex: customMaskIndex,
                maskName: customMaskName
            } : {pathKind: "generated"}
        );

        // Add Effects to Controller
        var fxGroup = controller.property("ADBE Effect Parade");

        function addSlider(name, val) {
            var s = fxGroup.addProperty("ADBE Slider Control");
            s.name = name;
            s.property(1).setValue(val);
            return s;
        }

        function addCheckbox(name, val) {
            var c = fxGroup.addProperty("ADBE Checkbox Control");
            c.name = name;
            c.property(1).setValue(val ? 1 : 0);
            return c;
        }

        addSlider("Active Card", settings.startIdx);
        addCheckbox("Auto Move", settings.autoMove);
        addSlider("Speed (cards/sec)", settings.speed);
        addSlider(AC_PATH_FX_LOOP, settings.loopDuration);
        addSlider(AC_PATH_FX_ORIGIN, settings.timeOrigin);
        addCheckbox(AC_PATH_FX_DIRECTION, settings.reverseDirection);
        addSlider("Depth", settings.depth);
        addSlider("Follow Path Direction", settings.followPathDir);
        addSlider("Path Start Position", settings.startPosDeg);
        addCheckbox("Highlight Active Card", settings.highlightActive);
        addSlider("Active Card Scale", settings.activeCardScale);
        addSlider("Active Card Opacity", settings.activeCardOpac);
        addSlider("Rotation offset", settings.rotationOffset);
        addSlider("Scale curve (set in panel)", settings.scaleCurve);
        addSlider("Fade curve (set in panel)", settings.fadeCurve);
        if (opts.shape === "custom") {
            var layerControl = fxGroup.addProperty("ADBE Layer Control");
            layerControl.name = "Custom path source";
            layerControl.property(1).setValue(customLayer.index);
            addSlider("Custom mask index (set in panel)", customMaskIndex);
        }
        acEnsureControllerMarker(controller, instanceId);

        // Generate a source-free Shape layer if the user did not supply a mask.
        if (opts.shape !== "custom") {
            generatedPath = comp.layers.addShape();
            generatedPath.name = targetPathName;
            generatedPath.threeDLayer = false;
            generatedPath.property("ADBE Transform Group").property("ADBE Anchor Point").setValue([0, 0]);
            generatedPath.property("ADBE Transform Group").property("ADBE Position").setValue(anchorPt);
            generatedPath.guideLayer = true;
            generatedPath.enabled = false;
            generatedPath.comment = acBuildManagedComment(
                instanceId,
                "Path",
                instanceName,
                "Path",
                {pathKind: shapeName}
            );
            acEnsurePathMarker(generatedPath, instanceId);
            var m = generatedPath.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
            m.maskMode = MaskMode.NONE;
            var shapeVal = acBuildPathShape(
                shapeName,
                0,
                0,
                settings.pathWidth,
                settings.pathHeight
            );
            m.property("ADBE Mask Shape").setValue(shapeVal);
        }

        for (var i = 0; i < layers.length; i++) {
            var l = layers[i];
            acPathTagCard(l, instanceId, instanceName);
            var position = acLayerTransformProperty(l, "ADBE Position");
            var rotation = acLayerTransformProperty(l, "ADBE Rotate Z");
            var scale = acLayerTransformProperty(l, "ADBE Scale");
            var opacity = acLayerTransformProperty(l, "ADBE Opacity");
            var initPos = position.value;
            var initParent = (l.parent !== null);
            var expressions = acBuildPathExpressions({
                instanceId: instanceId,
                controllerName: controllerName,
                pathName: targetPathName,
                isCustom: opts.shape === "custom",
                cardIndex: i,
                totalCards: layers.length,
                anchorX: avgX,
                anchorY: avgY,
                initialX: initPos[0],
                initialY: initPos[1],
                initialHasParent: initParent,
                depthRange: acPathDepthRange(
                    shapeName,
                    settings.pathWidth,
                    settings.pathHeight
                )
            });

            acSetOwnedPathExpression(
                position,
                expressions.position,
                "Layer \"" + l.name + "\" Position"
            );
            acSetOwnedPathExpression(
                rotation,
                expressions.rotation,
                "Layer \"" + l.name + "\" Rotation"
            );
            acSetOwnedPathExpression(
                scale,
                expressions.scale,
                "Layer \"" + l.name + "\" Scale"
            );
            acSetOwnedPathExpression(
                opacity,
                expressions.opacity,
                "Layer \"" + l.name + "\" Opacity"
            );
        }
    } catch(buildError) {
        var rollbackComplete = true;
        for (var restoreIndex = snapshots.length - 1;
                restoreIndex >= 0;
                restoreIndex--) {
            try {
                acRestorePathExpressionSnapshot(snapshots[restoreIndex]);
            } catch(restoreError) { rollbackComplete = false; }
        }
        try { if (generatedPath) generatedPath.remove(); }
        catch(pathError) { rollbackComplete = false; }
        try { if (controller) controller.remove(); }
        catch(controllerError) { rollbackComplete = false; }
        acMarkRollbackResult(
            rollbackComplete,
            rollbackComplete ?
                "Create snapshots and generated helpers were restored." :
                "One or more Create rollback steps failed."
        );
        throw buildError;
    } finally {
        acRestoreSelection(comp, selectionSnapshot);
        app.endUndoGroup();
    }

    acMarkMutationSucceeded();

    return "Created 2D carousel with " + layers.length + " cards" +
        (skipped > 0 ? "; skipped " + skipped + " unusable selected layer" +
        (skipped === 1 ? "." : "s.") : ".");
}

function updatePathCarousel(opts) {
    var comp = app.project ? app.project.activeItem : null;
    if (!comp || !(comp instanceof CompItem)) {
        throw new Error("Please select an active composition.");
    }

    if (!opts.instanceId) throw new Error("No instance ID provided for update.");
    if (opts.shape !== undefined) acValidatePathShapeOption(opts.shape);

    var info = acResolveInstance(comp, opts.instanceId);
    var instanceId = info.id;
    var instanceName = info.name;

    var controller = acFindControllerLayer(comp, instanceId, instanceName);
    if (!controller) {
        throw new Error("Controller layer for \"" + instanceName + "\" not found.");
    }
    if (acHelperHasDuplicateKnownEffectName(controller, instanceId)) {
        throw new Error(
            "The 2D carousel controls contain duplicate managed names. " +
            "Rename the extra control before updating."
        );
    }
    acValidateControllerSchema(
        controller,
        instanceId,
        "Path",
        "",
        acIsLegacyInstanceId(instanceId)
    );

    var pathLayer = null;
    var maskShapeProp = null;
    if (opts.shape && opts.shape !== "custom") {
        pathLayer = acFindGeneratedLayer(comp, instanceId, "Path");
        if (!pathLayer && acIsLegacyInstanceId(instanceId)) {
            try {
                pathLayer = comp.layer(acGetPathName(instanceId, instanceName));
            } catch (pathErr) {
                pathLayer = null;
            }
        }
        if (!pathLayer) {
            throw new Error("Generated path layer for \"" + instanceName +
                "\" was not found. Recreate or repair the rig.");
        }
        if (acHelperHasDuplicateKnownEffectName(pathLayer, instanceId)) {
            throw new Error(
                "The generated path contains duplicate ownership controls. " +
                "Remove the extra control before updating."
            );
        }
        var preflightMaskGroup = pathLayer.property("ADBE Mask Parade");
        if (!preflightMaskGroup || preflightMaskGroup.numProperties < 1) {
            throw new Error("Generated path layer has no mask path.");
        }
        maskShapeProp = preflightMaskGroup.property(1).property("ADBE Mask Shape");
        if (!maskShapeProp) {
            throw new Error("Generated path layer has no readable mask path.");
        }
        if (maskShapeProp.numKeys > 0 || maskShapeProp.expression) {
            throw new Error("The generated path has animated or expression-controlled geometry. Update stopped without overwriting it.");
        }
    } else if (opts.shape === "custom" &&
            acFindGeneratedLayer(comp, instanceId, "Path")) {
        throw new Error("Changing an existing generated path to Custom requires recreating the carousel.");
    }

    var fxGroup = controller.property("ADBE Effect Parade");
    if (!fxGroup) {
        throw new Error("The 2D carousel controls are missing. Update stopped without changes.");
    }

    var controlPlans = [];
    var animatedControls = 0;
    function sliderProperty(name) {
        var effect = null;
        try { effect = fxGroup.property(name); } catch(effectError) {}
        if (!effect) return null;
        if (effect.matchName !== "ADBE Slider Control") {
            throw new Error(
                "The \"" + name + "\" control has an incompatible type. " +
                "Update stopped without changes."
            );
        }
        var property = effect.property(1);
        if (!property) {
            throw new Error(
                "The \"" + name + "\" control is damaged. " +
                "Update stopped without changes."
            );
        }
        return property;
    }

    function requireStaticDepthProperty(property) {
        if (property.numKeys > 0 || property.expression) {
            throw new Error(
                "Depth is animated in Effect Controls. Edit it there; " +
                "the panel left it unchanged."
            );
        }
    }

    function planControl(name, value) {
        if (value === undefined) return;
        var effect = null;
        try { effect = fxGroup.property(name); } catch(effectError) {}
        if (!effect) return;
        var property = effect.property(1);
        if (!property) return;
        if (property.numKeys > 0 || property.expression) {
            animatedControls++;
            return;
        }
        controlPlans.push({
            property: property,
            oldValue: property.value,
            newValue: value
        });
    }

    var currentAutoEffect = fxGroup.property("Auto Move");
    var currentProgressEffect = fxGroup.property("Active Card");
    var currentLoopEffect = fxGroup.property(AC_PATH_FX_LOOP);
    var currentOriginEffect = fxGroup.property(AC_PATH_FX_ORIGIN);
    var currentAuto = currentAutoEffect ?
        !!currentAutoEffect.property(1).value : false;
    var requestedAuto = opts.autoMove === undefined ? currentAuto :
        acBooleanOption(opts.autoMove, false, "Auto animate");
    var requestedOrigin = opts.timeOrigin;
    var requestedProgress = opts.startIdx;
    if (opts.autoMove !== undefined && requestedAuto !== currentAuto &&
            currentLoopEffect && currentOriginEffect) {
        if (requestedAuto) {
            requestedOrigin = comp.time;
        } else if (requestedProgress === undefined && currentProgressEffect) {
            var ownedCardCount = 0;
            for (var motionLayerIndex = 1;
                    motionLayerIndex <= comp.numLayers;
                    motionLayerIndex++) {
                var motionPosition = acLayerTransformProperty(
                    comp.layer(motionLayerIndex),
                    "ADBE Position"
                );
                if (motionPosition && acIsOwnedExpression(
                        motionPosition.expression,
                        instanceId
                    )) {
                    ownedCardCount++;
                }
            }
            requestedProgress = currentProgressEffect.property(1).value +
                (comp.time - currentOriginEffect.property(1).value) *
                ownedCardCount / Math.max(
                    0.01,
                    currentLoopEffect.property(1).value
                );
        }
    }

    planControl("Auto Move", opts.autoMove === undefined ? undefined :
        (requestedAuto ? 1 : 0));
    planControl("Active Card", requestedProgress === undefined ? undefined :
        acPathNumber(requestedProgress, 0, -1000000, 1000000));
    planControl("Speed (cards/sec)", opts.speed === undefined ? undefined :
        acPathNumber(opts.speed, 0.5, -100, 100));
    planControl(AC_PATH_FX_LOOP, opts.loopDuration === undefined ? undefined :
        acPathNumber(opts.loopDuration, 8, 0.01, 86400));
    planControl(AC_PATH_FX_ORIGIN, requestedOrigin === undefined ? undefined :
        acPathNumber(requestedOrigin, comp.time, -1000000, 1000000));
    planControl(AC_PATH_FX_DIRECTION,
        opts.reverseDirection === undefined ? undefined :
            (acBooleanOption(
                opts.reverseDirection,
                false,
                "Reverse direction"
            ) ? 1 : 0));
    if (opts.depth !== undefined) {
        var requestedDepth = acPathNumber(opts.depth, 50, 0, 100);
        var unifiedDepth = sliderProperty("Depth");
        var legacyStrength = sliderProperty("Depth Strength");
        var legacyBackSize = sliderProperty("Back Card Size");
        if (unifiedDepth && (legacyStrength || legacyBackSize)) {
            throw new Error(
                "The 2D carousel contains both current and legacy Depth " +
                "controls. Update stopped without guessing."
            );
        }
        if (unifiedDepth) {
            requireStaticDepthProperty(unifiedDepth);
            planControl("Depth", requestedDepth);
        } else {
            if (!legacyStrength || !legacyBackSize) {
                throw new Error(
                    "The 2D carousel Depth controls are incomplete. " +
                    "Update stopped without changes."
                );
            }
            requireStaticDepthProperty(legacyStrength);
            requireStaticDepthProperty(legacyBackSize);
            planControl("Depth Strength", 100);
            planControl("Back Card Size", 100 - requestedDepth);
        }
    } else {
        planControl("Depth Strength", opts.depthStrength === undefined ?
            undefined : acPathNumber(opts.depthStrength, 100, 0, 100));
        planControl("Back Card Size", opts.backCardSize === undefined ?
            undefined : acPathNumber(opts.backCardSize, 50, 0, 100));
    }
    planControl("Follow Path Direction", opts.followPathDir === undefined ? undefined :
        acPathNumber(opts.followPathDir, 100, 0, 100));
    planControl("Path Start Position", opts.startPosDeg === undefined ? undefined :
        acPathNumber(opts.startPosDeg, 0, 0, 360));
    planControl("Highlight Active Card", opts.highlightActive === undefined ?
        undefined : (acBooleanOption(
            opts.highlightActive,
            false,
            "Highlight current card"
        ) ? 1 : 0));
    planControl("Active Card Scale", opts.activeCardScale === undefined ? undefined :
        acPathNumber(opts.activeCardScale, 15, 0, 100));
    planControl("Active Card Opacity", opts.activeCardOpac === undefined ? undefined :
        acPathNumber(opts.activeCardOpac, 20, 0, 100));
    planControl("Rotation offset", opts.rotationOffset === undefined ? undefined :
        acPathNumber(opts.rotationOffset, 0, -360, 360));
    planControl("Scale curve (set in panel)", opts.scaleCurve === undefined ?
        undefined : acPathNumber(opts.scaleCurve, 1, 1, 3));
    planControl("Fade curve (set in panel)", opts.fadeCurve === undefined ?
        undefined : acPathNumber(opts.fadeCurve, 1, 1, 3));

    var expressionPlans = [];
    var changedLayers = [];
    var structuralUpdate = opts.shape && opts.shape !== "custom";
    var updatedDepthRange = structuralUpdate ? acPathDepthRange(
        opts.shape,
        acPathNumber(opts.pathWidth, 800, 100, 4000),
        acPathNumber(opts.pathHeight, 350, 100, 4000)
    ) : 0;
    for (var layerIndex = 1;
            layerIndex <= comp.numLayers;
            layerIndex++) {
        var managedLayer = comp.layer(layerIndex);
        var entries = acManagedLayerProperties(managedLayer);
        for (var entryIndex = 0;
                entryIndex < entries.length;
                entryIndex++) {
            var managedProperty = entries[entryIndex].property;
            if (!managedProperty.canSetExpression ||
                    !acIsOwnedExpression(
                        managedProperty.expression,
                        instanceId
                    )) {
                continue;
            }
            var nextExpression = acReplaceControllerLookup(
                managedProperty.expression,
                instanceId,
                controller.name
            );
            nextExpression = acUpgradePathExpressionFallback(
                nextExpression,
                instanceId
            );
            if (structuralUpdate) {
                nextExpression = acReplaceGeneratedPathLookup(
                    nextExpression,
                    instanceId,
                    pathLayer.name
                );
                if (entries[entryIndex].matchName === "ADBE Scale") {
                    nextExpression = acReplacePathDepthRange(
                        nextExpression,
                        updatedDepthRange
                    );
                }
            }
            expressionPlans.push({
                layer: managedLayer,
                property: managedProperty,
                oldExpression: managedProperty.expression,
                oldEnabled: managedProperty.expressionEnabled,
                newExpression: nextExpression,
                label: entries[entryIndex].label
            });
            if (acArrayIndexOf(changedLayers, managedLayer) === -1) {
                changedLayers.push(managedLayer);
            }
        }
    }

    var oldShape = structuralUpdate ? maskShapeProp.value : null;
    var newShape = null;
    if (structuralUpdate) {
        if (!oldShape || !oldShape.vertices ||
                oldShape.vertices.length < 1) {
            throw new Error("The generated path has no usable vertices. " +
                "Update stopped without changes.");
        }
        var centerX = 0;
        var centerY = 0;
        for (var vertexIndex = 0;
                vertexIndex < oldShape.vertices.length;
                vertexIndex++) {
            if (!oldShape.vertices[vertexIndex] ||
                    !isFinite(oldShape.vertices[vertexIndex][0]) ||
                    !isFinite(oldShape.vertices[vertexIndex][1])) {
                throw new Error("The generated path contains an invalid " +
                    "vertex. Update stopped without changes.");
            }
            centerX += oldShape.vertices[vertexIndex][0];
            centerY += oldShape.vertices[vertexIndex][1];
        }
        centerX /= oldShape.vertices.length;
        centerY /= oldShape.vertices.length;
        newShape = acBuildPathShape(
            opts.shape,
            centerX,
            centerY,
                    acPathNumber(opts.pathWidth, 800, 100, 4000),
                    acPathNumber(opts.pathHeight, 350, 100, 4000)
        );
    }

    var controllerMarkerName = acMarkerName(
        AC_CONTROLLER_MARKER_PREFIX,
        instanceId
    );
    var pathMarkerName = acMarkerName(AC_PATH_MARKER_PREFIX, instanceId);
    var controllerMarkerBefore = fxGroup.property(controllerMarkerName);
    var pathEffects = structuralUpdate ?
        pathLayer.property("ADBE Effect Parade") : null;
    var pathMarkerBefore = pathEffects ?
        pathEffects.property(pathMarkerName) : null;
    var pathCommentBefore = structuralUpdate ? pathLayer.comment : "";
    var lockStates = [];
    var appliedExpressions = 0;
    var appliedControls = 0;

    function unlockOnce(layer) {
        for (var lockIndex = 0;
                lockIndex < lockStates.length;
                lockIndex++) {
            if (lockStates[lockIndex].layer.index === layer.index) return;
        }
        lockStates.push({layer: layer, locked: layer.locked});
        if (layer.locked) layer.locked = false;
    }

    acMarkMutationStarted();
    app.beginUndoGroup("Update Path Carousel [" + instanceName + "]");
    try {
        unlockOnce(controller);
        if (structuralUpdate) unlockOnce(pathLayer);
        for (var changedIndex = 0;
                changedIndex < changedLayers.length;
                changedIndex++) {
            unlockOnce(changedLayers[changedIndex]);
        }

        if (structuralUpdate) {
            acEnsureManagedComment(
                pathLayer,
                instanceId,
                "Path",
                instanceName,
                "Path"
            );
            var updatedPathMetadata = acReadMetadata(pathLayer.comment);
            if (updatedPathMetadata.valid) {
                updatedPathMetadata.data.pathKind = opts.shape;
                pathLayer.comment = acReplaceMetadata(
                    pathLayer.comment,
                    updatedPathMetadata.data
                );
            }
        }

        for (var controlIndex = 0;
                controlIndex < controlPlans.length;
                controlIndex++) {
            controlPlans[controlIndex].property.setValue(
                controlPlans[controlIndex].newValue
            );
            appliedControls++;
        }
        if (structuralUpdate) maskShapeProp.setValue(newShape);

        for (var expressionIndex = 0;
                expressionIndex < expressionPlans.length;
                expressionIndex++) {
            var expressionPlan = expressionPlans[expressionIndex];
            expressionPlan.property.expression = expressionPlan.newExpression;
            appliedExpressions++;
            if (expressionPlan.property.expressionError) {
                throw new Error("Layer \"" +
                    expressionPlan.layer.name + "\" " +
                    expressionPlan.label + " expression failed: " +
                    expressionPlan.property.expressionError);
            }
            expressionPlan.property.expressionEnabled =
                expressionPlan.oldEnabled;
        }
        acEnsureControllerMarker(controller, instanceId);
        if (structuralUpdate) acEnsurePathMarker(pathLayer, instanceId);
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
        if (structuralUpdate) {
            try { maskShapeProp.setValue(oldShape); }
            catch(shapeRestoreError) { rollbackComplete = false; }
            try { pathLayer.comment = pathCommentBefore; }
            catch(commentRestoreError) { rollbackComplete = false; }
        }
        for (var restoreControlIndex = appliedControls - 1;
                restoreControlIndex >= 0;
                restoreControlIndex--) {
            try {
                controlPlans[restoreControlIndex].property.setValue(
                    controlPlans[restoreControlIndex].oldValue
                );
            } catch(controlRestoreError) { rollbackComplete = false; }
        }
        try {
            if (!controllerMarkerBefore) {
                var addedControllerMarker = fxGroup.property(
                    controllerMarkerName
                );
                if (addedControllerMarker) addedControllerMarker.remove();
            }
        } catch(controllerMarkerError) { rollbackComplete = false; }
        try {
            if (structuralUpdate && !pathMarkerBefore && pathEffects) {
                var addedPathMarker = pathEffects.property(pathMarkerName);
                if (addedPathMarker) addedPathMarker.remove();
            }
        } catch(pathMarkerError) { rollbackComplete = false; }
        acMarkRollbackResult(
            rollbackComplete,
            rollbackComplete ?
                "Update controls, geometry, metadata, and expressions were restored." :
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

    return "Updated 2D carousel \"" + instanceName + "\"." +
        (animatedControls > 0 ? " Preserved " + animatedControls +
        " animated or expression-controlled control" +
        (animatedControls === 1 ? "." : "s.") : "");
}

function syncPathLayerStacking(idOrName) {
    var comp = app.project ? app.project.activeItem : null;
    if (!comp || !(comp instanceof CompItem)) {
        throw new Error("Please select an active composition.");
    }

    var info = acResolveInstance(comp, idOrName);
    var instanceId = info.id;
    var cards = [];

    for (var i = 1; i <= comp.numLayers; i++) {
        var l = comp.layer(i);
        var posProp = acLayerTransformProperty(l, "ADBE Position");
        if (posProp && posProp.expression && acIsOwnedExpression(posProp.expression, instanceId)) {
            var scaleProp = acLayerTransformProperty(l, "ADBE Scale");
            var currentScale = scaleProp ? scaleProp.valueAtTime(comp.time, false)[0] : 100;
            cards.push({ layer: l, scaleVal: currentScale });
        }
    }

    if (cards.length === 0) {
        throw new Error("No Path Carousel cards found for \"" + info.name + "\".");
    }

    acMarkMutationStarted();
    app.beginUndoGroup("Sync Layer Stacking");
    try {
        cards.sort(function(a, b) {
            return a.scaleVal - b.scaleVal;
        });

        var minIndex = comp.numLayers + 1;
        for (var i = 0; i < cards.length; i++) {
            if (cards[i].layer.index < minIndex) {
                minIndex = cards[i].layer.index;
            }
        }

        var topCard = cards[cards.length - 1].layer;
        if (topCard.index !== minIndex) {
            topCard.moveBefore(comp.layer(minIndex));
        }

        var prevCard = topCard;
        for (var i = cards.length - 2; i >= 0; i--) {
            cards[i].layer.moveAfter(prevCard);
            prevCard = cards[i].layer;
        }
    } finally {
        app.endUndoGroup();
    }

    acMarkMutationSucceeded();

    return "Reordered " + cards.length + " layers based on current scale.";
}
