// AutoCarousel v10 3D card expressions (ExtendScript ES3).

// Carousel-space card position -> world, shared by Position and Orientation.
function ac3DPlacement(index) {
    return "var acP = acmAdd(g.p, [(acmRandom(rs, cs, 1) * 2 - 1) * acv(" + index.randX + "), (acmRandom(rs, cs, 2) * 2 - 1) * acv(" + index.randY + "), (acmRandom(rs, cs, 3) * 2 - 1) * acv(" + index.randZ + ") + w * acv(" + index.otherZ + ")]);\n" +
        "var acPos = acv(" + index.position + ");\n" +
        "var acOff = [acPos[0] - ctrl.width / 2, acPos[1] - ctrl.height / 2, acPos[2]];\n" +
        "var acR = [acv(" + index.rotX + "), acv(" + index.rotY + "), acv(" + index.rotZ + ")];\n" +
        "var acWorld = ctrl.toWorld(acmAdd(acOff, acmRotate(acmMul(acP, acv(" + index.scale + ") / 100), acR[0], acR[1], acR[2])));\n";
}

function ac3DCardExpressions(shape, instanceId, slot, count, seed, controllerIndex) {
    var index = acSchemaIndex("3D", shape);
    var light = acCardPrelude("3D", shape, instanceId, slot, count, seed, controllerIndex, false);
    var full = acCardPrelude("3D", shape, instanceId, slot, count, seed, controllerIndex, true);
    var expressions = {};
    expressions["ADBE Position"] = full + ac3DPlacement(index) +
        "thisLayer.hasParent ? thisLayer.parent.fromWorld(acWorld) : acWorld;" + AC_EXPRESSION_END;
    expressions["ADBE Orientation"] = full + ac3DPlacement(index) +
        "var acCam = thisComp.activeCamera;\n" +
        "var acEye = acCam.toWorld([0, 0, 0]);\n" +
        "var acO = Math.round(acv(" + index.autoOrient + "));\n" +
        "var acF;\n" +
        "if (acO === 2) acF = acmCameraFrame(acWorld, acEye, acCam.toWorldVec([0, 1, 0]));\n" +
        "else {\n" +
        "    var acL = acmFrame(acO, g.p, g.t);\n" +
        "    acF = [];\n" +
        "    for (var k = 0; k < 3; k++) acF.push(acmNorm(ctrl.toWorldVec(acmRotate(acL[k], acR[0], acR[1], acR[2]))));\n" +
        "}\n" +
        "acF = acmFaceEye(acF, acWorld, acEye);\n" +
        "if (thisLayer.hasParent) acF = acmToParent(acF, [thisLayer.parent.toWorldVec([1, 0, 0]), thisLayer.parent.toWorldVec([0, 1, 0]), thisLayer.parent.toWorldVec([0, 0, 1])]);\n" +
        "acmEuler(acF);" + AC_EXPRESSION_END;
    expressions["ADBE Rotate X"] = light + "value + acv(" + index.cardRotX + ");" + AC_EXPRESSION_END;
    expressions["ADBE Rotate Y"] = full + "value + acv(" + index.cardRotY + ") + g.side * w * acv(" + index.otherRot + ");" + AC_EXPRESSION_END;
    expressions["ADBE Rotate Z"] = light + "value + acv(" + index.cardRotZ + ") + (acmRandom(rs, cs, 4) * 2 - 1) * acv(" + index.randRot + ");" + AC_EXPRESSION_END;
    expressions["ADBE Scale"] = full +
        "var acX = ctrl.toWorldVec([1, 0, 0]);\n" +
        "var acK = acv(" + index.scale + ") / 100 * acmBlend(1, acv(" + index.otherScale + ") / 100, w) * Math.sqrt(acmDot(acX, acX));\n" +
        "[value[0] * acK, value[1] * acK, value[2] * acK];" + AC_EXPRESSION_END;
    expressions["ADBE Opacity"] = full +
        "value * acv(" + index.opacity + ") / 100 * acmBlend(1, acv(" + index.otherOpacity + ") / 100, w);" + AC_EXPRESSION_END;
    return expressions;
}
