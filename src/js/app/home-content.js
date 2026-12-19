const GENRE_SPOTLIGHT_QUERIES = {
    trending: { ep: "/trending/all/week", p: { page: 1 }, key: "tmdb_trending_week" },
    action: { ep: "/discover/movie", p: { with_genres: "28,12", sort_by: "popularity.desc", "vote_count.gte": 200, page: 1 }, key: "tmdb_spotlight_action" },
    scifi: { ep: "/discover/movie", p: { with_genres: "878,14", sort_by: "popularity.desc", "vote_count.gte": 150, page: 1 }, key: "tmdb_spotlight_scifi" },
    animation: { ep: "/discover/movie", p: { with_genres: "16", sort_by: "popularity.desc", "vote_count.gte": 100, page: 1 }, key: "tmdb_spotlight_animation" },
    drama: { ep: "/discover/tv", p: { with_genres: "18", sort_by: "popularity.desc", "vote_count.gte": 150, page: 1 }, key: "tmdb_spotlight_drama" },
    horror: { ep: "/discover/movie", p: { with_genres: "27,53", sort_by: "popularity.desc", "vote_count.gte": 120, page: 1 }, key: "tmdb_spotlight_horror" }
};

async function initSingleSpotlight(carouselEl) {
    if (!carouselEl || carouselEl.dataset.initialized === "true") return;
    carouselEl.dataset.initialized = "true";

    const genreKey = carouselEl.dataset.spotlightGenre || "trending";
    const cfg = GENRE_SPOTLIGHT_QUERIES[genreKey] || GENRE_SPOTLIGHT_QUERIES.trending;
    const track = carouselEl.querySelector(".spotlight-track");
    if (!track) return;

    track.innerHTML = `
        <div class="spotlight-slide" style="opacity: 0.2; transform: scale(0.85);">
            <div class="spotlight-banner" style="background-color: var(--glass-base-bg-darker);"></div>
        </div>
        <div class="spotlight-slide active" style="opacity: 1; transform: scale(1);">
            <div class="spotlight-banner" style="background-color: var(--glass-base-bg-darker);">
                <div class="spotlight-content skeleton-mode" style="display: flex !important;">
                    <div class="skeleton-badge"></div>
                    <div class="skeleton-title-large"></div>
                    <div class="skeleton-text-line"></div>
                    <div class="skeleton-text-line short"></div>
                </div>
            </div>
        </div>
        <div class="spotlight-slide" style="opacity: 0.2; transform: scale(0.85);">
            <div class="spotlight-banner" style="background-color: var(--glass-base-bg-darker);"></div>
        </div>
    `;

    const centerSkeletonSlide = () => {
        const activeSlide = track.querySelector(".spotlight-slide.active");
        if (activeSlide && track.clientWidth) {
            track.scrollLeft = activeSlide.offsetLeft - (track.clientWidth - activeSlide.offsetWidth) / 2;
        } else if (track.scrollWidth > track.clientWidth) {
            track.scrollLeft = (track.scrollWidth - track.clientWidth) / 2;
        }
    };
    requestAnimationFrame(centerSkeletonSlide);
    setTimeout(centerSkeletonSlide, 60);

    try {
        const data = await fetchAndCache(cfg.key, () => fetchFromTMDB(cfg.ep, cfg.p), 60);
        if (!data?.results?.length) return;

        if (typeof globalDMCAList === "undefined" || globalDMCAList === null) {
            if (typeof getDMCAList === "function") await getDMCAList();
        }

        const items = data.results.filter(i => {
            if (!i.backdrop_path || !i.overview || i.overview.length <= 20) return false;
            const type = determineContentType(i);
            if (typeof globalDMCAList !== "undefined" && globalDMCAList) {
                return !globalDMCAList.some(b => String(b.id) === String(i.id) && b.type === type);
            }
            return true;
        }).slice(0, 8);

        if (!items.length) return;

        if (track._cleanup) {
            track._cleanup();
            track._cleanup = null;
        }

        track.style.cssText = "touch-action:pan-x pan-y;cursor:default!important;opacity:0;pointer-events:none;transition:opacity 0.25s ease;";
        carouselEl.classList.add("scroller-wrapper");
        carouselEl.querySelectorAll(".spotlight-arrow, .scroller-arrow").forEach(el => el.remove());
        track.innerHTML = "";

        const hydrateSlideLogo = (banner) => {
            if (window.auth?.getSetting("vyla_text_titles", false) || !banner || banner.dataset.logoLoaded === "true") return;
            banner.dataset.logoLoaded = "true";
            const type = banner.dataset.type;
            const id = banner.dataset.id;
            if (!type || !id) return;
            getLogoPathForItem(type, id).then(logoData => {
                if (!banner.isConnected || !logoData?.file_path) return;
                const logoUrl = getImagePath(logoData.file_path, "m") || "";
                banner.dataset.logoUrl = logoUrl;
                if (logoData.aspect_ratio) banner.dataset.logoAspect = String(logoData.aspect_ratio);
                if (window.auth?.getSetting("vyla_text_titles", false)) return;
                const container = banner.querySelector(".spotlight-title-container");
                if (!container) return;
                const logoImg = document.createElement("img");
                logoImg.src = logoUrl;
                logoImg.className = "spotlight-logo";
                logoImg.alt = banner.dataset.title || "";
                logoImg.decoding = "async";
                logoImg.draggable = false;
                if (logoData.aspect_ratio) logoImg.style.aspectRatio = logoData.aspect_ratio;
                logoImg.onload = () => {
                    if (!container.isConnected || window.auth?.getSetting("vyla_text_titles", false)) return;
                    container.innerHTML = "";
                    container.appendChild(logoImg);
                };
            }).catch(() => { });
        };

        const createSlide = (item) => {
            const type = determineContentType(item);
            const slideWrapper = document.createElement("div");
            slideWrapper.className = "spotlight-slide";
            const banner = document.createElement("div");
            banner.className = "spotlight-banner";
            banner.setAttribute("tabindex", "0");
            const rawTitle = item.title || item.name || "";
            const spotlightTitle = escapeHTML(rawTitle);
            const spotlightOverview = escapeHTML(item.overview || "");
            const backdropPath = getImagePath(item.backdrop_path, "h") || DEFAULT_HERO_IMAGE_PATH;
            banner.dataset.type = type;
            banner.dataset.id = String(item.id);
            banner.dataset.title = rawTitle;
            banner.innerHTML = `
                <div class="spotlight-bg" style="background-image: url('${backdropPath}')"></div>
                <div class="spotlight-overlay"></div>
                <div class="spotlight-content">
                    <div class="spotlight-title-container">
                        <h2 class="spotlight-text-title">${spotlightTitle}</h2>
                    </div>
                    <p>${spotlightOverview}</p>
                </div>
            `;
            slideWrapper.appendChild(banner);
            return slideWrapper;
        };

        const clonesCount = 2;
        const realSlides = items.map(item => createSlide(item));
        const leadingClones = realSlides.slice(-clonesCount).map(s => s.cloneNode(true));
        const trailingClones = realSlides.slice(0, clonesCount).map(s => s.cloneNode(true));
        const slides = [...leadingClones, ...realSlides, ...trailingClones];
        const slideFrag = document.createDocumentFragment();
        slides.forEach(s => slideFrag.appendChild(s));
        track.appendChild(slideFrag);

        const trackClickHandler = (e) => {
            const banner = e.target.closest(".spotlight-banner");
            if (!banner || !banner.dataset.id || !banner.dataset.type) return;
            openDetailsOverlay(banner.dataset.type, banner.dataset.id);
        };
        track.addEventListener("click", trackClickHandler);

        const prevBtn = document.createElement("button");
        prevBtn.type = "button";
        prevBtn.className = "spotlight-arrow scroller-arrow prev";
        prevBtn.innerHTML = '<i class="fas fa-chevron-left"></i>';
        prevBtn.setAttribute("aria-label", "Previous Slide");
        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "spotlight-arrow scroller-arrow next";
        nextBtn.innerHTML = '<i class="fas fa-chevron-right"></i>';
        nextBtn.setAttribute("aria-label", "Next Slide");
        carouselEl.appendChild(prevBtn);
        carouselEl.appendChild(nextBtn);
        if (typeof window.applyGlassSurface === "function") {
            window.applyGlassSurface(prevBtn, window._liquidGlassCardConfig || {});
            window.applyGlassSurface(nextBtn, window._liquidGlassCardConfig || {});
        }

        let cachedWidth = 0;
        const getSlideWidth = () => {
            if (cachedWidth) return cachedWidth;
            const s = track.querySelector(".spotlight-slide");
            if (s) {
                cachedWidth = s.offsetWidth;
                return cachedWidth;
            }
            return 0;
        };

        const onResize = () => { cachedWidth = 0; };
        window.addEventListener('resize', onResize, { passive: true });

        carouselEl.classList.remove("hidden");
        carouselEl.style.setProperty("display", "block", "important");
        realSlides[0]?.classList.add("active");

        const hydrateTrio = (centerIndex) => {
            if (centerIndex < 0 || centerIndex >= slides.length) return;
            [centerIndex - 1, centerIndex, centerIndex + 1].forEach(i => {
                if (i >= 0 && i < slides.length) {
                    hydrateSlideLogo(slides[i].querySelector(".spotlight-banner"));
                }
            });
        };

        let isInitialized = false;
        let initResizeObserver = null;
        const initScroll = () => {
            if (isInitialized) return;
            cachedWidth = 0;
            const slideWidth = getSlideWidth();
            if (slideWidth > 0) {
                isInitialized = true;
                if (initResizeObserver) {
                    initResizeObserver.disconnect();
                    initResizeObserver = null;
                }
                track.style.scrollBehavior = "auto";
                track.style.scrollSnapType = "none";
                track.scrollLeft = clonesCount * slideWidth;
                hydrateTrio(clonesCount);
                requestAnimationFrame(() => {
                    track.style.scrollSnapType = "";
                    track.style.scrollBehavior = "";
                    track.style.opacity = "1";
                    track.style.pointerEvents = "auto";
                });
            }
        };

        initResizeObserver = new ResizeObserver(initScroll);
        initResizeObserver.observe(track);
        requestAnimationFrame(initScroll);

        prevBtn.addEventListener("click", () => track.scrollBy({ left: -getSlideWidth(), behavior: "smooth" }));
        nextBtn.addEventListener("click", () => track.scrollBy({ left: getSlideWidth(), behavior: "smooth" }));

        let isJumping = false, scrollTimeout = null;
        const handleInfiniteScroll = () => {
            if (isJumping) return;
            const slideWidth = getSlideWidth();
            if (!slideWidth) return;
            const scrollLeft = track.scrollLeft;
            const realSetWidth = items.length * slideWidth;
            let target = scrollLeft, needsJump = false;

            if (scrollLeft < slideWidth * (clonesCount - 0.5)) {
                target = scrollLeft + realSetWidth;
                needsJump = true;
            } else if (scrollLeft > (items.length + clonesCount - 0.5) * slideWidth) {
                target = scrollLeft - realSetWidth;
                needsJump = true;
            }

            if (needsJump) {
                isJumping = true;
                track.style.scrollBehavior = "auto";
                track.style.scrollSnapType = "none";
                track.scrollLeft = target;
                const landedIdx = Math.round(target / slideWidth);
                slides.forEach((s, i) => s.classList.toggle("active", i === landedIdx));
                hydrateTrio(landedIdx);
                requestAnimationFrame(() => {
                    track.style.scrollBehavior = "";
                    track.style.scrollSnapType = "";
                    isJumping = false;
                });
            }
        };

        if ("onscrollend" in window) track.addEventListener("scrollend", handleInfiniteScroll);
        else {
            const scrollHandler = () => {
                clearTimeout(scrollTimeout);
                scrollTimeout = setTimeout(handleInfiniteScroll, 100);
            };
            track._scrollHandler = scrollHandler;
            track.addEventListener("scroll", scrollHandler, { passive: true });
        }

        const observer = new IntersectionObserver(entries => {
            if (!isInitialized || isJumping) return;
            entries.forEach(entry => {
                if (entry.isIntersecting && entry.intersectionRatio > 0.55) {
                    entry.target.classList.add("active");
                    hydrateTrio(slides.indexOf(entry.target));
                } else {
                    entry.target.classList.remove("active");
                }
            });
        }, { root: track, threshold: 0.55 });

        hydrateTrio(clonesCount);

        slides.forEach(slide => observer.observe(slide));

        track._cleanup = () => {
            if (initResizeObserver) {
                initResizeObserver.disconnect();
                initResizeObserver = null;
            }
            observer.disconnect();
            window.removeEventListener('resize', onResize);
            track.removeEventListener("click", trackClickHandler);
            if (track._scrollHandler) track.removeEventListener("scroll", track._scrollHandler);
            track.removeEventListener("scrollend", handleInfiniteScroll);
            if (typeof window.destroyGlassSurface === "function") {
                window.destroyGlassSurface(prevBtn);
                window.destroyGlassSurface(nextBtn);
            }
            prevBtn.remove();
            nextBtn.remove();
        };

        const skeletonEl = document.getElementById("spotlight-skeleton");
        if (skeletonEl) {
            skeletonEl.style.setProperty("display", "none", "important");
            skeletonEl.classList.add("hidden");
        }
    } catch (e) {
        carouselEl.dataset.initialized = "false";
        carouselEl.classList.add("hidden");
    }
}

