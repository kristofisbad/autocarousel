var fs = require("fs");
var path = require("path");
var vm = require("vm");

console.log("Running AutoCarousel Smoke Tests...");

var sharedCode = fs.readFileSync(path.join(__dirname, "..", "AutoCarousel-CEP", "jsx", "CarouselShared.jsx"), "utf8");
var c3dCode = fs.readFileSync(path.join(__dirname, "..", "AutoCarousel-CEP", "jsx", "Carousel3D.jsx"), "utf8");
var pathCode = fs.readFileSync(path.join(__dirname, "..", "AutoCarousel-CEP", "jsx", "PathCarousel.jsx"), "utf8");
var selfTestCode = fs.readFileSync(path.join(__dirname, "AutoCarousel-SelfTest.jsx"), "utf8");
var selfTest2DCode = fs.readFileSync(path.join(__dirname, "AutoCarousel-2D-SelfTest.jsx"), "utf8");
var selfTestBundleBuilderCode = fs.readFileSync(path.join(__dirname, "build_ae_selftest_bundle.js"), "utf8");
var hostCode = fs.readFileSync(path.join(__dirname, "..", "AutoCarousel-CEP", "jsx", "hostscript.jsx"), "utf8");
var appCode = fs.readFileSync(path.join(__dirname, "..", "AutoCarousel-CEP", "js", "app.js"), "utf8");
var panelStateCode = fs.readFileSync(path.join(__dirname, "..", "AutoCarousel-CEP", "js", "panelState.js"), "utf8");
var preview3DCode = fs.readFileSync(path.join(__dirname, "..", "AutoCarousel-CEP", "js", "carousel3d.js"), "utf8");
var previewPathCode = fs.readFileSync(path.join(__dirname, "..", "AutoCarousel-CEP", "js", "pathCarousel.js"), "utf8");
var panelCode = fs.readFileSync(path.join(__dirname, "..", "AutoCarousel-CEP", "index.html"), "utf8");
var panelStyleCode = fs.readFileSync(path.join(__dirname, "..", "AutoCarousel-CEP", "css", "style.css"), "utf8");
var manifestCode = fs.readFileSync(path.join(__dirname, "..", "AutoCarousel-CEP", "CSXS", "manifest.xml"), "utf8");

function CompItem() {}
function Shape() {}

var undoGroups = [];
var sandbox = {
    app: {
        project: null,
        beginUndoGroup: function (name) { undoGroups.push(name); },
        endUndoGroup: function () { undoGroups.pop(); }
    },
    CompItem: CompItem,
    Shape: Shape,
    console: console
};

// Evaluate the host bundle in a new VM context.
vm.runInNewContext(
    sharedCode + "\n" + c3dCode + "\n" + pathCode + "\n" + hostCode,
    sandbox
);

// Test 1: Shared Helper Functions
console.log("Test 1: Testing Shared Helpers...");
if (sandbox.acSanitizeName(" My; Carousel: \\\"1\" \nNext ") !==
        "My; Carousel: \\\"1\"  Next") {
    throw new Error("acSanitizeName failed");
}
if (sandbox.acEscExpr('hello "world"') !== 'hello \\"world\\"') {
    throw new Error("acEscExpr failed");
}
var tag = sandbox.acBuildTagPrefix("ac_123");
if (tag !== "// AutoCarousel:v3:id=ac_123") {
    throw new Error("acBuildTagPrefix failed: " + tag);
}
var generatedOne = sandbox.acGenerateInstanceId(null);
var generatedTwo = sandbox.acGenerateInstanceId(null);
if (generatedOne === generatedTwo || generatedOne.indexOf("ac_") !== 0) {
    throw new Error("acGenerateInstanceId did not produce unique AutoCarousel ids");
}
var adversarialMetadataName = "Hero; | = % \"Quote\"\n\u00c1rvíztűrő";
var metadataToken = sandbox.acBuildManagedComment(
    "ac_meta_safe",
    "Path",
    adversarialMetadataName,
    "Controller",
    {pathKind: "custom", maskIndex: 2, maskName: "Mask; | 2"}
);
var metadataComment = "User note MY_AC_ID=keep; " + metadataToken +
    " trailing user text";
var parsedMetadata = sandbox.acReadMetadata(metadataComment);
if (!parsedMetadata.valid || parsedMetadata.data.id !== "ac_meta_safe" ||
        parsedMetadata.data.name !== adversarialMetadataName ||
        parsedMetadata.data.maskIndex !== "2" ||
        parsedMetadata.data.maskName !== "Mask; | 2" ||
        sandbox.acCommentValue(metadataComment, "AC_NAME") !==
            adversarialMetadataName) {
    throw new Error("Versioned metadata did not round-trip adversarial values");
}
var strippedMetadataComment = sandbox.acRemoveMetadata(
    metadataComment,
    "ac_meta_safe"
);
if (strippedMetadataComment !==
        "User note MY_AC_ID=keep; trailing user text") {
    throw new Error("Metadata cleanup changed adjacent user comments");
}
var lookalikeMetadata = "MY_" + metadataToken;
var lookalikeMetadataInfo = sandbox.acReadMetadata(lookalikeMetadata);
if (lookalikeMetadataInfo.present ||
        sandbox.acRemoveMetadata(lookalikeMetadata, "ac_meta_safe") !==
            lookalikeMetadata) {
    throw new Error("A longer user metadata key established ownership");
}
var corruptMetadata = metadataToken.replace("Hero", "Hera");
if (!sandbox.acReadMetadata(corruptMetadata).present ||
        sandbox.acReadMetadata(corruptMetadata).valid) {
    throw new Error("Corrupt metadata was accepted as current ownership");
}
var duplicateMetadataInfo = sandbox.acReadMetadata(
    metadataToken + " " + metadataToken
);
if (!duplicateMetadataInfo.duplicate || duplicateMetadataInfo.valid) {
    throw new Error("Duplicate current metadata was not treated as ambiguous");
}
var fitComp = new CompItem();
fitComp.width = 1000;
fitComp.time = 0;
var fitLayerA = {
    sourceRectAtTime: function () { return {width: 200, height: 100}; },
    property: function (name) {
        return name === "Scale" ? {value: [100, 100]} : null;
    }
};
var fitLayerB = {
    sourceRectAtTime: function () { return {width: 100, height: 300}; },
    property: function (name) {
        return name === "Scale" ? {value: [200, 50]} : null;
    }
};
var fitValues = sandbox.acCalculate3DFit(fitComp, [fitLayerA, fitLayerB], 360);
if (fitValues.radius < 100 || fitValues.viewDistance <= fitValues.radius ||
        fitValues.count !== 2) {
    throw new Error("acCalculate3DFit returned unsafe layout values");
}
var portraitComp = new CompItem();
portraitComp.width = 720;
portraitComp.height = 1280;
portraitComp.time = 0;
var portraitFit = sandbox.acCalculate3DFit(
    portraitComp,
    [fitLayerA, fitLayerB],
    "ring",
    {spread: 300, padding: 120}
);
var portraitFitNoPadding = sandbox.acCalculate3DFit(
    portraitComp,
    [fitLayerA, fitLayerB],
    "ring",
    {spread: 300, padding: 0}
);
if (portraitFit.size <= portraitFitNoPadding.size ||
        portraitFit.viewDistance <= portraitFit.size) {
    throw new Error("Portrait Fit did not include per-side padding safely");
}
var layoutNames = ["ring", "globe", "tilted", "depth"];
var layoutCounts = [3, 4, 5, 12, 24, 48];
var layoutProgress = [-1000.25, -1, 0, 0.5, 99999.75];
for (var fitLayoutIndex = 0; fitLayoutIndex < layoutNames.length; fitLayoutIndex++) {
    for (var fitCountIndex = 0; fitCountIndex < layoutCounts.length; fitCountIndex++) {
        var fitLayers = [];
        for (var fitLayerIndex = 0; fitLayerIndex < layoutCounts[fitCountIndex]; fitLayerIndex++) {
            fitLayers.push(fitLayerIndex % 2 ? fitLayerA : fitLayerB);
        }
        var layoutFit = sandbox.acCalculate3DFit(
            fitComp,
            fitLayers,
            layoutNames[fitLayoutIndex],
            {spread: fitLayoutIndex === 3 ? 220 : 270, opening: 35}
        );
        if (!isFinite(layoutFit.size) || layoutFit.size < 100 ||
                !isFinite(layoutFit.viewDistance) || layoutFit.viewDistance <= layoutFit.size ||
                layoutFit.count !== layoutCounts[fitCountIndex]) {
            throw new Error("Unsafe Fit result for " + layoutNames[fitLayoutIndex] +
                " at " + layoutCounts[fitCountIndex] + " cards");
        }
    }
}
var parsedDistance = sandbox.acHost3DViewDistance({
    property: function () {
        return {expression: "ctrl.toWorld(ctrl.anchorPoint) + [0, 0, -1350];"};
    }
});
if (parsedDistance !== 1350) {
    throw new Error("acHost3DViewDistance did not recover the owned camera distance");
}
var cameraExpressions = sandbox.ac3DBuildCameraExpressions(
    {name: "Camera Controls"},
    "ac_camera_syntax",
    {viewDistance: 900}
);
try {
    new Function(cameraExpressions.position);
    new Function(cameraExpressions.pointOfInterest);
    new Function(cameraExpressions.focusDistance);
} catch (cameraSyntaxError) {
    throw new Error("Generated camera expression is invalid JavaScript: " +
        cameraSyntaxError.message);
}
if (cameraExpressions.focusDistance.indexOf('acv("Camera distance"') === -1) {
    throw new Error("Camera focus is not linked to live Camera distance");
}
if (!sandbox.acIsOwnedExpression("// AutoCarousel:v3:id=ac_123", "ac_123")) {
    throw new Error("acIsOwnedExpression failed for valid tag");
}
var parsedArgs = sandbox.acParseJsonArgs(
    '{"zero":0,"enabled":false,"name":"A, B\\n\\u263a",' +
        '"items":[1,-2.5e2,null,{"ok":true}]}'
);
if (parsedArgs.zero !== 0 || parsedArgs.enabled !== false ||
        parsedArgs.name !== "A, B\n\u263a" ||
        parsedArgs.items[1] !== -250 || parsedArgs.items[3].ok !== true) {
    throw new Error("Restricted bridge parser changed valid JSON values");
}
fitComp.id = 101;
sandbox.app.project = {activeItem: fitComp};
var changedCompResult = hostEnvelope(sandbox.cepCreateCarousel(
    '{"mode":"Path","expectedCompId":"202"}'
));
if (changedCompResult.ok || changedCompResult.changed ||
        changedCompResult.rollback !== "not_needed" ||
        changedCompResult.code !== "COMPOSITION_CHANGED") {
    throw new Error("A stale composition action was not rejected before mutation");
}
var rejectedBridgePayloads = [
    '{"x":(function(){return 1;})()}',
    '{"__proto__":{"owned":true}}',
    '{"x":1,}',
    '[1,2,3]',
    '{"x":01}'
];
for (var payloadIndex = 0;
        payloadIndex < rejectedBridgePayloads.length;
        payloadIndex++) {
    var rejectedPayload = false;
    try {
        sandbox.acParseJsonArgs(rejectedBridgePayloads[payloadIndex]);
    } catch (payloadError) {
        rejectedPayload = true;
    }
    if (!rejectedPayload) {
        throw new Error("Restricted bridge parser accepted unsafe payload " +
            payloadIndex);
    }
}
var encodedHostName = sandbox.acHostJsonString('Mask, "A"\nB');
if (JSON.parse(encodedHostName) !== 'Mask, "A"\nB') {
    throw new Error("Host JSON string encoder lost a mask-layer name");
}
var linearBakeIndexes = sandbox.acReducedBakeIndexes(
    [0, 1, 2, 3],
    [[0, 0], [10, 20], [20, 40], [30, 60]],
    0.001
);
if (linearBakeIndexes.length !== 2 || linearBakeIndexes[0] !== 0 ||
        linearBakeIndexes[1] !== 3) {
    throw new Error("Bake reduction did not collapse linear samples");
}
var curvedBakeIndexes = sandbox.acReducedBakeIndexes(
    [0, 1, 2],
    [0, 10, 0],
    0.001
);
if (curvedBakeIndexes.length !== 3) {
    throw new Error("Bake reduction discarded a real motion change");
}
var orbitTimes = [];
var orbitValues = [];
for (var orbitSample = 0; orbitSample < 9; orbitSample++) {
    var orbitAngle = orbitSample * Math.PI / 80;
    orbitTimes.push(orbitSample / 10);
    orbitValues.push([
        Math.cos(orbitAngle) * 250,
        Math.sin(orbitAngle) * 250
    ]);
}
var orbitBakeIndexes = sandbox.acReducedBakeIndexes(
    orbitTimes,
    orbitValues,
    sandbox.AC_BAKE_POSITION_TOLERANCE
);
if (orbitBakeIndexes.length >= orbitValues.length) {
    throw new Error("Bake reduction retained every sample of ordinary orbit motion");
}
if (sharedCode.indexOf("incoming.push(0);") === -1 ||
        sharedCode.indexOf("outgoing.push(0);") === -1) {
    throw new Error("Reduced spatial keys are not forced to linear segments");
}
var badInstanceId = false;
try { sandbox.acValidateInstanceId("bad\nid"); }
catch(instanceIdError) { badInstanceId = true; }
if (!badInstanceId) {
    throw new Error("Generated expression IDs accept unsafe characters");
}
if (sandbox.ac3DNumber("12junk", 7, 0, 100) !== 7 ||
        sandbox.acPathNumber("12junk", 8, 0, 100) !== 8 ||
        sandbox.acPathNumber(999, 0, 0, 100) !== 100) {
    throw new Error("Host numeric validation accepted partial or out-of-range values");
}
var badBoolean = false;
try { sandbox.acBooleanOption("false", false, "Test option"); }
catch(booleanError) { badBoolean = true; }
if (!badBoolean || sandbox.acBooleanOption(false, true) !== false ||
        sandbox.acBooleanOption(true, false) !== true) {
    throw new Error("Host boolean validation accepted an ambiguous bridge value");
}

