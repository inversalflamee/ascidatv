window.setupScroller = function (wrapper) {
    if (!wrapper || (!wrapper.classList.contains("scroller-wrapper") && !wrapper.classList.contains("content-row-wrapper"))) return;

    const grid = wrapper.querySelector(".scroller-grid, .overlay-grid, .episode-grid, .search-results-grid");
    if (!grid) return;

    if (wrapper._scrollerCleanup) {
        wrapper._scrollerCleanup();
    }

    let prevBtn = wrapper.querySelector(".scroller-arrow.prev");
    let nextBtn = wrapper.querySelector(".scroller-arrow.next");

    if (!prevBtn) {
        prevBtn = document.createElement("button");
        prevBtn.type = "button";
        prevBtn.className = "scroller-arrow prev";
        prevBtn.setAttribute("aria-label", "Previous");
        prevBtn.innerHTML = '<i class="fas fa-chevron-left"></i>';
        wrapper.insertBefore(prevBtn, grid);
        if (typeof window.applyGlassSurface === "function") {
            window.applyGlassSurface(prevBtn, window._liquidGlassCardConfig || {});
        }
        prevBtn.addEventListener("click", () => grid.scrollBy({ left: -(grid.clientWidth * 0.75), behavior: "smooth" }));
    }

    if (!nextBtn) {
        nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "scroller-arrow next";
        nextBtn.setAttribute("aria-label", "Next");
        nextBtn.innerHTML = '<i class="fas fa-chevron-right"></i>';
        wrapper.appendChild(nextBtn);
        if (typeof window.applyGlassSurface === "function") {
            window.applyGlassSurface(nextBtn, window._liquidGlassCardConfig || {});
        }
        nextBtn.addEventListener("click", () => grid.scrollBy({ left: (grid.clientWidth * 0.75), behavior: "smooth" }));
    }

    let leftFade = wrapper.querySelector(".scroll-fade-left");
    let rightFade = wrapper.querySelector(".scroll-fade-right");

    if (!leftFade) {
        leftFade = document.createElement("div");
        leftFade.className = "scroll-fade scroll-fade-left";
        wrapper.appendChild(leftFade);
    }

    if (!rightFade) {
        rightFade = document.createElement("div");
        rightFade.className = "scroll-fade scroll-fade-right";
        wrapper.appendChild(rightFade);
    }

    let fadeRaf = 0;
    const updateFades = () => {
        if (fadeRaf) return;
        fadeRaf = requestAnimationFrame(() => {
            fadeRaf = 0;
            const maxScrollLeft = grid.scrollWidth - grid.clientWidth;
            const canScrollLeft = grid.scrollLeft > 1;
            const canScrollRight = maxScrollLeft > 1 && grid.scrollLeft < maxScrollLeft - 1;

            wrapper.classList.toggle("can-scroll-left", canScrollLeft);
            wrapper.classList.toggle("can-scroll-right", canScrollRight);
        });
    };

    grid.addEventListener("scroll", updateFades, { passive: true });

    const resizeObserver = new ResizeObserver(updateFades);
    resizeObserver.observe(grid);

    updateFades();

    wrapper._scrollerCleanup = () => {
        if (fadeRaf) cancelAnimationFrame(fadeRaf);
        grid.removeEventListener("scroll", updateFades);
        resizeObserver.disconnect();
        if (typeof window.destroyGlassSurface === "function") {
            if (prevBtn) window.destroyGlassSurface(prevBtn);
            if (nextBtn) window.destroyGlassSurface(nextBtn);
        }
        leftFade?.remove();
        rightFade?.remove();
        prevBtn?.remove();
        nextBtn?.remove();
        wrapper.classList.remove("can-scroll-left", "can-scroll-right");
    };
};

window.setupAllScrollers = function () {
    document.querySelectorAll(".scroller-wrapper, .content-row-wrapper").forEach(wrapper => {
        window.setupScroller(wrapper);
    });
};

function teardownScrollers(root) {
    if (!root) return;
    const wrappers = root.matches && root.matches(".scroller-wrapper") ? [root] : [];
    root.querySelectorAll(".scroller-wrapper").forEach(w => wrappers.push(w));
    wrappers.forEach(w => {
        if (typeof w._scrollerCleanup === "function") {
            w._scrollerCleanup();
            w._scrollerCleanup = null;
        }
        w.querySelectorAll(".scroller-arrow").forEach(el => el.remove());
    });
    root.querySelectorAll(".scroller-grid, .overlay-grid, .episode-grid, .search-results-grid").forEach(g => {
        if (g._windowCleanup) g._windowCleanup();
        if (g._resizeObserver) {
            g._resizeObserver.disconnect();
            g._resizeObserver = null;
        }
    });
}

const OVERLAY_ACTION_GLASS_CONFIG = {
    borderRadius: 50,
    borderWidth: 0.07,
    brightness: 50,
    opacity: 0.93,
    blur: 10,
    displace: 0.5,
    backgroundOpacity: 0.14,
    saturation: 1.15,
    distortionScale: -42,
    redOffset: 0,
    greenOffset: 0,
    blueOffset: 0,
    mixBlendMode: "screen"
};

const OVERLAY_DROPDOWN_GLASS_CONFIG = {
    ...OVERLAY_ACTION_GLASS_CONFIG,
    borderRadius: 20,
    blur: 14,
    backdropBlur: 12,
    backgroundOpacity: 0.36,
    saturation: 1.5,
    distortionScale: -36
};

function reapplyGlass(el, config = OVERLAY_ACTION_GLASS_CONFIG) {
    if (!el || el.dataset.hasGlass || typeof window.applyGlassSurface !== "function") return;
    window.applyGlassSurface(el, config);
}

function releaseOverlayContent() {
    const overlay = document.getElementById("details-overlay");
    if (!overlay || overlay.classList.contains("active")) return;
    const episodesGrid = document.getElementById("overlay-episodes-grid");
    if (episodesGrid) {
        if (episodesGrid._windowCleanup) episodesGrid._windowCleanup();
        if (episodesGrid._resizeObserver) {
            episodesGrid._resizeObserver.disconnect();
            episodesGrid._resizeObserver = null;
        }
        if (episodesGrid._episodeClickListener) {
            episodesGrid.removeEventListener("click", episodesGrid._episodeClickListener);
            episodesGrid._episodeClickListener = null;
        }
        episodesGrid._loadToken = (episodesGrid._loadToken || 0) + 1;
        episodesGrid.replaceChildren();
    }
    const castSection = document.getElementById("overlay-cast-section");
    const episodesSection = document.getElementById("overlay-episodes-section");
    const trailersSection = document.getElementById("overlay-trailers-section");
    const relatedSection = document.getElementById("overlay-related-section");

    [trailersSection, relatedSection, castSection, episodesSection].forEach(teardownScrollers);
    if (trailersSection) {
        trailersSection.querySelectorAll(".scroller-arrow").forEach(el => el.remove());
        trailersSection.replaceChildren();
    }
    if (relatedSection) {
        relatedSection.querySelectorAll(".scroller-arrow").forEach(el => el.remove());
        relatedSection.replaceChildren();
    }
    if (castSection) {
        castSection.querySelectorAll(".scroller-arrow").forEach(el => el.remove());
    }
    if (episodesSection) {
        episodesSection.querySelectorAll(".scroller-arrow").forEach(el => el.remove());
    }
    document.getElementById("overlay-cast-grid")?.replaceChildren();

    const paneBg = document.getElementById("details-overlay-pane-bg");
    if (paneBg) {
        paneBg.replaceChildren();
        paneBg.style.backgroundImage = "";
    }
    if (detailsOverlayBackground) {
        detailsOverlayBackground.querySelectorAll("iframe").forEach(f => {
            f.src = "about:blank";
            f.remove();
        });
        detailsOverlayBackground.style.backgroundImage = "";
    }
    overlay.style.removeProperty("--dynamic-overlay-gradient");
}

function onOverlayActivated(el) {
    const bodyIframe = document.querySelector("#body-trailer-container iframe");
    el._parkedTrailerKey = bodyIframe ? bodyIframe.dataset.key : null;
    if (bodyIframe) refreshBodyTrailer(null, false);
}

function onOverlayDeactivated(el) {
    el.querySelectorAll(".details-overlay-background iframe, #details-overlay-pane-bg iframe").forEach(f => {
        f.src = "about:blank";
        f.remove();
    });
    const parked = el._parkedTrailerKey;
    el._parkedTrailerKey = null;
    if (parked && document.body.dataset.pageContext === "home" && window.homePageCarousel?.currentItem?.hero_trailer_key === parked) {
        refreshBodyTrailer(parked, true);
    }
    if (getComputedStyle(el).display === "none") {
        releaseOverlayContent();
        return;
    }
    const onEnd = e => {
        if (e.target !== el) return;
        el.removeEventListener("transitionend", onEnd);
        releaseOverlayContent();
    };
    el.addEventListener("transitionend", onEnd);
}