const initDetailsSwipe = () => {
    const pane = document.querySelector("#details-overlay .details-overlay-pane");
    if (pane && typeof enableMobileSwipeToClose === "function") {
        enableMobileSwipeToClose(pane, (opts = {}) => {
            const cleanupDuration = opts.cleanupDuration || 0;
            const overlay = document.getElementById('details-overlay');
            if (overlay) {
                if (overlay._swipeClosingTimeout) {
                    clearTimeout(overlay._swipeClosingTimeout);
                    overlay._swipeClosingTimeout = null;
                }
                overlay.classList.add('swipe-closing');
                overlay._swipeClosingTimeout = setTimeout(() => {
                    overlay.classList.remove('swipe-closing');
                    overlay._swipeClosingTimeout = null;
                    try { closeDetailsOverlay(); } catch (e) { }
                }, cleanupDuration);
            } else {
                try { closeDetailsOverlay(); } catch (e) { }
            }
        }, {
            closeThreshold: 140,
            closeVelocity: 0.65,
            expandThreshold: -40,
            collapseThreshold: 60,
            resistanceFactor: 0.45,
            expandScale: true,
            slideDuration: 300,
        });
    }
};

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDetailsSwipe);
} else {
    initDetailsSwipe();
}

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".iframe-wrapper.skeleton-loading").forEach(wrapper => {
        const iframe = wrapper.querySelector("iframe");
        if (iframe) {
            iframe.addEventListener("load", () => wrapper.classList.remove("skeleton-loading"));
            iframe.addEventListener("error", () => {
                wrapper.classList.remove("skeleton-loading");
                const content = wrapper.querySelector(".iframe-content");
                if (content) content.innerHTML = '<p style="text-align: center; color: var(--secondary-text-color);">Failed to load content</p>';
            });
            setTimeout(() => {
                if (wrapper.classList.contains("skeleton-loading")) wrapper.classList.remove("skeleton-loading");
            }, 5000);
        }
    });
    const loginModalOverlay = document.getElementById("login-modal-overlay");
    if (loginModalOverlay) {
        const backdrop = loginModalOverlay.querySelector(".login-modal-backdrop"),
            closeBtn = loginModalOverlay.querySelector(".login-modal-close-btn"),
            pane = loginModalOverlay.querySelector(".login-modal-pane"),
            authTabsContainer = loginModalOverlay.querySelector(".auth-tabs"),
            loginForm = loginModalOverlay.querySelector("#login-form"),
            authPrompt = loginModalOverlay.querySelector("#auth-prompt"),
            authActionButton = loginModalOverlay.querySelector("#auth-action-btn"),
            termsCheckbox = loginModalOverlay.querySelector("#terms-checkbox"),
            confirmPasswordContainer = loginModalOverlay.querySelector("#confirm-password-container"),
            termsContainer = loginModalOverlay.querySelector("#terms-container");
        const openLoginModal = () => {
            loginModalOverlay.classList.add("active");
            document.documentElement.classList.add("overlay-open");

            const scroller = document.getElementById("background-scroller-modal");
            if (scroller) populateLoginBackground(scroller);

            const selectActiveTab = () => {
                const activeTab = loginModalOverlay.querySelector(".auth-tabs .tab-button.active") || loginModalOverlay.querySelector('.tab-button[data-tab="login"]');
                if (activeTab) activeTab.focus({ preventScroll: true });
            };
            requestAnimationFrame(selectActiveTab);
            setTimeout(selectActiveTab, 50);
            setTimeout(selectActiveTab, 350);
        };
        const closeLoginModal = () => {
            if (!window.auth?.currentUser || window.auth.isGuest()) return;
            loginModalOverlay.classList.remove("active");
            document.documentElement.classList.remove("overlay-open");
            const playBtn = document.getElementById("heroBannerPlayBtn") || document.querySelector(".hero-banner-actions .hero-play-btn, .hero-banner-actions .cta-button");
            if (playBtn) {
                requestAnimationFrame(() => playBtn.focus({ preventScroll: true }));
            }
        };

        window.auth.showLoginModal = openLoginModal;
        window.auth.hideLoginModal = closeLoginModal;
        if (backdrop) backdrop.addEventListener("click", closeLoginModal);
        const guestButton = loginModalOverlay.querySelector("#guest-btn");
        if (guestButton) guestButton.remove();
        if (closeBtn) closeBtn.addEventListener("click", closeLoginModal);
        if (authTabsContainer) {
            const turnstileSiteKey = ["localhost", "127.0.0.1"].includes(window.location.hostname) ? "1x00000000000000000000AA" : "0x4AAAAAABuwq9vUVhMq6D6D";
            let turnstileWidgetId = null;

            function updateAuthButtonState() {
                authActionButton.disabled = loginForm.dataset.mode === "signup" && !termsCheckbox.checked;
            }

            function switchAuthTab(mode) {
                const isLogin = mode === "login",
                    slider = authTabsContainer.querySelector(".auth-tab-slider");
                if (slider) slider.style.transform = isLogin ? "translateX(0%)" : "translateX(100%)";
                authTabsContainer.querySelectorAll(".tab-button").forEach(btn => btn.classList.toggle("active", btn.dataset.tab === mode));
                loginForm.dataset.mode = mode;
                authPrompt.textContent = isLogin ? "Sign in to your account to continue." : "Create a new account to get started.";
                authActionButton.textContent = isLogin ? "Login" : "Sign Up";
                confirmPasswordContainer.classList.toggle("visible", !isLogin);
                const usernameInput = loginForm.querySelector("#username-input");
                if (usernameInput) {
                    usernameInput.placeholder = "Username";
                    usernameInput.type = "text";
                }
                termsContainer.classList.toggle("visible", !isLogin);
                if (termsCheckbox) termsCheckbox.checked = isLogin;
                updateAuthButtonState();
                const turnstileContainer = document.getElementById("turnstile-widget-container");
                if (!isLogin && turnstileContainer) {
                    if (typeof turnstile === "undefined" && !document.getElementById("cf-turnstile-script")) {
                        const tsScript = document.createElement("script");
                        tsScript.id = "cf-turnstile-script";
                        tsScript.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
                        tsScript.async = true;
                        tsScript.defer = true;
                        document.head.appendChild(tsScript);
                    }
                    if (!turnstileWidgetId) {
                        turnstileContainer.innerHTML = "";
                        turnstileContainer.classList.add("visible");
                        const tryRender = (attempts = 0) => {
                            const tc = document.getElementById("turnstile-widget-container");
                            if (!tc || typeof turnstile === "undefined") {
                                if (attempts < 10) setTimeout(() => tryRender(attempts + 1), 300);
                                return;
                            }
                            try {
                                tc.innerHTML = "";
                                turnstileWidgetId = turnstile.render(tc, {
                                    sitekey: turnstileSiteKey,
                                    theme: "dark",
                                    size: "normal",
                                    callback: token => {
                                        window.auth.turnstileToken = token;
                                    },
                                    "error-callback": error => {
                                        if (String(error) === "400020") {
                                            setTimeout(() => {
                                                try {
                                                    if (turnstileWidgetId) turnstile.remove(turnstileWidgetId);
                                                    tc.innerHTML = "";
                                                    turnstileWidgetId = turnstile.render(tc, {
                                                        sitekey: turnstileSiteKey,
                                                        theme: "dark",
                                                        size: "flexible",
                                                        callback: token => window.auth.turnstileToken = token
                                                    });
                                                    window.auth.turnstileWidgetId = turnstileWidgetId;
                                                } catch (e) {
                                                    tc.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--secondary-text-color); font-size: 0.9rem;">Captcha temporarily unavailable. Please try refreshing or contact support.</div>';
                                                }
                                            }, 500);
                                        } else if (String(error) === "110200")
                                            if (typeof showNotification === "function") showNotification("Captcha domain not authorized.", "error");
                                    }
                                });
                                window.auth.turnstileWidgetId = turnstileWidgetId;
                            } catch (e) {
                                tc.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--secondary-text-color); font-size: 0.9rem;">Captcha failed to load. Please refresh the page.</div>';
                            }
                        };
                        setTimeout(() => tryRender(), 300);
                    }
                } else if (isLogin && turnstileWidgetId) {
                    try {
                        turnstile.remove(turnstileWidgetId);
                    } catch (e) { }
                    turnstileWidgetId = null;
                    window.auth.turnstileWidgetId = null;
                    if (turnstileContainer) {
                        turnstileContainer.innerHTML = "";
                        turnstileContainer.classList.remove("visible");
                    }
                }

                if (document.documentElement.classList.contains("tv-mode") && loginModalOverlay.classList.contains("active")) {
                    requestAnimationFrame(() => {
                        const firstField = loginForm.querySelector("input:not([disabled])");
                        if (firstField) firstField.focus({ preventScroll: true });
                    });
                }
            }
            switchAuthTab("login");
            authTabsContainer.addEventListener("click", e => {
                const tabButton = e.target.closest(".tab-button");
                if (tabButton && !tabButton.classList.contains("active")) switchAuthTab(tabButton.dataset.tab);
            });
            if (termsCheckbox) termsCheckbox.addEventListener("change", updateAuthButtonState);
            if (authActionButton) {
                authActionButton.addEventListener("click", async () => {
                    const mode = loginForm.dataset.mode,
                        username = loginForm.querySelector("#username-input").value.trim(),
                        password = loginForm.querySelector("#password-input").value;
                    authActionButton.disabled = !0;
                    authActionButton.textContent = "Processing...";
                    try {
                        if (!username || !password) throw new Error("Username and password cannot be empty.");
                        if (mode === "login") await window.auth.login(username, password);
                        else if (mode === "signup") {
                            if (!termsCheckbox.checked) throw new Error("You must agree to the Terms of Service and Privacy Policy.");
                            const confirmPassword = loginForm.querySelector("#confirm-password-input").value;
                            if (!confirmPassword) throw new Error("Please confirm your password.");
                            if (password !== confirmPassword) throw new Error("Passwords do not match.");
                            await window.auth.signup(username, password);
                        }
                    } catch (error) {
                        showNotification(error.message, "error");
                    } finally {
                        authActionButton.disabled = !1;
                        authActionButton.textContent = loginForm.dataset.mode === "login" ? "Login" : "Sign Up";
                        if (!window.auth.currentUser || window.auth.isGuest()) {
                            updateAuthButtonState();
                        }
                    }
                });
            }
        }
    }

    let _overlayTouchStartY = 0;
    let _overlayTouchTarget = null;
    document.addEventListener("touchstart", e => {
        if (!document.documentElement.classList.contains("overlay-open")) return;
        _overlayTouchStartY = e.touches[0].clientY;
        _overlayTouchTarget = e.target.closest(".details-overlay-scroll-container, .details-overlay-body-content, .details-overlay-pane, .login-form-container, .floating-dropdown, input[type=range]");
    }, { passive: true });
    document.addEventListener("touchmove", e => {
        if (!document.documentElement.classList.contains("overlay-open")) return;
        if (_overlayTouchTarget || e.target.closest(".details-overlay-scroll-container, .details-overlay-body-content, .details-overlay-pane")) return;
        e.preventDefault();
    }, { passive: false });
});

