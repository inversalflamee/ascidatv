async function loadPageContent(pageId, params = {}) {
    const currentCarousel = (homePageCarousel?.init ? homePageCarousel : null);
    if (pageId !== "home" && currentCarousel && typeof currentCarousel.destroy === "function") {
        currentCarousel.destroy();
        homePageCarousel = null;
        window.homePageCarousel = null;
    }
    activePageHeroConfig = getHeroConfigForPage(pageId);
    if (activePageHeroConfig?.defaultLoader && pageId !== "home") await activePageHeroConfig.defaultLoader(params);
    if (pageId === "home") {
        loadHomePageContent();
    }
}

function resetDetailsOverlayDynamicState() {
    if (detailsOverlay) {
        detailsOverlay.style.removeProperty("--dynamic-overlay-bg-rgb");
        detailsOverlay.style.removeProperty("--dynamic-overlay-gradient");
    }
    if (detailsOverlayPane) {
        detailsOverlayPane.classList.remove("has-dynamic-bg", "has-dynamic-gradient");
        detailsOverlayPane.style.removeProperty("backdrop-filter");
        detailsOverlayPane.style.removeProperty("-webkit-backdrop-filter");
    }
    if (detailsOverlayBackground) {
        const iframe = detailsOverlayBackground.querySelector("iframe");
        if (iframe) {
            if (iframe._cleanup) iframe._cleanup();
            else iframe.src = "";
        }
        detailsOverlayBackground.innerHTML = "";
        detailsOverlayBackground.style.backgroundImage = "";
        detailsOverlayBackground.style.opacity = "";
    }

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

    const seasonWrapper = document.querySelector(".season-select-ui-wrapper");
    if (seasonWrapper) seasonWrapper.style.display = "";

    const castSection = document.getElementById("overlay-cast-section");
    if (castSection) {
        castSection.style.display = "";
        castSection.classList.remove("hidden");
    }

    const episodesSection = document.getElementById("overlay-episodes-section");
    if (episodesSection) {
        episodesSection.style.display = "";
        episodesSection.classList.remove("scroller-wrapper");
        episodesSection.querySelectorAll(".scroller-arrow").forEach(el => el.remove());
    }

    const episodesGrid = document.getElementById("overlay-episodes-grid");
    if (episodesGrid) episodesGrid.className = "episode-grid";
}

function closeDetailsOverlay(updateHistory = true) {
    if (!detailsOverlay || !detailsOverlay.classList.contains("active")) return;

    window.overlayNavStack = [];
    detailsOverlay.dataset.colorToken = String((Number(detailsOverlay.dataset.colorToken) || 0) + 1);

    if (window._overlayOutsideClickHandler) {
        document.removeEventListener("click", window._overlayOutsideClickHandler);
        window._overlayOutsideClickHandler = null;
    }

    if (updateHistory) {
        const url = new URL(window.location.href);
        url.searchParams.delete("type");
        url.searchParams.delete("id");
        url.searchParams.delete("s");
        url.searchParams.delete("e");
        history.replaceState(null, "", url.href);
    }

    detailsOverlay.classList.remove("active", "is-animating", "person-mode");
    if (typeof destroyOverlayGlass === "function") destroyOverlayGlass();
    if (detailsOverlayBack) detailsOverlayBack.classList.add("hidden");
    if (!document.querySelector("#settings-overlay.active, #login-modal-overlay.active, #media-preview-modal.active")) {
        document.documentElement.classList.remove("overlay-open");
        document.body.classList.remove("overlay-open");
    }

    document.body.style.removeProperty("--overlay-body-bg");
    preservedOverlayBackground = null;

    const mobileContainer = document.getElementById("mobile-source-container");
    if (mobileContainer) {
        mobileContainer.style.display = "none";
        const dropdown = document.getElementById("download-dropdown-wrapper");
        if (dropdown) dropdown.remove();
    }

    try {
        if (typeof updatePageMetadata === "function") updatePageMetadata(defaultMetadata.title || document.title, defaultMetadata.description || "", defaultMetadata.ogImage || "");
    } catch (e) { }

    if (window.detailsCloseTimeout) clearTimeout(window.detailsCloseTimeout);
    window.detailsCloseTimeout = setTimeout(() => {
        if (detailsOverlay.classList.contains("active")) return;
        detailsOverlay.style.display = "none";
        resetDetailsOverlayDynamicState();
        if (detailsOverlayTitleContainer) detailsOverlayTitleContainer.innerHTML = "";
        if (overlayEpisodesGrid) overlayEpisodesGrid.innerHTML = "";
        if (overlayCastGrid) overlayCastGrid.innerHTML = "";
        if (overlayTrailersGrid) overlayTrailersGrid.innerHTML = "";
        if (overlayRelatedSection) overlayRelatedSection.innerHTML = "";
        if (detailsOverlayOverview) detailsOverlayOverview.textContent = "";
        detailsOverlay.dataset.id = "";
        detailsOverlay.dataset.type = "";
    }, 320);
}

