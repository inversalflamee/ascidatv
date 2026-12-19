(() => {
    const savedTheme = typeof localStorage !== "undefined" && localStorage ? localStorage.getItem("vyla_theme_cached") : null;
    const savedSettings = typeof localStorage !== "undefined" && localStorage ? localStorage.getItem("vyla_settings") : null;
    let savedNavPos = "top";
    try {
        if (savedSettings) {
            const parsed = JSON.parse(savedSettings);
            if (parsed.vyla_nav_position) savedNavPos = parsed.vyla_nav_position;
        } else {
            const localNav = localStorage ? localStorage.getItem("vyla_nav_position") : null;
            if (localNav) savedNavPos = localNav;
        }
    } catch (e) { }
    if (savedNavPos === "bottom" || savedNavPos === true || savedNavPos === "true") {
        document.body.classList.add("nav-bottom");
    }
    if (savedTheme && savedTheme !== "default") applyTheme(savedTheme);
    else document.documentElement.removeAttribute("data-theme");
})();

function applyTheme(theme) {
    const html = document.documentElement,
        current = html.getAttribute("data-theme"),
        customThemes = window.auth ? window.auth.getSetting("custom_themes", []) : [],
        isCustom = theme && theme.startsWith("custom_"),
        customThemeData = isCustom ? customThemes.find(t => t.id === theme) : null;
    if (current === theme && !isCustom) return;
    if (typeof invalidateBlendTargetCache === "function") invalidateBlendTargetCache();
    if (!theme || theme === "default") {
        html.removeAttribute("data-theme");
        html.removeAttribute("style");
        if (localStorage) localStorage.removeItem("vyla_theme_cached");
    } else if (isCustom && customThemeData) {
        html.setAttribute("data-theme", "custom");
        if (localStorage) localStorage.setItem("vyla_theme_cached", theme);
        const props = customThemeData.colors,
            style = html.style,
            hexToRgb = hex => {
                const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
                return result ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}` : "0, 0, 0";
            };
        style.setProperty("--background-color-page", hexToRgb(props.bg));
        style.setProperty("--glass-base-bg", `${props.glass}cc`);
        style.setProperty("--glass-base-bg-darker", `${props.bg}f2`);
        style.setProperty("--glass-highlight-bg", `${props.accent}26`);
        style.setProperty("--primary-text-color", props.textPrimary);
        style.setProperty("--secondary-text-color", props.textSecondary);
        style.setProperty("--muted-text-color", `${props.textSecondary}80`);
        style.setProperty("--border-color", `${props.border}40`);
        style.setProperty("--border-color-strong", props.border);
        style.setProperty("--border-color-subtle", `${props.border}1a`);
        style.setProperty("--primary-accent", props.accent);
        style.setProperty("--button-primary-bg", props.accent);
        const isLight = hex => ((parseInt(hex.substr(1, 2), 16) * 299) + (parseInt(hex.substr(3, 2), 16) * 587) + (parseInt(hex.substr(5, 2), 16) * 114)) / 1000 > 155;
        style.setProperty("--button-primary-text", isLight(props.accent) ? "#000000" : "#ffffff");
    } else {
        html.removeAttribute("style");
        html.setAttribute("data-theme", theme);
        if (localStorage) localStorage.setItem("vyla_theme_cached", theme);
    }
    requestAnimationFrame(() => {
        try {
            const htmlNode = document.documentElement;
            if (!htmlNode) return;
            const metaColor = getComputedStyle(htmlNode).getPropertyValue("--background-color-page").trim(),
                metaTag = document.querySelector('meta[name="theme-color"]');
            if (metaTag && metaColor) metaTag.setAttribute("content", metaColor.startsWith("#") || metaColor.startsWith("rgb") || metaColor.startsWith("hsl") ? metaColor : `rgb(${metaColor})`);
        } catch (e) { }
    });
}

const VYLA_FONT_MAP = {
    system: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    inter: '"Inter", sans-serif',
    lato: '"Lato", sans-serif',
    montserrat: '"Montserrat", sans-serif',
    opensans: '"Open Sans", sans-serif',
    poppins: '"Poppins", sans-serif',
    raleway: '"Raleway", sans-serif',
    nunito: '"Nunito", sans-serif',
    ubuntu: '"Ubuntu", sans-serif',
    playfair: '"Playfair Display", serif',
    merriweather: '"Merriweather", serif'
};

function applyAppearanceSettings() {
    if (!window.auth) return;
    const get = window.auth.getSetting.bind(window.auth),
        body = document.body,
        html = document.documentElement,
        navPosition = get("vyla_nav_position", "top"),
        fontSize = parseFloat(get("vyla_font_size", 14.5)),
        safeSize = Number.isFinite(fontSize) ? Math.min(22, Math.max(12, fontSize)) : 14.5;
    applyTheme(get("vyla_theme", "default"));
    body.classList.toggle("nav-bottom", navPosition === "bottom" || navPosition === true || navPosition === "true");
    body.classList.toggle("reduce-motion", !!get("vyla_reduced_motion", false));
    body.classList.toggle("opendyslexic", !!get("vyla_opendyslexic", false));
    body.classList.toggle("text-titles-only", !!get("vyla_text_titles", false));
    body.classList.toggle("high-contrast", !!get("vyla_high_contrast", false));
     const density = get("vyla_grid_density", "normal");
    if (html.getAttribute("data-density") !== density) html.setAttribute("data-density", density);
    const fontSizeValue = `${safeSize}px`;
    if (html.style.getPropertyValue("--base-font-size") !== fontSizeValue) html.style.setProperty("--base-font-size", fontSizeValue);
    const fontFamilyValue = VYLA_FONT_MAP[get("vyla_font_family", "system")] || VYLA_FONT_MAP.system;
    if (html.style.getPropertyValue("--base-font-family") !== fontFamilyValue) html.style.setProperty("--base-font-family", fontFamilyValue);
}

function applyCarouselMode(enabled) {
    const body = document.body,
        minimalContainer = document.getElementById("minimal-hero-container");
    if (!minimalContainer) return;
    const heroBanner = document.getElementById("homePageHeroBanner"),
        carouselContent = document.querySelector(".hero-banner-content"),
        carouselBg = document.querySelector(".hero-banner-background"),
        pageHeroBg = document.querySelector(".page-hero-background"),
        heroNav = document.getElementById("heroCarouselNav"),
        prevBtn = document.getElementById("heroPrevBtn"),
        nextBtn = document.getElementById("heroNextBtn"),
        navContainer = document.querySelector(".nav-search-container"),
        isHome = body.dataset.pageContext === "home",
        setHidden = (el, hidden) => {
            if (el) el.classList.toggle("hidden", hidden);
        };
    if (carouselBg) carouselBg.style.display = "";
    if (pageHeroBg) pageHeroBg.style.display = enabled ? "" : "none";
    if (!enabled) {
        const existing = window.homePageCarousel;
        if (existing) {
            if (typeof existing.setLoadingState === "function") existing.setLoadingState(false);
            if (typeof existing.destroy === "function") existing.destroy();
        }
        homePageCarousel = null;
        window.homePageCarousel = null;
        body.classList.add("minimal-mode-active");
        body.classList.remove("has-dynamic-bg");
        body.style.removeProperty("--body-hero-bg");
        body.style.removeProperty("--hero-gradient");
        body.style.removeProperty("--current-body-bg-override");
        body.style.setProperty("--current-body-bg", "var(--background-color-page)");
        window.heroColorRgb = null;
        if (typeof refreshBodyTrailer === "function") refreshBodyTrailer(null, false);
        const bodyTrailer = document.getElementById("body-trailer-container");
        if (bodyTrailer) {
            const iframe = bodyTrailer.querySelector("iframe");
            if (iframe) iframe.src = "";
            bodyTrailer.remove();
        }
        if (carouselBg) {
            carouselBg.innerHTML = "";
            carouselBg.style.backgroundImage = "none";
            carouselBg.classList.remove("has-gradient", "transitioning");
        }
        if (heroBanner) {
            heroBanner.style.removeProperty("--hero-gradient");
            heroBanner.classList.add("minimal-active");
        }
        minimalContainer.classList.remove("hidden");
        minimalContainer.classList.add("active");
        loadMinimalHero();
        [carouselContent, carouselBg, heroNav, prevBtn, nextBtn].forEach(el => setHidden(el, true));
        if (navContainer) navContainer.classList.remove("carousel-hidden");
    } else {
        body.classList.remove("minimal-mode-active");
        minimalContainer.classList.remove("active");
        minimalContainer.classList.add("hidden");
        cleanupParticles();
        [carouselContent, carouselBg, heroNav, prevBtn, nextBtn].forEach(el => setHidden(el, false));
        if (heroBanner) heroBanner.classList.remove("minimal-active");
        if (navContainer) navContainer.classList.remove("faded-out", "carousel-hidden");
        if (isHome) {
            const existing = window.homePageCarousel;
            if (existing && !existing.disabled && typeof existing.resume === "function") existing.resume();
            else if (typeof loadHomePageContent === "function") loadHomePageContent();
        }
    }
}

function applyUserSettings() {
    requestAnimationFrame(() => {
        if (!window.auth) return;
        const initialStyle = document.getElementById("initial-hero-state");
        if (initialStyle) initialStyle.remove();
        const get = window.auth.getSetting.bind(window.auth),
            sources = window.PLAYER_SOURCES_CONFIG || [],
            savedSource = String(get("vylaPlayerSource", "vylaapi") || "").toLowerCase(),
            validSource = sources.find(s => s.id.toLowerCase() === savedSource) || sources.find(s => s.id === "vylaapi"),
            config = {
                carousel: get("vyla_carousel_enabled", true) !== false,
                bannerView: get("vyla_banner_view", true) !== false,
                trailer: !!get("vylaTrailerBackground", false),
                source: validSource ? validSource.id : "vylaapi",
                feeds: get("vyla_show_home_feeds", true) !== false,
                hideHistory: !!get("vyla_hide_continue_watching", false),
                language: get("vyla_language", "en")
            };

        const bannerStyle = document.getElementById("initial-banner-state");
        if (bannerStyle) bannerStyle.remove();
        if (config.feeds) {
            const feedStyle = document.getElementById("initial-feed-state");
            if (feedStyle) feedStyle.remove();
        }

        const promoEl = document.getElementById("promotion-container");
        if (promoEl) {
            if (config.bannerView) promoEl.style.removeProperty("display");
            else promoEl.style.setProperty("display", "none", "important");
        }

        currentPlayerSource = config.source;
        applyAppearanceSettings();

        if (window._vylaCarouselApplied !== config.carousel) {
            window._vylaCarouselApplied = config.carousel;
            applyCarouselMode(config.carousel);
        }

        const isHome = document.body.dataset.pageContext === "home",
            isSearch = document.getElementById("inline-search-view")?.classList.contains("hidden") === false;

        document.body.classList.toggle("feeds-disabled", !config.feeds);
        document.documentElement.classList.toggle("feeds-disabled", !config.feeds);
        document.querySelectorAll('.island-btn[data-tab="movies"], .island-btn[data-tab="tv-shows"], .island-btn[data-tab="anime"]').forEach(tab => {
            tab.style.display = config.feeds ? "" : "none";
        });

        if (!config.feeds) {
            const activeIslandTab = document.querySelector(".island-btn.active");
            if (activeIslandTab && activeIslandTab.dataset.tab !== "discover") {
                activeIslandTab.classList.remove("active");
                document.querySelector('.island-btn[data-tab="discover"]')?.classList.add("active");
            }
            if (typeof destroyHomeFeeds === "function") destroyHomeFeeds();
        }

        if (isHome && !isSearch) {
            const homeTabs = document.getElementById("home-tabs"),
                placeholder = document.getElementById("home-hidden-feed-placeholder");
            if (config.feeds) {
                if (placeholder) {
                    placeholder.classList.add("hidden");
                    placeholder.style.display = "none";
                }
                if (homeTabs) homeTabs.classList.remove("hidden");
                const activeTab = document.querySelector(".tab-link.active") || document.querySelector('.tab-link[data-tab="discover"]');
                if (activeTab) {
                    const content = document.getElementById(activeTab.dataset.tab + "-content");
                    if (content) {
                        document.querySelectorAll(".tab-content").forEach(el => {
                            el.classList.add("hidden");
                            el.classList.remove("active");
                        });
                        content.classList.remove("hidden");
                        content.classList.add("active");
                    }
                }
            } else {
                if (homeTabs) homeTabs.classList.add("hidden");
                document.querySelectorAll(".tab-content").forEach(el => {
                    el.classList.add("hidden");
                    el.classList.remove("active");
                });
                if (placeholder) {
                    placeholder.classList.remove("hidden");
                    placeholder.style.setProperty("display", "flex", "important");
                }
            }
        }

        const historySection = document.getElementById("history-section");
        if (isHome && historySection) {
            if (config.hideHistory) {
                historySection.classList.add("hidden");
            } else if (window.auth.currentUser && Object.keys(window.auth.currentUser.watchProgress || {}).length > 0) {
                historySection.classList.remove("hidden");
                renderHistoryRow();
            }
        }

        document.querySelectorAll(".hero-trailer-toggle-btn, #overlay-trailer-toggle-btn, #setting-trailer-toggle").forEach(btn => {
            if (btn.type === "checkbox") {
                btn.checked = config.trailer;
                btn.onchange = () => window.handleSettingChange("vylaTrailerBackground", btn.checked);
            } else {
                btn.style.display = "flex";
                btn.classList.toggle("active", config.trailer);
                btn.onclick = () => window.handleSettingChange("vylaTrailerBackground", !window.auth.getSetting("vylaTrailerBackground", false));
            }
        });

        if (window.vylaSettingsUI) window.vylaSettingsUI.sync();
    });
}