// AutoCarousel v9 3D preview geometry.
(function (global) {
    "use strict";
    function number(value, fallback, minimum, maximum) {
        var parsed = Number(value);
        if (!isFinite(parsed)) parsed = fallback;
        if (minimum !== undefined && parsed < minimum) parsed = minimum;
        if (maximum !== undefined && parsed > maximum) parsed = maximum;
        return parsed;
    }
    function mod(value, divisor) { return divisor ? ((value % divisor) + divisor) % divisor : 0; }
    function displayScaleForRadius(value) {
        var radius = number(value, 500, 1, 5000);
        return Math.max(0.45, Math.min(1.2, 1 + 0.2 * Math.log(radius / 500) / Math.LN10));
    }
    function rotate(point, tiltX, tiltY) {
        var rx = number(tiltX, 0) * Math.PI / 180;
        var ry = number(tiltY, 0) * Math.PI / 180;
        var y1 = point.y * Math.cos(rx) - point.z * Math.sin(rx);
        var z1 = point.y * Math.sin(rx) + point.z * Math.cos(rx);
        return {
            x: point.x * Math.cos(ry) + z1 * Math.sin(ry),
            y: y1,
            z: -point.x * Math.sin(ry) + z1 * Math.cos(ry)
        };
    }
    function pointFor(layout, cardIndex, totalCards, motion, settings) {
        var count = Math.max(1, Math.round(number(totalCards, 1)));
        var index = number(cardIndex, 0);
        var offset = number(motion, 0);
        var options = settings || {};
        var point = {x: 0, y: 0, z: 0};
        if (layout === "ring") {
            var radius = number(options.radius, 500, 1, 100000);
            var arc = number(options.arc, 360, 1, 360);
            var slot = mod(index - offset, count);
            var angle = arc >= 359.999 ? slot * Math.PI * 2 / count :
                (-arc / 2 + slot * arc / Math.max(1, count - 1)) * Math.PI / 180;
            point.x = Math.sin(angle) * radius;
            point.z = Math.cos(angle) * radius;
        } else if (layout === "globe") {
            var globeRadius = number(options.radius, 500, 1, 100000);
            var globeIndex = mod(index, count);
            var unitY = 1 - 2 * (globeIndex + 0.5) / count;
            var unitRadius = Math.sqrt(Math.max(0, 1 - unitY * unitY));
            var theta = globeIndex * Math.PI * (3 - Math.sqrt(5)) - offset * Math.PI * 2 / count;
            point.x = Math.cos(theta) * unitRadius * globeRadius;
            point.y = unitY * globeRadius;
            point.z = Math.sin(theta) * unitRadius * globeRadius;
        } else {
            var phase = mod((index - offset) / count, 1);
            point.z = (phase - 0.5) * number(options.length, 1400, 1, 100000);
            point.x = Math.sin(phase * Math.PI * 2) * number(options.width, 600, 0, 100000) / 2;
        }
        return rotate(point, options.tiltX, options.tiltY);
    }
    global.Carousel3DPreview = {pointFor: pointFor, displayScaleForRadius: displayScaleForRadius};
}(window));