(function watchOverlayLifecycle() {
    const start = () => {
        const el = document.getElementById("details-overlay");
        if (!el || el._lifecycleObserver) return;
        let wasActive = el.classList.contains("active");
        el._lifecycleObserver = new MutationObserver(() => {
            const active = el.classList.contains("active");
            if (!wasActive && active) onOverlayActivated(el);
            else if (wasActive && !active) onOverlayDeactivated(el);
            wasActive = active;
        });
        el._lifecycleObserver.observe(el, { attributes: true, attributeFilter: ["class"] });
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
    else start();
})();

function refreshBodyTrailer(key, enabled) {
    let container = document.getElementById("body-trailer-container");
    if (!enabled || !key) {
        if (container) {
            const iframe = container.querySelector("iframe");
            if (iframe) iframe.src = "";
            container.remove();
        }
        return;
    }
    if (!container) {
        container = document.createElement("div");
        container.id = "body-trailer-container";
        document.body.prepend(container);
    }
    const existing = container.querySelector("iframe");
    if (existing && existing.dataset.key === key) return;
    container.innerHTML = "";
    const iframe = document.createElement("iframe");
    iframe.dataset.key = key;
    iframe.src = `https://www.youtube.com/embed/${key}?autoplay=1&mute=1&controls=0&modestbranding=1&rel=0&loop=1&playlist=${key}&playsinline=1&enablejsapi=1`;
    iframe.frameBorder = "0";
    iframe.setAttribute("allow", "autoplay; encrypted-media");
    iframe.style.opacity = "1";
    container.appendChild(iframe);
}

function refreshOverlayTrailer(key, enabled) {
    if (enabled && key) {
        if (detailsOverlayBackground) detailsOverlayBackground.style.backgroundImage = "none";
        renderTrailerIframe(key);
    } else {
        const iframe = detailsOverlayBackground?.querySelector("iframe");
        if (iframe) {
            iframe.src = "";
            iframe.remove();
        }
        if (window._currentOverlayItemData && detailsOverlayBackground) {
            const backdropPath = getImagePath(window._currentOverlayItemData.backdrop_path || window._currentOverlayItemData.poster_path, "l") || DEFAULT_HERO_IMAGE_PATH;
            if (backdropPath) detailsOverlayBackground.style.backgroundImage = `url('${backdropPath}')`;
        }
    }
}

async function applyThemeColorOverlay(hasTrailer = false) {
    const themeColor = getComputedStyle(document.documentElement).getPropertyValue("--background-color-page").trim();
    detailsOverlay.style.setProperty("--dynamic-overlay-bg-rgb", themeColor);

    const compositeBg = `linear-gradient(to bottom, rgba(${themeColor}, 0.2) 0%, rgba(${themeColor}, 0.8) 100%)`;
    detailsOverlay.style.setProperty("--dynamic-overlay-gradient", compositeBg);

    detailsOverlayBackground.style.backgroundImage = "none";
    const paneBg = document.getElementById("details-overlay-pane-bg");
    if (paneBg) {
        paneBg.style.backgroundImage = "none";
    }

    if (detailsOverlayPane) {
        detailsOverlayPane.classList.remove("has-dynamic-bg", "has-dynamic-gradient");
        detailsOverlayPane.style.removeProperty("backdrop-filter");
        detailsOverlayPane.style.removeProperty("-webkit-backdrop-filter");
    }
}

async function updateOverlayHeader(data, type, logoObject = null) {
    if (detailsOverlay.dataset.id !== String(data.id)) return;
    window._currentOverlayItemData = data;
    const backdropPath = getImagePath(data.backdrop_path || data.poster_path, "l") || DEFAULT_HERO_IMAGE_PATH,
        trailerEnabled = window.auth.getSetting("vylaTrailerBackground", !1),
        ytVideos = data.videos?.results?.filter(v => v.site === "YouTube" && v.key) || [],
        trailerKey = ytVideos.find(v => v.type === "Trailer")?.key || ytVideos.find(v => v.type === "Teaser")?.key || ytVideos[0]?.key || null,
        hasTrailer = trailerEnabled && Boolean(trailerKey),
        colorToken = detailsOverlay.dataset.colorToken = String((Number(detailsOverlay.dataset.colorToken) || 0) + 1);

    const paneBg = document.getElementById("details-overlay-pane-bg");
    if (paneBg) {
        const paneIframe = paneBg.querySelector("iframe");
        if (paneIframe) {
            if (paneIframe._cleanup) paneIframe._cleanup();
            else paneIframe.src = "";
        }
        paneBg.innerHTML = "";
        paneBg.style.backgroundImage = "";
    }

    if (backdropPath && backdropPath !== DEFAULT_HERO_IMAGE_PATH) {
        const dynamicColoringEnabled = window.auth ? window.auth.getSetting("vyla_dynamic_coloring", !0) : !0;

        if (dynamicColoringEnabled) {
            detailsOverlayBackground.style.backgroundImage = hasTrailer ? "none" : `url('${backdropPath}')`;
            detailsOverlayBackground.style.opacity = "1";
            const paneBg = document.getElementById("details-overlay-pane-bg");
            if (paneBg) {
                paneBg.style.backgroundImage = hasTrailer ? "none" : `url('${getImagePath(data.backdrop_path || data.poster_path, "g") || backdropPath}')`;
            }

            extractDominantColor(backdropPath).then((colors) => {
                if (detailsOverlay.dataset.colorToken !== colorToken) return;
                if (detailsOverlay.dataset.id !== String(data.id)) return;
                if (!detailsOverlay.classList.contains("active")) return;
                if (typeof window.requestGlassAdaptiveContrast === "function") {
                    window.requestGlassAdaptiveContrast();
                }
                if (colors && colors.primary) {
                    const { r, g, b } = colors.primary;
                    detailsOverlay.style.setProperty("--dynamic-overlay-bg-rgb", `${r}, ${g}, ${b}`);

                    const compositeBg = hasTrailer
                        ? `linear-gradient(to bottom, rgba(${r}, ${g}, ${b}, 0.2) 0%, rgba(${r}, ${g}, ${b}, 0.8) 100%)`
                        : `linear-gradient(to bottom, rgba(${r}, ${g}, ${b}, 0.2) 0%, rgba(${r}, ${g}, ${b}, 0.8) 100%), url('${backdropPath}')`;
                    detailsOverlay.style.setProperty("--dynamic-overlay-gradient", compositeBg);

                    if (detailsOverlayPane) {
                        detailsOverlayPane.classList.remove("has-dynamic-bg", "has-dynamic-gradient");
                        detailsOverlayPane.style.removeProperty("backdrop-filter");
                        detailsOverlayPane.style.removeProperty("-webkit-backdrop-filter");
                    }
                } else {
                    applyThemeColorOverlay(hasTrailer);
                }
            });
        } else {
            applyThemeColorOverlay(hasTrailer);
        }
    } else {
        applyThemeColorOverlay(hasTrailer);
    }
    refreshOverlayTrailer(trailerKey, trailerEnabled);
    const finalLogoObject = logoObject || (await getLogoPathForItem(type, data.id));
    if (detailsOverlay.dataset.id !== String(data.id)) return;
    detailsOverlayTitleContainer.innerHTML = "";
    const useTextTitles = window.auth.getSetting("vyla_text_titles", !1);
    if (!useTextTitles && finalLogoObject?.file_path) {
        const logoImg = document.createElement("img");
        logoImg.src = getImagePath(finalLogoObject.file_path, "o");
        logoImg.onerror = () => {
            const titleH2 = document.createElement("h2");
            titleH2.textContent = data.name || data.title;
            detailsOverlayTitleContainer.innerHTML = "";
            detailsOverlayTitleContainer.appendChild(titleH2);
        };
        if (finalLogoObject.aspect_ratio) logoImg.style.aspectRatio = finalLogoObject.aspect_ratio;
        detailsOverlayTitleContainer.appendChild(logoImg);
    } else {
        const titleH2 = document.createElement("h2");
        titleH2.textContent = data.name || data.title;
        detailsOverlayTitleContainer.appendChild(titleH2);
    }
    overlayRating.textContent = data.vote_average ? data.vote_average.toFixed(1) : "N/A";
    overlayYear.textContent = getYear(data.release_date || data.first_air_date);
    overlayRatingBadge.textContent = getContentRating(data);
    if (typeof destroyGlassSurface === 'function') destroyGlassSurface(overlayRatingBadge);
    if (typeof applyGlassSurface === 'function') {
        applyGlassSurface(overlayRatingBadge, {
            borderRadius: 6,
            borderWidth: 0.07,
            brightness: 50,
            opacity: 0.93,
            blur: 8,
            displace: 0.5,
            backgroundOpacity: 0.12,
            saturation: 1,
            distortionScale: -100,
            redOffset: 0,
            greenOffset: 6,
            blueOffset: 12,
            mixBlendMode: "screen"
        });
    }
}

if (typeof window.detailsCloseTimeout !== "undefined")
    clearTimeout(window.detailsCloseTimeout);

window.overlayNavStack = [];

let globalDMCAList = null;
let dmcaFetchPromise = null;
getDMCAList();

async function getDMCAList() {
    if (globalDMCAList) return globalDMCAList;

    if (dmcaFetchPromise) {
        return await dmcaFetchPromise;
    }

    dmcaFetchPromise = (async () => {
        try {
            const res = await fetch('/database/blocked.json');
            globalDMCAList = await res.json();
        } catch (e) {
            globalDMCAList = [];
        } finally {
            dmcaFetchPromise = null;
        }
        return globalDMCAList;
    })();

    return await dmcaFetchPromise;
}

function renderOverlayOverview(text) {
    if (!detailsOverlayOverview) return;
    if (typeof window.destroyGlassSurface === "function") {
        detailsOverlayOverview.querySelectorAll(".details-overview-more-btn").forEach(el => window.destroyGlassSurface(el));
    }
    detailsOverlayOverview.classList.remove("expanded", "no-overflow");
    detailsOverlayOverview.innerHTML = "";

    if (!text) {
        detailsOverlayOverview.textContent = "No overview available.";
        return;
    }

    const wrapper = document.createElement("div");
    wrapper.className = "details-overview-wrapper";

    const p = document.createElement("p");
    p.className = "details-overview-text";
    p.textContent = text;

    const btn = document.createElement("button");
    btn.className = "details-overview-more-btn";
    btn.type = "button";
    btn.textContent = "MORE";

    wrapper.appendChild(p);
    wrapper.appendChild(btn);
    detailsOverlayOverview.appendChild(wrapper);

    requestAnimationFrame(() => {
        if (p.scrollHeight <= p.clientHeight + 3) {
            btn.style.display = "none";
            detailsOverlayOverview.classList.add("no-overflow");
        } else {
            if (typeof window.applyGlassSurface === "function") {
                window.applyGlassSurface(btn, window._liquidGlassCardConfig || {});
            }
            btn.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
                detailsOverlayOverview.classList.add("expanded");
                btn.classList.add("fading-out");
                setTimeout(() => {
                    if (typeof window.destroyGlassSurface === "function") window.destroyGlassSurface(btn);
                    btn.remove();
                }, 250);
            };
        }
    });
}

