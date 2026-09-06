// AutoCarousel - Path Carousel Interactive Preview Renderer

(function(window) {
    function number(value, fallback) {
        var parsed = value === "" || value === null ||
            value === undefined ? NaN : Number(value);
        return isFinite(parsed) ? parsed : fallback;
    }

    function modulo(value, divisor) {
        return ((value % divisor) + divisor) % divisor;
    }

    function clamp(value, minimum, maximum) {
        return Math.max(minimum, Math.min(maximum, value));
    }

    function pointOnClosedPolyline(vertices, t) {
        var lengths = [];
        var totalLength = 0;
        var i;
        for (i = 0; i < vertices.length; i++) {
            var next = vertices[(i + 1) % vertices.length];
            var dx = next[0] - vertices[i][0];
            var dy = next[1] - vertices[i][1];
            var segmentLength = Math.sqrt(dx * dx + dy * dy);
            lengths.push(segmentLength);
            totalLength += segmentLength;
        }

        var target = modulo(t, 1) * totalLength;
        for (i = 0; i < vertices.length; i++) {
            if (target <= lengths[i] || i === vertices.length - 1) {
                var end = vertices[(i + 1) % vertices.length];
                var amount = lengths[i] > 0 ? target / lengths[i] : 0;
                return {
                    x: vertices[i][0] + (end[0] - vertices[i][0]) * amount,
                    y: vertices[i][1] + (end[1] - vertices[i][1]) * amount,
                    angle: Math.atan2(end[1] - vertices[i][1], end[0] - vertices[i][0])
                };
            }
            target -= lengths[i];
        }
        return {x: 0, y: 0, angle: 0};
    }

    function pointFor(shape, t, state) {
        var width = Math.max(1, number(state.pathWidth, 600));
        var height = Math.max(1, number(state.pathHeight, 350));
        var normalized = modulo(t, 1);
        var angle;
        var vertices = [];
        var i;

        if (shape === "circle") {
            angle = normalized * 2 * Math.PI - Math.PI / 2;
            return {
                x: width * 0.5 * Math.cos(angle),
                y: width * 0.5 * Math.sin(angle),
                angle: angle + Math.PI / 2
            };
        }

        if (shape === "oval") {
            // Dense distance sampling approximates AE's four-segment Bezier
            // ellipse closely while keeping this preview dependency-free.
            for (i = 0; i < 128; i++) {
                angle = (i / 128) * 2 * Math.PI - Math.PI / 2;
                vertices.push([
                    width * 0.5 * Math.cos(angle),
                    height * 0.5 * Math.sin(angle)
                ]);
            }
            return pointOnClosedPolyline(vertices, normalized);
        }

        // An arbitrary AE mask cannot be read by this lightweight preview.
        // This closed sample only communicates the current control response.
        vertices = [
            [0, -height * 0.48],
            [width * 0.34, -height * 0.31],
            [width * 0.48, height * 0.05],
            [width * 0.28, height * 0.42],
            [-width * 0.09, height * 0.48],
            [-width * 0.45, height * 0.22],
            [-width * 0.38, -height * 0.24]
        ];
        return pointOnClosedPolyline(vertices, normalized);
    }

    function cardFor(index, totalCards, activeCard, state) {
        var startPosDeg = number(state.startPosDeg, 0);
        var motionIndex = activeCard * (state.reverseDirection ? -1 : 1);
        var t = (index / totalCards) - (motionIndex / totalCards) +
            (startPosDeg / 360);
        t = modulo(t, 1);

        var point = pointFor(state.shape || "circle", t, state);
        var projected = point.y;
        var depthRange = state.shape === "oval" ?
            Math.max(1, number(state.pathHeight, 350) / 2) :
            (state.shape === "custom" ? 500 :
                Math.max(1, number(state.pathWidth, 600) / 2));
        var norm = clamp(projected / depthRange, -1, 1);
        var normPos = (norm + 1) / 2;
        var scaleCurve = Math.round(number(state.scaleCurve, 1));
        if (scaleCurve === 2) {
            normPos = normPos * normPos * (3 - 2 * normPos);
        } else if (scaleCurve === 3) {
            normPos = normPos * normPos;
        }
        var depth;
        if (state.depth !== undefined) {
            depth = clamp(number(state.depth, 50), 0, 100);
        } else {
            var legacyStrength = clamp(
                number(state.depthStrength, 100),
                0,
                100
            );
            var legacyBackSize = clamp(
                number(state.backCardSize, 50),
                0,
                100
            );
            depth = legacyStrength * (100 - legacyBackSize) / 100;
        }
        var finalScale = 100 - depth * (1 - normPos);

        var wrappedActive = modulo(motionIndex, totalCards);
        var rawDistance = Math.abs(index - wrappedActive);
        var circularDistance = Math.min(rawDistance, totalCards - rawDistance);
        var focusT = state.highlightActive ?
            clamp(1 - circularDistance / 1.5, 0, 1) : 0;
        var fadeCurve = Math.round(number(state.fadeCurve, 1));
        if (fadeCurve === 2) {
            focusT = focusT * focusT * (3 - 2 * focusT);
        } else if (fadeCurve === 3) {
            focusT = focusT * focusT;
        }
        var focusScaleBoost = number(state.activeCardScale, 15);
        var scale = finalScale * (1 + focusT * focusScaleBoost / 100);
        var opacityBoost = number(state.activeCardOpac, 20);
        var opacity = state.highlightActive ?
            100 - opacityBoost * (1 - focusT) : 100;

        var nearestDistance = Math.abs(modulo(index - motionIndex, totalCards));
        nearestDistance = Math.min(nearestDistance, totalCards - nearestDistance);
        return {
            index: index,
            x: point.x,
            y: point.y,
            angle: point.angle * number(state.followPathDir, 100) / 100 +
                number(state.rotationOffset, 0) * Math.PI / 180,
            scale: scale,
            opacity: opacity,
            focus: focusT,
            isCurrent: nearestDistance <= 0.5
        };
    }

    var PathCarouselPreview = {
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
            var shape = state.shape || "circle";
            var activeCard = number(state.activeCard, 0);
            var totalCards = Math.max(1, Math.min(60,
                parseInt(state.totalCards, 10) || 10));

            ctx.beginPath();
            for (var sample = 0; sample <= 120; sample++) {
                var pathPoint = pointFor(shape, sample / 120, state);
                var pathX = cx + pathPoint.x * scaleRatio;
                var pathY = cy + pathPoint.y * scaleRatio;
                if (sample === 0) ctx.moveTo(pathX, pathY);
                else ctx.lineTo(pathX, pathY);
            }
            ctx.strokeStyle = "rgba(203, 65, 84, 0.45)";
            ctx.lineWidth = 1.5;
            ctx.stroke();

            var cards = [];
            for (var i = 0; i < totalCards; i++) {
                cards.push(cardFor(i, totalCards, activeCard, state));
            }
            cards.sort(function(a, b) { return a.y - b.y; });

            for (var cardIndex = 0; cardIndex < cards.length; cardIndex++) {
                var card = cards[cardIndex];
                var renderScale = clamp(Math.abs(card.scale) / 100, 0.08, 3);
                var alpha = clamp(card.opacity / 100, 0.04, 1);
                var cardW = 22 * renderScale;
                var cardH = 32 * renderScale;

                ctx.save();
                ctx.translate(cx + card.x * scaleRatio, cy + card.y * scaleRatio);
                ctx.rotate(card.angle);
                ctx.fillStyle = card.isCurrent ?
                    "rgba(203, 65, 84, " + alpha + ")" :
                    "rgba(205, 205, 214, " + alpha + ")";
                ctx.fillRect(-cardW / 2, -cardH / 2, cardW, cardH);
                ctx.strokeStyle = card.isCurrent ? "#ffffff" : "#4b4b53";
                ctx.lineWidth = card.isCurrent ? 2 : 1;
                ctx.strokeRect(-cardW / 2, -cardH / 2, cardW, cardH);
                ctx.restore();
            }

            var names = {
                circle: "Circle",
                oval: "Oval",
                custom: "Custom mask",
                legacy: "Legacy path"
            };
            ctx.fillStyle = "#9999aa";
            ctx.font = "10px sans-serif";
            ctx.fillText(names[shape] || "Circle", boxX + 6, boxY + 14);
        },
        pointFor: pointFor,
        cardFor: cardFor
    };

    window.PathCarouselPreview = PathCarouselPreview;
})(window);
