function parsePathAndParams() {
    const path = window.location.pathname,
        search = window.location.search,
        pathSegments = path.split("/").filter(Boolean);
    let pageId = pathSegments[0] || "home";
    if (pageId === "/" || pathSegments.length === 0 || pageId === "movies" || pageId === "tv-shows") pageId = "home";
    const urlParams = new URLSearchParams(search);
    let extraParam = Object.fromEntries(urlParams.entries());
    if (pathSegments[0] === "search" && pathSegments[1]) {
        pageId = "home";
        extraParam.inlineSearchQuery = decodeURIComponent(pathSegments[1].replace(/\+/g, " "));
    } else if (pathSegments[0] === "search" && urlParams.get("q")) {
        pageId = "home";
        extraParam.inlineSearchQuery = urlParams.get("q");
    }
    if (extraParam.page) extraParam.page = parseInt(extraParam.page, 10);
    if (extraParam.s) extraParam.s = parseInt(extraParam.s, 10);
    if (extraParam.e) extraParam.e = parseInt(extraParam.e, 10);
    return {
        pageId: pageId,
        params: extraParam
    };
}

async function startApp() {
    if (window._startAppCalled) return;
    window._startAppCalled = true;

    if (typeof getDMCAList === "function") getDMCAList();

    const urlParams = new URLSearchParams(window.location.search),
        {
            pageId: pageIdFromUrl,
            params: extraParam
        } = parsePathAndParams(),
        deepLinkType = urlParams.get("type") || extraParam.deepLinkType,
        deepLinkId = urlParams.get("id") || extraParam.deepLinkId,
        pageContext = document.body.dataset.pageContext;

    const isInitialSearchRoute = window.location.pathname.startsWith("/search");
    const isInitialSettingsRoute = window.location.pathname.startsWith("/settings");
    if (pageContext) {
        if (isInitialSearchRoute) {
            loadPageContent("home", extraParam);
            window.openSearchPage?.(
                extraParam.inlineSearchQuery || urlParams.get("q") || "",
                urlParams.get("mode") || "titles",
                false
            );
        } else if (isInitialSettingsRoute) {
            loadPageContent("home", extraParam);
            window.settingsManager?.open({ fromHistory: true });
        } else {
            await loadPageContent(pageContext, extraParam);
        }
    }

    if (deepLinkId) {
        if (typeof cacheDOMElements === "function") cacheDOMElements();
        if (typeof openDetailsOverlay === "function") {
            let deepLinkResolvedType = deepLinkType;
            const season = urlParams.get("season") || urlParams.get("s");
            const episode = urlParams.get("episode") || urlParams.get("e");

            if (!deepLinkResolvedType) {
                if (season || episode) {
                    deepLinkResolvedType = "tv";
                } else {
                    try {
                        const movie = await fetchFromTMDB(`/movie/${encodeURIComponent(deepLinkId)}`, { language: "en-US" });
                        if (movie) {
                            deepLinkResolvedType = "movie";
                        } else {
                            const tv = await fetchFromTMDB(`/tv/${encodeURIComponent(deepLinkId)}`, { language: "en-US" });
                            if (tv) deepLinkResolvedType = "tv";
                        }
                    } catch (_) {}
                }
            }

            if (deepLinkResolvedType) {
                await openDetailsOverlay(
                    deepLinkResolvedType,
                    deepLinkId,
                    deepLinkResolvedType === "tv" ? season : null,
                    deepLinkResolvedType === "tv" ? episode : null,
                    true
                );

                setTimeout(async () => {
                    try {
                        const data = await fetchFromTMDB(
                            `/${deepLinkResolvedType}/${encodeURIComponent(deepLinkId)}`,
                            { language: "en-US", append_to_response: "images" }
                        );
                        if (data && typeof openTheatreMode === "function") {
                            openTheatreMode(
                                deepLinkResolvedType,
                                deepLinkId,
                                data.title || data.name,
                                deepLinkResolvedType === "tv" ? season : null,
                                deepLinkResolvedType === "tv" ? episode : null,
                                data.poster_path,
                                data.backdrop_path,
                                data.release_date || data.first_air_date
                            );
                        }
                    } catch (_) {}
                }, 500);
            }
        }
    }

    const scrollPos = sessionStorage.getItem("vyla_scroll_position");
    if (scrollPos) {
        requestAnimationFrame(() => {
            window.scrollTo(0, parseInt(scrollPos, 10));
        });
        sessionStorage.removeItem("vyla_scroll_position");
    }
}

