(function () {
    "use strict";
    var cs = typeof CSInterface !== "undefined" ? new CSInterface() : null;
    var context = {compId: "", usable3D: 0, usable2D: 0, carousels: []};
    var mode = "3D";
    var selectedId = "";
    var requestSerial = 0;
    var pendingAction = null;
    var dialogOpener = null;
    var lastRefresh = 0;

    function byId(id) { return document.getElementById(id); }
    function number(id, fallback) {
        var value = Number(byId(id).value);
        return isFinite(value) ? value : fallback;
    }
    function clampInputValue(input, value) {
        var minimum = input.min === "" ? -Infinity : Number(input.min);
        var maximum = input.max === "" ? Infinity : Number(input.max);
        return Math.max(minimum, Math.min(maximum, value));
    }
    function inputPrecision(input) {
        var values = [input.step, input.getAttribute("data-scrub-step")];
        var precision = 0;
        for (var i = 0; i < values.length; i++) {
            var text = String(values[i] || "");
            var dot = text.indexOf(".");
            var places = dot === -1 ? 0 : text.length - dot - 1;
            if (i === 1) places += 1;
            precision = Math.max(precision, places);
        }
        return precision;
    }
    function setInputValue(input, value) {
        var precision = inputPrecision(input);
        var formatted = clampInputValue(input, value).toFixed(precision);
        if (precision) formatted = formatted.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
        input.value = formatted;
        renderPreview();
    }
    function adjustmentMultiplier(event) {
        if (event.altKey) return 0.1;
        if (event.shiftKey) return 10;
        return 1;
    }
    function primaryMouseButton(event) {
        if (typeof event.which === "number" && event.which !== 0) return event.which === 1;
        return typeof event.button !== "number" || event.button === 0;
    }
    function mouseX(event) {
        return typeof event.screenX === "number" ? event.screenX : event.clientX;
    }
    function beginScrub(event, input) {
        if (!primaryMouseButton(event)) return;
        event.preventDefault();
        var lastX = mouseX(event);
        var startX = lastX;
        var currentValue = Number(input.value);
        if (!isFinite(currentValue)) currentValue = Number(input.getAttribute("data-default")) || 0;
        var moved = false;
        input.classList.add("scrubbing");
        document.body.classList.add("is-scrubbing");
        function move(moveEvent) {
            var nextX = mouseX(moveEvent);
            if (!moved && Math.abs(nextX - startX) < 2) return;
            var delta = nextX - lastX;
            if (delta === 0) return;
            moved = true;
            lastX = nextX;
            currentValue = clampInputValue(input, currentValue + delta * Number(input.getAttribute("data-scrub-step")) * adjustmentMultiplier(moveEvent));
            setInputValue(input, currentValue);
        }
        function finish() {
            document.removeEventListener("mousemove", move);
            document.removeEventListener("mouseup", finish);
            window.removeEventListener("blur", finish);
            input.classList.remove("scrubbing");
            document.body.classList.remove("is-scrubbing");
            if (!moved) {
                input.focus();
                try { input.select(); } catch (selectionError) {}
            }
        }
        document.addEventListener("mousemove", move);
        document.addEventListener("mouseup", finish);
        window.addEventListener("blur", finish);
    }
    function setupScrubbableFields() {
        var scrubbers = document.querySelectorAll("input[data-scrub-step]");
        for (var i = 0; i < scrubbers.length; i++) {
            (function (input) {
                var label = input.parentNode.querySelector("label");
                label.addEventListener("mousedown", function (event) {
                    beginScrub(event, input);
                });
                input.addEventListener("mousedown", function (event) { beginScrub(event, input); });
                label.addEventListener("dblclick", function (event) {
                    event.preventDefault();
                    setInputValue(input, Number(input.getAttribute("data-default")) || 0);
                });
                input.addEventListener("keydown", function (event) {
                    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                    event.preventDefault();
                    var value = Number(input.value);
                    if (!isFinite(value)) value = Number(input.getAttribute("data-default")) || 0;
                    var direction = event.key === "ArrowUp" ? 1 : -1;
                    setInputValue(input, value + direction * Number(input.step || 1) * adjustmentMultiplier(event));
                });
            }(scrubbers[i]));
        }
    }
    function selectedCarousel() {
        for (var i = 0; i < context.carousels.length; i++) if (context.carousels[i].id === selectedId) return context.carousels[i];
        return null;
    }
    function hostCall(name, data, callback) {
        if (!cs) {
            callback({ok: false, summary: "The CEP bridge is unavailable."});
            return;
        }
        var payload = JSON.stringify(data || {});
        cs.evalScript(name + "(" + JSON.stringify(payload) + ")", function (raw) {
            var result;
            try { result = JSON.parse(raw); }
            catch (error) { result = {ok: false, summary: "After Effects returned an unreadable response."}; }
            callback(result);
        });
    }
    function setStatus(message) { byId("statusLine").textContent = message; }
    function createFields() {
        var layout = byId("layoutSelect").value;
        return window.AutoCarouselPanelState.derive({
            selectedId: selectedId,
            mode: mode,
            layout: layout,
            usableCount: mode === "2D" ? context.usable2D : context.usable3D
        }).fields;
    }
    function renderFields() {
        var visible = createFields();
        var fields = document.querySelectorAll("[data-field]");
        for (var i = 0; i < fields.length; i++) fields[i].hidden = visible.indexOf(fields[i].getAttribute("data-field")) === -1;
    }
    function renderPreview() {
        var canvas = byId("previewCanvas");
        var bounds = canvas.getBoundingClientRect();
        var scale = window.devicePixelRatio || 1;
        canvas.width = Math.max(1, Math.round(bounds.width * scale));
        canvas.height = Math.max(1, Math.round(bounds.height * scale));
        var draw = canvas.getContext("2d");
        draw.setTransform(scale, 0, 0, scale, 0, 0);
        var width = bounds.width;
        var height = bounds.height;
        draw.clearRect(0, 0, width, height);
        var count = Math.max(4, Math.min(12, mode === "2D" ? context.usable2D : context.usable3D));
        var cards = [];
        var i;
        if (mode === "2D") {
            var twoD = {width: number("widthInput", 800), height: number("heightInput", 400), depth: number("depthInput", 50), focus: number("focusInput", 35), align: byId("alignInput").checked, offset: number("offsetInput", 0)};
            for (i = 0; i < count; i++) {
                var ellipseCard = window.PathCarouselPreview.cardFor(i, count, 0, twoD);
                cards.push({sourceIndex: i, x: ellipseCard.x, y: ellipseCard.y, z: ellipseCard.y, scale: ellipseCard.scale, opacity: ellipseCard.opacity, angle: (twoD.align ? ellipseCard.angle : 0) + twoD.offset * Math.PI / 180});
            }
        } else {
            var layout = byId("layoutSelect").value;
            var threeD = {radius: number("radiusInput", 500), arc: number("arcInput", 360), tiltX: number("tiltXInput", 0), tiltY: number("tiltYInput", 0), length: number("lengthInput", 1400), width: number("widthInput", 600)};
            for (i = 0; i < count; i++) {
                var point = window.Carousel3DPreview.pointFor(layout, i, count, 0, threeD);
                cards.push({sourceIndex: i, x: point.x, y: point.y, z: point.z, scale: 1, opacity: 1, angle: 0});
            }
        }
        cards.sort(function (a, b) { return a.z - b.z; });
        var maxX = 1;
        var maxY = 1;
        for (i = 0; i < cards.length; i++) {
            maxX = Math.max(maxX, Math.abs(cards[i].x));
            maxY = Math.max(maxY, Math.abs(cards[i].y));
        }
        var fit = Math.min(width * .37 / maxX, height * .32 / maxY);
        if (mode === "3D" && layout !== "depth") fit *= window.Carousel3DPreview.displayScaleForRadius(threeD.radius);
        for (i = 0; i < cards.length; i++) {
            var perspective = mode === "3D" ? Math.max(.58, Math.min(1.15, 1 - cards[i].z / Math.max(1, maxX) * .22)) : cards[i].scale;
            var cardW = 38 * perspective;
            var cardH = 50 * perspective;
            var x = width / 2 + cards[i].x * fit;
            var y = height / 2 + cards[i].y * fit;
            draw.globalAlpha = cards[i].opacity;
            draw.fillStyle = cards[i].sourceIndex % 2 ? "#e46c4c" : "#d6d9de";
            draw.strokeStyle = "rgba(255,255,255,.45)";
            draw.lineWidth = 1;
            draw.save();
            draw.translate(x, y);
            draw.rotate(cards[i].angle || 0);
            draw.beginPath();
            if (draw.roundRect) draw.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, 4);
            else draw.rect(-cardW / 2, -cardH / 2, cardW, cardH);
            draw.fill();
            draw.stroke();
            draw.restore();
        }
        draw.globalAlpha = 1;
    }
    function render() {
        var carousel = selectedCarousel();
        var manage = !!carousel;
        byId("createState").hidden = manage;
        byId("manageState").hidden = !manage;
        if (manage) {
            byId("manageName").textContent = carousel.name;
            byId("manageStatus").textContent = carousel.healthy ? "Ready" : "This rig cannot be changed safely.";
            byId("orderBtn").hidden = carousel.mode !== "2D" || !carousel.healthy;
            byId("selectBtn").disabled = false;
            byId("bakeBtn").disabled = !carousel.healthy;
            byId("removeBtn").disabled = !carousel.healthy;
        } else {
            byId("layoutGroup").hidden = mode === "2D";
            byId("mode3dBtn").classList.toggle("active", mode === "3D");
            byId("mode2dBtn").classList.toggle("active", mode === "2D");
            byId("mode3dBtn").setAttribute("aria-pressed", mode === "3D" ? "true" : "false");
            byId("mode2dBtn").setAttribute("aria-pressed", mode === "2D" ? "true" : "false");
            var usable = mode === "2D" ? context.usable2D : context.usable3D;
            byId("selectedCount").textContent = usable + " usable card" + (usable === 1 ? "" : "s");
            byId("mainActionBtn").disabled = usable < 4 || !context.compId;
            renderFields();
            window.requestAnimationFrame(renderPreview);
        }
    }
    function populateCarousels(preferredId) {
        var select = byId("carouselSelect");
        var nextId = preferredId !== undefined ? preferredId : selectedId;
        while (select.options.length > 1) select.remove(1);
        for (var i = 0; i < context.carousels.length; i++) {
            var carousel = context.carousels[i];
            var option = document.createElement("option");
            option.value = carousel.id;
            option.textContent = carousel.name;
            select.appendChild(option);
        }
        selectedId = "";
        for (var j = 0; j < context.carousels.length; j++) if (context.carousels[j].id === nextId) selectedId = nextId;
        select.value = selectedId;
    }
    function refresh(preferredId) {
        var serial = ++requestSerial;
        hostCall("cepGetContext", {}, function (result) {
            if (serial !== requestSerial) return;
            if (!result.ok) { setStatus(result.summary); return; }
            context = result.data;
            populateCarousels(preferredId);
            setStatus(result.summary);
            render();
        });
    }
    function createOptions() {
        var layout = byId("layoutSelect").value;
        return {
            expectedCompId: context.compId,
            mode: mode,
            layout: layout,
            radius: number("radiusInput", 500),
            arc: number("arcInput", 360),
            tiltX: number("tiltXInput", 0),
            tiltY: number("tiltYInput", 0),
            length: number("lengthInput", 1400),
            width: number("widthInput", 800),
            height: number("heightInput", 400),
            depth: number("depthInput", 50),
            align: byId("alignInput").checked,
            offset: number("offsetInput", 0),
            focus: number("focusInput", 35)
        };
    }
    function mutate(endpoint, payload, done) {
        setStatus("Working…");
        hostCall(endpoint, payload, function (result) {
            setStatus(result.summary);
            if (result.ok) refresh(done ? done(result) : selectedId);
        });
    }
    function openDialog(kind, opener) {
        var carousel = selectedCarousel();
        if (!carousel || !carousel.healthy) return;
        pendingAction = {kind: kind, id: carousel.id, name: carousel.name, compId: context.compId};
        dialogOpener = opener;
        byId("dialogTitle").textContent = kind === "bake" ? "Bake" : "Remove";
        byId("dialogTarget").textContent = carousel.name;
        byId("bakeChoices").hidden = kind !== "bake";
        byId("removeChoice").hidden = kind === "bake";
        byId("dialogOverlay").hidden = false;
        byId("cancelBtn").focus();
    }
    function closeDialog() {
        byId("dialogOverlay").hidden = true;
        pendingAction = null;
        if (dialogOpener) dialogOpener.focus();
        dialogOpener = null;
    }
    function runPending(endpoint, extra) {
        if (!pendingAction) return;
        var captured = pendingAction;
        closeDialog();
        var payload = {id: captured.id, expectedCompId: captured.compId};
        if (extra) for (var key in extra) payload[key] = extra[key];
        mutate(endpoint, payload, function () { return ""; });
    }

    byId("carouselSelect").addEventListener("change", function () { selectedId = this.value; render(); });
    byId("mode3dBtn").addEventListener("click", function () { mode = "3D"; render(); });
    byId("mode2dBtn").addEventListener("click", function () { mode = "2D"; render(); });
    byId("layoutSelect").addEventListener("change", render);
    var inputs = document.querySelectorAll(".fields input");
    for (var i = 0; i < inputs.length; i++) {
        inputs[i].addEventListener("input", renderPreview);
        inputs[i].addEventListener("change", renderPreview);
    }
    byId("mainActionBtn").addEventListener("click", function () {
        mutate("cepCreateCarousel", createOptions(), function (result) { return result.data.id; });
    });
    byId("selectBtn").addEventListener("click", function () { mutate("cepSelectController", {id: selectedId, expectedCompId: context.compId}); });
    byId("orderBtn").addEventListener("click", function () { mutate("cepOrderCarousel", {id: selectedId, expectedCompId: context.compId}); });
    byId("bakeBtn").addEventListener("click", function () { openDialog("bake", this); });
    byId("removeBtn").addEventListener("click", function () { openDialog("remove", this); });
    byId("frameBtn").addEventListener("click", function () { runPending("cepBakeCarousel", {kind: "frame"}); });
    byId("workAreaBtn").addEventListener("click", function () { runPending("cepBakeCarousel", {kind: "workArea"}); });
    byId("confirmRemoveBtn").addEventListener("click", function () { runPending("cepRemoveCarousel"); });
    byId("cancelBtn").addEventListener("click", closeDialog);
    document.addEventListener("keydown", function (event) { if (event.key === "Escape" && !byId("dialogOverlay").hidden) closeDialog(); });
    document.addEventListener("mousedown", function () {
        var now = Date.now();
        if (byId("dialogOverlay").hidden && now - lastRefresh > 1000) { lastRefresh = now; refresh(); }
    }, true);
    window.addEventListener("resize", function () { if (!selectedId) renderPreview(); });
    setupScrubbableFields();
    refresh();
}());
