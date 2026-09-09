// AutoCarousel v9 analytic ellipse preview.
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
    function cardFor(cardIndex, totalCards, motion, settings) {
        var options = settings || {};
        var count = Math.max(1, Math.round(number(totalCards, 1)));
        var phase = mod((number(cardIndex, 0) - number(motion, 0)) / count, 1);
        var angle = phase * Math.PI * 2;
        var front = (1 - Math.cos(angle)) / 2;
        front = front * front * (3 - 2 * front);
        var depthFactor = 1 - number(options.depth, 0, 0, 100) * 0.0045 * (1 - front);
        var wrappedMotion = mod(number(motion, 0), count);
        var rawDistance = Math.abs(mod(number(cardIndex, 0), count) - wrappedMotion);
        var distance = Math.min(rawDistance, count - rawDistance);
        var focusWeight = Math.max(0, 1 - distance);
        focusWeight = focusWeight * focusWeight * (3 - 2 * focusWeight);
        var focusAmount = number(options.focus, 0, 0, 100) / 100;
        return {
            x: Math.sin(angle) * number(options.width, 800, 1) / 2,
            y: -Math.cos(angle) * number(options.height, 400, 1) / 2,
            angle: Math.atan2(Math.sin(angle) * number(options.height, 400), Math.cos(angle) * number(options.width, 800)),
            scale: depthFactor * (1 + 0.15 * focusAmount * focusWeight),
            opacity: 1 - 0.25 * focusAmount * (1 - focusWeight),
            focus: focusWeight
        };
    }
    global.PathCarouselPreview = {cardFor: cardFor};
}(window));