function createContentCard(item) {
    if (!item) return null;

    const card = document.createElement("div");

    const itemId = String(item.id);
    const type = (item.media_type || item.type || determineContentType(item) || "unknown").toLowerCase();

    let isBlocked = false;
    if (typeof globalDMCAList !== "undefined" && globalDMCAList) {
        isBlocked = globalDMCAList.some(b => String(b.id) === itemId && b.type === type);
    }

    card.dataset.id = itemId;
    card.dataset.type = type;
    card.classList.add("content-card");
    card.setAttribute("tabindex", "0");
    card.setAttribute("role", "link");
    if (isBlocked) card.classList.add("dmca-blocked");

    const title = isBlocked ? "Content Blocked" : (item.title || item.name || "Untitled");

    const imagePath = item.poster_path || item.backdrop_path;
    const posterUrl = imagePath
        ? getImagePath(imagePath, "s")
        : LOCAL_SVG_PLACEHOLDER_CARD;
    const backdropPath = item.backdrop_path && item.backdrop_path !== item.poster_path ? item.backdrop_path : null;
    const backdropUrl = backdropPath ? getImagePath(backdropPath, "h") : null;

    const canHoverPreview = window.matchMedia("(hover: hover) and (pointer: fine)").matches || window.isTVDevice?.();
    const rawTextTitles = window.auth?.getSetting?.("vyla_text_titles", false);
    const useTextTitles = rawTextTitles === true || rawTextTitles === "true";
    const released = isMediaReleased(item);

    card.innerHTML = `
        <a class="card-link" href="/${type}/${itemId}" tabindex="-1" aria-label="View details for ${escapeHTML(title)}">            
        <div class="card-poster-wrapper">
                <img class="content-card-poster portrait"
                     src="${posterUrl}"
                     data-original-src="${escapeHTML(posterUrl)}"
                     data-fallback-src="${escapeHTML(LOCAL_SVG_PLACEHOLDER_CARD)}"
                     alt="${escapeHTML(title)}"
                     width="162" height="243"
                     loading="lazy"
                     decoding="async"
                     onerror="this.dataset.loadFailed='true';this.onerror=null;this.src=this.dataset.fallbackSrc">
                ${backdropUrl && canHoverPreview ? `
                <img class="content-card-poster landscape"
                     data-src="${backdropUrl}"
                     alt=""
                     width="540" height="304"
                     decoding="async"
                     aria-hidden="true"
                     onerror="this.style.display='none'">
                ` : ''}

                    <div class="card-hover-title">
                        <span class="card-hover-title-text" style="${useTextTitles ? "" : "display:none;"}">${escapeHTML(title)}</span>
                        <div class="card-actions">
                        ${shouldShowDetailsModal() ? (released ? `
                        <button class="card-play-btn" aria-label="Play ${escapeHTML(title)}" data-tooltip="Play">
                            <i class="fas fa-play"></i> Play
                        </button>
                        ` : `
                        <button class="card-play-btn is-unreleased disabled" aria-disabled="true" aria-label="Not Released Yet" data-tooltip="Not Released Yet">
                            Not Released Yet
                        </button>
                        `) : ''}
                        <button class="favorite-toggle" aria-label="Add to favorites" data-tooltip="Favorite">
                            <i class="far fa-star"></i>
                        </button>
                    </div>
                </div>
            </div>
        </a>
    `;

    card.querySelector(".card-link").addEventListener("click", e => {
        e.preventDefault();
        e.stopPropagation();
        if (!shouldShowDetailsModal()) {
            if (!released) {
                openDetailsOverlay(type, itemId);
                return;
            }
            const playBtn = card.querySelector(".card-play-btn");
            if (playBtn && playBtn.style.display !== "none") {
                playBtn.click();
                return;
            }
            openTheatreMode(type, itemId, title, null, null, item.poster_path, item.backdrop_path, item.release_date || item.first_air_date);
            return;
        }
        openDetailsOverlay(type, itemId);
    });

    const playBtn = card.querySelector(".card-play-btn");
    if (playBtn) {
        playBtn.addEventListener("click", e => {
            e.preventDefault();
            e.stopPropagation();

            if (!released) return;
            if (!itemId || itemId === 'undefined' || itemId === 'null') return;

            openTheatreMode(type, itemId, title, null, null, item.poster_path, item.backdrop_path, item.release_date || item.first_air_date);
        });
    }

    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches || window.isTVDevice?.()) {
        setupCardHoverPreview(card, {
            itemId,
            type,
            title,
            posterUrl,
            backdropUrl,
            overview: item.overview || ""
        });
    }

    const favoriteBtn = card.querySelector(".favorite-toggle");

    favoriteBtn?.addEventListener("click", e => {
        e.preventDefault();
        e.stopPropagation();
        toggleSavedItem("favorites", {
            id: itemId,
            type,
            title,
            poster_path: item.poster_path || item.backdrop_path || null,
            release_date: item.release_date || item.first_air_date || null
        });
    });

    return card;
}

