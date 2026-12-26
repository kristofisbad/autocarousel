//@target aftereffects
// AutoCarousel preset render step, driven by scripts/render-presets.mjs.
// ACRP = {action: "setup", index: n} (or preset: {mode, shape, name, values})
// builds one 1920x1080 comp ("ACRP ...")
// with seven colored cards, creates preset n, and shows it maximized in the
// viewer for a window screenshot. ACRP = {action: "cleanup"} removes every
// ACRP comp and restores the viewer.
(function autoCarouselRenderPreset() {
    var lines = [];
    var ok = true;
    function removeOwnComps() {
        for (var i = app.project.numItems; i >= 1; i--) {
            var item = app.project.item(i);
            if (item instanceof CompItem && item.name.indexOf("ACRP ") === 0) item.remove();
        }
    }
    try {
        if (!app.project) throw new Error("Open a project first.");
        if (ACRP.action === "cleanup") {
            try { if (app.activeViewer) app.activeViewer.maximized = false; } catch (e) {}
            removeOwnComps();
            lines.push("cleaned");
        } else {
            removeOwnComps();
            var preset = ACRP.preset || AC_PRESETS[ACRP.index];
            var comp = app.project.items.addComp("ACRP " + preset.mode + " " + preset.shape + " " + preset.name, 1920, 1080, 1, 5, 30);
            comp.bgColor = [0.12, 0.13, 0.15];
            var colors = [[0.89, 0.42, 0.30], [0.84, 0.85, 0.87], [0.36, 0.62, 0.90], [0.55, 0.80, 0.48], [0.93, 0.78, 0.33], [0.67, 0.50, 0.86], [0.40, 0.80, 0.78]];
            var cards = [];
            for (var c = 0; c < 7; c++) {
                var layer = comp.layers.addShape();
                layer.name = "Card " + c;
                var contents = layer.property("ADBE Root Vectors Group");
                contents.addProperty("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").setValue([420, 260]);
                layer.property("ADBE Root Vectors Group").addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(colors[c]);
                cards.push(layer);
            }
            comp.openInViewer();
            for (var s = 1; s <= comp.numLayers; s++) comp.layer(s).selected = false;
            for (var k = 0; k < cards.length; k++) cards[k].selected = true;
            var result = acCreateCarousel({mode: preset.mode, shape: preset.shape, values: preset.values, transform: preset.transform});
            if (preset.shape === "path") {
                var path = comp.layers.addShape();
                path.name = "Path";
                path.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Group");
                var shape = new Shape();
                shape.vertices = [[-760, 160], [0, -120], [760, 160]];
                shape.inTangents = [[0, 0], [-300, 0], [0, 0]];
                shape.outTangents = [[300, -220], [300, 0], [0, 0]];
                shape.closed = false;
                path.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group").property(1).property("ADBE Vector Shape").setValue(shape);
                var info = acResolveInstance(comp, result.id);
                info.effect.property(acSchemaIndex(preset.mode, "path").pathLayer).setValue(path.index);
            }
            for (var d = 1; d <= comp.numLayers; d++) comp.layer(d).selected = false;
            comp.openInViewer();
            app.activeViewer.maximized = true;
            try { app.activeViewer.views[0].options.zoom = ACRP.zoom || 0.5; } catch (zoomError) { lines.push("zoom: " + zoomError.description); }
            lines.push(comp.name);
        }
    } catch (error) {
        ok = false;
        lines.push("ERROR " + (error.description || String(error)) + (error.line ? " line " + error.line : ""));
    }
    if ($.global.AE_SELFTEST && $.global.AE_SELFTEST.unattended) $.global.AE_SELFTEST.report(ok, ok ? "render step done" : "render step failed", lines);
    else alert(lines.join("\n"));
}());