for (var layoutIndex = 0; layoutIndex < layoutNames.length; layoutIndex++) {
    for (var countIndex = 0; countIndex < layoutCounts.length; countIndex++) {
        for (var progressIndex = 0; progressIndex < layoutProgress.length; progressIndex++) {
            var point = sandbox.ac3DLayoutPoint(
                layoutNames[layoutIndex],
                layoutCounts[countIndex] - 1,
                layoutCounts[countIndex],
                layoutProgress[progressIndex],
                {
                    size: countIndex === 0 ? 0 : 750,
                    spread: layoutIndex === 3 ? -10 : 999,
                    tilt: 500,
                    backFade: 200,
                    opening: 999,
                    reverseDirection: progressIndex % 2 === 0
                }
            );
            if (!isFinite(point.x) || !isFinite(point.y) || !isFinite(point.z) ||
                    !isFinite(point.opacity) || point.opacity < 0 || point.opacity > 100) {
                throw new Error("Layout geometry returned an unsafe value for " + layoutNames[layoutIndex]);
            }
            var repeatedPoint = sandbox.ac3DLayoutPoint(
                layoutNames[layoutIndex],
                layoutCounts[countIndex] - 1,
                layoutCounts[countIndex],
                layoutProgress[progressIndex],
                {
                    size: countIndex === 0 ? 0 : 750,
                    spread: layoutIndex === 3 ? -10 : 999,
                    tilt: 500,
                    backFade: 200,
                    opening: 999,
                    reverseDirection: progressIndex % 2 === 0
                }
            );
            if (point.x !== repeatedPoint.x || point.y !== repeatedPoint.y ||
                    point.z !== repeatedPoint.z || point.opacity !== repeatedPoint.opacity) {
                throw new Error("Layout geometry is not deterministic for " + layoutNames[layoutIndex]);
            }
        }
    }
}
var malformedPoint = sandbox.ac3DLayoutPoint("globe", NaN, -50, Infinity, {
    size: "bad",
    spread: null,
    tilt: undefined,
    opening: Infinity
});
if (!isFinite(malformedPoint.x) || !isFinite(malformedPoint.y) ||
        !isFinite(malformedPoint.z) || !isFinite(malformedPoint.opacity)) {
    throw new Error("Malformed layout input did not fall back to safe values");
}

var expressionDefaults = {
    progress: 0,
    autoMove: false,
    speed: 0.5,
    size: 500,
    spread: 220,
    tilt: 20,
    backFade: 35,
    opening: 25,
    reverseDirection: false,
    viewDistance: 1200,
    center: [640, 360, 0]
};
for (var expressionLayoutIndex = 0; expressionLayoutIndex < layoutNames.length; expressionLayoutIndex++) {
    var expressionLayout = layoutNames[expressionLayoutIndex];
    var positionExpression = sandbox.ac3DBuildPositionExpression(
        expressionLayout, "ac_v8", "Controls", 0, 4, expressionDefaults
    );
    if (positionExpression.indexOf("// AutoCarousel:v8:id=ac_v8") !== 0 ||
            positionExpression.indexOf("var cardIndex = 0;") === -1 ||
            positionExpression.indexOf("function acv") === -1) {
        throw new Error("The v8 " + expressionLayout + " Position expression is incomplete");
    }
    new vm.Script("(function () {\n" + positionExpression + "\n})");
}
var globeOpacityExpression = sandbox.ac3DBuildOpacityExpression(
    "globe", "ac_v4", "Controls", 0, 4, expressionDefaults
);
var depthOpacityExpression = sandbox.ac3DBuildOpacityExpression(
    "depth", "ac_v4", "Controls", 0, 4, expressionDefaults
);
var facingExpression = sandbox.ac3DBuildOrientationExpression(
    "globe", "Face Camera", "ac_v4", "Controls", 0, 4, expressionDefaults
);
new vm.Script("(function () {\n" + globeOpacityExpression + "\n})");
new vm.Script("(function () {\n" + depthOpacityExpression + "\n})");
new vm.Script("(function () {\n" + facingExpression + "\n})");
if (facingExpression.indexOf("// AC_FACING=Face Camera") === -1 ||
        facingExpression.indexOf("fromWorldVec") === -1) {
    throw new Error("Face-camera Orientation is missing its mode tag or parent-space conversion");
}

var previewSandbox = {window: {}};
vm.runInNewContext(preview3DCode, previewSandbox);
for (var previewLayoutIndex = 0; previewLayoutIndex < layoutNames.length; previewLayoutIndex++) {
    var previewState = {
        size: 500,
        spread: 220,
        tilt: 20,
        opening: 25,
        backFade: 35,
        reverseDirection: true
    };
    var previewPoint = previewSandbox.window.Carousel3DPreview.pointFor(
        layoutNames[previewLayoutIndex], 3, 4, -500.5,
        previewState
    );
    if (!isFinite(previewPoint.x) || !isFinite(previewPoint.y) || !isFinite(previewPoint.z)) {
        throw new Error("3D preview returned an unsafe value for " + layoutNames[previewLayoutIndex]);
    }
    var hostPoint = sandbox.ac3DLayoutPoint(
        layoutNames[previewLayoutIndex], 3, 4, -500.5, previewState
    );
    if (Math.abs(previewPoint.x - hostPoint.x) > 0.000001 ||
            Math.abs(previewPoint.y - hostPoint.y) > 0.000001 ||
            Math.abs(previewPoint.z - hostPoint.z) > 0.000001 ||
            Math.abs(previewPoint.opacity * 100 - hostPoint.opacity) > 0.000001) {
        throw new Error("3D preview geometry drifted from " + layoutNames[previewLayoutIndex] + " host geometry");
    }
}

var pathPreviewSandbox = {window: {}};
vm.runInNewContext(previewPathCode, pathPreviewSandbox);
var pathPreview = pathPreviewSandbox.window.PathCarouselPreview;
var pathPreviewState = {
    shape: "circle",
    pathWidth: 1000,
    pathHeight: 350,
    startPosDeg: 0,
    depth: 50,
    followPathDir: 100,
    highlightActive: true,
    activeCardScale: 15,
    activeCardOpac: 20
};
var pathBackCard = pathPreview.cardFor(0, 10, 0, pathPreviewState);
var pathFrontCard = pathPreview.cardFor(5, 10, 0, pathPreviewState);
if (Math.abs(pathBackCard.y + 500) > 0.000001 ||
        Math.abs(pathBackCard.scale - 57.5) > 0.000001 ||
        Math.abs(pathBackCard.opacity - 100) > 0.000001 ||
        Math.abs(pathFrontCard.y - 500) > 0.000001 ||
        Math.abs(pathFrontCard.scale - 100) > 0.000001 ||
        Math.abs(pathFrontCard.opacity - 80) > 0.000001) {
    throw new Error("2D preview depth, highlight, scale, or opacity drifted from the host formulas");
}
var legacyDepthPreviewCard = pathPreview.cardFor(0, 10, 0, {
    shape: "circle",
    pathWidth: 1000,
    depthStrength: 80,
    backCardSize: 25
});
if (Math.abs(legacyDepthPreviewCard.scale - 40) > 0.000001) {
    throw new Error("2D preview no longer maps legacy depth controls correctly");
}
var ovalStart = pathPreview.pointFor("oval", 0, {
    pathWidth: 600,
    pathHeight: 300
});
var ovalQuarter = pathPreview.pointFor("oval", 0.25, {
    pathWidth: 600,
    pathHeight: 300
});
if (Math.abs(ovalStart.x) > 0.000001 ||
        Math.abs(ovalStart.y + 150) > 0.000001 ||
        Math.abs(ovalQuarter.x - 300) > 0.000001 ||
        Math.abs(ovalQuarter.y) > 0.000001) {
    throw new Error("2D preview Oval traversal no longer matches the generated AE path");
}
var halfFollowState = {
    shape: "circle",
    pathWidth: 600,
    pathHeight: 350,
    followPathDir: 50
};
var halfFollowCard = pathPreview.cardFor(1, 4, 0, halfFollowState);
if (Math.abs(halfFollowCard.angle - Math.PI / 4) > 0.000001) {
    throw new Error("2D preview Follow path response drifted from the Rotation expression");
}
var focusedAtZero = pathPreview.cardFor(0, 10, 0, pathPreviewState);
var focusedAtThree = pathPreview.cardFor(3, 10, 3, pathPreviewState);
var focusedAfterNegativeWrap = pathPreview.cardFor(3, 10, -7, pathPreviewState);
if (Math.abs(focusedAtZero.x - focusedAtThree.x) > 0.000001 ||
        Math.abs(focusedAtZero.y - focusedAtThree.y) > 0.000001 ||
        focusedAtThree.focus !== 1 || focusedAfterNegativeWrap.focus !== 1 ||
        Math.abs(focusedAtThree.x - focusedAfterNegativeWrap.x) > 0.000001 ||
        Math.abs(focusedAtThree.y - focusedAfterNegativeWrap.y) > 0.000001) {
    throw new Error("2D Current card no longer stays at the chosen Start angle or wraps safely");
}
var highlightOffCard = pathPreview.cardFor(7, 10, -503, {
    shape: "circle",
    pathWidth: 600,
    pathHeight: 350,
    depth: 0,
    followPathDir: 0,
    highlightActive: false,
    activeCardScale: 500,
    activeCardOpac: 90
});
if (Math.abs(highlightOffCard.scale - 100) > 0.000001 ||
        Math.abs(highlightOffCard.opacity - 100) > 0.000001 ||
        Math.abs(highlightOffCard.angle) > 0.000001) {
    throw new Error("Disabled 2D appearance controls no longer preserve neutral preview values");
}
var smallCircleFront = pathPreview.cardFor(2, 4, 0, {
    shape: "circle", pathWidth: 400, depth: 60
});
var largeCircleFront = pathPreview.cardFor(2, 4, 0, {
    shape: "circle", pathWidth: 1600, depth: 60
});
var flatOvalFront = pathPreview.cardFor(2, 4, 0, {
    shape: "oval", pathWidth: 1600, pathHeight: 200,
    depth: 60
});
if (Math.abs(smallCircleFront.scale - largeCircleFront.scale) > 0.000001 ||
        Math.abs(largeCircleFront.scale - flatOvalFront.scale) > 0.000001) {
    throw new Error("2D depth customization changes when only the orbit dimensions change");
}
var pathShapes = ["circle", "oval", "custom"];
for (var pathShapeIndex = 0; pathShapeIndex < pathShapes.length; pathShapeIndex++) {
    var unusualPathCard = pathPreview.cardFor(59, 60, -500.5, {
        shape: pathShapes[pathShapeIndex],
        pathWidth: 4000,
        pathHeight: 100,
        startPosDeg: -1080,
        depth: 250,
        followPathDir: -200,
        highlightActive: true,
        activeCardScale: 500,
        activeCardOpac: 250
    });
    if (!isFinite(unusualPathCard.x) || !isFinite(unusualPathCard.y) ||
            !isFinite(unusualPathCard.angle) || !isFinite(unusualPathCard.scale) ||
            !isFinite(unusualPathCard.opacity)) {
        throw new Error("2D preview returned an unsafe value for " + pathShapes[pathShapeIndex]);
    }
}
var pathRenderContext = {
    fillRect: function () {},
    strokeRect: function () {},
    beginPath: function () {},
    moveTo: function () {},
    lineTo: function () {},
    stroke: function () {},
    save: function () {},
    translate: function () {},
    rotate: function () {},
    restore: function () {},
    fillText: function () {}
};
pathPreview.render({_acLogicalWidth: 240, _acLogicalHeight: 140},
    pathRenderContext, pathPreviewState);