function setupCardHoverPreview(card, { itemId, type, title, posterUrl, backdropUrl, overview }) {
    const img = card.querySelector(".content-card-poster");
    const wrapper = card.querySelector(".card-poster-wrapper");
    const titleContainer = card.querySelector(".card-hover-title");
    const metaEl = card.querySelector(".content-card-meta");
    if (!img || !wrapper) return;

    let hoverTimeout = null;
    let mediaTimeout = null;
    let trailerAbort = null;
    let logoAbort = null;
    let hoverToken = 0;
    let originalMetaText = metaEl ? metaEl.textContent : "";
    let isExpanded = false;
    let collapseTimer = null;

    const clearTrailer = () => {
        clearTimeout(card._trailerTimer);
        if (trailerAbort) {
            trailerAbort.aborted = true;
            trailerAbort = null;
        }
        const iframe = wrapper.querySelector(".card-hover-trailer");
        if (iframe) {
            iframe.src = "";
            iframe.remove();
        }
    };

    const loadTrailer = async (token) => {
        const trailerEnabled = window.auth ? window.auth.getSetting("vylaTrailerBackground", false) : false;
        if (!trailerEnabled || !backdropUrl) return;
        const abortFlag = { aborted: false };
        trailerAbort = abortFlag;
        try {
            const key = await getTrailerKeyForItem(type, itemId);
            if (abortFlag.aborted || token !== hoverToken || !card.classList.contains("hover-expanded")) return;
            if (!key) return;
            const iframe = document.createElement("iframe");
            iframe.className = "card-hover-trailer";
            iframe.src = `https://www.youtube.com/embed/${key}?autoplay=1&mute=1&controls=0&modestbranding=1&rel=0&loop=1&playlist=${key}&playsinline=1&enablejsapi=1&origin=${window.location.origin}`;
            iframe.frameBorder = "0";
            iframe.setAttribute("allow", "autoplay; encrypted-media");
            wrapper.appendChild(iframe);
            iframe.onload = () => {
                if (!abortFlag.aborted && token === hoverToken) requestAnimationFrame(() => iframe.classList.add("visible"));
            };
        } catch (e) { }
    };

    const getTitleContentNode = () => titleContainer?.querySelector(".card-hover-title-text, .card-hover-title-logo") || null;

    const isTextTitleMode = () => {
        const val = window.auth?.getSetting?.("vyla_text_titles", false);
        return val === true || val === "true";
    };

    const showFallbackCardText = () => {
        const current = getTitleContentNode();
        if (current && current.classList.contains("card-hover-title-text")) {
            current.dataset.logoFallback = "true";
            current.style.display = "";
            current.style.opacity = "1";
            current.style.visibility = "visible";
        }
    };

    const loadTitleLogo = async (token) => {
        if (!titleContainer) return;
        const abortFlag = { aborted: false };
        logoAbort = abortFlag;
        const useTextTitles = isTextTitleMode();

        if (useTextTitles) {
            const text = titleContainer.querySelector(".card-hover-title-text");
            if (text) {
                text.style.display = "";
                text.style.opacity = "1";
                text.style.visibility = "visible";
            }
            return;
        }

        const text = titleContainer.querySelector(".card-hover-title-text");
        if (text && text.dataset.logoFallback !== "true") {
            text.style.display = "none";
        }

        try {
            const logo = await getLogoPathForItem(type, itemId, null);
            if (abortFlag.aborted || token !== hoverToken || !card.classList.contains("hover-expanded")) return;
            if (logo?.file_path) {
                const logoImg = document.createElement("img");
                logoImg.className = "card-hover-title-logo";
                logoImg.alt = "";
                logoImg.decoding = "async";
                if (logo.aspect_ratio) logoImg.style.aspectRatio = logo.aspect_ratio;
                logoImg.onload = () => {
                    if (abortFlag.aborted || token !== hoverToken || !card.classList.contains("hover-expanded")) return;
                    const current = getTitleContentNode();
                    if (current) current.replaceWith(logoImg);
                    else titleContainer.prepend(logoImg);
                };
                logoImg.onerror = () => {
                    if (abortFlag.aborted || token !== hoverToken || !card.classList.contains("hover-expanded")) return;
                    showFallbackCardText();
                };
                logoImg.src = getImagePath(logo.file_path, "m");
            } else {
                showFallbackCardText();
            }
        } catch (e) {
            if (!abortFlag.aborted && token === hoverToken && card.classList.contains("hover-expanded")) {
                showFallbackCardText();
            }
        }
    };

    const handleExpand = () => {
        if (isExpanded) return;
        clearTimeout(hoverTimeout);
        clearTimeout(collapseTimer);
        clearTimeout(mediaTimeout);
        hoverToken++;
        const token = hoverToken;

        if (!card.isConnected) return;
        isExpanded = true;

        const baseHeight = Math.round(wrapper.offsetHeight || wrapper.getBoundingClientRect().height || 0);
        if (baseHeight > 0) {
            wrapper.style.height = `${baseHeight}px`;
            wrapper.dataset.baseHeight = String(baseHeight);
        }

        card.classList.add("hover-expanded");
        wrapper.classList.add("hover-expanded");

        const playBtn = card.querySelector(".card-play-btn");
        if (playBtn && playBtn.style.display !== "none" && !playBtn.dataset.hasGlass && typeof window.applyGlassSurface === "function") {
            window.applyGlassSurface(playBtn, window._liquidGlassCardConfig || {});
        }

        const useTextTitles = isTextTitleMode();
        if (!useTextTitles && titleContainer) {
            const currentText = titleContainer.querySelector(".card-hover-title-text");
            if (currentText && currentText.dataset.logoFallback !== "true") {
                currentText.style.display = "none";
                currentText.style.opacity = "0";
                currentText.style.visibility = "hidden";
            }
        }

        if (metaEl && overview) metaEl.textContent = overview;

        const landscapeImg = wrapper.querySelector(".content-card-poster.landscape");
        if (landscapeImg && !landscapeImg.getAttribute("src") && landscapeImg.dataset.src) {
            landscapeImg.src = landscapeImg.dataset.src;
        }

        loadTitleLogo(token);

        clearTimeout(card._trailerTimer);
        card._trailerTimer = setTimeout(() => {
            if (token === hoverToken && card.classList.contains("hover-expanded")) {
                loadTrailer(token);
            }
        }, 900);
    };

    const handleCollapse = () => {
        clearTimeout(hoverTimeout);
        clearTimeout(mediaTimeout);
        clearTimeout(collapseTimer);
        hoverToken++;
        if (logoAbort) { logoAbort.aborted = true; logoAbort = null; }
        if (!isExpanded && !card.classList.contains("hover-expanded")) return;

        isExpanded = false;
        clearTrailer();

        const lockedHeight = wrapper.dataset.baseHeight || Math.round(wrapper.offsetHeight || 0);
        if (lockedHeight) {
            wrapper.style.height = `${lockedHeight}px`;
        }

        card.classList.remove("hover-expanded");
        wrapper.classList.remove("hover-expanded");

        if (metaEl) metaEl.textContent = originalMetaText;

        if (titleContainer) {
            const current = getTitleContentNode();
            const textSpan = document.createElement("span");
            textSpan.className = "card-hover-title-text";
            textSpan.textContent = title || "";
            textSpan.style.display = isTextTitleMode() ? "" : "none";
            if (current) current.replaceWith(textSpan);
            else titleContainer.prepend(textSpan);
        }

        let cleanupDone = false;
        const completeCollapse = () => {
            if (cleanupDone) return;
            cleanupDone = true;
            card.removeEventListener("transitionend", onEnd);
            if (!isExpanded && !card.classList.contains("hover-expanded")) {
                wrapper.style.height = "";
                delete wrapper.dataset.baseHeight;
            }
        };

        const onEnd = (e) => {
            if (e.propertyName === "width") completeCollapse();
        };

        card.addEventListener("transitionend", onEnd);
        collapseTimer = setTimeout(completeCollapse, 380);
    };

    card.addEventListener("mouseenter", () => {
        if (window.innerWidth <= 768) return;
        clearTimeout(hoverTimeout);
        hoverTimeout = setTimeout(handleExpand, 0);
    });

    card.addEventListener("mouseleave", () => {
        if (window.innerWidth <= 768) return;
        clearTimeout(hoverTimeout);
        handleCollapse();
    });

    card.addEventListener("focus", () => {
        if (!document.documentElement.classList.contains("tv-mode")) return;
        if (card.closest("#history-grid, #favorites-grid, #watch-later-grid")) return;
        handleExpand();
    });

    card.addEventListener("blur", () => {
        if (!document.documentElement.classList.contains("tv-mode")) return;
        if (card.closest("#history-grid, #favorites-grid, #watch-later-grid")) return;
        handleCollapse();
    });
}

