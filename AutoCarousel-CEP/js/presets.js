// AutoCarousel v10 presets (ES3). A preset only fills starting values; the
// host validates and clamps them, and every value stays editable in Effect
// Controls. Keys are the effect schema keys in CarouselShared.jsx.
// "Default" comes first for each dimension and shape.
var AC_PRESETS = [
    {mode: "2D", shape: "linear", name: "Default", values: {}},
    {mode: "2D", shape: "linear", name: "Slider", values: {spacing: 420, otherScale: 85, otherOpacity: 50}},
    {mode: "2D", shape: "ellipse", name: "Default", values: {}},
    {mode: "2D", shape: "ellipse", name: "Oval Collage", values: {width: 1000, height: 420, otherScale: 80, range: 2, randX: 30, randY: 20, randRot: 12}},
    {mode: "2D", shape: "ellipse", name: "Arc", values: {width: 1400, height: 1000, arc: 100, autoOrient: 2, position: [0, -380]}},
    {mode: "2D", shape: "path", name: "Default", values: {}},
    {mode: "3D", shape: "linear", name: "Default", values: {}},
    {mode: "3D", shape: "linear", name: "Slider", values: {spacing: 380, otherScale: 85, otherOpacity: 60, otherZ: 150}},
    {mode: "3D", shape: "linear", name: "Cover Flow", values: {spacing: 160, otherRot: 60, otherZ: 250}},
    {mode: "3D", shape: "linear", name: "Stack", values: {spacing: 0, otherZ: 400, otherScale: 95, range: 4, randRot: 4}},
    {mode: "3D", shape: "linear", name: "Cloud", values: {spacing: 250, randX: 300, randY: 200, randZ: 600, randRot: 10}},
    {mode: "3D", shape: "ellipse", name: "Default", values: {}},
    {mode: "3D", shape: "ellipse", name: "Ring", values: {width: 1100, depth: 1100, rotX: -10, autoOrient: 3}},
    {mode: "3D", shape: "ellipse", name: "Arc", values: {width: 1600, depth: 1600, arc: 120, autoOrient: 3}},
    {mode: "3D", shape: "path", name: "Default", values: {}},
    {mode: "3D", shape: "sphere", name: "Default", values: {}},
    {mode: "3D", shape: "sphere", name: "Focus Cloud", values: {radius: 300, autoOrient: 2, otherScale: 70, otherOpacity: 50, range: 3}}
];
if (typeof window !== "undefined") window.AutoCarouselPresets = AC_PRESETS;
