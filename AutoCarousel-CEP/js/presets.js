// AutoCarousel v11 presets (ES3). A preset only fills starting values; the
// host validates and clamps them, and every value stays editable in Effect
// Controls. Keys are the effect schema keys in carouselSchema.js; the
// optional transform sets the controller layer (see acCleanTransform).
// "Default" comes first for each dimension and shape.
var AC_PRESETS = [
    {mode: "2D", shape: "linear", name: "Default", values: {}},
    {mode: "2D", shape: "linear", name: "Slider", values: {spacing: 540, otherScale: 85, otherOpacity: 45}},
    {mode: "2D", shape: "ellipse", name: "Default", values: {width: 1300, height: 520}},
    {mode: "2D", shape: "ellipse", name: "Collage", values: {width: 1300, height: 520, otherScale: 75, range: 3, randPos: 35, randScale: 15, randRot: 12}},
    {mode: "2D", shape: "ellipse", name: "Fan", values: {width: 1500, height: 1100, arc: 90, autoOrient: 2}, transform: {position: [0, -420]}},
    {mode: "2D", shape: "path", name: "Default", values: {}},
    {mode: "3D", shape: "linear", name: "Default", values: {}},
    {mode: "3D", shape: "linear", name: "Slider", values: {spacing: 500, otherScale: 85, otherOpacity: 60, otherZ: 150}},
    // Falloff 0.5 ends the turn before two cards meet halfway, as in Cover Flow.
    {mode: "3D", shape: "linear", name: "Flow", values: {spacing: 160, otherRot: 70, otherZ: 380, range: 0.5}},
    // The controller leans the line back: each card sits 45 px higher and
    // 100 px further back than the one before it, the leaving one in front.
    {mode: "3D", shape: "linear", name: "Stack", values: {spacing: -110, sides: 2, direction: 2, autoOrient: 2, randRot: 3}, transform: {rotation: [-66, 0, 0]}},
    {mode: "3D", shape: "linear", name: "Scatter", values: {spacing: 220, randPos: 320, randScale: 20, randRot: 10}},
    {mode: "3D", shape: "linear", name: "Cover Flow", values: {spacing: 200, otherRot: 62, otherZ: 320, range: 0.5}},
    // Turned 45 degrees with Spacing = Z Position / Falloff, the stack runs
    // straight back while the front card leaves straight to the left.
    {mode: "3D", shape: "linear", name: "Card Deck", values: {spacing: 300, sides: 2, autoOrient: 2, otherZ: 6000, range: 20, randRot: 2}, transform: {position: [0, 60, 0], rotation: [10, -45, 0]}},
    {mode: "3D", shape: "ellipse", name: "Default", values: {width: 1500, depth: 1000}, transform: {rotation: [14, 0, 0]}},
    {mode: "3D", shape: "ellipse", name: "Ring", values: {width: 1100, depth: 1100, autoOrient: 3}, transform: {rotation: [12, 0, 0]}},
    {mode: "3D", shape: "ellipse", name: "Arc", values: {width: 1800, depth: 1800, arc: 120}, transform: {position: [0, 0, 900], rotation: [8, 0, 0]}},
    {mode: "3D", shape: "ellipse", name: "Helix", values: {width: 420, depth: 420, arc: 360, rise: 50, autoOrient: 5}, transform: {rotation: [18, 60, 0]}},
    {mode: "3D", shape: "path", name: "Default", values: {}},
    {mode: "3D", shape: "sphere", name: "Default", values: {radius: 360, autoOrient: 4}},
    {mode: "3D", shape: "sphere", name: "Focus", values: {radius: 420, autoOrient: 2, otherScale: 60, otherOpacity: 70, range: 2.5}}
];
if (typeof window !== "undefined") window.AutoCarouselPresets = AC_PRESETS;