function renderEpisodeSkeleton(container, count = 6) {
    if (!container) return;
    container.innerHTML = "";
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
        const card = document.createElement("div");
        card.className = "content-card skeleton-loading";
        card.innerHTML = `
            <div class="card-link">
                <div class="card-poster-wrapper">
                    <div class="skeleton-card" style="width: 100%; height: 100%;"></div>
                </div>
                <div class="card-content">
                    <div class="skeleton-text" style="width: 55px; height: 10px; margin-bottom: 6px;"></div>
                    <div class="skeleton-title-placeholder" style="width: 80%; height: 16px; margin-bottom: 8px;"></div>
                    <div class="card-footer">
                        <div class="skeleton-text" style="width: 40px; height: 12px;"></div>
                    </div>
                </div>
            </div>
        `;
        frag.appendChild(card);
    }
    container.appendChild(frag);
}

function renderContentGrid(container, results, noResultsMessage) {
    if (!container) return;

    const oldGrids = container.querySelectorAll(".scroller-grid, .search-results-grid, #overlay-trailers-grid");
    oldGrids.forEach(g => {
        if (g._resizeObserver) {
            g._resizeObserver.disconnect();
            g._resizeObserver = null;
        }
    });

    if (container._resizeObserver) {
        container._resizeObserver.disconnect();
        container._resizeObserver = null;
    }

    const safeResults = Array.isArray(results) ? results : [];

    if (safeResults.length === 0) {
        return;
    }

    container.classList.remove("autoscroll-enabled");

    const fragment = document.createDocumentFragment();

    for (const item of safeResults) {
        if (!item || typeof item.id === "undefined" || item.id === null) continue;

        const type = (item.media_type || item.type || determineContentType(item) || "").toLowerCase();
        if (type !== "movie" && type !== "tv") continue;

        const cardElement = createContentCard(item);
        if (cardElement) fragment.appendChild(cardElement);
    }

    const previousChildren = Array.from(container.children);
    container.appendChild(fragment);
    previousChildren.forEach(child => {
        child.querySelectorAll('.card-play-btn[data-has-glass]').forEach(el => {
            if (typeof destroyGlassSurface === 'function') destroyGlassSurface(el);
        });
        if (child._resizeObserver) {
            child._resizeObserver.disconnect();
            child._resizeObserver = null;
        }
        child.remove();
    });

    if (window.auth?.currentUser) {
        updateAllFavoriteAndWatchLaterIcons(container);
    }
}