async function loadStaffPicks(gridElement, message, limit) {
    try {
        const staffPicks = await fetchAndCache(
            "vyla_cache_staff_picks_json",
            async () => {
                const res = await fetch("/database/staff.json");
                return await res.json();
            },
            60
        );
        if (!Array.isArray(staffPicks)) {
            gridElement.innerHTML = "";
            return;
        }
        const fetched = await Promise.all(
            staffPicks.slice(0, limit).map(async pick => {
                const data = await fetchAndCache(
                    `tmdb_detail_${pick.type}_${pick.id}`,
                    () => fetchFromTMDB(`/${pick.type}/${pick.id}`),
                    1440
                );
                if (!data) return null;
                return { ...data, type: pick.type };
            })
        );
        const validResults = fetched.filter(item => item && (item.poster_path || item.backdrop_path));
        renderContentGrid(gridElement, validResults, message);
        const rowWrapper = gridElement?.closest('.content-row-wrapper');
        if (rowWrapper && typeof window.setupScroller === "function") window.setupScroller(rowWrapper);
    } catch (error) {
        gridElement.innerHTML = "";
    }
}

async function loadPersonalizedRecommendations() {
    const section = document.getElementById("personalized-recommendations-section");
    const grid = document.getElementById("personalized-recommendations-grid");
    if (!section || !grid) return;

    const showFeeds = window.auth ? window.auth.getSetting("vyla_show_home_feeds", true) : true;
    if (!showFeeds || !window.auth || !window.auth.currentUser) {
        section.classList.add("hidden");
        section.style.display = "none";
        grid.innerHTML = "";
        return;
    }

    const watchProgress = window.auth.currentUser.watchProgress || {};
    const historyEntries = Object.values(watchProgress).filter(item =>
        item && item.id && !isNaN(Number(item.id)) && (item.type === "movie" || item.type === "tv")
    );

    if (historyEntries.length < 1) {
        section.classList.add("hidden");
        section.style.display = "none";
        grid.innerHTML = "";
        return;
    }

    const recentHistory = [...historyEntries]
        .sort((a, b) => (b.last_updated || 0) - (a.last_updated || 0))
        .slice(0, 3);

    let recommendations = [];
    try {
        const responses = await Promise.all(
            recentHistory.map(item => fetchFromTMDB(`/${item.type}/${item.id}/recommendations`, { page: 1 }).catch(() => null))
        );
        responses.forEach(data => {
            if (data?.results?.length) recommendations.push(...data.results);
        });
    } catch (e) {
        section.classList.add("hidden");
        section.style.display = "none";
        grid.innerHTML = "";
        return;
    }

    const seenIds = new Set();
    const historyKeys = new Set(historyEntries.map(h => `${h.id}-${h.type}`));

    const filtered = recommendations.filter(rec => {
        if (!rec || !rec.id || (!rec.poster_path && !rec.backdrop_path)) return false;
        const recType = determineContentType(rec);
        const key = `${rec.id}-${recType}`;
        if (seenIds.has(key) || historyKeys.has(key)) return false;
        seenIds.add(key);
        return true;
    }).sort((a, b) => (b.popularity || 0) - (a.popularity || 0)).slice(0, 20);

    if (filtered.length >= 3) {
        section.classList.remove("hidden");
        section.style.removeProperty("display");
        renderContentGrid(grid, filtered, "No recommendations found.");
        if (typeof window.setupScroller === "function") window.setupScroller(section);
    } else {
        section.classList.add("hidden");
        section.style.display = "none";
        grid.innerHTML = "";
    }
}

