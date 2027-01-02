//@target aftereffects
// Renders presets through one card step, for looking at the movement: seven
// cards, landscape (420x260) and portrait (260x420), Front Card 0 to 1 in
// tenths, one picture each. Cases are named <2d|3d>-<shape>-<preset>-<landscape|portrait>:
//   ae-pc test autocarousel --shots <dir> --only 3d-linear-flow tests/AutoCarousel-MoveFrames.jsx
// Works only in comps it creates (named "ACMF ...") and removes them.
var ACMF_ROOT = new File($.fileName).parent.parent.fsName;
$.evalFile(new File(ACMF_ROOT + "/AutoCarousel-CEP/js/presets.js"));
$.evalFile(new File(ACMF_ROOT + "/AutoCarousel-CEP/jsx/hostscript.jsx"));
(function autoCarouselMoveFrames() {
    var selftest = $.global.AE_SELFTEST;
    var STEPS = 10;
    var SIZES = {landscape: [420, 260], portrait: [260, 420]};
    var COLORS = [[0.89, 0.42, 0.30], [0.84, 0.85, 0.87], [0.36, 0.62, 0.90], [0.55, 0.80, 0.48], [0.93, 0.78, 0.33], [0.67, 0.50, 0.86], [0.40, 0.80, 0.78]];
    var lines = [];
    var frames = 0;
    var failed = 0;
    AC_FFX_ROOT = ACMF_ROOT + "/AutoCarousel-CEP/ffx";

    function addCard(comp, index, size) {
        var layer = comp.layers.addShape();
        layer.name = "Card " + index;
        var contents = layer.property("ADBE Root Vectors Group");
        contents.addProperty("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").setValue(size);
        var stroke = layer.property("ADBE Root Vectors Group").addProperty("ADBE Vector Graphic - Stroke");
        stroke.property("ADBE Vector Stroke Color").setValue([0.12, 0.13, 0.15]);
        stroke.property("ADBE Vector Stroke Width").setValue(5);
        layer.property("ADBE Root Vectors Group").addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(COLORS[index]);
        return layer;
    }
    // AE can return before the picture is on disk: wait until its size settles.
    function saveFrame(comp, time, file) {
        if (file.exists) file.remove();
        comp.saveFrameToPng(time, file);
        var size = -1;
        for (var i = 0; i < 100; i++) {
            $.sleep(100);
            var now = new File(file.fsName);
            if (now.exists && now.length > 0 && now.length === size) return;
            size = now.exists ? now.length : -1;
        }
        throw new Error("the picture was not written in 10 seconds");
    }
    function show(file, label) {
        var win = new Window("palette", "", undefined, {borderless: true});
        win.margins = 0;
        win.add("image", undefined, file);
        selftest.keepOpen(win, label);
    }
    function render(preset, kind, label) {
        var comp = app.project.items.addComp("ACMF " + label, 1920, 1080, 1, 2, 30);
        try {
            comp.bgColor = [0.12, 0.13, 0.15];
            comp.resolutionFactor = [2, 2];
            comp.openInViewer();
            var cards = [];
            for (var c = 0; c < COLORS.length; c++) cards.push(addCard(comp, c, SIZES[kind]));
            var made = acCreateCarouselCore(comp, cards, {mode: preset.mode, shape: preset.shape, values: preset.values, transform: preset.transform});
            var front = acResolveInstance(comp, made.id).effect.property(acSchemaIndex(preset.mode, preset.shape).frontCard);
            front.setValueAtTime(0, 0);
            front.setValueAtTime(STEPS / 10, 1);
            for (var s = 0; s <= STEPS; s++) {
                var file = new File(Folder.temp.fsName + "/ACMF-" + label + "-" + (s < 10 ? "0" : "") + s + ".png");
                saveFrame(comp, s / 10, file);
                show(file, label + "-" + (s < 10 ? "0" : "") + s);
                file.remove();
                frames++;
            }
        } finally { comp.remove(); }
    }
    if (!selftest || !selftest.unattended) { alert("Run this through ae-pc test."); return; }
    for (var p = 0; p < AC_PRESETS.length; p++) for (var kind in SIZES) {
        if (AC_PRESETS[p].shape === "path") continue;
        var label = (AC_PRESETS[p].mode + "-" + AC_PRESETS[p].shape + "-" + AC_PRESETS[p].name + "-" + kind).toLowerCase().replace(/ /g, "-");
        if (selftest.wants && !selftest.wants(label, label)) continue;
        try { render(AC_PRESETS[p], kind, label); }
        catch (error) { failed++; lines.push("FAIL " + label + ": " + (error.description || String(error)) + (error.line ? " (line " + error.line + ")" : "")); }
    }
    selftest.report(failed === 0, frames + " frames, " + failed + " failed", lines);
}());
