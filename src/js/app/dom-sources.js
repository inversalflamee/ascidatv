function cacheDOMElements() {
    mainNavbar = getElement("mainNavbar");
    homePageHeroBanner = getElement("homePageHeroBanner");
    heroBannerBackground = getElement("heroBannerBackground");
    heroBannerTitle = getElement("heroBannerTitle");
    heroBannerOverview = getElement("heroBannerOverview");
    heroBannerPlayBtn = getElement("heroBannerPlayBtn");
    heroBannerAddBtn = getElement("heroBannerAddBtn");
    heroBannerMoreInfoBtn = getElement("heroBannerMoreInfoBtn");
    heroCarouselNav = getElement("heroCarouselNav");
    mainContentContainer = getElement("main-content-container");
    historyGrid = getElement("history-grid");
    clearHistoryBtn = getElement("clear-history-btn");
    favoritesGrid = getElement("favorites-grid");
    watchLaterGrid = getElement("watch-later-grid");
    awardsSeasonGrid = getElement("awards-season-grid");
    communityFavoritesGrid = getElement("community-favorites-grid");
    hboHighlightsGrid = getElement("hbo-highlights-grid");
    actionMoviesGrid = getElement("action-movies-grid");
    personalizedRecommendationsGrid = getElement("personalized-recommendations-grid");
    historySection = getElement("history-section");
    favoritesSection = getElement("favorites-section");
    watchLaterSection = getElement("watch-later-section");
    personalizedRecommendationsSection = getElement("personalized-recommendations-section");
    trailerModal = getElement("media-preview-modal");
    trailerModalIframe = getElement("media-preview-iframe");
    detailsOverlay = getElement("details-overlay");
    if (detailsOverlay) {
        detailsOverlayPane = detailsOverlay.querySelector(".details-overlay-pane");
        detailsOverlayBackdrop = detailsOverlay.querySelector(".details-overlay-backdrop");
        detailsOverlayClose = detailsOverlay.querySelector(".details-overlay-close");
        detailsOverlayBackground = detailsOverlay.querySelector(".details-overlay-background");
        detailsOverlayBack = getElement("details-overlay-back");
        overlayTrailerToggleBtn = getElement("overlay-trailer-toggle-btn");
        detailsOverlayTitleContainer = getElement("details-overlay-title-container");
        detailsOverlayOverview = getElement("details-overlay-overview");
        overlayRatingBadge = getElement("overlay-rating-badge");
        overlayRating = getElement("overlay-rating");
        overlayYear = getElement("overlay-year");
        overlayRuntime = getElement("overlay-runtime");
        overlayPlayBtn = getElement("overlay-play-btn");
        overlayFavoriteBtn = getElement("overlay-favorite-btn");
        overlayWatchLaterBtn = getElement("overlay-watch-later-btn");
        overlayCastGrid = getElement("overlay-cast-grid");
        overlayEpisodesSection = getElement("overlay-episodes-section");
        overlaySeasonSelect = getElement("overlay-season-select");
        overlayEpisodesGrid = getElement("overlay-episodes-grid");
        overlayTrailersSection = getElement("overlay-trailers-section");
        overlayTrailersGrid = getElement("overlay-trailers-grid");
        overlayCastSection = getElement("overlay-cast-section");
        overlayRelatedSection = getElement("overlay-related-section");
    }
}