window.addEventListener('user-lists-updated', () => {
    if (document.body.dataset.pageContext === 'home') {
        renderHistoryRow();
        renderFavoritesRow();
        renderWatchLaterRow();
    }
});

const syncedPlayerProgress = new Map();

async function syncPlayerProgressToHistory() {
    const auth = window.auth;
    if (!auth?.currentUser || typeof auth.updateWatchProgress !== "function") return;

    let progressById;
    let metadataById;
    try {
        progressById = JSON.parse(localStorage.getItem("vylaPlaybackProgress") || "{}");
        metadataById = JSON.parse(localStorage.getItem("vylaPlaybackMetadata") || "{}");
    } catch (error) {
        return;
    }

    for (const [id, progress] of Object.entries(progressById)) {
        const updatedAt = Number(progress?.updatedAt);
        const currentTime = Number(progress?.currentTime);
        const duration = Number(progress?.duration);
        const metadata = metadataById[id] || {};
        if (!updatedAt || !Number.isFinite(currentTime) || !Number.isFinite(duration) || duration <= 0) continue;
        if (syncedPlayerProgress.get(id) === updatedAt) continue;

        const season = Number.isInteger(progress.season) && progress.season >= 0 ? progress.season : null;
        const episode = season != null && Number.isInteger(progress.episode) ? progress.episode : null;
        const type = progress.type || metadata.type || (season != null ? "tv" : "movie");
        const key = season != null ? `${id}-${season}-${episode}` : id;
        const existing = auth.currentUser.watchProgress?.[key];
        if (Number(existing?.last_updated) >= updatedAt) {
            syncedPlayerProgress.set(id, updatedAt);
            continue;
        }

        const item = {
            ...metadata,
            id,
            type,
            title: metadata.title || existing?.title || "Untitled",
            poster_path: metadata.poster_path || existing?.poster_path || null,
            backdrop_path: metadata.backdrop_path || existing?.backdrop_path || null,
            season,
            episode
        };

        try {
            const saved = await auth.updateWatchProgress(item, currentTime, duration);
            if (saved) syncedPlayerProgress.set(id, updatedAt);
        } catch (error) {
            syncedPlayerProgress.delete(id);
        }
    }
}

