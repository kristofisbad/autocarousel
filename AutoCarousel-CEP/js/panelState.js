// AutoCarousel panel state: pure functions the panel and the Node checks share.
(function (root) {
    "use strict";
    // Shapes come from the shared schema (js/carouselSchema.js, loaded first).
    var SHAPES = root.AutoCarouselSchema.shapes;
    var SHAPE_NAMES = root.AutoCarouselSchema.shapeNames;

    function shapesFor(mode) {
        return SHAPES[mode].map(function (key) { return {key: key, name: SHAPE_NAMES[key]}; });
    }

    // Presets for one dimension and shape, Default first (as listed).
    function presetsFor(presets, mode, shape) {
        return presets.filter(function (preset) { return preset.mode === mode && preset.shape === shape; });
    }

    // input: {carousels, selectedId, mode, shape, usable}
    function derive(input) {
        var carousel = null;
        (input.carousels || []).forEach(function (item) { if (item.id === input.selectedId) carousel = item; });
        if (carousel) {
            var linkedCount = Math.max(0, Math.round(carousel.proxRigCards || 0));
            var linkedText = linkedCount > 0 ? ("Linked: ProxRig reaction on " + linkedCount + " card" + (linkedCount === 1 ? "" : "s") + ".") : "";
            return {view: "manage", carousel: carousel, showOrder: carousel.mode === "2D", healthy: !!carousel.healthy, linkedText: linkedText};
        }
        var mode = input.mode === "2D" ? "2D" : "3D";
        var shape = SHAPES[mode].indexOf(input.shape) === -1 ? "linear" : input.shape;
        var usable = Math.max(0, Math.round(input.usable || 0));
        return {view: "create", mode: mode, shape: shape, usable: usable, previewCount: Math.max(4, Math.min(12, usable || 7)), countText: usable + " usable card" + (usable === 1 ? "" : "s")};
    }

    // Moves one item; returns a new array.
    function moveItem(list, from, to) {
        var copy = list.slice();
        if (from < 0 || from >= copy.length) return copy;
        var target = Math.max(0, Math.min(copy.length - 1, to));
        var item = copy.splice(from, 1)[0];
        copy.splice(target, 0, item);
        return copy;
    }

    function compareVersions(a, b) {
        var pa = String(a).split(".").map(Number);
        var pb = String(b).split(".").map(Number);
        for (var i = 0; i < 3; i++) {
            var x = pa[i] || 0;
            var y = pb[i] || 0;
            if (x !== y) return x < y ? -1 : 1;
        }
        return 0;
    }

    // The public version file: {"version": "11.0.0", "url": "https://..."}.
    // Returns the download link when it names a newer version, else "".
    function updateLink(current, file) {
        if (!file || typeof file.version !== "string" || typeof file.url !== "string") return "";
        if (!/^\d+\.\d+\.\d+$/.test(file.version) || !/^https:\/\/[^\s"<>]+$/.test(file.url)) return "";
        return compareVersions(current, file.version) < 0 ? file.url : "";
    }

    root.AutoCarouselPanelState = {shapesFor: shapesFor, presetsFor: presetsFor, derive: derive, moveItem: moveItem, compareVersions: compareVersions, updateLink: updateLink};
}(typeof window !== "undefined" ? window : this));
