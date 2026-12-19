let _historyRenderToken = 0;
let _watchLaterRenderToken = 0;
let _favoritesRenderToken = 0;

async function renderHistoryRow() {
    if (!window.auth) return;

    const hideHistory = window.auth.getSetting("vyla_hide_continue_watching", false);
    const historyGrid = document.getElementById("history-grid");
    const historySection = document.getElementById("history-section");
    const clearHistoryBtn = document.getElementById("clear-history-btn");

    if (!historyGrid || !historySection) return;

    if (!window.auth.currentUser || hideHistory) {
        historySection.classList.add("hidden");
        return;
    }

    const watchProgress = window.auth.currentUser.watchProgress || {};
    const validEntries = Object.values(watchProgress).filter(entry =>
        entry.id &&
        entry.id !== "undefined" &&
        entry.id !== "null" &&
        entry.title &&
        entry.title !== "Untitled" &&
        (entry.type === "movie" || entry.type === "tv")
    );

    if (validEntries.length === 0) {
        if (window.auth.isInitialized) {
            historySection.classList.add("hidden");
        }
        return;
    }

    const token = ++_historyRenderToken;
    historySection.classList.remove("hidden");
    const dedupedMap = new Map();
    validEntries
        .sort((a, b) => (b.last_updated || 0) - (a.last_updated || 0))
        .forEach(entry => {
            const key = `${entry.type}-${entry.id}`;
            if (!dedupedMap.has(key)) dedupedMap.set(key, entry);
        });
    const sortedProgressEntries = Array.from(dedupedMap.values());

    const enrichedEntries = await Promise.all(sortedProgressEntries.map(async (entry) => {
        if (entry.release_date && entry.backdrop_path) return entry;
        try {
            const data = await fetchAndCache(
                `tmdb_detail_${entry.type}_${entry.id}`,
                () => fetchFromTMDB(`/${entry.type}/${entry.id}`),
                1440
            );
            if (!data) return entry;
            return {
                ...entry,
                release_date: data.release_date || data.first_air_date || null,
                backdrop_path: data.backdrop_path || data.poster_path || null,
                poster_path: data.poster_path || data.backdrop_path || null
            };
        } catch (e) {
            return entry;
        }
    }));

    if (token !== _historyRenderToken) return;

    const enrichedEntriesWithDates = enrichedEntries.map(entry => ({
        ...entry,
        release_date: entry.release_date || entry.first_air_date || null
    }));

    renderContentGrid(historyGrid, enrichedEntriesWithDates, "");

    historyGrid.querySelectorAll(".content-card").forEach(card => {
        if (card.querySelector(".history-card-action")) return;
        const itemId = card.dataset.id;
        if (!itemId) return;
        const removeBtn = document.createElement("button");
        removeBtn.className = "history-card-action action-btn";
        removeBtn.setAttribute("aria-label", "Remove from history");
        removeBtn.innerHTML = '<i class="fas fa-trash"></i>';
        removeBtn.addEventListener("click", e => {
            e.preventDefault();
            e.stopPropagation();
            removeHistoryItem(itemId);
        });
        card.appendChild(removeBtn);
    });

    if (clearHistoryBtn) clearHistoryBtn.style.display = "inline-flex";
    if (typeof window.setupScroller === "function") window.setupScroller(historySection);
}