function retryUnloadedPosters() {
    document.querySelectorAll(".content-card-poster").forEach(image => {
        const source = image.dataset.originalSrc;
        const fallback = image.dataset.fallbackSrc;
        const needsRetry = image.dataset.loadFailed === "true" || image.naturalWidth === 0;
        if (!needsRetry || !source || source === fallback || /^(data|blob):/i.test(source)) return;
        try {
            const retryUrl = new URL(source, window.location.href);
            retryUrl.searchParams.set("_retry", String(Date.now()));
            image.loading = "eager";
            image.dataset.loadFailed = "false";
            image.onerror = function () {
                this.dataset.loadFailed = "true";
                this.onerror = null;
                this.src = this.dataset.fallbackSrc;
            };
            image.src = retryUrl.href;
        } catch (error) { }
    });
}

window.addEventListener("auth-ready", syncPlayerProgressToHistory);
if (window.auth?.isInitialized) syncPlayerProgressToHistory();

window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    retryUnloadedPosters();
    syncPlayerProgressToHistory();
});

let _isHomePageLoading = false;

let _homeLazyRowObserver = null;

function destroyHomeFeeds() {
    if (_homeLazyRowObserver) {
        _homeLazyRowObserver.disconnect();
        _homeLazyRowObserver = null;
    }
    if (discoverObserver) {
        discoverObserver.disconnect();
        discoverObserver = null;
    }
    document.getElementById("discover-infinite-sentinel")?.remove();
   infiniteDiscoverIndex = 0;
    infiniteDiscoverPage = 1;
    isDiscoverLoadingMore = false;
    homeMoviesLoaded = false;
    homeTvShowsLoaded = false;
    homeAnimeLoaded = false;

    document.querySelectorAll(".spotlight-track").forEach(track => {
        if (track._cleanup) track._cleanup();
        track.innerHTML = "";
    });
    document.querySelectorAll(".spotlight-carousel-wrapper:not(#spotlight-skeleton)").forEach(el => {
        if (el.dataset.dynamicRow === "true") {
            el.remove();
        } else {
            el.dataset.initialized = "false";
        }
    });
    document.querySelectorAll('.content-row-wrapper[data-dynamic-row="true"]').forEach(el => el.remove());

    if (typeof teardownScrollers === "function") {
        teardownScrollers(document.getElementById("main-content-container"));
    }

    document.querySelectorAll("#discover-content .search-results-grid, #movies-content .search-results-grid, #tv-shows-content .search-results-grid, #anime-content .search-results-grid").forEach(grid => {
        grid.innerHTML = "";
    });

    ["history-grid", "favorites-grid", "watch-later-grid", "personalized-recommendations-grid"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = "";
    });
    ["history-section", "favorites-section", "watch-later-section", "personalized-recommendations-section"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add("hidden");
    });
}
window.destroyHomeFeeds = destroyHomeFeeds;

