// Pure v9 panel state derivation.
(function (global) {
    "use strict";
    function fields(mode, layout) {
        if (mode === "2D") return ["width", "height", "depth", "align", "offset", "focus", "speed"];
        if (layout === "globe") return ["radius", "tiltX", "tiltY", "speed"];
        if (layout === "depth") return ["length", "width", "speed"];
        return ["radius", "arc", "tiltX", "tiltY", "speed"];
    }
    function derive(input) {
        var manage = !!input.selectedId;
        var healthy = input.healthy !== false;
        return {
            view: manage ? "manage" : "create",
            fields: manage ? [] : fields(input.mode || "3D", input.layout || "ring"),
            canCreate: !manage && Number(input.usableCount || 0) >= 4,
            canMutate: manage && healthy,
            showOrder: manage && healthy && input.selectedMode === "2D"
        };
    }
    global.AutoCarouselPanelState = {derive: derive};
}(window));