async function renderWatchLaterRow() {
    const grid = document.getElementById("watch-later-grid");
    const section = document.getElementById("watch-later-section");
    if (!grid || !section || !auth.currentUser) return;
    const watchLaterList = auth.currentUser.watchLater || [];
    const mediaWatchLater = watchLaterList.filter(item => item.type === "movie" || item.type === "tv");
    if (mediaWatchLater.length === 0) {
        section.classList.add("hidden");
        return;
    }
    const token = ++_watchLaterRenderToken;
    section.classList.remove("hidden");
    const sortedList = [...mediaWatchLater].sort((a, b) => (b.dateAdded || 0) - (a.dateAdded || 0));
    const enrichedList = await Promise.all(sortedList.map(async (item) => {
        if (item.title && item.poster_path && (item.release_date || item.first_air_date)) return item;
        try {
            const data = await fetchAndCache(
                `tmdb_detail_${item.type}_${item.id}`,
                () => fetchFromTMDB(`/${item.type}/${item.id}`),
                1440
            );
            if (!data) return null;
            return {
                ...item,
                title: data.title || data.name || "Untitled",
                poster_path: data.poster_path || data.backdrop_path || null,
                backdrop_path: data.backdrop_path || data.poster_path || null,
                release_date: data.release_date || data.first_air_date || null
            };
        } catch (e) {
            return null;
        }
    }));
    if (token !== _watchLaterRenderToken) return;
    const validEnriched = enrichedList.filter(Boolean);
    if (validEnriched.length === 0) {
        section.classList.add("hidden");
        return;
    }
    const enrichedEntriesWithDates = validEnriched.map(entry => ({
        ...entry,
        release_date: entry.release_date || entry.first_air_date || null
    }));
    renderContentGrid(grid, enrichedEntriesWithDates, "");
    if (typeof window.setupScroller === "function") window.setupScroller(section);
}

async function renderFavoritesRow() {
    const grid = document.getElementById("favorites-grid");
    const section = document.getElementById("favorites-section");
    if (!grid || !section || !auth.currentUser) return;
    const favoritesList = auth.currentUser.favorites || [];
    const mediaFavorites = favoritesList.filter(item => item.type === "movie" || item.type === "tv");
    if (mediaFavorites.length === 0) {
        section.classList.add("hidden");
        return;
    }
    const token = ++_favoritesRenderToken;
    section.classList.remove("hidden");
    const sortedList = [...mediaFavorites].sort((a, b) => (b.dateAdded || 0) - (a.dateAdded || 0));
    const enrichedList = await Promise.all(sortedList.map(async (item) => {
        if (item.title && item.poster_path && (item.release_date || item.first_air_date)) return item;
        try {
            const data = await fetchAndCache(
                `tmdb_detail_${item.type}_${item.id}`,
                () => fetchFromTMDB(`/${item.type}/${item.id}`),
                1440
            );
            if (!data) return null;
            return {
                ...item,
                title: data.title || data.name || "Untitled",
                poster_path: data.poster_path || data.backdrop_path || null,
                backdrop_path: data.backdrop_path || data.poster_path || null,
                release_date: data.release_date || data.first_air_date || null
            };
        } catch (e) {
            return null;
        }
    }));
    if (token !== _favoritesRenderToken) return;
    const validEnriched = enrichedList.filter(Boolean);
    if (validEnriched.length === 0) {
        section.classList.add("hidden");
        return;
    }
    const enrichedEntriesWithDates = validEnriched.map(entry => ({
        ...entry,
        release_date: entry.release_date || entry.first_air_date || null
    }));
    renderContentGrid(grid, enrichedEntriesWithDates, "");
    if (typeof window.setupScroller === "function") window.setupScroller(section);
}

async function removeHistoryItem(itemId) {
    if (!auth.currentUser || !auth.currentUser.watchProgress) return;
    const stringId = String(itemId);
    const matchingKeys = Object.keys(auth.currentUser.watchProgress).filter(
        k => k === stringId || k.startsWith(`${stringId}-`)
    );
    if (matchingKeys.length === 0) return;
    const itemTitle = auth.currentUser.watchProgress[matchingKeys[0]]?.title || "Item";

    try {
        await auth.removeWatchProgressItem(stringId);
    } catch (e) {
    }

    renderHistoryRow();
    showNotification(`"${itemTitle}" removed from your history.`, "remove");
}

function reloadAfterSettingChange(message) {
    if (typeof window.showNotification === "function") window.showNotification(message, "success", 1500);
    if (window.auth) window.auth.flushSettingsImmediately();
    setTimeout(() => window.location.reload(), 1200);
}

function refreshOpenOverlayHeader() {
    if (typeof detailsOverlay === "undefined" || !detailsOverlay || !detailsOverlay.classList.contains("active")) return;
    const type = detailsOverlay.dataset.type,
        id = detailsOverlay.dataset.id,
        data = window._currentOverlayItemData;
    if (type && id && data && String(data.id) === id && typeof updateOverlayHeader === "function") updateOverlayHeader(data, type);
}

