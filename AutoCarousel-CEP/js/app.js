// AutoCarousel - Shared CEP Panel Application Logic

(function() {
    var csInterface = new CSInterface();

    var state = {
        mode: "3D",
        selectedInstanceId: "new",
        managedCarousels: [],
        maskLayers: [],
        autoFit3D: true,
        preview3DCount: 4,
        previewPathCount: 4,
        pathDepthDirty: false,
        editingCustomPath: false,
        editingLegacyPath: false,
        modernMotion: true,
        lastUsedLoaded: false,
        lastDiagnostics: "No AutoCarousel host result has been received.",
        activeCompId: "",
        compWidth: 1920,
        compHeight: 1080,
        selectedCount: 0,
        usable3D: 0,
        usablePath: 0,
        settingsReady: true,
        requestGate: new window.AutoCarouselPanelState.RequestGate(),
        busy: false
    };

    // UI Element references
    var elements = {
        instanceDrop: document.getElementById("instanceDrop"),
        instanceHealth: document.getElementById("instanceHealth"),
        mode3dBtn: document.getElementById("mode3dBtn"),
        modePathBtn: document.getElementById("modePathBtn"),
        modeLockNotice: document.getElementById("modeLockNotice"),
        controls3d: document.getElementById("controls3d"),
        controlsPath: document.getElementById("controlsPath"),
        mainActionBtn: document.getElementById("mainActionBtn"),
        carouselNameGrp: document.getElementById("carouselNameGrp"),
        carouselNameInput: document.getElementById("carouselNameInput"),
        presetDrop: document.getElementById("presetDrop"),
        applyPresetBtn: document.getElementById("applyPresetBtn"),
        statusBar: document.getElementById("statusBar"),
        previewCanvas: document.getElementById("previewCanvas"),
        previewExampleHint: document.getElementById("previewExampleHint"),
        previewApprox: document.getElementById("previewApprox"),

        // 3D Controls
        layout3dType: document.getElementById("layout3dType"),
        create3dHint: document.getElementById("create3dHint"),
        ringShapeGrp: document.getElementById("ringShapeGrp"),
        ringShape: document.getElementById("ringShape"),
        spread3dGrp: document.getElementById("spread3dGrp"),
        spread3dLabel: document.getElementById("spread3dLabel"),
        spread3dSlider: document.getElementById("spread3dSlider"),
        spread3dNum: document.getElementById("spread3dNum"),
        size3dLabel: document.getElementById("size3dLabel"),
        radius3dSlider: document.getElementById("radius3dSlider"),
        radius3dNum: document.getElementById("radius3dNum"),
        tilt3dGrp: document.getElementById("tilt3dGrp"),
        tilt3dSlider: document.getElementById("tilt3dSlider"),
        tilt3dNum: document.getElementById("tilt3dNum"),
        backFade3dGrp: document.getElementById("backFade3dGrp"),
        backFade3dSlider: document.getElementById("backFade3dSlider"),
        backFade3dNum: document.getElementById("backFade3dNum"),
        opening3dGrp: document.getElementById("opening3dGrp"),
        opening3dSlider: document.getElementById("opening3dSlider"),
        opening3dNum: document.getElementById("opening3dNum"),
        direction3dGrp: document.getElementById("direction3dGrp"),
        direction3d: document.getElementById("direction3d"),
        viewDistSlider: document.getElementById("viewDistSlider"),
        viewDistNum: document.getElementById("viewDistNum"),
        cardOrientGrp: document.getElementById("cardOrientGrp"),
        cardOrientDrop: document.getElementById("cardOrientDrop"),
        focusBlurCheck: document.getElementById("focusBlurCheck"),
        blurStrengthGrp: document.getElementById("blurStrengthGrp"),
        blurStrengthSlider: document.getElementById("blurStrengthSlider"),
        blurStrengthNum: document.getElementById("blurStrengthNum"),
        fit3dBtn: document.getElementById("fit3dBtn"),
        fitPaddingSlider: document.getElementById("fitPaddingSlider"),
        fitPaddingNum: document.getElementById("fitPaddingNum"),

        // Path Controls
        pathShape: document.getElementById("pathShape"),
        pathWidthGrp: document.getElementById("pathWidthGrp"),
        pathWidthLabel: document.getElementById("pathWidthLabel"),
        pathWidthSlider: document.getElementById("pathWidthSlider"),
        pathWidthNum: document.getElementById("pathWidthNum"),
        pathHeightGrp: document.getElementById("pathHeightGrp"),
        pathHeightSlider: document.getElementById("pathHeightSlider"),
        pathHeightNum: document.getElementById("pathHeightNum"),
        pathDepthSlider: document.getElementById("pathDepthSlider"),
        pathDepthNum: document.getElementById("pathDepthNum"),
        pathDepthHint: document.getElementById("pathDepthHint"),
        customPathGrp: document.getElementById("customPathGrp"),
        customMaskDrop: document.getElementById("customMaskDrop"),
        refreshMasksBtn: document.getElementById("refreshMasksBtn"),
        maskStatus: document.getElementById("maskStatus"),
        startPosSlider: document.getElementById("startPosSlider"),
        startPosNum: document.getElementById("startPosNum"),
        followPathDirSlider: document.getElementById("followPathDirSlider"),
        followPathDirNum: document.getElementById("followPathDirNum"),
        rotationOffsetSlider: document.getElementById("rotationOffsetSlider"),
        rotationOffsetNum: document.getElementById("rotationOffsetNum"),
        scaleCurveDrop: document.getElementById("scaleCurveDrop"),
        fadeCurveDrop: document.getElementById("fadeCurveDrop"),
        highlightActiveCheck: document.getElementById("highlightActiveCheck"),
        highlightOptsGrp: document.getElementById("highlightOptsGrp"),
        activeScaleSlider: document.getElementById("activeScaleSlider"),
        activeScaleNum: document.getElementById("activeScaleNum"),
        activeOpacSlider: document.getElementById("activeOpacSlider"),
        activeOpacNum: document.getElementById("activeOpacNum"),
        pathDirection: document.getElementById("pathDirection"),
        createPathHint: document.getElementById("createPathHint"),

        // Motion Controls
        activeCardSlider: document.getElementById("activeCardSlider"),
        activeCardNum: document.getElementById("activeCardNum"),
        motionPositionLabel: document.getElementById("motionPositionLabel"),
        autoMoveCheck: document.getElementById("autoMoveCheck"),
        speedGrp: document.getElementById("speedGrp"),
        motionRateLabel: document.getElementById("motionRateLabel"),
        speedSlider: document.getElementById("speedSlider"),
        speedNum: document.getElementById("speedNum"),

        // Shared Advanced Options
        revOrderGrp: document.getElementById("revOrderGrp"),
        revOrderCheck: document.getElementById("revOrderCheck"),
        adv3DGrp: document.getElementById("adv3DGrp"),
        advPathGrp: document.getElementById("advPathGrp"),

        // Utilities
        accUtilities: document.getElementById("accUtilities"),
        selectCtrlBtn: document.getElementById("selectCtrlBtn"),
        repairBtn: document.getElementById("repairBtn"),
        renameInput: document.getElementById("renameInput"),
        renameBtn: document.getElementById("renameBtn"),
        syncOrderBtn: document.getElementById("syncOrderBtn"),
        freezeBtn: document.getElementById("freezeBtn"),
        copyDiagnosticsBtn: document.getElementById("copyDiagnosticsBtn"),
        bakeBtn: document.getElementById("bakeBtn"),
        removeBtn: document.getElementById("removeBtn"),

        // Modal
        modalOverlay: document.getElementById("modalOverlay"),
        modalTitle: document.getElementById("modalTitle"),
        modalBody: document.getElementById("modalBody"),
        modalCancelBtn: document.getElementById("modalCancelBtn"),
        modalConfirmBtn: document.getElementById("modalConfirmBtn")
    };

    var modalCallback = null;
    var modalReturnFocus = null;

    function setControlPair(slider, num, value) {
        var numeric = Number(value);
        if (!isFinite(numeric)) return;
        if (numeric > parseFloat(slider.max)) slider.max = String(Math.ceil(numeric));
        slider.value = String(numeric);
        num.value = String(numeric);
    }

    function numericOr(value, fallback) {
        var numeric = value === "" || value === null ||
            value === undefined ? NaN : Number(value);
        return isFinite(numeric) ? numeric : fallback;
    }

    function clampPercent(value, fallback) {
        return Math.max(0, Math.min(100, numericOr(value, fallback)));
    }

    function applyPreset(name) {
        var preset = name || "balanced";
        if (preset === "compact") {
            setControlPair(elements.radius3dSlider, elements.radius3dNum, 360);
            setControlPair(elements.viewDistSlider, elements.viewDistNum, 900);
            setControlPair(elements.pathDepthSlider, elements.pathDepthNum, 35);
            setControlPair(elements.speedSlider, elements.speedNum, 6);
        } else if (preset === "showcase") {
            setControlPair(elements.radius3dSlider, elements.radius3dNum, 760);
            setControlPair(elements.viewDistSlider, elements.viewDistNum, 1700);
            setControlPair(elements.pathDepthSlider, elements.pathDepthNum, 70);
            setControlPair(elements.speedSlider, elements.speedNum, 12);
        } else {
            setControlPair(elements.radius3dSlider, elements.radius3dNum, 500);
            setControlPair(elements.viewDistSlider, elements.viewDistNum, 1200);
            setControlPair(elements.pathDepthSlider, elements.pathDepthNum, 50);
            setControlPair(elements.speedSlider, elements.speedNum, 8);
        }
        state.autoFit3D = true;
        state.pathDepthDirty = true;
        updatePreview();
        setStatus("Preset staged. Press Create or Update to apply it.", false);
    }

    function saveLastUsed(opts) {
        try {
            var stored = JSON.parse(JSON.stringify(opts));
            delete stored.instanceId;
            delete stored.expectedCompId;
            window.localStorage.setItem(
                "autocarousel.v8.lastUsed",
                JSON.stringify(stored)
            );
        } catch(storageError) {}
    }

    function restoreLastUsed() {
        var saved = null;
        try {
            saved = JSON.parse(window.localStorage.getItem(
                "autocarousel.v8.lastUsed"
            ) || "null");
        } catch(storageError) { saved = null; }
        if (!saved || typeof saved !== "object") return;
        state.lastUsedLoaded = true;
        state.mode = saved.mode === "Path" ? "Path" : "3D";
        if (saved.layout) elements.layout3dType.value = saved.layout;
        if (saved.shape) elements.pathShape.value = saved.shape;
        if (saved.loopDuration !== undefined) {
            setControlPair(
                elements.speedSlider,
                elements.speedNum,
                saved.loopDuration
            );
        }
        if (saved.startIdx !== undefined) {
            setControlPair(
                elements.activeCardSlider,
                elements.activeCardNum,
                saved.startIdx
            );
        }
        elements.autoMoveCheck.checked = !!saved.autoMove;
        elements.speedGrp.classList.toggle("hidden", !saved.autoMove);
        if (saved.size !== undefined) {
            setControlPair(elements.radius3dSlider, elements.radius3dNum, saved.size);
        }
        if (saved.viewDistance !== undefined) {
            setControlPair(elements.viewDistSlider, elements.viewDistNum, saved.viewDistance);
        }
        if (saved.pathWidth !== undefined) {
            setControlPair(elements.pathWidthSlider, elements.pathWidthNum, saved.pathWidth);
        }
        if (saved.pathHeight !== undefined) {
            setControlPair(elements.pathHeightSlider, elements.pathHeightNum, saved.pathHeight);
        }
        if (saved.depth !== undefined) {
            setControlPair(elements.pathDepthSlider, elements.pathDepthNum, saved.depth);
        }
        update3DLayoutFields();
        updatePathShapeFields(false);
        updateUIForMode();
    }

    function effectivePathDepth(settings) {
        if (settings.depth !== undefined) {
            return clampPercent(settings.depth, 50);
        }
        var strength = clampPercent(settings.depthStrength, 100);
        var backSize = clampPercent(settings.backCardSize, 50);
        return strength * (100 - backSize) / 100;
    }

    function setStatus(message, isError) {
        elements.statusBar.textContent = message;
        elements.statusBar.classList.toggle("error", !!isError);
    }

    function selectedCarousel() {
        for (var i = 0; i < state.managedCarousels.length; i++) {
            if (state.managedCarousels[i].id === state.selectedInstanceId) {
                return state.managedCarousels[i];
            }
        }
        return null;
    }

    function showInstanceHealth(item) {
        if (!item) {
            elements.instanceHealth.textContent = "Create a new carousel.";
            elements.instanceHealth.classList.remove("warning", "error");
            return;
        }
        var label = item.health || "healthy";
        elements.instanceHealth.textContent = label.charAt(0).toUpperCase() +
            label.substring(1) + ". " + (item.healthReason || "");
        elements.instanceHealth.classList.toggle(
            "warning",
            label === "legacy" || label === "repairable"
        );
        elements.instanceHealth.classList.toggle(
            "error",
            label === "orphaned" || label === "ambiguous" ||
                label === "incompatible"
        );
    }

    function applyCompositionContext(data) {
        if (!data) return;
        state.compWidth = Math.max(1, numericOr(data.compWidth, 1920));
        state.compHeight = Math.max(1, numericOr(data.compHeight, 1080));
        state.selectedCount = Math.max(0, parseInt(data.selectedCount, 10) || 0);
        state.usable3D = Math.max(0, parseInt(data.usable3D, 10) || 0);
        state.usablePath = Math.max(0, parseInt(data.usablePath, 10) || 0);
        elements.create3dHint.textContent = state.usable3D + " usable of " +
            state.selectedCount + " selected; 4 required.";
        elements.createPathHint.textContent = state.usablePath + " usable 2D of " +
            state.selectedCount + " selected; 4 required.";
        if (state.selectedInstanceId === "new") {
            setPreview3DCount(creationPreviewCount(state.usable3D));
            setPreviewPathCount(creationPreviewCount(state.usablePath));
        }
    }

    function parseHostEnvelope(result) {
        var raw = result === null || result === undefined ? "" :
            String(result);
        if (raw === "" || raw === "undefined" ||
                raw.indexOf("EvalScript error") === 0) {
            throw new Error("TRANSPORT:After Effects did not return a result.");
        }
        var envelope;
        try {
            envelope = JSON.parse(raw);
        } catch(parseError) {
            throw new Error("MALFORMED:After Effects returned unreadable data.");
        }
        if (!envelope || envelope.version !== 1 ||
                typeof envelope.ok !== "boolean" ||
                typeof envelope.code !== "string" ||
                typeof envelope.summary !== "string" ||
                typeof envelope.changed !== "boolean" ||
                typeof envelope.rollback !== "string" ||
                !(envelope.warnings instanceof Array)) {
            throw new Error("MALFORMED:After Effects returned an incomplete result.");
        }
        return envelope;
    }

    function transportFailureMessage(error) {
        var text = error && error.message ? error.message : String(error || "");
        if (text.indexOf("MALFORMED:") === 0) {
            return "Nothing changed according to the panel, but the host " +
                "result was malformed. Refresh before retrying.";
        }
        return "Nothing changed according to the panel because After Effects " +
            "did not return a result. Refresh before retrying.";
    }

    function displayHostEnvelope(envelope) {
        state.lastDiagnostics = JSON.stringify(envelope, null, 2);
        if (!envelope.ok) {
            var prefix;
            if (!envelope.changed) {
                prefix = "Nothing changed. ";
            } else if (envelope.rollback === "complete") {
                prefix = "The action failed; its changes were rolled back. ";
            } else {
                prefix = "The action failed and may have changed the project. ";
            }
            var next = envelope.nextAction ? " Next: " + envelope.nextAction : "";
            setStatus(prefix + envelope.summary + next, true);
            return false;
        }
        var countText = "";
        if (envelope.affectedCount || envelope.skippedCount) {
            countText = " " + envelope.affectedCount + " affected";
            if (envelope.skippedCount) {
                countText += ", " + envelope.skippedCount + " skipped";
            }
            countText += ".";
        }
        var warningText = envelope.warnings.length ?
            " Warning: " + envelope.warnings.join(" ") : "";
        setStatus(envelope.summary + countText + warningText, false);
        return true;
    }

    function updateActionAvailability() {
        var isEdit = state.selectedInstanceId !== "new";
        var is3D = state.mode === "3D";
        var item = selectedCarousel();
        var usable = !isEdit || (item &&
            (item.health === "healthy" || item.health === "legacy"));
        elements.instanceDrop.disabled = state.busy;
        elements.mode3dBtn.disabled = state.busy || isEdit;
        elements.modePathBtn.disabled = state.busy || isEdit;
        elements.mainActionBtn.disabled = state.busy ||
            (isEdit && !state.settingsReady);
        elements.fit3dBtn.disabled = state.busy || !isEdit || !is3D || !usable;
        elements.selectCtrlBtn.disabled = state.busy || !isEdit ||
            !item || !item.layerIndex;
        elements.repairBtn.disabled = state.busy || !isEdit ||
            !item || !item.canRepair;
        elements.renameInput.disabled = state.busy || !isEdit ||
            !item || (item.health !== "healthy" && item.health !== "repairable");
        elements.renameBtn.disabled = elements.renameInput.disabled;
        elements.syncOrderBtn.disabled = state.busy || !isEdit || is3D || !usable;
        elements.syncOrderBtn.classList.toggle("hidden", is3D);
        elements.freezeBtn.disabled = state.busy || !isEdit || !usable;
        elements.bakeBtn.disabled = state.busy || !isEdit || !usable;
        elements.removeBtn.disabled = state.busy || !isEdit;
    }

    function setBusy(busy) {
        state.busy = !!busy;
        updateActionAvailability();
    }

    function runHostAction(script, callback) {
        if (state.busy) {
            setStatus("Wait for the current AutoCarousel action to finish.", false);
            return;
        }
        setBusy(true);
        csInterface.evalScript(script, function(result) {
            setBusy(false);
            var envelope = null;
            var succeeded = false;
            try {
                envelope = parseHostEnvelope(result);
                succeeded = displayHostEnvelope(envelope);
            } catch(resultError) {
                setStatus(transportFailureMessage(resultError), true);
            }
            if (callback) {
                try {
                    callback(envelope, succeeded);
                } catch(callbackError) {
                    setStatus(
                        "The After Effects action finished, but the panel " +
                            "could not refresh its result.",
                        true
                    );
                }
            }
        });
    }

    function creationPreviewCount(value) {
        var count = Math.max(0, parseInt(value, 10) || 0);
        return count < 4 ? 4 : count;
    }

    function setPreview3DCount(value) {
        var count = Math.max(1, parseInt(value, 10) || 10);
        state.preview3DCount = count;
        if (state.mode === "3D") {
            elements.activeCardSlider.max = String(Math.max(3, count - 1));
        }
    }

    function setPreviewPathCount(value) {
        var count = Math.max(1, parseInt(value, 10) || 10);
        state.previewPathCount = count;
        if (state.mode === "Path") {
            elements.activeCardSlider.max = String(Math.max(1, count - 1));
        }
    }

    function preparePreviewCanvas(canvas) {
        var baseWidth = 240;
        var baseHeight = 140;
        var ratio = numericOr(window.devicePixelRatio, 1);
        ratio = Math.max(1, Math.min(4, ratio));

        // Restore the logical dimensions before measuring. Otherwise changing
        // the backing size would also enlarge the CSS size on the next render.
        canvas.style.width = "";
        canvas.style.height = "";
        canvas.width = baseWidth;
        canvas.height = baseHeight;

        var logicalWidth = canvas.clientWidth || baseWidth;
        var logicalHeight = logicalWidth * baseHeight / baseWidth;
        canvas.style.width = logicalWidth + "px";
        canvas.style.height = logicalHeight + "px";
        canvas.width = Math.max(1, Math.round(logicalWidth * ratio));
        canvas.height = Math.max(1, Math.round(logicalHeight * ratio));
        canvas._acLogicalWidth = logicalWidth;
        canvas._acLogicalHeight = logicalHeight;

        var ctx = canvas.getContext("2d");
        if (ctx.setTransform) {
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        } else {
            ctx.scale(ratio, ratio);
        }
        return ctx;
    }

    function apply3DSettings(settings) {
        setPreview3DCount(settings.count);
        setControlPair(elements.activeCardSlider, elements.activeCardNum, settings.activeCard);
        elements.autoMoveCheck.checked = !!settings.autoMove;
        elements.speedGrp.classList.toggle("hidden", !elements.autoMoveCheck.checked);
        state.modernMotion = settings.loopDuration !== null &&
            settings.loopDuration !== undefined;
        elements.motionRateLabel.textContent = state.modernMotion ?
            "Loop duration (sec)" : "Speed (cards/sec)";
        elements.speedSlider.min = state.modernMotion ? "0.25" : "-10";
        elements.speedSlider.max = state.modernMotion ? "60" : "10";
        setControlPair(
            elements.speedSlider,
            elements.speedNum,
            state.modernMotion ? settings.loopDuration : settings.speed
        );
        setControlPair(elements.radius3dSlider, elements.radius3dNum, settings.size !== undefined ? settings.size : settings.radius);
        setControlPair(elements.viewDistSlider, elements.viewDistNum, settings.viewDistance);
        elements.layout3dType.value = settings.layout || "ring";
        var spread = numericOr(settings.spread, 360);
        var full = Math.abs(spread - 360) < 0.001;
        elements.ringShape.value = full ? "full" : "arc";
        setControlPair(elements.spread3dSlider, elements.spread3dNum, spread);
        setControlPair(elements.tilt3dSlider, elements.tilt3dNum, settings.tilt);
        setControlPair(elements.backFade3dSlider, elements.backFade3dNum, settings.backFade);
        setControlPair(elements.opening3dSlider, elements.opening3dNum, settings.opening);
        elements.direction3d.value = settings.reverseDirection ? "reverse" : "forward";
        elements.cardOrientDrop.value = settings.cardFacing || "Follow Ring";
        elements.focusBlurCheck.checked = !!settings.depthBlur;
        elements.blurStrengthGrp.classList.toggle("hidden", !elements.focusBlurCheck.checked);
        setControlPair(elements.blurStrengthSlider, elements.blurStrengthNum, settings.blurAmount);
        state.autoFit3D = false;
        update3DLayoutFields();
    }

    function updatePathShapeFields(refreshMasks) {
        var shape = elements.pathShape.value;
        var isCustom = shape === "custom";
        var isLegacy = shape === "legacy";
        var isEdit = state.selectedInstanceId !== "new";
        elements.pathWidthGrp.classList.toggle("hidden", isCustom || isLegacy);
        elements.pathHeightGrp.classList.toggle("hidden", shape !== "oval");
        elements.customPathGrp.classList.toggle("hidden", !isCustom || isEdit);
        elements.pathWidthLabel.textContent = shape === "oval" ? "Width" : "Size";
        if (isCustom && !isEdit && refreshMasks) refreshMaskLayers();
    }

    function applyPathSettings(settings) {
        setPreviewPathCount(settings.count);
        setControlPair(elements.activeCardSlider, elements.activeCardNum, settings.activeCard);
        elements.autoMoveCheck.checked = !!settings.autoMove;
        elements.speedGrp.classList.toggle("hidden", !elements.autoMoveCheck.checked);
        state.modernMotion = settings.loopDuration !== null &&
            settings.loopDuration !== undefined;
        elements.motionRateLabel.textContent = state.modernMotion ?
            "Loop duration (sec)" : "Speed (cards/sec)";
        elements.speedSlider.min = state.modernMotion ? "0.25" : "-10";
        elements.speedSlider.max = state.modernMotion ? "60" : "10";
        setControlPair(
            elements.speedSlider,
            elements.speedNum,
            state.modernMotion ? settings.loopDuration : settings.speed
        );
        elements.pathDirection.value = settings.reverseDirection ?
            "reverse" : "forward";
        var legacyOption = elements.pathShape.querySelector('option[value="legacy"]');
        if (settings.shape === "legacy" && !legacyOption) {
            legacyOption = document.createElement("option");
            legacyOption.value = "legacy";
            legacyOption.textContent = "Legacy path";
            legacyOption.disabled = true;
            elements.pathShape.appendChild(legacyOption);
        } else if (settings.shape !== "legacy" && legacyOption) {
            elements.pathShape.removeChild(legacyOption);
        }
        elements.pathShape.value = settings.shape || "circle";
        setControlPair(elements.pathWidthSlider, elements.pathWidthNum, settings.pathWidth);
        setControlPair(elements.pathHeightSlider, elements.pathHeightNum, settings.pathHeight);
        setControlPair(
            elements.pathDepthSlider,
            elements.pathDepthNum,
            effectivePathDepth(settings)
        );
        state.pathDepthDirty = false;
        var depthEditable = settings.depthEditable !== false;
        elements.pathDepthSlider.disabled = !depthEditable;
        elements.pathDepthNum.disabled = !depthEditable;
        elements.pathDepthHint.classList.toggle("hidden", depthEditable);
        setControlPair(elements.startPosSlider, elements.startPosNum, settings.startPosDeg);
        setControlPair(elements.followPathDirSlider, elements.followPathDirNum, settings.followPathDir);
        setControlPair(
            elements.rotationOffsetSlider,
            elements.rotationOffsetNum,
            settings.rotationOffset
        );
        elements.scaleCurveDrop.value = String(Math.round(
            numericOr(settings.scaleCurve, 1)
        ));
        elements.fadeCurveDrop.value = String(Math.round(
            numericOr(settings.fadeCurve, 1)
        ));
        elements.highlightActiveCheck.checked = !!settings.highlightActive;
        elements.highlightOptsGrp.classList.toggle("hidden", !elements.highlightActiveCheck.checked);
        setControlPair(elements.activeScaleSlider, elements.activeScaleNum, settings.activeCardScale);
        setControlPair(elements.activeOpacSlider, elements.activeOpacNum, settings.activeCardOpac);

        state.editingCustomPath = elements.pathShape.value === "custom";
        state.editingLegacyPath = elements.pathShape.value === "legacy";
        var customOption = elements.pathShape.querySelector('option[value="custom"]');
        elements.pathShape.disabled = state.editingCustomPath || state.editingLegacyPath;
        if (customOption) customOption.disabled = !state.editingCustomPath;
        updatePathShapeFields(false);
    }

    function update3DLayoutFields() {
        var layout = elements.layout3dType.value;
        var isRing = layout === "ring";
        var isGlobe = layout === "globe";
        var isTilted = layout === "tilted";
        var isDepth = layout === "depth";
        var ringArc = isRing && elements.ringShape.value === "arc";

        elements.ringShapeGrp.classList.toggle("hidden", !isRing);
        elements.spread3dGrp.classList.toggle("hidden", !(ringArc || isDepth));
        elements.tilt3dGrp.classList.toggle("hidden", !(isGlobe || isTilted));
        elements.backFade3dGrp.classList.toggle("hidden", !isGlobe);
        elements.opening3dGrp.classList.toggle("hidden", !isTilted);
        elements.direction3dGrp.classList.toggle("hidden", !state.modernMotion);
        elements.cardOrientGrp.classList.toggle("hidden", isDepth);
        elements.size3dLabel.textContent = isDepth ? "Depth" : "Size";
        elements.spread3dLabel.textContent = "Spread";
        elements.motionPositionLabel.textContent = isGlobe ? "Rotation" : (isDepth ? "Travel" : "Current card");

        if (isDepth) {
            elements.spread3dSlider.min = "0";
            elements.spread3dSlider.max = "2000";
            if (numericOr(elements.spread3dNum.value, 220) > 2000) setControlPair(elements.spread3dSlider, elements.spread3dNum, 220);
            if (elements.cardOrientDrop.value === "Follow Ring") elements.cardOrientDrop.value = "Face Camera";
        } else {
            elements.spread3dSlider.min = "10";
            elements.spread3dSlider.max = "360";
            if (numericOr(elements.spread3dNum.value, 180) > 360) setControlPair(elements.spread3dSlider, elements.spread3dNum, 180);
        }
    }

    function bindSyncSlider(slider, num, onChange) {
        slider.addEventListener("input", function() {
            num.value = slider.value;
            if (onChange) onChange();
        });
        num.addEventListener("change", function() {
            slider.value = num.value;
            if (onChange) onChange();
        });
    }

    function initAccordions() {
        var accordions = document.querySelectorAll(".accordion");
        accordions.forEach(function(acc) {
            var header = acc.querySelector(".accordion-header");
            var content = acc.querySelector(".accordion-content");
            header.setAttribute("aria-expanded", "false");
            content.hidden = true;
            header.addEventListener("click", function() {
                var isOpen = acc.classList.toggle("active");
                header.setAttribute("aria-expanded", isOpen ? "true" : "false");
                content.hidden = !isOpen;
            });
        });
    }

    function closeAccordion(acc) {
        if (!acc) return;
        var header = acc.querySelector(".accordion-header");
        var content = acc.querySelector(".accordion-content");
        acc.classList.remove("active");
        if (header) header.setAttribute("aria-expanded", "false");
        if (content) content.hidden = true;
    }

    function labelInputGroups() {
        var groups = document.querySelectorAll(".input-group");
        groups.forEach(function(group) {
            var label = group.querySelector("label");
            if (!label) return;
            var labelText = label.textContent.replace(/^\s+|\s+$/g, "");
            var controls = group.querySelectorAll("input, select, textarea");
            controls.forEach(function(control) {
                if (control.getAttribute("aria-label")) return;
                var suffix = "";
                if (control.type === "range") suffix = " slider";
                else if (control.type === "number") suffix = " value";
                control.setAttribute("aria-label", labelText + suffix);
            });
        });
    }

    function showModal(title, bodyText, onConfirm, isDanger) {
        elements.modalTitle.textContent = title;
        elements.modalBody.textContent = bodyText;
        modalCallback = onConfirm;
        modalReturnFocus = document.activeElement;
        elements.modalConfirmBtn.classList.toggle("primary-btn", !isDanger);
        elements.modalConfirmBtn.classList.toggle("danger-solid-btn", !!isDanger);
        elements.modalOverlay.classList.remove("hidden");
        elements.modalCancelBtn.focus();
    }

    function hideModal() {
        elements.modalOverlay.classList.add("hidden");
        modalCallback = null;
        if (modalReturnFocus && modalReturnFocus.focus) modalReturnFocus.focus();
        modalReturnFocus = null;
    }

    function updatePreview() {
        if (!elements.previewCanvas) return;
        var usablePreviewCount = state.mode === "3D" ?
            state.usable3D : state.usablePath;
        elements.previewExampleHint.classList.toggle(
            "hidden",
            state.selectedInstanceId !== "new" || usablePreviewCount >= 4
        );
        elements.previewApprox.classList.toggle(
            "hidden",
            state.mode !== "Path" || elements.pathShape.value !== "custom"
        );
        var ctx = preparePreviewCanvas(elements.previewCanvas);

        if (state.mode === "3D") {
            var isFull = elements.layout3dType.value === "ring" && elements.ringShape.value === "full";
            var spreadVal = isFull ? 360 : numericOr(elements.spread3dNum.value, 180);
            window.Carousel3DPreview.render(elements.previewCanvas, ctx, {
                layout: elements.layout3dType.value,
                radius: elements.radius3dNum.value,
                size: elements.radius3dNum.value,
                spread: spreadVal,
                tilt: elements.tilt3dNum.value,
                backFade: elements.backFade3dNum.value,
                opening: elements.opening3dNum.value,
                reverseDirection: elements.direction3d.value === "reverse",
                viewDistance: elements.viewDistNum.value,
                activeCard: elements.activeCardNum.value,
                cardOrientation: elements.cardOrientDrop.value,
                focusBlur: elements.focusBlurCheck.checked,
                totalCards: state.preview3DCount,
                compWidth: state.compWidth,
                compHeight: state.compHeight
            });
        } else {
            window.PathCarouselPreview.render(elements.previewCanvas, ctx, {
                shape: elements.pathShape.value,
                pathWidth: elements.pathWidthNum.value,
                pathHeight: elements.pathHeightNum.value,
                activeCard: elements.activeCardNum.value,
                startPosDeg: elements.startPosNum.value,
                depth: elements.pathDepthNum.value,
                followPathDir: elements.followPathDirNum.value,
                rotationOffset: elements.rotationOffsetNum.value,
                scaleCurve: elements.scaleCurveDrop.value,
                fadeCurve: elements.fadeCurveDrop.value,
                highlightActive: elements.highlightActiveCheck.checked,
                activeCardScale: elements.activeScaleNum.value,
                activeCardOpac: elements.activeOpacNum.value,
                reverseDirection: elements.pathDirection.value === "reverse",
                totalCards: state.previewPathCount,
                compWidth: state.compWidth,
                compHeight: state.compHeight
            });
        }
    }

    function updateUIForMode() {
        var is3D = (state.mode === "3D");

        elements.mode3dBtn.classList.toggle("active", is3D);
        elements.modePathBtn.classList.toggle("active", !is3D);
        elements.mode3dBtn.setAttribute("aria-pressed", is3D ? "true" : "false");
        elements.modePathBtn.setAttribute("aria-pressed", is3D ? "false" : "true");

        elements.controls3d.classList.toggle("hidden", !is3D);
        elements.controlsPath.classList.toggle("hidden", is3D);
        elements.adv3DGrp.classList.toggle("hidden", !is3D);
        elements.advPathGrp.classList.toggle("hidden", is3D);
        elements.syncOrderBtn.classList.toggle("hidden", is3D);
        elements.activeCardSlider.max = is3D ?
            String(Math.max(3, state.preview3DCount - 1)) :
            String(Math.max(1, state.previewPathCount - 1));

        var isEdit = (state.selectedInstanceId !== "new");
        elements.fit3dBtn.classList.toggle("hidden", !isEdit || !is3D);
        elements.accUtilities.classList.toggle("hidden", !isEdit);
        if (!isEdit) closeAccordion(elements.accUtilities);
        if (isEdit) {
            elements.mainActionBtn.textContent = "Update carousel";
        } else {
            elements.mainActionBtn.textContent = "Create carousel";
        }

        updatePreview();
    }

    function updateInstanceSelection(instanceId) {
        if (!instanceId) instanceId = "new";
        var settingsToken = state.requestGate.next("settings");
        state.selectedInstanceId = instanceId;
        var isEdit = (instanceId !== "new");
        state.settingsReady = !isEdit;

        elements.carouselNameInput.disabled = isEdit;
        elements.revOrderCheck.disabled = isEdit;
        elements.pathShape.disabled = isEdit;
        elements.carouselNameGrp.classList.toggle("hidden", isEdit);
        elements.revOrderGrp.classList.toggle("hidden", isEdit);
        elements.modeLockNotice.classList.toggle("hidden", !isEdit);
        elements.layout3dType.disabled = isEdit;
        elements.create3dHint.classList.toggle("hidden", isEdit);
        elements.createPathHint.classList.toggle("hidden", isEdit);

        if (isEdit) {
            var found = null;
            for (var i = 0; i < state.managedCarousels.length; i++) {
                if (state.managedCarousels[i].id === instanceId) {
                    found = state.managedCarousels[i];
                    break;
                }
            }
            if (found) {
                state.mode = found.mode;
                elements.carouselNameInput.value = found.name;
                elements.renameInput.value = found.name;
                showInstanceHealth(found);
                var settingsUsable = found.health === "healthy" ||
                    found.health === "legacy";
                if (settingsUsable) {
                    setStatus("Loading " + found.name + " settings...", false);
                } else {
                    setStatus(
                        found.name + " is " + found.health + ". " +
                            found.healthReason,
                        found.health !== "repairable"
                    );
                }
                if (settingsUsable && found.mode === "3D") {
                    var requestedId = found.id;
                    var settingsArgs = {
                        instanceId: requestedId,
                        expectedCompId: state.activeCompId
                    };
                    csInterface.evalScript(
                        "cepGet3DCarouselSettings(" + JSON.stringify(JSON.stringify(settingsArgs)) + ")",
                        function(result) {
                            if (!state.requestGate.isCurrent("settings", settingsToken) ||
                                    state.selectedInstanceId !== requestedId) return;
                            try {
                                var envelope = parseHostEnvelope(result);
                                if (!displayHostEnvelope(envelope)) return;
                                if (!envelope.data ||
                                        (state.activeCompId && envelope.data.compId !== state.activeCompId)) {
                                    throw new Error("STALE:Composition changed.");
                                }
                                apply3DSettings(envelope.data);
                                state.settingsReady = true;
                                updateActionAvailability();
                                updatePreview();
                            } catch(e) {
                                state.settingsReady = false;
                                updateActionAvailability();
                                setStatus(
                                    "Could not load this carousel's settings. " +
                                        "Update remains disabled; refresh and try again.",
                                    true
                                );
                            }
                        }
                    );
                } else if (settingsUsable) {
                    var requestedPathId = found.id;
                    var pathSettingsToken = settingsToken;
                    var pathSettingsArgs = {
                        instanceId: requestedPathId,
                        expectedCompId: state.activeCompId
                    };
                    csInterface.evalScript(
                        "cepGetPathCarouselSettings(" + JSON.stringify(JSON.stringify(pathSettingsArgs)) + ")",
                        function(result) {
                            if (!state.requestGate.isCurrent("settings", pathSettingsToken) ||
                                    state.selectedInstanceId !== requestedPathId) return;
                            try {
                                var envelope = parseHostEnvelope(result);
                                if (!displayHostEnvelope(envelope)) return;
                                if (!envelope.data ||
                                        (state.activeCompId && envelope.data.compId !== state.activeCompId)) {
                                    throw new Error("STALE:Composition changed.");
                                }
                                applyPathSettings(envelope.data);
                                state.settingsReady = true;
                                updateActionAvailability();
                                updatePreview();
                            } catch(e) {
                                state.settingsReady = false;
                                updateActionAvailability();
                                setStatus(
                                    "Could not load this carousel's settings. " +
                                        "Update remains disabled; refresh and try again.",
                                    true
                                );
                            }
                        }
                    );
                }
            }
        } else {
            elements.carouselNameInput.value = "";
            elements.renameInput.value = "";
            showInstanceHealth(null);
            state.autoFit3D = true;
            setPreview3DCount(creationPreviewCount(state.usable3D));
            setPreviewPathCount(creationPreviewCount(state.usablePath));
            state.pathDepthDirty = false;
            state.modernMotion = true;
            elements.motionRateLabel.textContent = "Loop duration (sec)";
            elements.speedSlider.min = "0.25";
            elements.speedSlider.max = "60";
            if (!state.lastUsedLoaded) {
                setControlPair(elements.speedSlider, elements.speedNum, 8);
            }
            elements.pathDepthSlider.disabled = false;
            elements.pathDepthNum.disabled = false;
            elements.pathDepthHint.classList.add("hidden");
            state.editingCustomPath = false;
            state.editingLegacyPath = false;
            var legacyOption = elements.pathShape.querySelector('option[value="legacy"]');
            if (legacyOption) elements.pathShape.removeChild(legacyOption);
            elements.pathShape.disabled = false;
            var newCustomOption = elements.pathShape.querySelector('option[value="custom"]');
            if (newCustomOption) newCustomOption.disabled = false;
            updatePathShapeFields(false);
        }

        updateUIForMode();
        updateActionAvailability();
    }

    function refreshManagedCarousels(preferredInstanceId) {
        var requestToken = state.requestGate.next("list");
        csInterface.evalScript("cepGetManagedCarousels()", function(result) {
            var list = [];
            try {
                var envelope = parseHostEnvelope(result);
                if (!state.requestGate.isCurrent("list", requestToken)) return;
                if (!displayHostEnvelope(envelope)) return;
                if (!envelope.data ||
                        !(envelope.data.items instanceof Array)) {
                    throw new Error("Invalid list");
                }
                state.activeCompId = envelope.data.compId || "";
                applyCompositionContext(envelope.data);
                list = envelope.data.items;
                if (!(list instanceof Array)) throw new Error("Invalid list");
            } catch(e) {
                setStatus(
                    "Could not read carousel instances from After Effects.",
                    true
                );
                return;
            }
            state.managedCarousels = list;

            // Save previous selection
            var cur = preferredInstanceId || elements.instanceDrop.value ||
                state.selectedInstanceId || "new";

            elements.instanceDrop.innerHTML = "";
            var newOpt = document.createElement("option");
            newOpt.value = "new";
            newOpt.textContent = "Create new carousel";
            elements.instanceDrop.appendChild(newOpt);

            var duplicateNames = {};
            for (var nameIndex = 0; nameIndex < list.length; nameIndex++) {
                var displayName = list[nameIndex].name || "Carousel";
                duplicateNames[displayName] = (duplicateNames[displayName] || 0) + 1;
            }

            for (var i = 0; i < list.length; i++) {
                var item = list[i];
                var opt = document.createElement("option");
                opt.value = item.id;
                var modeName = item.mode === "Path" ? "2D" : "3D";
                opt.textContent = item.name + " (" + modeName +
                    (duplicateNames[item.name] > 1 ?
                        ", layer " + item.layerIndex : "") +
                    (item.health && item.health !== "healthy" ?
                        ", " + item.health : "") + ")";
                elements.instanceDrop.appendChild(opt);
            }

            var nextInstanceId = "new";
            if (cur && cur !== "new") {
                for (var optionIndex = 0;
                        optionIndex < list.length;
                        optionIndex++) {
                    if (list[optionIndex].id === cur) {
                        nextInstanceId = cur;
                        break;
                    }
                }
            }
            elements.instanceDrop.value = nextInstanceId;
            updateInstanceSelection(nextInstanceId);
        });
    }

    function refreshMaskLayers() {
        var requestToken = state.requestGate.next("masks");
        csInterface.evalScript("cepGetMaskLayers()", function(result) {
            var layers = [];
            try {
                var envelope = parseHostEnvelope(result);
                if (!state.requestGate.isCurrent("masks", requestToken)) return;
                if (!displayHostEnvelope(envelope)) return;
                if (!envelope.data ||
                        !(envelope.data.layers instanceof Array)) {
                    throw new Error("Invalid mask list");
                }
                if (state.activeCompId && envelope.data.compId &&
                        envelope.data.compId !== state.activeCompId) return;
                layers = envelope.data.layers;
                if (!(layers instanceof Array)) layers = [];
            } catch(parseError) {
                elements.maskStatus.textContent =
                    "Could not read mask layers from After Effects.";
                elements.maskStatus.style.color = "#f08a98";
                setStatus(
                    "Could not read mask layers from After Effects.",
                    true
                );
                return;
            }
            state.maskLayers = layers;

            elements.customMaskDrop.innerHTML = "";
            var emptyOption = document.createElement("option");
            emptyOption.value = "";
            emptyOption.textContent = "Select a mask layer";
            elements.customMaskDrop.appendChild(emptyOption);
            for (var i = 0; i < layers.length; i++) {
                var opt = document.createElement("option");
                opt.value = String(layers[i].layerIndex) + ":" +
                    String(layers[i].maskIndex);
                opt.textContent = layers[i].layerName + " / " +
                    layers[i].maskName + (layers[i].closed ? "" : " (open)");
                opt.disabled = !layers[i].closed;
                opt.setAttribute("data-layer-index", layers[i].layerIndex);
                opt.setAttribute("data-layer-name", layers[i].layerName);
                opt.setAttribute("data-mask-index", layers[i].maskIndex);
                opt.setAttribute("data-mask-name", layers[i].maskName);
                elements.customMaskDrop.appendChild(opt);
            }

            if (layers.length > 0) {
                elements.maskStatus.textContent = "Found " + layers.length +
                    (layers.length === 1 ? " mask path." : " mask paths.");
                elements.maskStatus.style.color = "#d2d2da";
            } else {
                elements.maskStatus.textContent = "No mask layers found in composition.";
                elements.maskStatus.style.color = "#f08a98";
            }
        });
    }

    function bindEvents() {
        elements.applyPresetBtn.addEventListener("click", function() {
            applyPreset(elements.presetDrop.value);
        });

        // Mode toggle
        elements.mode3dBtn.addEventListener("click", function() {
            if (state.selectedInstanceId !== "new") return;
            state.mode = "3D";
            updateUIForMode();
        });
        elements.modePathBtn.addEventListener("click", function() {
            if (state.selectedInstanceId !== "new") return;
            state.mode = "Path";
            updateUIForMode();
        });

        // Instance dropdown
        elements.instanceDrop.addEventListener("change", function() {
            updateInstanceSelection(elements.instanceDrop.value);
        });

        // 3D Layout type
        elements.layout3dType.addEventListener("change", function() {
            update3DLayoutFields();
            updatePreview();
        });
        elements.ringShape.addEventListener("change", function() {
            update3DLayoutFields();
            updatePreview();
        });
        elements.direction3d.addEventListener("change", updatePreview);

        // Path shape
        elements.pathShape.addEventListener("change", function() {
            updatePathShapeFields(true);
            updatePreview();
        });

        // Checkbox toggles
        elements.autoMoveCheck.addEventListener("change", function() {
            elements.speedGrp.classList.toggle("hidden", !elements.autoMoveCheck.checked);
        });

        elements.focusBlurCheck.addEventListener("change", function() {
            elements.blurStrengthGrp.classList.toggle("hidden", !elements.focusBlurCheck.checked);
            updatePreview();
        });

        elements.highlightActiveCheck.addEventListener("change", function() {
            elements.highlightOptsGrp.classList.toggle("hidden", !elements.highlightActiveCheck.checked);
            updatePreview();
        });

        // Fit an existing 3D rig to its managed cards.
        elements.fit3dBtn.addEventListener("click", function() {
            var spread = (elements.layout3dType.value === "ring" && elements.ringShape.value === "full") ? 360 :
                numericOr(elements.spread3dNum.value, elements.layout3dType.value === "depth" ? 220 : 180);
            var args = {
                instanceId: state.selectedInstanceId,
                expectedCompId: state.activeCompId,
                layout: elements.layout3dType.value,
                spread: spread,
                opening: numericOr(elements.opening3dNum.value, 25),
                padding: numericOr(elements.fitPaddingNum.value, 40)
            };
            runHostAction(
                "cepFit3DLayout(" + JSON.stringify(JSON.stringify(args)) + ")",
                function(envelope, succeeded) {
                    if (!succeeded) return;
                    try {
                        var fit = envelope.data;
                        if (!fit || (state.activeCompId &&
                                fit.compId !== state.activeCompId)) {
                            throw new Error("Composition changed");
                        }
                        setControlPair(elements.radius3dSlider, elements.radius3dNum, fit.size !== undefined ? fit.size : fit.radius);
                        setControlPair(elements.viewDistSlider, elements.viewDistNum, fit.viewDistance);
                        if (state.selectedInstanceId !== "new") {
                            setPreview3DCount(fit.count);
                        }
                        state.autoFit3D = true;
                        setStatus("Fit cards to " + fit.count +
                            (fit.count === 1 ? " layer." : " layers."), false);
                        updatePreview();
                    } catch(e) {
                        setStatus("Could not calculate layout size.", true);
                    }
                }
            );
        });

        elements.refreshMasksBtn.addEventListener("click", refreshMaskLayers);

        // Sliders binding
        bindSyncSlider(elements.spread3dSlider, elements.spread3dNum, updatePreview);
        bindSyncSlider(elements.radius3dSlider, elements.radius3dNum, function() {
            state.autoFit3D = false;
            updatePreview();
        });
        bindSyncSlider(elements.viewDistSlider, elements.viewDistNum, function() {
            state.autoFit3D = false;
            updatePreview();
        });
        bindSyncSlider(elements.blurStrengthSlider, elements.blurStrengthNum, updatePreview);
        bindSyncSlider(elements.tilt3dSlider, elements.tilt3dNum, updatePreview);
        bindSyncSlider(elements.backFade3dSlider, elements.backFade3dNum, updatePreview);
        bindSyncSlider(elements.opening3dSlider, elements.opening3dNum, updatePreview);
        bindSyncSlider(elements.fitPaddingSlider, elements.fitPaddingNum);

        bindSyncSlider(elements.pathWidthSlider, elements.pathWidthNum, updatePreview);
        bindSyncSlider(elements.pathHeightSlider, elements.pathHeightNum, updatePreview);
        bindSyncSlider(
            elements.pathDepthSlider,
            elements.pathDepthNum,
            function() {
                state.pathDepthDirty = true;
                updatePreview();
            }
        );
        bindSyncSlider(elements.startPosSlider, elements.startPosNum, updatePreview);
        bindSyncSlider(elements.followPathDirSlider, elements.followPathDirNum, updatePreview);
        bindSyncSlider(elements.rotationOffsetSlider, elements.rotationOffsetNum, updatePreview);
        bindSyncSlider(elements.activeScaleSlider, elements.activeScaleNum, updatePreview);
        bindSyncSlider(elements.activeOpacSlider, elements.activeOpacNum, updatePreview);

        bindSyncSlider(elements.activeCardSlider, elements.activeCardNum, updatePreview);
        bindSyncSlider(elements.speedSlider, elements.speedNum, updatePreview);

        elements.cardOrientDrop.addEventListener("change", updatePreview);
        elements.pathDirection.addEventListener("change", updatePreview);
        elements.scaleCurveDrop.addEventListener("change", updatePreview);
        elements.fadeCurveDrop.addEventListener("change", updatePreview);

        // Main Action (Create / Update)
        elements.mainActionBtn.addEventListener("click", function() {
            var isEdit = (state.selectedInstanceId !== "new");
            var is3D = (state.mode === "3D");

            if (isEdit && !state.settingsReady) {
                setStatus(
                    "Wait until this carousel's settings load before updating it.",
                    true
                );
                return;
            }

            var opts = {
                mode: state.mode,
                expectedCompId: state.activeCompId,
                instanceName: elements.carouselNameInput.value || (is3D ? "3D Carousel" : "2D Carousel"),
                startIdx: numericOr(elements.activeCardNum.value, 0),
                autoMove: elements.autoMoveCheck.checked,
                revOrder: elements.revOrderCheck.checked
            };
            if (state.modernMotion) {
                opts.loopDuration = numericOr(elements.speedNum.value, 8);
            } else {
                opts.speed = numericOr(elements.speedNum.value, 0);
            }
            if (isEdit) opts.instanceId = state.selectedInstanceId;

            if (is3D) {
                opts.layout = elements.layout3dType.value;
                opts.size = numericOr(elements.radius3dNum.value, 500);
                opts.radius = opts.size;
                opts.spread = (opts.layout === "ring" && elements.ringShape.value === "full") ? 360 : numericOr(elements.spread3dNum.value, opts.layout === "depth" ? 220 : 180);
                opts.tilt = numericOr(elements.tilt3dNum.value, 20);
                opts.backFade = numericOr(elements.backFade3dNum.value, 35);
                opts.opening = numericOr(elements.opening3dNum.value, 25);
                opts.reverseDirection = elements.direction3d.value === "reverse";
                opts.viewDistance = numericOr(elements.viewDistNum.value, 1200);
                opts.cardOrientation = opts.layout === "depth" ? "Face Camera" : elements.cardOrientDrop.value;
                opts.focusBlur = elements.focusBlurCheck.checked;
                opts.blurStrength = numericOr(elements.blurStrengthNum.value, 200);
                opts.padding = numericOr(elements.fitPaddingNum.value, 40);
                opts.autoFit = !isEdit && state.autoFit3D;
            } else {
                if (!(isEdit && state.editingLegacyPath)) {
                    opts.shape = elements.pathShape.value;
                    opts.pathWidth = numericOr(elements.pathWidthNum.value, 600);
                    opts.pathHeight = numericOr(elements.pathHeightNum.value, 350);
                }
                if (!isEdit || state.pathDepthDirty) {
                    opts.depth = clampPercent(elements.pathDepthNum.value, 50);
                }
                var selectedMaskOption = elements.customMaskDrop.options[
                    elements.customMaskDrop.selectedIndex
                ];
                opts.customLayerIndex = selectedMaskOption ? parseInt(
                    selectedMaskOption.getAttribute("data-layer-index"),
                    10
                ) : 0;
                opts.customLayerName = selectedMaskOption ?
                    selectedMaskOption.getAttribute("data-layer-name") || "" : "";
                opts.customMaskIndex = selectedMaskOption ? parseInt(
                    selectedMaskOption.getAttribute("data-mask-index"),
                    10
                ) : 0;
                opts.customMaskName = selectedMaskOption ?
                    selectedMaskOption.getAttribute("data-mask-name") || "" : "";
                opts.startPosDeg = numericOr(elements.startPosNum.value, 0);
                opts.followPathDir = numericOr(elements.followPathDirNum.value, 100);
                opts.rotationOffset = numericOr(elements.rotationOffsetNum.value, 0);
                opts.scaleCurve = parseInt(elements.scaleCurveDrop.value, 10) || 1;
                opts.fadeCurve = parseInt(elements.fadeCurveDrop.value, 10) || 1;
                opts.highlightActive = elements.highlightActiveCheck.checked;
                opts.activeCardScale = numericOr(elements.activeScaleNum.value, 15);
                opts.activeCardOpac = numericOr(elements.activeOpacNum.value, 20);
                opts.reverseDirection = elements.pathDirection.value === "reverse";

                if (!isEdit && opts.shape === "custom" &&
                        !(opts.customLayerIndex > 0)) {
                    setStatus(
                        "Choose a mask layer before creating a custom path.",
                        true
                    );
                    return;
                }
            }

            var funcName = isEdit ? "cepUpdateCarousel" : "cepCreateCarousel";
            runHostAction(funcName + "(" + JSON.stringify(JSON.stringify(opts)) + ")", function(envelope, succeeded) {
                if (succeeded) {
                    saveLastUsed(opts);
                    refreshManagedCarousels(
                        envelope.targetInstanceId || state.selectedInstanceId
                    );
                }
            });
        });

        // Utilities
        elements.selectCtrlBtn.addEventListener("click", function() {
            if (state.selectedInstanceId === "new") {
                setStatus("Select an existing carousel instance first.", true);
                return;
            }
            var opts = {
                instanceId: state.selectedInstanceId,
                expectedCompId: state.activeCompId
            };
            runHostAction(
                "cepSelectController(" +
                    JSON.stringify(JSON.stringify(opts)) + ")"
            );
        });

        elements.repairBtn.addEventListener("click", function() {
            var target = selectedCarousel();
            if (!target || !target.canRepair) {
                setStatus("This carousel has no safe automatic repair.", true);
                return;
            }
            var opts = {
                instanceId: target.id,
                expectedCompId: state.activeCompId
            };
            runHostAction(
                "cepRepairCarousel(" +
                    JSON.stringify(JSON.stringify(opts)) + ")",
                function(envelope, succeeded) {
                    if (succeeded) refreshManagedCarousels(target.id);
                }
            );
        });

        elements.renameBtn.addEventListener("click", function() {
            var target = selectedCarousel();
            var newName = elements.renameInput.value.replace(/^\s+|\s+$/g, "");
            if (!target || !newName) {
                setStatus("Enter a name for the selected carousel.", true);
                return;
            }
            var opts = {
                instanceId: target.id,
                expectedCompId: state.activeCompId,
                name: newName
            };
            runHostAction(
                "cepRenameCarousel(" +
                    JSON.stringify(JSON.stringify(opts)) + ")",
                function(envelope, succeeded) {
                    if (succeeded) refreshManagedCarousels(target.id);
                }
            );
        });

        elements.copyDiagnosticsBtn.addEventListener("click", function() {
            var textArea = document.createElement("textarea");
            textArea.value = state.lastDiagnostics;
            textArea.setAttribute("aria-hidden", "true");
            textArea.style.position = "fixed";
            textArea.style.left = "-10000px";
            document.body.appendChild(textArea);
            textArea.select();
            var copied = false;
            try { copied = document.execCommand("copy"); }
            catch(copyError) { copied = false; }
            document.body.removeChild(textArea);
            setStatus(
                copied ? "Copied AutoCarousel diagnostics." :
                    "Could not copy diagnostics in this CEP runtime.",
                !copied
            );
        });

        elements.syncOrderBtn.addEventListener("click", function() {
            if (state.selectedInstanceId === "new") {
                setStatus("Select an existing 2D carousel first.", true);
                return;
            }
            var opts = {
                instanceId: state.selectedInstanceId,
                expectedCompId: state.activeCompId
            };
            runHostAction(
                "cepSyncLayerStacking(" +
                    JSON.stringify(JSON.stringify(opts)) + ")"
            );
        });

        elements.freezeBtn.addEventListener("click", function() {
            var target = selectedCarousel();
            if (!target) {
                setStatus("Select an existing carousel to freeze.", true);
                return;
            }
            var freezeTarget = window.AutoCarouselPanelState.captureTarget(
                target,
                state.activeCompId
            );
            showModal(
                "Freeze at playhead",
                "Target: " + freezeTarget.name + " (stable target " +
                    freezeTarget.id + "). Keep this carousel's evaluated " +
                    "playhead appearance as static values and remove only its " +
                    "owned live behavior? Properties with existing keys are " +
                    "refused instead of overwritten.",
                function() {
                    var opts = {
                        instanceId: freezeTarget.id,
                        expectedCompId: freezeTarget.compId
                    };
                    runHostAction(
                        "cepFreezeCarousel(" +
                            JSON.stringify(JSON.stringify(opts)) + ")",
                        function(envelope, succeeded) {
                            if (succeeded) refreshManagedCarousels("new");
                        }
                    );
                },
                false
            );
        });

        // Bake Modal
        elements.bakeBtn.addEventListener("click", function() {
            if (state.selectedInstanceId === "new") {
                setStatus("Select an existing carousel to keep.", true);
                return;
            }
            var bakeTarget = window.AutoCarouselPanelState.captureTarget(
                selectedCarousel(),
                state.activeCompId
            );
            showModal(
                "Bake work area",
                "Target: " + bakeTarget.name + " (stable target " +
                    bakeTarget.id + "). Bake the current work area as reduced " +
                    "keyframes or static values, then remove the live controls " +
                    "and generated path. Existing user keys inside the work " +
                    "area stop the operation instead of being overwritten. " +
                    "A baked 3D camera remains as a normal layer.",
                function() {
                    var opts = {
                        instanceId: bakeTarget.id,
                        expectedCompId: bakeTarget.compId
                    };
                    runHostAction("cepBakeCarousel(" + JSON.stringify(JSON.stringify(opts)) + ")", function(res, succeeded) {
                        if (succeeded) refreshManagedCarousels("new");
                    });
                },
                false
            );
        });

        // Remove Modal
        elements.removeBtn.addEventListener("click", function() {
            if (state.selectedInstanceId === "new") {
                setStatus("Select an existing carousel to remove.", true);
                return;
            }
            var removeTarget = window.AutoCarouselPanelState.captureTarget(
                selectedCarousel(),
                state.activeCompId
            );
            showModal(
                "Remove carousel",
                "Target: " + removeTarget.name + " (stable target " +
                    removeTarget.id + "). Remove this live carousel? " +
                    "AutoCarousel will clear only its owned expressions and " +
                    "managed helper layers. The carousel motion will be lost. " +
                    "Use Bake work area first if you want to preserve it.",
                function() {
                    var opts = {
                        instanceId: removeTarget.id,
                        expectedCompId: removeTarget.compId
                    };
                    runHostAction("cepRemoveCarousel(" + JSON.stringify(JSON.stringify(opts)) + ")", function(res, succeeded) {
                        if (succeeded) refreshManagedCarousels("new");
                    });
                },
                true
            );
        });

        // Modal buttons
        elements.modalCancelBtn.addEventListener("click", hideModal);
        elements.modalConfirmBtn.addEventListener("click", function() {
            if (modalCallback) modalCallback();
            hideModal();
        });
        document.addEventListener("keydown", function(event) {
            if (elements.modalOverlay.classList.contains("hidden")) return;
            if (event.key === "Escape" || event.keyCode === 27) {
                hideModal();
                return;
            }
            if (event.key === "Tab" || event.keyCode === 9) {
                if (event.shiftKey && document.activeElement === elements.modalCancelBtn) {
                    event.preventDefault();
                    elements.modalConfirmBtn.focus();
                } else if (!event.shiftKey && document.activeElement === elements.modalConfirmBtn) {
                    event.preventDefault();
                    elements.modalCancelBtn.focus();
                }
            }
        });
    }

    function init() {
        initAccordions();
        labelInputGroups();
        update3DLayoutFields();
        updatePathShapeFields(false);
        restoreLastUsed();
        bindEvents();
        refreshManagedCarousels();
        refreshMaskLayers();

        window.addEventListener("resize", updatePreview);

        var lastSelectionSync = 0;
        function syncActiveSelection() {
            if (state.busy) return;
            var now = new Date().getTime();
            if (now - lastSelectionSync < 500) return;
            lastSelectionSync = now;
            var requestToken = state.requestGate.next("selection");
            csInterface.evalScript("cepGetActiveSelectionInfo()", function(result) {
                var envelope;
                try {
                    envelope = parseHostEnvelope(result);
                } catch(selectionError) {
                    setStatus(transportFailureMessage(selectionError), true);
                    return;
                }
                if (!state.requestGate.isCurrent("selection", requestToken) ||
                        !envelope.ok || !envelope.data) return;
                var selectionInfo = envelope.data;
                applyCompositionContext(selectionInfo);
                if (selectionInfo.compId !== state.activeCompId) {
                    state.requestGate.invalidate("settings");
                    state.activeCompId = selectionInfo.compId || "";
                    state.settingsReady = false;
                    refreshManagedCarousels(selectionInfo.instanceId || "new");
                    refreshMaskLayers();
                    return;
                }
                var selectedId = selectionInfo.instanceId || "";
                if (selectedId && selectedId !== state.selectedInstanceId) {
                    var exists = false;
                    for (var i = 0; i < state.managedCarousels.length; i++) {
                        if (state.managedCarousels[i].id === selectedId) {
                            exists = true;
                            break;
                        }
                    }
                    if (exists) {
                        elements.instanceDrop.value = selectedId;
                        updateInstanceSelection(selectedId);
                    }
                }
            });
        }
        window.addEventListener("focus", syncActiveSelection);
        document.addEventListener("mousedown", syncActiveSelection, true);
    }

    document.addEventListener("DOMContentLoaded", init);
})();