function loadMovieTabData() {
    if (homeMoviesLoaded) return;
    homeMoviesLoaded = !0;
    const sections = [{
        key: "tmdb_movies_latest",
        el: document.getElementById("movies-latest-grid"),
        ep: "/movie/now_playing",
        p: {
            region: "US",
            page: 1
        },
        msg: "No movies in cinemas found.",
        sl: 20
    },
    {
        key: "tmdb_movies_4k",
        el: document.getElementById("movies-4k-grid"),
        ep: "/discover/movie",
        p: {
            sort_by: "popularity.desc",
            "vote_count.gte": 500,
            "vote_average.gte": 7,
            page: 1
        },
        msg: "No 4K releases found.",
        sl: 20
    },
    {
        key: "tmdb_movies_top_rated",
        el: document.getElementById("movies-top-rated-grid"),
        ep: "/movie/top_rated",
        p: {
            region: "US",
            page: 1
        },
        msg: "No top rated movies found.",
        sl: 20
    }
    ];
    sections.forEach(section => {
        if (section.el) {
            const rowWrapper = section.el.closest('.content-row-wrapper');
            if (rowWrapper) {
                rowWrapper.dataset.endpoint = section.ep;
                rowWrapper.dataset.params = JSON.stringify(section.p);
                rowWrapper.dataset.rowPage = "1";
            }
            renderSkeletonGrid(section.el, 10);
            fetchAndCache(section.key, () => fetchFromTMDB(section.ep, section.p), 3).then(data => {
                const results = Array.isArray(data?.results) ? data.results : [];
                const validResults = results.filter(item => item && item.id).slice(0, section.sl);
                renderContentGrid(section.el, validResults, section.msg);
                if (rowWrapper && typeof window.setupScroller === "function") window.setupScroller(rowWrapper);
            }).catch(() => {
                section.el.innerHTML = "";
            });
        }
    });
    const providerSelect = document.getElementById("movies-provider-select");
    if (providerSelect) providerSelect.dispatchEvent(new Event("change"));
    const genreSelect = document.getElementById("movies-genre-select");
    if (genreSelect) genreSelect.dispatchEvent(new Event("change"));
}

function loadTvShowTabData() {
    if (homeTvShowsLoaded) return;
    homeTvShowsLoaded = !0;

    const sections = [{
        key: "tmdb_tv_on_the_air_en",
        el: document.getElementById("tv-on-the-air-grid"),
        ep: "/tv/on_the_air",
        p: { page: 1, language: "en-US" },
        msg: "No shows on the air found.",
        sl: 20
    },
    {
        key: "tmdb_tv_top_rated_en",
        el: document.getElementById("tv-top-rated-grid"),
        ep: "/tv/top_rated",
        p: { page: 1, language: "en-US" },
        msg: "No top rated shows found.",
        sl: 20
    },
    {
        key: "tmdb_tv_popular_en",
        el: document.getElementById("tv-popular-grid"),
        ep: "/tv/popular",
        p: { page: 1, language: "en-US" },
        msg: "No popular shows found.",
        sl: 20
    }];

    sections.forEach(section => {
        if (section.el) {
            const rowWrapper = section.el.closest('.content-row-wrapper');
            if (rowWrapper) {
                rowWrapper.dataset.endpoint = section.ep;
                rowWrapper.dataset.params = JSON.stringify(section.p);
                rowWrapper.dataset.rowPage = "1";
            }
            renderSkeletonGrid(section.el, 10);
            fetchAndCache(section.key, () => fetchFromTMDB(section.ep, section.p), 3)
                .then(data => {
                    const results = Array.isArray(data?.results) ? data.results : [];
                    const validResults = results
                        .filter(item => item.poster_path || item.backdrop_path)
                        .slice(0, section.sl);

                    renderContentGrid(section.el, validResults, section.msg);
                    if (rowWrapper && typeof window.setupScroller === "function") window.setupScroller(rowWrapper);
                }).catch(() => {
                    section.el.innerHTML = "";
                });
        }
    });

    const providerSelect = document.getElementById("tv-provider-select");
    if (providerSelect) providerSelect.dispatchEvent(new Event("change"));
    const genreSelect = document.getElementById("tv-genre-select");
    if (genreSelect) genreSelect.dispatchEvent(new Event("change"));
}