window.handleSettingChange = (key, value) => {
    const auth = window.auth;
    if (!auth || !auth.currentUser) {
        if (window.vylaSettingsUI) window.vylaSettingsUI.sync();
        return;
    }
    if (key === "vyla_font_size") {
        const size = parseFloat(value);
        if (!Number.isFinite(size)) return;
        value = Math.min(22, Math.max(12, size));
    }
    if (key === "vylaPlayerSource" && !(window.PLAYER_SOURCES_CONFIG || []).some(s => s.id === value)) return;
    if (key === "vyla_region" && !/^[A-Z]{2}$/.test(String(value))) return;
    if (key === "vyla_nav_position") value = value === "bottom" || value === true || value === "true" ? "bottom" : "top";
    if (auth.getSetting(key, undefined) === value) {
        if (window.vylaSettingsUI) window.vylaSettingsUI.sync();
        return;
    }
    auth.updateSetting(key, value);
    const body = document.body;

    switch (key) {
        case "vyla_carousel_enabled":
            window._vylaCarouselApplied = !!value;
            applyCarouselMode(!!value);
            refreshBodyBackground("carousel-toggle");
            break;

        case "vyla_show_home_feeds": {
            const feedStyle = document.getElementById("initial-feed-state");
            if (feedStyle) feedStyle.remove();
            applyUserSettings();
            if (value) {
                requestAnimationFrame(() => {
                    if (typeof loadHomePageContent === "function") loadHomePageContent();
                });
            }
            break;
        }

        case "vyla_hide_continue_watching":
            applyUserSettings();
            break;

        case "vyla_banner_view": {
            const bannerStyle = document.getElementById("initial-banner-state");
            if (bannerStyle) bannerStyle.remove();
            const promo = document.getElementById("promotion-container");
            if (promo) {
                if (value) promo.style.removeProperty("display");
                else promo.style.setProperty("display", "none", "important");
            }
            break;
        }

        case "vyla_show_details_modal": {
            document.querySelectorAll(".card-play-btn").forEach(btn => {
                btn.style.display = value ? "" : "none";
            });
            break;
        }

        case "vyla_text_titles":
            applyAppearanceSettings();
            document.querySelectorAll(".card-hover-title-text").forEach(el => {
                el.style.display = value ? "" : "none";
                if (value) {
                    el.style.opacity = "";
                    el.style.visibility = "";
                } else {
                    delete el.dataset.logoFallback;
                }
            });
            document.querySelectorAll(".spotlight-banner").forEach(banner => {
                const container = banner.querySelector(".spotlight-title-container");
                if (!container) return;
                const titleText = banner.dataset.title || "";
                if (value) {
                    container.innerHTML = "";
                    const h2 = document.createElement("h2");
                    h2.className = "spotlight-text-title";
                    h2.textContent = titleText;
                    container.appendChild(h2);
                } else if (banner.dataset.logoUrl) {
                    const logoImg = document.createElement("img");
                    logoImg.src = banner.dataset.logoUrl;
                    logoImg.className = "spotlight-logo";
                    logoImg.alt = titleText;
                    logoImg.decoding = "async";
                    logoImg.draggable = false;
                    if (banner.dataset.logoAspect) logoImg.style.aspectRatio = banner.dataset.logoAspect;
                    container.innerHTML = "";
                    container.appendChild(logoImg);
                } else if (banner.dataset.type && banner.dataset.id && typeof getLogoPathForItem === "function") {
                    const slide = banner.closest(".spotlight-slide");
                    const isMainTrio = !slide || slide.classList.contains("active") || slide.previousElementSibling?.classList.contains("active") || slide.nextElementSibling?.classList.contains("active");
                    if (!isMainTrio) return;
                    delete banner.dataset.logoLoaded;
                    getLogoPathForItem(banner.dataset.type, banner.dataset.id).then(logoData => {
                        if (!banner.isConnected || !logoData?.file_path || window.auth?.getSetting("vyla_text_titles", false)) return;
                        const logoUrl = getImagePath(logoData.file_path, "m") || "";
                        banner.dataset.logoUrl = logoUrl;
                        if (logoData.aspect_ratio) banner.dataset.logoAspect = String(logoData.aspect_ratio);
                        const logoImg = document.createElement("img");
                        logoImg.src = logoUrl;
                        logoImg.className = "spotlight-logo";
                        logoImg.alt = titleText;
                        logoImg.decoding = "async";
                        logoImg.draggable = false;
                        if (logoData.aspect_ratio) logoImg.style.aspectRatio = logoData.aspect_ratio;
                        logoImg.onload = () => {
                            if (!container.isConnected || window.auth?.getSetting("vyla_text_titles", false)) return;
                            container.innerHTML = "";
                            container.appendChild(logoImg);
                        };
                    }).catch(() => { });
                }
            });
            if (homePageCarousel && !body.classList.contains("minimal-mode-active")) homePageCarousel.renderSlide(homePageCarousel.currentIndex, true);
            refreshOpenOverlayHeader();
            break;

        case "vyla_reduced_motion":
            applyAppearanceSettings();
            if (value) cleanupParticles();
            else if (body.classList.contains("minimal-mode-active")) loadMinimalHero();
            break;

        case "vyla_theme":
            applyAppearanceSettings();
            refreshBodyBackgroundThrottled("theme");
            break;

        case "vyla_opendyslexic":
        case "vyla_nav_position":
        case "vyla_font_size":
        case "vyla_font_family":
        case "vyla_high_contrast":
        case "vyla_grid_density":
            applyAppearanceSettings();
            break;

        case "vyla_dynamic_coloring":
            if (!value) {
                body.style.setProperty("--current-body-bg", "var(--background-color-page)");
                body.style.removeProperty("--hero-gradient");
                body.style.removeProperty("--body-hero-bg");
                body.classList.remove("has-dynamic-bg");
                document.querySelectorAll(".details-overlay-pane").forEach(pane => {
                    pane.classList.remove("has-dynamic-bg", "has-dynamic-gradient");
                    pane.parentElement?.style.removeProperty("--dynamic-overlay-bg-rgb");
                    pane.parentElement?.style.removeProperty("--dynamic-overlay-gradient");
                });
                document.querySelectorAll(".hero-banner-background, .page-hero-background").forEach(el => el.classList.remove("has-gradient"));
                refreshBodyBackground("dynamic-coloring-off");
            } else {
                if (homePageCarousel && !body.classList.contains("minimal-mode-active")) homePageCarousel.renderSlide(homePageCarousel.currentIndex);
                refreshOpenOverlayHeader();
            }
            break;

        case "vylaTrailerBackground":
            document.querySelectorAll(".hero-trailer-toggle-btn, #overlay-trailer-toggle-btn").forEach(btn => btn.classList.toggle("active", !!value));
            if (homePageCarousel && !body.classList.contains("minimal-mode-active")) homePageCarousel.renderSlide(homePageCarousel.currentIndex, true);
            if (typeof detailsOverlay !== "undefined" && detailsOverlay && detailsOverlay.classList.contains("active")) {
                const data = window._currentOverlayItemData;
                if (detailsOverlay.dataset.type && data && String(data.id) === detailsOverlay.dataset.id) {
                    const ytVideos = data.videos?.results?.filter(v => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")) || [];
                    if (typeof refreshOverlayTrailer === "function") refreshOverlayTrailer(ytVideos[0]?.key, value);
                }
            }
            break;

        case "vylaPlayerSource":
            currentPlayerSource = value;
            break;

        case "vyla_low_quality_images":
            reloadAfterSettingChange("Image quality updated. Reloading...");
            break;

        case "vyla_region":
            reloadAfterSettingChange("Region updated. Reloading...");
            break;

        case "vyla_liquid_glass":
            body.classList.toggle("no-liquid-glass", !value);
            if (typeof window.refreshAllLiquidGlass === "function") window.refreshAllLiquidGlass();
            break;
    }

    if (window.vylaSettingsUI) window.vylaSettingsUI.sync();
};