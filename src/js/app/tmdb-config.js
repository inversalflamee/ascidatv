var _bgSnapNextScroll = false;

function getUserRegion() {
    const region = window.auth ? window.auth.getSetting("vyla_region", "US") : "US";
    return /^[A-Z]{2}$/.test(String(region || "")) ? region : "US";
}

function shouldShowDetailsModal() {
    return window.auth ? window.auth.getSetting("vyla_show_details_modal", true) !== false : true;
}

function applyRegionToParams(params) {
    const result = { ...params };
    const region = getUserRegion();
    if ("region" in result) result.region = region;
    if ("watch_region" in result) result.watch_region = region;
    return result;
}

function getTMDBCacheKey(endpoint, queryParams = {}) {
    const sorted = Object.entries(queryParams)
        .filter(([, v]) => v != null)
        .sort(([a], [b]) => a.localeCompare(b));
    const paramsStr = new URLSearchParams(sorted).toString();
    return `${TMDB_CACHE_PREFIX}${endpoint}${paramsStr ? "?" + paramsStr : ""}`;
}

let _tmdbMissingNotified = false;
const TMDB_API_KEY = window.ASCIDA_CONFIG && window.ASCIDA_CONFIG.tmdbApiKey;

function notifyMissingTMDB() {
    if (_tmdbMissingNotified) return;
    _tmdbMissingNotified = true;
    const trigger = () => {
        if (typeof window.showNotification === "function") {
            window.showNotification("TMDB API key is missing or unreachable. Media content cannot be loaded.", "error", 0);
        } else {
            setTimeout(trigger, 500);
        }
    };
    trigger();
}
window.notifyMissingTMDB = notifyMissingTMDB;

async function fetchFromTMDB(endpoint, rawQueryParams = {}, options = {}) {
    const fetchOpts = options instanceof AbortSignal ? { signal: options } : (options || {});
    if (fetchOpts.signal?.aborted) return null;
    if (!TMDB_API_KEY) {
        notifyMissingTMDB();
        return null;
    }
    const queryParams = applyRegionToParams({ language: "en-US", ...rawQueryParams });
    const cleanEndpoint = endpoint.startsWith("/") ? endpoint.substring(1) : endpoint;
    const cacheKey = getTMDBCacheKey(endpoint, queryParams);

    return fetchAndCache(cacheKey, async () => {
        const url = new URL(`https://api.themoviedb.org/3/${cleanEndpoint}`);
        url.searchParams.set("api_key", TMDB_API_KEY);

        for (const k in queryParams) {
            if (queryParams[k] != null) {
                url.searchParams.append(k, queryParams[k]);
            }
        }

        for (let attempt = 1; attempt <= 3; attempt++) {
            if (fetchOpts.signal?.aborted) return null;
            const timeoutSignal = !fetchOpts.signal && typeof AbortSignal !== "undefined" && AbortSignal.timeout
                ? AbortSignal.timeout(12000)
                : null;
            try {
                const res = await fetch(url.toString(), {
                    ...fetchOpts,
                    signal: fetchOpts.signal || timeoutSignal,
                    headers: {
                        Accept: "application/json",
                        ...(fetchOpts.headers || {})
                    }
                });

                if (res.status === 401 || res.status === 403) {
                    notifyMissingTMDB();
                    return null;
                }
                if (res.status === 400 || res.status === 404 || res.status === 429) return null;
                if (!res.ok) throw new Error(`Status ${res.status}`);

                const data = await res.json();

                if (data && (data.results || data.id || data.logos || data.episodes || data.cast)) {
                    return data;
                }
                throw new Error("Empty TMDB response");
            } catch (e) {
                if (e?.name === "AbortError" && fetchOpts.signal?.aborted) return null;
                if (attempt === 3) {
                    if (e?.message === "Status 500") notifyMissingTMDB();
                    return null;
                }
                await new Promise(r => setTimeout(r, 500 * attempt));
            }
        }
        notifyMissingTMDB();
        return null;
    }, TMDB_CACHE_EXPIRY_MINUTES);
}

let _bgRefreshRaf = null;
let _bgRefreshLastRun = 0;
const BG_REFRESH_MIN_INTERVAL = 120;

