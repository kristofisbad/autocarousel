// AutoCarousel look checks for the AE self-test (ExtendScript ES3).
// Cards are shape layers holding one centered rectangle. A probe layer reads
// each card's corners on screen (toComp) and in world space (toWorld) through
// owned test expressions, then acstLookIssues judges what the viewer sees.

var ACST_CARD_HALF = [100, 60];
var ACST_PROBE_NAME = "ACST look probe";
var ACST_CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
var ACST_EDGE_ON = 0.25;

function acstAddCardShape(layer) {
    var contents = layer.property("ADBE Root Vectors Group");
    var rect = contents.addProperty("ADBE Vector Shape - Rect");
    rect.property("ADBE Vector Rect Size").setValue([ACST_CARD_HALF[0] * 2, ACST_CARD_HALF[1] * 2]);
    layer.property("ADBE Root Vectors Group").addProperty("ADBE Vector Graphic - Fill");
}

function acstProbeEffect(probe, index) {
    return probe.property("ADBE Effect Parade").property(index).property(1);
}

// Effects 1-4: screen corners, 5-8: world corners, 9: eye, 10: calibration.
function acstAddProbe(comp) {
    var probe = comp.layers.addShape();
    probe.name = ACST_PROBE_NAME;
    for (var i = 0; i < 4; i++) probe.property("ADBE Effect Parade").addProperty("ADBE Point Control");
    for (var j = 0; j < 5; j++) probe.property("ADBE Effect Parade").addProperty("ADBE Point3D Control");
    probe.property("ADBE Effect Parade").addProperty("ADBE Point Control");
    acstProbeEffect(probe, 9).expression = "var c = thisComp.activeCamera; c === null ? [0, 0, 0] : c.toWorld([0, 0, 0]);";
    return probe;
}

// Without a camera AE renders through a default one at [w/2, h/2, -zoom].
// Measure its zoom from where a known 3D point lands on screen.
function acstDefaultZoom(comp, probe) {
    var marker = comp.layers.addShape();
    marker.threeDLayer = true;
    marker.property("ADBE Transform Group").property("ADBE Position").setValue([comp.width / 2 + 100, comp.height / 2, 1000]);
    var calibration = acstProbeEffect(probe, 10);
    calibration.expression = "thisComp.layer(" + marker.index + ").toComp([0, 0, 0]);";
    var dx = calibration.valueAtTime(0, false)[0] - comp.width / 2;
    calibration.expression = "";
    marker.remove();
    if (!(dx > 0 && dx < 100)) throw new Error("Default camera calibration failed.");
    return 1000 * dx / (100 - dx);
}

function acstSampleCards(comp, cards, times) {
    var probe = acstAddProbe(comp);
    var frames = [];
    try {
        var zoom = comp.activeCamera ? 0 : acstDefaultZoom(comp, probe);
        for (var t = 0; t < times.length; t++) {
            var eye = comp.activeCamera ? acstProbeEffect(probe, 9).valueAtTime(times[t], false) :
                [comp.width / 2, comp.height / 2, -zoom];
            frames.push({time: times[t], eye: [eye[0], eye[1], eye[2]], cards: []});
        }
        for (var c = 0; c < cards.length; c++) {
            var target = "thisComp.layer(" + cards[c].index + ")";
            for (var k = 0; k < 4; k++) {
                var corner = "[" + ACST_CORNERS[k][0] * ACST_CARD_HALF[0] + ", " + ACST_CORNERS[k][1] * ACST_CARD_HALF[1] + ", 0]";
                acstProbeEffect(probe, k + 1).expression = target + ".toComp(" + corner + ");";
                acstProbeEffect(probe, k + 5).expression = target + ".toWorld(" + corner + ");";
            }
            for (var f = 0; f < frames.length; f++) {
                var sample = {screen: [], world: []};
                for (var m = 0; m < 4; m++) {
                    var s = acstProbeEffect(probe, m + 1).valueAtTime(frames[f].time, false);
                    var w = acstProbeEffect(probe, m + 5).valueAtTime(frames[f].time, false);
                    sample.screen.push([s[0], s[1]]);
                    sample.world.push([w[0], w[1], w[2]]);
                }
                frames[f].cards.push(sample);
            }
        }
    } finally {
        probe.remove();
    }
    return frames;
}

function acstSub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function acstDot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function acstLength(a) { return Math.sqrt(acstDot(a, a)); }
function acstCross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function acstFormat(value) { return String(Math.round(value * 100) / 100); }