var prepareStart = appCode.indexOf("    function preparePreviewCanvas");
var prepareEnd = appCode.indexOf("\n    function apply3DSettings", prepareStart);
if (prepareStart === -1 || prepareEnd === -1) {
    throw new Error("Could not isolate the high-DPI canvas helper");
}
var transformArgs = null;
var fakeCanvas = {
    style: {},
    width: 240,
    height: 140,
    clientWidth: 240,
    getContext: function () {
        return {
            setTransform: function () {
                transformArgs = Array.prototype.slice.call(arguments);
            },
            scale: function () {}
        };
    }
};
var prepareSandbox = {
    window: {devicePixelRatio: 1.25},
    canvas: fakeCanvas,
    numericOr: function (value, fallback) {
        var parsed = parseFloat(value);
        return isFinite(parsed) ? parsed : fallback;
    },
    result: null
};
vm.runInNewContext(
    appCode.substring(prepareStart, prepareEnd) +
        "\nresult = preparePreviewCanvas(canvas);",
    prepareSandbox
);
if (fakeCanvas.width !== 300 || fakeCanvas.height !== 175 ||
        fakeCanvas._acLogicalWidth !== 240 || fakeCanvas._acLogicalHeight !== 140 ||
        !transformArgs || transformArgs[0] !== 1.25 || transformArgs[3] !== 1.25) {
    throw new Error("High-DPI canvas helper did not create a sharp 125% backing buffer");
}

var creationCountStart = appCode.indexOf("    function creationPreviewCount");
var creationCountEnd = appCode.indexOf(
    "\n    function setPreview3DCount",
    creationCountStart
);
if (creationCountStart === -1 || creationCountEnd === -1) {
    throw new Error("Could not isolate the Create preview-count helper");
}
var creationCountSandbox = {result: null};
vm.runInNewContext(
    appCode.substring(creationCountStart, creationCountEnd) +
        "\nresult = [creationPreviewCount(0), creationPreviewCount(1), " +
        "creationPreviewCount(3), creationPreviewCount(4), " +
        "creationPreviewCount(7)];",
    creationCountSandbox
);
if (String(creationCountSandbox.result) !== "4,4,4,4,7") {
    throw new Error(
        "Create preview did not use four example cards until the selection is valid"
    );
}

// Test 2: Label Store & Restore
console.log("Test 2: Testing Label Store & Restore...");
var dummyLayer = { label: 5, comment: "User note" };
sandbox.acStoreOriginalLabel(dummyLayer, 10);
if (dummyLayer.label !== 10 || dummyLayer.comment.indexOf("AC_ORIG_LABEL=5;") === -1) {
    throw new Error("acStoreOriginalLabel failed");
}
sandbox.acRestoreOriginalLabel(dummyLayer);
if (dummyLayer.label !== 5 || dummyLayer.comment !== "User note") {
    throw new Error("acRestoreOriginalLabel failed");
}

// ---------------------------------------------------------------------------
// Minimal AE stubs, enough to drive instance resolution and Remove.
// ---------------------------------------------------------------------------
function makeProp(expression) {
    return { canSetExpression: true, expression: expression };
}

function makeLayer(opts) {
    var props = opts.props || {};
    return {
        name: opts.name,
        comment: opts.comment || "",
        index: opts.index,
        label: opts.label === undefined ? 1 : opts.label,
        threeDLayer: !!opts.threeD,
        removed: false,
        property: function (n) { return props[n] || null; },
        remove: function () { this.removed = true; }
    };
}

function makeComp(layers) {
    var comp = new CompItem();
    comp.numLayers = layers.length;
    comp.workAreaStart = 0;
    comp.workAreaDuration = 1;
    comp.frameRate = 25;
    comp.time = 0;
    comp.layer = function (i) { return layers[i - 1]; };
    comp.layers = { length: layers.length };
    for (var i = 0; i < layers.length; i++) comp.layers[i + 1] = layers[i];
    return comp;
}

function controllerLayer(id, name, index) {
    return makeLayer({
        name: "Carousel Controller [" + name + "]",
        comment: "AC_ID=" + id + "; AC_MODE=3D; AC_NAME=" + name + ";",
        index: index,
        threeD: true
    });
}

function useComp(comp) {
    sandbox.app.project = { activeItem: comp };
}

function hostEnvelope(raw) {
    var envelope = JSON.parse(raw);
    var required = [
        "version", "ok", "code", "summary", "changed", "rollback",
        "targetInstanceId", "affectedCount", "skippedCount", "warnings",
        "nextAction", "details", "data"
    ];
    for (var i = 0; i < required.length; i++) {
        if (!Object.prototype.hasOwnProperty.call(envelope, required[i])) {
            throw new Error("Host result is missing " + required[i]);
        }
    }
    if (envelope.version !== 1 || typeof envelope.ok !== "boolean") {
        throw new Error("Host result envelope is invalid");
    }
    return envelope;
}

function hostData(raw) {
    var envelope = hostEnvelope(raw);
    if (!envelope.ok) {
        throw new Error(envelope.code + ": " + envelope.summary);
    }
    return envelope.data;
}

var maskNameComp = new CompItem();
maskNameComp.numLayers = 1;
maskNameComp.layer = function () {
    return {
        name: 'Mask, Source "A"',
        property: function (name) {
            return name === "ADBE Mask Parade" ? {
                numProperties: 1,
                property: function () {
                    return {
                        name: 'Mask, "Hero"',
                        property: function () {
                            return {value: {closed: true}};
                        }
                    };
                }
            } : null;
        }
    };
};
useComp(maskNameComp);
var maskLayerPayload = hostData(sandbox.cepGetMaskLayers()).layers;
if (maskLayerPayload.length !== 1 ||
        maskLayerPayload[0].layerName !== 'Mask, Source "A"' ||
        maskLayerPayload[0].layerIndex !== 1 ||
        maskLayerPayload[0].maskName !== 'Mask, "Hero"' ||
        maskLayerPayload[0].maskIndex !== 1 ||
        maskLayerPayload[0].closed !== true) {
    throw new Error("Mask-layer bridge transport loses commas or quotes");
}

// Test 3: Instance resolution accepts both a real id and a legacy display name.
console.log("Test 3: Testing instance resolution by id and by name...");
var ctrl = controllerLayer("ac_1700000000000", "Hero Ring", 1);
var comp = makeComp([ctrl]);

var byId = sandbox.acGetActiveInstanceInfo(comp, "ac_1700000000000");
if (!byId || byId.id !== "ac_1700000000000" || byId.name !== "Hero Ring") {
    throw new Error("acGetActiveInstanceInfo failed to resolve by id");
}
var byName = sandbox.acGetActiveInstanceInfo(comp, "Hero Ring");
if (!byName || byName.id !== "ac_1700000000000") {
    throw new Error("acGetActiveInstanceInfo failed to resolve a display name to the real id");
}
if (sandbox.acGetActiveInstanceInfo(comp, "Nope") !== null) {
    throw new Error("acGetActiveInstanceInfo should return null for an unknown instance");
}

// A renamed controller layer must still be found: the comment is authoritative.
var renamed = controllerLayer("ac_9", "Kept Name", 1);
renamed.name = "my own null name";
var renamedInfo = sandbox.acGetActiveInstanceInfo(makeComp([renamed]), "Kept Name");
if (!renamedInfo || renamedInfo.id !== "ac_9") {
    throw new Error("A renamed controller layer should still resolve via its AC_ID comment");
}

// acResolveInstance turns a miss into an actionable error instead of the old
// misleading "No carousel expressions found for instance ID ...".
var threw = false;
try {
    sandbox.acResolveInstance(comp, "Missing Rig");
} catch (e) {
    threw = true;
    if (e.message.indexOf("Missing Rig") === -1) {
        throw new Error("acResolveInstance error should name the instance: " + e.message);
    }
}
if (!threw) throw new Error("acResolveInstance should throw for an unknown instance");

// acFindControllerLayer backs the Update and Select-controller paths.
var namedCtrl = controllerLayer("ac_7", "Named Rig", 1);
var strayLayer = makeLayer({ name: "Carousel Controller [Named Rig]", index: 2 });
if (sandbox.acFindControllerLayer(makeComp([strayLayer, namedCtrl]), "ac_7", "Named Rig") !== namedCtrl) {
    throw new Error("acFindControllerLayer should prefer the AC_ID comment over a name lookalike");
}
var legacyEffects = {
    property: function (name) {
        if (name === "Active Card" || name === "Auto Move" ||
                name === "Carousel Radius") return {};
        return null;
    }
};
var legacyCtrl = makeLayer({
    name: "Carousel Controller [Old Rig]",
    index: 1,
    props: {"ADBE Effect Parade": legacyEffects}
});
if (sandbox.acFindControllerLayer(makeComp([legacyCtrl]), "legacy_Old Rig", "Old Rig") !== legacyCtrl) {
    throw new Error("acFindControllerLayer should fall back to the name for comment-less legacy rigs");
}
if (sandbox.acFindControllerLayer(makeComp([legacyCtrl]), "ac_none", "Absent") !== null) {
    throw new Error("acFindControllerLayer should return null when nothing matches");
}
var userNamedController = makeLayer({
    name: "Carousel Controller [Not A Rig]",
    index: 1
});
if (sandbox.acFindManagedCarousels(makeComp([userNamedController])).length !== 0) {
    throw new Error("A user layer name alone must not establish legacy ownership");
}