function setupContentRowScrollers() {
    if (typeof window.setupAllScrollers === "function") {
        window.setupAllScrollers();
    }
}

function updateOverlaySavedButtonIcons(type = null, id = null) {
    const activeType = type || detailsOverlay?.dataset?.type;
    const activeId = id || detailsOverlay?.dataset?.id;
    if (!activeType || !activeId) return;
    if (!window.auth?.currentUser) {
        if (overlayFavoriteBtn) {
            overlayFavoriteBtn.classList.remove("active");
            overlayFavoriteBtn.querySelector("i").className = "far fa-heart";
            const favLabel = overlayFavoriteBtn.querySelector(".more-menu-label");
            if (favLabel) favLabel.textContent = "Like";
        }
        if (overlayWatchLaterBtn) {
            overlayWatchLaterBtn.classList.remove("active");
            overlayWatchLaterBtn.querySelector("i").className = "far fa-bookmark";
            const wlLabel = overlayWatchLaterBtn.querySelector(".more-menu-label");
            if (wlLabel) wlLabel.textContent = "Watch Later";
        }
        return;
    }
    const favoritesList = window.auth.currentUser.favorites || [];
    const watchLaterList = window.auth.currentUser.watchLater || [];
    const isFavorite = (itemType, itemId) => favoritesList.some(f => String(f.id) === String(itemId) && f.type === itemType);
    const isWatchLater = (itemType, itemId) => watchLaterList.some(wl => String(wl.id) === String(itemId) && wl.type === itemType);

    if (overlayFavoriteBtn) {
        const fav = isFavorite(activeType, activeId);
        overlayFavoriteBtn.classList.toggle("active", fav);
        overlayFavoriteBtn.querySelector("i").className = fav ? "fas fa-heart" : "far fa-heart";
        const favLabel = overlayFavoriteBtn.querySelector(".more-menu-label");
        if (favLabel) favLabel.textContent = fav ? "Liked" : "Like";
    }
    if (overlayWatchLaterBtn) {
        const wl = isWatchLater(activeType, activeId);
        overlayWatchLaterBtn.classList.toggle("active", wl);
        overlayWatchLaterBtn.querySelector("i").className = wl ? "fas fa-bookmark" : "far fa-bookmark";
        const wlLabel = overlayWatchLaterBtn.querySelector(".more-menu-label");
        if (wlLabel) wlLabel.textContent = wl ? "In Watchlist" : "Watch Later";
    }
}