let homeAnimeLoaded = false;
function loadAnimeTabData() {
    if (homeAnimeLoaded) return;
    homeAnimeLoaded = true;

    const sections = [
        {
            key: "tmdb_anime_trending",
            el: document.getElementById("anime-trending-grid"),
            ep: "/discover/tv",
            p: { with_genres: "16", with_original_language: "ja", sort_by: "popularity.desc", page: 1 },
            msg: "No trending anime found.",
            sl: 20
        },
        {
            key: "tmdb_anime_top_rated",
            el: document.getElementById("anime-top-rated-grid"),
            ep: "/discover/tv",
            p: { with_genres: "16", with_original_language: "ja", sort_by: "vote_average.desc", "vote_count.gte": 100, page: 1 },
            msg: "No top rated anime found.",
            sl: 20
        },
        {
            key: "tmdb_anime_movies",
            el: document.getElementById("anime-movies-grid"),
            ep: "/discover/movie",
            p: { with_genres: "16", with_original_language: "ja", sort_by: "popularity.desc", page: 1 },
            msg: "No anime movies found.",
            sl: 20
        }
    ];

    sections.forEach(section => {
        if (section.el) {
            const rowWrapper = section.el.closest('.content-row-wrapper');
            if (rowWrapper) {
                rowWrapper.dataset.endpoint = section.ep;
                rowWrapper.dataset.params = JSON.stringify(section.p);
                rowWrapper.dataset.rowPage = "1";
            }
            renderSkeletonGrid(section.el, 10);
            fetchAndCache(section.key, () => fetchFromTMDB(section.ep, section.p), 3)
                .then(data => {
                    const results = Array.isArray(data?.results) ? data.results : [];
                    const validResults = results
                        .filter(item => item.poster_path || item.backdrop_path)
                        .slice(0, section.sl);

                    renderContentGrid(section.el, validResults, section.msg);
                    if (rowWrapper && typeof window.setupScroller === "function") window.setupScroller(rowWrapper);
                }).catch(() => {
                    section.el.innerHTML = "";
                });
        }
    });
}

function preserveCurrentBackground() {
    const currentBodyBg = getComputedStyle(document.body).getPropertyValue("--current-body-bg").trim();
    if (currentBodyBg) {
        preservedOverlayBackground = currentBodyBg;
        document.body.style.setProperty("--overlay-body-bg", preservedOverlayBackground);
        return !0;
    } else {
        const computedBg = getComputedStyle(document.body).backgroundColor;
        if (computedBg && computedBg !== "rgba(0, 0, 0, 0)") {
            const rgbMatch = computedBg.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
            if (rgbMatch) {
                preservedOverlayBackground = `${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}`;
                document.body.style.setProperty("--overlay-body-bg", preservedOverlayBackground);
                return !0;
            }
        }
    }
    return !1;
}

function updateOverlayBackgrounds() {
    if (!preservedOverlayBackground) preserveCurrentBackground();
    else document.body.style.setProperty("--overlay-body-bg", preservedOverlayBackground);
    document.querySelectorAll("#details-overlay .details-overlay-pane, .details-overlay-pane, #settings-overlay, .details-overlay-pane, #login-modal-overlay .details-overlay-pane, .details-overlay-pane, .footer, .hero-fade-top").forEach(pane => {
        if (pane.closest(".details-overlay.active, .active, #settings-overlay.active")) return;
        pane.style.setProperty("--random-bg", "var(--primary-accent)");
    });
}

function setupDetailsOverlay() {
    if (!detailsOverlay) return;
    if (detailsOverlayClose) detailsOverlayClose.addEventListener("click", () => setTimeout(closeDetailsOverlay, 0));
    if (detailsOverlayBackdrop) detailsOverlayBackdrop.addEventListener("click", closeDetailsOverlay);
    setupOverlayScrollFade(detailsOverlay);
}