(function () {
    const TOGGLES = {
        "setting-carousel-toggle": ["vyla_carousel_enabled", true],
        "setting-home-feeds-toggle": ["vyla_show_home_feeds", true],
        "setting-banner-view-toggle": ["vyla_banner_view", true],
        "setting-hide-history-toggle": ["vyla_hide_continue_watching", false],
        "setting-details-modal-toggle": ["vyla_show_details_modal", true],
        "setting-text-titles-toggle": ["vyla_text_titles", false],
        "setting-opendyslexic": ["vyla_opendyslexic", false],
        "setting-reduced-motion-toggle": ["vyla_reduced_motion", false],
        "setting-dynamic-coloring-toggle": ["vyla_dynamic_coloring", true],
        "setting-trailer-toggle": ["vylaTrailerBackground", false],
        "setting-low-quality-toggle": ["vyla_low_quality_images", false]
    };
    const VIEW_TITLES = {
        "tab-general": "General",
        "tab-appearance": "Appearance",
        "tab-playback": "Playback",
        "tab-advanced": "Advanced"
    };

    let exportLockedUntil = 0;
    let cacheBusy = false;

    const get = (key, fallback) => (window.auth ? window.auth.getSetting(key, fallback) : fallback);

    const notify = (message, type) => {
        if (typeof window.showNotification === "function") window.showNotification(message, type);
    };

    function populatePlayerSources() {
        const select = document.getElementById("setting-player-source");
        if (!select) return;
        const sources = window.PLAYER_SOURCES_CONFIG || [];
        const signature = sources.map(s => s.id).join("|");
        if (select.dataset.signature === signature) return;
        select.innerHTML = "";
        sources.forEach(source => {
            const option = document.createElement("option");
            option.value = source.id;
            option.textContent = source.name || source.id;
            select.appendChild(option);
        });
        select.dataset.signature = signature;
    }

    function currentSourceId() {
        const saved = String(get("vylaPlayerSource", "") || "").toLowerCase();
        const sources = window.PLAYER_SOURCES_CONFIG || [];
        const match = sources.find(s => s.id.toLowerCase() === saved) || sources.find(s => s.id === "vylaapi") || sources[0];
        return match ? match.id : "";
    }

    function currentSourceOnly() {
        const saved = String(get("vyla_player_source_only", "") || "").trim();
        const cnoOnly = get("vyla_cno_only", false);
        return saved || (cnoOnly === true || cnoOnly === "true" ? "cno" : "");
    }

    let sourceOnlyOptionsPromise = null;

    function populateSourceOnlyOptions() {
        const select = document.getElementById("setting-source-only-select");
        if (!select) return;
        if (select.dataset.sourcesLoaded === "true") {
            select.value = currentSourceOnly();
            return;
        }
        if (select.dataset.sourcesLoading !== "true") {
            select.dataset.sourcesLoading = "true";
            select.value = currentSourceOnly();
        } else {
            return;
        }

        const playerBaseUrl = window.ASCIDA_CONFIG && window.ASCIDA_CONFIG.playerBaseUrl;
        if (!playerBaseUrl) {
            select.dataset.sourcesLoading = "false";
            console.error("Player base URL is missing from runtime configuration.");
            notify("Could not load playback sources.", "error");
            return;
        }

        if (!sourceOnlyOptionsPromise) {
            sourceOnlyOptionsPromise = fetch(new URL("/api/sources", playerBaseUrl), { cache: "no-store" })
                .then(response => {
                    if (!response.ok) throw new Error(`Source list request failed (${response.status})`);
                    return response.json();
                })
                .then(data => {
                    if (!Array.isArray(data.sources)) throw new Error("Source list response is invalid");
                    return data.sources.filter(source => source && typeof source.key === "string" && source.key);
                })
                .catch(error => {
                    sourceOnlyOptionsPromise = null;
                    throw error;
                });
        }

        sourceOnlyOptionsPromise.then(sources => {
            const selectedSource = currentSourceOnly();
            select.replaceChildren(new Option("Automatic (CNO first)", ""));
            sources.forEach(source => {
                select.appendChild(new Option(source.label || source.key, source.key));
            });
            select.dataset.sourcesLoaded = "true";
            select.dataset.sourcesLoading = "false";
            if (selectedSource && sources.some(source => source.key === selectedSource)) {
                select.value = selectedSource;
            } else {
                if (selectedSource) {
                    select.appendChild(new Option(`${selectedSource} (unavailable)`, selectedSource));
                    select.value = selectedSource;
                    notify("The saved source is unavailable. Choose Automatic to resume source discovery.", "error");
                } else {
                    select.value = "";
                }
            }
        }).catch(error => {
            select.dataset.sourcesLoading = "false";
            console.error("Could not load playback source options.", error);
            notify("Could not load playback sources. Reopen Settings to retry.", "error");
        });
    }

    function sync() {
        if (!window.auth) return;
        populatePlayerSources();
        populateSourceOnlyOptions();

        Object.keys(TOGGLES).forEach(id => {
            const el = document.getElementById(id);
            if (el) el.checked = !!get(TOGGLES[id][0], TOGGLES[id][1]);
        });

        const navSelect = document.getElementById("setting-nav-position-select");
        if (navSelect) {
            const pos = get("vyla_nav_position", "top");
            navSelect.value = pos === "bottom" || pos === true || pos === "true" ? "bottom" : "top";
        }

        const fontRange = document.getElementById("setting-font-size");
        const fontValue = document.getElementById("setting-font-size-val");
        if (fontRange) {
            const size = parseFloat(get("vyla_font_size", 14.5));
            const safe = Number.isFinite(size) ? size : 14.5;
            fontRange.value = String(safe);
            if (fontValue) fontValue.textContent = String(safe);
            updateGlassSliderVisual(fontRange);
        }

        const regionSelect = document.getElementById("setting-region-select");
        if (regionSelect) regionSelect.value = typeof getUserRegion === "function" ? getUserRegion() : "US";

        const sourceSelect = document.getElementById("setting-player-source");
        if (sourceSelect) sourceSelect.value = currentSourceId();
        const sourceOnlySelect = document.getElementById("setting-source-only-select");
        if (sourceOnlySelect) sourceOnlySelect.value = currentSourceOnly();

        const theme = get("vyla_theme", "default") || "default";
        document.querySelectorAll("#settings-overlay .theme-option").forEach(btn => {
            const active = btn.dataset.theme === theme;
            btn.classList.toggle("active", active);
            btn.setAttribute("aria-pressed", active ? "true" : "false");
        });
    }

    function showView(id) {
        const overlay = document.getElementById("settings-overlay");
        const target = document.getElementById(id);
        if (!overlay || !target) return;
        overlay.querySelectorAll(".settings-view").forEach(view => view.classList.toggle("active", view === target));
        const isMain = id === "settings-main-view";
        const backBtn = document.getElementById("settings-back-btn");
        if (backBtn) backBtn.classList.toggle("hidden", isMain);
        const title = document.getElementById("settings-title");
        if (title) title.textContent = isMain ? "Settings" : VIEW_TITLES[id] || "Settings";
        const scroller = overlay.querySelector(".details-overlay-scroll-container");
        if (scroller) scroller.scrollTop = 0;
        sync();
    }

    function exportUserData() {
        const now = Date.now();
        if (now < exportLockedUntil) return;
        exportLockedUntil = now + 1500;
        const user = window.auth && window.auth.currentUser;
        if (!user) return;
        const payload = {
            app: "Ascida",
            exportedAt: new Date().toISOString(),
            username: user.isGuest ? "Guest" : user.username,
            settings: user.settings || {},
            favorites: user.favorites || [],
            watchLater: user.watchLater || [],
            watchProgress: user.watchProgress || {}
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `vyla-data-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        notify("Your data has been exported.", "success");
    }

    async function confirmAction(options) {
        if (window.auth && typeof window.auth.showCustomConfirm === "function") {
            try {
                return await window.auth.showCustomConfirm(options);
            } catch (e) { }
        }
        return window.confirm(options.message);
    }

    async function clearAppCache() {
        if (cacheBusy) return;
        cacheBusy = true;
        try {
            const confirmed = await confirmAction({
                title: "Clear Cache",
                message: "This removes cached listings and images. Your account, settings, favorites and history are not affected.",
                okText: "Clear",
                cancelText: "Cancel",
                isDestructive: true
            });
            if (!confirmed) return;
            const prefixes = ["tmdb_", "supabase_cache_", "local_cache_", "vyla_cache_"];
            [localStorage, sessionStorage].forEach(storage => {
                const keys = [];
                for (let i = 0; i < storage.length; i++) {
                    const key = storage.key(i);
                    if (key && prefixes.some(prefix => key.startsWith(prefix))) keys.push(key);
                }
                keys.forEach(key => storage.removeItem(key));
            });
            if ("caches" in window) {
                const names = await caches.keys();
                await Promise.all(names.map(name => caches.delete(name)));
            }
            notify("Cache cleared.", "success");
        } catch (e) {
            notify("Could not clear the cache.", "error");
        } finally {
            cacheBusy = false;
        }
    }

    function updateGlassSliderVisual(rangeEl) {
        if (!rangeEl) return;
        const wrapper = rangeEl.closest(".setting-range-wrapper");
        if (!wrapper) return;
        const min = parseFloat(rangeEl.min) || 0;
        const max = parseFloat(rangeEl.max) || 100;
        const val = parseFloat(rangeEl.value);
        const clamped = Number.isFinite(val) ? Math.min(max, Math.max(min, val)) : min;
        const progress = max > min ? (clamped - min) / (max - min) : 0;
        wrapper.style.setProperty("--slider-p", String(progress));
    }

    function enhanceGlassSliders(overlay) {
        overlay.querySelectorAll(".setting-range-wrapper").forEach(wrapper => {
            const input = wrapper.querySelector('input[type="range"]');
            if (!input || wrapper.dataset.glassSliderInit === "true") return;
            wrapper.dataset.glassSliderInit = "true";
            input.classList.add("ios-glass-range-input");

            const ui = document.createElement("div");
            ui.className = "ios-glass-slider-ui";
            ui.setAttribute("aria-hidden", "true");
            ui.innerHTML = '<div class="ios-glass-slider-track"><div class="ios-glass-slider-fill"></div></div><div class="ios-glass-slider-thumb"><span class="ios-glass-slider-glint"></span></div>';
            wrapper.appendChild(ui);

            let lastVal = parseFloat(input.value) || 0;
            let velResetTimer = null;

            const setSliding = (active) => {
                wrapper.classList.toggle("is-sliding", active);
                if (!active) {
                    wrapper.style.setProperty("--slider-vel", "0");
                    wrapper.style.setProperty("--slider-skew", "0deg");
                }
            };

            input.addEventListener("pointerdown", () => setSliding(true));
            window.addEventListener("pointerup", () => setSliding(false), { passive: true });
            window.addEventListener("pointercancel", () => setSliding(false), { passive: true });
            input.addEventListener("blur", () => setSliding(false));

            input.addEventListener("input", () => {
                const curVal = parseFloat(input.value) || 0;
                const delta = curVal - lastVal;
                lastVal = curVal;
                const stretch = Math.min(0.18, Math.abs(delta) * 0.09);
                const skew = Math.max(-8, Math.min(8, delta * 3.5));
                wrapper.classList.add("is-sliding");
                wrapper.style.setProperty("--slider-vel", stretch.toFixed(3));
                wrapper.style.setProperty("--slider-skew", `${skew.toFixed(2)}deg`);
                updateGlassSliderVisual(input);
                clearTimeout(velResetTimer);
                velResetTimer = setTimeout(() => {
                    wrapper.style.setProperty("--slider-vel", "0");
                    wrapper.style.setProperty("--slider-skew", "0deg");
                }, 140);
            });

            input.addEventListener("change", () => {
                updateGlassSliderVisual(input);
                setSliding(false);
            });

            updateGlassSliderVisual(input);
        });
    }

    function init() {
        const overlay = document.getElementById("settings-overlay");
        if (!overlay || overlay.dataset.vylaSettingsBound === "true") return;
        overlay.dataset.vylaSettingsBound = "true";

        enhanceGlassSliders(overlay);

        overlay.addEventListener("change", e => {
            const toggleLabel = e.target?.closest?.(".toggle-switch");
            if (toggleLabel) {
                toggleLabel.classList.remove("is-switching");
                void toggleLabel.offsetWidth;
                toggleLabel.classList.add("is-switching");
                clearTimeout(toggleLabel._switchAnimTimer);
                toggleLabel._switchAnimTimer = setTimeout(() => {
                    toggleLabel.classList.remove("is-switching");
                }, 420);
            }
            const el = e.target;
            if (!el || !el.id) return;
            if (TOGGLES[el.id]) {
                window.handleSettingChange(TOGGLES[el.id][0], el.checked);
            } else if (el.id === "setting-nav-position-select") {
                window.handleSettingChange("vyla_nav_position", el.value === "bottom" ? "bottom" : "top");
            } else if (el.id === "setting-player-source") {
                window.handleSettingChange("vylaPlayerSource", el.value);
            } else if (el.id === "setting-source-only-select") {
                window.handleSettingChange("vyla_player_source_only", el.value);
                window.handleSettingChange("vyla_cno_only", false);
            } else if (el.id === "setting-region-select") {
                window.handleSettingChange("vyla_region", el.value);
            } else if (el.id === "setting-font-size") {
                window.handleSettingChange("vyla_font_size", parseFloat(el.value));
            }
        });

        overlay.addEventListener("input", e => {
            const el = e.target;
            if (!el || el.id !== "setting-font-size") return;
            const size = parseFloat(el.value);
            if (!Number.isFinite(size)) return;
            document.documentElement.style.setProperty("--base-font-size", `${size}px`);
            const label = document.getElementById("setting-font-size-val");
            if (label) label.textContent = String(size);
        });

        overlay.addEventListener("click", e => {
            const themeBtn = e.target.closest(".theme-option");
            if (themeBtn && themeBtn.dataset.theme) {
                window.handleSettingChange("vyla_theme", themeBtn.dataset.theme);
                return;
            }
            if (e.target.closest("#setting-export-btn")) {
                exportUserData();
                return;
            }
            if (e.target.closest("#setting-clear-cache-btn")) {
                clearAppCache();
                return;
            }
        });

        new MutationObserver(() => {
            if (overlay.classList.contains("active")) sync();
        }).observe(overlay, { attributes: true, attributeFilter: ["class"] });

        sync();
    }

    window.__vylaHandleBack = function () {
        const panel = document.getElementById("__vyla_go_panel");
        if (panel) {
            panel.remove();
            return true;
        }
        const settingsOverlay = document.getElementById("settings-overlay");
        if (settingsOverlay && settingsOverlay.classList.contains("active")) {
            const main = document.getElementById("settings-main-view");
            if (main && !main.classList.contains("active")) {
                showView("settings-main-view");
            } else {
                const closeBtn = settingsOverlay.querySelector(".details-overlay-close");
                if (closeBtn) closeBtn.click();
                else settingsOverlay.classList.remove("active");
            }
            return true;
        }
        const activeOverlay = document.querySelector(".details-overlay.active");
        if (activeOverlay) {
            const closeBtn = activeOverlay.querySelector(".details-overlay-close");
            if (closeBtn) closeBtn.click();
            else activeOverlay.classList.remove("active");
            return true;
        }
        return false;
    };

    window.vylaSettingsUI = { init, sync, showView };

    window.addEventListener("auth-ready", sync);
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();