function updateAllFavoriteAndWatchLaterIcons(scope = document) {
    if (!auth.currentUser) return;
    const favoritesList = auth.currentUser.favorites || [];
    const watchLaterList = auth.currentUser.watchLater || [];

    const favSet = new Set(favoritesList.map(f => `${f.type}-${f.id}`));
    const wlSet = new Set(watchLaterList.map(wl => `${wl.type}-${wl.id}`));

    scope.querySelectorAll(".content-card[data-id][data-type]").forEach(card => {
        const id = card.dataset.id;
        const type = card.dataset.type;
        if (!id || !type) return;
        const key = `${type}-${id}`;

        const favBtn = card.querySelector(".favorite-toggle");
        const wlBtn = card.querySelector(".watch-later-toggle");

        if (favBtn) {
            const isFav = favSet.has(key);
            const favIcon = favBtn.querySelector("i");
            if (favIcon) favIcon.className = isFav ? "fas fa-star" : "far fa-star";
            favBtn.dataset.tooltip = isFav ? "Remove Favorite" : "Favorite";
        }
        if (wlBtn) {
            const isWl = wlSet.has(key);
            const wlIcon = wlBtn.querySelector("i");
            if (wlIcon) wlIcon.className = isWl ? "fas fa-bookmark" : "far fa-bookmark";
            wlBtn.dataset.tooltip = isWl ? "In Watchlist" : "Watchlist";
        }
    });



    if (window.homePageCarousel && window.homePageCarousel.currentItem) {
        const item = window.homePageCarousel.currentItem;
        const heroAddBtn = document.getElementById("heroBannerAddBtn");
        if (heroAddBtn) {
            const icon = heroAddBtn.querySelector("i");
            if (icon) {
                const itemType = item.type || item.media_type || (item.first_air_date ? "tv" : "movie");
                const isWl = wlSet.has(`${itemType}-${item.id}`);
                icon.className = isWl ? "fas fa-check" : "fas fa-plus";
                heroAddBtn.dataset.tooltip = isWl ? "In Watchlist" : "Add to Watchlist";
            }
        }
    }
}