async function loadHomePageContent() {
    if (_isHomePageLoading) return;
    _isHomePageLoading = true;
    try {
        let showFeeds = true;
        try {
            if (window.auth && typeof window.auth.getSetting === "function") {
                showFeeds = window.auth.getSetting("vyla_show_home_feeds", true);
            } else {
                const raw = localStorage.getItem("vyla_settings");
                if (raw) showFeeds = JSON.parse(raw).vyla_show_home_feeds ?? true;
            }
        } catch (e) { }

        if (!showFeeds) {
            destroyHomeFeeds();
            document.body.style.setProperty("--current-body-bg-override", getComputedStyle(document.documentElement).getPropertyValue("--background-color-page").trim());
            const homeTabs = document.getElementById("home-tabs"),
                tabContents = document.querySelectorAll(".tab-content"),
                hiddenFeedPlaceholder = document.getElementById("home-hidden-feed-placeholder");
            if (homeTabs) homeTabs.classList.add("hidden");
            tabContents.forEach(el => {
                el.classList.add("hidden");
                el.classList.remove("active");
            });
            if (hiddenFeedPlaceholder) {
                hiddenFeedPlaceholder.classList.remove("hidden");
                hiddenFeedPlaceholder.style.setProperty("display", "flex", "important");
            }
            return;
        }

        document.body.style.removeProperty("--current-body-bg-override");

        if (window.auth && window.auth.isInitialized) {
            renderHistoryRow();
            renderFavoritesRow();
            renderWatchLaterRow();
        }

        const bannerViewEnabled = window.auth ? window.auth.getSetting("vyla_banner_view", true) : true;
        const promoEl = document.getElementById("promotion-container");
        if (promoEl) {
            if (bannerViewEnabled) promoEl.style.removeProperty("display");
            else promoEl.style.setProperty("display", "none", "important");
        }

        const heroBannerBackground = document.querySelector(".hero-banner-background");
        if (heroBannerBackground) {
            heroBannerBackground.classList.remove("hidden");
        }

        const currentCarousel = window.homePageCarousel || (typeof homePageCarousel !== "undefined" ? homePageCarousel : null);
        if (!currentCarousel || (!currentCarousel.items?.length && !currentCarousel._isInitializing)) {
            const homeConfig = getHeroConfigForPage("home");
            if (homeConfig && homeConfig.container) {
                homeConfig.container.style.display = "flex";
                const activeTabBtn = document.querySelector(".island-btn.active") || document.querySelector('.tab-link.active') || document.querySelector('.island-btn[data-tab="discover"]');
                const activeTabId = activeTabBtn ? activeTabBtn.dataset.tab : "discover";
                let initialType = "all";
                if (activeTabId === "movies") initialType = "movie";
                else if (activeTabId === "tv-shows") initialType = "tv";
                else if (activeTabId === "anime") initialType = "anime";
                await createAndInitCarousel(homeConfig, initialType);
            }
        } else {
            currentCarousel.disabled = false;
            currentCarousel.resume();
        }

        const spotlightWrappers = document.querySelectorAll(".spotlight-carousel-wrapper:not(#spotlight-skeleton)");
        const spotlightSkeleton = document.getElementById("spotlight-skeleton");

        if (spotlightSkeleton) {
            const skelTrack = spotlightSkeleton.querySelector(".spotlight-track");
            if (skelTrack) {
                const centerStatic = () => {
                    const activeSlide = skelTrack.querySelector(".spotlight-slide.active");
                    if (activeSlide && skelTrack.clientWidth) {
                        skelTrack.scrollLeft = activeSlide.offsetLeft - (skelTrack.clientWidth - activeSlide.offsetWidth) / 2;
                    } else if (skelTrack.scrollWidth > skelTrack.clientWidth) {
                        skelTrack.scrollLeft = (skelTrack.scrollWidth - skelTrack.clientWidth) / 2;
                    }
                };
                requestAnimationFrame(centerStatic);
                setTimeout(centerStatic, 60);
            }
        }

        if (_homeLazyRowObserver) {
            _homeLazyRowObserver.disconnect();
            _homeLazyRowObserver = null;
        }

        const sectionLoaders = new WeakMap();
        _homeLazyRowObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                const target = entry.target;
                _homeLazyRowObserver.unobserve(target);
                const loader = sectionLoaders.get(target);
                if (loader) {
                    sectionLoaders.delete(target);
                    loader();
                }
            });
        }, { rootMargin: "600px 0px" });

        if (spotlightWrappers.length > 0) {
            spotlightWrappers.forEach((el, idx) => {
                if (idx === 0) {
                    initSingleSpotlight(el).then(() => {
                        if (spotlightSkeleton) spotlightSkeleton.classList.add("hidden");
                    });
                } else {
                    sectionLoaders.set(el, () => initSingleSpotlight(el));
                    _homeLazyRowObserver.observe(el);
                }
            });
        }

        const homeTabs = document.getElementById("home-tabs"),
            hiddenFeedPlaceholder = document.getElementById("home-hidden-feed-placeholder"),
            initialStyle = document.getElementById("initial-feed-state");

        if (hiddenFeedPlaceholder) {
            hiddenFeedPlaceholder.classList.add("hidden");
            hiddenFeedPlaceholder.style.display = "none";
        }
        if (homeTabs) homeTabs.classList.remove("hidden");
        if (window.location.pathname.startsWith("/search/")) {
            if (homeTabs) homeTabs.classList.add("hidden");
            const heroCarouselNav = document.getElementById("heroCarouselNav");
            if (heroCarouselNav) heroCarouselNav.style.display = "none";
        }
        const activeTabBtn = document.querySelector(".island-btn[data-tab].active") || document.querySelector('.island-btn[data-tab="discover"]'),
            activeTabId = activeTabBtn ? activeTabBtn.dataset.tab : "discover",
            activeContent = document.getElementById(`${activeTabId}-content`);
        if (activeContent) {
            activeContent.classList.remove("hidden");
            activeContent.classList.add("active");
        }
        const path = window.location.pathname;
        if (path.startsWith("/movies") || path.startsWith("/tv-shows")) {
            const tabType = path.startsWith("/movies") ? "movies" : "tv-shows",
                tabBtn = document.querySelector(`.island-btn[data-tab="${tabType}"]`);
            if (tabBtn) tabBtn.click();
            if (initialStyle) initialStyle.remove();
            return;
        }
        if (activeTabId !== "discover") {
            if (initialStyle) initialStyle.remove();
            return;
        }
        const sections = [
            {
                key: "tmdb_staff_picks",
                el: getElement("staff-picks-grid"),
                custom: true,
                msg: "No staff picks found.",
                sl: 20
            },
            {
                key: "tmdb_latest_releases",
                el: getElement("discover-latest-releases-grid"),
                ep: "/discover/movie",
                p: {
                    sort_by: "primary_release_date.desc",
                    "primary_release_date.lte": new Date().toISOString().split("T")[0],
                    "vote_count.gte": 50
                },
                msg: "No recent releases found.",
                sl: 20
            },
            {
                key: "tmdb_4k_releases",
                el: awardsSeasonGrid,
                ep: "/discover/movie",
                p: {
                    sort_by: "popularity.desc",
                    "vote_average.gte": 7.5,
                    "vote_count.gte": 1000
                },
                msg: "No high quality releases found.",
                sl: 20
            },
            {
                key: "tmdb_top_rated",
                el: communityFavoritesGrid,
                ep: "/movie/top_rated",
                p: { region: "US" },
                msg: "No top rated movies found.",
                sl: 20
            },
            {
                key: "tmdb_netflix_movies",
                el: hboHighlightsGrid,
                ep: "/discover/movie",
                p: {
                    with_watch_providers: "8",
                    watch_region: "US",
                    sort_by: "popularity.desc"
                },
                msg: "No movies on Netflix found.",
                sl: 20
            },
            {
                key: "tmdb_action_movies",
                el: actionMoviesGrid,
                ep: "/discover/movie",
                p: { with_genres: "28", sort_by: "popularity.desc", "vote_count.gte": 100 },
                msg: "No action movies found.",
                sl: 20
            },
            {
                key: "tmdb_trending",
                el: getElement("trending-grid"),
                ep: "/trending/all/day",
                p: {},
                msg: "No trending content found.",
                sl: 20
            },
            {
                key: "tmdb_drama_series",
                el: getElement("drama-series-grid"),
                ep: "/discover/tv",
                p: { with_genres: "18", sort_by: "popularity.desc", "vote_count.gte": 100 },
                msg: "No drama series found.",
                sl: 20
            },
            {
                key: "tmdb_comedy_movies",
                el: getElement("comedy-movies-grid"),
                ep: "/discover/movie",
                p: { with_genres: "35", sort_by: "popularity.desc", "vote_count.gte": 100 },
                msg: "No comedy movies found.",
                sl: 20
            },
            {
                key: "tmdb_mystery_series",
                el: getElement("mystery-series-grid"),
                ep: "/discover/tv",
                p: { with_genres: "9648,80", sort_by: "popularity.desc", "vote_count.gte": 60 },
                msg: "No crime & mystery series found.",
                sl: 20
            },
            {
                key: "tmdb_scifi_movies",
                el: getElement("scifi-movies-grid"),
                ep: "/discover/movie",
                p: { with_genres: "878", sort_by: "popularity.desc", "vote_count.gte": 100 },
                msg: "No sci-fi movies found.",
                sl: 20
            },
            {
                key: "tmdb_animation_movies",
                el: getElement("animation-movies-grid"),
                ep: "/discover/movie",
                p: { with_genres: "16", sort_by: "popularity.desc", "vote_count.gte": 80 },
                msg: "No animated films found.",
                sl: 20
            },
            {
                key: "tmdb_horror_movies",
                el: getElement("horror-movies-grid"),
                ep: "/discover/movie",
                p: { with_genres: "27", sort_by: "popularity.desc", "vote_count.gte": 80 },
                msg: "No horror movies found.",
                sl: 20
            },
            {
                key: "tmdb_scifi_tv",
                el: getElement("scifi-tv-grid"),
                ep: "/discover/tv",
                p: { with_genres: "10765", sort_by: "popularity.desc", "vote_count.gte": 80 },
                msg: "No sci-fi & fantasy shows found.",
                sl: 20
            },
            {
                key: "tmdb_romance_movies",
                el: getElement("romance-movies-grid"),
                ep: "/discover/movie",
                p: { with_genres: "10749,18", sort_by: "popularity.desc", "vote_count.gte": 80 },
                msg: "No romance & drama movies found.",
                sl: 20
            }
        ];

        const hydrateSection = (section, rowWrapper) => {
            if (section.el.children.length === 0) renderSkeletonGrid(section.el, 8);
            if (section.custom) {
                loadStaffPicks(section.el, section.msg, section.sl);
                return;
            }
            fetchAndCache(section.key, () => fetchFromTMDB(section.ep, {
                ...section.p,
                page: 1
            }), 3).then(data => {
                const validResults = data?.results?.filter(item => {
                    const type = determineContentType(item).toLowerCase(),
                        itemId = item.id,
                        hasPosterOrBackdrop = item.poster_path || item.backdrop_path;
                    return typeof itemId !== "undefined" && itemId !== null && !isNaN(Number(itemId)) && (type === "movie" || type === "tv") && hasPosterOrBackdrop;
                }).slice(0, section.sl);
                if (section.el.isConnected) {
                    renderContentGrid(section.el, validResults, section.msg);
                    if (rowWrapper && typeof window.setupScroller === "function") window.setupScroller(rowWrapper);
                }
            }).catch(() => {
                if (section.el.isConnected) section.el.innerHTML = "";
            });
        };

        sections.forEach((section, index) => {
            if (!section.el) return;
            const rowWrapper = section.el.closest('.content-row-wrapper');
            if (rowWrapper && !section.custom) {
                rowWrapper.dataset.endpoint = section.ep;
                rowWrapper.dataset.params = JSON.stringify(section.p);
                rowWrapper.dataset.rowPage = "1";
            }
            if (index < 3 || !rowWrapper) {
                hydrateSection(section, rowWrapper);
            } else {
                renderSkeletonGrid(section.el, 8);
                sectionLoaders.set(rowWrapper, () => hydrateSection(section, rowWrapper));
                _homeLazyRowObserver.observe(rowWrapper);
            }
        });
        if (window.auth?.currentUser && Object.keys(window.auth.currentUser.watchProgress || {}).length > 0) {
            loadPersonalizedRecommendations();
        } else {
            const recSection = document.getElementById("personalized-recommendations-section");
            if (recSection) {
                recSection.classList.add("hidden");
                recSection.style.display = "none";
            }
        }
        infiniteDiscoverIndex = 0;
        setupDiscoverInfiniteScroll();
        if (initialStyle) initialStyle.remove();
    } finally {
        _isHomePageLoading = false;
    }
}