const _logoResultCache = new Map();
const _logoInflight = new Map();

function selectBestLogo(imagesData) {
    if (!imagesData || !imagesData.logos || !imagesData.logos.length) return null;
    const logos = [...imagesData.logos].sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0));
    const findBestInList = (list) => {
        if (!list || !list.length) return null;
        return list.find(l => l.file_path && l.file_path.endsWith('.svg')) || list[0];
    };
    for (const lang of ['en', 'null', 'ja']) {
        const filtered = logos.filter(l => lang === 'null' ? (!l.iso_639_1 || l.iso_639_1 === 'xx') : l.iso_639_1 === lang);
        const best = findBestInList(filtered);
        if (best) return best;
    }
    return findBestInList(logos);
}

async function getLogoPathForItem(type, id) {
    if (!id || !type) return null;
    const resolvedType = type === "tv" ? "tv" : "movie";
    const key = `${resolvedType}_${id}`;

    if (_logoResultCache.has(key)) return _logoResultCache.get(key);
    if (_logoInflight.has(key)) return _logoInflight.get(key);

    const promise = (async () => {
        const imagesData = await fetchFromTMDB(`/${resolvedType}/${id}/images`, {
            include_image_language: "en,null,ja"
        });

        if (!imagesData) return null;

        const result = selectBestLogo(imagesData);
        _logoResultCache.set(key, result);
        return result;
    })().finally(() => _logoInflight.delete(key));

    _logoInflight.set(key, promise);
    return promise;
}

async function openPersonOverlay(personId, fromHistory = false, isBackNav = false) {
    if (!personId) return;
    if (window.detailsCloseTimeout) clearTimeout(window.detailsCloseTimeout);
    if (!detailsOverlay) cacheDOMElements();

    const scrollContainer = detailsOverlay?.querySelector('.details-overlay-scroll-container');
    if (scrollContainer) scrollContainer.scrollTop = 0;

    if (detailsOverlay.classList.contains("active") && (detailsOverlay.dataset.id !== String(personId) || detailsOverlay.dataset.type !== "person") && !isBackNav) {
        window.overlayNavStack.push({
            type: detailsOverlay.dataset.type,
            id: detailsOverlay.dataset.id
        });
    }

    if (detailsOverlayBack) {
        detailsOverlayBack.style.display = "";
        detailsOverlayBack.classList.toggle("hidden", window.overlayNavStack.length === 0);
    }

    const url = new URL(window.location);
    url.searchParams.set("type", "person");
    url.searchParams.set("id", String(personId));
    url.searchParams.delete("s");
    url.searchParams.delete("e");
    if (!fromHistory) history.pushState({ type: "person", id: String(personId) }, "", url);

    preserveCurrentBackground();
    updateOverlayBackgrounds();

    detailsOverlay.classList.add("person-mode", "active");
    document.documentElement.classList.add("overlay-open");
    detailsOverlay.dataset.id = String(personId);
    detailsOverlay.dataset.type = "person";
    detailsOverlay.dataset.colorToken = String((Number(detailsOverlay.dataset.colorToken) || 0) + 1);
    detailsOverlay.style.display = "flex";
    armOverlayAnimatingClass(detailsOverlay, 450);
    destroyOverlayGlass();
    if (detailsOverlayPane) {
        detailsOverlayPane.dataset.justOpened = 'true';
        requestAnimationFrame(() => requestAnimationFrame(() => delete detailsOverlayPane.dataset.justOpened));
        detailsOverlayPane.classList.add("loading-skeletons");
    }

    const dmcaContainer = document.getElementById('dmca-notice-container');
    if (dmcaContainer) dmcaContainer.classList.add('hidden');
    if (scrollContainer) scrollContainer.style.display = '';
    const overlayTitleEl = document.getElementById('details-title');
    if (overlayTitleEl) {
        overlayTitleEl.textContent = "Cast";
        overlayTitleEl.style.display = '';
    }

    const personFactsEl = document.getElementById("overlay-person-facts");
    if (personFactsEl) {
        personFactsEl.innerHTML = "";
        personFactsEl.classList.add("hidden");
    }

    if (detailsOverlayTitleContainer) {
        detailsOverlayTitleContainer.innerHTML = '<div class="skeleton-title-image"></div>';
    }
    if (detailsOverlayOverview) {
        detailsOverlayOverview.innerHTML = '<div class="skeleton-overview-line"></div><div class="skeleton-overview-line short"></div>';
    }
    if (overlayRating) {
        overlayRating.classList.add("skeleton-meta-item");
        overlayRating.textContent = "";
    }
    if (overlayYear) {
        overlayYear.classList.add("skeleton-meta-item");
        overlayYear.textContent = "";
    }

    if (overlayRelatedSection) {
        teardownScrollers(overlayRelatedSection);
        overlayRelatedSection.classList.remove("hidden");
        overlayRelatedSection.innerHTML = "<h2>Known For</h2>";
        const relatedWrapper = document.createElement("div");
        relatedWrapper.className = "scroller-wrapper content-row-wrapper";
        const relatedGrid = document.createElement("div");
        relatedGrid.className = "search-results-grid scroller-grid";
        renderSkeletonGrid(relatedGrid, 8);
        relatedWrapper.appendChild(relatedGrid);
        overlayRelatedSection.appendChild(relatedWrapper);
        if (typeof window.setupScroller === "function") window.setupScroller(relatedWrapper);
    }

    try {
        const data = await fetchFromTMDB(`/person/${personId}`, {
            append_to_response: "combined_credits,images"
        });
        if (!data) {
            detailsOverlayPane?.classList.remove("loading-skeletons");
            return;
        }
        if (detailsOverlay.dataset.id !== String(personId) || detailsOverlay.dataset.type !== "person" || !detailsOverlay.classList.contains("active")) return;

        detailsOverlayPane?.classList.remove("loading-skeletons");
        if (overlayRating) overlayRating.classList.remove("skeleton-meta-item");
        if (overlayYear) overlayYear.classList.remove("skeleton-meta-item");

        const profileUrl = getImagePath(data.profile_path, "l") || getImagePath(data.profile_path, "m") || DEFAULT_HERO_IMAGE_PATH;
        const colorToken = detailsOverlay.dataset.colorToken = String((Number(detailsOverlay.dataset.colorToken) || 0) + 1);
        const paneBg = document.getElementById("details-overlay-pane-bg");

        if (detailsOverlayBackground) {
            detailsOverlayBackground.innerHTML = "";
            detailsOverlayBackground.style.backgroundImage = profileUrl ? `url('${profileUrl}')` : "none";
            detailsOverlayBackground.style.opacity = "1";
        }
        if (paneBg) {
            paneBg.innerHTML = "";
            paneBg.style.backgroundImage = profileUrl ? `url('${getImagePath(data.profile_path, "g") || profileUrl}')` : "none";
        }

        const dynamicColoringEnabled = window.auth ? window.auth.getSetting("vyla_dynamic_coloring", true) : true;
        if (dynamicColoringEnabled && profileUrl) {
            extractDominantColor(profileUrl).then(colors => {
                if (detailsOverlay.dataset.colorToken !== colorToken || !detailsOverlay.classList.contains("active")) return;
                if (colors?.primary) {
                    const { r, g, b } = colors.primary;
                    detailsOverlay.style.setProperty("--dynamic-overlay-bg-rgb", `${r}, ${g}, ${b}`);
                    detailsOverlay.style.setProperty("--dynamic-overlay-gradient", `linear-gradient(to bottom, rgba(${r}, ${g}, ${b}, 0.2) 0%, rgba(${r}, ${g}, ${b}, 0.8) 100%), url('${profileUrl}')`);
                }
            });
        }

        if (detailsOverlayTitleContainer) {
            detailsOverlayTitleContainer.innerHTML = "";
            const titleH2 = document.createElement("h2");
            titleH2.textContent = data.name || "Unknown";
            detailsOverlayTitleContainer.appendChild(titleH2);
        }

        const calcAge = (birth, death) => {
            if (!birth) return null;
            const start = new Date(birth);
            const end = death ? new Date(death) : new Date();
            if (isNaN(start.getTime())) return null;
            let age = end.getFullYear() - start.getFullYear();
            const m = end.getMonth() - start.getMonth();
            if (m < 0 || (m === 0 && end.getDate() < start.getDate())) age--;
            return age >= 0 ? age : null;
        };

        const age = calcAge(data.birthday, data.deathday);
        if (overlayRating) overlayRating.textContent = data.known_for_department || "Cast";
        if (overlayYear) overlayYear.textContent = age != null ? (data.deathday ? `Lived ${age} yrs` : `Age ${age}`) : (data.birthday ? data.birthday.slice(0, 4) : "");

        const rawCredits = [...(data.combined_credits?.cast || []), ...(data.combined_credits?.crew || [])];
        const seenCredits = new Set();
        const uniqueCredits = rawCredits
            .filter(item => {
                if (!item || !item.id || (!item.poster_path && !item.backdrop_path)) return false;
                const mediaType = item.media_type === "tv" ? "tv" : (item.media_type === "movie" ? "movie" : determineContentType(item));
                if (mediaType !== "movie" && mediaType !== "tv") return false;
                const key = `${mediaType}_${item.id}`;
                if (seenCredits.has(key)) return false;
                seenCredits.add(key);
                return true;
            })
            .sort((a, b) => (b.vote_count || 0) * 0.6 + (b.popularity || 0) - ((a.vote_count || 0) * 0.6 + (a.popularity || 0)));

        if (personFactsEl) {
            if (typeof window.destroyGlassSurface === "function") {
                personFactsEl.querySelectorAll(".person-fact-pill").forEach(el => window.destroyGlassSurface(el));
            }
            const facts = [];
            if (data.birthday) facts.push(`<span>Born</span> <strong>${escapeHTML(data.birthday)}</strong>`);
            if (data.place_of_birth) facts.push(`<strong>${escapeHTML(data.place_of_birth)}</strong>`);
            if (uniqueCredits.length > 0) facts.push(`<strong>${uniqueCredits.length}</strong> <span>Credits</span>`);
            if (facts.length > 0) {
                personFactsEl.innerHTML = facts.map(f => `<span class="person-fact-pill">${f}</span>`).join("");
                personFactsEl.classList.remove("hidden");
                if (typeof window.applyGlassSurface === "function") {
                    personFactsEl.querySelectorAll(".person-fact-pill").forEach(el => window.applyGlassSurface(el, window._liquidGlassCardConfig || {}));
                }
            }
        }

        renderOverlayOverview(data.biography || `No biography available for ${data.name || "this person"}.`);

        if (overlayRelatedSection) {
            teardownScrollers(overlayRelatedSection);
            overlayRelatedSection.innerHTML = "";
            const topCredits = uniqueCredits.slice(0, 24);
            if (topCredits.length > 0) {
                overlayRelatedSection.classList.remove("hidden");
                const heading = document.createElement("h2");
                heading.textContent = "Known For";
                const scrollWrapper = document.createElement("div");
                scrollWrapper.className = "scroller-wrapper content-row-wrapper";
                const gridContainer = document.createElement("div");
                gridContainer.id = "overlay-related-grid";
                gridContainer.className = "search-results-grid scroller-grid";
                topCredits.forEach(item => {
                    const card = createContentCard(item);
                    if (card) {
                        card.setAttribute("tabindex", "0");
                        gridContainer.appendChild(card);
                    }
                });
                scrollWrapper.appendChild(gridContainer);
                overlayRelatedSection.appendChild(heading);
                overlayRelatedSection.appendChild(scrollWrapper);
                if (typeof window.setupScroller === "function") window.setupScroller(scrollWrapper);
            } else {
                overlayRelatedSection.classList.add("hidden");
            }
        }
    } catch (error) {
        detailsOverlayPane?.classList.remove("loading-skeletons");
    }
}