var currentWithoutMarker = makeLayer({
    name: "Current controller without proof",
    comment: sandbox.acBuildManagedComment(
        "ac_unproven",
        "3D",
        "Unproven",
        "Controller",
        {layout: "ring"}
    ),
    index: 1,
    props: {Position: makeProp("")}
});
var unprovenComp = makeComp([currentWithoutMarker]);
var unprovenHealth = sandbox.acFindManagedCarousels(unprovenComp);
if (unprovenHealth.length !== 1 ||
        unprovenHealth[0].health === "healthy" ||
        sandbox.acFindControllerLayer(
            unprovenComp,
            "ac_unproven",
            "Unproven"
        ) !== null) {
    throw new Error("Current metadata without its marker was not isolated as damaged");
}

var roleController = controllerLayer("ac_roles", "Role Rig", 1);
roleController.comment += " AC_ROLE=Controller;";
var roleCamera = makeLayer({
    name: "Carousel Camera [Role Rig]",
    comment: "AC_ID=ac_roles; AC_MODE=3D; AC_NAME=Role Rig; AC_ROLE=Camera;",
    index: 2
});
var rolePath = makeLayer({
    name: "Carousel Path [Role Rig]",
    comment: "AC_ID=ac_roles; AC_MODE=Path; AC_NAME=Role Rig; AC_ROLE=Path;",
    index: 3
});
var roleResults = sandbox.acFindManagedCarousels(makeComp([roleCamera, rolePath, roleController]));
if (roleResults.length !== 1 || roleResults[0].id !== "ac_roles") {
    throw new Error("Generated helper roles must not be discovered as extra carousel instances");
}

var duplicateOne = controllerLayer("ac_dup_one", "Same Name", 1);
var duplicateTwo = controllerLayer("ac_dup_two", "Same Name", 2);
var duplicateThrew = false;
try {
    sandbox.acResolveInstance(makeComp([duplicateOne, duplicateTwo]), "Same Name");
} catch (duplicateError) {
    duplicateThrew = duplicateError.message.indexOf("More than one") !== -1;
}
if (!duplicateThrew) {
    throw new Error("Ambiguous display-name resolution should require an exact instance id");
}

// Test 4: Ownership matching is anchored to the whole tag line.
console.log("Test 4: Testing ownership matching...");
var exprShort = "// AutoCarousel:v2:id=ac_1\ntransform();";
var exprLong = "// AutoCarousel:v2:id=ac_10\ntransform();";
if (!sandbox.acIsOwnedExpression(exprShort, "ac_1")) {
    throw new Error("acIsOwnedExpression should match its own id");
}
if (sandbox.acIsOwnedExpression(exprLong, "ac_1")) {
    throw new Error("id 'ac_1' must not match id 'ac_10' expressions (prefix collision)");
}
if (sandbox.acIsOwnedExpression(exprShort, "ac_2")) {
    throw new Error("acIsOwnedExpression matched a foreign id");
}
if (!sandbox.acIsOwnedExpression(exprShort, null)) {
    throw new Error("A null id should match any AutoCarousel expression");
}

// Legacy rigs (no per-instance id in the tag) stay detectable.
var legacyV2 = "// AutoCarousel:v2\ntransform();";
var legacyOld = "// CoverflowCarousel:v1\ntransform();";
if (!sandbox.acIsOwnedExpression(legacyV2, "legacy_Old Rig")) {
    throw new Error("A legacy id should match an untagged v2 expression");
}
if (!sandbox.acIsOwnedExpression(legacyOld, "legacy_Old Rig")) {
    throw new Error("A legacy id should match a CoverflowCarousel expression");
}
if (sandbox.acIsOwnedExpression(exprShort, "legacy_Old Rig")) {
    throw new Error("A legacy id must not claim another instance's id-tagged expression");
}

// Test 5: Remove, driven by display name, end to end.
console.log("Test 5: Testing Remove via display name...");
var cardProps = { Position: makeProp("// AutoCarousel:v3:id=ac_42\ntransform();") };
var card = makeLayer({ name: "Card A", index: 2, label: 9, comment: "AC_ORIG_LABEL=3;", props: cardProps });
var otherProps = { Position: makeProp("// AutoCarousel:v3:id=ac_43\ntransform();") };
var otherCard = makeLayer({ name: "Card B", index: 3, props: otherProps });
var removeCtrl = controllerLayer("ac_42", "Ring One", 1);
var removeComp = makeComp([removeCtrl, card, otherCard]);
useComp(removeComp);

var removeMsg = sandbox.acRemoveCarouselInstance("Ring One");
if (removeMsg.indexOf("Ring One") === -1) {
    throw new Error("Remove should report the display name: " + removeMsg);
}
if (cardProps.Position.expression !== "") {
    throw new Error("Remove did not clear the owned expression");
}
if (otherProps.Position.expression === "") {
    throw new Error("Remove cleared another instance's expression");
}
if (!removeCtrl.removed) {
    throw new Error("Remove did not delete the controller layer");
}
if (otherCard.removed || card.removed) {
    throw new Error("Remove deleted a layer it does not own");
}
if (card.label !== 3 || card.comment.indexOf("AC_ORIG_LABEL=") !== -1) {
    throw new Error("Remove did not restore the original label colour");
}

var protectedLookalike = makeLayer({
    name: "Carousel Camera [ac_modern]",
    index: 2
});
var modernController = controllerLayer("ac_modern", "Modern Rig", 1);
useComp(makeComp([modernController, protectedLookalike]));
sandbox.acRemoveCarouselInstance("ac_modern");
if (protectedLookalike.removed) {
    throw new Error("Modern Remove deleted an unowned helper-name lookalike");
}

var addedUserEffect = {name: "User Glow"};
var addedUserEffects = {
    numProperties: 1,
    property: function (name) {
        return name === 1 ? addedUserEffect : null;
    }
};
var protectedHelper = makeLayer({
    name: "Renamed controls with user content",
    comment: "AC_ID=ac_user_content; AC_MODE=3D; AC_NAME=Protected Rig; " +
        "AC_ROLE=Controller;",
    index: 1,
    props: {"ADBE Effect Parade": addedUserEffects}
});
useComp(makeComp([protectedHelper]));
var protectedMessage = sandbox.acRemoveCarouselInstance("ac_user_content");
if (protectedHelper.removed ||
        protectedHelper.comment.indexOf("AC_ID=") !== -1 ||
        protectedMessage.indexOf("normal layer") === -1) {
    throw new Error("Remove did not preserve and detach a helper with user content");
}

var rollbackPosition = makeProp(
    "// AutoCarousel:v3:id=ac_rollback\nvalue;"
);
var rollbackRotationValue =
    "// AutoCarousel:v3:id=ac_rollback\nvalue;";
var rollbackThrows = true;
var rollbackRotation = {canSetExpression: true};
Object.defineProperty(rollbackRotation, "expression", {
    get: function () { return rollbackRotationValue; },
    set: function (value) {
        if (value === "" && rollbackThrows) {
            rollbackThrows = false;
            throw new Error("simulated cleanup failure");
        }
        rollbackRotationValue = value;
    }
});
rollbackRotation.expressionEnabled = true;
var rollbackCard = makeLayer({
    name: "Rollback Card",
    index: 2,
    props: {Position: rollbackPosition, Rotation: rollbackRotation}
});
rollbackCard.locked = true;
var rollbackController = controllerLayer(
    "ac_rollback",
    "Rollback Rig",
    1
);
useComp(makeComp([rollbackController, rollbackCard]));
var cleanupFailed = false;
try { sandbox.acRemoveCarouselInstance("ac_rollback"); }
catch(cleanupError) { cleanupFailed = true; }
if (!cleanupFailed || rollbackPosition.expression === "" ||
        rollbackRotation.expression === "" || !rollbackCard.locked ||
        rollbackController.removed) {
    throw new Error("Failed Remove did not restore its prior live state");
}
if (undoGroups.length !== 0) {
    throw new Error("Undo group was left open by acRemoveCarouselInstance");
}

// A renamed controller must not survive Remove.
var survivor = controllerLayer("ac_50", "Ring Two", 1);
survivor.name = "renamed by user";
var survivorCard = makeLayer({
    name: "Card C", index: 2,
    props: { Position: makeProp("// AutoCarousel:v3:id=ac_50\ntransform();") }
});
useComp(makeComp([survivor, survivorCard]));
sandbox.acRemoveCarouselInstance("Ring Two");
if (!survivor.removed) {
    throw new Error("Remove left a renamed controller layer behind");
}

// Remove must still work when the controller has already been deleted. Modern
// helper metadata provides the immutable id/name needed to find the damaged rig.
var damagedCameraProps = {
    Position: makeProp("// AutoCarousel:v3:id=ac_damaged\nvalue;")
};
var damagedCamera = makeLayer({
    name: "Renamed damaged camera",
    comment: "AC_ID=ac_damaged; AC_MODE=3D; AC_NAME=Damaged Rig; AC_ROLE=Camera;",
    index: 1,
    props: damagedCameraProps
});
var damagedCardProps = {
    Position: makeProp("// AutoCarousel:v3:id=ac_damaged\nvalue;")
};
var damagedCard = makeLayer({
    name: "Damaged Card",
    comment: "User note AC_ORIG_LABEL=4;",
    index: 2,
    label: 10,
    props: damagedCardProps
});
useComp(makeComp([damagedCamera, damagedCard]));
sandbox.acRemoveCarouselInstance("ac_damaged");
if (!damagedCamera.removed || damagedCardProps.Position.expression !== "") {
    throw new Error("Damaged Remove did not clean helper layers and owned expressions");
}
if (damagedCard.label !== 4 || damagedCard.comment !== "User note") {
    throw new Error("Damaged Remove did not restore the card label/comment");
}

// New expressions use a fast name lookup verified by an immutable marker, with
// a marker scan fallback for renamed controllers and duplicate display names.
var lookup = sandbox.acBuildControllerLookup("ac_lookup", "Display Name");
var shortMarker = sandbox.acMarkerName(
    sandbox.AC_CONTROLLER_MARKER_PREFIX,
    "acst_1785223095995_labelsOff"
);
if (shortMarker.length > 39) {
    throw new Error("Controller marker exceeds After Effects' 39-byte effect-name limit");
}
if (lookup.indexOf(sandbox.acMarkerName(
        sandbox.AC_CONTROLLER_MARKER_PREFIX,
        "ac_lookup"
    )) === -1 ||
        lookup.indexOf("thisComp.layer(\"Display Name\")") === -1 ||
        lookup.indexOf("thisComp.numLayers") === -1) {
    throw new Error("Controller lookup is missing its immutable marker or fallback scan");
}
var rotationExpression = sandbox.acBuild3DRotationExpression(
    "ac_lookup", "Display Name", 0, 4, "Follow Ring"
);
new vm.Script("(function () {\n" + rotationExpression + "\n})");

var circle = sandbox.acBuildPathShape("circle", 100, 200, 400, 300);
var oval = sandbox.acBuildPathShape("oval", 100, 200, 400, 300);
if (circle.vertices.length !== 4 || oval.vertices.length !== 4 ||
        circle.vertices[0][1] !== 0 ||
        Math.abs(oval.outTangents[0][0] - 110.45694996) > 0.0001 ||
        Math.abs(oval.outTangents[1][1] - 82.84271247) > 0.0001) {
    throw new Error("Generated Path geometry builder returned unexpected vertices");
}
var removedShapeThrew = false;
try {
    sandbox.acBuildPathShape("square", 100, 200, 400, 300);
} catch (removedShapeError) {
    removedShapeThrew = true;
}
if (!removedShapeThrew || panelCode.indexOf('value="square"') !== -1 ||
        previewPathCode.indexOf('shape === "square"') !== -1) {
    throw new Error("Removed Path geometry is still creatable or visible in the 2D panel");
}