let infiniteDiscoverPage = 1;
let infiniteDiscoverIndex = 0;
let isDiscoverLoadingMore = false;
let discoverObserver = null;

const INFINITE_DISCOVER_ROWS = [
    { title: "Psychological Thrillers", ep: "/discover/movie", p: { with_genres: "53,9648", sort_by: "popularity.desc", "vote_count.gte": 100 } },
    { title: "Critically Acclaimed Series", ep: "/discover/tv", p: { sort_by: "vote_average.desc", "vote_count.gte": 300, "vote_average.gte": 8 } },
    { title: "Heartwarming Family Picks", ep: "/discover/movie", p: { with_genres: "10751,16", sort_by: "popularity.desc", "vote_count.gte": 80 } },
    { title: "Docuseries & Real Stories", ep: "/discover/tv", p: { with_genres: "99", sort_by: "popularity.desc", "vote_count.gte": 40 } },
    { title: "Fantasy Legends & Lore", ep: "/discover/movie", p: { with_genres: "14,12", sort_by: "popularity.desc", "vote_count.gte": 100 } },
    { title: "Dark Mystery Series", ep: "/discover/tv", p: { with_genres: "9648,80", sort_by: "popularity.desc", "vote_count.gte": 80 } },
    { title: "Modern Action Sensation", ep: "/discover/movie", p: { with_genres: "28", "primary_release_date.gte": "2020-01-01", sort_by: "popularity.desc", "vote_count.gte": 120 } },
    { title: "Supernatural Horror", ep: "/discover/movie", p: { with_genres: "27", sort_by: "popularity.desc", "vote_count.gte": 100 } },
    { title: "Standout Comedies", ep: "/discover/movie", p: { with_genres: "35", sort_by: "popularity.desc", "vote_count.gte": 120 } },
    { title: "Sci-Fi Thrillers", ep: "/discover/movie", p: { with_genres: "878,53", sort_by: "popularity.desc", "vote_count.gte": 90 } }
];

