//@target aftereffects
//@include "../AutoCarousel-CEP/jsx/CarouselShared.jsx"
//@include "../AutoCarousel-CEP/jsx/Carousel3D.jsx"
//@include "../AutoCarousel-CEP/jsx/PathCarousel.jsx"
//@include "AutoCarousel-LookChecks.jsx"

(function autoCarouselV9SelfTest() {
    var scope = typeof ACST_SCOPE === "string" ? ACST_SCOPE : "COMBINED";
    var passed = 0;
    var failed = 0;
    var failures = [];
    var notes = [];
    var unattended = !!($.global.AE_SELFTEST && $.global.AE_SELFTEST.unattended);
    var testComps = [];

    function test(name, callback) {
        try {
            callback();
            passed++;
        } catch (error) {
            failed++;
            failures.push("FAIL " + name + ": " + (error && error.description ? error.description : String(error)));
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
    function addCards(comp, count, prefix) {
        var cards = [];
        for (var i = 0; i < count; i++) {
            var layer = comp.layers.addShape();
            acstAddCardShape(layer);
            layer.name = prefix + " " + (i + 1);
            layer.label = (i % 8) + 1;
            acLayerTransformProperty(layer, "ADBE Position").setValue([
                180 + i * 90,
                260 + (i % 2) * 80
            ]);
            cards.push(layer);
        }
        return cards;
    }
    function selectOnly(comp, layers) {
        for (var i = 1; i <= comp.numLayers; i++) comp.layer(i).selected = false;
        for (var j = 0; j < layers.length; j++) layers[j].selected = true;
    }
    function addComp(name) {
        var comp = app.project.items.addComp("ACST " + name, 1280, 720, 1, 4, 30);
        testComps.push(comp);
        comp.openInViewer();
        return comp;
    }
    function expectedNames(layout) {
        return acV9ControlNames(layout).join("|");
    }
    function actualNames(controller) {
        var effects = acEffects(controller);
        var names = [];
        for (var i = 1; i <= effects.numProperties; i++) names.push(effects.property(i).name);
        return names.join("|");
    }
    function countCameras(comp) {
        var count = 0;
        for (var i = 1; i <= comp.numLayers; i++) {
            try { if (comp.layer(i).matchName === "ADBE Camera Layer") count++; } catch (error) {}
        }
        return count;
    }

    if (!app.project) throw new Error("Open a project before running the AutoCarousel self-test.");
    var userActiveItem = app.project.activeItem;

    if (scope !== "2D") {
        var layouts = ["ring", "globe", "depth"];
        for (var li = 0; li < layouts.length; li++) {
            (function (layout) {
                test("3D " + layout + " creation contract", function () {
                    var comp = addComp("AC v9 test " + layout);
                    var cards = addCards(comp, 6, layout);
                    selectOnly(comp, cards);
                    var options = {
                        layout: layout,
                        radius: 480,
                        arc: 220,
                        tiltX: 18,
                        tiltY: -12,
                        length: 1200,
                        width: 500,
                        speed: -0.5
                    };
                    var result = build3DCarousel(options);
                    var controller = acFindControllerById(comp, result.id);
                    assert(controller !== null, "Controller was not found.");
                    assert(actualNames(controller) === expectedNames(layout), "Visible controls differ from the v9 contract.");
                    assert(countCameras(comp) === 0, "Create added a camera.");
                    assert(acOwnedCards(comp, result.id).length === 6, "Card ownership count is wrong.");
                    controller.name = "User renamed controller";
                    assert(acFindControllerById(comp, result.id) === controller, "Rename broke immutable lookup.");
                    for (var i = 0; i < cards.length; i++) {
                        var position = acLayerTransformProperty(cards[i], "ADBE Position");
                        var orientation = acLayerTransformProperty(cards[i], "ADBE Orientation");
                        assert(!position.expressionError && !orientation.expressionError, "A generated expression has an error.");
                    }
                    acRemoveCarouselInstance(result.id);
                    assert(acFindControllerById(comp, result.id) === null, "Remove left the controller.");
                    for (var j = 0; j < cards.length; j++) {
                        assert(!acReadMetadata(cards[j].comment).present, "Remove left card metadata.");
                        assert(cards[j].threeDLayer === false, "Remove did not restore 2D state.");
                    }
                });
            }(layouts[li]));
        }
    }

    test("2D ellipse creation and Frame Bake", function () {
        var comp = addComp("AC v9 test ellipse");
        var parent = comp.layers.addShape();
        parent.name = "Transformed parent";
        acLayerTransformProperty(parent, "ADBE Position").setValue([600, 350]);
        acLayerTransformProperty(parent, "ADBE Scale").setValue([-120, 80]);
        acLayerTransformProperty(parent, "ADBE Rotate Z").setValue(17);
        var cards = addCards(comp, 6, "Ellipse");
        cards[0].parent = parent;
        cards[1].parent = parent;
        selectOnly(comp, cards);
        var result = buildPathCarousel({
            width: 900,
            height: 360,
            depth: 65,
            align: true,
            offset: 12,
            focus: 50,
            speed: 0
        });
        var controller = acFindControllerById(comp, result.id);
        assert(controller !== null, "2D controller was not found.");
        assert(actualNames(controller) === expectedNames("ellipse"), "2D visible controls differ from the v9 contract.");
        assert(comp.numLayers === 8, "Create added a path helper or project layer.");
        for (var i = 0; i < cards.length; i++) {
            var props = acControlledProperties(cards[i], "2D");
            for (var p = 0; p < props.length; p++) assert(!props[p].expressionError, "2D expression error on " + cards[i].name);
        }
        var ordered = acOrderEllipse(result.id);
        assert(ordered.cards === 6, "Order did not process every owned card.");
        var baked = acBakeCarouselInstance(result.id, "frame");
        assert(baked.cards === 6 && acFindControllerById(comp, result.id) === null, "Frame Bake did not detach the rig.");
        for (var j = 0; j < cards.length; j++) {
            var bakedProps = acControlledProperties(cards[j], "2D");
            for (var q = 0; q < bakedProps.length; q++) assert(!bakedProps[q].expression, "Frame Bake left a live expression.");
        }
    });

    test("Multiple instances remain isolated after rename and Remove", function () {
        var comp = addComp("AC v9 multi-instance");
        var firstCards = addCards(comp, 4, "First");
        selectOnly(comp, firstCards);
        var first = buildPathCarousel({width: 700, height: 400});
        var secondCards = addCards(comp, 4, "Second");
        selectOnly(comp, secondCards);
        var second = buildPathCarousel({width: 850, height: 300});
        acFindControllerById(comp, first.id).name = "Duplicate display";
        acFindControllerById(comp, second.id).name = "Duplicate display";
        assert(acFindManagedCarousels(comp).length === 2, "Duplicate display names collapsed instances.");
        acRemoveCarouselInstance(first.id);
        assert(acFindControllerById(comp, second.id) !== null, "Removing one instance changed another.");
        assert(acOwnedCards(comp, second.id).length === 4, "Second membership changed.");
        acRemoveCarouselInstance(second.id);
    });

    test("Old and unrelated resources are ignored", function () {
        var comp = addComp("AC v9 ownership refusal");
        var old = comp.layers.addShape();
        old.name = "Old controller";
        old.comment = "AC_META:v8|id=ac_old|role=Controller|end";
        var unrelated = comp.layers.addShape();
        unrelated.comment = "User note AC9-lookalike";
        assert(acFindManagedCarousels(comp).length === 0, "Old or lookalike resources were adopted.");
        assert(old.comment.indexOf("AC_META:v8") === 0, "Old metadata was changed.");
    });

    test("Existing transform expressions refuse Create without mutation", function () {
        var comp = addComp("AC v9 expression refusal");
        var cards = addCards(comp, 4, "Protected");
        acLayerTransformProperty(cards[0], "ADBE Position").expression = "value;";
        selectOnly(comp, cards);
        var threw = false;
        try { buildPathCarousel({width: 800, height: 400}); } catch (error) { threw = true; }
        assert(threw, "Create overwrote a user expression.");
        assert(acFindManagedCarousels(comp).length === 0, "Refused Create left a controller.");
        assert(acLayerTransformProperty(cards[0], "ADBE Position").expression === "value;", "User expression changed.");
    });

    test("Look checks flag a mirrored card and pass a plain one", function () {
        var comp = addComp("look check sanity");
        var cards = addCards(comp, 2, "Sanity");
        for (var i = 0; i < cards.length; i++) {
            cards[i].threeDLayer = true;
            acLayerTransformProperty(cards[i], "ADBE Position").setValue([400 + i * 400, 360, 0]);
        }
        acLayerTransformProperty(cards[1], "ADBE Scale").setValue([-100, 100, 100]);
        var frames = acstSampleCards(comp, cards, [0, 1]);
        var issues = acstLookIssues(comp, frames, {maxRoll: 10, inFrame: true}).join("\n");
        assert(issues.indexOf("card 1") === -1, "A plain card was flagged: " + issues);
        assert(issues.indexOf("card 2 mirrored") !== -1, "A mirrored card was not flagged.");
        assert(issues.indexOf("card 2 not upright") !== -1, "A mirrored card read as upright.");
    });

    if (scope !== "2D") {
        // The reported v9 case: Ring, Radius 622, Tilt X -38, Tilt Y 150,
        // Speed -0.3, no camera. v9 is not changed, so this records what the
        // look checks see instead of failing.
        test("v9 reported Ring case look diagnostics", function () {
            var comp = addComp("v9 reported ring");
            comp.duration = 10;
            var cards = addCards(comp, 8, "Reported");
            selectOnly(comp, cards);
            var result = build3DCarousel({layout: "ring", radius: 622, arc: 360, tiltX: -38, tiltY: 150, speed: -0.3});
            var frames = acstSampleCards(comp, cards, acstSampleTimes(comp, 21));
            var issues = acstLookIssues(comp, frames, {
                minFacing: 0.5,
                maxRoll: 10,
                inFrame: true,
                frontCard: function (time) {
                    var slot = (Math.round(-0.3 * time) % cards.length + cards.length) % cards.length;
                    return slot;
                }
            });
            var camProbe = comp.layers.addShape();
            var camPoint = camProbe.property("ADBE Effect Parade").addProperty("ADBE Point3D Control").property(1);
            camPoint.expression = "thisComp.activeCamera === null ? [-1, -1, -1] : thisComp.activeCamera.toWorld([0, 0, 0]);";
            var camValue = camPoint.valueAtTime(0, false);
            var orientation = acLayerTransformProperty(cards[0], "ADBE Orientation").valueAtTime(0, false);
            notes.push("v9 reported Ring case: expression activeCamera " + (camValue[0] === -1 ? "is null" : "at [" + camValue.join(", ") + "]") +
                "; card 1 Orientation [" + orientation.join(", ") + "]");
            camProbe.remove();
            notes.push("v9 reported Ring case (" + result.cards + " cards, no camera): " + (issues.length ? issues.length + " issues" : "no issues"));
            for (var i = 0; i < issues.length; i++) notes.push("  " + issues[i]);
        });
    }

    try { if (userActiveItem) userActiveItem.openInViewer(); } catch (restoreError) {}
    var summary = "AutoCarousel self-test: " + passed + " passed, " + failed + " failed.";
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
