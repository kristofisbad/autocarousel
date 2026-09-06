(function(global) {
    "use strict";

    function RequestGate() {
        this.tokens = {
            list: 0,
            settings: 0,
            masks: 0,
            selection: 0
        };
    }

    RequestGate.prototype.next = function(kind) {
        if (this.tokens[kind] === undefined) {
            throw new Error("Unknown AutoCarousel request kind: " + kind);
        }
        this.tokens[kind] += 1;
        return this.tokens[kind];
    };

    RequestGate.prototype.invalidate = function(kind) {
        return this.next(kind);
    };

    RequestGate.prototype.isCurrent = function(kind, token) {
        return this.tokens[kind] === token;
    };

    function captureTarget(instance, compId) {
        if (!instance || !instance.id || !compId) {
            throw new Error("A stable carousel and composition are required.");
        }
        return {
            id: String(instance.id),
            name: String(instance.name || "Carousel"),
            mode: String(instance.mode || ""),
            compId: String(compId)
        };
    }

    function sameContext(expectedCompId, actualCompId) {
        return !!expectedCompId && String(expectedCompId) === String(actualCompId || "");
    }

    global.AutoCarouselPanelState = {
        RequestGate: RequestGate,
        captureTarget: captureTarget,
        sameContext: sameContext
    };
})(this);
