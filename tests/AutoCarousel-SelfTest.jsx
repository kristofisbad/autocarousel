//@target aftereffects
// AutoCarousel v11 self-test. Runs unattended through the skill's
// run-ae-selftest.mjs (AE_SELFTEST contract) or by hand from File > Scripts.
// Works only in comps it creates (named "ACST ...") and removes them.
// Loads the code under test from its own location; hostscript.jsx then resolves
// its includes the same way as in the panel.
var ACST_ROOT = new File($.fileName).parent.parent.fsName;
$.evalFile(new File(ACST_ROOT + "/AutoCarousel-CEP/js/presets.js"));
$.evalFile(new File(ACST_ROOT + "/AutoCarousel-CEP/jsx/hostscript.jsx"));
$.evalFile(new File(ACST_ROOT + "/tests/AutoCarousel-LookChecks.jsx"));
(function autoCarouselV11SelfTest() {
    var scope = typeof ACST_SCOPE === "string" ? ACST_SCOPE : "COMBINED";
    var passed = 0;
    var failed = 0;
    var failures = [];
    var notes = [];
    var unattended = !!($.global.AE_SELFTEST && $.global.AE_SELFTEST.unattended);
    var testComps = [];
    var proxRigSkipped = false;
    // Always this copy: an AE left open may still hold an older run's folder.
    AC_FFX_ROOT = ACST_ROOT + "/AutoCarousel-CEP/ffx";

    function test(name, callback) {
        var selftest = $.global.AE_SELFTEST;
        if (selftest && selftest.wants && !selftest.wants(name, "")) return;
        try {
            callback();
            passed++;
        } catch (error) {
            failed++;
            failures.push("FAIL " + name + ": " + (error && error.description ? error.description : String(error)) + (error && error.line ? " (line " + error.line + ")" : ""));
        } finally {
            for (var i = 0; i < testComps.length; i++) {
                try { testComps[i].remove(); } catch (removeError) {}
            }
            testComps = [];
        }
    }
    function assert(condition, message) {
        if (!condition) throw new Error(message);
    }
    function near(a, b, tolerance, message) {
        assert(Math.abs(a - b) <= tolerance, message + " (" + a + " vs " + b + ")");
    }
    function addComp(name) {
        var comp = app.project.items.addComp("ACST " + name, 1280, 720, 1, 6, 30);
        testComps.push(comp);
        comp.openInViewer();
        return comp;
    }
    function addCards(comp, count, prefix) {
        var cards = [];
        for (var i = 0; i < count; i++) {
            var layer = comp.layers.addShape();
            acstAddCardShape(layer);
            layer.name = prefix + " " + (i + 1);
            acLayerTransformProperty(layer, "ADBE Position").setValue([180 + i * 90, 260 + (i % 2) * 80]);
            cards.push(layer);
        }
        return cards;
    }
    function selectOnly(comp, layers) {
        for (var i = 1; i <= comp.numLayers; i++) comp.layer(i).selected = false;
        for (var j = 0; j < layers.length; j++) layers[j].selected = true;
    }
    function create(comp, cards, mode, shape, values, transform) {
        selectOnly(comp, cards);
        return acCreateCarousel({mode: mode, shape: shape, values: values || {}, transform: transform});
    }
    function rig(comp, id) {
        return acResolveInstance(comp, id);
    }
    function setting(comp, id, key, value) {
        var info = rig(comp, id);
        acSetEffectValues(info.controller, info.mode, info.shape, (function () { var v = {}; v[key] = value; return v; }()));
    }
    function assertLive(comp, id, cards, label) {
        var info = rig(comp, id);
        assert(info.cards.length === cards.length, label + ": card count " + info.cards.length);
        for (var i = 0; i < info.cards.length; i++) {
            var props = acControlledProperties(info.cards[i], info.mode);
            for (var p = 0; p < props.length; p++) {
                assert(acIsOwnedExpression(props[p].expression, id), label + ": " + info.cards[i].name + " " + props[p].name + " is not owned.");
                assert(!props[p].expressionError, label + ": " + info.cards[i].name + " " + props[p].name + ": " + props[p].expressionError);
            }
        }
        return info;
    }
    function assertRestored(cards, label) {
        for (var i = 0; i < cards.length; i++) {
            assert(!acReadMetadata(cards[i].comment).present, label + ": metadata left on " + cards[i].name);
            var props = acControlledProperties(cards[i], cards[i].threeDLayer ? "3D" : "2D");
            for (var p = 0; p < props.length; p++) assert(!props[p].expression, label + ": expression left on " + cards[i].name);
            assert(cards[i].threeDLayer === false, label + ": " + cards[i].name + " stayed 3D.");
        }
    }
    function lookCheck(comp, cards, options, label) {
        var frames = acstSampleCards(comp, cards, acstSampleTimes(comp, options.samples || 13));
        var issues = acstLookIssues(comp, frames, options);
        assert(issues.length === 0, label + ": " + issues.join("; "));
    }
    function screenPosition(comp, layer, time) {
        var probe = comp.layers.addShape();
        var point = probe.property("ADBE Effect Parade").addProperty("ADBE Point Control").property(1);
        point.expression = "thisComp.layer(" + layer.index + ").toComp([0, 0, 0]);";
        var value = point.valueAtTime(time, false);
        probe.remove();
        return [value[0], value[1]];
    }
    function worldPosition(comp, layer, time) {
        var probe = comp.layers.addShape();
        var point = probe.property("ADBE Effect Parade").addProperty("ADBE Point3D Control").property(1);
        point.expression = "thisComp.layer(" + layer.index + ").toWorld([0, 0, 0]);";
        var value = point.valueAtTime(time, false);
        probe.remove();
        return value;
    }
    function addPathLayer(comp, vertices, closed) {
        var layer = comp.layers.addShape();
        layer.name = "Path";
        var group = layer.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
        group.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Group");
        var shape = new Shape();
        shape.vertices = vertices;
        shape.closed = closed;
        layer.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group").property(1).property("ADBE Vector Shape").setValue(shape);
        return layer;
    }
    function frontIs(index) {
        return function () { return index; };
    }

    if (!app.project) throw new Error("Open a project before running the AutoCarousel self-test.");
    var userActiveItem = app.project.activeItem;

    var shapes = [["3D", "linear"], ["3D", "ellipse"], ["3D", "sphere"], ["3D", "path"], ["2D", "linear"], ["2D", "ellipse"], ["2D", "path"]];
    for (var si = 0; si < shapes.length; si++) {
        (function (mode, shape) {
            if (scope === "2D" && mode === "3D") return;
            test(mode + " " + shape + " creates live at defaults and looks right", function () {
                var comp = addComp(mode + " " + shape);
                var cards = addCards(comp, 6, "Card");
                var before = comp.numLayers;
                var result = create(comp, cards, mode, shape, {speed: 0.4});
                assert(comp.numLayers === before + 1, "Create added more than the controller.");
                var info = assertLive(comp, result.id, cards, "create");
                assert(info.effect.name === "Carousel " + mode, "Effect name is " + info.effect.name);
                near(info.effect.property(acSchemaIndex(mode, shape).speed).value, 0.4, 0.0001, "Speed");
                var comp3D = mode === "3D";
                lookCheck(comp, cards, {
                    maxRoll: comp3D ? 2 : undefined,
                    minFacing: comp3D ? 0.2 : 0,
                    frontCard: comp3D && shape !== "sphere" ? function (time) { return ((Math.round(0.4 * time) % 6) + 6) % 6; } : undefined,
                    inFrame: shape === "ellipse" || shape === "sphere",
                    samples: 31
                }, mode + " " + shape);
                // Open shapes hide the card at the wrap (slot -3 of 6 at time 0).
                if (shape === "linear" || shape === "path") near(acLayerTransformProperty(cards[3], "ADBE Opacity").valueAtTime(0, false), 0, 0.01, "Card at the wrap opacity");
                if (shape === "ellipse") near(acLayerTransformProperty(cards[3], "ADBE Opacity").valueAtTime(0, false), 100, 0.01, "Closed ellipse card opacity");
                // The front card sits on the controller at defaults (not Sphere).
                if (shape !== "sphere") {
                    var center = screenPosition(comp, cards[0], 0);
                    near(center[0], 640, 1, "Front card X");
                    near(center[1], shape === "ellipse" ? (comp3D ? 360 : 560) : 360, comp3D ? 60 : 1, "Front card Y");
                }
            });
        }(shapes[si][0], shapes[si][1]));
    }

    test("Every preset creates without expression errors", function () {
        var comp = addComp("presets");
        for (var i = 0; i < AC_PRESETS.length; i++) {
            var preset = AC_PRESETS[i];
            if (scope === "2D" && preset.mode === "3D") continue;
            var cards = addCards(comp, 6, preset.name);
            var result = create(comp, cards, preset.mode, preset.shape, preset.values, preset.transform);
            assertLive(comp, result.id, cards, preset.mode + " " + preset.name);
            var index = acSchemaIndex(preset.mode, preset.shape);
            for (var key in preset.values) {
                if (!preset.values.hasOwnProperty(key)) continue;
                near(rig(comp, result.id).effect.property(index[key]).value, preset.values[key], 0.01, preset.name + " " + key);
            }
            var transform = acCleanTransform(preset.mode, preset.transform);
            var controller = rig(comp, result.id).controller;
            var center = acLayerTransformProperty(controller, "ADBE Position").value;
            near(center[0], comp.width / 2 + transform.position[0], 0.01, preset.name + " controller X");
            near(center[1], comp.height / 2 + transform.position[1], 0.01, preset.name + " controller Y");
            if (preset.mode === "3D") near(acLayerTransformProperty(controller, "ADBE Rotate X").value, transform.rotation[0], 0.01, preset.name + " controller X Rotation");
            acRemoveCarouselInstance(result.id);
            assertRestored(cards, preset.name + " remove");
        }
    });

    if (scope !== "2D") test("Helix: Rise climbs and Outward turns cards away from the axis", function () {
        var comp = addComp("helix");
        var count = 7;
        var cards = addCards(comp, count, "Helix");
        var values = {width: 420, depth: 420, arc: 360, rise: 70, autoOrient: 5};
        var result = create(comp, cards, "3D", "ellipse", values);
        assertLive(comp, result.id, cards, "helix");
        for (var i = 0; i < count; i++) {
            var g = acmShape({shape: "ellipse", dim: "3D", width: 420, depth: 420, arc: 360, rise: 70}, i, count, 0);
            var position = acLayerTransformProperty(cards[i], "ADBE Position").value;
            near(position[0], comp.width / 2 + g.p[0], 0.5, "Helix card " + i + " X");
            near(position[1], comp.height / 2 + g.p[1], 0.5, "Helix card " + i + " Y");
            near(position[2], g.p[2], 0.5, "Helix card " + i + " Z");
            var o = acLayerTransformProperty(cards[i], "ADBE Orientation").value;
            var x = acmRotate([1, 0, 0], o[0], o[1], o[2]);
            var y = acmRotate([0, 1, 0], o[0], o[1], o[2]);
            near(Math.abs(acmDot(x, acmNorm(g.r))), 1, 0.001, "Helix card " + i + " width points along the radius");
            near(y[1], 1, 0.001, "Helix card " + i + " stays upright");
        }
        acRemoveCarouselInstance(result.id);
        assertRestored(cards, "helix remove");
    });

    test("Spread, Front, and Random Scale and Rotation work", function () {
        var comp = addComp("new settings");
        // Spread Behind: Line cards only behind the front card; the front card
        // fades as it leaves and the last card stays visible.
        var line = addCards(comp, 6, "Line");
        var lineRig = create(comp, line, "2D", "linear", {spacing: 80, sides: 2});
        assertLive(comp, lineRig.id, line, "one-sided");
        for (var i = 1; i < 6; i++) near(screenPosition(comp, line[i], 0)[0], 640 + i * 80, 1, "One-sided card " + i + " X");
        near(acLayerTransformProperty(line[5], "ADBE Opacity").valueAtTime(0, false), 100, 0.01, "One-sided last card opacity");
        setting(comp, lineRig.id, "frontCard", 0.25);
        near(acLayerTransformProperty(line[0], "ADBE Opacity").valueAtTime(0, false), 50, 0.01, "One-sided leaving card opacity");
        setting(comp, lineRig.id, "frontCard", 2);
        acOrderCarousel(lineRig.id);
        var top = null;
        for (var t = 0; t < line.length; t++) if (top === null || line[t].index < top.index) top = line[t];
        assert(top === line[2], "One-sided Order did not put the front card on top.");
        acRemoveCarouselInstance(lineRig.id);
        assertRestored(line, "one-sided remove");
        // Negative Height: the fan bows upward, front card highest.
        var fan = addCards(comp, 5, "Fan");
        var fanRig = create(comp, fan, "2D", "ellipse", {width: 900, height: -400, arc: 100, autoOrient: 2});
        assertLive(comp, fanRig.id, fan, "fan");
        var front = screenPosition(comp, fan[0], 0);
        near(front[1], 160, 1, "Fan front card Y");
        assert(screenPosition(comp, fan[1], 0)[1] > front[1] && screenPosition(comp, fan[4], 0)[1] > front[1], "Fan side cards are not lower than the front card.");
        assert(acLayerTransformProperty(fan[1], "ADBE Rotate Z").valueAtTime(0, false) > 1, "Right fan card is not turned clockwise along the arc.");
        lookCheck(comp, fan, {minFacing: 0, inFrame: true, samples: 7}, "fan");
        acRemoveCarouselInstance(fanRig.id);
        // Random Scale and Rotation: stable per card, within the amount,
        // and never mirrored.
        var cloud = addCards(comp, 6, "Cloud");
        var cloudRig = create(comp, cloud, "3D", "ellipse", {width: 900, depth: 700, randPos: 25, randScale: 30, randRot: 35});
        assertLive(comp, cloudRig.id, cloud, "random");
        var sizes = [];
        for (var c = 0; c < cloud.length; c++) {
            var size = acLayerTransformProperty(cloud[c], "ADBE Scale").valueAtTime(0, false)[0];
            assert(size >= 69.9 && size <= 130.1, "Random Scale out of range: " + size);
            sizes.push(size);
        }
        sizes.sort(function (a, b) { return a - b; });
        assert(sizes[5] - sizes[0] > 5, "Random Scale did not vary the cards.");
        var tilted = acLayerTransformProperty(cloud[0], "ADBE Orientation").valueAtTime(0, false);
        setting(comp, cloudRig.id, "randRot", 0);
        var flat = acLayerTransformProperty(cloud[0], "ADBE Orientation").valueAtTime(0, false);
        assert(Math.abs(tilted[0] - flat[0]) + Math.abs(tilted[1] - flat[1]) > 1, "Random Rotation did not tilt the card.");
        setting(comp, cloudRig.id, "randRot", 35);
        lookCheck(comp, cloud, {minFacing: 0.2, samples: 7}, "random tilt");
        acRemoveCarouselInstance(cloudRig.id);
    });

    test("Direction and the controller transform carry the carousel", function () {
        var comp = addComp("controller transform");
        // 2D: a vertical Line, then the controller moved, turned 90, halved, and faded.
        var cards = addCards(comp, 5, "Vertical");
        var result = create(comp, cards, "2D", "linear", {spacing: 60, direction: 2}, {position: [100, -50], rotation: 90, scale: 50});
        assertLive(comp, result.id, cards, "2D vertical");
        var front = screenPosition(comp, cards[0], 0);
        near(front[0], 740, 0.5, "Moved front card X");
        near(front[1], 310, 0.5, "Moved front card Y");
        var next = screenPosition(comp, cards[1], 0);
        near(next[0], 710, 0.5, "Turned and scaled vertical Line X");
        near(next[1], 310, 0.5, "Turned and scaled vertical Line Y");
        near(acLayerTransformProperty(cards[0], "ADBE Rotate Z").valueAtTime(0, false), 90, 0.01, "Controller rotation turns the cards");
        near(acLayerTransformProperty(cards[0], "ADBE Scale").valueAtTime(0, false)[0], 50, 0.01, "Controller scale sizes the cards");
        var controller = rig(comp, result.id).controller;
        acLayerTransformProperty(controller, "ADBE Opacity").setValue(40);
        near(acLayerTransformProperty(cards[0], "ADBE Opacity").valueAtTime(0, false), 40, 0.01, "Controller opacity fades the cards");
        acRemoveCarouselInstance(result.id);
        assertRestored(cards, "2D vertical remove");
        if (scope === "2D") return;
        // 3D: a vertical Line runs down the Y axis in world space.
        var cards3D = addCards(comp, 5, "Vertical3D");
        var result3D = create(comp, cards3D, "3D", "linear", {spacing: 100, direction: 2});
        assertLive(comp, result3D.id, cards3D, "3D vertical");
        for (var i = 0; i < 3; i++) {
            var world = worldPosition(comp, cards3D[i], 0);
            near(world[0], 640, 0.5, "3D vertical card " + i + " X");
            near(world[1], 360 + i * 100, 0.5, "3D vertical card " + i + " Y");
            near(world[2], 0, 0.5, "3D vertical card " + i + " Z");
        }
        lookCheck(comp, cards3D, {maxRoll: 2, minFacing: 0.2, samples: 7}, "3D vertical");
        acLayerTransformProperty(rig(comp, result3D.id).controller, "ADBE Scale").setValue([50, 50, 50]);
        near(acLayerTransformProperty(cards3D[0], "ADBE Scale").valueAtTime(0, false)[0], 50, 0.01, "3D controller scale sizes the cards");
        near(worldPosition(comp, cards3D[2], 0)[1], 460, 0.5, "3D controller scale halves Spacing");
    });

    test("Path follows the chosen layer and falls back to a Line", function () {
        var comp = addComp("path follow");
        var cards = addCards(comp, 5, "Path card");
        var path = addPathLayer(comp, [[-500, 100], [500, 100]], false);
        var result = create(comp, cards, "2D", "path", {spacing: 200});
        var first = screenPosition(comp, cards[0], 0);
        near(first[0], 640, 1, "Without a path layer the front card X");
        near(first[1], 360, 1, "Without a path layer the front card Y");
        var info = rig(comp, result.id);
        info.effect.property(acSchemaIndex("2D", "path").pathLayer).setValue(path.index);
        assertLive(comp, result.id, cards, "path set");
        var onPath = screenPosition(comp, cards[0], 0);
        near(onPath[0], 640, 1, "Front card at path midpoint X");
        near(onPath[1], 460, 1, "Front card on path Y");
        var next = screenPosition(comp, cards[1], 0);
        near(next[0], 840, 1, "Next card spaced along the path");
        near(next[1], 460, 1, "Next card on path Y");
        info = rig(comp, result.id);
        info.effect.property(acSchemaIndex("2D", "path").pathLayer).setValue(info.controller.index);
        var self = screenPosition(comp, cards[0], 0);
        near(self[1], 360, 1, "A self-referencing Path falls back to a Line");
        path.remove();
        var deleted = screenPosition(comp, cards[0], 0);
        near(deleted[1], 360, 1, "A deleted path layer falls back to a Line");
    });

    test("Closed 3D path loops seamlessly", function () {
        if (scope === "2D") return;
        var comp = addComp("path closed");
        var cards = addCards(comp, 6, "Loop card");
        var path = addPathLayer(comp, [[-400, -150], [400, -150], [400, 150], [-400, 150]], true);
        var result = create(comp, cards, "3D", "path", {spacing: 366.6667, speed: 1});
        rig(comp, result.id).effect.property(acSchemaIndex("3D", "path").pathLayer).setValue(path.index);
        assertLive(comp, result.id, cards, "closed path");
        lookCheck(comp, cards, {maxRoll: 2, inFrame: true, samples: 31}, "closed path");
        var a = screenPosition(comp, cards[0], 0);
        var b = screenPosition(comp, cards[0], 6);
        near(a[0], b[0], 0.5, "Six card steps loop back X");
        near(a[1], b[1], 0.5, "Six card steps loop back Y");
    });

    test("Bake and Remove restore the cards", function () {
        var comp = addComp("bake remove");
        var cards = addCards(comp, 4, "Bake");
        var result = create(comp, cards, "3D", "ellipse", {speed: 1});
        var expected = acLayerTransformProperty(cards[2], "ADBE Position").valueAtTime(comp.time, false);
        var baked = acBakeCarouselInstance(result.id, "frame");
        assert(baked.cards === 4 && acFindControllerById(comp, result.id) === null, "Frame Bake left the rig.");
        var position = acLayerTransformProperty(cards[2], "ADBE Position");
        assert(!position.expression && position.numKeys === 0, "Frame Bake left an expression or keys.");
        near(position.value[0], expected[0], 0.01, "Frame Bake kept the position");
        assert(!acReadMetadata(cards[2].comment).present, "Frame Bake left metadata.");

        var curveCards = addCards(comp, 6, "Curve");
        var curve = create(comp, curveCards, "2D", "ellipse", {speed: 1});
        comp.workAreaStart = 0;
        comp.workAreaDuration = 2;
        var curveProperty = acLayerTransformProperty(curveCards[1], "ADBE Position");
        var curveTimes = [0.25, 0.7, 1.1, 1.55, 1.9];
        var curveExpected = [];
        for (var ct = 0; ct < curveTimes.length; ct++) curveExpected.push(curveProperty.valueAtTime(curveTimes[ct], false));
        acBakeCarouselInstance(curve.id, "workArea");
        var curveBaked = acLayerTransformProperty(curveCards[1], "ADBE Position");
        assert(curveBaked.numKeys > 2, "Curved work area Bake kept only the end keys.");
        for (var cb = 0; cb < curveTimes.length; cb++) {
            var curveActual = curveBaked.valueAtTime(curveTimes[cb], false);
            near(curveActual[0], curveExpected[cb][0], 1, "Curved Bake X at " + curveTimes[cb]);
            near(curveActual[1], curveExpected[cb][1], 1, "Curved Bake Y at " + curveTimes[cb]);
        }

        var moreCards = addCards(comp, 4, "Work");
        var second = create(comp, moreCards, "2D", "linear", {speed: 1});
        comp.workAreaStart = 0;
        comp.workAreaDuration = 1;
        acBakeCarouselInstance(second.id, "workArea");
        assert(acLayerTransformProperty(moreCards[0], "ADBE Position").numKeys > 1, "Work area Bake made no keys.");
        assert(acLayerTransformProperty(moreCards[0], "ADBE Opacity").numKeys === 0, "Static Opacity was keyed.");

        var thirdCards = addCards(comp, 4, "Remove");
        var third = create(comp, thirdCards, "3D", "linear");
        var controller = acFindControllerById(comp, third.id);
        acRemoveCarouselInstance(third.id);
        assertRestored(thirdCards, "remove");
        var gone = true;
        try { if (controller.name) gone = false; } catch (e) {}
        assert(gone, "Remove left a plain controller.");
    });

    test("Work area Bake follows a Line card through its wrap", function () {
        var modes = ["2D", "3D"];
        for (var m = 0; m < modes.length; m++) {
            var comp = addComp("line bake " + modes[m]);
            var cards = addCards(comp, 5, "Line");
            var result = create(comp, cards, modes[m], "linear", {speed: 2});
            comp.workAreaStart = 0;
            comp.workAreaDuration = 3;
            var live = [];
            var c, f;
            for (c = 0; c < cards.length; c++) {
                live.push([]);
                for (f = 0; f < 90; f++) live[c].push(acLayerTransformProperty(cards[c], "ADBE Position").valueAtTime(f / 30, false));
            }
            acBakeCarouselInstance(result.id, "workArea");
            for (c = 0; c < cards.length; c++) {
                var baked = acLayerTransformProperty(cards[c], "ADBE Position");
                assert(baked.numKeys > 2, "The Line card never wrapped.");
                for (var k = 1; k <= baked.numKeys; k++) assert(!baked.keySpatialAutoBezier(k), "A baked path is still curved.");
                for (f = 0; f < 90; f++) near(acValueDistance(baked.valueAtTime(f / 30, false), live[c][f]), 0, 1, modes[m] + " Line Bake card " + c + " frame " + f);
            }
        }
    });

    test("Cards with separated Position are refused", function () {
        var comp = addComp("separated");
        var cards = addCards(comp, 5, "Separated");
        acLayerTransformProperty(cards[4], "ADBE Position").dimensionsSeparated = true;
        var message = "";
        try { create(comp, cards, "2D", "linear"); } catch (e) { message = e.description; }
        assert(message.indexOf("separated Position") !== -1, "Create said: " + message);
        assert(comp.numLayers === 5 && acLayerTransformProperty(cards[0], "ADBE Position").expression === "", "The refusal changed something.");
        var result = create(comp, cards.slice(0, 4), "2D", "linear");
        selectOnly(comp, [cards[4]]);
        message = "";
        try { acAddSelectedCards(result.id); } catch (e2) { message = e2.description; }
        assert(message.indexOf("separated Position") !== -1, "Add said: " + message);
    });

    test("Actions work on locked rig layers and keep them locked", function () {
        var comp = addComp("locked");
        var cards = addCards(comp, 5, "Locked");
        function lockAll(id) {
            for (var i = 0; i < cards.length; i++) cards[i].locked = true;
            acFindControllerById(comp, id).locked = true;
        }
        function assertLocked(label) {
            for (var i = 0; i < cards.length; i++) assert(cards[i].locked, label + " left a card unlocked.");
        }
        var result = create(comp, cards, "2D", "linear", {speed: 1});
        lockAll(result.id);
        acOrderCarousel(result.id);
        assertLocked("Order");
        var ids = [];
        for (var r = cards.length - 1; r >= 0; r--) ids.push(cards[r].id);
        acReorderCards(result.id, ids);
        assertLocked("Reorder");
        acReleaseCard(result.id, cards[0].id);
        assertLocked("Release");
        acRemoveCarouselInstance(result.id);
        assertLocked("Remove");
        assert(comp.numLayers === 5, "Remove left the locked controller.");
        for (var u = 0; u < cards.length; u++) cards[u].locked = false;
        assertRestored(cards, "locked remove");
        result = create(comp, cards, "3D", "linear", {speed: 1});
        lockAll(result.id);
        comp.workAreaDuration = 1;
        acBakeCarouselInstance(result.id, "workArea");
        assertLocked("Bake");
        assert(comp.numLayers === 5, "Bake left the locked controller.");
    });

    test("Remove detaches a controller the user added to", function () {
        var comp = addComp("detach");
        var cards = addCards(comp, 4, "Detach");
        var result = create(comp, cards, "3D", "linear");
        var controller = acFindControllerById(comp, result.id);
        controller.property("ADBE Effect Parade").addProperty("ADBE Slider Control");
        acRemoveCarouselInstance(result.id);
        assert(controller.property("ADBE Effect Parade").numProperties === 1, "Detach removed the user effect or kept ours.");
        assert(!acReadMetadata(controller.comment).present && !acHasControllerMarker(controller, result.id), "Detach kept ownership.");
        assertRestored(cards, "detach");
    });

    test("Remove cleans up a rig changed by hand", function () {
        var comp = addComp("damaged remove");
        var cards = addCards(comp, 5, "Damaged");
        var result = create(comp, cards, "2D", "ellipse");
        var gone = cards[4];
        cards = cards.slice(0, 4);
        gone.remove();
        acLayerTransformProperty(cards[1], "ADBE Opacity").expressionEnabled = false;
        var threw = false;
        try { acResolveInstance(comp, result.id); } catch (e) { threw = true; }
        assert(threw, "A damaged rig still resolved as healthy.");
        var removed = acRemoveCarouselInstance(result.id);
        assert(removed.cards === 4, "Remove did not find the remaining cards.");
        assertRestored(cards, "damaged remove");
        assert(acFindControllerById(comp, result.id) === null, "Remove left the controller.");
        var again = false;
        try { acRemoveCarouselInstance(result.id); } catch (e2) { again = e2.description.indexOf("no longer exists") !== -1; }
        assert(again, "A second Remove did not report the rig is gone.");
    });

    test("Add, release, and reorder keep settings and keys", function () {
        var comp = addComp("card list");
        var cards = addCards(comp, 5, "List");
        var result = create(comp, cards, "3D", "ellipse", {width: 1000});
        var index = acSchemaIndex("3D", "ellipse");
        var front = rig(comp, result.id).effect.property(index.frontCard);
        front.setValueAtTime(0, 0);
        front.setValueAtTime(2, 3);
        setting(comp, result.id, "otherScale", 70);

        var extra = addCards(comp, 2, "Extra");
        selectOnly(comp, extra);
        var added = acAddSelectedCards(result.id);
        assert(added.added === 2 && added.cards === 7, "Add did not append two cards.");
        var info = assertLive(comp, result.id, cards.concat(extra), "add");
        assert(info.cards[5] === extra[0] && info.cards[6] === extra[1], "Added cards are not at the end.");

        acReleaseCard(result.id, cards[1].id);
        info = assertLive(comp, result.id, [cards[0], cards[2], cards[3], cards[4], extra[0], extra[1]], "release");
        assertRestored([cards[1]], "released card");

        var reversed = [];
        for (var i = info.cards.length - 1; i >= 0; i--) reversed.push(info.cards[i].id);
        acReorderCards(result.id, reversed);
        info = assertLive(comp, result.id, info.cards, "reorder");
        assert(info.cards[0] === extra[1], "Reorder did not put the last card first.");
        var effect = info.effect;
        assert(effect.property(index.frontCard).numKeys === 2, "Card edits changed Front Card keys.");
        near(effect.property(index.width).value, 1000, 0.01, "Card edits changed Width");
        near(effect.property(index.otherScale).value, 70, 0.01, "Card edits changed Other Cards Scale");
        var threw = false;
        try { acReleaseCard(result.id, info.cards[0].id); acReleaseCard(result.id, info.cards[1].id); acReleaseCard(result.id, info.cards[2].id); } catch (e) { threw = true; }
        assert(threw && rig(comp, result.id).cards.length === 4, "Release went below four cards.");
    });

    test("Refusals change nothing", function () {
        var comp = addComp("refusals");
        var few = addCards(comp, 3, "Few");
        var layersBefore = comp.numLayers;
        var threw = false;
        try { create(comp, few, "3D", "linear"); } catch (e) { threw = String(e.description).indexOf("at least four") !== -1; }
        assert(threw && comp.numLayers === layersBefore, "Too few cards was not refused cleanly.");

        var protectedCards = addCards(comp, 4, "Protected");
        acLayerTransformProperty(protectedCards[2], "ADBE Scale").expression = "value;";
        layersBefore = comp.numLayers;
        threw = false;
        try { create(comp, protectedCards, "2D", "ellipse"); } catch (e2) { threw = true; }
        assert(threw && comp.numLayers === layersBefore, "Existing expressions were not refused.");
        assert(acLayerTransformProperty(protectedCards[2], "ADBE Scale").expression === "value;", "User expression changed.");
        for (var i = 0; i < protectedCards.length; i++) assert(!acReadMetadata(protectedCards[i].comment).present, "Refused Create left metadata.");

        var engine = app.project.expressionEngine;
        var legacyCards = addCards(comp, 4, "Legacy");
        threw = false;
        try {
            app.project.expressionEngine = "extendscript";
            try { create(comp, legacyCards, "3D", "linear"); } catch (e3) { threw = String(e3.description).indexOf("Expressions to JavaScript") !== -1; }
        } finally {
            app.project.expressionEngine = engine;
        }
        assert(threw, "The Legacy engine was not refused with its message.");
        assert(!acReadMetadata(legacyCards[0].comment).present && legacyCards[0].threeDLayer === false, "Legacy refusal changed a card.");
    });

    test("Two rigs stay isolated; old and unknown resources are ignored", function () {
        var comp = addComp("isolation");
        var oldController = comp.layers.addShape();
        oldController.comment = "AC9|id=ac_old|mode=3D|layout=ring|role=Controller|sum=1|END";
        var unrelated = comp.layers.addShape();
        unrelated.comment = "User note AC10-lookalike";
        var a = addCards(comp, 4, "A");
        var first = create(comp, a, "3D", "linear");
        var b = addCards(comp, 4, "B");
        var second = create(comp, b, "2D", "ellipse");
        acFindControllerById(comp, first.id).name = "Same name";
        acFindControllerById(comp, second.id).name = "Same name";
        assert(acFindManagedCarousels(comp).length === 2, "Rig discovery found the wrong rigs.");
        acRemoveCarouselInstance(first.id);
        assertLive(comp, second.id, b, "second after first removed");
        assert(oldController.comment.indexOf("AC9|") === 0 && unrelated.comment === "User note AC10-lookalike", "Old or unrelated comments changed.");
    });

    test("v10 rigs are ignored", function () {
        var comp = addComp("v10 ignored");
        var v10Ctrl = comp.layers.addShape();
        v10Ctrl.comment = "AC10|id=ac_v10|mode=2D|shape=linear|role=Controller|sum=1|END";
        v10Ctrl.property("ADBE Marker").setValueAtTime(0, new MarkerValue("AC10:ac_v10:Controller"));
        var cards = addCards(comp, 4, "V10Card");
        var v10Expr = "// AutoCarousel:v10:id=ac_v10\nvalue;";
        for (var i = 0; i < cards.length; i++) {
            cards[i].comment = "AC10|id=ac_v10|mode=2D|shape=linear|role=Card|slot=" + i + "|seed=10000|original3D=0|sum=1|END";
            acLayerTransformProperty(cards[i], "ADBE Position").expression = v10Expr;
        }
        assert(acFindManagedCarousels(comp).length === 0, "v10 rig was discovered by v11.");
        var removeThrew = false;
        try { acRemoveCarouselInstance("ac_v10"); } catch (e) { removeThrew = true; }
        assert(removeThrew, "v10 rig was removable by v11.");
        assert(acLayerTransformProperty(cards[0], "ADBE Position").expression === v10Expr, "v10 expression was modified.");
    });

    test("Controller marker uses parameters with empty comment and accepts 11.0/11.1 comment markers", function () {
        var comp = addComp("controller marker");
        var cards = addCards(comp, 4, "Marker");
        var result = create(comp, cards, "2D", "linear");
        var controller = acFindControllerById(comp, result.id);
        var markers = controller.property("ADBE Marker");
        assert(markers.numKeys === 1, "Expected 1 controller marker, got " + markers.numKeys);
        var mv = markers.keyValue(1);
        assert(mv.comment === "", "Controller marker comment should be empty, got: " + mv.comment);
        var params = mv.getParameters();
        assert(params && params.AutoCarousel === acControllerMarker(result.id), "Controller marker parameters missing AutoCarousel ID.");

        // Rewrite marker to the 11.0/11.1 comment form and verify host lookup & card expressions still work.
        markers.removeKey(1);
        markers.setValueAtTime(0, new MarkerValue(acControllerMarker(result.id)));
        assert(acHasControllerMarker(controller, result.id), "Host did not recognise 11.0/11.1 comment marker.");
        assert(acFindControllerById(comp, result.id) === controller, "acFindControllerById did not find 11.0/11.1 comment marker.");
        assertLive(comp, result.id, cards, "11.0/11.1 comment marker");
        var pos = acLayerTransformProperty(cards[0], "ADBE Position").valueAtTime(0, false);
        assert(pos && pos.length >= 2, "Card expression did not evaluate with 11.0/11.1 comment marker.");
        acRemoveCarouselInstance(result.id);
        assertRestored(cards, "controller marker remove");
    });

    test("RigStack shares Scale with synthetic ProxRig v10 block (both orders, Remove, Bake)", function () {
        var comp = addComp("rigstack synthetic");
        var prBlock = "// ProxRig:v10:pr_test:scale begin\nrigStackValue = (function (value) {\nreturn [value[0] * 1.5, value[1] * 1.5];\n})(rigStackValue);\n// ProxRig:v10 end";
        var prOnly = rigStackWith("", prBlock);

        // Order 1: ProxRig first, then AutoCarousel Create, then Remove.
        var cards1 = addCards(comp, 4, "PRFirst");
        for (var i = 0; i < cards1.length; i++) acLayerTransformProperty(cards1[i], "ADBE Scale").expression = prOnly;
        var res1 = create(comp, cards1, "2D", "linear", {otherScale: 80, frontCard: 0});
        assertLive(comp, res1.id, cards1, "ProxRig-first");
        var listed1 = acFindManagedCarousels(comp);
        assert(listed1.length === 1 && listed1[0].proxRigCards === 4, "Linked proxRigCards count wrong: " + (listed1[0] ? listed1[0].proxRigCards : "none"));
        var scale1 = acLayerTransformProperty(cards1[1], "ADBE Scale").valueAtTime(0, false);
        near(scale1[0], 120, 0.5, "ProxRig-first card 1 Scale X (80 * 1.5)");
        acRemoveCarouselInstance(res1.id);
        for (var r = 0; r < cards1.length; r++) {
            assert(acLayerTransformProperty(cards1[r], "ADBE Scale").expression === prOnly, "Remove did not preserve ProxRig block on " + cards1[r].name);
            assert(acLayerTransformProperty(cards1[r], "ADBE Position").expression === "", "Remove did not clear Position on " + cards1[r].name);
        }

        // Order 2: AutoCarousel first, then ProxRig spliced on Scale, then Frame Bake.
        var cards2 = addCards(comp, 4, "ACFirst");
        var res2 = create(comp, cards2, "2D", "linear", {otherScale: 80, frontCard: 0});
        for (var j = 0; j < cards2.length; j++) {
            var sProp = acLayerTransformProperty(cards2[j], "ADBE Scale");
            sProp.expression = rigStackWith(sProp.expression, prBlock);
        }
        assertLive(comp, res2.id, cards2, "AC-first");
        assert(acFindManagedCarousels(comp)[0].proxRigCards === 4, "AC-first proxRigCards wrong");
        acBakeCarouselInstance(res2.id, "frame");
        var bakedScaleProp = acLayerTransformProperty(cards2[1], "ADBE Scale");
        assert(bakedScaleProp.expression === prOnly, "Bake did not keep ProxRig-only stack on Scale");
        near(bakedScaleProp.valueAtTime(0, true)[0], 80, 0.5, "Baked base Scale X without ProxRig");
        near(bakedScaleProp.valueAtTime(0, false)[0], 120, 0.5, "Baked evaluated Scale X with ProxRig reaction");
    });

    test("Real ProxRig v10 reaction stacks with AutoCarousel", function () {
        // The sibling checkout, else a copy in the ignored tests/fixtures.
        var proxFile = new File(ACST_ROOT + "/../proxrig/ProxRig.jsx");
        if (!proxFile.exists) proxFile = new File(ACST_ROOT + "/tests/fixtures/ProxRig.jsx");
        if (!proxFile.exists) {
            proxRigSkipped = true;
            notes.push("SKIP Real ProxRig v10 reaction: ProxRig.jsx not found.");
            return;
        }
        $.global.__PROXRIG_TEST_MODE__ = true;
        $.evalFile(proxFile);
        var prApi = $.global.__PROXRIG_TEST_API__;
        assert(prApi && typeof prApi.createRig === "function", "ProxRig test API not exposed.");
        var comp = addComp("real proxrig");
        var cards = addCards(comp, 4, "PRCard");
        var res = create(comp, cards, "2D", "linear", {spacing: 200, otherScale: 80, frontCard: 0});
        var card1Pos = acLayerTransformProperty(cards[1], "ADBE Position").valueAtTime(0, false);
        var driver = comp.layers.addShape();
        driver.name = "PRDriver";
        acLayerTransformProperty(driver, "ADBE Position").setValue([card1Pos[0], card1Pos[1]]);
        var soloTarget = comp.layers.addShape();
        soloTarget.name = "PRSolo";
        acLayerTransformProperty(soloTarget, "ADBE Position").setValue([card1Pos[0], card1Pos[1]]);
        prApi.createRig(comp, [driver], [cards[0], cards[1], cards[2], cards[3], soloTarget], ["scale"]);
        assertLive(comp, res.id, cards, "real ProxRig");
        assert(acFindManagedCarousels(comp)[0].proxRigCards === 4, "Real ProxRig linked count wrong");
        var soloScale = acLayerTransformProperty(soloTarget, "ADBE Scale").valueAtTime(0, false)[0];
        var card1Scale = acLayerTransformProperty(cards[1], "ADBE Scale").valueAtTime(0, false)[0];
        near(card1Scale, 80 * (soloScale / 100), 0.5, "Card 1 scale did not evaluate as carousel scale x ProxRig reaction");
    });

    test("2D Order puts the front card on top", function () {
        var comp = addComp("order");
        var cards = addCards(comp, 5, "Order");
        var result = create(comp, cards, "2D", "ellipse", {frontCard: 2});
        var created = rig(comp, result.id);
        var first = null;
        for (var c = 0; c < created.cards.length; c++) if (first === null || created.cards[c].index < first.index) first = created.cards[c];
        assert(first === cards[2], "2D Create did not stack the front card on top.");
        setting(comp, result.id, "frontCard", 4);
        acOrderCarousel(result.id);
        cards = [cards[4], cards[3], cards[2], cards[1], cards[0]];
        var info = rig(comp, result.id);
        var top = null;
        for (var i = 0; i < info.cards.length; i++) if (top === null || info.cards[i].index < top.index) top = info.cards[i];
        assert(top === cards[0], "Order did not put the front card on top.");
    });

    test("Parented cards land on the rig", function () {
        var comp = addComp("parented");
        var parent = comp.layers.addShape();
        acLayerTransformProperty(parent, "ADBE Position").setValue([500, 300]);
        acLayerTransformProperty(parent, "ADBE Scale").setValue([-120, 80]);
        acLayerTransformProperty(parent, "ADBE Rotate Z").setValue(17);
        var cards = addCards(comp, 4, "Child");
        cards[1].parent = parent;
        var result = create(comp, cards, "2D", "linear", {frontCard: 1});
        assertLive(comp, result.id, cards, "2D parented");
        var p = screenPosition(comp, cards[1], 0);
        near(p[0], 640, 0.5, "Parented 2D front card X");
        near(p[1], 360, 0.5, "Parented 2D front card Y");
        lookCheck(comp, cards, {samples: 3}, "2D parented");
        if (scope === "2D") return;
        var parent3D = comp.layers.addShape();
        parent3D.threeDLayer = true;
        acLayerTransformProperty(parent3D, "ADBE Orientation").setValue([20, 35, 10]);
        var cards3D = addCards(comp, 4, "Child3D");
        cards3D[0].threeDLayer = true;
        cards3D[0].parent = parent3D;
        var result3D = create(comp, cards3D, "3D", "ellipse");
        assertLive(comp, result3D.id, cards3D, "3D parented");
        lookCheck(comp, cards3D, {maxRoll: 2, minFacing: 0.2, samples: 3}, "3D parented");
    });

    // The panel bridge, called with JSON text exactly as the panel sends it.
    test("Bridge endpoints answer the panel", function () {
        var comp = addComp("bridge");
        function call(fn, payload) {
            var text = fn(payload === undefined ? undefined : acHostJsonValue(payload, 0));
            return eval("(" + text + ")");
        }
        var empty = call(cepGetContext);
        assert(empty.ok && empty.data.compId === String(comp.id) && empty.data.carousels.length === 0, "Context is wrong for an empty comp.");
        var cards = addCards(comp, 5, "Bridge");
        selectOnly(comp, cards);
        var context = call(cepGetContext);
        assert(context.data.usable2D === 5 && context.data.usable3D === 5, "Usable counts are wrong.");
        var stale = call(cepCreateCarousel, {expectedCompId: "999999", mode: "2D", shape: "linear", values: {}});
        assert(!stale.ok && stale.summary.indexOf("active composition changed") !== -1, "A stale comp was not refused.");
        var bad = call(cepCreateCarousel, {expectedCompId: String(comp.id), mode: "2D", shape: "linear", values: {pathLayer: 1}});
        assert(!bad.ok && bad.summary.indexOf("Unknown setting") !== -1, "An invalid setting was not refused.");
        var created = call(cepCreateCarousel, {expectedCompId: String(comp.id), mode: "2D", shape: "ellipse", values: AC_PRESETS[3].values});
        assert(created.ok && created.code === "CREATED" && created.summary === "Created Carousel 1 with 5 cards.", "Create answered " + created.summary);
        var id = created.data.id;
        var listed = call(cepGetContext).data.carousels[0];
        assert(listed.id === id && listed.healthy && listed.cards.length === 5 && listed.cards[0].layerId === cards[0].id, "The rig is not listed with its cards.");
        var target = {expectedCompId: String(comp.id), id: id};
        assert(call(cepSelectController, target).ok && comp.selectedLayers.length === 1 && comp.selectedLayers[0] === rig(comp, id).controller, "Choosing the rig did not select its controller.");
        var ids = [];
        for (var i = listed.cards.length - 1; i >= 0; i--) ids.push(listed.cards[i].layerId);
        assert(call(cepReorderCards, {expectedCompId: String(comp.id), id: id, layerIds: ids}).ok, "Reorder failed.");
        assert(rig(comp, id).cards[0] === cards[4], "Reorder did not apply.");
        assert(call(cepSelectCard, {expectedCompId: String(comp.id), id: id, layerId: cards[2].id}).ok && comp.selectedLayers[0] === cards[2], "Card select failed.");
        var released = call(cepReleaseCard, {expectedCompId: String(comp.id), id: id, layerId: cards[2].id});
        assert(released.ok && released.summary === "Released Bridge 3.", "Release answered " + released.summary);
        selectOnly(comp, [cards[2]]);
        assert(call(cepAddCards, target).summary === "Added 1 card.", "Add did not report one card.");
        assert(call(cepOrderCarousel, target).ok, "Order failed.");
        var baked = call(cepBakeCarousel, {expectedCompId: String(comp.id), id: id, kind: "frame"});
        assert(baked.ok && baked.summary === "Baked the current frame." && call(cepGetContext).data.carousels.length === 0, "Bake through the bridge failed.");
        var gone = call(cepRemoveCarousel, target);
        assert(!gone.ok && gone.summary.indexOf("no longer exists") !== -1, "A baked rig was still removable.");
    });

    if (scope !== "2D") {
        test("Towards Camera faces an active camera", function () {
            var comp = addComp("camera");
            var camera = comp.layers.addCamera("ACST camera", [640, 360]);
            acLayerTransformProperty(camera, "ADBE Position").setValue([900, 200, -1600]);
            var cards = addCards(comp, 6, "Cam");
            var result = create(comp, cards, "3D", "sphere", {autoOrient: 2, speed: 0.5});
            assertLive(comp, result.id, cards, "camera");
            lookCheck(comp, cards, {maxRoll: 5, minFacing: 0.99, samples: 13}, "Towards Camera");
        });

        // The reported v9 case translated: Ring (Ellipse 3D), Radius 622,
        // Tilt X -38, Tilt Y 150 (now the controller's rotation), Speed -0.3,
        // no camera.
        test("Reported tilted Ring case is never mirrored or flipped", function () {
            var comp = addComp("reported ring");
            comp.duration = 10;
            var cards = addCards(comp, 8, "Reported");
            for (var orient = 1; orient <= AC_ORIENT_3D.length; orient++) {
                var result = create(comp, cards, "3D", "ellipse", {width: 1244, depth: 1244, speed: -0.3, autoOrient: orient}, {rotation: [-38, 150, 0], scale: 50});
                assertLive(comp, result.id, cards, "reported " + orient);
                lookCheck(comp, cards, {samples: 41, maxRoll: orient === 2 ? 5 : undefined}, "Facing " + AC_ORIENT_3D[orient - 1]);
                acRemoveCarouselInstance(result.id);
            }
        });
    }

    try { if (userActiveItem) userActiveItem.openInViewer(); } catch (restoreError) {}
    var summary = "AutoCarousel self-test: " + passed + " passed, " + failed + " failed.";
    if (proxRigSkipped) summary += " Real ProxRig case skipped (ProxRig.jsx not found).";
    var notesFile = new File(Folder.temp.fsName + "/AutoCarousel-SelfTest-notes.txt");
    if (notesFile.open("w")) {
        notesFile.encoding = "UTF-8";
        notesFile.write(summary + "\n" + failures.concat(notes).join("\n") + "\n");
        notesFile.close();
    }
    if (unattended) {
        $.global.AE_SELFTEST.report(failed === 0, summary, failures.concat(notes));
    } else {
        alert(summary + "\n\n" + failures.concat(notes).join("\n"));
    }
}());
