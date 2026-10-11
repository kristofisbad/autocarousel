// AutoCarousel v10 presets (ES3). A preset only fills starting values; the
// host validates and clamps them, and every value stays editable in Effect
// Controls. Keys are the effect schema keys in CarouselShared.jsx.
// "Default" comes first for each dimension and shape.
var AC_PRESETS = [
    {mode: "2D", shape: "linear", name: "Default", values: {}},
    {mode: "2D", shape: "linear", name: "Slider", values: {spacing: 540, otherScale: 85, otherOpacity: 45}},
    {mode: "2D", shape: "ellipse", name: "Default", values: {width: 1300, height: 520}},
    {mode: "2D", shape: "ellipse", name: "Oval Collage", values: {width: 1300, height: 520, otherScale: 75, range: 3, randX: 40, randY: 30, randRot: 12}},
    {mode: "2D", shape: "ellipse", name: "Arc", values: {width: 1500, height: 1100, arc: 90, autoOrient: 2, position: [0, -420]}},
    {mode: "2D", shape: "ellipse", name: "Hand of Cards", values: {width: 1700, height: 1700, arc: 60, autoOrient: 2, otherScale: 90, position: [0, -700]}},
    {mode: "2D", shape: "path", name: "Default", values: {}},
    {mode: "3D", shape: "linear", name: "Default", values: {}},
    {mode: "3D", shape: "linear", name: "Slider", values: {spacing: 500, otherScale: 85, otherOpacity: 60, otherZ: 150}},
    {mode: "3D", shape: "linear", name: "Cover Flow", values: {spacing: 150, otherRot: 62, otherZ: 320}},
    {mode: "3D", shape: "linear", name: "Stack", values: {spacing: 45, rotZ: 90, cardRotZ: -90, otherZ: 450, range: 3, randRot: 3}},
    {mode: "3D", shape: "linear", name: "Cloud", values: {spacing: 220, randX: 260, randY: 200, randZ: 500, randRot: 10}},
    {mode: "3D", shape: "ellipse", name: "Default", values: {width: 1500, depth: 1000, rotX: 14}},
    {mode: "3D", shape: "ellipse", name: "Ring", values: {width: 1100, depth: 1100, rotX: 12, autoOrient: 3}},
    {mode: "3D", shape: "ellipse", name: "Arc", values: {width: 1800, depth: 1800, arc: 120, rotX: 8, position: [0, 0, 900]}},
    {mode: "3D", shape: "path", name: "Default", values: {}},
    {mode: "3D", shape: "sphere", name: "Default", values: {radius: 360, autoOrient: 4}},
    {mode: "3D", shape: "sphere", name: "Focus Cloud", values: {radius: 420, autoOrient: 2, otherScale: 60, otherOpacity: 70, range: 2.5}}
];
if (typeof window !== "undefined") window.AutoCarouselPresets = AC_PRESETS;