async function toggleSavedItem(storageType, item) {
    try {
        if (!window.auth || !window.auth.currentUser) {
            if (typeof showNotification === "function") showNotification("Please wait for the app to finish loading and try again.", "info");
            return;
        }

        const isFav = storageType === "favorites";
        const listName = isFav ? "Favorites" : "Watchlist";

        const resolvedType = (item.type || item.media_type || (item.first_air_date ? "tv" : "movie")).toLowerCase();
        const standardizedItem = {
            id: String(item.id),
            type: resolvedType,
            title: item.title || item.name || "Untitled Item",
            poster_path: item.poster_path || null,
            backdrop_path: item.backdrop_path || null,
            release_date: item.release_date || item.first_air_date || null
        };

        const list = isFav ? window.auth.currentUser.favorites : window.auth.currentUser.watchLater;
        const wasSaved = (list || []).some(i => String(i.id) === standardizedItem.id && i.type === standardizedItem.type);

        try {
            const syncFn = isFav ? window.auth.toggleFavorite : window.auth.toggleWatchLater;
            if (typeof syncFn !== "function") {
                if (typeof showNotification === "function") showNotification(`"${standardizedItem.title}" could not be saved, please refresh and try again.`, "error");
                return;
            }

            await syncFn.call(window.auth, standardizedItem);

            if (wasSaved) {
                if (typeof showNotification === "function") showNotification(`"${standardizedItem.title}" removed from ${listName}.`, "remove");
            } else {
                if (typeof showNotification === "function") showNotification(`"${standardizedItem.title}" added to ${listName}.`, "add");
            }
        } catch (syncErr) {
            if (typeof showNotification === "function") showNotification(`"${standardizedItem.title}" failed to save, please try again.`, "error");
            return;
        }

        if (typeof updateAllFavoriteAndWatchLaterIcons === "function") updateAllFavoriteAndWatchLaterIcons();
        if (typeof updateOverlaySavedButtonIcons === "function") updateOverlaySavedButtonIcons();
        if (typeof updateHeroBannerAddButtonIcon === "function") updateHeroBannerAddButtonIcon();

        const pageContext = document.body.dataset?.pageContext;
        if (pageContext === "favorites" && typeof renderFavoritesRow === "function") renderFavoritesRow();
        else if (pageContext === "watch-later" && typeof renderWatchLaterRow === "function") renderWatchLaterRow();
        else if (pageContext === "home") {
            requestAnimationFrame(() => {
                if (typeof renderFavoritesRow === "function") renderFavoritesRow();
                if (typeof renderWatchLaterRow === "function") renderWatchLaterRow();
            });
        }
        window.dispatchEvent(new CustomEvent("user-lists-updated"));

    } catch (e) {
        if (typeof showNotification === "function") showNotification("An unexpected error occurred.", "error");
    }
}

async function loadContent(type, id, title, season = null, episode = null, poster_path = null, backdrop_path = null, release_date = null) {
    if (!auth.currentUser) return;
    if (!id || id === 'undefined' || id === 'null') return;

    const stringId = String(id);
    const resolvedSeason = type === "tv" ? (season ?? null) : null;
    const resolvedEpisode = type === "tv" ? (episode ?? null) : null;

    currentPlayerState.id = stringId;
    currentPlayerState.type = type;
    currentPlayerState.title = title;
    currentPlayerState.season = resolvedSeason;
    currentPlayerState.episode = resolvedEpisode;
    currentPlayerState.poster_path = poster_path;

    const watchProgress = auth.currentUser.watchProgress || {};
    const key = resolvedSeason != null ? `${stringId}-${resolvedSeason}-${resolvedEpisode}` : stringId;
    const existing = watchProgress[key] || watchProgress[stringId] || {};
    const existingProgress = typeof existing.progress === "number" ? existing.progress : 0;
    const existingDuration = typeof existing.duration === "number" ? existing.duration : 0;

    try {
        const playbackMetadata = JSON.parse(localStorage.getItem("vylaPlaybackMetadata") || "{}");
        playbackMetadata[stringId] = {
            id: stringId,
            type,
            title: title || existing.title || "Untitled",
            poster_path: poster_path || existing.poster_path || null,
            backdrop_path: backdrop_path || existing.backdrop_path || null,
            release_date: release_date || existing.release_date || null
        };
        localStorage.setItem("vylaPlaybackMetadata", JSON.stringify(playbackMetadata));
    } catch (error) { }

    if (typeof window.auth.updateWatchProgress === "function") {
        window.auth.updateWatchProgress({
            id: stringId,
            type: type || existing.type,
            title: title || existing.title || "Untitled",
            poster_path: poster_path || existing.poster_path || null,
            backdrop_path: backdrop_path || existing.backdrop_path || null,
            release_date: release_date || existing.release_date || null,
            season: resolvedSeason,
            episode: resolvedEpisode
        }, existingProgress, existingDuration);
    }
}

function storeDefaultMetadata() {
    defaultMetadata.title = document.title;
    defaultMetadata.description = document.querySelector('meta[name="description"]')?.getAttribute("content") || "";
    defaultMetadata.ogTitle = document.querySelector('meta[property="og:title"]')?.getAttribute("content") || "";
    defaultMetadata.ogDescription = document.querySelector('meta[property="og:description"]')?.getAttribute("content") || "";
    defaultMetadata.ogImage = document.querySelector('meta[property="og:image"]')?.getAttribute("content") || "";
}

