//@target aftereffects
//@include "../jsx/hostscript.jsx"

/*
 * AutoCarousel Self-Test Harness
 *
 * Run only in a new, empty After Effects project. The harness creates
 * short-lived test compositions, removes fixtures whose checks pass, and
 * preserves failed fixtures for inspection.
 */

(function autoCarouselSelfTest() {
    var ACST_IS_2D = (typeof ACST_SCOPE !== "undefined" &&
        ACST_SCOPE === "2D") || ($.global && $.global.ACST_SCOPE === "2D") ||
        $.getenv("ACST_SCOPE") === "2D";
    var ACST_VERSION = ACST_IS_2D ? "v6" : "v13";
    var ACST_EXPECTED_CHECKS = ACST_IS_2D ? 95 : 127;
    var ACST_EXPECTED_SKIPS = ACST_IS_2D ? 0 : 1;
    var ACST_PREFIX = "__AutoCarousel_SelfTest_";
    var acstSessionId = "acst_" + new Date().getTime();
    var acstFolder = null;
    var acstResults = [];
    var acstPassed = 0;
    var acstFailed = 0;
    var acstSkipped = 0;
    var acstCurrentFixture = "Shared helpers";
    var acstFailedFixtures = [];

    function acstIsAutomated() {
        return (typeof ACST_AUTOMATED !== "undefined" && ACST_AUTOMATED) ||
            ($.global && $.global.ACST_AUTOMATED === true) ||
            $.getenv("ACST_AUTOMATED") === "1";
    }

    function acstSetAutomatedExit(code) {
        if (!acstIsAutomated()) return;
        app.exitCode = code;
        app.exitAfterLaunchAndEval = true;
    }

    function acstErrorText(err) {
        if (!err) return "Unknown error";
        var text = err.toString ? err.toString() : String(err);
        if (err.line !== undefined) text += " (line " + err.line + ")";
        return text;
    }

    function acstRecord(kind, id, name, detail) {
        var line = kind + " " + id + " - " + name;
        if (detail) line += ": " + detail;
        if (acstCurrentFixture) line += " [" + acstCurrentFixture + "]";
        acstResults.push(line);

        if (kind === "PASS") {
            acstPassed++;
        } else if (kind === "FAIL") {
            acstFailed++;
        } else {
            acstSkipped++;
        }
    }

    function acstAssert(condition, message) {
        if (!condition) throw new Error(message || "Assertion failed.");
    }

    function acstTest(id, name, fn) {
        try {
            fn();
            acstRecord("PASS", id, name, "");
        } catch (err) {
            acstRecord("FAIL", id, name, acstErrorText(err));
        }
    }

    function acstSkip(id, name, reason) {
        acstRecord("SKIP", id, name, reason);
    }

    function acstContains(text, part) {
        return String(text || "").indexOf(part) !== -1;
    }

    function acstCountText(text, part) {
        var count = 0;
        var start = 0;
        var source = String(text || "");
        while (true) {
            var idx = source.indexOf(part, start);
            if (idx === -1) break;
            count++;
            start = idx + part.length;
        }
        return count;
    }

    function acstCopyValue(value) {
        if (value !== null && value !== undefined && typeof value.length === "number") {
            var copy = [];
            for (var i = 0; i < value.length; i++) copy.push(value[i]);
            return copy;
        }
        return value;
    }

    function acstValuesEqual(a, b, epsilon) {
        var eps = epsilon === undefined ? 0.001 : epsilon;
        var aArray = a !== null && a !== undefined && typeof a.length === "number";
        var bArray = b !== null && b !== undefined && typeof b.length === "number";
        if (aArray || bArray) {
            if (!aArray || !bArray || a.length !== b.length) return false;
            for (var i = 0; i < a.length; i++) {
                if (Math.abs(a[i] - b[i]) > eps) return false;
            }
            return true;
        }
        return Math.abs(a - b) <= eps;
    }

    function acstValuesDiffer(a, b, epsilon) {
        return !acstValuesEqual(a, b, epsilon);
    }

    function acstLeadingDimensionsEqual(a, b, dimensionCount, epsilon) {
        var eps = epsilon === undefined ? 0.001 : epsilon;
        if (!a || !b || a.length < dimensionCount || b.length < dimensionCount) {
            return false;
        }
        for (var i = 0; i < dimensionCount; i++) {
            if (Math.abs(a[i] - b[i]) > eps) return false;
        }
        return true;
    }

    function acstValueText(value) {
        if (value !== null && value !== undefined && typeof value.length === "number") {
            var parts = [];
            for (var i = 0; i < value.length; i++) parts.push(String(value[i]));
            return "[" + parts.join(", ") + "]";
        }
        return String(value);
    }

    function acstPosition(layer) {
        return layer.property("ADBE Transform Group").property("ADBE Position");
    }

    function acstScale(layer) {
        return layer.property("ADBE Transform Group").property("ADBE Scale");
    }

    function acstRotation(layer) {
        return layer.property("ADBE Transform Group").property("ADBE Rotate Z");
    }

    function acstYRotation(layer) {
        return layer.property("ADBE Transform Group").property("ADBE Rotate Y");
    }

    function acstOrientation(layer) {
        return layer.property("ADBE Transform Group").property("ADBE Orientation");
    }

    function acstOpacity(layer) {
        return layer.property("ADBE Transform Group").property("ADBE Opacity");
    }

    function acstEffectValue(controller, effectName) {
        var effect = controller.property("ADBE Effect Parade").property(effectName);
        if (!effect) throw new Error("Missing controller effect: " + effectName);
        return effect.property(1);
    }

    function acstPathCardIndex(layer) {
        var expr = acstPosition(layer).expression || "";
        var marker = "var cardIndex = ";
        var start = expr.indexOf(marker);
        if (start === -1) return -1;
        start += marker.length;
        var end = expr.indexOf(";", start);
        if (end === -1) return -1;
        var parsed = parseInt(expr.substring(start, end), 10);
        return isNaN(parsed) ? -1 : parsed;
    }

    function acstFindPathCard(cards, cardIndex) {
        for (var i = 0; i < cards.length; i++) {
            if (acstPathCardIndex(cards[i]) === cardIndex) return cards[i];
        }
        return null;
    }

    function acstSetSelected(comp, layers) {
        for (var i = 1; i <= comp.numLayers; i++) {
            try {
                comp.layer(i).selected = false;
            } catch (err) {}
        }
        for (var j = 0; j < layers.length; j++) layers[j].selected = true;
    }

    function acstAddCard(comp, name, x, y, label) {
        var layer = comp.layers.addShape();
        layer.name = name;
        acstPosition(layer).setValue([x, y]);
        layer.label = label;
        return layer;
    }

    function acstAddCards(comp, prefix, count, firstLabel) {
        var cards = [];
        for (var i = 0; i < count; i++) {
            cards.push(acstAddCard(
                comp,
                prefix + " " + (i + 1),
                120 + i * 90,
                150 + (i % 2) * 60,
                firstLabel + i
            ));
        }
        return cards;
    }

    function acstFindController(comp, instanceId) {
        for (var i = 1; i <= comp.numLayers; i++) {
            var layer = comp.layer(i);
            if (acCommentValue(layer.comment, "AC_ID") === instanceId &&
                    acCommentValue(layer.comment, "AC_MODE") &&
                    (acCommentValue(layer.comment, "AC_ROLE") ===
                        "Controller" ||
                    !acCommentValue(layer.comment, "AC_ROLE"))) {
                return layer;
            }
        }
        return null;
    }

    function acstFindLayerByName(comp, name) {
        for (var i = 1; i <= comp.numLayers; i++) {
            if (comp.layer(i).name === name) return comp.layer(i);
        }
        return null;
    }

    function acstHasOwnedExpression(layer, instanceId) {
        var names = [
            "Position",
            "Rotation",
            "Y Rotation",
            "Orientation",
            "Scale",
            "Opacity",
            "Point of Interest"
        ];
        for (var i = 0; i < names.length; i++) {
            var prop = layer.property(names[i]);
            if (prop && prop.canSetExpression &&
                    acIsOwnedExpression(prop.expression, instanceId)) {
                return true;
            }
        }
        return false;
    }

    function acstCountOwnedExpressions(comp, instanceId) {
        var count = 0;
        var names = [
            "Position",
            "Rotation",
            "Y Rotation",
            "Orientation",
            "Scale",
            "Opacity",
            "Point of Interest"
        ];
        for (var i = 1; i <= comp.numLayers; i++) {
            var layer = comp.layer(i);
            for (var p = 0; p < names.length; p++) {
                var prop = layer.property(names[p]);
                if (prop && prop.canSetExpression &&
                        acIsOwnedExpression(prop.expression, instanceId)) {
                    count++;
                }
            }
        }
        return count;
    }

    function acstAssertExpression(prop, instanceId, expectedLength, time) {
        acstAssert(prop && prop.canSetExpression, "Property cannot hold an expression.");
        acstAssert(
            acIsOwnedExpression(prop.expression, instanceId),
            "Expression is missing the exact ownership prefix."
        );
        var value = acstCopyValue(prop.valueAtTime(time || 0, false));
        acstAssert(
            !prop.expressionError,
            (prop.name || "Property") + " expression error: " + prop.expressionError
        );
        if (expectedLength !== null && expectedLength !== undefined) {
            acstAssert(
                value && value.length === expectedLength,
                (prop.name || "Property") + " expected " + expectedLength +
                    "D value but received " +
                    (value && value.length !== undefined ? value.length : "a scalar") + "D."
            );
        }
        return value;
    }

    function acstHasKeyAt(prop, time, epsilon) {
        var eps = epsilon === undefined ? 0.0001 : epsilon;
        for (var i = 1; i <= prop.numKeys; i++) {
            if (Math.abs(prop.keyTime(i) - time) <= eps) return true;
        }
        return false;
    }

    function acstMake3DOptions(id, name) {
        return {
            mode: "3D",
            instanceId: id,
            instanceName: name,
            startIdx: 0,
            autoMove: false,
            speed: 0.5,
            loopDuration: 8,
            timeOrigin: 0,
            reverseDirection: false,
            revOrder: false,
            layout: "ring",
            size: 420,
            radius: 420,
            spread: 180,
            viewDistance: 900,
            cardOrientation: "Follow Ring",
            focusBlur: true,
            blurStrength: 200
        };
    }

    function acstMakePathOptions(id, name) {
        return {
            mode: "Path",
            instanceId: id,
            instanceName: name,
            startIdx: 0,
            autoMove: false,
            speed: 0.5,
            loopDuration: 8,
            timeOrigin: 0,
            reverseDirection: false,
            revOrder: false,
            shape: "circle",
            pathWidth: 500,
            pathHeight: 300,
            depth: 50,
            customLayerName: "",
            startPosDeg: 0,
            followPathDir: 100,
            highlightActive: true,
            activeCardScale: 15,
            activeCardOpac: 20,
            rotationOffset: 0,
            scaleCurve: 1,
            fadeCurve: 1
        };
    }

    function acstAddMask(layer) {
        var masks = layer.property("ADBE Mask Parade");
        var mask = masks.addProperty("ADBE Mask Atom");
        var shape = new Shape();
        shape.closed = true;
        shape.vertices = [
            [-180, -100],
            [180, -100],
            [180, 100],
            [-180, 100]
        ];
        shape.inTangents = [[0, 0], [0, 0], [0, 0], [0, 0]];
        shape.outTangents = [[0, 0], [0, 0], [0, 0], [0, 0]];
        mask.property("ADBE Mask Shape").setValue(shape);
        return mask;
    }

    function acstArrayHasObject(items, target) {
        for (var i = 0; i < items.length; i++) {
            if (items[i] === target) return true;
        }
        return false;
    }

    function acstCollectCompSources(comp) {
        var sources = [];
        for (var i = 1; i <= comp.numLayers; i++) {
            var source = null;
            try {
                source = comp.layer(i).source;
            } catch (err) {
                source = null;
            }
            if (source && !acstArrayHasObject(sources, source)) sources.push(source);
        }
        return sources;
    }

    function acstRemoveUnusedSources(sources) {
        for (var i = 0; i < sources.length; i++) {
            try {
                if (sources[i].usedIn.length === 0) sources[i].remove();
            } catch (err) {}
        }
    }

    function acstRunFixture(name, fn) {
        var failedBefore = acstFailed;
        var comp = null;
        var sources = [];
        acstCurrentFixture = name;
        app.beginUndoGroup("AutoCarousel Self-Test: " + name);
        try {
            comp = app.project.items.addComp(
                ACST_PREFIX + acstSessionId + "_" + name,
                640,
                360,
                1,
                2,
                10
            );
            comp.parentFolder = acstFolder;
            comp.workAreaStart = 0.2;
            comp.workAreaDuration = 0.8;
            comp.openInViewer();
            fn(comp);
        } catch (err) {
            acstRecord(
                "FAIL",
                "HARNESS-" + name,
                "Fixture completed without an unhandled exception",
                acstErrorText(err)
            );
        } finally {
            if (comp) {
                sources = acstCollectCompSources(comp);
                if (acstFailed === failedBefore) {
                    try {
                        comp.remove();
                        acstRemoveUnusedSources(sources);
                    } catch (removeErr) {
                        acstRecord(
                            "FAIL",
                            "HARNESS-CLEANUP",
                            "Passing fixture was removed",
                            acstErrorText(removeErr)
                        );
                        try {
                            comp.name += "__FAILED";
                        } catch (renameCleanupErr) {}
                        acstFailedFixtures.push(comp.name);
                    }
                } else {
                    try {
                        comp.name += "__FAILED";
                    } catch (renameErr) {}
                    acstFailedFixtures.push(comp.name);
                }
            }
            app.endUndoGroup();
        }
    }

    function acstTestSharedHelpers() {
        acstCurrentFixture = "Shared helpers";

        acstTest("SHARED-01", "Carousel names preserve user characters", function() {
            var result = acSanitizeName("  My: \"Carousel\"\\Test\n  ");
            acstAssert(result === "My: \"Carousel\"\\Test",
                "Unexpected name: " + result);
        });

        acstTest("SHARED-02", "Expression strings are escaped", function() {
            var result = acEscExpr("Layer \"A\"\\B");
            acstAssert(
                result === "Layer \\\"A\\\"\\\\B",
                "Unexpected escaped string: " + result
            );
        });

        acstTest("SHARED-03", "Ownership matching is instance-specific", function() {
            var expression = acBuildTagPrefix("ac_one") + "\nvalue;";
            acstAssert(acIsOwnedExpression(expression, "ac_one"), "Owner was not detected.");
            acstAssert(
                !acIsOwnedExpression(expression, "ac_two"),
                "A different instance matched the expression."
            );
            acstAssert(
                !acIsOwnedExpression("value; // AutoCarousel:v2:id=ac_one", "ac_one"),
                "A non-prefix lookalike was treated as owned."
            );
        });

        acstTest("SHARED-04", "Version-less legacy prefix is recognized", function() {
            acstAssert(
                acIsOwnedExpression("// CoverflowCarousel:v1\nvalue;", null),
                "Legacy ownership prefix was not recognized."
            );
        });

        acstTest("SHARED-05", "Label storage preserves user comments", function() {
            var layer = {
                label: 6,
                comment: "User note"
            };
            acStoreOriginalLabel(layer, 10);
            acstAssert(layer.label === 10, "Carousel label was not applied.");
            acstAssert(acstContains(layer.comment, "User note"), "User comment was lost.");
            acstAssert(
                acstContains(layer.comment, "AC_ORIG_LABEL=6;"),
                "Original label metadata is missing."
            );
            acRestoreOriginalLabel(layer);
            acstAssert(layer.label === 6, "Original label was not restored.");
            acstAssert(layer.comment === "User note", "User comment changed unexpectedly.");
        });

        acstTest("SHARED-06", "Original label metadata is not duplicated", function() {
            var layer = {
                label: 3,
                comment: "Keep"
            };
            acStoreOriginalLabel(layer, 10);
            acStoreOriginalLabel(layer, 10);
            acstAssert(
                acstCountText(layer.comment, "AC_ORIG_LABEL=") === 1,
                "Original label metadata was duplicated."
            );
        });

        acstTest("SHARED-07", "All layouts stay finite across unusual counts and progress", function() {
            var layouts = ["ring", "globe", "tilted", "depth"];
            var counts = [3, 4, 5, 12, 24, 48];
            var progressValues = [-1000.25, -1, 0, 0.5, 99999.75];
            for (var layoutIndex = 0; layoutIndex < layouts.length; layoutIndex++) {
                for (var countIndex = 0; countIndex < counts.length; countIndex++) {
                    for (var progressIndex = 0; progressIndex < progressValues.length; progressIndex++) {
                        var point = ac3DLayoutPoint(
                            layouts[layoutIndex],
                            counts[countIndex] - 1,
                            counts[countIndex],
                            progressValues[progressIndex],
                            {
                                size: countIndex === 0 ? 0 : 750,
                                spread: layoutIndex === 3 ? -10 : 999,
                                tilt: 500,
                                backFade: 200,
                                opening: 999,
                                reverseDirection: progressIndex % 2 === 0
                            }
                        );
                        acstAssert(isFinite(point.x), "Non-finite X for " + layouts[layoutIndex] + ".");
                        acstAssert(isFinite(point.y), "Non-finite Y for " + layouts[layoutIndex] + ".");
                        acstAssert(isFinite(point.z), "Non-finite Z for " + layouts[layoutIndex] + ".");
                        acstAssert(point.opacity >= 0 && point.opacity <= 100, "Unsafe opacity for " + layouts[layoutIndex] + ".");
                    }
                }
            }
        });

        acstTest("SHARED-08", "Unknown layout names fall back to Ring", function() {
            var ring = ac3DLayoutPoint("ring", 2, 5, -3.5, {size: 500, spread: 240});
            var unknown = ac3DLayoutPoint("unexpected", 2, 5, -3.5, {size: 500, spread: 240});
            acstAssert(acstValuesEqual([ring.x, ring.y, ring.z], [unknown.x, unknown.y, unknown.z]),
                "Unknown layout did not use the safe Ring fallback.");
        });

        acstTest("SHARED-09", "Comment ownership keys require token boundaries", function() {
            var lookalike = {
                comment: "MY_AC_ID=ac_fake; MY_AC_ROLE=Controller; " +
                    "MY_AC_ORIG_LABEL=4;",
                label: 9
            };
            acstAssert(acCommentValue(lookalike.comment, "AC_ID") === "",
                "A longer user comment key was parsed as ownership metadata.");
            acstAssert(!acLayerBelongsToInstance(lookalike, "ac_fake"),
                "A user comment lookalike established carousel ownership.");
            acstAssert(
                acStripCommentKey(lookalike.comment, "AC_ID", "ac_fake") ===
                    lookalike.comment,
                "Cleanup stripped part of a user comment lookalike."
            );
            acstAssert(!acRestoreOriginalLabel(lookalike),
                "A label-token lookalike was treated as managed metadata.");
            acstAssert(lookalike.label === 9 &&
                acstContains(lookalike.comment, "MY_AC_ORIG_LABEL=4;"),
                "Label cleanup changed a user comment lookalike.");
        });

        acstTest("SHARED-10", "Versioned metadata round-trips adversarial names", function() {
            var name = "Hero; | = % \"Quote\"\n\u00C1rv\u00EDzt\u0171r\u0151";
            var token = acBuildManagedComment(
                "ac_meta_safe",
                "Path",
                name,
                "Controller",
                {pathKind: "custom", maskIndex: 2, maskName: "Mask; | 2"}
            );
            var comment = "User note " + token + " trailing note";
            var metadata = acReadMetadata(comment);
            acstAssert(metadata.valid, "Current metadata did not validate.");
            acstAssert(metadata.data.name === name,
                "The encoded display name changed.");
            acstAssert(metadata.data.maskName === "Mask; | 2",
                "The encoded mask name changed.");
            acstAssert(acRemoveMetadata(comment, "ac_meta_safe") ===
                "User note trailing note", "Cleanup changed user text.");
        });

        acstTest("SHARED-11", "Corrupt, duplicate, and lookalike metadata is not owned", function() {
            var token = acBuildManagedComment(
                "ac_meta_guard",
                "3D",
                "Guard",
                "Controller",
                {layout: "ring"}
            );
            var corrupt = token.replace("Guard", "Shard");
            acstAssert(acReadMetadata(corrupt).present &&
                !acReadMetadata(corrupt).valid,
                "A checksum mismatch was accepted.");
            acstAssert(acReadMetadata(token + " " + token).duplicate,
                "Duplicate metadata was not ambiguous.");
            acstAssert(!acReadMetadata("MY_" + token).present,
                "A longer user token established ownership.");
        });
    }

    function acstTestValidation(comp) {
        var emptyId = acstSessionId + "_empty";
        acstSetSelected(comp, []);
        var emptyThrew = false;
        try {
            build3DCarousel(acstMake3DOptions(emptyId, "No Selection"));
        } catch (err) {
            emptyThrew = true;
        }

        acstTest("VALID-01", "3D Create rejects an empty selection atomically", function() {
            acstAssert(emptyThrew, "Create accepted an empty selection.");
            acstAssert(acstFindController(comp, emptyId) === null, "A controller was left behind.");
            acstAssert(acstCountOwnedExpressions(comp, emptyId) === 0, "Owned expressions were left behind.");
        });

        var oneCard = acstAddCard(comp, "One Card", 200, 180, 4);
        acstSetSelected(comp, [oneCard]);
        var oneId = acstSessionId + "_one";
        var oneThrew = false;
        try {
            buildPathCarousel(acstMakePathOptions(oneId, "One Card"));
        } catch (err2) {
            oneThrew = true;
        }

        acstTest("VALID-02", "2D Create rejects one selected card atomically", function() {
            acstAssert(oneThrew, "Create accepted one card.");
            acstAssert(acstFindController(comp, oneId) === null, "A controller was left behind.");
            acstAssert(acstCountOwnedExpressions(comp, oneId) === 0, "Owned expressions were left behind.");
        });

        var threeCards = acstAddCards(comp, "Three 2D Cards", 3, 5);
        acstSetSelected(comp, threeCards);
        var threeId = acstSessionId + "_threePath";
        var threeThrew = false;
        try {
            buildPathCarousel(acstMakePathOptions(threeId, "Three Cards"));
        } catch (err3) {
            threeThrew = true;
        }

        acstTest("VALID-03", "2D Create enforces the shared four-card minimum", function() {
            acstAssert(threeThrew, "2D Create accepted fewer than four cards.");
            acstAssert(acstFindController(comp, threeId) === null, "A controller was left behind.");
            acstAssert(acstCountOwnedExpressions(comp, threeId) === 0, "Owned expressions were left behind.");
        });

        var lockedCard = acstAddCard(comp, "Locked Only", 360, 180, 5);
        lockedCard.locked = true;
        acstSetSelected(comp, [oneCard, lockedCard]);
        var lockedId = acstSessionId + "_insufficient";
        var lockedThrew = false;
        try {
            build3DCarousel(acstMake3DOptions(lockedId, "Insufficient Unlocked"));
        } catch (err4) {
            lockedThrew = true;
        }

        acstTest("VALID-04", "3D Create rejects fewer than four usable cards atomically", function() {
            acstAssert(lockedThrew, "Create accepted fewer than four usable cards.");
            acstAssert(acstFindController(comp, lockedId) === null, "A controller was left behind.");
            acstAssert(acstCountOwnedExpressions(comp, lockedId) === 0, "Owned expressions were left behind.");
            acstAssert(!acstHasOwnedExpression(lockedCard, lockedId), "Locked layer was mutated.");
        });

        var removedCards = acstAddCards(comp, "Removed Shape Card", 4, 8);
        acstSetSelected(comp, removedCards);
        var removedId = acstSessionId + "_removedShape";
        var removedOptions = acstMakePathOptions(removedId, "Removed Shape");
        removedOptions.shape = "square";
        var removedThrew = false;
        try {
            buildPathCarousel(removedOptions);
        } catch (err5) {
            removedThrew = true;
        }

        acstTest("VALID-05", "Removed 2D shapes are rejected before mutation", function() {
            acstAssert(removedThrew, "Create accepted a removed shape value.");
            acstAssert(acstFindController(comp, removedId) === null, "A controller was left behind.");
            acstAssert(acstCountOwnedExpressions(comp, removedId) === 0, "Owned expressions were left behind.");
        });

        var managedHelper = comp.layers.addShape();
        managedHelper.name = "Selected managed helper";
        managedHelper.comment = acBuildManagedComment(
            acstSessionId + "_existing_helper",
            "3D",
            "Existing helper",
            "Controller",
            {layout: "ring"}
        );
        acEnsureControllerMarker(
            managedHelper,
            acstSessionId + "_existing_helper"
        );
        var managedCard = acstAddCard(
            comp,
            "Selected managed card",
            300,
            180,
            9
        );
        managedCard.comment = acBuildManagedComment(
            acstSessionId + "_existing_card",
            "Path",
            "Existing card",
            "Card"
        );
        var normalCards = acstAddCards(comp, "Safe input card", 4, 2);
        acstSetSelected(comp, [
            managedHelper,
            managedCard,
            normalCards[0],
            normalCards[1],
            normalCards[2],
            normalCards[3]
        ]);
        var managedInputId = acstSessionId + "_managed_input";
        var managedInputResponse = build3DCarousel(
            acstMake3DOptions(managedInputId, "Managed input")
        );
        acstTest("VALID-06", "Create excludes selected managed resources", function() {
            acstAssert(acstContains(
                managedInputResponse,
                "skipped 2 unusable selected layers"
            ), "Create did not report the managed input skips.");
            acstAssert(!acstHasOwnedExpression(managedHelper, managedInputId),
                "A managed helper was accepted as a new card.");
            acstAssert(!acstHasOwnedExpression(managedCard, managedInputId),
                "An existing managed card was accepted again.");
        });
        acRemoveCarouselInstance(managedInputId);
    }

    function acstTestLabelsPreserved(comp) {
        var id = acstSessionId + "_labelsPreserved";
        var cards = acstAddCards(comp, "No Label Card", 4, 6);
        var labels = [cards[0].label, cards[1].label, cards[2].label, cards[3].label];
        acstSetSelected(comp, cards);
        build3DCarousel(acstMake3DOptions(id, "Labels Preserved"));

        acstTest("LABEL-01", "Create preserves card labels and comments", function() {
            for (var i = 0; i < cards.length; i++) {
                acstAssert(cards[i].label === labels[i], "A label changed.");
                acstAssert(!acstContains(cards[i].comment, "AC_ORIG_LABEL="), "Obsolete label metadata was added.");
            }
        });
    }

    function acstTest3DBasic(comp) {
        var id = acstSessionId + "_3d";
        var name = "Self Test 3D";
        var cards = acstAddCards(comp, "3D Card", 4, 2);
        var unrelated = acstAddCard(comp, "Unrelated", 520, 300, 12);
        var userExpr = "// UserOwned:v1\nvalue + [1, 0];";
        acstPosition(unrelated).expression = userExpr;
        var unrelatedCamera = comp.layers.addCamera("User Camera", [320, 180]);
        unrelatedCamera.comment = "User camera";
        acstSetSelected(comp, cards);

        var options = acstMake3DOptions(id, name);
        var response = build3DCarousel(options);
        var controller = acstFindController(comp, id);
        var cameraName = acGetCameraName(id, name);
        var camera = acstFindLayerByName(comp, cameraName);

        acstTest("3D-00", "3D Fit measures the actual card set", function() {
            var fit = acCalculate3DFit(comp, cards, 180);
            acstAssert(fit.count === cards.length, "Fit used the wrong card count.");
            acstAssert(fit.radius >= 100, "Fit returned an invalid radius.");
            acstAssert(fit.viewDistance > fit.radius, "Fit placed the camera inside the ring.");
        });

        acstTest("3D-01", "3D Create reports the card count", function() {
            acstAssert(acstContains(response, "4 cards"), "Unexpected response: " + response);
        });

        acstTest("3D-17", "3D Create restores the card selection", function() {
            var selectedLayers = comp.selectedLayers;
            acstAssert(selectedLayers.length === cards.length,
                "Create changed the selected-layer count.");
            for (var i = 0; i < selectedLayers.length; i++) {
                acstAssert(acstContains(selectedLayers[i].name, "3D Card"),
                    "A generated helper replaced the card selection.");
            }
        });

        acstTest("3D-02", "3D controller has immutable metadata", function() {
            acstAssert(controller !== null, "Controller was not found by internal ID.");
            acstAssert(controller.threeDLayer, "Controller is not 3D.");
            acstAssert(!controller.nullLayer, "New 3D controls should be a shape layer, not a Null.");
            acstAssert(acCommentValue(controller.comment, "AC_MODE") ===
                "3D", "Mode metadata is missing.");
            acstAssert(acCommentValue(controller.comment, "AC_NAME") ===
                name, "Name metadata is missing.");
        });

        acstTest("3D-03", "Generated camera is isolated from user cameras", function() {
            acstAssert(camera !== null, "Owned camera was not created.");
            acstAssert(unrelatedCamera.comment === "User camera", "User camera was modified.");
            acstAssert(acstFindLayerByName(comp, "User Camera") === unrelatedCamera, "User camera was replaced.");
        });

        acstTest("3D-04", "Generated camera carries instance ownership metadata", function() {
            acstAssert(
                acCommentValue(camera.comment, "AC_ID") === id,
                "Camera cannot be found safely after a user rename."
            );
        });

        acstTest("3D-05", "3D live controls have the requested values", function() {
            acstAssert(acstEffectValue(controller, "Progress").value === 0, "Progress mismatch.");
            acstAssert(acstEffectValue(controller, "Size").value === 420, "Size mismatch.");
            acstAssert(acstEffectValue(controller, "Spread").value === 180, "Spread mismatch.");
            acstAssert(acstEffectValue(controller, "Auto animate").value === 0, "Auto animate mismatch.");
        });

        acstTest("3D-06", "3D card expressions are tagged and dimension-safe", function() {
            for (var i = 0; i < cards.length; i++) {
                acstAssert(cards[i].threeDLayer, "A card was not converted to 3D.");
                acstAssertExpression(acstPosition(cards[i]), id, 3, 0);
                acstAssertExpression(acstOrientation(cards[i]), id, 3, 0);
            }
        });

        acstTest("3D-07", "3D Create preserves original labels", function() {
            for (var i = 0; i < cards.length; i++) {
                acstAssert(cards[i].label === 2 + i, "Card label changed.");
                acstAssert(!acstContains(cards[i].comment, "AC_ORIG_LABEL="), "Obsolete label metadata was added.");
            }
        });

        acstTest("3D-08", "Unrelated user expressions survive Create", function() {
            acstAssert(acstPosition(unrelated).expression === userExpr, "User expression changed.");
        });

        acstTest("3D-09", "Progress changes the evaluated position", function() {
            var before = acstCopyValue(acstPosition(cards[0]).valueAtTime(0, false));
            acstEffectValue(controller, "Progress").setValue(1);
            var after = acstCopyValue(acstPosition(cards[0]).valueAtTime(0, false));
            acstAssert(acstValuesDiffer(before, after), "Position did not react to Progress.");
        });

        acstTest("3D-10", "Auto Move changes position over time", function() {
            acstEffectValue(controller, "Auto animate").setValue(1);
            acstEffectValue(controller, "Loop duration").setValue(4);
            var first = acstCopyValue(acstPosition(cards[1]).valueAtTime(0, false));
            var second = acstCopyValue(acstPosition(cards[1]).valueAtTime(0.5, false));
            acstAssert(acstValuesDiffer(first, second), "Auto Move was static.");
            acstEffectValue(controller, "Auto animate").setValue(0);
        });

        acstTest("3D-11", "Update preserves animated controls", function() {
            var active = acstEffectValue(controller, "Progress");
            var durationControl = acstEffectValue(controller, "Loop duration");
            active.setValueAtTime(0, 0);
            active.setValueAtTime(1, 2);
            durationControl.setValueAtTime(0, 4);
            durationControl.setValueAtTime(1, 12);
            var update = acstMake3DOptions(id, name);
            update.size = 650;
            update.radius = 650;
            update.spread = 240;
            update.viewDistance = 1350;
            update.autoMove = false;
            update.loopDuration = 6;
            update3DCarousel(update);
            acstAssert(active.numKeys === 2, "Progress keys were lost.");
            acstAssert(durationControl.numKeys === 2,
                "A second animated control was overwritten.");
            acstAssert(durationControl.keyValue(1) === 4 &&
                durationControl.keyValue(2) === 12,
                "Animated Loop duration values changed.");
            acstAssert(acstEffectValue(controller, "Size").value === 650, "Size did not update.");
            acstAssert(acstEffectValue(controller, "Spread").value === 240, "Spread did not update.");
            acstAssert(
                camera.property("ADBE Camera Options Group").property("ADBE Camera Focus Distance").value === 1350,
                "Camera focus did not follow Camera distance."
            );
        });

        acstTest("3D-18", "Update preserves expression-controlled controls", function() {
            var sizeControl = acstEffectValue(controller, "Size");
            var userControlExpression = "// User control\n77;";
            try {
                sizeControl.expression = userControlExpression;
                var message = update3DCarousel({
                    instanceId: id,
                    size: 10
                });
                acstAssert(sizeControl.expression === userControlExpression,
                    "Update replaced a user control expression.");
                acstAssert(acstContains(message, "expression-controlled"),
                    "Update did not report the preserved control.");
            } finally {
                sizeControl.expression = "";
            }
        });

        acstTest("3D-12", "Card Orientation updates owned expressions", function() {
            var before = acstOrientation(cards[0]).expression;
            var update = acstMake3DOptions(id, name);
            update.cardOrientation = "Face Camera";
            update3DCarousel(update);
            var after = acstOrientation(cards[0]).expression;
            acstAssert(after !== before, "Orientation Update reported success but did not change the rig.");
            acstAssert(acstContains(after, "AC_FACING=Face Camera"), "Face Camera expression was not applied.");
        });

        acstTest("3D-13", "Renaming the controller does not break expressions", function() {
            var oldName = controller.name;
            try {
                controller.name = "Renamed 3D Controller";
                acstPosition(cards[0]).valueAtTime(0.25, false);
                acstAssert(
                    !acstPosition(cards[0]).expressionError,
                    "Expression depends on the editable controller name."
                );
            } finally {
                controller.name = oldName;
            }
        });

        acstTest("3D-14", "Focus Blur applies only to the owned camera", function() {
            var cameraOptions = camera.property("ADBE Camera Options Group");
            acstAssert(cameraOptions.property("ADBE Camera Depth of Field").value === 1, "DOF was not enabled.");
            acstAssert(unrelatedCamera.comment === "User camera", "User camera changed.");
        });
    }

    function acstTest3DUserExpressionSafety(comp) {
        var cards = acstAddCards(comp, "Protected Card", 4, 4);
        var protectedPos = acstPosition(cards[0]);
        var userExpression = "// UserPosition:v1\nvalue + [5, 0];";
        protectedPos.expression = userExpression;
        acstSetSelected(comp, cards);

        var threw = false;
        try {
            build3DCarousel(acstMake3DOptions(acstSessionId + "_protected", "Protected"));
        } catch (err) {
            threw = true;
        }

        acstTest("SAFE-01", "Create never overwrites a user Position expression", function() {
            acstAssert(
                threw || protectedPos.expression === userExpression,
                "User Position expression was silently overwritten."
            );
        });
    }

    function acstTest3DLayouts(comp) {
        var layouts = ["ring", "globe", "tilted", "depth"];
        for (var layoutIndex = 0; layoutIndex < layouts.length; layoutIndex++) {
            var layout = layouts[layoutIndex];
            var id = acstSessionId + "_layout_" + layout;
            var cards = acstAddCards(comp, "Layout " + layout + " Card", 4, 2 + layoutIndex);
            for (var nameIndex = 0; nameIndex < cards.length; nameIndex++) {
                cards[nameIndex].name = "Duplicate Card Name";
            }
            acstSetSelected(comp, cards);
            var options = acstMake3DOptions(id, "Layout " + layout);
            options.layout = layout;
            options.tilt = 27;
            options.backFade = 65;
            options.opening = 35;
            options.reverseDirection = true;
            if (layout === "depth") {
                options.spread = 180;
                options.cardOrientation = "Face Camera";
            }
            var response = build3DCarousel(options);
            var controller = acstFindController(comp, id);

            acstTest("LAYOUT-" + (layoutIndex + 1), ac3DLayoutName(layout) + " creates a live four-card rig", function() {
                acstAssert(acstContains(response, "4 cards"), "Create reported the wrong count.");
                acstAssert(controller !== null, "Controls layer is missing.");
                acstAssert(acCommentValue(controller.comment, "AC_LAYOUT") === layout, "Layout metadata mismatch.");
                for (var cardIndex = 0; cardIndex < cards.length; cardIndex++) {
                    acstAssertExpression(acstPosition(cards[cardIndex]), id, 3, 0.25);
                    acstAssertExpression(acstOrientation(cards[cardIndex]), id, 3, 0.25);
                    if (layout === "globe" || layout === "depth") {
                        acstAssertExpression(acstOpacity(cards[cardIndex]), id, null, 0.25);
                    } else {
                        acstAssert(!acIsOwnedExpression(acstOpacity(cards[cardIndex]).expression, id),
                            "An unnecessary Opacity expression was added.");
                    }
                }
            });

            acRemoveCarouselInstance(id);
            acstTest("LAYOUT-CLEAN-" + (layoutIndex + 1), ac3DLayoutName(layout) + " restores live card state on Remove", function() {
                for (var cleanupIndex = 0; cleanupIndex < cards.length; cleanupIndex++) {
                    acstAssert(!cards[cleanupIndex].threeDLayer, "A card's original 2D state was not restored.");
                    acstAssert(!acCommentValue(
                        cards[cleanupIndex].comment,
                        "AC_CARD_ID"
                    ) && !acReadMetadata(
                        cards[cleanupIndex].comment
                    ).valid, "Card ownership metadata remains.");
                }
            });
        }
    }

    function acstTest3DEdgeCases(comp) {
        var protectedId = acstSessionId + "_opacityProtected";
        var protectedCards = acstAddCards(comp, "Opacity Protected", 4, 3);
        var userOpacity = "// UserOpacity:v1\nvalue;";
        acstOpacity(protectedCards[0]).expression = userOpacity;
        acstSetSelected(comp, protectedCards);
        var protectedOptions = acstMake3DOptions(protectedId, "Opacity Protected");
        protectedOptions.layout = "globe";
        var protectedThrew = false;
        try {
            build3DCarousel(protectedOptions);
        } catch (protectedErr) {
            protectedThrew = true;
        }
        acstTest("EDGE-01", "Globe refuses a user Opacity expression before mutation", function() {
            acstAssert(protectedThrew, "Globe overwrote or accepted a user Opacity expression.");
            acstAssert(acstOpacity(protectedCards[0]).expression === userOpacity, "User Opacity changed.");
            acstAssert(acstFindController(comp, protectedId) === null, "Failed Create left a controller.");
            acstAssert(acstCountOwnedExpressions(comp, protectedId) === 0, "Failed Create left expressions.");
        });

        var fallbackId = acstSessionId + "_fallback";
        var fallbackCards = acstAddCards(comp, "Fallback Card", 4, 7);
        acstScale(fallbackCards[0]).setValue([0, -100]);
        acstSetSelected(comp, fallbackCards);
        var fallbackOptions = acstMake3DOptions(fallbackId, "Fallback");
        fallbackOptions.layout = "globe";
        fallbackOptions.size = -999;
        fallbackOptions.radius = -999;
        fallbackOptions.tilt = 500;
        fallbackOptions.backFade = 500;
        build3DCarousel(fallbackOptions);
        var fallbackController = acstFindController(comp, fallbackId);

        acstTest("EDGE-02", "Extreme controls are clamped to finite values", function() {
            acstAssert(acstEffectValue(fallbackController, "Size").value === 1, "Size was not clamped.");
            acstAssert(acstEffectValue(fallbackController, "Tilt").value === 89, "Tilt was not clamped.");
            acstAssert(acstEffectValue(fallbackController, "Back fade").value === 100, "Back fade was not clamped.");
            for (var i = 0; i < fallbackCards.length; i++) {
                acstAssertExpression(acstPosition(fallbackCards[i]), fallbackId, 3, 0.25);
            }
        });

        var tiltEffect = fallbackController.property("ADBE Effect Parade").property("Tilt");
        if (tiltEffect) tiltEffect.remove();
        acstTest("EDGE-03", "A missing optional control uses its expression fallback", function() {
            for (var i = 0; i < fallbackCards.length; i++) {
                acstAssertExpression(acstPosition(fallbackCards[i]), fallbackId, 3, 0.25);
            }
        });

        fallbackController.remove();
        acstTest("EDGE-04", "A deleted controls layer does not cause expression errors", function() {
            for (var i = 0; i < fallbackCards.length; i++) {
                acstAssertExpression(acstPosition(fallbackCards[i]), fallbackId, 3, 0.25);
                acstAssertExpression(acstOpacity(fallbackCards[i]), fallbackId, null, 0.25);
            }
        });
        acRemoveCarouselInstance(fallbackId);
        var repeatedRemoveThrew = false;
        try {
            acRemoveCarouselInstance(fallbackId);
        } catch (repeatedErr) {
            repeatedRemoveThrew = true;
        }
        acstTest("EDGE-05", "Repeated Remove fails safely without touching other layers", function() {
            acstAssert(repeatedRemoveThrew, "Repeated Remove falsely reported success.");
            acstAssert(acstOpacity(protectedCards[0]).expression === userOpacity, "Repeated Remove touched a user expression.");
        });

        var updateId = acstSessionId + "_updateConflict";
        var updateCards = acstAddCards(comp, "Update Conflict", 4, 10);
        for (var card3DIndex = 0; card3DIndex < updateCards.length; card3DIndex++) {
            updateCards[card3DIndex].threeDLayer = true;
        }
        acstSetSelected(comp, updateCards);
        var keepOptions = acstMake3DOptions(updateId, "Update Conflict");
        keepOptions.cardOrientation = "Keep Original";
        build3DCarousel(keepOptions);
        var updateController = acstFindController(comp, updateId);
        var userOrientation = "// UserOrientation:v1\nvalue;";
        acstOrientation(updateCards[0]).expression = userOrientation;
        var updateOptions = acstMake3DOptions(updateId, "Update Conflict");
        updateOptions.size = 999;
        updateOptions.radius = 999;
        updateOptions.cardOrientation = "Face Camera";
        var updateThrew = false;
        try {
            update3DCarousel(updateOptions);
        } catch (updateErr) {
            updateThrew = true;
        }
        acstTest("EDGE-06", "Update conflict is rejected before any control changes", function() {
            acstAssert(updateThrew, "Update overwrote a user Orientation expression.");
            acstAssert(acstOrientation(updateCards[0]).expression === userOrientation, "User Orientation changed.");
            acstAssert(acstEffectValue(updateController, "Size").value === 420, "Update partially changed Size.");
        });

        var zeroParent = comp.layers.addNull();
        zeroParent.name = "Zero Scale Parent";
        zeroParent.threeDLayer = true;
        acstScale(zeroParent).setValue([0, 100, 100]);
        var zeroParentCards = acstAddCards(comp, "Zero Parent Card", 4, 4);
        for (var zeroIndex = 0; zeroIndex < zeroParentCards.length; zeroIndex++) {
            zeroParentCards[zeroIndex].threeDLayer = true;
            zeroParentCards[zeroIndex].parent = zeroParent;
        }
        acstSetSelected(comp, zeroParentCards);
        var zeroId = acstSessionId + "_zeroParent";
        var zeroThrew = false;
        try {
            build3DCarousel(acstMake3DOptions(zeroId, "Zero Parent"));
        } catch (zeroErr) {
            zeroThrew = true;
        }
        acstTest("EDGE-07", "A zero-scale parent is rejected atomically", function() {
            acstAssert(zeroThrew, "Create accepted a non-invertible parent chain.");
            acstAssert(acstFindController(comp, zeroId) === null, "Rejected parent left a controller.");
            acstAssert(acstCountOwnedExpressions(comp, zeroId) === 0, "Rejected parent left expressions.");
        });
    }

    function acstTest3DKeepOriginal(comp) {
        var id = acstSessionId + "_keepOriginal";
        var cards = acstAddCards(comp, "Keep Original Card", 4, 5);
        for (var i = 0; i < cards.length; i++) cards[i].threeDLayer = true;
        var firstRotation = acstYRotation(cards[0]);
        var secondRotation = acstYRotation(cards[1]);
        firstRotation.setValueAtTime(0, 10);
        firstRotation.setValueAtTime(1, 35);
        var userExpression = "// UserYRotation:v1\nvalue + 5;";
        secondRotation.expression = userExpression;
        acstSetSelected(comp, cards);
        var options = acstMake3DOptions(id, "Keep Original");
        options.cardOrientation = "Keep Original";
        build3DCarousel(options);

        acstTest("3D-15", "Keep Original preserves Y Rotation keyframes", function() {
            acstAssert(firstRotation.numKeys === 2, "Y Rotation keys were lost.");
            acstAssert(!acIsOwnedExpression(firstRotation.expression, id), "Owned rotation expression was added.");
        });

        acstTest("3D-16", "Keep Original preserves a user Y Rotation expression", function() {
            acstAssert(secondRotation.expression === userExpression, "User Y Rotation expression changed.");
        });
    }

    function acstTestLockedLayerSafety(comp) {
        var cards = acstAddCards(comp, "Lock Card", 5, 3);
        cards[4].locked = true;
        var userNull = comp.layers.addNull();
        userNull.name = "Selected User Null";
        var mixedSelection = [cards[0], cards[1], cards[2], cards[3], cards[4], userNull];
        acstSetSelected(comp, mixedSelection);
        var id = acstSessionId + "_locked";
        var response = build3DCarousel(acstMake3DOptions(id, "Locked"));

        acstTest("SAFE-02", "Locked and non-visual selected layers are skipped", function() {
            acstAssert(!acstHasOwnedExpression(cards[4], id), "Locked card received an expression.");
            acstAssert(cards[4].label === 7, "Locked card label changed.");
            acstAssert(!acstHasOwnedExpression(userNull, id), "User Null received an expression.");
            acstAssert(acstContains(response, "skipped 2 unusable selected layers"), "Skipped-layer status is unclear.");
        });
    }

    function acstTestPathBasic(comp) {
        var id = acstSessionId + "_path";
        var name = "Self Test Path";
        var cards = acstAddCards(comp, "Path Card", 4, 2);
        var unrelated = acstAddCard(comp, "Path Unrelated", 550, 320, 13);
        var unrelatedPeer = acstAddCard(comp, "Path Unrelated Peer", 500, 300, 14);
        var unrelatedOrder = unrelated.index < unrelatedPeer.index;
        var unrelatedExpr = "// UserScale:v1\nvalue;";
        acstScale(unrelated).expression = unrelatedExpr;
        for (var cardPositionIndex = 0; cardPositionIndex < cards.length; cardPositionIndex++) {
            acstPosition(cards[cardPositionIndex]).setValue([320, 180]);
        }
        acstRotation(cards[0]).setValue(17);
        acstScale(cards[0]).setValue([135, 80]);
        acstOpacity(cards[0]).setValue(63);
        acstSetSelected(comp, cards);

        var options = acstMakePathOptions(id, name);
        var projectItemsBeforeBuild = app.project.numItems;
        var response = buildPathCarousel(options);
        var controller = acstFindController(comp, id);
        var pathName = acGetPathName(id, name);
        var pathLayer = acstFindLayerByName(comp, pathName);

        acstTest("PATH-01", "Path Create reports the card count", function() {
            acstAssert(acstContains(response, "4 cards"), "Unexpected response: " + response);
        });

        acstTest("PATH-19", "Path Create restores the card selection", function() {
            var selectedLayers = comp.selectedLayers;
            acstAssert(selectedLayers.length === cards.length,
                "Create changed the selected-layer count.");
            for (var i = 0; i < selectedLayers.length; i++) {
                acstAssert(acstContains(selectedLayers[i].name, "Path Card"),
                    "A generated helper replaced the card selection.");
            }
        });

        acstTest("PATH-02", "Path controller has immutable metadata", function() {
            acstAssert(controller !== null, "Controller was not found by internal ID.");
            acstAssert(!controller.threeDLayer, "Path controller should be 2D.");
            acstAssert(controller.property("ADBE Root Vectors Group") !== null,
                "New Path controller is not a Shape layer.");
            acstAssert(acCommentValue(controller.comment, "AC_MODE") ===
                "Path", "Mode metadata is missing.");
        });

        acstTest("PATH-03", "Generated path is a hidden guide helper", function() {
            acstAssert(pathLayer !== null, "Generated path layer is missing.");
            acstAssert(pathLayer.guideLayer, "Generated path is not a guide layer.");
            acstAssert(!pathLayer.enabled, "Generated path is render-enabled.");
            acstAssert(pathLayer.property("ADBE Root Vectors Group") !== null,
                "Generated path is not a Shape layer.");
            acstAssert(app.project.numItems === projectItemsBeforeBuild,
                "2D Create added a Project-panel source item.");
            acstAssert(
                pathLayer.property("ADBE Mask Parade").numProperties === 1,
                "Generated path mask is missing."
            );
            var pathTransform = pathLayer.property("ADBE Transform Group");
            var pathAnchor = pathTransform.property("ADBE Anchor Point").value;
            acstAssert(acstLeadingDimensionsEqual(
                pathAnchor,
                [0, 0],
                2
            ), "Generated path Anchor Point is not centered in local space: " +
                acstValueText(pathAnchor) + ".");
            var pathPosition = pathTransform.property("ADBE Position").value;
            acstAssert(acstLeadingDimensionsEqual(
                pathPosition,
                [320, 180],
                2
            ), "Generated path is not positioned at the card center: " +
                acstValueText(pathPosition) + ".");
            var pathShape = pathLayer.property("ADBE Mask Parade")
                .property(1).property("ADBE Mask Shape").value;
            var vertexCenter = [0, 0];
            for (var vertexIndex = 0;
                    vertexIndex < pathShape.vertices.length;
                    vertexIndex++) {
                vertexCenter[0] += pathShape.vertices[vertexIndex][0];
                vertexCenter[1] += pathShape.vertices[vertexIndex][1];
            }
            vertexCenter[0] /= pathShape.vertices.length;
            vertexCenter[1] /= pathShape.vertices.length;
            acstAssert(acstValuesEqual(vertexCenter, [0, 0]),
                "Generated path geometry is not centered in Shape-layer space.");
        });

        acstTest("PATH-04", "Generated path carries instance ownership metadata", function() {
            acstAssert(
                acCommentValue(pathLayer.comment, "AC_ID") === id,
                "Generated path cannot be found safely after a user rename."
            );
        });

        acstTest("PATH-05", "Path card expressions are tagged and dimension-safe", function() {
            for (var i = 0; i < cards.length; i++) {
                acstAssert(!cards[i].threeDLayer, "A Path card became 3D.");
                acstAssertExpression(acstPosition(cards[i]), id, null, 0);
                acstAssertExpression(acstRotation(cards[i]), id, null, 0);
                acstAssertExpression(acstScale(cards[i]), id, null, 0);
                acstAssertExpression(acstOpacity(cards[i]), id, null, 0);
            }
        });

        acstTest("PATH-06", "Path live controls have the requested values", function() {
            var effects = controller.property("ADBE Effect Parade");
            acstAssert(acstEffectValue(controller, "Depth").value === 50,
                "Depth mismatch.");
            acstAssert(!effects.property("Depth Strength") &&
                !effects.property("Back Card Size"),
                "New 2D rigs still expose redundant depth controls.");
            acstAssert(acstEffectValue(controller, "Follow Path Direction").value === 100, "Follow mismatch.");
            acstAssert(acstEffectValue(controller, "Highlight Active Card").value === 1, "Highlight mismatch.");
        });

        acstTest("PATH-15", "New 2D expressions preserve card appearance values", function() {
            var depth = acstEffectValue(controller, "Depth");
            var follow = acstEffectValue(controller, "Follow Path Direction");
            var highlight = acstEffectValue(controller, "Highlight Active Card");
            var originalDepth = depth.value;
            var originalFollow = follow.value;
            var originalHighlight = highlight.value;
            var baseScale = acstCopyValue(acstScale(cards[0]).valueAtTime(0, true));
            var baseRotation = acstRotation(cards[0]).valueAtTime(0, true);
            var baseOpacity = acstOpacity(cards[0]).valueAtTime(0, true);
            try {
                depth.setValue(0);
                follow.setValue(0);
                highlight.setValue(0);
                var neutralScale = acstCopyValue(
                    acstScale(cards[0]).valueAtTime(0, false)
                );
                acstAssert(acstValuesEqual(
                    neutralScale,
                    baseScale
                ), "Scale was " + acstValueText(neutralScale) +
                    "; expected pre-expression " + acstValueText(baseScale) + ".");
                var neutralRotation = acstRotation(cards[0]).valueAtTime(0, false);
                acstAssert(Math.abs(neutralRotation - baseRotation) < 0.001,
                    "Rotation was " + neutralRotation +
                    "; expected pre-expression " + baseRotation + ".");
                var neutralOpacity = acstOpacity(cards[0]).valueAtTime(0, false);
                acstAssert(Math.abs(neutralOpacity - baseOpacity) < 0.001,
                    "Opacity was " + neutralOpacity +
                    "; expected pre-expression " + baseOpacity + ".");
            } finally {
                depth.setValue(originalDepth);
                follow.setValue(originalFollow);
                highlight.setValue(originalHighlight);
            }
        });

        acstTest("PATH-16", "Current card stays at the chosen focus position", function() {
            var active = acstEffectValue(controller, "Active Card");
            var cardZero = acstFindPathCard(cards, 0);
            var cardThree = acstFindPathCard(cards, 3);
            acstAssert(cardZero !== null && cardThree !== null,
                "Generated card indices could not be resolved.");
            try {
                active.setValue(0);
                var focusAtZero = acstCopyValue(
                    acstPosition(cardZero).valueAtTime(0, false)
                );
                active.setValue(3);
                var focusAtThree = acstCopyValue(
                    acstPosition(cardThree).valueAtTime(0, false)
                );
                acstAssert(acstValuesEqual(focusAtZero, focusAtThree),
                    "Focus was " + acstValueText(focusAtZero) + " at card 0 and " +
                    acstValueText(focusAtThree) + " at card 3.");
                active.setValue(-997);
                var wrappedFocus = acstCopyValue(
                    acstPosition(cardThree).valueAtTime(0, false)
                );
                acstAssert(acstValuesEqual(focusAtThree, wrappedFocus),
                    "Wrapped focus was " + acstValueText(wrappedFocus) +
                    "; expected " + acstValueText(focusAtThree) + ".");
            } finally {
                active.setValue(0);
            }
        });

        acstTest("PATH-17", "Extreme 2D motion values remain finite", function() {
            var edgeActive = acstEffectValue(controller, "Active Card");
            var edgeAuto = acstEffectValue(controller, "Auto Move");
            var edgeDuration = acstEffectValue(controller, "Loop duration");
            var priorActive = edgeActive.value;
            var priorAuto = edgeAuto.value;
            var priorDuration = edgeDuration.value;
            try {
                edgeActive.setValue(-999999.5);
                edgeAuto.setValue(1);
                edgeDuration.setValue(0.01);
                for (var edgeIndex = 0; edgeIndex < cards.length; edgeIndex++) {
                    acstAssertExpression(acstPosition(cards[edgeIndex]), id, null, 0.25);
                    acstAssertExpression(acstScale(cards[edgeIndex]), id, null, 0.25);
                    acstAssertExpression(acstOpacity(cards[edgeIndex]), id, null, 0.25);
                }
            } finally {
                edgeDuration.setValue(priorDuration);
                edgeAuto.setValue(priorAuto);
                edgeActive.setValue(priorActive);
            }
        });

        acstTest("PATH-14", "Existing 2D settings are available to the CEP panel", function() {
            var settings = cepGetPathCarouselSettings("{\"instanceId\":\"" + id + "\"}");
            acstAssert(acstContains(settings, "\"shape\":\"circle\""), "Path shape was not reported.");
            acstAssert(acstContains(settings, "\"count\":4"), "Path card count was not reported.");
            acstAssert(acstContains(settings, "\"depth\":50"),
                "Path depth was not reported.");
            acstAssert(acstContains(settings, "\"depthEditable\":true"),
                "Editable Path depth was not reported.");
            acstAssert(acstContains(settings, "\"highlightActive\":true"), "Path highlight was not reported.");
        });

        acstTest("PATH-24", "Legacy depth controls map safely to one panel value", function() {
            var effects = controller.property("ADBE Effect Parade");
            var depthEffect = effects.property("Depth");
            var originalDepth = depthEffect.property(1).value;
            var backEffect = null;
            try {
                depthEffect.name = "Depth Strength";
                depthEffect.property(1).setValue(80);
                backEffect = effects.addProperty("ADBE Slider Control");
                backEffect.name = "Back Card Size";
                backEffect.property(1).setValue(25);

                var mapped = cepGetPathCarouselSettings(
                    "{\"instanceId\":\"" + id + "\"}"
                );
                acstAssert(acstContains(mapped, "\"depth\":60"),
                    "Legacy depth did not map to its effective value.");
                acstAssert(acstContains(mapped, "\"depthEditable\":true"),
                    "Static legacy depth was not editable.");

                updatePathCarousel({instanceId: id, depth: 40});
                acstAssert(acstEffectValue(
                    controller,
                    "Depth Strength"
                ).value === 100, "Legacy strength was not normalized.");
                acstAssert(acstEffectValue(
                    controller,
                    "Back Card Size"
                ).value === 60, "Legacy back size was not normalized.");

                var animatedBack = acstEffectValue(
                    controller,
                    "Back Card Size"
                );
                animatedBack.setValueAtTime(0, 60);
                animatedBack.setValueAtTime(1, 30);
                var animatedSettings = cepGetPathCarouselSettings(
                    "{\"instanceId\":\"" + id + "\"}"
                );
                var rejected = false;
                try {
                    updatePathCarousel({instanceId: id, depth: 10});
                } catch(animatedDepthError) {
                    rejected = true;
                }
                acstAssert(rejected,
                    "Panel Update accepted animated legacy depth.");
                acstAssert(acstContains(
                    animatedSettings,
                    "\"depthEditable\":false"
                ), "Animated legacy depth was not reported as read-only.");
            } finally {
                try {
                    var removableBack = effects.property("Back Card Size");
                    if (removableBack) removableBack.remove();
                } catch(removeBackError) {}
                try {
                    var restoredDepth = effects.property("Depth Strength");
                    if (restoredDepth) {
                        restoredDepth.name = "Depth";
                        restoredDepth.property(1).setValue(originalDepth);
                    }
                } catch(restoreDepthError) {}
            }
        });

        acstTest("PATH-07", "Path Start Position moves cards", function() {
            var before = acstCopyValue(acstPosition(cards[0]).valueAtTime(0, false));
            acstEffectValue(controller, "Path Start Position").setValue(90);
            var after = acstCopyValue(acstPosition(cards[0]).valueAtTime(0, false));
            acstAssert(acstValuesDiffer(before, after), "Start Position had no effect.");
        });

        acstTest("PATH-08", "Highlight changes the active card", function() {
            var active = acstEffectValue(controller, "Active Card");
            var highlight = acstEffectValue(controller, "Highlight Active Card");
            var focusedCard = acstFindPathCard(cards, 0);
            acstAssert(focusedCard !== null, "Focused card could not be resolved.");
            try {
                active.setValue(0);
                highlight.setValue(1);
                var highlighted = acstCopyValue(
                    acstScale(focusedCard).valueAtTime(0, false)
                );
                highlight.setValue(0);
                var normal = acstCopyValue(
                    acstScale(focusedCard).valueAtTime(0, false)
                );
                acstAssert(acstValuesDiffer(highlighted, normal),
                    "Highlighted Scale " + acstValueText(highlighted) +
                    " matched normal Scale " + acstValueText(normal) + ".");
            } finally {
                highlight.setValue(1);
            }
        });

        acstTest("PATH-09", "Path Update preserves animated controls", function() {
            var active = acstEffectValue(controller, "Active Card");
            var durationControl = acstEffectValue(
                controller,
                "Loop duration"
            );
            active.setValueAtTime(0, 0);
            active.setValueAtTime(1, 2);
            durationControl.setValueAtTime(0, 4);
            durationControl.setValueAtTime(1, 12);
            var update = acstMakePathOptions(id, name);
            update.depth = 30;
            update.startPosDeg = 180;
            updatePathCarousel(update);
            acstAssert(active.numKeys === 2, "Active Card keys were lost.");
            acstAssert(durationControl.numKeys === 2,
                "Animated Loop duration keys were lost.");
            acstAssert(durationControl.keyValue(1) === 4 &&
                durationControl.keyValue(2) === 12,
                "Animated Loop duration values changed.");
            acstAssert(acstEffectValue(controller, "Depth").value === 30,
                "Depth did not update.");
        });

        acstTest("PATH-21", "Path Update preserves expression-controlled controls", function() {
            var depthControl = acstEffectValue(controller, "Depth");
            var userControlExpression = "// User control\n65;";
            try {
                depthControl.expression = userControlExpression;
                var rejected = false;
                try {
                    updatePathCarousel({instanceId: id, depth: 5});
                } catch(updateError) {
                    rejected = true;
                }
                acstAssert(rejected,
                    "Update accepted expression-controlled Depth.");
                acstAssert(depthControl.expression === userControlExpression,
                    "Update replaced a user control expression.");
            } finally {
                depthControl.expression = "";
            }
        });

        acstTest("PATH-10", "Structural Path Update changes geometry and normalized depth", function() {
            var maskProp = pathLayer.property("ADBE Mask Parade").property(1).property("ADBE Mask Shape");
            var before = acstCopyValue(maskProp.value.vertices[0]);
            var update = acstMakePathOptions(id, name);
            update.shape = "oval";
            update.pathWidth = 900;
            update.pathHeight = 180;
            updatePathCarousel(update);
            var after = acstCopyValue(maskProp.value.vertices[0]);
            acstAssert(acstValuesDiffer(before, after), "Path Update reported success without changing geometry.");
            acstAssert(maskProp.value.vertices.length === 4, "Path Update did not create a smooth Oval geometry.");
            acstAssert(acstContains(acstScale(cards[0]).expression,
                "var depthRange = 90; // AC_PATH_DEPTH_RANGE"),
                "Oval Update did not normalize depth to its height.");
        });

        acstTest("PATH-11", "Sync Layer Stacking touches only owned cards", function() {
            var responseText = syncPathLayerStacking(id);
            acstAssert(acstContains(responseText, "4 layers"), "Unexpected Sync response.");
            acstAssert(
                (unrelated.index < unrelatedPeer.index) === unrelatedOrder,
                "Relative order of unrelated layers changed."
            );
            acstAssert(acstScale(unrelated).expression === unrelatedExpr, "Unrelated expression changed.");
        });

        acstTest("PATH-12", "Unrelated user expressions survive Create and Sync", function() {
            acstAssert(acstScale(unrelated).expression === unrelatedExpr, "User expression changed.");
        });

        acstTest("PATH-18", "Retired generated paths keep safe live controls", function() {
            var legacyShape = new Shape();
            legacyShape.closed = true;
            legacyShape.vertices = [[120, -20], [520, -20], [520, 380], [120, 380]];
            legacyShape.inTangents = [[0, 0], [0, 0], [0, 0], [0, 0]];
            legacyShape.outTangents = [[0, 0], [0, 0], [0, 0], [0, 0]];
            pathLayer.property("ADBE Mask Parade").property(1).property("ADBE Mask Shape").setValue(legacyShape);
            var settings = cepGetPathCarouselSettings("{\"instanceId\":\"" + id + "\"}");
            acstAssert(acstContains(settings, "\"shape\":\"legacy\""),
                "Retired geometry was exposed as a creatable shape.");
            updatePathCarousel({instanceId: id, depth: 33});
            acstAssert(acstEffectValue(controller, "Depth").value === 33,
                "A safe live-only Update failed for retired geometry.");
        });

        acstTest("PATH-20", "Structural Update protects animated path geometry", function() {
            var maskShape = pathLayer.property("ADBE Mask Parade")
                .property(1).property("ADBE Mask Shape");
            var originalDepth = acstEffectValue(
                controller,
                "Depth"
            ).value;
            var currentShape = maskShape.value;
            maskShape.setValueAtTime(0, currentShape);
            maskShape.setValueAtTime(1, currentShape);
            var threw = false;
            try {
                updatePathCarousel({
                    instanceId: id,
                    shape: "oval",
                    pathWidth: 700,
                    pathHeight: 260,
                    depth: 12
                });
            } catch (err) {
                threw = true;
            }
            acstAssert(threw, "Structural Update accepted animated geometry.");
            acstAssert(maskShape.numKeys === 2,
                "Structural Update changed the path keys.");
            acstAssert(acstEffectValue(controller, "Depth").value ===
                originalDepth, "A rejected structural Update changed controls.");
        });
    }

    function acstTestPathMissingHelpersFallback(comp) {
        var id = acstSessionId + "_path_fallback";
        var name = "2D Safe Fallback";
        var cards = acstAddCards(comp, "2D Fallback Card", 4, 2);
        acstSetSelected(comp, cards);
        buildPathCarousel(acstMakePathOptions(id, name));
        var controller = acstFindController(comp, id);
        var pathLayer = acFindGeneratedLayer(comp, id, "Path");

        controller.remove();
        acstTest("PATH-22", "Deleted 2D controls fall back without expression errors", function() {
            for (var i = 0; i < cards.length; i++) {
                acstPosition(cards[i]).valueAtTime(0.25, false);
                acstAssert(!acstPosition(cards[i]).expressionError,
                    "A missing controls layer caused a Position error.");
                acstScale(cards[i]).valueAtTime(0.25, false);
                acstAssert(!acstScale(cards[i]).expressionError,
                    "A missing controls layer caused a Scale error.");
            }
        });

        pathLayer.remove();
        acstTest("PATH-23", "Deleted 2D path falls back without expression errors", function() {
            for (var i = 0; i < cards.length; i++) {
                acstPosition(cards[i]).valueAtTime(0.25, false);
                acstAssert(!acstPosition(cards[i]).expressionError,
                    "A missing path layer caused a Position error.");
                acstOpacity(cards[i]).valueAtTime(0.25, false);
                acstAssert(!acstOpacity(cards[i]).expressionError,
                    "A missing path layer caused an Opacity error.");
            }
        });
    }

    function acstTestGeneratedPathShapes(comp) {
        var configs = [
            {id: "circle_small", shape: "circle", width: 220, height: 350, vertices: 4},
            {id: "circle_large", shape: "circle", width: 1600, height: 350, vertices: 4},
            {id: "oval_flat", shape: "oval", width: 1400, height: 180, vertices: 4},
            {id: "oval_tall", shape: "oval", width: 300, height: 1000, vertices: 4}
        ];

        for (var s = 0; s < configs.length; s++) {
            var config = configs[s];
            var id = acstSessionId + "_shape_" + config.id;
            var name = "Shape " + config.id;
            var cards = acstAddCards(comp, "Shape " + config.id + " Card", 4, 2 + s * 2);
            acstSetSelected(comp, cards);
            var options = acstMakePathOptions(id, name);
            options.shape = config.shape;
            options.pathWidth = config.width;
            options.pathHeight = config.height;
            buildPathCarousel(options);
            var pathLayer = acstFindLayerByName(comp, acGetPathName(id, name));
            var maskShape = pathLayer.property("ADBE Mask Parade").property(1).property("ADBE Mask Shape").value;

            acstTest(
                "2D-SHAPE-0" + (s + 1),
                config.id + " creates valid geometry and expressions",
                (function(expected, actual, testCards, testId) {
                    return function() {
                        acstAssert(actual.vertices.length === expected, "Unexpected vertex count.");
                        for (var i = 0; i < testCards.length; i++) {
                            acstAssert(!testCards[i].threeDLayer, "A generated-path card became 3D.");
                            acstAssertExpression(acstPosition(testCards[i]), testId, null, 0.25);
                            acstAssertExpression(acstScale(testCards[i]), testId, null, 0.25);
                            acstAssertExpression(acstRotation(testCards[i]), testId, null, 0.25);
                            acstAssertExpression(acstOpacity(testCards[i]), testId, null, 0.25);
                        }
                    };
                })(config.vertices, maskShape, cards, id)
            );
        }
    }

    function acstTestPath3DPolicy(comp) {
        var cards = acstAddCards(comp, "3D Path Card", 4, 4);
        for (var cardIndex = 0; cardIndex < cards.length; cardIndex++) {
            cards[cardIndex].threeDLayer = true;
            acstPosition(cards[cardIndex]).setValue([
                180 + cardIndex * 60,
                150 + cardIndex * 20,
                20 - cardIndex * 10
            ]);
        }
        acstSetSelected(comp, cards);
        var id = acstSessionId + "_path3d";
        var threw = false;
        try {
            buildPathCarousel(acstMakePathOptions(id, "Path 3D Policy"));
        } catch (err) {
            threw = true;
        }

        acstTest("PATH-13", "2D mode rejects unsupported spatial cards before mutation", function() {
            if (threw) {
                acstAssert(
                    acstCountOwnedExpressions(comp, id) === 0,
                    "Rejected 3D cards were partially rigged."
                );
                acstAssert(acstFindController(comp, id) === null, "Rejected cards left a controller.");
            } else {
                for (var i = 0; i < cards.length; i++) {
                    acstAssertExpression(acstPosition(cards[i]), id, 3, 0);
                    acstAssertExpression(acstScale(cards[i]), id, 3, 0);
                }
            }
        });
    }

    function acstTestParentedCards(comp) {
        var parent3D = comp.layers.addNull();
        parent3D.name = "Rotated Nonuniform 3D Parent";
        parent3D.threeDLayer = true;
        acstPosition(parent3D).setValue([320, 180, 0]);
        acstScale(parent3D).setValue([160, 70, 120]);
        acstYRotation(parent3D).setValue(35);

        var cards3D = acstAddCards(comp, "Parented 3D Card", 4, 3);
        for (var i = 0; i < cards3D.length; i++) {
            cards3D[i].threeDLayer = true;
            cards3D[i].parent = parent3D;
        }
        acstSetSelected(comp, cards3D);
        var id3D = acstSessionId + "_parent3d";
        build3DCarousel(acstMake3DOptions(id3D, "Parented 3D"));

        acstTest("PARENT-01", "3D expressions evaluate under a transformed parent", function() {
            for (var c = 0; c < cards3D.length; c++) {
                acstAssertExpression(acstPosition(cards3D[c]), id3D, 3, 0.25);
            }
        });

        var parent2D = comp.layers.addNull();
        parent2D.name = "Rotated Nonuniform 2D Parent";
        acstPosition(parent2D).setValue([320, 180]);
        acstScale(parent2D).setValue([150, 65]);
        acstRotation(parent2D).setValue(30);

        var cards2D = acstAddCards(comp, "Parented Path Card", 4, 7);
        for (var p = 0; p < cards2D.length; p++) cards2D[p].parent = parent2D;
        acstSetSelected(comp, cards2D);
        var idPath = acstSessionId + "_parentPath";
        buildPathCarousel(acstMakePathOptions(idPath, "Parented Path"));

        acstTest("PARENT-02", "Path expressions evaluate under a transformed parent", function() {
            for (var c = 0; c < cards2D.length; c++) {
                acstAssert(!cards2D[c].threeDLayer, "A parented Path card became 3D.");
                acstAssertExpression(acstPosition(cards2D[c]), idPath, null, 0.25);
                acstAssertExpression(acstScale(cards2D[c]), idPath, null, 0.25);
            }
        });
    }

    function acstTestCustomPath(comp) {
        var id = acstSessionId + "_custom";
        var name = "Custom Path";
        var cards = acstAddCards(comp, "Custom Card", 4, 6);
        var sourceName = "Mask, Source \"A\" \u00C1";
        var source = acstAddCard(comp, sourceName, 320, 180, 11);
        source.comment = "User mask source";
        acstAddMask(source);
        acstSetSelected(comp, cards);
        var options = acstMakePathOptions(id, name);
        options.shape = "custom";
        options.customLayerName = sourceName;
        options.customLayerIndex = source.index;
        options.customMaskIndex = 1;
        options.customMaskName = source.property("ADBE Mask Parade").property(1).name;
        buildPathCarousel(options);

        acstTest("CUSTOM-01", "Custom mask expressions evaluate", function() {
            for (var i = 0; i < cards.length; i++) {
                acstAssert(!cards[i].threeDLayer, "A Custom Path card became 3D.");
                acstAssertExpression(acstPosition(cards[i]), id, null, 0.25);
            }
        });

        acstTest("CUSTOM-02", "Custom mode does not generate a path solid", function() {
            acstAssert(
                acstFindLayerByName(comp, acGetPathName(id, name)) === null,
                "A generated path was created for Custom mode."
            );
        });

        acstTest("CUSTOM-03", "Special mask-source names survive expression transport", function() {
            acstAssert(!acstPosition(cards[0]).expressionError, "Special name broke the expression.");
            var controller = acstFindController(comp, id);
            acstAssert(
                acstEffectValue(controller, "Custom path source").value ===
                    source.index,
                "The exact source layer reference changed."
            );
            acstAssert(
                acstContains(
                    acstPosition(cards[0]).expression,
                    "ctrl.effect(\"Custom path source\")"
                ),
                "The expression does not use the exact Layer Control reference."
            );
            acstAssert(source.name === sourceName,
                "The special source name was modified.");
        });

        acstTest("CUSTOM-04", "Existing Custom-mask settings are available to the CEP panel", function() {
            var settings = cepGetPathCarouselSettings("{\"instanceId\":\"" + id + "\"}");
            acstAssert(acstContains(settings, "\"shape\":\"custom\""), "Custom shape was not reported.");
            acstAssert(acstContains(settings, "\"count\":4"), "Custom card count was not reported.");
        });

        acstTest("CUSTOM-06", "Cards follow transformed Custom-mask sources", function() {
            var trackedCard = acstFindPathCard(cards, 0);
            var before = acstCopyValue(acstPosition(trackedCard).valueAtTime(0, false));
            acstPosition(source).setValue([410, 230]);
            acstScale(source).setValue([140, 65]);
            acstRotation(source).setValue(27);
            var after = acstCopyValue(acstPosition(trackedCard).valueAtTime(0, false));
            acstAssert(acstValuesDiffer(before, after),
                "Moving, scaling, and rotating the mask source did not move cards.");
            acstAssertExpression(acstPosition(trackedCard), id, null, 0.25);
        });

        acRemoveCarouselInstance(id);

        acstTest("CUSTOM-05", "Remove preserves the user's custom mask source", function() {
            acstAssert(acstFindLayerByName(comp, sourceName) === source, "Custom source was deleted.");
            acstAssert(source.comment === "User mask source", "Custom source metadata changed.");
            acstAssert(source.property("ADBE Mask Parade").numProperties === 1, "User mask was removed.");
        });
    }

    function acstTestDuplicateInstances(comp) {
        var sharedName = "Duplicate Name";
        var idA = acstSessionId + "_dupA";
        var idB = acstSessionId + "_dupB";
        var cardsA = acstAddCards(comp, "Duplicate A", 4, 2);
        var cardsB = acstAddCards(comp, "Duplicate B", 4, 7);

        acstSetSelected(comp, cardsA);
        build3DCarousel(acstMake3DOptions(idA, sharedName));
        acstSetSelected(comp, cardsB);
        build3DCarousel(acstMake3DOptions(idB, sharedName));

        var controllerA = acstFindController(comp, idA);
        var controllerB = acstFindController(comp, idB);

        acstTest("MULTI-01", "Duplicate display names keep distinct IDs", function() {
            acstAssert(controllerA && controllerB, "Both controllers were not discovered.");
            acstAssert(controllerA !== controllerB, "Instances resolved to one controller.");
            var found = acFindManagedCarousels(comp);
            acstAssert(found.length === 2, "Expected two managed carousels.");
        });

        acstTest("MULTI-02", "Duplicate names do not create ambiguous expression references", function() {
            acstEffectValue(controllerA, "Progress").setValue(0);
            acstEffectValue(controllerB, "Progress").setValue(0);
            var before = acstCopyValue(acstPosition(cardsA[0]).valueAtTime(0, false));
            acstEffectValue(controllerA, "Progress").setValue(1);
            var after = acstCopyValue(acstPosition(cardsA[0]).valueAtTime(0, false));
            acstAssert(acstValuesDiffer(before, after), "Instance A cards resolve to another same-named controller.");
        });

        acstTest("MULTI-03", "Update changes only the requested instance", function() {
            var beforeB = acstEffectValue(controllerB, "Size").value;
            var updateA = acstMake3DOptions(idA, sharedName);
            updateA.size = 777;
            updateA.radius = 777;
            update3DCarousel(updateA);
            acstAssert(acstEffectValue(controllerA, "Size").value === 777, "Instance A did not update.");
            acstAssert(acstEffectValue(controllerB, "Size").value === beforeB, "Instance B changed.");
        });

        acRemoveCarouselInstance(idA);

        acstTest("MULTI-04", "Remove deletes only the requested duplicate-name instance", function() {
            acstAssert(acstFindController(comp, idA) === null, "Instance A controller remains.");
            acstAssert(acstFindController(comp, idB) !== null, "Instance B controller was deleted.");
            acstAssert(acstCountOwnedExpressions(comp, idB) > 0, "Instance B expressions were removed.");
            acstAssert(acstCountOwnedExpressions(comp, idA) === 0, "Instance A expressions remain.");
        });
    }

    function acstTestPathRemoval(comp) {
        var id = acstSessionId + "_remove";
        var name = "Removal";
        var cards = acstAddCards(comp, "Remove Card", 4, 3);
        var originalLabels = [cards[0].label, cards[1].label, cards[2].label, cards[3].label];
        cards[0].comment = "Keep comment";
        var unrelated = acstAddCard(comp, "Remove Unrelated", 520, 300, 13);
        var userExpression = "// User mentions AutoCarousel:v2:id=" + id + "\nvalue;";
        acstOpacity(unrelated).expression = userExpression;
        acstSetSelected(comp, cards);
        buildPathCarousel(acstMakePathOptions(id, name));

        acRemoveCarouselInstance(id);

        acstTest("REMOVE-01", "Remove clears exact owned expressions", function() {
            acstAssert(acstCountOwnedExpressions(comp, id) === 0, "Owned expressions remain.");
        });

        acstTest("REMOVE-02", "Remove deletes generated helpers", function() {
            acstAssert(acstFindController(comp, id) === null, "Controller remains.");
            acstAssert(acstFindLayerByName(comp, acGetPathName(id, name)) === null, "Generated path remains.");
        });

        acstTest("REMOVE-03", "Remove restores original labels and comments", function() {
            for (var i = 0; i < cards.length; i++) {
                acstAssert(cards[i].label === originalLabels[i], "Original label was not restored.");
                acstAssert(!acstContains(cards[i].comment, "AC_ORIG_LABEL="), "Label metadata remains.");
            }
            acstAssert(acstContains(cards[0].comment, "Keep comment"), "User comment was lost.");
        });

        acstTest("REMOVE-04", "Remove ignores ownership lookalikes", function() {
            acstAssert(acstOpacity(unrelated).expression === userExpression, "User lookalike expression changed.");
        });
    }

    function acstTestHelperUserContent(comp) {
        var id = acstSessionId + "_helperContent";
        var name = "Helper Content";
        var cards = acstAddCards(comp, "Helper Card", 4, 3);
        acstSetSelected(comp, cards);
        buildPathCarousel(acstMakePathOptions(id, name));
        var pathLayer = acstFindLayerByName(comp, acGetPathName(id, name));
        var controller = acstFindController(comp, id);
        var animatedDepth = acstEffectValue(
            controller,
            "Depth"
        );
        animatedDepth.setValueAtTime(0, 20);
        animatedDepth.setValueAtTime(1, 40);
        var animatedControlIsUserContent = acHelperHasUserContent(
            controller,
            id
        );
        var userEffect = pathLayer.property("ADBE Effect Parade")
            .addProperty("ADBE Slider Control");
        userEffect.name = "Progress";
        userEffect.property(1).setValue(27);
        var duplicateControl = controller.property("ADBE Effect Parade")
            .addProperty("ADBE Slider Control");
        duplicateControl.name = "Active Card";
        duplicateControl.property(1).setValue(41);
        var depthBefore = acstEffectValue(
            controller,
            "Depth"
        ).value;
        var duplicateUpdateRejected = false;
        try {
            updatePathCarousel({instanceId: id, depth: 73});
        } catch(updateError) {
            duplicateUpdateRejected = true;
        }
        var depthAfter = acstEffectValue(
            controller,
            "Depth"
        ).value;
        var duplicateController = controller.duplicate();
        var response = acRemoveCarouselInstance(id);

        acstTest("SAFE-HELPER-01", "Remove preserves helpers with user effects", function() {
            var keptPath = acstFindLayerByName(
                comp,
                acGetPathName(id, name)
            );
            acstAssert(keptPath === pathLayer,
                "A generated helper containing a user effect was deleted.");
            acstAssert(acstEffectValue(keptPath, "Progress").value === 27,
                "The user effect on the retained helper changed.");
            acstAssert(acstContains(response, "normal layer"),
                "Remove did not explain why the helper remained.");
        });

        acstTest("SAFE-HELPER-02", "Retained helpers are detached from the rig", function() {
            acstAssert(!acCommentValue(pathLayer.comment, "AC_ID"),
                "Retained helper still has carousel ownership metadata.");
            acstAssert(acstCountOwnedExpressions(comp, id) === 0,
                "Owned card expressions remain after helper preservation.");
        });

        acstTest("SAFE-HELPER-03", "Duplicate generated control names preserve helpers", function() {
            var keptController = null;
            try {
                if (controller.containingComp === comp) keptController = controller;
            } catch(controllerError) {}
            acstAssert(keptController,
                "A helper with a duplicate control name was deleted.");
            var effects = keptController.property("ADBE Effect Parade");
            var matches = 0;
            var userValueFound = false;
            for (var i = 1; i <= effects.numProperties; i++) {
                var effect = effects.property(i);
                if (effect.name === "Active Card") {
                    matches++;
                    if (Math.abs(effect.property(1).value - 41) < 0.001) {
                        userValueFound = true;
                    }
                }
            }
            acstAssert(matches === 2 && userValueFound,
                "Remove guessed between duplicate Active Card controls.");
            acstAssert(!acCommentValue(keptController.comment, "AC_ID"),
                "Retained controller still has carousel ownership metadata.");
        });

        acstTest("SAFE-HELPER-04", "Update rejects duplicate control names atomically", function() {
            acstAssert(duplicateUpdateRejected,
                "Update accepted duplicate managed control names.");
            acstAssert(Math.abs(depthAfter - depthBefore) < 0.001,
                "Rejected duplicate-control Update changed another control.");
        });

        acstTest("SAFE-HELPER-05", "Remove detaches duplicate owned controllers", function() {
            var originalStillExists = false;
            var duplicateStillExists = false;
            try { originalStillExists = controller.containingComp === comp; }
            catch(originalError) {}
            try {
                duplicateStillExists = duplicateController.containingComp === comp;
            } catch(duplicateError) {}
            acstAssert(originalStillExists && duplicateStillExists,
                "Remove deleted one of the ambiguous controller copies.");
            acstAssert(!acCommentValue(controller.comment, "AC_ID") &&
                !acCommentValue(duplicateController.comment, "AC_ID"),
                "An ambiguous controller copy still has ownership metadata.");
        });

        acstTest("SAFE-HELPER-06", "Helper control animation is preserved as user content", function() {
            acstAssert(animatedControlIsUserContent,
                "Animation on a generated control was not protected.");
            var keptAnimatedDepth = acstEffectValue(controller, "Depth");
            acstAssert(keptAnimatedDepth.numKeys === 2,
                "Remove deleted animation from a generated control.");
        });
    }

    function acstTestStaticBake(comp) {
        var id = acstSessionId + "_static";
        var name = "Static Bake";
        var cards = acstAddCards(comp, "Static Card", 4, 2);
        var labels = [cards[0].label, cards[1].label, cards[2].label, cards[3].label];
        acstSetSelected(comp, cards);
        var options = acstMake3DOptions(id, name);
        options.autoMove = false;
        build3DCarousel(options);
        var response = acBakeCarouselInstance(id);

        acstTest("BAKE-01", "Static Bake reports static values", function() {
            acstAssert(acstContains(response, "static values"), "Unexpected response: " + response);
        });

        acstTest("BAKE-02", "Static Bake removes expressions without redundant keys", function() {
            for (var i = 0; i < cards.length; i++) {
                acstAssert(!acstPosition(cards[i]).expression, "Position expression remains.");
                acstAssert(acstPosition(cards[i]).numKeys === 0, "Static Position has redundant frame keys.");
            }
        });

        acstTest("BAKE-03", "Static Bake restores original labels", function() {
            for (var i = 0; i < cards.length; i++) {
                acstAssert(cards[i].label === labels[i], "Original label was not restored.");
            }
        });

        acstTest("BAKE-04", "Static Bake removes live controls", function() {
            acstAssert(acstFindController(comp, id) === null,
                "Baked controller remains managed.");
            var startValue = acstCopyValue(
                acstPosition(cards[0]).valueAtTime(comp.workAreaStart, false)
            );
            var endValue = acstCopyValue(
                acstPosition(cards[0]).valueAtTime(
                    comp.workAreaStart + comp.workAreaDuration,
                    false
                )
            );
            acstAssert(acstValuesEqual(startValue, endValue),
                "Static baked result changes over the work area.");
        });

        acstTest("BAKE-05", "A second Bake fails safely", function() {
            var threw = false;
            try {
                acBakeCarouselInstance(id);
            } catch (err) {
                threw = true;
            }
            acstAssert(threw, "Second Bake falsely reported success.");
        });
    }

    function acstTestRepairAndFreeze(comp) {
        var repairId = acstSessionId + "_repair";
        var repairName = "Repair Lifecycle";
        var repairCards = acstAddCards(comp, "Repair Card", 4, 2);
        acstSetSelected(comp, repairCards);
        buildPathCarousel(acstMakePathOptions(repairId, repairName));
        var repairController = acstFindController(comp, repairId);
        var markerName = acMarkerName(AC_CONTROLLER_MARKER_PREFIX, repairId);
        var markerEffect = repairController.property("ADBE Effect Parade").property(markerName);
        markerEffect.remove();
        var beforeHealth = acGetActiveInstanceInfo(comp, repairId);
        var repairResponse = acRepairCarouselInstance(repairId);
        var afterHealth = acGetActiveInstanceInfo(comp, repairId);

        acstTest("REPAIR-01", "Missing owned markers are classified as repairable", function() {
            acstAssert(beforeHealth && beforeHealth.health === "repairable" &&
                beforeHealth.canRepair, "The damaged rig was not offered for safe Repair.");
        });
        acstTest("REPAIR-02", "Repair restores the exact missing owned marker", function() {
            acstAssert(acstContains(repairResponse, "Repaired carousel"),
                "Repair did not report success.");
            acstAssert(acLayerHasMarker(repairController, markerName),
                "Repair did not restore the controller marker.");
        });
        acstTest("REPAIR-03", "A repaired rig returns to healthy state", function() {
            acstAssert(afterHealth && afterHealth.health === "healthy",
                "Repair did not restore healthy discovery.");
        });
        acRemoveCarouselInstance(repairId);

        var freezeId = acstSessionId + "_freeze";
        var freezeName = "Freeze Lifecycle";
        var freezeCards = acstAddCards(comp, "Freeze Card", 4, 6);
        acstSetSelected(comp, freezeCards);
        var freezeOptions = acstMakePathOptions(freezeId, freezeName);
        freezeOptions.autoMove = true;
        freezeOptions.loopDuration = 4;
        buildPathCarousel(freezeOptions);
        comp.time = 0.75;
        var capturedFreezeTime = comp.time;
        var expected = acstCopyValue(
            acstPosition(freezeCards[0]).valueAtTime(comp.time, false)
        );
        var freezeResponse = acFreezeCarouselInstance(freezeId);
        var actual = acstCopyValue(acstPosition(freezeCards[0]).value);

        acstTest("FREEZE-01", "Freeze reports the captured playhead time", function() {
            acstAssert(acstContains(
                    freezeResponse,
                    capturedFreezeTime.toFixed(3) + " seconds"
                ),
                "Freeze did not identify the captured time.");
        });
        acstTest("FREEZE-02", "Freeze preserves the evaluated visual value", function() {
            acstAssert(acstValuesEqual(expected, actual, 0.01),
                "Freeze changed the card position at the playhead.");
        });
        acstTest("FREEZE-03", "Freeze removes only live rig behavior", function() {
            acstAssert(!acstPosition(freezeCards[0]).expression,
                "Freeze left an owned Position expression.");
            acstAssert(acstPosition(freezeCards[0]).numKeys === 0,
                "Freeze wrote redundant keys.");
            acstAssert(acstFindController(comp, freezeId) === null,
                "Freeze left a managed controller.");
        });
    }

    function acstTestAnimatedBake(comp) {
        var id = acstSessionId + "_animated";
        var name = "Animated Bake";
        var cards = acstAddCards(comp, "Animated Card", 4, 4);
        acstSetSelected(comp, cards);
        var options = acstMakePathOptions(id, name);
        options.autoMove = true;
        options.speed = 0.25;
        options.highlightActive = false;
        buildPathCarousel(options);
        var sampleTimes = [];
        var expectedPositions = [];
        var sampleTime = comp.workAreaStart;
        var bakeEnd = comp.workAreaStart + comp.workAreaDuration;
        while (sampleTime <= bakeEnd + 0.0001) {
            sampleTimes.push(sampleTime);
            sampleTime += comp.frameDuration;
        }
        var outsideTime = 1.6;
        var outsideValue = acstCopyValue(
            acstPosition(cards[0]).valueAtTime(outsideTime, false)
        );
        acstPosition(cards[0]).setValueAtTime(outsideTime, outsideValue);
        for (var expectedCardIndex = 0;
                expectedCardIndex < cards.length;
                expectedCardIndex++) {
            var cardSamples = [];
            for (var expectedTimeIndex = 0;
                    expectedTimeIndex < sampleTimes.length;
                    expectedTimeIndex++) {
                cardSamples.push(acstCopyValue(
                    acstPosition(cards[expectedCardIndex]).valueAtTime(
                        sampleTimes[expectedTimeIndex],
                        false
                    )
                ));
            }
            expectedPositions.push(cardSamples);
        }
        var unrelated = acstAddCard(comp, "Bake Unrelated", 500, 320, 12);
        var lookalike = "// User\nvalue; // AutoCarousel:v2:id=" + id;
        acstPosition(unrelated).expression = lookalike;

        var response = acBakeCarouselInstance(id);
        var endTime = comp.workAreaStart + comp.workAreaDuration;

        acstTest("BAKE-06", "Animated Bake reports keyframes", function() {
            acstAssert(acstContains(response, "keyframes"), "Unexpected response: " + response);
        });

        acstTest("BAKE-07", "Animated Bake samples the work area", function() {
            for (var i = 0; i < cards.length; i++) {
                acstAssert(!acstPosition(cards[i]).expression, "Position expression remains.");
                acstAssert(acstPosition(cards[i]).numKeys > 1, "Animated Position lacks sampled keys.");
                acstAssert(acstHasKeyAt(acstPosition(cards[i]), comp.workAreaStart), "Start frame is missing.");
                acstAssert(acstHasKeyAt(acstPosition(cards[i]), endTime), "End frame is missing.");
            }
        });

        acstTest("BAKE-08", "Animated Bake copies all Position components", function() {
            for (var i = 0; i < cards.length; i++) {
                acstAssert(!cards[i].threeDLayer, "A baked Path card became 3D.");
                for (var k = 1; k <= acstPosition(cards[i]).numKeys; k++) {
                    acstAssert(
                        acstPosition(cards[i]).keyValue(k).length >= 2,
                        "A baked Position key lost a component."
                    );
                }
            }
        });

        acstTest("BAKE-09", "Bake preserves user keys outside the work area", function() {
            acstAssert(acstHasKeyAt(acstPosition(cards[0]), outsideTime), "Outside key was lost.");
        });

        acstTest("BAKE-10", "Bake ignores a non-prefix ownership lookalike", function() {
            acstAssert(acstPosition(unrelated).expression === lookalike, "User expression was baked.");
        });

        acstTest("BAKE-12", "Bake avoids redundant static keys while preserving sampled motion", function() {
            for (var cardIndex = 0; cardIndex < cards.length; cardIndex++) {
                var position = acstPosition(cards[cardIndex]);
                acstAssert(acstOpacity(cards[cardIndex]).numKeys === 0,
                    "A static Opacity property received redundant keys.");
                for (var timeIndex = 0;
                        timeIndex < sampleTimes.length;
                        timeIndex++) {
                    var actual = acstCopyValue(position.valueAtTime(
                        sampleTimes[timeIndex],
                        false
                    ));
                    acstAssert(
                        acstValuesEqual(
                            actual,
                            expectedPositions[cardIndex][timeIndex],
                            AC_BAKE_POSITION_TOLERANCE + 0.05
                        ),
                        "Reduced Position drifted at a sampled frame."
                    );
                }
            }
            acstAssert(acstFindController(comp, id) === null,
                "Animated Bake left live controls behind.");
        });
    }

    function acstTestBakeConflict(comp) {
        var id = acstSessionId + "_bake_conflict";
        var cards = acstAddCards(comp, "Bake Conflict Card", 4, 6);
        var position = acstPosition(cards[0]);
        var userTime = comp.workAreaStart + comp.frameDuration * 2;
        position.setValueAtTime(userTime, acstCopyValue(position.value));
        acstSetSelected(comp, cards);
        buildPathCarousel(acstMakePathOptions(id, "Bake Conflict"));
        var expressionBefore = position.expression;
        var keyCountBefore = position.numKeys;
        var threw = false;
        try { acBakeCarouselInstance(id); }
        catch(bakeError) { threw = true; }

        acstTest("BAKE-13", "Bake refuses user keys in the work area atomically", function() {
            acstAssert(threw, "Bake overwrote a user key in the work area.");
            acstAssert(position.numKeys === keyCountBefore,
                "Rejected Bake changed the user key count.");
            acstAssert(position.expression === expressionBefore,
                "Rejected Bake changed the live expression.");
            acstAssert(acstFindController(comp, id) !== null,
                "Rejected Bake removed the controller.");
        });
    }

    function acstTestStaticBoundaryBake(comp) {
        var id = acstSessionId + "_boundary";
        var cards = acstAddCards(comp, "Boundary Card", 4, 5);
        var pos = acstPosition(cards[0]);
        var sameValue = acstCopyValue(pos.value);
        pos.setValueAtTime(0, sameValue);
        pos.setValueAtTime(1.6, sameValue);
        acstSetSelected(comp, cards);
        var options = acstMake3DOptions(id, "Boundary Bake");
        options.autoMove = false;
        build3DCarousel(options);

        var threw = false;
        try {
            acBakeCarouselInstance(id);
        } catch (err) {
            threw = true;
        }

        acstTest("BAKE-11", "Static Bake preserves adjacent user animation", function() {
            acstAssert(!threw, "Static Bake failed when adjacent keys existed.");
            acstAssert(acstHasKeyAt(pos, 0), "Key before the bake range was lost.");
            acstAssert(acstHasKeyAt(pos, 1.6), "Key after the bake range was lost.");
        });
    }

    function acstTestDamagedRemoval(comp) {
        var id = acstSessionId + "_damaged";
        var name = "Damaged";
        var cards = acstAddCards(comp, "Damaged Card", 4, 2);
        var labels = [cards[0].label, cards[1].label, cards[2].label, cards[3].label];
        acstSetSelected(comp, cards);
        build3DCarousel(acstMake3DOptions(id, name));
        var controller = acstFindController(comp, id);
        controller.remove();

        var threw = false;
        try {
            acRemoveCarouselInstance(id);
        } catch (err) {
            threw = true;
        }

        acstTest("DAMAGE-01", "Remove survives a deleted controller", function() {
            acstAssert(!threw, "Remove threw after controller deletion.");
            acstAssert(acstCountOwnedExpressions(comp, id) === 0, "Owned expressions remain.");
        });

        acstTest("DAMAGE-02", "Remove finds an owned camera without the controller", function() {
            acstAssert(
                acstFindLayerByName(comp, acGetCameraName(id, name)) === null,
                "Orphan camera remains."
            );
        });

        acstTest("DAMAGE-03", "Damaged removal restores labels", function() {
            for (var i = 0; i < cards.length; i++) {
                acstAssert(cards[i].label === labels[i], "Original label was not restored.");
                acstAssert(!cards[i].threeDLayer, "Original 2D layer state was not restored.");
            }
        });
    }

    function acstTestLegacyDiscovery(comp) {
        var legacy = comp.layers.addNull();
        legacy.name = "Carousel Controller [Legacy Fixture]";
        legacy.threeDLayer = true;
        var legacyEffects = legacy.property("ADBE Effect Parade");
        var legacyActive = legacyEffects.addProperty("ADBE Slider Control");
        legacyActive.name = "Active Card";
        var legacyAuto = legacyEffects.addProperty("ADBE Checkbox Control");
        legacyAuto.name = "Auto Move";
        var legacyRadius = legacyEffects.addProperty("ADBE Slider Control");
        legacyRadius.name = "Carousel Radius";
        var found = acFindManagedCarousels(comp);

        acstTest("LEGACY-01", "Legacy controller naming is detected", function() {
            acstAssert(found.length === 1, "Legacy controller was not discovered.");
            acstAssert(found[0].id === "legacy_Legacy Fixture", "Unexpected legacy ID.");
            acstAssert(found[0].mode === "3D", "Legacy mode was not inferred.");
        });

        acstSkip(
            "LEGACY-02",
            "Full pre-v2 Update/Bake/Remove compatibility",
            "Requires a real pre-v2 project fixture and remains a manual test."
        );
    }

    function acstTest2DSharedHelpers() {
        acstCurrentFixture = "2D shared helpers";

        acstTest("2D-SHARED-01", "2D expression ownership is instance-specific", function() {
            var expression = acBuildPathTagPrefix("ac_path_one") + "\nvalue;";
            acstAssert(acIsOwnedExpression(expression, "ac_path_one"), "2D owner was not detected.");
            acstAssert(!acIsOwnedExpression(expression, "ac_path_two"),
                "A different 2D instance matched the expression.");
        });

        acstTest("2D-SHARED-02", "Circle geometry uses the requested size", function() {
            var shape = acBuildPathShape("circle", 320, 180, 800, 200);
            acstAssert(shape.vertices.length === 4, "Circle vertex count changed.");
            acstAssert(acstValuesEqual(shape.vertices[0], [320, -220]),
                "Circle size or center is incorrect.");
        });

        acstTest("2D-SHARED-03", "Oval geometry uses independent width and height", function() {
            var shape = acBuildPathShape("oval", 320, 180, 900, 240);
            acstAssert(shape.vertices.length === 4, "Oval vertex count changed.");
            acstAssert(Math.abs(shape.vertices[0][0] - 320) < 0.001 &&
                Math.abs(shape.vertices[0][1] - 60) < 0.001,
                "Oval height is incorrect.");
            acstAssert(Math.abs(shape.vertices[1][0] - 770) < 0.001 &&
                Math.abs(shape.vertices[1][1] - 180) < 0.001,
                "Oval width is incorrect.");
            acstAssert(Math.abs(shape.outTangents[0][0] - 248.52813741) < 0.001,
                "Oval tangent is not a smooth ellipse.");
        });

        acstTest("2D-SHARED-04", "Depth normalization follows Circle and Oval dimensions", function() {
            acstAssert(acPathDepthRange("circle", 800, 200) === 400,
                "Circle depth range did not follow Size.");
            acstAssert(acPathDepthRange("oval", 800, 200) === 100,
                "Oval depth range did not follow Height.");
            acstAssert(acPathDepthRange("custom", 800, 200) === 500,
                "Custom-mask compatibility depth changed.");
        });

        acstTest("2D-SHARED-05", "Retired generated shapes cannot be built", function() {
            var threw = false;
            try { acBuildPathShape("square", 320, 180, 800, 200); }
            catch (err) { threw = true; }
            acstAssert(threw, "A retired generated shape was still accepted.");
        });

        acstTest("2D-SHARED-06", "Depth-range expression updates are ownership-neutral", function() {
            var original = "var depthRange = 300; // AC_PATH_DEPTH_RANGE\nvalue;";
            var updated = acReplacePathDepthRange(original, 75);
            acstAssert(acstContains(updated, "var depthRange = 75; // AC_PATH_DEPTH_RANGE"),
                "Depth range marker did not update.");
            acstAssert(acReplacePathDepthRange("value;", 75) === "value;",
                "An unmarked expression was changed.");
        });

        acstTest("2D-SHARED-07", "Current metadata preserves adversarial user-facing values", function() {
            var name = "2D; | % \"Name\" \u00C1rv\u00EDzt\u0171r\u0151";
            var token = acBuildManagedComment(
                "ac_2d_meta",
                "Path",
                name,
                "Controller",
                {pathKind: "custom", maskName: "Mask; | 2"}
            );
            var metadata = acReadMetadata("Before " + token + " After");
            acstAssert(metadata.valid && metadata.data.name === name,
                "Encoded metadata changed the carousel name.");
            acstAssert(acRemoveMetadata(
                "Before " + token + " After",
                "ac_2d_meta"
            ) === "Before After", "Metadata cleanup changed user text.");
        });

        acstTest("2D-SHARED-08", "Metadata lookalikes and corruption do not establish ownership", function() {
            var token = acBuildManagedComment(
                "ac_2d_guard",
                "Path",
                "Guard",
                "Controller"
            );
            acstAssert(!acReadMetadata("USER_" + token).present,
                "A user prefix established current ownership.");
            acstAssert(!acReadMetadata(
                token.replace("Guard", "Shard")
            ).valid, "Corrupt current metadata was accepted.");
        });
    }

    function acstTest2DValidation(comp) {
        acstSetSelected(comp, []);
        var emptyId = acstSessionId + "_2d_empty";
        var emptyThrew = false;
        try { buildPathCarousel(acstMakePathOptions(emptyId, "2D Empty")); }
        catch (emptyErr) { emptyThrew = true; }
        acstTest("2D-VALID-01", "2D Create rejects an empty selection atomically", function() {
            acstAssert(emptyThrew, "2D Create accepted an empty selection.");
            acstAssert(acstFindController(comp, emptyId) === null, "A controller was left behind.");
        });

        var threeCards = acstAddCards(comp, "2D Minimum Card", 3, 2);
        acstSetSelected(comp, threeCards);
        var minimumId = acstSessionId + "_2d_minimum";
        var minimumThrew = false;
        try { buildPathCarousel(acstMakePathOptions(minimumId, "2D Minimum")); }
        catch (minimumErr) { minimumThrew = true; }
        acstTest("2D-VALID-02", "2D Create enforces four usable cards", function() {
            acstAssert(minimumThrew, "2D Create accepted three cards.");
            acstAssert(acstCountOwnedExpressions(comp, minimumId) === 0,
                "Rejected cards received owned expressions.");
        });

        var conflictCards = acstAddCards(comp, "2D Conflict Card", 4, 5);
        var userExpression = "// UserPosition:v1\nvalue + [10, 0];";
        acstPosition(conflictCards[1]).expression = userExpression;
        acstSetSelected(comp, conflictCards);
        var conflictId = acstSessionId + "_2d_conflict";
        var conflictThrew = false;
        try { buildPathCarousel(acstMakePathOptions(conflictId, "2D Conflict")); }
        catch (conflictErr) { conflictThrew = true; }
        acstTest("2D-VALID-03", "2D Create preserves user expressions atomically", function() {
            acstAssert(conflictThrew, "2D Create overwrote or accepted a user expression.");
            acstAssert(acstPosition(conflictCards[1]).expression === userExpression,
                "The user Position expression changed.");
            acstAssert(acstFindController(comp, conflictId) === null, "A controller was left behind.");
        });

        var removedCards = acstAddCards(comp, "2D Removed Shape Card", 4, 9);
        acstSetSelected(comp, removedCards);
        var removedId = acstSessionId + "_2d_removed";
        var removedOptions = acstMakePathOptions(removedId, "2D Removed Shape");
        removedOptions.shape = "square";
        var removedThrew = false;
        try { buildPathCarousel(removedOptions); }
        catch (removedErr) { removedThrew = true; }
        acstTest("2D-VALID-04", "Retired shape input is rejected before mutation", function() {
            acstAssert(removedThrew, "Retired shape input was accepted.");
            acstAssert(acstFindController(comp, removedId) === null, "A controller was left behind.");
        });

        var sourceA = acstAddCard(comp, "Duplicate Mask Source", 280, 180, 13);
        var sourceB = acstAddCard(comp, "Duplicate Mask Source", 360, 180, 14);
        acstAddMask(sourceA);
        acstAddMask(sourceB);
        var customCards = acstAddCards(comp, "2D Duplicate Source Card", 4, 2);
        acstSetSelected(comp, customCards);
        var duplicateId = acstSessionId + "_2d_duplicate_source";
        var duplicateOptions = acstMakePathOptions(duplicateId, "2D Duplicate Source");
        duplicateOptions.shape = "custom";
        duplicateOptions.customLayerName = "Duplicate Mask Source";
        var duplicateThrew = false;
        try { buildPathCarousel(duplicateOptions); }
        catch (duplicateErr) { duplicateThrew = true; }
        acstTest("2D-VALID-05", "Ambiguous Custom-mask names are rejected", function() {
            acstAssert(duplicateThrew, "Duplicate Custom-mask names were accepted.");
            acstAssert(acstFindController(comp, duplicateId) === null, "A controller was left behind.");
        });

        var noMaskSource = acstAddCard(comp, "Source Without Mask", 320, 180, 11);
        var noMaskCards = acstAddCards(comp, "2D No Mask Card", 4, 6);
        acstSetSelected(comp, noMaskCards);
        var noMaskId = acstSessionId + "_2d_no_mask";
        var noMaskOptions = acstMakePathOptions(noMaskId, "2D No Mask");
        noMaskOptions.shape = "custom";
        noMaskOptions.customLayerName = noMaskSource.name;
        var noMaskThrew = false;
        try { buildPathCarousel(noMaskOptions); }
        catch (noMaskErr) { noMaskThrew = true; }
        acstTest("2D-VALID-06", "Custom mode requires a real mask path", function() {
            acstAssert(noMaskThrew, "A maskless Custom source was accepted.");
            acstAssert(acstFindController(comp, noMaskId) === null, "A controller was left behind.");
        });

        var managedHelper = comp.layers.addShape();
        managedHelper.name = "2D selected managed helper";
        managedHelper.comment = acBuildManagedComment(
            acstSessionId + "_2d_existing_helper",
            "Path",
            "Existing 2D helper",
            "Controller"
        );
        acEnsureControllerMarker(
            managedHelper,
            acstSessionId + "_2d_existing_helper"
        );
        var managedCard = acstAddCard(
            comp,
            "2D selected managed card",
            320,
            180,
            10
        );
        managedCard.comment = acBuildManagedComment(
            acstSessionId + "_2d_existing_card",
            "Path",
            "Existing 2D card",
            "Card"
        );
        var safeCards = acstAddCards(comp, "2D safe input", 4, 2);
        acstSetSelected(comp, [
            managedHelper,
            managedCard,
            safeCards[0],
            safeCards[1],
            safeCards[2],
            safeCards[3]
        ]);
        var managedInputId = acstSessionId + "_2d_managed_input";
        var managedInputResponse = buildPathCarousel(
            acstMakePathOptions(managedInputId, "2D managed input")
        );
        acstTest("2D-VALID-07", "2D Create excludes selected managed resources", function() {
            acstAssert(acstContains(
                managedInputResponse,
                "skipped 2 unusable selected layers"
            ), "2D Create did not report managed input skips.");
            acstAssert(!acstHasOwnedExpression(managedHelper, managedInputId),
                "A managed helper was accepted as a new 2D card.");
            acstAssert(!acstHasOwnedExpression(managedCard, managedInputId),
                "An existing managed card was accepted again.");
        });
        acRemoveCarouselInstance(managedInputId);
    }

    function acstTest2DLabelsAndLockedLayers(comp) {
        var cards = acstAddCards(comp, "2D Label Card", 5, 3);
        var labels = [];
        for (var i = 0; i < cards.length; i++) labels.push(cards[i].label);
        cards[4].locked = true;
        cards[0].comment = "User card note";
        acstSetSelected(comp, cards);
        var id = acstSessionId + "_2d_labels_locked";
        buildPathCarousel(acstMakePathOptions(id, "2D Labels Locked"));

        acstTest("2D-SAFE-01", "Locked cards are skipped without mutation", function() {
            acstAssert(!acstHasOwnedExpression(cards[4], id), "Locked card received an expression.");
            acstAssert(cards[4].label === labels[4], "Locked card label changed.");
        });

        acstTest("2D-SAFE-02", "Create preserves labels and user comments", function() {
            for (var i = 0; i < cards.length; i++) {
                acstAssert(cards[i].label === labels[i], "A card label changed.");
            }
            acstAssert(acstContains(cards[0].comment, "User card note"), "User comment changed.");
        });
    }

    function acstTest2DParents(comp) {
        var parent = comp.layers.addShape();
        parent.name = "2D Rotated Nonuniform Parent";
        acstPosition(parent).setValue([320, 180]);
        acstScale(parent).setValue([150, 65]);
        acstRotation(parent).setValue(30);
        var cards = acstAddCards(comp, "2D Parented Card", 4, 3);
        for (var i = 0; i < cards.length; i++) cards[i].parent = parent;
        acstSetSelected(comp, cards);
        var id = acstSessionId + "_2d_parent";
        buildPathCarousel(acstMakePathOptions(id, "2D Parent"));

        acstTest("2D-PARENT-01", "Expressions evaluate under a transformed 2D parent", function() {
            for (var i = 0; i < cards.length; i++) {
                acstAssertExpression(acstPosition(cards[i]), id, null, 0.25);
                acstAssertExpression(acstScale(cards[i]), id, null, 0.25);
                acstAssertExpression(acstRotation(cards[i]), id, null, 0.25);
            }
        });

        var zeroParent = comp.layers.addShape();
        zeroParent.name = "2D Zero Scale Parent";
        var zeroCards = acstAddCards(comp, "2D Zero Parent Card", 4, 8);
        for (var z = 0; z < zeroCards.length; z++) zeroCards[z].parent = zeroParent;
        acstScale(zeroParent).setValue([0, 100]);
        acstSetSelected(comp, zeroCards);
        var zeroId = acstSessionId + "_2d_zero_parent";
        var zeroThrew = false;
        try { buildPathCarousel(acstMakePathOptions(zeroId, "2D Zero Parent")); }
        catch (zeroErr) { zeroThrew = true; }
        acstTest("2D-PARENT-02", "A zero-scale parent is rejected atomically", function() {
            acstAssert(zeroThrew, "A non-invertible parent was accepted.");
            acstAssert(acstFindController(comp, zeroId) === null, "A controller was left behind.");
            acstAssert(acstCountOwnedExpressions(comp, zeroId) === 0,
                "Rejected parented cards received expressions.");
        });
    }

    function acstTest2DCardCounts(comp) {
        var counts = [4, 5, 12, 24, 60];
        for (var countIndex = 0; countIndex < counts.length; countIndex++) {
            var count = counts[countIndex];
            var id = acstSessionId + "_2d_count_" + count;
            var cards = [];
            for (var cardIndex = 0; cardIndex < count; cardIndex++) {
                cards.push(acstAddCard(
                    comp,
                    "2D Count " + count + " Card " + (cardIndex + 1),
                    120 + (cardIndex % 10) * 45,
                    120 + Math.floor(cardIndex / 10) * 35,
                    2 + (cardIndex % 10)
                ));
            }
            acstSetSelected(comp, cards);
            buildPathCarousel(acstMakePathOptions(id, "2D Count " + count));
            acstTest(
                "2D-COUNT-" + count,
                count + " cards create finite owned expressions",
                (function(testCards, testId, expectedCount) {
                    return function() {
                        acstAssert(testCards.length === expectedCount, "Unexpected card count.");
                        for (var i = 0; i < testCards.length; i++) {
                            acstAssertExpression(acstPosition(testCards[i]), testId, null, 0.25);
                            acstAssertExpression(acstScale(testCards[i]), testId, null, 0.25);
                        }
                    };
                })(cards, id, count)
            );
            acRemoveCarouselInstance(id);
        }
    }

    function acstTest2DDuplicateInstances(comp) {
        var sharedName = "Duplicate 2D Name";
        var idA = acstSessionId + "_2d_dup_a";
        var idB = acstSessionId + "_2d_dup_b";
        var cardsA = acstAddCards(comp, "2D Duplicate A", 4, 2);
        var cardsB = acstAddCards(comp, "2D Duplicate B", 4, 7);
        acstSetSelected(comp, cardsA);
        buildPathCarousel(acstMakePathOptions(idA, sharedName));
        acstSetSelected(comp, cardsB);
        buildPathCarousel(acstMakePathOptions(idB, sharedName));
        var controllerA = acstFindController(comp, idA);
        var controllerB = acstFindController(comp, idB);

        acstTest("2D-MULTI-01", "Duplicate 2D names keep distinct immutable IDs", function() {
            acstAssert(controllerA && controllerB && controllerA !== controllerB,
                "Duplicate 2D rigs resolved to one controller.");
        });

        acstTest("2D-MULTI-02", "Duplicate 2D rigs resolve their own controllers", function() {
            var cardA = acstFindPathCard(cardsA, 0);
            var beforeA = acstCopyValue(acstPosition(cardA).valueAtTime(0, false));
            var beforeB = acstCopyValue(acstPosition(acstFindPathCard(cardsB, 0)).valueAtTime(0, false));
            acstEffectValue(controllerA, "Active Card").setValue(1);
            var afterA = acstCopyValue(acstPosition(cardA).valueAtTime(0, false));
            var afterB = acstCopyValue(acstPosition(acstFindPathCard(cardsB, 0)).valueAtTime(0, false));
            acstAssert(acstValuesDiffer(beforeA, afterA), "Instance A did not respond.");
            acstAssert(acstValuesEqual(beforeB, afterB), "Instance B responded to Instance A.");
        });

        acstTest("2D-MULTI-03", "2D Update changes only the requested instance", function() {
            var beforeB = acstEffectValue(controllerB, "Depth").value;
            updatePathCarousel({instanceId: idA, depth: 37});
            acstAssert(acstEffectValue(controllerA, "Depth").value === 37,
                "Instance A did not update.");
            acstAssert(acstEffectValue(controllerB, "Depth").value === beforeB,
                "Instance B changed during Instance A Update.");
        });

        acRemoveCarouselInstance(idA);
        acstTest("2D-MULTI-04", "2D Remove touches only the requested instance", function() {
            acstAssert(acstFindController(comp, idA) === null, "Instance A remains.");
            acstAssert(acstFindController(comp, idB) !== null, "Instance B was deleted.");
            acstAssert(acstCountOwnedExpressions(comp, idA) === 0, "Instance A expressions remain.");
            acstAssert(acstCountOwnedExpressions(comp, idB) > 0, "Instance B expressions were removed.");
        });
    }

    function acstTest2DStaticBake(comp) {
        var id = acstSessionId + "_2d_static_bake";
        var cards = acstAddCards(comp, "2D Static Bake Card", 4, 3);
        var labels = [];
        for (var i = 0; i < cards.length; i++) labels.push(cards[i].label);
        acstSetSelected(comp, cards);
        var options = acstMakePathOptions(id, "2D Static Bake");
        options.autoMove = false;
        buildPathCarousel(options);
        var response = acBakeCarouselInstance(id);

        acstTest("2D-BAKE-01", "Static 2D Bake reports static values", function() {
            acstAssert(acstContains(response, "static values"), "Unexpected response: " + response);
        });
        acstTest("2D-BAKE-02", "Static 2D Bake writes no redundant keys", function() {
            for (var i = 0; i < cards.length; i++) {
                acstAssert(!acstPosition(cards[i]).expression, "Position expression remains.");
                acstAssert(!acstScale(cards[i]).expression, "Scale expression remains.");
                acstAssert(!acstRotation(cards[i]).expression, "Rotation expression remains.");
                acstAssert(!acstOpacity(cards[i]).expression, "Opacity expression remains.");
                acstAssert(acstPosition(cards[i]).numKeys === 0, "Static Position has redundant keys.");
            }
        });
        acstTest("2D-BAKE-03", "Static 2D Bake preserves labels", function() {
            for (var i = 0; i < cards.length; i++) {
                acstAssert(cards[i].label === labels[i], "Original label was not preserved.");
            }
        });
        acstTest("2D-BAKE-04", "Static 2D Bake removes live helpers", function() {
            acstAssert(acstFindController(comp, id) === null,
                "Baked 2D controller remains.");
            acstAssert(
                acstFindLayerByName(
                    comp,
                    acGetPathName(id, "2D Static Bake")
                ) === null,
                "Baked generated path remains."
            );
        });
        acstTest("2D-BAKE-05", "Repeated 2D Bake fails safely", function() {
            var threw = false;
            try { acBakeCarouselInstance(id); } catch (err) { threw = true; }
            acstAssert(threw, "A second Bake falsely reported success.");
        });
    }

    function acstTest2DStaticBoundaryBake(comp) {
        var id = acstSessionId + "_2d_boundary";
        var cards = acstAddCards(comp, "2D Boundary Card", 4, 5);
        var pos = acstPosition(cards[0]);
        var sameValue = acstCopyValue(pos.value);
        pos.setValueAtTime(0, sameValue);
        pos.setValueAtTime(1.6, sameValue);
        acstSetSelected(comp, cards);
        var options = acstMakePathOptions(id, "2D Boundary Bake");
        options.autoMove = false;
        buildPathCarousel(options);
        var threw = false;
        try { acBakeCarouselInstance(id); } catch (err) { threw = true; }
        acstTest("2D-BAKE-11", "Static 2D Bake preserves adjacent user animation", function() {
            acstAssert(!threw, "Static 2D Bake failed with adjacent keys.");
            acstAssert(acstHasKeyAt(pos, 0), "Key before the bake range was lost.");
            acstAssert(acstHasKeyAt(pos, 1.6), "Key after the bake range was lost.");
        });
    }

    function acstTest2DDamagedRemoval(comp) {
        var id = acstSessionId + "_2d_damaged";
        var name = "2D Damaged";
        var cards = acstAddCards(comp, "2D Damaged Card", 4, 2);
        var labels = [];
        for (var i = 0; i < cards.length; i++) labels.push(cards[i].label);
        acstSetSelected(comp, cards);
        buildPathCarousel(acstMakePathOptions(id, name));
        var controller = acstFindController(comp, id);
        var pathLayer = acstFindLayerByName(comp, acGetPathName(id, name));
        controller.remove();
        pathLayer.remove();
        var threw = false;
        try { acRemoveCarouselInstance(id); } catch (err) { threw = true; }

        acstTest("2D-DAMAGE-01", "2D Remove survives missing helpers", function() {
            acstAssert(!threw, "Remove threw after helper deletion.");
        });
        acstTest("2D-DAMAGE-02", "Damaged 2D Remove clears owned expressions", function() {
            acstAssert(acstCountOwnedExpressions(comp, id) === 0, "Owned expressions remain.");
        });
        acstTest("2D-DAMAGE-03", "Damaged 2D Remove preserves card state", function() {
            for (var i = 0; i < cards.length; i++) {
                acstAssert(cards[i].label === labels[i], "Original label changed.");
                acstAssert(!cards[i].threeDLayer, "A 2D card became 3D.");
            }
        });
    }

    function acstTest2DLegacyNullSolidHelpers(comp) {
        var id = acstSessionId + "_2d_legacy_helpers";
        var name = "2D Legacy Helpers";
        var cards = acstAddCards(comp, "2D Legacy Helper Card", 4, 3);
        acstSetSelected(comp, cards);
        buildPathCarousel(acstMakePathOptions(id, name));
        var shapeController = acstFindController(comp, id);
        var shapePath = acstFindLayerByName(comp, acGetPathName(id, name));

        var legacyController = comp.layers.addNull();
        legacyController.name = shapeController.name;
        legacyController.threeDLayer = false;
        acstPosition(legacyController).setValue(acstCopyValue(acstPosition(shapeController).value));
        legacyController.comment = "AC_ID=" + id + "; AC_MODE=Path; " +
            "AC_NAME=" + name + "; AC_ROLE=Controller;";
        var effectSpecs = [
            ["Active Card", "ADBE Slider Control"],
            ["Auto Move", "ADBE Checkbox Control"],
            ["Speed (cards/sec)", "ADBE Slider Control"],
            ["Depth", "ADBE Slider Control"],
            ["Follow Path Direction", "ADBE Slider Control"],
            ["Path Start Position", "ADBE Slider Control"],
            ["Highlight Active Card", "ADBE Checkbox Control"],
            ["Active Card Scale", "ADBE Slider Control"],
            ["Active Card Opacity", "ADBE Slider Control"]
        ];
        var legacyEffects = legacyController.property("ADBE Effect Parade");
        for (var effectIndex = 0; effectIndex < effectSpecs.length; effectIndex++) {
            var legacyEffect = legacyEffects.addProperty(effectSpecs[effectIndex][1]);
            legacyEffect.name = effectSpecs[effectIndex][0];
            legacyEffect.property(1).setValue(
                acstEffectValue(shapeController, effectSpecs[effectIndex][0]).value
            );
        }
        acEnsureControllerMarker(legacyController, id);

        var legacyPath = comp.layers.addSolid(
            [0.18, 0.4, 0.95],
            shapePath.name,
            comp.width,
            comp.height,
            1,
            comp.duration
        );
        legacyPath.guideLayer = true;
        legacyPath.enabled = false;
        legacyPath.comment = "AC_ID=" + id + "; AC_MODE=Path; " +
            "AC_NAME=" + name + "; AC_ROLE=Path;";
        acEnsurePathMarker(legacyPath, id);
        var legacyMask = legacyPath.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
        legacyMask.maskMode = MaskMode.NONE;
        legacyMask.property("ADBE Mask Shape").setValue(
            acBuildPathShape("circle", 320, 180, 500, 300)
        );

        shapeController.remove();
        shapePath.remove();
        var update = acstMakePathOptions(id, name);
        update.shape = "oval";
        update.pathWidth = 700;
        update.pathHeight = 220;
        updatePathCarousel(update);

        var updateHealthy = true;
        for (var cardIndex = 0; cardIndex < cards.length; cardIndex++) {
            if (acstPosition(cards[cardIndex]).expressionError !== "" ||
                    acstScale(cards[cardIndex]).expressionError !== "") {
                updateHealthy = false;
            }
        }
        var updatedVertices = legacyMask.property("ADBE Mask Shape").value.vertices.length;
        acRemoveCarouselInstance(id);

        acstTest("2D-LEGACY-01", "Existing Null/Solid 2D helpers remain compatible", function() {
            acstAssert(updateHealthy, "Legacy helper Update produced an expression error.");
            acstAssert(updatedVertices === 4, "Legacy Solid path did not update to a smooth Oval.");
            acstAssert(acstCountOwnedExpressions(comp, id) === 0,
                "Legacy helper Remove left owned expressions.");
            acstAssert(acstFindController(comp, id) === null,
                "Legacy Null controller remains after Remove.");
        });
    }

    function acstBuildReport(reportPath) {
        var lines = [];
        lines.push("AutoCarousel " + (ACST_IS_2D ? "2D " : "") +
            "Self-Test " + ACST_VERSION);
        lines.push("Session: " + acstSessionId);
        lines.push("After Effects: " + app.version);
        lines.push("Passed: " + acstPassed);
        lines.push("Failed: " + acstFailed);
        lines.push("Skipped: " + acstSkipped);
        lines.push("");
        if (acstFailedFixtures.length > 0) {
            lines.push("Failed fixtures preserved in project folder:");
            for (var i = 0; i < acstFailedFixtures.length; i++) {
                lines.push("- " + acstFailedFixtures[i]);
            }
            lines.push("");
        }
        if (reportPath) {
            lines.push("Report file: " + reportPath);
            lines.push("");
        }
        lines.push("Results:");
        for (var r = 0; r < acstResults.length; r++) lines.push(acstResults[r]);
        lines.push("");
        lines.push("Not machine-verifiable inside After Effects:");
        lines.push("- CEP docking, operating-system display scaling, and subjective appearance");
        lines.push("- Subjective animation quality and long-composition playback performance");
        lines.push("- Save/reopen across different After Effects versions");
        return lines.join("\n");
    }

    function acstWriteReport(text) {
        try {
            var reportFile = new File(
                Folder.temp.fsName + "/AutoCarousel-" +
                (ACST_IS_2D ? "2D-" : "") + "SelfTest-" + acstSessionId + ".txt"
            );
            reportFile.encoding = "UTF-8";
            if (!reportFile.open("w")) return "";
            reportFile.write(text);
            reportFile.close();
            return reportFile.fsName;
        } catch (err) {
            return "";
        }
    }

    function acstShowReport(text, reportPath) {
        if (acstIsAutomated()) return;
        var win = new Window(
            "dialog",
            ACST_IS_2D ? "AutoCarousel 2D Self-Test" : "AutoCarousel Self-Test"
        );
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];

        var summary = win.add(
            "statictext",
            undefined,
            "Passed: " + acstPassed + "    Failed: " + acstFailed +
                "    Skipped: " + acstSkipped
        );
        summary.alignment = ["fill", "top"];

        if (reportPath) {
            var pathText = win.add("statictext", undefined, "Report: " + reportPath);
            pathText.alignment = ["fill", "top"];
        } else {
            var noPath = win.add(
                "statictext",
                undefined,
                "Report file could not be written. Copy the results below."
            );
            noPath.alignment = ["fill", "top"];
        }

        var output = win.add(
            "edittext",
            undefined,
            text,
            {
                multiline: true,
                scrolling: true
            }
        );
        output.preferredSize = [760, 500];
        output.alignment = ["fill", "fill"];
        output.readonly = true;

        var closeButton = win.add("button", undefined, "Close", {name: "ok"});
        closeButton.alignment = ["right", "bottom"];
        win.layout.layout(true);
        win.show();
    }

    function acstPrepareProject() {
        if (!app.project) {
            alert("AutoCarousel " + (ACST_IS_2D ? "2D " : "") +
                "Self-Test requires a new, empty After Effects project.");
            return false;
        }
        if (app.project.numItems !== 0) {
            alert(
                "AutoCarousel " + (ACST_IS_2D ? "2D " : "") +
                "Self-Test stopped for safety.\n\n" +
                "Open a new, empty project before running the harness. " +
                "The current project already contains items."
            );
            return false;
        }
        if (!acstIsAutomated() && !confirm(
                "AutoCarousel " + (ACST_IS_2D ? "2D " : "") +
                "Self-Test will create and delete disposable test " +
                "compositions in this empty project.\n\n" +
                "Passing fixtures are removed. Failed fixtures are preserved for inspection.\n\n" +
                "Continue?"
        )) {
            return false;
        }

        app.beginUndoGroup("Prepare AutoCarousel Self-Test");
        try {
            acstFolder = app.project.items.addFolder(
                ACST_PREFIX + acstSessionId
            );
        } finally {
            app.endUndoGroup();
        }
        return true;
    }

    function acstCollectRemainingProjectItems() {
        if (!acstFolder) return;
        var root = app.project.rootFolder;
        for (var i = app.project.numItems; i >= 1; i--) {
            var item = app.project.item(i);
            if (item === acstFolder || item.parentFolder !== root) continue;
            if (acstFailedFixtures.length > 0) {
                try {
                    item.parentFolder = acstFolder;
                } catch (moveErr) {}
            } else {
                try {
                    item.remove();
                } catch (removeErr) {}
            }
        }
    }

    function acstCleanupFolderIfEmpty() {
        if (!acstFolder) return;
        app.beginUndoGroup("Clean AutoCarousel Self-Test");
        try {
            acstCollectRemainingProjectItems();
            if (acstFailedFixtures.length === 0 && acstFolder.numItems === 0) {
                acstFolder.remove();
            }
        } catch (err) {
            acstRecord(
                "FAIL",
                "HARNESS-FOLDER",
                "Empty self-test folder was removed",
                acstErrorText(err)
            );
        } finally {
            app.endUndoGroup();
        }
    }

    try {
        if (!acstPrepareProject()) return;

        if (ACST_IS_2D) {
            acstTest2DSharedHelpers();
            acstRunFixture("2D_Validation", acstTest2DValidation);
            acstRunFixture("2D_Labels_Locked", acstTest2DLabelsAndLockedLayers);
            acstRunFixture("2D_Basic", acstTestPathBasic);
            acstRunFixture("2D_Missing_Helpers", acstTestPathMissingHelpersFallback);
            acstRunFixture("2D_Circle_Oval_Variants", acstTestGeneratedPathShapes);
            acstRunFixture("2D_Invalid_Card_Dimensions", acstTestPath3DPolicy);
            acstRunFixture("2D_Parents", acstTest2DParents);
            acstRunFixture("2D_Custom_Mask", acstTestCustomPath);
            acstRunFixture("2D_Card_Counts", acstTest2DCardCounts);
            acstRunFixture("2D_Multiple_Instances", acstTest2DDuplicateInstances);
            acstRunFixture("2D_Remove", acstTestPathRemoval);
            acstRunFixture("2D_Helper_User_Content", acstTestHelperUserContent);
            acstRunFixture("2D_Repair_Freeze", acstTestRepairAndFreeze);
            acstRunFixture("2D_Static_Bake", acstTest2DStaticBake);
            acstRunFixture("2D_Animated_Bake", acstTestAnimatedBake);
            acstRunFixture("2D_Bake_Conflict", acstTestBakeConflict);
            acstRunFixture("2D_Boundary_Bake", acstTest2DStaticBoundaryBake);
            acstRunFixture("2D_Damaged_Remove", acstTest2DDamagedRemoval);
            acstRunFixture("2D_Legacy_Null_Solid", acstTest2DLegacyNullSolidHelpers);
        } else {
            acstTestSharedHelpers();
            acstRunFixture("Validation", acstTestValidation);
            acstRunFixture("Labels_Preserved", acstTestLabelsPreserved);
            acstRunFixture("3D_Basic", acstTest3DBasic);
            acstRunFixture("3D_User_Expression", acstTest3DUserExpressionSafety);
            acstRunFixture("3D_Layouts", acstTest3DLayouts);
            acstRunFixture("3D_Edge_Cases", acstTest3DEdgeCases);
            acstRunFixture("3D_Keep_Original", acstTest3DKeepOriginal);
            acstRunFixture("Locked_Layer", acstTestLockedLayerSafety);
            acstRunFixture("Path_Basic", acstTestPathBasic);
            acstRunFixture("Path_Missing_Helpers", acstTestPathMissingHelpersFallback);
            acstRunFixture("Generated_Path_Shapes", acstTestGeneratedPathShapes);
            acstRunFixture("Path_3D_Policy", acstTestPath3DPolicy);
            acstRunFixture("Parented_Cards", acstTestParentedCards);
            acstRunFixture("Custom_Path", acstTestCustomPath);
            acstRunFixture("Duplicate_Instances", acstTestDuplicateInstances);
            acstRunFixture("Path_Remove", acstTestPathRemoval);
            acstRunFixture("Helper_User_Content", acstTestHelperUserContent);
            acstRunFixture("Repair_Freeze", acstTestRepairAndFreeze);
            acstRunFixture("Static_Bake", acstTestStaticBake);
            acstRunFixture("Animated_Bake", acstTestAnimatedBake);
            acstRunFixture("Bake_Conflict", acstTestBakeConflict);
            acstRunFixture("Static_Boundary_Bake", acstTestStaticBoundaryBake);
            acstRunFixture("Damaged_Remove", acstTestDamagedRemoval);
            acstRunFixture("Legacy_Discovery", acstTestLegacyDiscovery);
        }

        var executedChecks = acstPassed + acstFailed;
        if (executedChecks !== ACST_EXPECTED_CHECKS ||
                acstSkipped !== ACST_EXPECTED_SKIPS) {
            acstRecord(
                "FAIL",
                "HARNESS-COUNT",
                "Harness ran the expected checks",
                "Expected " + ACST_EXPECTED_CHECKS + " executable checks " +
                    "and " + ACST_EXPECTED_SKIPS + " skips; saw " +
                    executedChecks + " and " + acstSkipped + "."
            );
        }

        acstCleanupFolderIfEmpty();

        var firstReport = acstBuildReport("");
        var reportPath = acstWriteReport(firstReport);
        var finalReport = acstBuildReport(reportPath);
        if (reportPath) {
            try {
                var finalFile = new File(reportPath);
                finalFile.encoding = "UTF-8";
                if (finalFile.open("w")) {
                    finalFile.write(finalReport);
                    finalFile.close();
                }
            } catch (writeErr) {}
        }
        acstShowReport(finalReport, reportPath);
        acstSetAutomatedExit(acstFailed === 0 ? 0 : 1);
    } catch (fatalError) {
        try {
            acstRecord(
                "FAIL",
                "HARNESS-FATAL",
                "Harness completed",
                acstErrorText(fatalError)
            );
            var fatalReport = acstBuildReport("");
            var fatalPath = acstWriteReport(fatalReport);
            acstShowReport(fatalReport, fatalPath);
            acstSetAutomatedExit(2);
        } catch (reportError) {
            if (acstIsAutomated()) {
                acstSetAutomatedExit(3);
            } else {
                alert(
                    "AutoCarousel " + (ACST_IS_2D ? "2D " : "") +
                    "Self-Test fatal error:\n" +
                    acstErrorText(fatalError) + "\n\n" +
                    "Report error:\n" + acstErrorText(reportError)
                );
            }
        }
    }
})();