window.openPersonOverlay = openPersonOverlay;

async function openDetailsOverlay(type, id, seasonNum = null, episodeNum = null, fromHistory = !1, isBackNav = !1) {
    if (type === "person") {
        return openPersonOverlay(id, fromHistory, isBackNav);
    }
    if (window.detailsCloseTimeout) clearTimeout(window.detailsCloseTimeout);
    if (!detailsOverlay) cacheDOMElements();

    detailsOverlay.classList.remove("person-mode");
    const personFactsEl = document.getElementById("overlay-person-facts");
    if (personFactsEl) {
        personFactsEl.innerHTML = "";
        personFactsEl.classList.add("hidden");
    }
    const overlayTitleElReset = document.getElementById("details-title");
    if (overlayTitleElReset) overlayTitleElReset.textContent = "Details";

    const scrollContainer = detailsOverlay?.querySelector('.details-overlay-scroll-container');
    if (scrollContainer) {
        scrollContainer.scrollTop = 0;
    }

    if (detailsOverlay.classList.contains("active") && (detailsOverlay.dataset.id !== String(id) || detailsOverlay.dataset.type !== type) && !isBackNav) {
        window.overlayNavStack.push({
            type: detailsOverlay.dataset.type,
            id: detailsOverlay.dataset.id
        });
    }

    if (window.overlayNavStack.length > 0) {
        detailsOverlayBack?.classList.remove("hidden");
    } else {
        detailsOverlayBack?.classList.add("hidden");
    }

    const url = new URL(window.location);
    url.searchParams.set("type", type);
    url.searchParams.set("id", id);
    if (!fromHistory) history.pushState({ type, id, seasonNum, episodeNum }, "", url);

    preserveCurrentBackground();
    updateOverlayBackgrounds();

    detailsOverlay.dataset.id = String(id);
    detailsOverlay.dataset.type = type;
    detailsOverlay.dataset.colorToken = String((Number(detailsOverlay.dataset.colorToken) || 0) + 1);
    detailsOverlay.classList.add("active");
    detailsOverlay.style.display = "flex";
    armOverlayAnimatingClass(detailsOverlay, 450);
    destroyOverlayGlass();
    if (detailsOverlayPane) {
        detailsOverlayPane.dataset.justOpened = 'true';
        requestAnimationFrame(() => requestAnimationFrame(() => delete detailsOverlayPane.dataset.justOpened));
    }

    const seasonSelectWrapper = document.querySelector(".season-select-ui-wrapper");
    if (seasonSelectWrapper) seasonSelectWrapper.style.display = type === "tv" ? "" : "none";

    const castSectionEl = document.getElementById("overlay-cast-section");
    if (castSectionEl) {
        teardownScrollers(castSectionEl);
        castSectionEl.style.display = "";
        castSectionEl.classList.remove("hidden");
        const castGrid = document.getElementById("overlay-cast-grid") || overlayCastGrid;
        if (castGrid) renderCastSkeleton(castGrid, 8);
    }

    const episodesSectionEl = document.getElementById("overlay-episodes-section");
    if (episodesSectionEl) {
        episodesSectionEl.style.display = type === "tv" ? "" : "none";
        episodesSectionEl.classList.toggle("hidden", type !== "tv");
    }

    const episodesGridEl = document.getElementById("overlay-episodes-grid");
    if (episodesGridEl && type === "tv") {
        episodesGridEl.className = "episode-grid";
        renderEpisodeSkeleton(episodesGridEl, 6);
    }

    if (overlayTrailersSection) {
        teardownScrollers(overlayTrailersSection);
        overlayTrailersSection.classList.remove("hidden");
        renderTrailerSkeleton(overlayTrailersSection, 4);
    }

    if (overlayRelatedSection) {
        teardownScrollers(overlayRelatedSection);
        overlayRelatedSection.classList.remove("hidden");
        overlayRelatedSection.innerHTML = "<h2>Related</h2>";
        const relatedWrapper = document.createElement("div");
        relatedWrapper.className = "scroller-wrapper content-row-wrapper";
        const relatedGrid = document.createElement("div");
        relatedGrid.className = "search-results-grid scroller-grid";
        renderSkeletonGrid(relatedGrid, 8);
        relatedWrapper.appendChild(relatedGrid);
        overlayRelatedSection.appendChild(relatedWrapper);
        if (typeof window.setupScroller === "function") {
            window.setupScroller(relatedWrapper);
        }
    }

    if (globalDMCAList === null) await getDMCAList();
    const dmcaItem = globalDMCAList.find(item => String(item.id) === String(id) && item.type === type);
    const isDMCA = !!dmcaItem;
    const dmcaContainer = document.getElementById('dmca-notice-container');
    const overlayTitleEl = document.getElementById('details-title');
    const overlayBackEl = document.getElementById('details-overlay-back');
    const trailerToggleEl = document.getElementById('overlay-trailer-toggle-btn');
    const dmcaButton = document.querySelector('.dmca-notice-button');

    if (isDMCA) {
        if (dmcaContainer) dmcaContainer.classList.remove('hidden');
        if (scrollContainer) scrollContainer.style.display = 'none';
        if (detailsOverlayPane) detailsOverlayPane.classList.remove("loading-skeletons");
        if (overlayTitleEl) overlayTitleEl.style.display = 'none';
        if (overlayBackEl) overlayBackEl.style.display = 'none';
        if (trailerToggleEl) trailerToggleEl.style.display = 'none';

        if (dmcaButton) {
            dmcaButton.href = dmcaItem.link || '/';
            dmcaButton.target = "_blank";
        }
        return;
    } else {
        if (dmcaContainer) dmcaContainer.classList.add('hidden');
        if (scrollContainer) scrollContainer.style.display = '';
        if (overlayTitleEl) overlayTitleEl.style.display = '';
        if (overlayBackEl) overlayBackEl.style.display = '';
        if (trailerToggleEl) trailerToggleEl.style.display = '';
    }

    if (detailsOverlayPane) detailsOverlayPane.classList.add("loading-skeletons");

    if (detailsOverlayTitleContainer) {
        detailsOverlayTitleContainer.innerHTML = '<div class="skeleton-title-image"></div>';
    }

    if (detailsOverlayOverview) {
        detailsOverlayOverview.innerHTML = `
            <div class="skeleton-overview-line"></div>
            <div class="skeleton-overview-line short"></div>
        `;
    }

    if (overlayRating) {
        overlayRating.classList.add("skeleton-meta-item");
        overlayRating.textContent = "";
    }
    if (overlayYear) {
        overlayYear.classList.add("skeleton-meta-item");
        overlayYear.textContent = "";
    }
    if (overlayRatingBadge) {
        overlayRatingBadge.classList.add("skeleton-meta-item");
        overlayRatingBadge.textContent = "";
    }

    try {
        const data = await fetchFromTMDB(`/${type}/${id}`, {
            append_to_response: "credits,recommendations,images,videos,content_ratings,release_dates",
            include_image_language: "en,null,ja"
        });

        if (!data) {
            detailsOverlayPane?.classList.remove("loading-skeletons");
            return;
        }

        if (detailsOverlay.dataset.id !== String(id) || !detailsOverlay.classList.contains("active") || detailsOverlay.classList.contains("swipe-closing")) return;
        detailsOverlayPane.classList.remove("loading-skeletons");
        if (scrollContainer) scrollContainer.scrollTop = 0;
        if (overlayRating) overlayRating.classList.remove("skeleton-meta-item");
        if (overlayYear) overlayYear.classList.remove("skeleton-meta-item");
        if (overlayRatingBadge) overlayRatingBadge.classList.remove("skeleton-meta-item");
        const bestLogo = selectBestLogo(data.images);
        if (bestLogo) _logoResultCache.set(`${type === "tv" ? "tv" : "movie"}_${data.id}`, bestLogo);
        await updateOverlayHeader(data, type, bestLogo);
        try {
            const pageTitle = `${data.title || data.name}`;
            const pageDescription = data.overview || "";
            const pageImage = getImagePath(data.poster_path || data.backdrop_path, "l") || null;
            if (typeof updatePageMetadata === "function") updatePageMetadata(pageTitle, pageDescription, pageImage);
        } catch (e) { }

        renderOverlayOverview(data.overview);

        if (overlayPlayBtn) {
            const released = isMediaReleased(data);
            overlayPlayBtn.style.display = "inline-flex";
            if (released) {
                if (typeof window.destroyGlassSurface === "function") window.destroyGlassSurface(overlayPlayBtn);
                overlayPlayBtn.classList.remove("is-unreleased", "disabled");
                overlayPlayBtn.removeAttribute("aria-disabled");
                overlayPlayBtn.innerHTML = 'Play';
                overlayPlayBtn.setAttribute("data-tooltip", "Play");
                overlayPlayBtn.onclick = () => {
                    if (!id || id === 'undefined' || id === 'null') return;
                    openTheatreMode(type, id, data.name || data.title, null, null, data.poster_path, data.backdrop_path, data.release_date || data.first_air_date);
                };
            } else {
                overlayPlayBtn.classList.add("is-unreleased", "disabled");
                overlayPlayBtn.setAttribute("aria-disabled", "true");
                const playContent = overlayPlayBtn.querySelector('.glass-surface__content') || overlayPlayBtn;
                playContent.textContent = "Not Released Yet";
                overlayPlayBtn.setAttribute("data-tooltip", "Not Released Yet");
                if (!overlayPlayBtn.dataset.hasGlass && typeof window.applyGlassSurface === "function") {
                    window.applyGlassSurface(overlayPlayBtn, window._liquidGlassCardConfig || {});
                }
                overlayPlayBtn.onclick = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                };
            }
            setTimeout(() => {
                if (detailsOverlay.classList.contains("active")) {
                    overlayPlayBtn.focus();
                }
            }, 100);
        }

        const moreActionsBtn = document.getElementById("overlay-more-actions-btn");
        const actionsContainer = document.querySelector(".details-overlay-actions");
        const iconActions = actionsContainer?.querySelector(".icon-actions");

        if (moreActionsBtn) {
            moreActionsBtn.setAttribute("tabindex", "0");
            reapplyGlass(moreActionsBtn);
        }

        if (iconActions) {
            reapplyGlass(iconActions, OVERLAY_DROPDOWN_GLASS_CONFIG);
        }

        if (moreActionsBtn && iconActions) {
            iconActions.classList.remove("expanded");
            moreActionsBtn.classList.remove("active");
            moreActionsBtn.setAttribute("aria-expanded", "false");

            if (moreActionsBtn._toggleHandler) {
                moreActionsBtn.removeEventListener("click", moreActionsBtn._toggleHandler);
            }
            if (window._overlayOutsideClickHandler) {
                document.removeEventListener("click", window._overlayOutsideClickHandler);
            }

            const toggleMenu = (e) => {
                e.preventDefault();
                e.stopPropagation();
                const isExpanded = iconActions.classList.toggle("expanded");
                moreActionsBtn.classList.toggle("active", isExpanded);
                moreActionsBtn.setAttribute("aria-expanded", isExpanded ? "true" : "false");
                if (isExpanded) {
                    requestAnimationFrame(() => {
                        iconActions._glassSurfaceInstance?.updateDisplacementMap?.();
                        if (typeof window.requestGlassAdaptiveContrast === "function") {
                            window.requestGlassAdaptiveContrast();
                        }
                    });
                } else {
                    moreActionsBtn.blur();
                }
            };

            const closeExpandedMenu = (e) => {
                if (!iconActions.contains(e.target) && !moreActionsBtn.contains(e.target)) {
                    iconActions.classList.remove("expanded");
                    moreActionsBtn.classList.remove("active");
                    moreActionsBtn.setAttribute("aria-expanded", "false");
                }
            };

            moreActionsBtn._toggleHandler = toggleMenu;
            moreActionsBtn.addEventListener("click", toggleMenu);

            window._overlayOutsideClickHandler = closeExpandedMenu;
            document.addEventListener("click", closeExpandedMenu);
        }

        if (overlayFavoriteBtn) {
            overlayFavoriteBtn.setAttribute("tabindex", "0");
            overlayFavoriteBtn.style.display = "flex";
            overlayFavoriteBtn.onclick = () => toggleSavedItem("favorites", {
                id, type,
                title: data.name || data.title,
                poster_path: data.poster_path,
                backdrop_path: data.backdrop_path,
                release_date: data.release_date || data.first_air_date
            });
        }

        if (overlayWatchLaterBtn) {
            overlayWatchLaterBtn.setAttribute("tabindex", "0");
            overlayWatchLaterBtn.style.display = "flex";
            overlayWatchLaterBtn.onclick = () => toggleSavedItem("watchLater", {
                id, type,
                title: data.name || data.title,
                poster_path: data.poster_path,
                backdrop_path: data.backdrop_path,
                release_date: data.release_date || data.first_air_date
            });
        }

        updateOverlaySavedButtonIcons(type, String(id));
        if (type === "tv") {
            overlayEpisodesSection.classList.remove("hidden");
            loadOverlaySeasonsAndEpisodes(id, data.name, data.seasons, data.poster_path);
        } else {
            overlayEpisodesSection.classList.add("hidden");
        }

        const castContainer = document.getElementById("overlay-cast-grid") || overlayCastGrid;
        const castSection = document.getElementById("overlay-cast-section");
        if (castSection) {
            castSection.classList.remove("hidden");
            castSection.style.display = "";
        }

        loadOverlayTrailers(overlayTrailersSection, data.videos);
        loadOverlayRelated(overlayRelatedSection, data.recommendations);
        loadCast(castContainer, data.credits);

    } catch (error) {
        detailsOverlayPane?.classList.remove("loading-skeletons");
    }
}

