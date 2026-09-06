const fs = require("fs");
const path = require("path");
const vm = require("vm");

const context = {};
vm.createContext(context);
vm.runInContext(
    fs.readFileSync(
        path.join(__dirname, "..", "AutoCarousel-CEP", "js", "panelState.js"),
        "utf8"
    ),
    context
);

const api = context.AutoCarouselPanelState;
if (!api || !api.RequestGate || !api.captureTarget) {
    throw new Error("Panel-state helpers did not load");
}

const gate = new api.RequestGate();
const slowList = gate.next("list");
const fastList = gate.next("list");
if (gate.isCurrent("list", slowList) || !gate.isCurrent("list", fastList)) {
    throw new Error("An out-of-order list response was accepted");
}

const firstSettings = gate.next("settings");
gate.invalidate("settings");
if (gate.isCurrent("settings", firstSettings)) {
    throw new Error("A delayed settings response survived selection invalidation");
}

const oldSelection = gate.next("selection");
const newSelection = gate.next("selection");
if (gate.isCurrent("selection", oldSelection) ||
        !gate.isCurrent("selection", newSelection)) {
    throw new Error("Rapid selection changes can apply an old host response");
}

if (!api.sameContext("42", 42) || api.sameContext("42", "43")) {
    throw new Error("Composition context comparison is not exact");
}

const mutableSelection = {
    id: "ac_target_a",
    name: "Hero carousel",
    mode: "Path"
};
const captured = api.captureTarget(mutableSelection, "comp_7");
mutableSelection.id = "ac_target_b";
mutableSelection.name = "Changed selection";
if (captured.id !== "ac_target_a" || captured.name !== "Hero carousel" ||
        captured.compId !== "comp_7") {
    throw new Error("A destructive dialog target changed after capture");
}

let rejected = false;
try {
    api.captureTarget({id: "ac_missing_comp"}, "");
} catch (error) {
    rejected = true;
}
if (!rejected) throw new Error("Target capture accepted an unknown composition");

console.log("AutoCarousel panel-state smoke tests passed.");