function setupHomeTabDropdowns() {
    const region = window.auth ? window.auth.getSetting("vyla_region", "US") : "US",
        movieProviderSelect = document.getElementById("movies-provider-select"),
        movieGenreSelect = document.getElementById("movies-genre-select"),
        tvProviderSelect = document.getElementById("tv-provider-select"),
        tvGenreSelect = document.getElementById("tv-genre-select");

    if (!movieProviderSelect && !movieGenreSelect && !tvProviderSelect && !tvGenreSelect) return;

    const movieProviders = [
        { id: 8, name: "Netflix" },
        { id: 9, name: "Prime Video" },
        { id: 337, name: "Disney+" },
        { id: 1899, name: "Max" },
        { id: 350, name: "Apple TV+" },
        { id: 15, name: "Hulu" },
        { id: 531, name: "Paramount+" },
        { id: 386, name: "Peacock" },
        { id: 283, name: "Crunchyroll" },
        { id: 43, name: "Starz" },
        { id: 526, name: "AMC+" },
        { id: 184, name: "MGM+" },
        { id: 119, name: "Discovery+" },
        { id: 151, name: "BritBox" },
        { id: 258, name: "Criterion Channel" }
    ];

    const tvNetworks = [
        { id: 213, name: "Netflix" },
        { id: 49, name: "HBO" },
        { id: 1024, name: "Amazon" },
        { id: 2739, name: "Disney+" },
        { id: 2552, name: "Apple TV+" },
        { id: 453, name: "Hulu" },
        { id: 4330, name: "Paramount+" }
    ];

    const movieGenres = [
        { id: 28, name: "Action" }, { id: 12, name: "Adventure" }, { id: 16, name: "Animation" },
        { id: 35, name: "Comedy" }, { id: 80, name: "Crime" }, { id: 99, name: "Documentary" },
        { id: 18, name: "Drama" }, { id: 10751, name: "Family" }, { id: 14, name: "Fantasy" },
        { id: 36, name: "History" }, { id: 27, name: "Horror" }, { id: 10402, name: "Music" },
        { id: 9648, name: "Mystery" }, { id: 10749, name: "Romance" }, { id: 878, name: "Science Fiction" },
        { id: 10770, name: "TV Movie" }, { id: 53, name: "Thriller" }, { id: 10752, name: "War" },
        { id: 37, name: "Western" }
    ];

    const tvGenres = [
        { id: 10759, name: "Action & Adventure" }, { id: 16, name: "Animation" },
        { id: 35, name: "Comedy" }, { id: 80, name: "Crime" }, { id: 99, name: "Documentary" },
        { id: 18, name: "Drama" }, { id: 10751, name: "Family" }, { id: 10765, name: "Fantasy & Sci-Fi" },
        { id: 10768, name: "History" }, { id: 27, name: "Horror" }, { id: 10402, name: "Music" },
        { id: 9648, name: "Mystery" }, { id: 10749, name: "Romance" }, { id: 53, name: "Thriller" },
        { id: 10770, name: "TV Movie" }, { id: 10752, name: "War & Politics" }, { id: 37, name: "Western" }
    ];

    const populateSelect = (select, options) => {
        if (!select) return;
        select.innerHTML = "";
        options.forEach(option => {
            const opt = document.createElement("option");
            opt.value = option.id;
            opt.textContent = option.name;
            select.appendChild(opt);
        });
    };

    populateSelect(movieProviderSelect, movieProviders);
    populateSelect(tvProviderSelect, tvNetworks);
    populateSelect(movieGenreSelect, movieGenres);
    populateSelect(tvGenreSelect, tvGenres);

    const createChangeListener = (selectId, gridId, titleId, selectedId, type, discoverType, paramKey) => {
        const select = document.getElementById(selectId);
        if (!select) return;
        select.addEventListener("change", async e => {
            const currentRegion = window.auth ? window.auth.getSetting("vyla_region", "US") : "US",
                grid = document.getElementById(gridId),
                title = document.getElementById(titleId),
                selectedText = document.getElementById(selectedId),
                selectedOption = e.target.options[e.target.selectedIndex],
                newTitle = type
                    ? `${type} on ${selectedOption.textContent}`
                    : (discoverType === "movie" ? `${selectedOption.textContent} Movies` : selectedOption.textContent);
            if (title) title.textContent = newTitle;
            if (selectedText) selectedText.textContent = selectedOption.textContent;

            const params = { sort_by: "popularity.desc" };
            if (paramKey === "with_watch_providers") {
                params.watch_region = currentRegion;
            }
            params[paramKey] = e.target.value;

            const wrapper = grid?.closest('.content-row-wrapper');
            if (wrapper) {
                wrapper.dataset.endpoint = `/discover/${discoverType}`;
                wrapper.dataset.params = JSON.stringify(params);
                wrapper.dataset.rowPage = "1";
            }

            renderSkeletonGrid(grid, 15);
            const data = await fetchFromTMDB(`/discover/${discoverType}`, { ...params, page: 1 });
            renderContentGrid(grid, data?.results?.slice(0, 15), "Nothing found.");
            if (wrapper && typeof window.setupScroller === "function") window.setupScroller(wrapper);
        });
    };

    createChangeListener("movies-provider-select", "movies-provider-grid", "movies-provider-title", "movies-provider-selected", "Movies", "movie", "with_watch_providers");
    createChangeListener("movies-genre-select", "movies-genre-grid", "movies-genre-title", "movies-genre-selected", "", "movie", "with_genres");
    createChangeListener("tv-provider-select", "tv-provider-grid", "tv-provider-title", "tv-provider-selected", "Shows", "tv", "with_networks");
    createChangeListener("tv-genre-select", "tv-genre-grid", "tv-genre-title", "tv-genre-selected", "", "tv", "with_genres");
}

const STORAGE_KEY_TRAILER_BACKGROUND = "vylaTrailerBackground",
    LOCAL_SVG_PLACEHOLDER_CARD = "",
    LOCAL_SVG_PLACEHOLDER_EPISODE = "",
    LOCAL_SVG_PLACEHOLDER_CAST = "",
    LOCAL_SVG_PLACEHOLDER_TRAILER = "",
    DEFAULT_HERO_IMAGE_PATH = "";

function getHeroConfigForPage(pageId) {
    const container = document.getElementById("homePageHeroBanner");
    if (!container) return null;
    return {
        pageContext: "home",
        container: container,
        background: document.getElementById("heroBannerBackground"),
        poster: document.getElementById("heroPosterImage"),
        title: document.getElementById("heroBannerTitle"),
        overview: document.getElementById("heroBannerOverview"),
        playBtn: document.getElementById("heroBannerPlayBtn"),
        addBtn: document.getElementById("heroBannerAddBtn"),
        infoBtn: document.getElementById("heroBannerMoreInfoBtn"),
        trailerToggleBtn: document.getElementById("hero-trailer-toggle-btn"),
        nav: document.getElementById("heroCarouselNav"),
        prevBtn: document.getElementById("heroPrevBtn"),
        nextBtn: document.getElementById("heroNextBtn")
    };
}