var transformParent = fakeBuildLayer("Transform Parent", 1);
transformParent._props.Position.value = [100, 50];
transformParent._props.Scale.value = [200, 50];
transformParent._props.Rotation.value = 90;
var transformedChild = fakeBuildLayer("Transformed Child", 2);
transformedChild._props.Position.value = [10, 20];
transformedChild.parent = transformParent;
var transformedAnchor = sandbox.acPathLayerAnchorInComp(
    transformedChild,
    0
);
if (Math.abs(transformedAnchor[0] - 90) > 0.0001 ||
        Math.abs(transformedAnchor[1] - 70) > 0.0001) {
    throw new Error("Parented card center was not calculated in comp space");
}

function fakeValueProperty(value) {
    return {
        value: value,
        expression: "",
        numKeys: 0,
        canSetExpression: true,
        setValue: function (nextValue) { this.value = nextValue; }
    };
}

function fakeEffects() {
    var effects = [];
    return {
        get numProperties() { return effects.length; },
        addProperty: function (matchName) {
            var valueProp = fakeValueProperty(0);
            var effect = {
                name: "",
                matchName: matchName,
                property: function () { return valueProp; },
                remove: function () {
                    var index = effects.indexOf(this);
                    if (index !== -1) effects.splice(index, 1);
                }
            };
            effects.push(effect);
            return effect;
        },
        property: function (name) {
            if (typeof name === "number") return effects[name - 1] || null;
            for (var i = 0; i < effects.length; i++) {
                if (effects[i].name === name) return effects[i];
            }
            return null;
        }
    };
}

function fakeMaskParade() {
    var masks = [];
    return {
        get numProperties() { return masks.length; },
        addProperty: function () {
            var shapeProp = fakeValueProperty(null);
            var mask = {
                maskMode: null,
                property: function () { return shapeProp; }
            };
            masks.push(mask);
            return mask;
        },
        property: function (index) { return masks[index - 1] || null; }
    };
}

function fakeBuildLayer(name, index) {
    var props = {
        "Anchor Point": fakeValueProperty([0, 0]),
        Position: fakeValueProperty([100 + index * 80, 180]),
        Rotation: fakeValueProperty(0),
        Scale: fakeValueProperty([100, 100]),
        Opacity: fakeValueProperty(100)
    };
    var effects = fakeEffects();
    var masks = fakeMaskParade();
    return {
        name: name,
        index: index,
        locked: false,
        threeDLayer: false,
        parent: null,
        label: index,
        comment: "",
        source: null,
        property: function (propertyName) {
            if (propertyName === "Effects" || propertyName === "ADBE Effect Parade") return effects;
            if (propertyName === "ADBE Mask Parade") return masks;
            if (propertyName === "ADBE Root Vectors Group") return {};
            if (propertyName === "ADBE Transform Group") {
                return {
                    property: function (transformName) {
                        if (transformName === "ADBE Anchor Point") return props["Anchor Point"];
                        if (transformName === "ADBE Position") return props.Position;
                        if (transformName === "ADBE Rotate Z") return props.Rotation;
                        if (transformName === "ADBE Scale") return props.Scale;
                        if (transformName === "ADBE Opacity") return props.Opacity;
                        return null;
                    }
                };
            }
            return props[propertyName] || null;
        },
        _props: props
    };
}

var managedInput = fakeBuildLayer("Managed input", 1);
managedInput.comment = sandbox.acBuildManagedComment(
    "ac_managed_input",
    "Path",
    "Managed input",
    "Card"
);
if (sandbox.ac3DIsVisualLayer(managedInput) ||
        sandbox.acPathIsVisualCard(managedInput)) {
    throw new Error("A current managed card remained eligible for Create");
}
var expressionManagedInput = fakeBuildLayer("Expression managed input", 2);
expressionManagedInput._props.Position.expression =
    "// AutoCarousel:v6:id=ac_expression_input\nvalue;";
if (sandbox.ac3DIsVisualLayer(expressionManagedInput) ||
        sandbox.acPathIsVisualCard(expressionManagedInput)) {
    throw new Error("A managed expression card remained eligible for Create");
}
var legacyManagedInput = fakeBuildLayer("Legacy managed input", 3);
legacyManagedInput.comment = "User note AC_CARD_ID=ac_legacy_input;";
if (sandbox.ac3DIsVisualLayer(legacyManagedInput) ||
        sandbox.acPathIsVisualCard(legacyManagedInput)) {
    throw new Error("A legacy managed card remained eligible for Create");
}
var ownershipLookalikeInput = fakeBuildLayer("Lookalike input", 4);
ownershipLookalikeInput.comment =
    "MY_AC_ID=ac_user; MY_AC_CARD_ID=ac_user; MY_" + metadataToken;
if (!sandbox.ac3DIsVisualLayer(ownershipLookalikeInput) ||
        !sandbox.acPathIsVisualCard(ownershipLookalikeInput)) {
    throw new Error("A user ownership lookalike made a normal card ineligible");
}

var zeroScaleParent = {
    parent: null,
    property: function (name) {
        if (name !== "ADBE Transform Group") return null;
        return {
            property: function (childName) {
                return childName === "ADBE Scale" ? {value: [0, 100]} : null;
            }
        };
    }
};
var zeroScaleCard = fakeBuildLayer("Zero Scale Child", 1);
zeroScaleCard.parent = zeroScaleParent;
var zeroScalePathThrew = false;
try {
    sandbox.acValidatePathCreateLayers({}, [zeroScaleCard], {shape: "circle"});
} catch (zeroScalePathError) {
    zeroScalePathThrew = String(zeroScalePathError).indexOf("parent with 0% Scale") !== -1;
}
if (!zeroScalePathThrew) {
    throw new Error("2D Create did not reject a non-invertible parent chain");
}

function fakePathBuildComp() {
    var comp = new CompItem();
    var layers = [
        fakeBuildLayer("Path Test A", 1),
        fakeBuildLayer("Path Test B", 2),
        fakeBuildLayer("Path Test C", 3),
        fakeBuildLayer("Path Test D", 4)
    ];
    function refreshIndexes() {
        for (var i = 0; i < layers.length; i++) {
            layers[i].index = i + 1;
            layers[i].containingComp = comp;
        }
        comp.numLayers = layers.length;
        comp.layers.length = layers.length;
        for (var k = 0; k < layers.length; k++) comp.layers[k + 1] = layers[k];
    }
    comp.width = 640;
    comp.height = 360;
    comp.duration = 2;
    comp.selectedLayers = [layers[0], layers[1], layers[2], layers[3]];
    comp.layer = function (indexOrName) {
        if (typeof indexOrName === "number") return layers[indexOrName - 1];
        for (var i = 0; i < layers.length; i++) {
            if (layers[i].name === indexOrName) return layers[i];
        }
        return null;
    };
    comp.layers = {
        length: layers.length,
        addShape: function () {
            var layer = fakeBuildLayer("Shape", 1);
            layers.unshift(layer);
            refreshIndexes();
            return layer;
        }
    };
    comp._layers = layers;
    comp._refreshIndexes = refreshIndexes;
    refreshIndexes();
    return comp;
}

var buildComp = fakePathBuildComp();
useComp(buildComp);
sandbox.MaskMode = {NONE: 0};
var layersBeforeRejectedBuild = buildComp.numLayers;
var rejectedBuildThrew = false;
try {
    sandbox.buildPathCarousel({
        instanceId: "ac_removed_shape",
        instanceName: "Removed Shape",
        shape: "square"
    });
} catch (rejectedBuildError) {
    rejectedBuildThrew = String(rejectedBuildError).indexOf("Circle, Oval, or Custom mask") !== -1;
}
if (!rejectedBuildThrew || buildComp.numLayers !== layersBeforeRejectedBuild ||
        undoGroups.length !== 0) {
    throw new Error("Unsupported 2D shape input was not rejected before mutation");
}
sandbox.buildPathCarousel({
    instanceId: "ac_expression",
    instanceName: "Expression Test",
    shape: "circle",
    pathWidth: 500,
    pathHeight: 300,
    startIdx: 0,
    autoMove: false,
    speed: 0.5,
    depth: 50,
    followPathDir: 100,
    startPosDeg: 0,
    highlightActive: true,
    activeCardScale: 15,
    activeCardOpac: 20
});
var builtController = sandbox.acFindControllerLayer(
    buildComp, "ac_expression", "Expression Test"
);
var builtPathLayer = sandbox.acFindGeneratedLayer(
    buildComp, "ac_expression", "Path"
);
if (!builtController || !builtPathLayer ||
        !builtController.property("ADBE Root Vectors Group") ||
        !builtPathLayer.property("ADBE Root Vectors Group") ||
        builtController.source !== null || builtPathLayer.source !== null ||
        builtPathLayer._props.Position.value[0] !== 300 ||
        builtPathLayer._props.Position.value[1] !== 180) {
    throw new Error("New 2D helpers are not source-free Shape layers at the orbit center");
}
var builtPathShape = builtPathLayer.property("ADBE Mask Parade")
    .property(1).property().value;
