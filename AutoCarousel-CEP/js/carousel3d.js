// AutoCarousel - 3D Carousel Interactive Preview Renderer

(function(window) {
    function number(value, fallback) {
        var parsed = value === "" || value === null ||
            value === undefined ? NaN : Number(value);
        return isFinite(parsed) ? parsed : fallback;
    }

    function modulo(value, divisor) {
        return ((value % divisor) + divisor) % divisor;
    }

    function pointFor(layout, index, total, progress, state) {
        var size = Math.max(1, number(state.size, number(state.radius, 500)));
        var spread = number(state.spread, layout === "depth" ? 220 : 360);
        var tilt = number(state.tilt, 20) * Math.PI / 180;
        var opening = Math.max(0, Math.min(80, number(state.opening, 25)));
        var direction = state.reverseDirection ? -1 : 1;
        var x = 0;
        var y = 0;
        var z = 0;
        var opacity = 1;
        var angle = 0;

        if (layout === "globe") {
            var golden = Math.PI * (3 - Math.sqrt(5));
            var unitY = 1 - 2 * (index + 0.5) / total;
            var unitRadius = Math.sqrt(Math.max(0, 1 - unitY * unitY));
            var theta = index * golden + progress * (2 * Math.PI / total) * direction;
            var baseX = Math.cos(theta) * unitRadius * size;
            var baseY = unitY * size;
            var baseZ = Math.sin(theta) * unitRadius * size;
            x = baseX;
            y = baseY * Math.cos(tilt) - baseZ * Math.sin(tilt);
            z = baseY * Math.sin(tilt) + baseZ * Math.cos(tilt);
            opacity = 1 - Math.max(0, z / size) * Math.max(0, Math.min(100, number(state.backFade, 35))) / 100;
            angle = theta;
        } else if (layout === "tilted") {
            var available = 360 * (1 - opening / 100);
            var tiltedStep = total > 1 ? available / (total - 1) : 0;
            angle = (index * tiltedStep - progress * tiltedStep * direction) * Math.PI / 180;
            var ringX = size * Math.sin(angle);
            x = ringX * Math.cos(tilt);
            y = ringX * Math.sin(tilt);
            z = -size * 0.58 * Math.cos(angle);
        } else if (layout === "depth") {
            var phase = modulo(index - progress * direction, total) / total;
            x = Math.sin(index * 2.3999632297) * Math.max(0, spread);
            y = Math.cos(index * 2.3999632297) * Math.max(0, spread) * 0.35;
            z = -size / 2 + phase * size;
            opacity = Math.min(1, Math.max(0, Math.min(phase, 1 - phase) / 0.1));
        } else {
            var ringStep = Math.abs(spread - 360) < 0.001 ? spread / total : spread / Math.max(1, total - 1);
            angle = (index * ringStep - progress * ringStep * direction) * Math.PI / 180;
            x = size * Math.sin(angle);
            z = -size * Math.cos(angle);
        }

        return {x: x, y: y, z: z, opacity: opacity, angle: angle};
    }

    var Carousel3DPreview = {
        render: function(canvas, ctx, state) {
            var w = canvas._acLogicalWidth || canvas.width;
            var h = canvas._acLogicalHeight || canvas.height;
            ctx.fillStyle = "#151518";
            ctx.fillRect(0, 0, w, h);

            var compW = Math.max(1, number(state.compWidth, 1920));
            var compH = Math.max(1, number(state.compHeight, 1080));
            var compRatio = compW / compH;
            var canvasRatio = w / h;
            var boxW;
            var boxH;
            if (compRatio > canvasRatio) {
                boxW = w * 0.88;
                boxH = boxW / compRatio;
            } else {
                boxH = h * 0.88;
                boxW = boxH * compRatio;
            }
            var boxX = (w - boxW) / 2;
            var boxY = (h - boxH) / 2;
            ctx.strokeStyle = "#333339";
            ctx.lineWidth = 1;
            ctx.strokeRect(boxX, boxY, boxW, boxH);

            var cx = w / 2;
            var cy = h / 2 + 5;
            var scaleRatio = boxW / compW;
            var layout = state.layout || "ring";
            var viewDistance = Math.max(1, number(state.viewDistance, 1200));
            var activeCard = number(state.activeCard, 0);
            var totalCards = Math.max(1, Math.min(60, parseInt(state.totalCards, 10) || 4));
            var dots = [];

            for (var i = 0; i < totalCards; i++) {
                var point = pointFor(layout, i, totalCards, activeCard, state);
                var denominator = viewDistance + point.z;
                var perspective = denominator > 1 ? viewDistance / denominator : 3;
                perspective = Math.max(0.1, Math.min(3, perspective));
                var activeDistance = Math.abs(modulo(i - Math.round(activeCard), totalCards));
                activeDistance = Math.min(activeDistance, totalCards - activeDistance);
                dots.push({
                    index: i,
                    x: cx + point.x * scaleRatio * perspective,
                    y: cy + (point.y + point.z * 0.08) * scaleRatio * perspective,
                    z: point.z,
                    w: 24 * perspective,
                    h: 34 * perspective,
                    perspective: perspective,
                    opacity: point.opacity,
                    isActive: activeDistance === 0,
                    angle: point.angle
                });
            }

            dots.sort(function(a, b) { return b.z - a.z; });
            ctx.fillStyle = "#cb4154";
            ctx.beginPath();
            ctx.arc(cx, boxY + boxH - 10, 4, 0, 2 * Math.PI);
            ctx.fill();
            ctx.fillStyle = "#888";
            ctx.font = "9px sans-serif";
            ctx.fillText("CAM", cx - 9, boxY + boxH - 16);

            for (var card = 0; card < dots.length; card++) {
                var dot = dots[card];
                ctx.save();
                ctx.translate(dot.x, dot.y);
                if (state.cardOrientation === "Follow Ring" && layout !== "depth") {
                    ctx.rotate(dot.angle * 0.35);
                }
                var alpha = Math.max(0.08, Math.min(1, dot.opacity));
                if (state.focusBlur && !dot.isActive) alpha *= 0.6;
                ctx.fillStyle = dot.isActive ? "rgba(203, 65, 84, " + alpha + ")" :
                    "rgba(200, 200, 210, " + alpha + ")";
                ctx.fillRect(-dot.w / 2, -dot.h / 2, dot.w, dot.h);
                ctx.strokeStyle = dot.isActive ? "#ffffff" : "#444";
                ctx.lineWidth = dot.isActive ? 2 : 1;
                ctx.strokeRect(-dot.w / 2, -dot.h / 2, dot.w, dot.h);
                ctx.restore();
            }

            var names = {ring: "Ring", globe: "Globe", tilted: "Tilted Ring", depth: "Depth Flow"};
            ctx.fillStyle = "#9999aa";
            ctx.font = "10px sans-serif";
            ctx.fillText(names[layout] || "Ring", boxX + 6, boxY + 14);
        },
        pointFor: pointFor
    };

    window.Carousel3DPreview = Carousel3DPreview;
})(window);