function updatePageMetadata(title, description, imageUrl) {
    document.title = title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute("content", description);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute("content", title);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute("content", description);
    const ogImage = document.querySelector('meta[property="og:image"]');
    if (ogImage && imageUrl) ogImage.setAttribute("content", imageUrl);
}

function openTrailerModal(youtubeKey) {
    if (trailerModal && trailerModalIframe) {
        trailerModalIframe.src =
            `https://www.youtube.com/embed/${youtubeKey}` +
            `?autoplay=1&mute=1&rel=0&playsinline=1&controls=0&modestbranding=1&iv_load_policy=3&fs=0&disablekb=1`;

        trailerModalIframe.setAttribute(
            "allow",
            "autoplay; encrypted-media; fullscreen; picture-in-picture"
        );

        trailerModal.classList.add("active");
        document.body.style.overflow = "hidden";
    }
}

function closeTrailerModal() {
    if (trailerModal && trailerModalIframe) {
        trailerModalIframe.src = "";
        trailerModal.classList.remove("active");
        document.body.style.overflow = "";
    }
}

const pwaInstallBanner = document.getElementById("pwa-install-banner"),
    pwaInstallMessage = document.getElementById("pwa-install-message"),
    pwaInstallButton = document.getElementById("pwa-install-button"),
    pwaDismissButton = document.getElementById("pwa-dismiss-button");

const PWA_PROMPT_DISMISSED_KEY = "vylaPwaPromptDismissed";

function isAppInstalled() {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === !0;
}

function hasDismissedPwaPrompt() {
    return window.auth ? window.auth.getSetting(PWA_PROMPT_DISMISSED_KEY, !1) : !1;
}

function showPwaInstallPrompt() {
    if (isAppInstalled() || hasDismissedPwaPrompt()) {
        if (pwaInstallBanner) pwaInstallBanner.classList.add("hidden");
        return;
    }
    const isMobile = /Mobi|Android/i.test(navigator.userAgent),
        isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) && !window.MSStream,
        isAndroid = /Android/i.test(navigator.userAgent);
    let message = "",
        showInstallButton = !1;
    if (deferredInstallPrompt) {
        message = "<strong>Install Ascida as an App!</strong><br>Click the 'Install App' button or look for the <i class='fas fa-download pwa-icon-inline'></i> icon in your address bar for a better, fullscreen experience.";
        showInstallButton = !0;
    } else if (isIOS) message = "<strong>Get the Ascida App!</strong><br>Tap the <i class='fas fa-share-square pwa-icon-inline'></i> (Share) icon, then scroll down and tap 'Add to Home Screen'.";
    else if (isAndroid) message = "<strong>Add Ascida to Home!</strong><br>Tap your browser's menu <i class='fas fa-ellipsis-v pwa-icon-inline'></i> (three dots) and select 'Add to Home screen' or 'Install app'.";
    else if (isMobile) message = "<strong>Get the Ascida App!</strong><br>Use your browser's 'Add to Home Screen' or 'Install app' feature for easy access.";
    else {
        if (pwaInstallBanner) pwaInstallBanner.classList.add("hidden");
        return;
    }
    if (message && pwaInstallBanner && pwaInstallMessage && pwaInstallButton) {
        pwaInstallMessage.innerHTML = message;
        pwaInstallButton.classList.toggle("hidden", !showInstallButton);
        pwaInstallBanner.classList.remove("hidden");
    } else if (pwaInstallBanner) pwaInstallBanner.classList.add("hidden");
}

window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredInstallPrompt = event;
});
if (pwaInstallButton) pwaInstallButton.addEventListener("click", async () => {
    if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const {
            outcome
        } = await deferredInstallPrompt.userChoice;
        if (outcome === "accepted") {
            if (pwaInstallBanner) pwaInstallBanner.classList.add("hidden");
            deferredInstallPrompt = null;
        }
    }
});
if (pwaDismissButton && pwaInstallBanner) pwaDismissButton.addEventListener("click", () => {
    pwaInstallBanner.classList.add("hidden");
    window.auth?.updateSetting(PWA_PROMPT_DISMISSED_KEY, !0);
});
window.addEventListener("appinstalled", () => {
    if (pwaInstallBanner) pwaInstallBanner.classList.add("hidden");
    deferredInstallPrompt = null;
    window.auth?.updateSetting(PWA_PROMPT_DISMISSED_KEY, !1);
});