if (!builtPathShape || Math.abs(builtPathShape.vertices[0][0]) > 0.000001 ||
        Math.abs(builtPathShape.vertices[0][1] + 250) > 0.000001) {
    throw new Error("Generated Shape-layer path geometry is not centered in layer space");
}
var builtCards = buildComp.selectedLayers;
var builtExpressionNames = ["Position", "Rotation", "Scale", "Opacity"];
for (var builtCardIndex = 0; builtCardIndex < builtCards.length; builtCardIndex++) {
    for (var builtPropIndex = 0; builtPropIndex < builtExpressionNames.length; builtPropIndex++) {
        var builtExpression = builtCards[builtCardIndex]._props[
            builtExpressionNames[builtPropIndex]
        ].expression;
        if (builtExpression.indexOf("// AutoCarousel:v8:id=ac_expression") !== 0 ||
                builtExpression.indexOf("// AC_PATH_SAFE_FALLBACK") === -1 ||
                builtExpression.indexOf("catch (acPathError) { value; }") === -1) {
            throw new Error("Path builder did not tag a generated expression");
        }
        new vm.Script("(function () {\n" + builtExpression + "\n})");
    }
}
var builtPositionExpression = builtCards[0]._props.Position.expression;
var builtRotationExpression = builtCards[0]._props.Rotation.expression;
var builtScaleExpression = builtCards[0]._props.Scale.expression;
var builtOpacityExpression = builtCards[0]._props.Opacity.expression;
var upgradedPathExpression = sandbox.acUpgradePathExpressionFallback(
    "// AutoCarousel:v4:id=ac_upgrade\nvalue + [1, 0];",
    "ac_upgrade"
);
if (upgradedPathExpression.indexOf("// AutoCarousel:v4:id=ac_upgrade") !== 0 ||
        upgradedPathExpression.indexOf("// AC_PATH_SAFE_FALLBACK") === -1 ||
        upgradedPathExpression.indexOf("value + [1, 0];") === -1) {
    throw new Error("Path Update did not upgrade an older live expression safely");
}
if (builtPositionExpression.indexOf("var wrappedIdx = ((motionIndex % totalCards)") === -1 ||
        builtPositionExpression.indexOf("- (motionIndex / totalCards)") === -1 ||
        builtPositionExpression.indexOf('ctrl.effect("Loop duration")') === -1 ||
        builtPositionExpression.indexOf('ctrl.effect("Time origin")') === -1 ||
        builtRotationExpression.indexOf("parent.toWorldVec([1, 0, 0])") === -1 ||
        builtRotationExpression.indexOf("value + angle * rotFollow") === -1 ||
        builtScaleExpression.indexOf('ctrl.effect("Depth")') === -1 ||
        builtScaleExpression.indexOf('ctrl.effect("Depth Strength")') !== -1 ||
        builtScaleExpression.indexOf('ctrl.effect("Back Card Size")') !== -1 ||
        builtScaleExpression.indexOf("value[0] * scaleFactor") === -1 ||
        builtScaleExpression.indexOf("// AC_PATH_DEPTH_RANGE") === -1 ||
        builtOpacityExpression.indexOf("value * opacityFactor") === -1 ||
        builtOpacityExpression.indexOf("(isHighlight == 1)") === -1) {
    throw new Error("New 2D expressions lost focus wrapping or original-value preservation");
}
var loadedPathSettings = hostData(sandbox.cepGetPathCarouselSettings(
    '{"instanceId":"ac_expression"}'
));
if (loadedPathSettings.shape !== "circle" || loadedPathSettings.count !== 4 ||
        loadedPathSettings.pathWidth !== 500 ||
        loadedPathSettings.depth !== 50 ||
        loadedPathSettings.depthEditable !== true ||
        loadedPathSettings.highlightActive !== true) {
    throw new Error("Existing 2D settings did not round-trip through the CEP host bridge");
}
var healthyPathList = sandbox.acFindManagedCarousels(buildComp);
if (healthyPathList.length !== 1 ||
        healthyPathList[0].health !== "healthy" ||
        healthyPathList[0].cardCount !== 4) {
    throw new Error("A complete current Path rig was not classified healthy");
}
sandbox.updatePathCarousel({
    instanceId: "ac_expression",
    depth: 72,
    followPathDir: 35,
    highlightActive: false
});
var liveOnlyPathSettings = hostData(sandbox.cepGetPathCarouselSettings(
    '{"instanceId":"ac_expression"}'
));
if (liveOnlyPathSettings.depth !== 72 ||
        liveOnlyPathSettings.followPathDir !== 35 ||
        liveOnlyPathSettings.highlightActive !== false) {
    throw new Error("A live-only 2D Update did not preserve the rig or update its controls");
}
var schemaEffects = builtController.property("ADBE Effect Parade");
var schemaFollowEffect = schemaEffects.property("Follow Path Direction");
var schemaDepthBefore = schemaEffects.property("Depth").property(1).value;
schemaFollowEffect.name = "Missing Follow Path Direction";
var missingControlHealth = sandbox.acFindManagedCarousels(buildComp);
if (missingControlHealth.length !== 1 ||
        missingControlHealth[0].health !== "repairable" ||
        !missingControlHealth[0].canRepair) {
    throw new Error("A unique missing owned control was not classified repairable");
}
var missingSchemaRejected = false;
try {
    sandbox.updatePathCarousel({
        instanceId: "ac_expression",
        depth: 11
    });
} catch (missingSchemaError) {
    missingSchemaRejected =
        missingSchemaError.acCode === "CONTROL_SCHEMA_INVALID";
}
schemaFollowEffect.name = "Follow Path Direction";
if (!missingSchemaRejected ||
        schemaEffects.property("Depth").property(1).value !==
            schemaDepthBefore) {
    throw new Error("A missing required control was not rejected before Update");
}
var schemaStartEffect = schemaEffects.property("Path Start Position");
var schemaStartMatchName = schemaStartEffect.matchName;
schemaStartEffect.matchName = "ADBE Checkbox Control";
var wrongTypeHealth = sandbox.acFindManagedCarousels(buildComp);
if (wrongTypeHealth.length !== 1 ||
        wrongTypeHealth[0].health !== "incompatible") {
    throw new Error("A wrong-type owned control was not classified incompatible");
}
var wrongTypeSchemaRejected = false;
try {
    sandbox.updatePathCarousel({
        instanceId: "ac_expression",
        depth: 12
    });
} catch (wrongTypeSchemaError) {
    wrongTypeSchemaRejected =
        wrongTypeSchemaError.acCode === "CONTROL_SCHEMA_INVALID";
}
schemaStartEffect.matchName = schemaStartMatchName;
if (!wrongTypeSchemaRejected ||
        schemaEffects.property("Depth").property(1).value !==
            schemaDepthBefore) {
    throw new Error("A wrong-type required control was not rejected before Update");
}
var ownedControllerMarkerName = sandbox.acMarkerName(
    sandbox.AC_CONTROLLER_MARKER_PREFIX,
    "ac_expression"
);
schemaEffects.property(ownedControllerMarkerName).remove();
var missingMarkerHealth = sandbox.acFindManagedCarousels(buildComp);
if (missingMarkerHealth.length !== 1 ||
        missingMarkerHealth[0].health !== "repairable") {
    throw new Error("A missing unique controller marker was not repairable");
}
sandbox.acRepairCarouselInstance("ac_expression");
var repairedMarkerHealth = sandbox.acFindManagedCarousels(buildComp);
if (repairedMarkerHealth.length !== 1 ||
        repairedMarkerHealth[0].health !== "healthy" ||
        !schemaEffects.property(ownedControllerMarkerName)) {
    throw new Error("Repair did not restore and revalidate the owned marker");
}
var rejectedUpdateThrew = false;
try {
    sandbox.updatePathCarousel({
        instanceId: "ac_expression",
        shape: "square",
        depth: 99
    });
} catch (rejectedUpdateError) {
    rejectedUpdateThrew = true;
}
var settingsAfterRejectedUpdate = hostData(sandbox.cepGetPathCarouselSettings(
    '{"instanceId":"ac_expression"}'
));
if (!rejectedUpdateThrew || settingsAfterRejectedUpdate.depth !== 72) {
    throw new Error("Unsupported 2D Update input changed live controls before rejection");
}
sandbox.updatePathCarousel({
    instanceId: "ac_expression",
    shape: "oval",
    pathWidth: 900,
    pathHeight: 180
});
var ovalPathSettings = hostData(sandbox.cepGetPathCarouselSettings(
    '{"instanceId":"ac_expression"}'
));
if (ovalPathSettings.shape !== "oval" || ovalPathSettings.pathWidth !== 900 ||
        ovalPathSettings.pathHeight !== 180 ||
        builtCards[0]._props.Scale.expression.indexOf(
            "var depthRange = 90; // AC_PATH_DEPTH_RANGE"
        ) === -1) {
    throw new Error("Circle-to-Oval Update did not update geometry and normalized depth together");
}
var generatedPathLayer = buildComp.layer(sandbox.acGetPathName(
    "ac_expression", "Expression Test"
));
var legacyShape = new Shape();
legacyShape.vertices = [[-250, -250], [250, -250], [250, 250], [-250, 250]];
legacyShape.inTangents = [[0, 0], [0, 0], [0, 0], [0, 0]];
legacyShape.outTangents = [[0, 0], [0, 0], [0, 0], [0, 0]];
generatedPathLayer.property("ADBE Mask Parade").property(1).property().value = legacyShape;
var legacyPathSettings = hostData(sandbox.cepGetPathCarouselSettings(
    '{"instanceId":"ac_expression"}'
));
if (legacyPathSettings.shape !== "legacy" ||
        appCode.indexOf('legacyOption.textContent = "Legacy path"') === -1 ||
        appCode.indexOf("state.editingLegacyPath") === -1 ||
        appCode.indexOf("if (!(isEdit && state.editingLegacyPath))") === -1) {
    throw new Error("Retired generated paths are not safely locked behind legacy compatibility");
}
var depthEffects = builtController.property("ADBE Effect Parade");
var unifiedDepthEffect = depthEffects.property("Depth");
var unifiedDepthProperty = unifiedDepthEffect.property(1);
unifiedDepthProperty.numKeys = 1;
var animatedUnifiedRejected = false;
try {
    sandbox.updatePathCarousel({
        instanceId: "ac_expression",
        depth: 20
    });
} catch (animatedUnifiedError) {
    animatedUnifiedRejected = true;
}
var animatedUnifiedSettings = hostData(sandbox.cepGetPathCarouselSettings(
    '{"instanceId":"ac_expression"}'
));
if (!animatedUnifiedRejected || animatedUnifiedSettings.depth !== 72 ||
        animatedUnifiedSettings.depthEditable !== false) {
    throw new Error("Animated unified Depth was not preserved and reported safely");
}
unifiedDepthProperty.numKeys = 0;

unifiedDepthEffect.name = "Depth Strength";
unifiedDepthProperty.value = 80;
var legacyBackEffect = depthEffects.addProperty("ADBE Slider Control");
legacyBackEffect.name = "Back Card Size";
legacyBackEffect.property(1).value = 25;
var mappedLegacySettings = hostData(sandbox.cepGetPathCarouselSettings(
    '{"instanceId":"ac_expression"}'
));
if (mappedLegacySettings.depth !== 60 ||
        mappedLegacySettings.depthEditable !== true) {
    throw new Error("Legacy 2D depth controls did not map to one effective Depth value");
}
sandbox.updatePathCarousel({instanceId: "ac_expression", depth: 40});
if (unifiedDepthProperty.value !== 100 ||
        legacyBackEffect.property(1).value !== 60) {
    throw new Error("Unified panel Depth did not normalize static legacy controls safely");
}
legacyBackEffect.property(1).numKeys = 1;
var animatedLegacyRejected = false;
try {
    sandbox.updatePathCarousel({instanceId: "ac_expression", depth: 10});
} catch (animatedLegacyError) {
    animatedLegacyRejected = true;
}
if (!animatedLegacyRejected || unifiedDepthProperty.value !== 100 ||
        legacyBackEffect.property(1).value !== 60) {
    throw new Error("Animated legacy Depth controls were overwritten by panel Update");
}
legacyBackEffect.property(1).numKeys = 0;

function addCustomMaskFixture(comp, layerName, closed) {
    var source = fakeBuildLayer(layerName, comp.numLayers + 1);
    var mask = source.property("ADBE Mask Parade").addProperty(
        "ADBE Mask Atom"
    );
    mask.name = 'Mask, "Hero"';
    var shape = new Shape();
    shape.closed = closed;
    shape.vertices = [[0, 0], [200, 0], [200, 120], [0, 120]];
    shape.inTangents = [[0, 0], [0, 0], [0, 0], [0, 0]];
    shape.outTangents = [[0, 0], [0, 0], [0, 0], [0, 0]];
    mask.property("ADBE Mask Shape").value = shape;
    comp._layers.push(source);
    comp._refreshIndexes();
    return source;
}

var customComp = fakePathBuildComp();
customComp.time = 0.75;
var customSource = addCustomMaskFixture(
    customComp,
    'Custom, Source "A"',
    true
);
var duplicateSourceName = fakeBuildLayer(
    'Custom, Source "A"',
    customComp.numLayers + 1
);
customComp._layers.push(duplicateSourceName);
customComp._refreshIndexes();
useComp(customComp);
sandbox.buildPathCarousel({
    instanceId: "ac_custom_exact",
    instanceName: "Exact Custom",
    shape: "custom",
    customLayerIndex: customSource.index,
    customLayerName: customSource.name,
    customMaskIndex: 1,
    customMaskName: 'Mask, "Hero"'
});
var customController = sandbox.acFindControllerLayer(
    customComp,
    "ac_custom_exact",
    "Exact Custom"
);
var customEffects = customController.property("ADBE Effect Parade");
var customPositionExpression = customComp.selectedLayers[0]._props.Position.expression;
if (!customController ||
        customEffects.property("Custom path source").property(1).value !==
            customSource.index ||
        customEffects.property(
            "Custom mask index (set in panel)"
        ).property(1).value !== 1 ||
        customPositionExpression.indexOf(
            'ctrl.effect("Custom path source")'
        ) === -1 ||
        customPositionExpression.indexOf("pathLayer.mask(pathMaskIndex)") === -1) {
    throw new Error("Custom rig did not preserve its exact layer and mask reference");
}