function goBackOverlay() {
    if (window.overlayNavStack.length > 0) {
        const prev = window.overlayNavStack.pop();
        if (prev.type === "person") openPersonOverlay(prev.id, true, true);
        else openDetailsOverlay(prev.type, prev.id, null, null, true, true);
    }

    if (window.overlayNavStack.length === 0) {
        detailsOverlayBack?.classList.add("hidden");
    }
}

async function loadCast(container, creditsData = null) {
    if (!container) container = document.getElementById("overlay-cast-grid") || document.querySelector("#overlay-cast-section .cast-grid-overlay");
    if (!container) return;
    const section = container.closest("#overlay-cast-section") || container.parentElement;
    if (!section) return;

    teardownScrollers(section);
    section.querySelectorAll(".scroller-arrow").forEach((el) => el.remove());
    section.classList.remove("scroller-wrapper");
    container.classList.remove("scroller-grid");
    section.classList.remove("hidden");
    section.style.display = "";

    const hasCast = creditsData && creditsData.cast && creditsData.cast.length > 0;
    const hasCrew = creditsData && creditsData.crew && creditsData.crew.length > 0;

    if (hasCast || hasCrew) {
        section.classList.add("scroller-wrapper");
        container.classList.add("scroller-grid");
        container.innerHTML = "";

        const fragment = document.createDocumentFragment();

        if (hasCrew) {
            const directors = creditsData.crew.filter((member) => member.job === "Director");
            directors.forEach((director) => {
                const castCard = document.createElement("div");
                castCard.className = "cast-card director-card";
                castCard.setAttribute("tabindex", "0");
                const profilePic = getImagePath(director.profile_path, "s") || LOCAL_SVG_PLACEHOLDER_CAST;
                castCard.innerHTML = `<img loading="lazy" src="${profilePic}" alt="${escapeHTML(director.name)}" decoding="async" onerror="this.closest('.cast-card')?.remove();"><h3>${escapeHTML(director.name)}</h3><p>Director</p>`;
                if (director.id) {
                    castCard.addEventListener("click", () => openPersonOverlay(director.id));
                }
                fragment.appendChild(castCard);
            });
        }

        if (hasCast) {
            const castToShow = creditsData.cast.slice(0, 24);
            castToShow.forEach((member) => {
                const castCard = document.createElement("div");
                castCard.className = "cast-card";
                castCard.setAttribute("tabindex", "0");
                const profilePic = getImagePath(member.profile_path, "s") || LOCAL_SVG_PLACEHOLDER_CAST;
                const character = member.character || (member.roles && member.roles.length > 0 ? member.roles.map((r) => r.character).join(", ") : "N/A");
                castCard.innerHTML = `<img loading="lazy" src="${profilePic}" alt="${escapeHTML(member.name)}" decoding="async" onerror="this.closest('.cast-card')?.remove();"><h3>${escapeHTML(member.name)}</h3><p>${escapeHTML(character)}</p>`;
                if (member.id) {
                    castCard.addEventListener("click", () => openPersonOverlay(member.id));
                }
                fragment.appendChild(castCard);
            });
        }

        container.appendChild(fragment);
        if (typeof window.setupScroller === "function") window.setupScroller(section);
    } else {
        section.classList.add("hidden");
        section.style.display = "none";
    }
}