// Per-sample measurements: screen area sign (mirrored when negative), facing
// (cosine between the card's front normal and the direction to the eye),
// roll (screen angle of the top edge), eye distance, and in-frame state.
function acstMeasure(comp, sample, eye) {
    var p = sample.screen;
    var area = 0;
    for (var i = 0; i < 4; i++) {
        var n = (i + 1) % 4;
        area += p[i][0] * p[n][1] - p[n][0] * p[i][1];
    }
    var w = sample.world;
    var center = [(w[0][0] + w[2][0]) / 2, (w[0][1] + w[2][1]) / 2, (w[0][2] + w[2][2]) / 2];
    // A layer's front faces -Z, so the front normal is (BL - TL) x (TR - TL).
    var normal = acstCross(acstSub(w[3], w[0]), acstSub(w[1], w[0]));
    var toEye = acstSub(eye, center);
    var normalLength = acstLength(normal);
    var eyeLength = acstLength(toEye);
    var facing = normalLength > 0 && eyeLength > 0 ? acstDot(normal, toEye) / (normalLength * eyeLength) : 0;
    var inFrame = true;
    for (var k = 0; k < 4; k++) {
        if (p[k][0] < 0 || p[k][0] > comp.width || p[k][1] < 0 || p[k][1] > comp.height) inFrame = false;
    }
    return {
        mirrored: area < 0,
        facing: facing,
        roll: Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]) * 180 / Math.PI,
        distance: eyeLength,
        inFrame: inFrame
    };
}

function acstAngleDelta(a, b) {
    var d = ((b - a) % 360 + 540) % 360 - 180;
    return Math.abs(d);
}

// options: minFacing (default 0), maxRoll (degrees, omit to skip upright),
// maxRollStep (default 45 per sample), frontCard(time) -> card index or
// undefined to skip, inFrame (default false).
// Returns one line per kind of issue and card, with its first time and count.
function acstLookIssues(comp, frames, options) {
    var opts = options || {};
    var minFacing = typeof opts.minFacing === "number" ? opts.minFacing : 0;
    var maxRollStep = typeof opts.maxRollStep === "number" ? opts.maxRollStep : 45;
    var found = {};
    var order = [];
    function note(key, time, detail) {
        if (!found[key]) {
            found[key] = {time: time, detail: detail, count: 0};
            order.push(key);
        }
        found[key].count++;
    }
    var previous = [];
    for (var f = 0; f < frames.length; f++) {
        var frame = frames[f];
        var nearest = -1;
        var nearestDistance = 0;
        for (var c = 0; c < frame.cards.length; c++) {
            var m = acstMeasure(comp, frame.cards[c], frame.eye);
            var label = "card " + (c + 1);
            if (m.mirrored) note(label + " mirrored", frame.time, "");
            if (m.facing < minFacing) note(label + " turned away", frame.time, "facing " + acstFormat(m.facing));
            if (typeof opts.maxRoll === "number" && acstAngleDelta(0, m.roll) > opts.maxRoll) note(label + " not upright", frame.time, "roll " + acstFormat(m.roll));
            if (previous[c]) {
                if (previous[c].mirrored !== m.mirrored) note(label + " flipped", frame.time, "mirror state changed");
                // Roll is meaningless while a card is (nearly) edge-on, which is
                // exactly when a card turns to keep its front to the viewer.
                else if (Math.min(Math.abs(previous[c].facing), Math.abs(m.facing)) >= ACST_EDGE_ON && acstAngleDelta(previous[c].roll, m.roll) > maxRollStep) note(label + " flipped", frame.time, "roll " + acstFormat(previous[c].roll) + " to " + acstFormat(m.roll));
            }
            if (opts.inFrame && !m.inFrame) note(label + " out of frame", frame.time, "");
            if (nearest < 0 || m.distance < nearestDistance) {
                nearest = c;
                nearestDistance = m.distance;
            }
            previous[c] = m;
        }
        if (opts.frontCard) {
            var expected = opts.frontCard(frame.time);
            if (typeof expected === "number" && expected !== nearest) note("front card", frame.time, "expected card " + (expected + 1) + ", nearest is card " + (nearest + 1));
        }
    }
    var lines = [];
    for (var i = 0; i < order.length; i++) {
        var item = found[order[i]];
        lines.push(order[i] + " at " + acstFormat(item.time) + "s" + (item.detail ? " (" + item.detail + ")" : "") + ", " + item.count + "/" + frames.length + " samples");
    }
    return lines;
}

function acstSampleTimes(comp, count) {
    var times = [];
    for (var i = 0; i < count; i++) times.push(Math.round(i * (comp.duration - comp.frameDuration) / Math.max(1, count - 1) / comp.frameDuration) * comp.frameDuration);
    return times;
}
