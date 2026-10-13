// AutoCarousel v10 effect schema (ES3, single source). The host builds and
// reads the effect from it, tools/build-ffx.js generates the .ffx files from
// it, and the panel preview takes its defaults from it.
var AC_SHAPES = {"2D": ["linear", "ellipse", "path"], "3D": ["linear", "ellipse", "path", "sphere"]};
var AC_SHAPE_NAMES = {linear: "Linear", ellipse: "Ellipse", path: "Path", sphere: "Sphere"};
var AC_ORIENT_3D = ["Off", "Towards Camera", "Along Path", "Towards Center"];
var AC_ORIENT_2D = ["Off", "Along Path"];
var AC_SIDES = ["Both", "One"];
var AC_FRONT_AT_2D = ["Bottom", "Top"];
var AC_FRONT_AT_3D = ["Near", "Far"];

function acContains(list, value) {
    for (var i = 0; i < list.length; i++) if (list[i] === value) return true;
    return false;
}

// Effect schema. Expressions address parameters by index into this table
// (display names repeat across sections). Group starts and ends are
// parameters too. Changing a table means a new effect match name.

function acSlider(key, name, value, min, max, sliderMin, sliderMax, precision, percent) {
    return {key: key, type: "slider", name: name, "default": value, min: min, max: max, sliderMin: sliderMin, sliderMax: sliderMax, precision: precision, percent: !!percent};
}
function acAngle(key, name, value) { return {key: key, type: "angle", name: name, "default": value}; }
function acGroup(name) { return {type: "group", name: name}; }
function acGroupEnd() { return {type: "groupEnd"}; }

function acSchema(mode, shape) {
    if (!acContains(AC_SHAPES[mode] || [], shape)) throw new Error("Unknown carousel shape.");
    var is3D = mode === "3D";
    var p = [acGroup(AC_SHAPE_NAMES[shape])];
    if (shape === "linear") {
        p.push(acSlider("spacing", "Spacing", 470, -100000, 100000, 0, 2000, 1));
        p.push({key: "sides", type: "popup", name: "Sides", options: AC_SIDES, "default": 1});
    }
    if (shape === "ellipse") {
        p.push(acSlider("width", "Width", 900, 0, 100000, 0, 4000, 1));
        p.push(is3D ? acSlider("depth", "Depth", 900, 0, 100000, 0, 4000, 1) : acSlider("height", "Height", 400, 0, 100000, 0, 4000, 1));
        p.push(acSlider("arc", "Arc", 360, 0, 360, 0, 360, 1));
        p.push({key: "frontAt", type: "popup", name: "Front Card At", options: is3D ? AC_FRONT_AT_3D : AC_FRONT_AT_2D, "default": 1});
    }
    if (shape === "path") {
        p.push({key: "pathLayer", type: "layer", name: "Path Layer"});
        p.push(acSlider("spacing", "Spacing", 460, -100000, 100000, 0, 2000, 1));
    }
    if (shape === "sphere") p.push(acSlider("radius", "Radius", 260, 0, 100000, 0, 2000, 1));
    p.push(acGroupEnd());
    p.push(acGroup("Animation"));
    p.push(acSlider("frontCard", "Front Card", 0, -100000, 100000, -20, 20, 2));
    p.push(acSlider("speed", "Speed", 0, -1000, 1000, -5, 5, 2));
    p.push(acGroupEnd());
    p.push(acGroup("Carousel Transform"));
    p.push(is3D ? {key: "position", type: "point3d", name: "Position", "default": [50, 50, 0]} : {key: "position", type: "point", name: "Position", "default": [50, 50]});
    p.push(acSlider("scale", "Scale", 100, 0, 100000, 0, 400, 1, true));
    if (is3D) {
        p.push(acAngle("rotX", "X Rotation", 0));
        p.push(acAngle("rotY", "Y Rotation", 0));
    }
    p.push(acAngle("rotZ", is3D ? "Z Rotation" : "Rotation", 0));
    p.push(acSlider("opacity", "Opacity", 100, 0, 100, 0, 100, 1, true));
    p.push(acGroupEnd());
    p.push(acGroup("Card Transform"));
    if (is3D) {
        p.push(acAngle("cardRotX", "X Rotation", 0));
        p.push(acAngle("cardRotY", "Y Rotation", 0));
    }
    p.push(acAngle("cardRotZ", is3D ? "Z Rotation" : "Rotation", 0));
    p.push({key: "autoOrient", type: "popup", name: "Auto-Orient", options: is3D ? AC_ORIENT_3D : AC_ORIENT_2D, "default": 1});
    p.push(acGroupEnd());
    p.push(acGroup("Other Cards"));
    p.push(acSlider("otherScale", "Scale", 100, 0, 1000, 0, 200, 1, true));
    p.push(acSlider("otherOpacity", "Opacity", 100, 0, 100, 0, 100, 1, true));
    p.push(acAngle("otherRot", is3D ? "Y Rotation" : "Rotation", 0));
    if (is3D) p.push(acSlider("otherZ", "Z Position", 0, -100000, 100000, -2000, 2000, 1));
    p.push(acSlider("range", "Range", 1, 0, 1000, 0, 10, 2));
    p.push(acGroupEnd());
    p.push(acGroup("Random"));
    p.push(acSlider("randX", "X Position", 0, 0, 100000, 0, 1000, 1));
    p.push(acSlider("randY", "Y Position", 0, 0, 100000, 0, 1000, 1));
    if (is3D) p.push(acSlider("randZ", "Z Position", 0, 0, 100000, 0, 1000, 1));
    p.push(acSlider("randScale", "Scale", 0, 0, 100, 0, 100, 1, true));
    if (is3D) {
        p.push(acAngle("randRotX", "X Rotation", 0));
        p.push(acAngle("randRotY", "Y Rotation", 0));
    }
    p.push(acAngle("randRot", is3D ? "Z Rotation" : "Rotation", 0));
    p.push(acSlider("seed", "Random Seed", 1, 0, 100000, 0, 1000, 0));
    p.push(acGroupEnd());
    return p;
}

// 1-based parameter index of each key, as expressions and scripts use it.
function acSchemaIndex(mode, shape) {
    var schema = acSchema(mode, shape);
    var index = {};
    for (var i = 0; i < schema.length; i++) if (schema[i].key) index[schema[i].key] = i + 1;
    return index;
}

function acEffectName(mode) { return "Carousel " + mode; }
function acEffectMatchName(mode, shape) { return "Pseudo/AC10r2 " + mode + " " + AC_SHAPE_NAMES[shape]; }
function acFfxFileName(mode, shape) { return "Carousel " + mode + " " + AC_SHAPE_NAMES[shape] + ".ffx"; }

if (typeof window !== "undefined") window.AutoCarouselSchema = {shapes: AC_SHAPES, shapeNames: AC_SHAPE_NAMES, schema: acSchema, index: acSchemaIndex};