const _colorCanvas = document.createElement("canvas");
const _colorCtx = _colorCanvas.getContext("2d", { willReadFrequently: true });
_colorCanvas.width = 32;
_colorCanvas.height = 32;

let _cachedBlendTarget = null;
function invalidateBlendTargetCache() { _cachedBlendTarget = null; }
function getBlendTarget() {
    if (_cachedBlendTarget) return _cachedBlendTarget;
    const defaultBg = getComputedStyle(document.documentElement)
        .getPropertyValue("--background-color-page")
        .trim()
        .split(",")
        .map(Number);
    _cachedBlendTarget = defaultBg.length === 3 && defaultBg.every(n => !isNaN(n)) ? defaultBg : [0, 0, 0];
    return _cachedBlendTarget;
}

function applyHeroColor(rgb, snapImmediate = false, backdropUrl = null) {
    if (document.body.classList.contains("minimal-mode-active") || !(window.auth?.getSetting?.("vyla_carousel_enabled", true) ?? true)) {
        window.heroColorRgb = null;
        document.body.style.setProperty("--current-body-bg", "var(--background-color-page)");
        document.body.style.removeProperty("--body-hero-bg");
        document.body.style.removeProperty("--hero-gradient");
        document.body.classList.remove("has-dynamic-bg");
        if (typeof refreshBodyTrailer === "function") refreshBodyTrailer(null, false);
        return;
    }
    const isSearchActive =
        document.body.dataset.pageContext === "home" &&
        document
            .getElementById("inline-search-view")
            ?.classList.contains("hidden") === !1;
    if (!rgb) {
        window.heroColorRgb = null;
        document.body.style.setProperty("--current-body-bg", "var(--background-color-page)");
        if (!isSearchActive)
            document.body.style.removeProperty("--current-body-bg-override");
        document.body.style.removeProperty("--body-hero-bg");
        document.body.classList.remove("has-dynamic-bg");
        refreshBodyTrailer(null, false);
        return;
    }
    window.heroColorRgb = rgb;
    if (!isSearchActive)
        document.body.style.removeProperty("--current-body-bg-override");

    const trailerEnabled = window.auth?.getSetting?.("vylaTrailerBackground", false);
    const trailerKey = window.homePageCarousel?.currentItem?.hero_trailer_key;
    const hasTrailer = trailerEnabled && Boolean(trailerKey);

    if (hasTrailer) {
        document.body.style.setProperty("--body-hero-bg", "none");
        refreshBodyTrailer(trailerKey, true);
    } else {
        refreshBodyTrailer(null, false);
        if (backdropUrl) {
            const blurUrl = backdropUrl.includes("image.tmdb.org")
                ? backdropUrl.replace(/\/t\/p\/(original|w1280|w780|w500|w342|w185)\//, "/t/p/w92/")
                : backdropUrl;
            document.body.style.setProperty("--body-hero-bg", `url('${blurUrl}')`);
        }
    }

    document.body.classList.add("has-dynamic-bg");

    const { r, g, b } = rgb;
    document.body.style.setProperty("--current-body-bg", `${r}, ${g}, ${b}`);
}

const _colorCache = new Map();
const _COLOR_CACHE_MAX = 60;

function extractDominantColor(imageUrl) {
    if (!imageUrl) return Promise.resolve(null);
    if (_colorCache.has(imageUrl)) {
        return Promise.resolve(_colorCache.get(imageUrl));
    }
    return new Promise((resolve) => {
        let processedUrl = imageUrl;
        if (processedUrl.includes("image.tmdb.org")) {
            processedUrl = processedUrl.replace(/\/t\/p\/(original|w1280|w780|w500|w342|w185)\//, "/t/p/w92/");
            processedUrl += (processedUrl.includes("?") ? "&" : "?") + "cors=1";
        }
        const img = new Image();
        const timeout = setTimeout(() => { img.onload = null; img.onerror = null; resolve(null); }, 2500);
        img.onload = () => {
            clearTimeout(timeout);
            try {
                _colorCtx.clearRect(0, 0, 32, 32);
                _colorCtx.drawImage(img, 0, 0, 32, 32);
                const data = _colorCtx.getImageData(0, 0, 32, 32).data;
                let r = 0, g = 0, b = 0, c = 0;
                const start = 16 * 32 * 4;
                for (let i = start; i < data.length; i += 4) {
                    if (data[i + 3] < 100) continue;
                    r += data[i]; g += data[i + 1]; b += data[i + 2]; c++;
                }
                if (!c) return resolve(null);
                const res = { primary: { r: Math.round(r / c), g: Math.round(g / c), b: Math.round(b / c) } };
                if (_colorCache.size >= _COLOR_CACHE_MAX) {
                    _colorCache.delete(_colorCache.keys().next().value);
                }
                _colorCache.set(imageUrl, res);
                resolve(res);
            } catch { resolve(null); }
        };
        img.onerror = () => { clearTimeout(timeout); resolve(null); };
        img.crossOrigin = "anonymous";
        img.src = processedUrl;
    });
}

function renderTrailerIframe(key) {
    const paneBg = document.getElementById("details-overlay-pane-bg");
    if (paneBg) {
        const existingPane = paneBg.querySelector(".hero-video-background");
        if (existingPane) { existingPane.src = ""; existingPane.remove(); }
    }

    if (detailsOverlayBackground) {
        const existing = detailsOverlayBackground.querySelector(".hero-video-background");
        if (existing && existing.dataset.key === key) return;
        if (existing) { existing.src = ""; existing.remove(); }
        const iframe = document.createElement("iframe");
        iframe.className = "hero-video-background";
        iframe.dataset.key = key;
        iframe.src = `https://www.youtube.com/embed/${key}?autoplay=1&mute=1&controls=0&modestbranding=1&rel=0&loop=1&playlist=${key}&playsinline=1&enablejsapi=1`;
        iframe.frameBorder = "0";
        iframe.setAttribute("allow", "autoplay; encrypted-media; fullscreen");
        iframe.style.opacity = "1";
        detailsOverlayBackground.appendChild(iframe);
    }
}

function destroyOverlayGlass() {
    if (typeof destroyGlassSurface !== 'function') return;
    [
        overlayRatingBadge,
        overlayPlayBtn,
        document.getElementById("overlay-more-actions-btn"),
        document.querySelector(".overlay-more-dropdown")
    ].forEach(el => {
        if (el) destroyGlassSurface(el);
    });
}

function armOverlayAnimatingClass(el, ms) {
    if (!el) return;
    el.classList.add('is-animating');
    clearTimeout(el._animTimeout);
    el._animTimeout = setTimeout(() => {
        el.classList.remove('is-animating');
    }, ms);
}

async function openTheatreMode(type, id, title, season, episode, posterPath, backdropPath = null, releaseDate = null) {
    let resumeUpdatedAt = null;
    const bannedItem = Array.isArray(globalBannedList)
        ? globalBannedList.find(b => String(b.id) === String(id) && b.type === type)
        : null;

    if (bannedItem) {
        if (window.auth && typeof window.auth.showCustomConfirm === "function") {
            const shouldClose = await window.auth.showCustomConfirm({
                title: "Content Notice",
                message: bannedItem.message || "This title is flagged.",
                okText: "Close",
                cancelText: "Dismiss",
                isDestructive: false
            });
            if (shouldClose) return;
        }
    }

    if (type === "tv" && season == null && episode == null) {
        const resumeEntry = Object.values(window.auth?.currentUser?.watchProgress || {})
            .filter(entry =>
                String(entry.id) === String(id) &&
                entry.type === "tv" &&
                Number.isInteger(Number(entry.season)) &&
                Number(entry.season) >= 0 &&
                Number.isInteger(Number(entry.episode)) &&
                Number(entry.episode) > 0
            )
            .sort((a, b) => Number(b.last_updated || 0) - Number(a.last_updated || 0))[0];
        if (resumeEntry) {
            season = Number(resumeEntry.season);
            episode = Number(resumeEntry.episode);
            resumeUpdatedAt = Number(resumeEntry.last_updated) || null;
        }
    }

    loadContent(type, id, title, season, episode, posterPath, backdropPath, releaseDate);

    const savedSource = window.auth.getSetting("vylaPlayerSource", "vylaapi");
    const savedSourceOnly = String(window.auth.getSetting("vyla_player_source_only", "") || "").trim();
    const legacyCnoOnly = window.auth.getSetting("vyla_cno_only", false) === true
        || window.auth.getSetting("vyla_cno_only", false) === "true";
    const sourceOnly = savedSourceOnly || (legacyCnoOnly ? "cno" : "");

    const config = window.PLAYER_SOURCES_CONFIG || [];

    const defaultSource = config.find(
        s => s.id.toLowerCase() === (savedSource || "").toLowerCase()
    ) || config.find(s => s.id === "vylaapi");
    const source = sourceOnly
        ? config.find(s => s.id === "vylaapi") || defaultSource
        : defaultSource;

    if (!config.find(s => s.id.toLowerCase() === (savedSource || "").toLowerCase()) && source) {
        window.auth.updateSetting("vylaPlayerSource", source.id);
    }

    const fallbackSource = source || { id: "vylaapi", urls: { movie: "/?id={id}", tv: "/?id={id}&season={season}&episode={episode}" } };

    let playerUrl;

    if (type === "movie") {
        playerUrl = fallbackSource.urls.movie.replace("{id}", id);
    } else {
        playerUrl = fallbackSource.urls.tv
            .replace("{id}", id)
            .replace("{season}", season ?? 1)
            .replace("{episode}", episode ?? 1);
    }

    if (fallbackSource.id === "vylaapi") {
        const target = new URL(playerUrl, window.location.origin);
        if (sourceOnly === "cno") {
            target.searchParams.set("cnoOnly", "1");
        } else if (sourceOnly) {
            target.searchParams.set("sourceOnly", sourceOnly);
        }
        if (resumeUpdatedAt) target.searchParams.set("resumeUpdatedAt", String(resumeUpdatedAt));
        playerUrl = target.toString();
    }

    const isMobile =
        /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
        window.matchMedia("(pointer: coarse)").matches;

    if (isMobile) {
        window.location.href = playerUrl;
    } else {
        window.open(playerUrl, "_blank");
    }
}

function loadOverlayTrailers(container, videosData) {
    if (!container) return;
    teardownScrollers(container);
    container.innerHTML = "";
    const youtubeTrailers =
        videosData?.results
            ?.filter(
                (v) => v.site === "YouTube" && ["Trailer", "Teaser"].includes(v.type),
            )
            .sort((a, b) => {
                if (a.type === "Trailer" && b.type !== "Trailer") return -1;
                if (a.type !== "Trailer" && b.type === "Trailer") return 1;
                return 0;
            })
            .slice(0, 10) || [];

    if (youtubeTrailers.length > 0) {
        container.classList.remove("hidden");
        const title = document.createElement("h2");
        title.textContent = "Trailers";

        const scrollWrapper = document.createElement("div");
        scrollWrapper.className = "scroller-wrapper";

        const gridContainer = document.createElement("div");
        gridContainer.id = "overlay-trailers-grid";
        gridContainer.className = "scroller-grid overlay-grid";

        scrollWrapper.appendChild(gridContainer);
        container.appendChild(title);
        container.appendChild(scrollWrapper);

        const currentBackdrop = window._currentOverlayItemData
            ? getImagePath(window._currentOverlayItemData.backdrop_path || window._currentOverlayItemData.poster_path, "m")
            : null;

        youtubeTrailers.forEach((trailer) => {
            const trailerCard = document.createElement("div");
            trailerCard.className = "content-card";
            trailerCard.setAttribute("tabindex", "0");
            const maxResUrl = `https://img.youtube.com/vi/${trailer.key}/hqdefault.jpg`,
                hqUrl = `https://img.youtube.com/vi/${trailer.key}/mqdefault.jpg`,
                fallback = currentBackdrop || hqUrl || LOCAL_SVG_PLACEHOLDER_TRAILER,
                glowUrl = window.VYLA_IS_IOS ? `https://img.youtube.com/vi/${trailer.key}/default.jpg` : maxResUrl;

            trailerCard.innerHTML = `
                <div class="card-link">
                    <div class="card-poster-wrapper">
                        <img class="content-card-poster" src="${maxResUrl}" alt="${escapeHTML(trailer.name)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${fallback}';">
                    </div>
                    <div class="card-gradient" style="background-image: url('${glowUrl}'), url('${fallback}');"></div>
                    <div class="card-content">
                        <span class="sub-header">TRAILER</span>
                        <h4 class="episode-title">${escapeHTML(trailer.name)}</h4>
                        <div class="card-footer">
                            <span class="duration">▶ 1m</span>
                            <button type="button" class="more-btn" aria-label="More options">•••</button>
                        </div>
                    </div>
                </div>
            `;

            const cardLink = trailerCard.querySelector(".card-link");
            if (cardLink) {
                cardLink.addEventListener("click", (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    openTrailerModal(trailer.key);
                });
            }
            gridContainer.appendChild(trailerCard);
        });

        if (typeof window.setupScroller === "function") {
            window.setupScroller(scrollWrapper);
        }
    } else {
        container.classList.add("hidden");
    }
}

function renderTrailerSkeleton(container, count = 4) {
    if (!container) return;
    container.classList.remove("hidden");
    const scrollWrapper = document.createElement("div");
    scrollWrapper.className = "scroller-wrapper";
    const gridContainer = document.createElement("div");
    gridContainer.id = "overlay-trailers-grid";
    gridContainer.className = "scroller-grid overlay-grid";
    for (let i = 0; i < count; i++) {
        const card = document.createElement("div");
        card.className = "content-card skeleton-loading";
        card.innerHTML = `
            <div class="card-link">
                <div class="card-poster-wrapper">
                    <div class="skeleton-card" style="width: 100%; height: 100%;"></div>
                </div>
                <div class="card-content">
                    <div class="skeleton-text" style="width: 50px; height: 10px; margin-bottom: 6px;"></div>
                    <div class="skeleton-title-placeholder" style="width: 75%; height: 16px; margin-bottom: 8px;"></div>
                    <div class="card-footer">
                        <div class="skeleton-text" style="width: 35px; height: 12px;"></div>
                    </div>
                </div>
            </div>
        `;
        gridContainer.appendChild(card);
    }
    scrollWrapper.appendChild(gridContainer);
    container.innerHTML = "<h2>Trailers</h2>";
    container.appendChild(scrollWrapper);
    if (typeof window.setupScroller === "function") {
        window.setupScroller(scrollWrapper);
    }
}

function loadOverlayRelated(container, recommendationsData) {
    if (!container) return;

    teardownScrollers(container);
    container.innerHTML = "";

    const items =
        recommendationsData?.results
            ?.filter((item) => item.backdrop_path || item.poster_path)
            .slice(0, 15) || [];

    if (items.length === 0) {
        container.classList.add("hidden");
        return;
    }

    container.classList.remove("hidden");

    const title = document.createElement("h2");
    title.textContent = "Related";

    const scrollWrapper = document.createElement("div");
    scrollWrapper.className = "scroller-wrapper content-row-wrapper";
    scrollWrapper.id = "related-scroll-wrapper";

    const gridContainer = document.createElement("div");
    gridContainer.id = "overlay-related-grid";
    gridContainer.className = "search-results-grid scroller-grid";

    scrollWrapper.appendChild(gridContainer);

    container.appendChild(title);
    container.appendChild(scrollWrapper);

    items.forEach((item) => {
        const card = createContentCard(item);

        if (card) {
            card.setAttribute("tabindex", "0");
            gridContainer.appendChild(card);
        }
    });

    if (typeof window.setupScroller === "function") {
        window.setupScroller(scrollWrapper);
    }
}

async function getTrailerKeyForItem(type, id) {
    if (!type || !id) return null;
    try {
        const videosData = await fetchFromTMDB(`/${type}/${id}/videos`);
        if (videosData?.results) {
            const ytVideos = videosData.results.filter(
                (v) =>
                    v.site === "YouTube" &&
                    (v.type === "Trailer" || v.type === "Teaser"),
            ),
                isPortrait = window.innerHeight > window.innerWidth,
                isShort = (name) =>
                    name.toLowerCase().includes("short") ||
                    name.toLowerCase().includes("vertical") ||
                    name.toLowerCase().includes("tiktok");
            let selectedTrailer = isPortrait
                ? ytVideos.find((v) => isShort(v.name)) ||
                ytVideos.find((v) => v.type === "Trailer") ||
                ytVideos[0]
                : ytVideos.find((v) => !isShort(v.name) && v.type === "Trailer") ||
                ytVideos.find((v) => v.type === "Trailer") ||
                ytVideos[0];
            return selectedTrailer?.key || null;
        }
    } catch (error) { }
    return null;
}

function updateHeroBannerAddButtonIcon() {
    if (!window.homePageCarousel || !window.homePageCarousel.currentItem) return;
    const item = window.homePageCarousel.currentItem;
    const heroAddBtn = document.getElementById("heroBannerAddBtn");
    if (!heroAddBtn) return;

    const icon = heroAddBtn.querySelector("i");
    if (!icon) return;

    if (!window.auth?.currentUser) {
        icon.className = "fas fa-plus";
        heroAddBtn.setAttribute("data-tooltip", "Add to Watchlist");
        return;
    }

    const watchLaterList = window.auth.currentUser.watchLater || [];
    const itemType = item.type || item.media_type || (item.first_air_date ? "tv" : "movie");
    const isWatchLater = watchLaterList.some(f => String(f.id) === String(item.id) && f.type === itemType);
    icon.className = isWatchLater ? "fas fa-check" : "fas fa-plus";
    heroAddBtn.setAttribute("data-tooltip", isWatchLater ? "In Watchlist" : "Add to Watchlist");
}

function updateHeroBannerDisplay(heroConfig, displayData) {
    if (!heroConfig || !heroConfig.container || !displayData) return;

    const rawTextTitles = window.auth.getSetting("vyla_text_titles", false);
    const useTextTitles = rawTextTitles === true || rawTextTitles === "true";
    const posterUrl = getImagePath(displayData.poster_path, "m") || LOCAL_SVG_PLACEHOLDER_CARD;
    const backdropUrl = getImagePath(displayData.backdrop_path, "l") || getImagePath(displayData.poster_path, "l") || DEFAULT_HERO_IMAGE_PATH;
    const trailerEnabled = window.auth.getSetting("vylaTrailerBackground", false);

    if (heroConfig.background) {
        const bgEl = heroConfig.background;
        const morphStage = bgEl.querySelector(".morph-stage");
        bgEl.querySelectorAll("iframe.hero-video-background").forEach(f => {
            f.src = "";
            f.remove();
        });
        if (!morphStage) {
            bgEl.style.backgroundImage = `url('${backdropUrl}')`;
        }
        bgEl.style.opacity = "1";
        if (trailerEnabled && displayData.hero_trailer_key) {
            const iframe = document.createElement("iframe");
            iframe.className = "hero-video-background";
            iframe.src = `https://www.youtube.com/embed/${displayData.hero_trailer_key}?autoplay=1&mute=1&controls=0&modestbranding=1&rel=0&loop=1&playlist=${displayData.hero_trailer_key}&playsinline=1&enablejsapi=1`;
            iframe.frameBorder = "0";
            iframe.style.opacity = "1";
            bgEl.appendChild(iframe);
            refreshBodyTrailer(displayData.hero_trailer_key, true);
        } else {
            refreshBodyTrailer(null, false);
        }
    }

    const posterImg = document.getElementById("heroPosterImage");
    const posterContainer = document.getElementById("heroPosterContainer");

    if (posterImg && posterContainer) {
        if (displayData.poster_path) {
            posterImg.fetchPriority = "high";
            posterImg.src = posterUrl;
            posterImg.onerror = () => {
                posterImg.src = LOCAL_SVG_PLACEHOLDER_CARD;
            };
            posterImg.onload = () => {
                posterImg.classList.remove("hidden");
                posterContainer.classList.remove("loading-state", "hidden");
            };
        } else {
            posterImg.classList.add("hidden");
            posterImg.style.display = "none";
            posterContainer.classList.add("hidden");
        }
    }

    if (heroConfig.playBtn) {
        const released = isMediaReleased(displayData);
        if (released) {
            if (typeof window.destroyGlassSurface === "function") window.destroyGlassSurface(heroConfig.playBtn);
            heroConfig.playBtn.classList.remove("is-unreleased", "disabled");
            heroConfig.playBtn.removeAttribute("aria-disabled");
            heroConfig.playBtn.innerHTML = 'Play';
            heroConfig.playBtn.setAttribute("data-tooltip", "Play");
            heroConfig.playBtn.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (displayData.id) {
                    openTheatreMode(displayData.type, displayData.id, displayData.title, null, null, displayData.poster_path, displayData.backdrop_path, displayData.release_date || displayData.first_air_date);
                }
            };
        } else {
            heroConfig.playBtn.classList.add("is-unreleased", "disabled");
            heroConfig.playBtn.setAttribute("aria-disabled", "true");
            const playContent = heroConfig.playBtn.querySelector('.glass-surface__content') || heroConfig.playBtn;
            playContent.textContent = "Not Released Yet";
            heroConfig.playBtn.setAttribute("data-tooltip", "Not Released Yet");
            if (!heroConfig.playBtn.dataset.hasGlass && typeof window.applyGlassSurface === "function") {
                window.applyGlassSurface(heroConfig.playBtn, window._liquidGlassCardConfig || {});
            }
            heroConfig.playBtn.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
            };
        }
    }

    if (heroConfig.addBtn) {
        heroConfig.addBtn.style.display = "";
        heroConfig.addBtn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (displayData.id) {
                toggleSavedItem("watchLater", {
                    id: displayData.id,
                    type: displayData.type,
                    title: displayData.title,
                    poster_path: displayData.poster_path,
                    backdrop_path: displayData.backdrop_path,
                    release_date: displayData.release_date || displayData.first_air_date
                });
            }
        };
        updateHeroBannerAddButtonIcon();
    }

    if (heroConfig.infoBtn) {
        heroConfig.infoBtn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (displayData.id) {
                openDetailsOverlay(displayData.type, displayData.id);
            }
        };
    }

    if (heroConfig.title) {
        const titleKey = `${displayData.type}_${displayData.id}`;
        const existingLogo = heroConfig.title.querySelector("img.hero-image-title");
        if (!useTextTitles && heroConfig.title.dataset.itemKey === titleKey && heroConfig.title.dataset.textMode === "false" && existingLogo) {
            return;
        }
        heroConfig.title.innerHTML = "";
        heroConfig.title.dataset.itemKey = titleKey;
        heroConfig.title.dataset.textMode = String(useTextTitles);

        const renderFallbackText = () => {
            if (heroConfig.title.dataset.itemKey !== titleKey) return;
            heroConfig.title.innerHTML = "";
            const h1 = document.createElement("h1");
            h1.textContent = displayData.title || "";
            heroConfig.title.appendChild(h1);
        };

        const renderLogoImage = (filePath) => {
            const cleanLogo = filePath.replace(/^\//, "");
            const imgTitle = document.createElement("img");
            imgTitle.className = "hero-image-title";
            imgTitle.alt = "";
            imgTitle.decoding = "async";
            imgTitle.style.opacity = "0";
            imgTitle.onload = () => {
                if (heroConfig.title.dataset.itemKey !== titleKey) return;
                imgTitle.style.opacity = "";
            };
            imgTitle.onerror = () => {
                displayData._noLogoFallback = true;
                renderFallbackText();
            };
            imgTitle.src = `https://image.tmdb.org/t/p/original/${cleanLogo}`;
            heroConfig.title.appendChild(imgTitle);
        };

        const cleanLogo = displayData.logo_object?.file_path ? displayData.logo_object.file_path.replace(/^\//, "") : null;
        if (!useTextTitles && cleanLogo) {
            renderLogoImage(cleanLogo);
        } else if (!useTextTitles && displayData.id && !displayData.logo_object && !displayData._noLogoFallback) {
            if (typeof getLogoPathForItem === "function") {
                getLogoPathForItem(displayData.type, displayData.id).then(logo => {
                    if (heroConfig.title.dataset.itemKey !== titleKey) return;
                    if (logo?.file_path) {
                        displayData.logo_object = logo;
                        renderLogoImage(logo.file_path);
                    } else {
                        displayData._noLogoFallback = true;
                        renderFallbackText();
                    }
                }).catch(() => {
                    displayData._noLogoFallback = true;
                    renderFallbackText();
                });
            } else {
                displayData._noLogoFallback = true;
                renderFallbackText();
            }
        } else {
            renderFallbackText();
        }
    }

    if (heroConfig.overview) {
        heroConfig.overview.innerHTML = "";
        const overviewContainer = document.createElement("div");
        overviewContainer.className = "overview-container";
        const textElement = document.createElement("p");
        textElement.className = "overview-text";
        textElement.textContent = displayData.overview || "";
        textElement.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleHeroTextExpanded(heroConfig);
        };
        overviewContainer.appendChild(textElement);
        heroConfig.overview.appendChild(overviewContainer);
    }
}

function toggleHeroTextExpanded(heroConfig) {
    const content = heroConfig.container?.querySelector(".hero-banner-content") || heroConfig.title?.closest(".hero-banner-content");
    if (!content) return;
    const expanding = !content.classList.contains("text-expanded");

    if (window.innerWidth <= 909) {
        if (expanding) {
            const rect = content.getBoundingClientRect();
            const currentCenter = rect.left + rect.width / 2;
            const targetCenter = window.innerWidth / 2;
            content.style.setProperty("--hero-center-shift", `${targetCenter - currentCenter}px`);
        } else {
            content.style.setProperty("--hero-center-shift", "0px");
        }
    }

    content.classList.toggle("text-expanded", expanding);
    document.body.classList.toggle("hero-text-expanded", expanding);

    if (expanding) {
        window.homePageCarousel?.pause();
    } else {
        window.homePageCarousel?.resume();
    }
}