var openComp = fakePathBuildComp();
openComp.time = 0;
var openSource = addCustomMaskFixture(openComp, "Open Source", false);
useComp(openComp);
var openLayerCount = openComp.numLayers;
var openRejected = false;
try {
    sandbox.buildPathCarousel({
        instanceId: "ac_open_rejected",
        instanceName: "Open Rejected",
        shape: "custom",
        customLayerIndex: openSource.index,
        customLayerName: openSource.name,
        customMaskIndex: 1,
        customMaskName: 'Mask, "Hero"'
    });
} catch(openError) {
    openRejected = String(openError).indexOf("closed mask") !== -1;
}
if (!openRejected || openComp.numLayers !== openLayerCount) {
    throw new Error("An open Custom path was not rejected before mutation");
}
useComp(buildComp);

var alternatePathConfigs = [
    {shape: "oval", isCustom: false, pathName: "Oval Path"},
    {shape: "custom", isCustom: true, pathName: 'Mask, Source "A"'}
];
for (var alternateIndex = 0; alternateIndex < alternatePathConfigs.length; alternateIndex++) {
    var alternateConfig = alternatePathConfigs[alternateIndex];
    var alternateExpressions = sandbox.acBuildPathExpressions({
        instanceId: "ac_alt_" + alternateIndex,
        controllerName: "Alternate Controller",
        pathName: alternateConfig.pathName,
        isCustom: alternateConfig.isCustom,
        cardIndex: 59,
        totalCards: 60,
        anchorX: -200.5,
        anchorY: 900.25,
        initialX: 10,
        initialY: 20,
        initialHasParent: alternateIndex === 0,
        depthRange: alternateConfig.shape === "oval" ? 50 : 175
    });
    new vm.Script("(function () {\n" + alternateExpressions.position + "\n})");
    new vm.Script("(function () {\n" + alternateExpressions.rotation + "\n})");
    new vm.Script("(function () {\n" + alternateExpressions.scale + "\n})");
    new vm.Script("(function () {\n" + alternateExpressions.opacity + "\n})");
}
var missingPathComp = new CompItem();
missingPathComp.numLayers = 0;
missingPathComp.layer = function () { throw new Error("Missing layer"); };
var missingPathThrew = false;
try {
    sandbox.acHostPathShapeInfo(missingPathComp, "ac_missing", "Missing", true);
} catch (missingPathError) {
    missingPathThrew = String(missingPathError).indexOf("generated path layer is missing") !== -1;
}
if (!missingPathThrew) {
    throw new Error("Damaged generated 2D rigs are not blocked before stale settings can load");
}

// Test 6: Verify Dead Code Removal
console.log("Test 6: Checking Dead Code Removal...");
var fullBundle = sharedCode + c3dCode + pathCode;
if (fullBundle.indexOf(":instance=") !== -1) {
    throw new Error("Dead ':instance=' ownership check still present in JSX code");
}
if (hostCode.indexOf("eval(\"(") !== -1 ||
        hostCode.indexOf("return eval(") !== -1 ||
        hostCode.indexOf("function acParseJsonArgs") === -1 ||
        hostCode.indexOf("depth > 32") === -1) {
    throw new Error("CEP bridge input is not handled by the restricted parser");
}
if (appCode.indexOf("function runHostAction") === -1 ||
        appCode.indexOf("if (state.busy)") === -1 ||
        appCode.indexOf("function setStatus") === -1) {
    throw new Error("CEP actions do not prevent duplicate mutations or reset status state");
}
if (sharedCode.indexOf("function acCaptureSelection") === -1 ||
        c3dCode.indexOf("acRestoreSelection(comp, selectionSnapshot)") === -1 ||
        pathCode.indexOf("acRestoreSelection(comp, selectionSnapshot)") === -1) {
    throw new Error("Create does not preserve the user's layer selection");
}
if (c3dCode.indexOf('"ADBE Point of Interest"') === -1 ||
        c3dCode.indexOf("var expressionPlans = [];") === -1 ||
        c3dCode.indexOf("catch(updateError)") === -1) {
    throw new Error("3D Update is missing native property lookup or atomic rollback");
}
if (fullBundle.indexOf("animateCurrentIndexTo") !== -1) {
    throw new Error("Dead helper animateCurrentIndexTo still present in JSX code");
}
if (fullBundle.indexOf("Jump to Card") !== -1) {
    throw new Error("Dead feature 'Jump to Card' still present in JSX code");
}
if (fullBundle.indexOf("Snap to Nearest") !== -1) {
    throw new Error("Dead feature 'Snap to Nearest' still present in JSX code");
}
if (panelCode.indexOf("Color-label Carousel Layers") !== -1 ||
        appCode.indexOf("useLabelColor") !== -1) {
    throw new Error("Removed layer-color UI is still present");
}
if (panelCode.indexOf(">Fit cards<") === -1 ||
        hostCode.indexOf("function cepFit3DLayout") === -1 ||
        appCode.indexOf("cepFit3DLayout") === -1) {
    throw new Error("Contextual 3D Fit cards wiring is incomplete");
}
if (panelCode.indexOf('id="newBtn"') !== -1 ||
        appCode.indexOf("elements.newBtn") !== -1 ||
        panelCode.indexOf('id="accUtilities"') === -1 ||
        panelCode.indexOf('context-actions hidden') === -1 ||
        appCode.indexOf('elements.accUtilities.classList.toggle("hidden", !isEdit)') === -1 ||
        appCode.indexOf('elements.fit3dBtn.classList.toggle("hidden", !isEdit || !is3D)') === -1 ||
        panelCode.indexOf('id="mainActionBtn">Create carousel<') === -1 ||
        appCode.indexOf('elements.mainActionBtn.textContent = "Update carousel"') === -1) {
    throw new Error("Create/Edit action simplification is incomplete");
}
if (c3dCode.indexOf("var AC_3D_MIN_CARDS = 4;") === -1 ||
        pathCode.indexOf("var AC_PATH_MIN_CARDS = 4;") === -1 ||
        c3dCode.indexOf("comp.layers.addShape()") === -1 ||
        pathCode.indexOf("comp.layers.addShape()") === -1 ||
        c3dCode.indexOf("comp.layers.addNull()") !== -1 ||
        pathCode.indexOf("comp.layers.addNull()") !== -1 ||
        pathCode.indexOf("comp.layers.addSolid(") !== -1) {
    throw new Error("Both modes must require four cards and use source-free Shape helpers");
}
if (panelCode.indexOf(">Globe<") === -1 ||
        panelCode.indexOf(">Tilted Ring<") === -1 ||
        panelCode.indexOf(">Depth Flow<") === -1 ||
        (panelCode.match(/Select at least 4 unlocked visual layers/g) || []).length !== 2) {
    throw new Error("The simple four-layout 3D interface is incomplete");
}
if (appCode.indexOf("function setPreview3DCount") === -1 ||
        appCode.indexOf("function setPreviewPathCount") === -1 ||
        (appCode.match(/creationPreviewCount\(state\.usable3D\)/g) || []).length < 2 ||
        (appCode.match(/creationPreviewCount\(state\.usablePath\)/g) || []).length < 2 ||
        appCode.indexOf("compWidth: state.compWidth") === -1 ||
        appCode.indexOf("compHeight: state.compHeight") === -1 ||
        preview3DCode.indexOf("+ totalCards + \" cards\"") !== -1 ||
        previewPathCode.indexOf("+ totalCards + \" cards\"") !== -1 ||
        panelCode.indexOf("Custom mask preview is illustrative.") === -1 ||
        panelCode.indexOf("Preview uses 4 example cards until 4 usable cards are selected.") === -1 ||
        appCode.indexOf("elements.previewExampleHint.classList.toggle") === -1) {
    throw new Error("Preview context or approximation labeling is incomplete");
}
if (panelCode.indexOf('id="pathDepthSlider"') === -1 ||
        panelCode.indexOf('id="depthStrengthSlider"') !== -1 ||
        panelCode.indexOf('id="backCardSizeSlider"') !== -1 ||
        appCode.indexOf("opts.depth = clampPercent") === -1 ||
        appCode.indexOf("state.pathDepthDirty") === -1 ||
        appCode.indexOf("effectivePathDepth(settings)") === -1 ||
        appCode.indexOf("followPathDir: elements.followPathDirNum.value") === -1 ||
        appCode.indexOf("activeCardScale: elements.activeScaleNum.value") === -1 ||
        appCode.indexOf("activeCardOpac: elements.activeOpacNum.value") === -1 ||
        previewPathCode.indexOf("cardFor: cardFor") === -1 ||
        previewPathCode.indexOf("fillRect(-cardW / 2") === -1) {
    throw new Error("The 2D card preview does not reflect every visual Path control");
}
if (appCode.indexOf("window.devicePixelRatio") === -1 ||
        appCode.indexOf("ctx.setTransform(ratio") === -1 ||
        preview3DCode.indexOf("canvas._acLogicalWidth") === -1 ||
        previewPathCode.indexOf("canvas._acLogicalWidth") === -1) {
    throw new Error("High-DPI preview rendering is incomplete");
}
if (appCode.indexOf('raw.indexOf("EvalScript error")') === -1 ||
        appCode.indexOf('opts.loopDuration = numericOr(elements.speedNum.value, 8)') === -1 ||
        preview3DCode.indexOf("var parsed = parseFloat(value);") !== -1 ||
        previewPathCode.indexOf("var parsed = parseFloat(value);") !== -1 ||
        hostCode.indexOf("function acHostResult") === -1 ||
        hostCode.indexOf("function acHostFailure") === -1 ||
        appCode.indexOf("function parseHostEnvelope") === -1) {
    throw new Error("Bridge failures and malformed numeric input are not handled consistently");
}
if (appCode.indexOf("setInterval(") !== -1 ||
        appCode.indexOf('window.addEventListener("focus", syncActiveSelection)') === -1 ||
        appCode.indexOf('document.addEventListener("mousedown", syncActiveSelection, true)') === -1) {
    throw new Error("The CEP panel must refresh selection on user actions without background polling");
}
if (panelStateCode.indexOf("function RequestGate") === -1 ||
        panelStateCode.indexOf("function captureTarget") === -1 ||
        appCode.indexOf('state.requestGate.next("settings")') === -1 ||
        appCode.indexOf('state.requestGate.isCurrent("list", requestToken)') === -1 ||
        appCode.indexOf("AutoCarouselPanelState.captureTarget") === -1 ||
        panelCode.indexOf('js/panelState.js?v=8') === -1) {
    throw new Error("Panel request gating or destructive target capture is incomplete");
}
if (panelCode.indexOf(">2D carousel<") === -1 ||
        panelCode.indexOf("Reset path size") !== -1 ||
        panelCode.indexOf("Path Layout Settings") !== -1 ||
        panelCode.indexOf("layout3dLockNotice") !== -1 ||
        appCode.indexOf("-- Select Mask Layer --") !== -1) {
    throw new Error("The unified 3D/2D interface terminology is incomplete");
}
if (appCode.indexOf('elements.pathWidthGrp.classList.toggle("hidden", isCustom || isLegacy)') === -1 ||
        appCode.indexOf("fitPathBtn") !== -1 ||
        appCode.indexOf("elements.carouselNameInput.disabled = isEdit") === -1 ||
        appCode.indexOf("elements.revOrderCheck.disabled = isEdit") === -1 ||
        appCode.indexOf('elements.carouselNameGrp.classList.toggle("hidden", isEdit)') === -1 ||
        appCode.indexOf('elements.revOrderGrp.classList.toggle("hidden", isEdit)') === -1) {
    throw new Error("The panel still exposes controls that do not apply in the current context");
}
if (panelCode.indexOf(">Depth<") === -1 ||
        panelCode.indexOf(">Depth strength<") !== -1 ||
        panelCode.indexOf(">Back card size<") !== -1 ||
        panelCode.indexOf(">Loop duration (sec)<") === -1 ||
        appCode.indexOf('"Speed (cards/sec)"') === -1 ||
        panelCode.indexOf(">Follow path rotation<") === -1 ||
        panelCode.indexOf(">Current card size boost<") === -1 ||
        panelCode.indexOf(">Other cards fade<") === -1) {
    throw new Error("Output controls do not use clear result-oriented labels");
}
if (hostCode.indexOf("function cepGetPathCarouselSettings") === -1 ||
        hostCode.indexOf("function acHostPathUsesGeneratedLayer") === -1 ||
        hostCode.indexOf("The generated path layer is missing") === -1 ||
        appCode.indexOf("cepGetPathCarouselSettings(") === -1 ||
        appCode.indexOf("function applyPathSettings") === -1 ||
        appCode.indexOf("function updatePathShapeFields") === -1 ||
        appCode.indexOf('if (!isEdit && opts.shape === "custom"') === -1) {
    throw new Error("Existing 2D settings and structural choices are not safely represented in the panel");
}
if (panelStyleCode.indexOf("position: sticky") === -1 ||
        panelStyleCode.indexOf("@media (max-width: 290px)") === -1 ||
        panelStyleCode.indexOf("@media (max-height: 560px)") === -1 ||
        panelCode.indexOf("fonts.googleapis.com") !== -1) {
    throw new Error("The compact native-style responsive panel is incomplete");
}
if ((panelCode.match(/class="accordion-header" aria-expanded="false"/g) || []).length !== 2 ||
        (panelCode.match(/class="accordion-content"[^>]* hidden/g) || []).length !== 2 ||
        panelCode.indexOf('role="dialog" aria-modal="true"') === -1 ||
        appCode.indexOf('content.hidden = !isOpen') === -1 ||
        appCode.indexOf('function labelInputGroups') === -1 ||
        panelCode.indexOf('aria-label="Mask source"') === -1 ||
        appCode.indexOf('elements.modalCancelBtn.focus()') === -1 ||
        appCode.indexOf('event.key === "Escape"') === -1 ||
        appCode.indexOf('event.key === "Tab"') === -1) {
    throw new Error("Accordion and confirmation keyboard behavior is incomplete");
}
if (panelStyleCode.indexOf('--accent-color: #cb4154;') === -1 ||
        panelStyleCode.indexOf('--accent-pressed: #960018;') === -1 ||
        panelStyleCode.indexOf('--accent-ink: #ffffff;') === -1 ||
        panelStyleCode.indexOf('--control-border: #70707c;') === -1 ||
        panelStyleCode.indexOf('--danger-ink: #ffffff;') === -1 ||
        panelStyleCode.indexOf('border: 1px solid var(--control-border);') === -1 ||
        panelStyleCode.indexOf('background: var(--control-border);') === -1 ||
        panelStyleCode.indexOf('.danger-solid-btn') === -1 ||
        panelStyleCode.indexOf('.utility-grid') === -1 ||
        panelStyleCode.indexOf('"Segoe UI"') === -1 ||
        panelStyleCode.indexOf("#7fffd4") !== -1 ||
        preview3DCode.indexOf("203, 65, 84") === -1 ||
        previewPathCode.indexOf("203, 65, 84") === -1 ||
        panelStyleCode.indexOf("#1687f8") !== -1 ||
        appCode.indexOf("#0d82ff") !== -1 ||
        preview3DCode.indexOf("#0d82ff") !== -1 ||
        previewPathCode.indexOf("13, 130, 255") !== -1) {
    throw new Error("The shared brick-red/carmine native-font theme is incomplete");
}
var styleOpenBraces = (panelStyleCode.match(/\{/g) || []).length;
var styleCloseBraces = (panelStyleCode.match(/\}/g) || []).length;
if (styleOpenBraces !== styleCloseBraces) {
    throw new Error("AutoCarousel CSS has unbalanced braces");
}
if (fs.existsSync(path.join(__dirname, "..", "AutoCarousel.jsx"))) {
    throw new Error("Retired standalone AutoCarousel.jsx still exists");
}
if (manifestCode.indexOf('ExtensionBundleVersion="8.0.0"') === -1 ||
        manifestCode.indexOf('Version="8.0.0"') === -1 ||
        manifestCode.indexOf('<Menu>AutoCarousel v8</Menu>') === -1 ||
        c3dCode.indexOf('var AC_3D_TAG_V8 = "// AutoCarousel:v8";') === -1 ||
        pathCode.indexOf('var AC_PATH_TAG_V8 = "// AutoCarousel:v8";') === -1) {
    throw new Error("AutoCarousel visible, package, and expression versions disagree");
}

