(function () {
    "use strict";
    // The public version file for the update note. Empty until the public
    // host exists (see PLAN.md open items); then nothing is fetched. Tests
    // point it elsewhere through window.AutoCarouselVersionUrl.
    var VERSION_URL = window.AutoCarouselVersionUrl || "";
    var CURRENT_VERSION = "11.2.0";
    var COLORS = {front: "#e46c4c", odd: "#d6d9de", even: "#8e949c", stroke: "rgba(255,255,255,.45)"};

    var cs = typeof CSInterface !== "undefined" ? new CSInterface() : null;
    var State = window.AutoCarouselPanelState;
    var context = {compId: "", usable3D: 0, usable2D: 0, carousels: []};
    var mode = "3D";
    var shape = "linear";
    var presetIndex = 0;
    var selectedId = "";
    var requestSerial = 0;
    var pendingAction = null;
    var dialogOpener = null;
    var lastRefresh = 0;
    var drag = null;
    // Signatures of what each part of the DOM shows: a refresh rebuilds a
    // part only when its data changed, so a click or an open dropdown is
    // never replaced under the pointer.
    var shown = {context: "", carousels: "", shapes: "", presets: "", cards: ""};

    function byId(id) { return document.getElementById(id); }

    function setStatus(message) {
        var line = byId("statusLine");
        line.textContent = message || "";
        line.hidden = !message;
    }

    // A panel-side failure has the host response's shape
    // ({version, ok, code, summary, data}), so callers never see a partial one.
    function panelFailure(code, summary) {
        return {version: null, ok: false, code: code, summary: summary, data: null};
    }

    function hostCall(name, data, callback) {
        if (!cs) {
            callback(panelFailure("PANEL_NO_HOST", "The After Effects connection is unavailable. Reopen the panel."));
            return;
        }
        cs.evalScript(name + "(" + JSON.stringify(JSON.stringify(data || {})) + ")", function (raw) {
            var result;
            if (!raw || raw === "EvalScript error.") result = panelFailure("HOST_NO_ANSWER", "After Effects did not answer. Reopen the panel.");
            else {
                try { result = JSON.parse(raw); }
                catch (error) { result = panelFailure("HOST_BAD_RESPONSE", "After Effects returned an unreadable response."); }
            }
            callback(result);
        });
    }

    function extensionRoot() {
        try { return cs ? cs.getSystemPath("extension") : ""; } catch (error) { return ""; }
    }

    function presets() {
        return State.presetsFor(window.AutoCarouselPresets, mode, shape);
    }

    function selectedCarousel() {
        return State.derive({carousels: context.carousels, selectedId: selectedId}).carousel || null;
    }

    // ---- Create view ----

    function renderCreate() {
        var view = State.derive({carousels: [], mode: mode, shape: shape, usable: mode === "2D" ? context.usable2D : context.usable3D});
        byId("mode3dBtn").classList.toggle("active", mode === "3D");
        byId("mode2dBtn").classList.toggle("active", mode === "2D");
        byId("mode3dBtn").setAttribute("aria-pressed", String(mode === "3D"));
        byId("mode2dBtn").setAttribute("aria-pressed", String(mode === "2D"));
        var shapeSelect = byId("shapeSelect");
        if (shown.shapes !== mode) {
            shown.shapes = mode;
            shapeSelect.innerHTML = "";
            State.shapesFor(mode).forEach(function (item) {
                var option = document.createElement("option");
                option.value = item.key;
                option.textContent = item.name;
                shapeSelect.appendChild(option);
            });
        }
        shapeSelect.value = shape;
        var presetSelect = byId("presetSelect");
        if (shown.presets !== mode + " " + shape) {
            shown.presets = mode + " " + shape;
            presetSelect.innerHTML = "";
            presets().forEach(function (preset, index) {
                var option = document.createElement("option");
                option.value = String(index);
                option.textContent = preset.name;
                presetSelect.appendChild(option);
            });
        }
        presetIndex = Math.min(presetIndex, presets().length - 1);
        presetSelect.value = String(presetIndex);
        byId("selectedCount").textContent = view.countText;
        window.requestAnimationFrame(function () { renderPreview(view.previewCount); });
    }

    function renderPreview(count) {
        var preset = presets()[presetIndex];
        if (!preset || byId("createState").hidden) return;
        window.AutoCarouselPreview.draw(byId("previewCanvas"), window.AutoCarouselPreview.cards(mode, shape, preset.values, count, preset.transform), COLORS);
    }

    // ---- Manage view ----

    function renderManage(carousel) {
        var view = State.derive({carousels: context.carousels, selectedId: carousel.id});
        byId("orderBtn").hidden = !view.showOrder;
        var linkedHint = byId("linkedHint");
        linkedHint.textContent = view.linkedText;
        linkedHint.hidden = !view.linkedText;
        var signature = JSON.stringify([carousel.id, carousel.cards]);
        if (shown.cards === signature) return;
        shown.cards = signature;
        var list = byId("cardList");
        list.innerHTML = "";
        carousel.cards.forEach(function (card, index) {
            var item = document.createElement("li");
            item.className = "card-row";
            item.setAttribute("data-index", String(index));
            var handle = document.createElement("button");
            handle.type = "button";
            handle.className = "handle";
            handle.textContent = "≡";
            handle.title = "Drag, or press Up or Down arrow, to change the carousel order";
            handle.setAttribute("aria-label", "Move " + card.name + " (drag, or press Up or Down arrow)");
            var number = document.createElement("span");
            number.className = "card-number";
            number.textContent = String(index);
            number.title = "Front Card value that brings this card to the front";
            var name = document.createElement("button");
            name.type = "button";
            name.className = "card-name";
            name.textContent = card.name;
            name.title = "Select this layer";
            var release = document.createElement("button");
            release.type = "button";
            release.className = "release";
            release.textContent = "×";
            release.title = "Release this card";
            release.setAttribute("aria-label", "Release " + card.name);
            handle.addEventListener("mousedown", function (event) { beginDrag(event, index); });
            handle.addEventListener("keydown", function (event) {
                if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                event.preventDefault();
                commitOrder(index, index + (event.key === "ArrowUp" ? -1 : 1), true);
            });
            name.addEventListener("click", function () {
                mutate("cepSelectCard", {id: carousel.id, layerId: card.layerId}, false);
            });
            release.addEventListener("click", function () {
                mutate("cepReleaseCard", {id: carousel.id, layerId: card.layerId}, true);
            });
            item.appendChild(handle);
            item.appendChild(number);
            item.appendChild(name);
            item.appendChild(release);
            list.appendChild(item);
        });
    }

    function beginDrag(event, index) {
        if (event.button !== 0) return;
        event.preventDefault();
        var rows = byId("cardList").children;
        drag = {from: index, to: index, rows: rows};
        rows[index].classList.add("dragging");
        document.body.classList.add("is-dragging");
        document.addEventListener("mousemove", moveDrag);
        document.addEventListener("mouseup", endDrag);
    }

    function moveDrag(event) {
        if (!drag) return;
        var target = drag.rows.length - 1;
        for (var i = 0; i < drag.rows.length; i++) {
            var box = drag.rows[i].getBoundingClientRect();
            if (event.clientY < box.top + box.height / 2) { target = i; break; }
        }
        if (target > drag.from) target--;
        drag.to = target;
        for (var j = 0; j < drag.rows.length; j++) drag.rows[j].classList.toggle("drop-before", j === (target >= drag.from ? target + 1 : target) && target !== drag.from);
    }

    function endDrag() {
        document.removeEventListener("mousemove", moveDrag);
        document.removeEventListener("mouseup", endDrag);
        document.body.classList.remove("is-dragging");
        var finished = drag;
        drag = null;
        for (var i = 0; i < finished.rows.length; i++) finished.rows[i].classList.remove("dragging", "drop-before");
        if (finished.to !== finished.from) commitOrder(finished.from, finished.to, false);
    }

    function commitOrder(from, to, keepFocus) {
        var carousel = selectedCarousel();
        if (!carousel || to < 0 || to >= carousel.cards.length || to === from) return;
        var ordered = State.moveItem(carousel.cards, from, to);
        mutate("cepReorderCards", {id: carousel.id, layerIds: ordered.map(function (card) { return card.layerId; })}, true, function () {
            if (!keepFocus) return;
            var handles = byId("cardList").querySelectorAll(".handle");
            if (handles[to]) handles[to].focus();
        });
    }

    // ---- Shared ----

    function render() {
        var carousel = selectedCarousel();
        byId("createState").hidden = !!carousel;
        byId("manageState").hidden = !carousel;
        if (carousel) renderManage(carousel);
        else renderCreate();
    }

    function populateCarousels() {
        var select = byId("carouselSelect");
        var found = false;
        context.carousels.forEach(function (carousel) { if (carousel.id === selectedId) found = true; });
        if (!found) selectedId = "";
        var signature = JSON.stringify(context.carousels.map(function (carousel) { return [carousel.id, carousel.name]; }));
        if (shown.carousels !== signature) {
            shown.carousels = signature;
            while (select.options.length > 1) select.remove(1);
            context.carousels.forEach(function (carousel) {
                var option = document.createElement("option");
                option.value = carousel.id;
                option.textContent = carousel.name;
                select.appendChild(option);
            });
        }
        if (select.value !== selectedId) select.value = selectedId;
    }

    // keepMessage: the refresh follows an action whose message stays.
    function refresh(done, keepMessage) {
        var serial = ++requestSerial;
        hostCall("cepGetContext", {}, function (result) {
            if (serial !== requestSerial) return;
            if (!result.ok) { setStatus(result.summary); return; }
            // A message describes the context it was made in; it clears when
            // the comp, the usable selection, or the rigs change.
            var signature = JSON.stringify([result.data.compId, result.data.usable2D, result.data.usable3D, result.data.carousels.length]);
            if (!keepMessage && (result.summary || signature !== shown.context)) setStatus(result.summary);
            shown.context = signature;
            context = result.data;
            populateCarousels();
            if (!drag) render();
            if (done) done();
        });
    }

    // Runs a host action; the host revalidates everything and reports.
    function mutate(endpoint, payload, refreshAfter, done) {
        payload.expectedCompId = context.compId;
        hostCall(endpoint, payload, function (result) {
            setStatus(result.summary);
            if (result.ok && result.data && result.data.id && endpoint === "cepCreateCarousel") selectedId = result.data.id;
            if (refreshAfter || endpoint === "cepCreateCarousel") refresh(done, true);
            else if (done) done();
        });
    }

    // The dialog is modal: the panel behind it can neither be tabbed to nor clicked.
    function setBackgroundInert(on) {
        var shell = document.querySelector(".app-shell");
        if (!shell) return;
        if (on) { shell.setAttribute("inert", ""); shell.setAttribute("aria-hidden", "true"); }
        else { shell.removeAttribute("inert"); shell.removeAttribute("aria-hidden"); }
    }

    function openDialog(kind, opener) {
        var carousel = selectedCarousel();
        if (!carousel) return;
        pendingAction = {kind: kind, id: carousel.id, name: carousel.name, compId: context.compId};
        dialogOpener = opener;
        byId("dialogTitle").textContent = kind === "bake" ? "Bake" : "Remove";
        byId("dialogTarget").textContent = carousel.name;
        byId("bakeChoices").hidden = kind !== "bake";
        byId("removeChoice").hidden = kind === "bake";
        byId("dialogOverlay").hidden = false;
        setBackgroundInert(true);
        byId("cancelBtn").focus();
    }

    function closeDialog() {
        byId("dialogOverlay").hidden = true;
        setBackgroundInert(false);
        pendingAction = null;
        if (dialogOpener) dialogOpener.focus();
        dialogOpener = null;
    }

    function runPending(endpoint, extra) {
        if (!pendingAction) return;
        var captured = pendingAction;
        closeDialog();
        var payload = {id: captured.id, expectedCompId: captured.compId};
        for (var key in extra || {}) payload[key] = extra[key];
        hostCall(endpoint, payload, function (result) {
            setStatus(result.summary);
            if (result.ok) selectedId = "";
            refresh(null, true);
        });
    }

    function checkForUpdate() {
        if (!VERSION_URL || typeof fetch !== "function") return;
        fetch(VERSION_URL, {cache: "no-store", credentials: "omit"}).then(function (response) {
            return response.ok ? response.json() : null;
        }).then(function (file) {
            var link = State.updateLink(CURRENT_VERSION, file);
            if (!link) return;
            byId("updateLink").setAttribute("data-url", link);
            byId("updateNote").hidden = false;
        }).catch(function () {});
    }

    byId("carouselSelect").addEventListener("change", function () {
        selectedId = this.value;
        setStatus("");
        render();
        var carousel = selectedCarousel();
        if (carousel) mutate("cepSelectController", {id: selectedId}, false, function () {
            if (!carousel.healthy) setStatus("This carousel was changed by hand. Remove still works; other actions will be refused.");
        });
    });
    byId("mode3dBtn").addEventListener("click", function () { mode = "3D"; if (State.shapesFor("3D").every(function (s) { return s.key !== shape; })) shape = "linear"; presetIndex = 0; render(); });
    byId("mode2dBtn").addEventListener("click", function () { mode = "2D"; if (shape === "sphere") shape = "linear"; presetIndex = 0; render(); });
    byId("shapeSelect").addEventListener("change", function () { shape = this.value; presetIndex = 0; render(); });
    byId("presetSelect").addEventListener("change", function () { presetIndex = Number(this.value) || 0; render(); });
    byId("createBtn").addEventListener("click", function () {
        var preset = presets()[presetIndex];
        mutate("cepCreateCarousel", {mode: mode, shape: shape, values: preset ? preset.values : {}, transform: preset ? preset.transform : undefined, extensionRoot: extensionRoot()}, true);
    });
    byId("orderBtn").addEventListener("click", function () { mutate("cepOrderCarousel", {id: selectedId}, true); });
    byId("bakeBtn").addEventListener("click", function () { openDialog("bake", this); });
    byId("removeBtn").addEventListener("click", function () { openDialog("remove", this); });
    byId("addCardsBtn").addEventListener("click", function () { mutate("cepAddCards", {id: selectedId}, true); });
    byId("frameBtn").addEventListener("click", function () { runPending("cepBakeCarousel", {kind: "frame"}); });
    byId("workAreaBtn").addEventListener("click", function () { runPending("cepBakeCarousel", {kind: "workArea"}); });
    byId("confirmRemoveBtn").addEventListener("click", function () { runPending("cepRemoveCarousel"); });
    byId("cancelBtn").addEventListener("click", closeDialog);
    byId("updateLink").addEventListener("click", function (event) {
        event.preventDefault();
        var url = this.getAttribute("data-url");
        if (!url) return;
        if (cs && cs.openURLInDefaultBrowser) cs.openURLInDefaultBrowser(url);
        else window.open(url, "_blank", "noopener");
    });
    document.addEventListener("keydown", function (event) { if (event.key === "Escape" && !byId("dialogOverlay").hidden) closeDialog(); });
    // Refresh on any click (capture phase, at most once a second), never
    // while a dialog is open or a card is being dragged.
    document.addEventListener("mousedown", function () {
        var now = Date.now();
        if (byId("dialogOverlay").hidden && !drag && now - lastRefresh > 1000) { lastRefresh = now; refresh(); }
    }, true);
    window.addEventListener("resize", function () { if (!selectedCarousel()) renderCreate(); });
    render();
    refresh();
    checkForUpdate();
}());