async function loadNextDiscoverBatch(count = 2) {
    if (isDiscoverLoadingMore) return;
    isDiscoverLoadingMore = true;

    const container = document.querySelector("#discover-content .container");
    const sentinel = document.getElementById("discover-infinite-sentinel");
    if (!container) {
        isDiscoverLoadingMore = false;
        return;
    }

    if (infiniteDiscoverIndex >= INFINITE_DISCOVER_ROWS.length) {
        infiniteDiscoverIndex = 0;
        infiniteDiscoverPage++;
    }

    const batch = INFINITE_DISCOVER_ROWS.slice(infiniteDiscoverIndex, infiniteDiscoverIndex + count);
    infiniteDiscoverIndex += count;
    const currentPage = infiniteDiscoverPage;

    if (!window._infiniteRowCount) window._infiniteRowCount = 0;

    const rowTasks = batch.map((rowData) => {
        window._infiniteRowCount++;

        if (window._infiniteRowCount % 5 === 0) {
            const genres = ["drama", "horror", "scifi", "action", "animation"];
            const selectedGenre = genres[(window._infiniteRowCount / 5) % genres.length];
            const titlesMap = {
                drama: { title: "Drama Spotlight", sub: "Emotional and thought-provoking storytelling" },
                horror: { title: "Horror Spotlight", sub: "Chilling terrors & suspense" },
                scifi: { title: "Sci-Fi Spotlight", sub: "Futuristic sagas & cosmic odysseys" },
                action: { title: "Action Spotlight", sub: "Electrifying adventures & stunts" },
                animation: { title: "Animated Spotlight", sub: "Extraordinary animated masterworks" }
            };
            const meta = titlesMap[selectedGenre];

            const spotWrapper = document.createElement("div");
            spotWrapper.className = "spotlight-carousel-wrapper";
            spotWrapper.dataset.spotlightGenre = selectedGenre;
            spotWrapper.dataset.dynamicRow = "true";
            spotWrapper.innerHTML = `
                <div class="content-row-header">
                    <div class="row-header-title-group">
                        <h2>${meta.title}</h2>
                        <p class="row-header-subtitle">${meta.sub}</p>
                    </div>
                </div>
                <div class="spotlight-track"></div>
            `;

            if (sentinel && sentinel.parentNode === container) container.insertBefore(spotWrapper, sentinel);
            else container.appendChild(spotWrapper);

            if (typeof initSingleSpotlight === "function") initSingleSpotlight(spotWrapper);
        }

        const wrapper = document.createElement("div");
        wrapper.className = "content-row-wrapper";
        wrapper.dataset.dynamicRow = "true";
        wrapper.dataset.endpoint = rowData.ep;
        wrapper.dataset.params = JSON.stringify(rowData.p);
        wrapper.dataset.rowPage = String(currentPage);

        wrapper.innerHTML = `
            <div class="content-row-header">
                <div class="row-header-title-group">
                    <h2>${escapeHTML(rowData.title)}${currentPage > 1 ? ` (Page ${currentPage})` : ''}</h2>
                </div>
            </div>
            <div class="search-results-grid"></div>
        `;

        const grid = wrapper.querySelector(".search-results-grid");
        renderSkeletonGrid(grid, 10);

        if (sentinel && sentinel.parentNode === container) {
            container.insertBefore(wrapper, sentinel);
        } else {
            container.appendChild(wrapper);
        }

        const queryParams = { ...rowData.p, page: currentPage };
        const cacheKey = `discover_row_${rowData.title.replace(/\s+/g, "_")}_p${currentPage}`;
        return fetchAndCache(cacheKey, () => fetchFromTMDB(rowData.ep, queryParams), 30)
            .then((data) => {
                const validResults = (data?.results || []).filter(item => {
                    const type = determineContentType(item).toLowerCase();
                    return (type === "movie" || type === "tv") && (item.poster_path || item.backdrop_path);
                }).slice(0, 15);

                if (grid.isConnected) {
                    if (validResults.length > 0) {
                        renderContentGrid(grid, validResults, `No items found.`);
                        if (typeof window.setupScroller === "function") window.setupScroller(wrapper);
                    } else {
                        wrapper.remove();
                    }
                }
            })
            .catch(() => {
                if (grid.isConnected) wrapper.remove();
            });
    });

    await Promise.all(rowTasks);

    setTimeout(() => {
        isDiscoverLoadingMore = false;
        if (sentinel) {
            const rect = sentinel.getBoundingClientRect();
            if (rect.top <= window.innerHeight + 800) {
                loadNextDiscoverBatch(count);
            }
        }
    }, 300);
}

function setupDiscoverInfiniteScroll() {
    const container = document.querySelector("#discover-content .container");
    if (!container) return;

    let sentinel = document.getElementById("discover-infinite-sentinel");
    if (!sentinel) {
        sentinel = document.createElement("div");
        sentinel.id = "discover-infinite-sentinel";
        sentinel.style.cssText = "width: 100%; height: 100px; pointer-events: none;";
        container.appendChild(sentinel);
    }

    if (discoverObserver) discoverObserver.disconnect();

    discoverObserver = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) {
            loadNextDiscoverBatch(2);
        }
    }, { rootMargin: "800px 0px" });

    discoverObserver.observe(sentinel);
}