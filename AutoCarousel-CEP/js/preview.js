// AutoCarousel static preview: places cards like the card expressions do
// (same acm* math, same order of operations) and draws them on a canvas.
// Carousel space has the controller at the origin and no controller
// transform; Path previews use a sample curve.
(function (root) {
    "use strict";
    var CARD = [240, 150];
    var ZOOM = 2666.67;
    var EYE = [0, 0, -ZOOM];
    var SAMPLE_PATH = acmPathTable(
        [[-700, 120], [0, -60], [700, 120]],
        [[0, 0], [-260, 0], [0, 0]],
        [[260, -200], [260, 0], [0, 0]],
        false
    );

    function values(mode, shape, presetValues) {
        var schema = acSchema(mode, shape);
        var result = {};
        for (var i = 0; i < schema.length; i++) if (schema[i].key && schema[i].type !== "layer") result[schema[i].key] = schema[i]["default"];
        result.position = mode === "3D" ? [0, 0, 0] : [0, 0];
        for (var key in presetValues || {}) if (Object.prototype.hasOwnProperty.call(presetValues, key)) result[key] = presetValues[key];
        return result;
    }

    function cardSeed(index) {
        return 10000 + index * 7919;
    }

    function geometry(mode, shape, v, index, count) {
        var motion = v.frontCard;
        if (shape === "path") {
            var s = acmSlot(index, motion, count);
            var at = acmPathAt(SAMPLE_PATH, SAMPLE_PATH.total / 2 + s * v.spacing);
            return {p: at.p, t: at.t, distance: Math.abs(s), side: s < 0 ? -1 : 1};
        }
        return acmShape({shape: shape, dim: mode, spacing: v.spacing, sides: Math.round(v.sides), width: v.width, height: v.height, depth: v.depth, arc: v.arc, frontAt: Math.round(v.frontAt), radius: v.radius}, index, count, motion);
    }

    function rnd(v, index, channel) {
        return acmRandom(v.seed, cardSeed(index), channel) * 2 - 1;
    }

    // One card: {index, center, corners (screen), depth, opacity}.
    function card3D(shape, v, index, count) {
        var g = geometry("3D", shape, v, index, count);
        var w = acmWeight(g.distance, v.range);
        var p = acmAdd(g.p, [rnd(v, index, 1) * v.randX, rnd(v, index, 2) * v.randY, rnd(v, index, 3) * v.randZ + w * v.otherZ]);
        var world = acmAdd(v.position, acmRotate(acmMul(p, v.scale / 100), v.rotX, v.rotY, v.rotZ));
        var frame;
        if (Math.round(v.autoOrient) === 2) frame = acmCameraFrame(world, EYE, [0, 1, 0]);
        else {
            var local = acmFrame(Math.round(v.autoOrient), g.p, g.t);
            frame = [];
            for (var k = 0; k < 3; k++) frame.push(acmNorm(acmRotate(local[k], v.rotX, v.rotY, v.rotZ)));
        }
        frame = acmFaceEye(frame, world, EYE);
        var size = v.scale / 100 * acmBlend(1, v.otherScale / 100, w) * acmRandomScale(v.seed, cardSeed(index), v.randScale);
        var rx = v.cardRotX + rnd(v, index, 6) * v.randRotX;
        var ry = v.cardRotY + g.side * w * v.otherRot + rnd(v, index, 7) * v.randRotY;
        var rz = v.cardRotZ + rnd(v, index, 4) * v.randRot;
        var corners = [];
        var signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        for (var c = 0; c < 4; c++) {
            var q = acmRotate([signs[c][0] * CARD[0] / 2 * size, signs[c][1] * CARD[1] / 2 * size, 0], rx, ry, rz);
            corners.push(project(acmAdd(world, acmAdd(acmAdd(acmMul(frame[0], q[0]), acmMul(frame[1], q[1])), acmMul(frame[2], q[2])))));
        }
        return {index: index, center: world, frame: frame, rotation: [rx, ry, rz], scale: size, corners: corners, depth: world[2], opacity: v.opacity / 100 * acmBlend(1, v.otherOpacity / 100, w) * edgeFade(shape, v, g, count)};
    }

    function card2D(shape, v, index, count) {
        var g = geometry("2D", shape, v, index, count);
        var w = acmWeight(g.distance, v.range);
        var p = [g.p[0] + rnd(v, index, 1) * v.randX, g.p[1] + rnd(v, index, 2) * v.randY, 0];
        var world = acmAdd([v.position[0], v.position[1], 0], acmRotate(acmMul(p, v.scale / 100), 0, 0, v.rotZ));
        var along = Math.round(v.autoOrient) === 2 ? Math.atan2(g.t[1], g.t[0]) * 180 / Math.PI : 0;
        var angle = v.rotZ + along + v.cardRotZ + g.side * w * v.otherRot + rnd(v, index, 4) * v.randRot;
        var size = v.scale / 100 * acmBlend(1, v.otherScale / 100, w) * acmRandomScale(v.seed, cardSeed(index), v.randScale);
        var corners = [];
        var signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        for (var c = 0; c < 4; c++) {
            var q = acmRotate([signs[c][0] * CARD[0] / 2 * size, signs[c][1] * CARD[1] / 2 * size, 0], 0, 0, angle);
            corners.push([world[0] + q[0], world[1] + q[1]]);
        }
        // 2D stacking follows Order: the card nearest the front is on top.
        return {index: index, center: world, corners: corners, depth: g.distance, angle: angle, scale: size, opacity: v.opacity / 100 * acmBlend(1, v.otherOpacity / 100, w) * edgeFade(shape, v, g, count)};
    }

    // Matches the Opacity expression: open shapes fade at the wrap.
    function edgeFade(shape, v, g, count) {
        var open = shape === "linear" || shape === "path" || (shape === "ellipse" && v.arc < 359.999);
        return acmEdgeFade(g.side * g.distance, count, open, shape === "linear" && Math.round(v.sides) === 2);
    }

    function project(point) {
        var depth = Math.max(1, point[2] - EYE[2]);
        return [point[0] * ZOOM / depth, point[1] * ZOOM / depth];
    }

    function cards(mode, shape, presetValues, count) {
        var v = values(mode, shape, presetValues);
        var list = [];
        for (var i = 0; i < count; i++) list.push(mode === "3D" ? card3D(shape, v, i, count) : card2D(shape, v, i, count));
        return list;
    }

    function draw(canvas, list, colors) {
        var bounds = canvas.getBoundingClientRect();
        var ratio = root.devicePixelRatio || 1;
        canvas.width = Math.max(1, Math.round(bounds.width * ratio));
        canvas.height = Math.max(1, Math.round(bounds.height * ratio));
        var ctx = canvas.getContext("2d");
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, bounds.width, bounds.height);
        var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        list.forEach(function (card) {
            card.corners.forEach(function (corner) {
                minX = Math.min(minX, corner[0]); maxX = Math.max(maxX, corner[0]);
                minY = Math.min(minY, corner[1]); maxY = Math.max(maxY, corner[1]);
            });
        });
        // Keep the bottom strip (the usable-card count) clear.
        var height = bounds.height - 26;
        var fit = Math.min(bounds.width * 0.86 / Math.max(1, maxX - minX), height * 0.84 / Math.max(1, maxY - minY));
        var cx = (minX + maxX) / 2;
        var cy = (minY + maxY) / 2;
        list.slice().sort(function (a, b) { return b.depth - a.depth; }).forEach(function (card) {
            ctx.globalAlpha = Math.max(0.08, card.opacity);
            ctx.fillStyle = card.index === 0 ? colors.front : (card.index % 2 ? colors.odd : colors.even);
            ctx.strokeStyle = colors.stroke;
            ctx.lineWidth = 1;
            ctx.beginPath();
            card.corners.forEach(function (corner, i) {
                var x = bounds.width / 2 + (corner[0] - cx) * fit;
                var y = height / 2 + (corner[1] - cy) * fit;
                if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            });
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        });
        ctx.globalAlpha = 1;
    }

    root.AutoCarouselPreview = {values: values, cards: cards, draw: draw, cardSeed: cardSeed};
}(typeof window !== "undefined" ? window : this));
