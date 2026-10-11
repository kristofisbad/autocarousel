// AutoCarousel v10 3D card expressions (ExtendScript ES3). Four per card:
// Position, Orientation (which also carries the rig's card rotation), Scale,
// and Opacity. The card's own X/Y/Z Rotation stay untouched. Each effect
// read costs time, so settings that are often neutral (Other Cards, Random)
// are read first and the rest is skipped while they are.

function ac3DCardExpressions(shape, instanceId, slot, count, seed, controllerIndex) {
    var index = acSchemaIndex("3D", shape);
    var expressions = {};
    expressions["ADBE Position"] = acCardPrelude("3D", shape, instanceId, slot, count, seed, controllerIndex, "full", ["acmAdd", "acmMul", "acmRotate", "acmRandom"]) +
        "var acRX = acv(" + index.randX + "), acRY = acv(" + index.randY + "), acRZ = acv(" + index.randZ + "), acOZ = acv(" + index.otherZ + ");\n" +
        "var acP = g.p;\n" +
        "if (acRX !== 0 || acRY !== 0 || acRZ !== 0) { var rs = acv(" + index.seed + "); acP = acmAdd(acP, [(acmRandom(rs, cs, 1) * 2 - 1) * acRX, (acmRandom(rs, cs, 2) * 2 - 1) * acRY, (acmRandom(rs, cs, 3) * 2 - 1) * acRZ]); }\n" +
        "if (acOZ !== 0) acP = acmAdd(acP, [0, 0, acWeight(g) * acOZ]);\n" +
        "var acPos = acv(" + index.position + ");\n" +
        "var acOff = [acPos[0] - ctrl.width / 2, acPos[1] - ctrl.height / 2, acPos[2]];\n" +
        "var acWorld = ctrl.toWorld(acmAdd(acOff, acmRotate(acmMul(acP, acv(" + index.scale + ") / 100), acv(" + index.rotX + "), acv(" + index.rotY + "), acv(" + index.rotZ + "))));\n" +
        "thisLayer.hasParent ? thisLayer.parent.fromWorld(acWorld) : acWorld;" + AC_EXPRESSION_END;
    // Path needs the full geometry for Along Path and Towards Center; the
    // other shapes compute the shape only when Auto-Orient needs it.
    var orientMath = ["acmAdd", "acmMul", "acmRotate", "acmRandom", "acmNorm", "acmFrame", "acmCameraFrame", "acmFaceEye", "acmToParent", "acmEuler", "acGeometry"];
    expressions["ADBE Orientation"] = acCardPrelude("3D", shape, instanceId, slot, count, seed, controllerIndex, "slot", orientMath) +
        "var acO = Math.round(acv(" + index.autoOrient + "));\n" +
        "var acG = acO === 3 || acO === 4 ? acGeometry() : null;\n" +
        "var acR = [acv(" + index.rotX + "), acv(" + index.rotY + "), acv(" + index.rotZ + ")];\n" +
        "var acPos = transform.position.value;\n" +
        "var acWorld = thisLayer.hasParent ? thisLayer.parent.toWorld(acPos) : acPos;\n" +
        "var acCam = thisComp.activeCamera;\n" +
        "var acEye = acCam.toWorld([0, 0, 0]);\n" +
        "var acF;\n" +
        "if (acO === 2) acF = acmCameraFrame(acWorld, acEye, acCam.toWorldVec([0, 1, 0]));\n" +
        "else {\n" +
        "    var acL = acG === null ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]] : acmFrame(acO, acG.p, acG.t);\n" +
        "    acF = [];\n" +
        "    for (var k = 0; k < 3; k++) acF.push(acmNorm(ctrl.toWorldVec(acmRotate(acL[k], acR[0], acR[1], acR[2]))));\n" +
        "}\n" +
        "acF = acmFaceEye(acF, acWorld, acEye);\n" +
        "var acCR = [acv(" + index.cardRotX + "), acv(" + index.cardRotY + "), acv(" + index.cardRotZ + ")];\n" +
        "var acOR = acv(" + index.otherRot + ");\n" +
        "if (acOR !== 0) { var acI = acSlot(); acCR[1] += acI.side * acWeight(acI) * acOR; }\n" +
        "var acRR = acv(" + index.randRot + ");\n" +
        "if (acRR !== 0) acCR[2] += (acmRandom(acv(" + index.seed + "), cs, 4) * 2 - 1) * acRR;\n" +
        "var acB = acF;\n" +
        "if (acCR[0] !== 0 || acCR[1] !== 0 || acCR[2] !== 0) {\n" +
        "    var acC = [acmRotate([1, 0, 0], acCR[0], acCR[1], acCR[2]), acmRotate([0, 1, 0], acCR[0], acCR[1], acCR[2]), acmRotate([0, 0, 1], acCR[0], acCR[1], acCR[2])];\n" +
        "    acB = [];\n" +
        "    for (var c = 0; c < 3; c++) acB.push(acmAdd(acmAdd(acmMul(acF[0], acC[c][0]), acmMul(acF[1], acC[c][1])), acmMul(acF[2], acC[c][2])));\n" +
        "}\n" +
        "if (thisLayer.hasParent) acB = acmToParent(acB, [thisLayer.parent.toWorldVec([1, 0, 0]), thisLayer.parent.toWorldVec([0, 1, 0]), thisLayer.parent.toWorldVec([0, 0, 1])]);\n" +
        "acmEuler(acB);" + AC_EXPRESSION_END;
    expressions["ADBE Scale"] = acCardPrelude("3D", shape, instanceId, slot, count, seed, controllerIndex, "slot", ["acmBlend", "acmDot"]) +
        "var acOS = acv(" + index.otherScale + ");\n" +
        "var acX = ctrl.toWorldVec([1, 0, 0]);\n" +
        "var acK = acv(" + index.scale + ") / 100 * (acOS === 100 ? 1 : acmBlend(1, acOS / 100, acWeight(acSlot()))) * Math.sqrt(acmDot(acX, acX));\n" +
        "[value[0] * acK, value[1] * acK, value[2] * acK];" + AC_EXPRESSION_END;
    expressions["ADBE Opacity"] = acCardPrelude("3D", shape, instanceId, slot, count, seed, controllerIndex, "slot", ["acmBlend"]) +
        "var acOO = acv(" + index.otherOpacity + ");\n" +
        "value * acv(" + index.opacity + ") / 100 * (acOO === 100 ? 1 : acmBlend(1, acOO / 100, acWeight(acSlot())));" + AC_EXPRESSION_END;
    return expressions;
}
