const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..", "AutoCarousel-CEP", "jsx");
const context = {
    Math,
    Date,
    Number,
    String,
    Boolean,
    RegExp,
    Error,
    isNaN,
    isFinite,
    parseInt,
    Shape: function Shape() {},
    MarkerValue: function MarkerValue() {},
    CompItem: function CompItem() {}
};
vm.createContext(context);
["CarouselShared.jsx", "Carousel3D.jsx", "PathCarousel.jsx"].forEach((name) => {
    vm.runInContext(fs.readFileSync(path.join(root, name), "utf8"), context, {
        filename: name
    });
});

function measure(label, fn, limitMs) {
    const start = process.hrtime.bigint();
    const result = fn();
    const elapsed = Number(process.hrtime.bigint() - start) / 1e6;
    if (elapsed > limitMs) {
        throw new Error(`${label} took ${elapsed.toFixed(2)} ms; budget is ${limitMs} ms`);
    }
    console.log(`${label}: ${elapsed.toFixed(2)} ms`);
    return result;
}

const defaults3D = {
    progress: 0,
    autoMove: true,
    speed: 0.5,
    loopDuration: 8,
    timeOrigin: 0,
    reverseDirection: false,
    size: 420,
    radius: 420,
    spread: 180,
    tilt: 20,
    backFade: 35,
    opening: 40,
    viewDistance: 900
};

[4, 20, 60, 100].forEach((count) => {
    measure(`3D expression generation (${count} cards)`, () => {
        let bytes = 0;
        for (let i = 0; i < count; i += 1) {
            bytes += context.ac3DBuildPositionExpression(
                "ring", "ac_perf", "Renamed controls", i, count, defaults3D
            ).length;
        }
        if (bytes <= count * 100 || bytes > count * 20000) {
            throw new Error(`Unexpected generated expression size for ${count} cards`);
        }
        return bytes;
    }, 1000);

    measure(`Path expression generation (${count} cards)`, () => {
        let bytes = 0;
        for (let i = 0; i < count; i += 1) {
            const expressions = context.acBuildPathExpressions({
                instanceId: "ac_perf",
                controllerName: "Renamed controls",
                pathName: "Renamed path",
                cardIndex: i,
                totalCards: count,
                anchorX: 960,
                anchorY: 540,
                initialX: 960,
                initialY: 540,
                initialHasParent: false,
                isCustom: false,
                depthRange: 400
            });
            bytes += expressions.position.length + expressions.rotation.length +
                expressions.scale.length + expressions.opacity.length;
        }
        if (bytes <= count * 400 || bytes > count * 80000) {
            throw new Error(`Unexpected generated Path expression size for ${count} cards`);
        }
        return bytes;
    }, 1500);
});

measure("500-layer metadata scan", () => {
    let owned = 0;
    for (let i = 0; i < 500; i += 1) {
        const comment = i % 20 === 0 ? context.acBuildManagedComment(
            `ac_perf_${i}`,
            "Path",
            `Carousel ${i}`,
            i % 40 === 0 ? "Controller" : "Card"
        ) : `User comment ${i} MY_AC_ID=ac_perf_${i}`;
        const metadata = context.acReadMetadata(comment);
        if (metadata.valid) owned += 1;
    }
    if (owned !== 25) throw new Error(`Expected 25 owned layers; found ${owned}`);
}, 1000);

measure("Bake sampling (60 seconds at 60 fps)", () => {
    const times = context.acBakeSampleTimes({
        workAreaStart: 0,
        workAreaDuration: 60,
        frameDuration: 1 / 60
    });
    if (times.length !== 3601) {
        throw new Error(`Expected 3601 Bake samples; found ${times.length}`);
    }
}, 1000);

const renamedLookup = context.acBuildControllerLookup("ac_perf", "Renamed controls");
if (renamedLookup.indexOf("Renamed controls") === -1 ||
        renamedLookup.indexOf("for (var aci = 1; aci <= thisComp.numLayers; aci++)") === -1) {
    throw new Error("Renamed-helper expression lookup lost its owned fallback");
}

console.log("AutoCarousel performance budgets passed.");