// Test 7: Self-test harness stays loadable and follows ExtendScript constraints
console.log("Test 7: Checking AutoCarousel Self-Test harness...");
var selfTestForNode = selfTestCode.replace(/^#.*$/gm, "");
new vm.Script(selfTestForNode, {filename: "AutoCarousel-SelfTest.jsx"});
var selfTest2DForNode = selfTest2DCode.replace(/^#.*$/gm, "");
new vm.Script(selfTest2DForNode, {filename: "AutoCarousel-2D-SelfTest.jsx"});

if (/\b(let|const)\b/.test(selfTestCode)) {
    throw new Error("AutoCarousel Self-Test uses let/const instead of ES3 var");
}
if (/=>/.test(selfTestCode)) {
    throw new Error("AutoCarousel Self-Test uses an arrow function");
}
if (/\bJSON\s*\./.test(selfTestCode)) {
    throw new Error("AutoCarousel Self-Test assumes JSON exists in ExtendScript");
}
if (selfTestCode.indexOf("`") !== -1) {
    throw new Error("AutoCarousel Self-Test uses a template literal");
}
if (/\.forEach\s*\(/.test(selfTestCode)) {
    throw new Error("AutoCarousel Self-Test uses Array.prototype.forEach");
}
if (selfTestCode.indexOf('"Self-Test stopped for safety.\\n\\n"') === -1) {
    throw new Error("AutoCarousel Self-Test is missing the non-empty-project safety gate");
}
if (selfTestCode.indexOf("Failed fixtures are preserved for inspection.") === -1) {
    throw new Error("AutoCarousel Self-Test is missing failed-fixture preservation");
}
if (selfTestCode.indexOf("acstTestAnimatedBake") === -1 ||
        selfTestCode.indexOf("acstTestDuplicateInstances") === -1 ||
        selfTestCode.indexOf("acstTestDamagedRemoval") === -1) {
    throw new Error("AutoCarousel Self-Test is missing required lifecycle coverage");
}
if (selfTestCode.indexOf('//@include "../jsx/hostscript.jsx"') === -1 ||
        selfTestCode.indexOf("function acstFindPathCard") === -1 ||
        selfTestCode.indexOf("function acstLeadingDimensionsEqual") === -1 ||
        selfTestCode.indexOf("valueAtTime(0, true)") === -1 ||
        selfTestCode.indexOf("-1000000.5") !== -1) {
    throw new Error("AutoCarousel Self-Test does not mirror the real CEP host or AE property limits");
}
var leadingDimensionsStart = selfTestCode.indexOf("function acstLeadingDimensionsEqual");
var leadingDimensionsEnd = selfTestCode.indexOf("function acstValueText", leadingDimensionsStart);
var leadingDimensionsSandbox = {};
vm.runInNewContext(
    selfTestCode.substring(leadingDimensionsStart, leadingDimensionsEnd),
    leadingDimensionsSandbox
);
if (!leadingDimensionsSandbox.acstLeadingDimensionsEqual([0, 0, 0], [0, 0], 2) ||
        leadingDimensionsSandbox.acstLeadingDimensionsEqual([1, 0, 0], [0, 0], 2)) {
    throw new Error("AutoCarousel Self-Test does not normalize AE trailing dimensions safely");
}
if (selfTest2DCode.indexOf('(function autoCarousel2DSelfTestEntry()') === -1 ||
        selfTest2DCode.indexOf('var ACST_SCOPE = "2D";') === -1 ||
        selfTest2DCode.indexOf('//@include "AutoCarousel-SelfTest.jsx"') === -1 ||
        selfTestCode.indexOf('if (ACST_IS_2D)') === -1 ||
        selfTestCode.indexOf('acstRunFixture("2D_Card_Counts"') === -1 ||
        selfTestCode.indexOf('acstRunFixture("2D_Static_Bake"') === -1 ||
        selfTestCode.indexOf('acstRunFixture("2D_Damaged_Remove"') === -1 ||
        selfTestCode.indexOf('acstRunFixture("2D_Helper_User_Content"') === -1 ||
        selfTestCode.indexOf('acstRunFixture("2D_Legacy_Null_Solid"') === -1) {
    throw new Error("Focused AutoCarousel 2D self-test routing or coverage is incomplete");
}
if (selfTestCode.indexOf('var ACST_VERSION = ACST_IS_2D ? "v6" : "v13";') === -1 ||
        selfTestCode.indexOf("ACST_EXPECTED_CHECKS = ACST_IS_2D ? 95 : 127") === -1 ||
        selfTestCode.indexOf('"PATH-22"') === -1 ||
        selfTestCode.indexOf('"PATH-23"') === -1 ||
        pathCode.indexOf('var AC_PATH_TAG_V8 = "// AutoCarousel:v8";') === -1 ||
        pathCode.indexOf('addSlider("Depth", settings.depth)') === -1 ||
        pathCode.indexOf('addSlider("Depth Strength"') !== -1 ||
        pathCode.indexOf("AC_PATH_SAFE_MARKER") === -1 ||
        sharedCode.indexOf("function acHelperHasUserContent") === -1 ||
        sharedCode.indexOf(
            "function acHelperHasDuplicateKnownEffectName"
        ) === -1 ||
        sharedCode.indexOf(
            "function acKnownHelperEffectHasExpectedType"
        ) === -1 ||
        sharedCode.indexOf("function acCommentMarkerIndex") === -1 ||
        sharedCode.indexOf("nameMatches !== 1") === -1 ||
        sharedCode.indexOf("function acHelperRoleCounts") === -1 ||
        selfTestCode.indexOf('"SAFE-HELPER-05"') === -1 ||
        selfTestCode.indexOf('"SAFE-HELPER-06"') === -1) {
    throw new Error("AutoCarousel lifecycle safety coverage is not at the current version");
}
if (pathCode.indexOf("parent with 0% Scale") === -1 ||
        pathCode.indexOf("cannot calculate a safe 2D position") === -1) {
    throw new Error("2D parent validation does not reject non-invertible transforms");
}
if (selfTestCode.indexOf("function acstIsAutomated") === -1 ||
        selfTestCode.indexOf("app.exitAfterLaunchAndEval = true") === -1 ||
        selfTestBundleBuilderCode.indexOf('scope === "2d"') === -1 ||
        selfTestBundleBuilderCode.indexOf("withoutDirectives") === -1 ||
        selfTestBundleBuilderCode.indexOf("fs.writeFileSync") === -1) {
    throw new Error("Automated isolated AE self-test entry points are incomplete");
}

console.log("All AutoCarousel smoke tests passed successfully!");