function refreshBodyBackgroundThrottled(reason = "manual") {
    if (_bgRefreshRaf) return;
    _bgRefreshRaf = requestAnimationFrame(() => {
        _bgRefreshRaf = null;
        const now = performance.now();
        if (now - _bgRefreshLastRun < BG_REFRESH_MIN_INTERVAL) return;
        _bgRefreshLastRun = now;
        refreshBodyBackground(reason);
    });
}

function setupOverlayScrollFade(overlayElement) {
    if (!overlayElement) return;

    const pane = overlayElement.querySelector(".details-overlay-pane"),
        overlays = document.querySelectorAll(
            "#details-overlay .details-overlay-pane, #settings-overlay .details-overlay-pane, .details-overlay-pane",
        );

    overlays.forEach((overlay) =>
        overlay.style.setProperty("--random-bg", "var(--primary-accent)"),
    );

    if (pane) {
        pane.style.setProperty("--header-bg-opacity", 1);
        pane.style.setProperty("--random-bg-opacity", 1);
    }

    const titleElement = overlayElement.querySelector(".overlay-title"),
        scrollContainer = overlayElement.querySelector(
            ".details-overlay-scroll-container",
        ),
        backgroundElement = overlayElement.querySelector(
            ".details-overlay-background",
        ),
        overlayId = overlayElement.id;

    if (scrollContainer) {
        if (scrollContainer._scrollFadeHandler) {
            scrollContainer.removeEventListener(
                "scroll",
                scrollContainer._scrollFadeHandler,
            );
        }

        const handleScroll = () => {
            if (scrollContainer._ticking) return;

            scrollContainer._ticking = true;

            requestAnimationFrame(() => {
                const scrollTop = scrollContainer.scrollTop,
                    paneOpacity = Math.max(0, 1 - scrollTop / 400),
                    isMobile = window.innerWidth <= 909;

                if (backgroundElement) {
                    if (isMobile && scrollTop > 0) {
                        const scale = 1 + Math.min(scrollTop * 0.00015, 0.1);
                        backgroundElement.style.transform = `translate3d(0, 0, 0) scale(${scale})`;
                    } else {
                        backgroundElement.style.transform = "";
                    }
                } else if (pane) {
                    pane.style.setProperty("--random-bg-opacity", paneOpacity);
                }

                if (titleElement && overlayId === "settings-overlay") {
                    const isTitleVisible =
                        titleElement.classList.contains("visible");
                    const shouldShowSticky = scrollTop > 50;

                    if (shouldShowSticky && !isTitleVisible)
                        titleElement.classList.add("sticky", "visible");
                    else if (!shouldShowSticky && isTitleVisible)
                        titleElement.classList.remove("sticky", "visible");
                }

                scrollContainer._ticking = false;
            });
        };

        scrollContainer._scrollFadeHandler = handleScroll;
        scrollContainer.addEventListener("scroll", handleScroll, {
            passive: true,
        });

        handleScroll();
    }
}

function getScrollY() {
    if (typeof window.__lenisScrollY === 'number') return window.__lenisScrollY;
    return (
        window.scrollY ||
        window.pageYOffset ||
        document.documentElement.scrollTop ||
        0
    );
}

function refreshBodyBackground(reason = "manual") {
    const dynamicColoringEnabled = window.auth
        ? window.auth.getSetting("vyla_dynamic_coloring", !0)
        : !0,
        isSearchActive =
            document.body.dataset.pageContext === "home" &&
            document
                .getElementById("inline-search-view")
                ?.classList.contains("hidden") === !1;
    if (!isSearchActive)
        document.body.style.removeProperty("--current-body-bg-override");
    if (document.body.classList.contains("overlay-open")) return;
    if (document.body.classList.contains("minimal-mode-active")) {
        document.body.style.setProperty("--current-body-bg", "var(--background-color-page)");
        document.body.style.removeProperty("--body-hero-bg");
        document.body.classList.remove("has-dynamic-bg");
        window.heroColorRgb = null;
        return;
    }
    if (
        typeof applyHeroColor === "function" &&
        window.heroColorRgb &&
        dynamicColoringEnabled
    ) {
        applyHeroColor(window.heroColorRgb, false);
    } else {
        document.body.style.setProperty("--current-body-bg", "var(--background-color-page)");
        document.body.style.removeProperty("--body-hero-bg");
        document.body.classList.remove("has-dynamic-bg");
    }
}

currentPlayerSource = "vylaapi";