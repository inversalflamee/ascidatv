function setupEventListeners() {
    let lastBodyBgScrollY = null;
    document.addEventListener("click", (e) => {
        const target = e.target,
            overlay = target.closest(
                "#details-overlay, #settings-overlay, #login-modal-overlay, #media-preview-modal, #custom-confirm-overlay, .details-overlay, .login-modal-overlay, .media-preview-modal, .custom-confirm-overlay",
            );
        if (overlay) {
            if (overlay.classList.contains('swipe-closing')) {
                return;
            }
            if (
                target === overlay ||
                target.classList.contains("details-overlay-backdrop") ||
                target.classList.contains("login-modal-backdrop")
            ) {
                if (overlay.id === "settings-overlay" && window.innerWidth >= 910) return;
                if (overlay.id === "details-overlay") closeDetailsOverlay();
                else if (overlay.id === "media-preview-modal") closeTrailerModal();
                else if (overlay.id === "custom-confirm-overlay") {
                    const cancelBtn = overlay.querySelector("#custom-confirm-cancel-btn");
                    if (cancelBtn) cancelBtn.click();
                } else {
                    const backdrop = overlay.querySelector(".details-overlay-backdrop");
                    if (backdrop) backdrop.click();
                }
            }
        }
    });

    let tvModeCursorTimeout = null;
    document.addEventListener("mousemove", () => {
        if (!document.documentElement.classList.contains("tv-mode")) return;
        document.documentElement.classList.add("tv-mode-cursor-visible");
        clearTimeout(tvModeCursorTimeout);
        tvModeCursorTimeout = setTimeout(() => {
            document.documentElement.classList.remove("tv-mode-cursor-visible");
        }, 3000);
    });

    const customConfirmOverlay = document.getElementById(
        "custom-confirm-overlay",
    );
    if (customConfirmOverlay)
        customConfirmOverlay.addEventListener("click", (e) => {
            if (e.target === customConfirmOverlay) {
                const cancelBtn = customConfirmOverlay.querySelector(
                    "#custom-confirm-cancel-btn",
                );
                if (cancelBtn) cancelBtn.click();
            }
        });
    if (trailerModal)
        trailerModal.addEventListener("click", (e) => {
            if (e.target === trailerModal) closeTrailerModal();
        });
    if (trailerModalClose)
        trailerModalClose.addEventListener("click", closeTrailerModal);
    const savedPlayerSource = window.auth.getSetting(STORAGE_KEY_PLAYER_SOURCE),
        validSource = savedPlayerSource
            ? (window.PLAYER_SOURCES_CONFIG || []).find(
                (s) => s.id.toLowerCase() === (savedPlayerSource || "").toLowerCase(),
            )
            : null;
    if (validSource) currentPlayerSource = validSource.id;
    else {
        const defaultSource = (window.PLAYER_SOURCES_CONFIG || []).find(s => s.id === "vylaapi")?.id || "vylaapi";
        if (savedPlayerSource)
            window.auth.updateSetting(STORAGE_KEY_PLAYER_SOURCE, defaultSource);
        currentPlayerSource = defaultSource;
    }
    updateAllFavoriteAndWatchLaterIcons();
    if (document.body.dataset.pageContext === "home") {
        setupHomeTabDropdowns();
    }

    function getFocusableElements(container = document) {
        return Array.from(container.querySelectorAll(
            'button:not([disabled]):not([tabindex="-1"]):not(.scroller-arrow):not(.spotlight-arrow):not(.trailer-scroll-arrow):not(.cast-scroll-arrow):not(.card-play-btn):not(.favorite-toggle):not(.watch-later-toggle), ' +
            '[href]:not([tabindex="-1"]), ' +
            'input:not([disabled]):not([tabindex="-1"]), ' +
            'select:not([disabled]):not([tabindex="-1"]), ' +
            'textarea:not([disabled]):not([tabindex="-1"]), ' +
            '[tabindex]:not([tabindex="-1"]):not([disabled]):not(.scroller-arrow):not(.card-link), ' +
            '.content-card:not([disabled]), ' +
            '.spotlight-slide:not([disabled]), ' +
            '.cast-card:not([disabled])'
        )).filter(el => {
            if (el.closest('.content-card') && el !== el.closest('.content-card')) return false;
            if (el.closest('.hidden, .skeleton-layer, [style*="display: none"], [style*="display:none"]')) return false;
            if (el.classList.contains('scroller-arrow') || el.classList.contains('spotlight-arrow')) return false;
            if (el.classList.contains('card-link')) return false;
            if (el.closest('.content-card') && el !== el.closest('.content-card')) return false;
            const rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 && window.getComputedStyle(el).visibility !== 'hidden';
        });
    }

    function findDirectionalTarget(currentEl, direction, candidates) {
        const curRect = currentEl.getBoundingClientRect();
        const curCenter = {
            x: curRect.left + curRect.width / 2,
            y: curRect.top + curRect.height / 2
        };

        const inOverlay = Boolean(currentEl.closest("#details-overlay, .details-overlay"));

        const inSettings = Boolean(currentEl.closest("#settings-overlay"));
        if (inSettings) {
            const inSidebar = Boolean(currentEl.closest("#settings-main-view"));
            const activeView = document.querySelector(".settings-view.active:not(#settings-main-view)");
            const editProfileBtn = document.getElementById("edit-profile-btn");

            if (currentEl === editProfileBtn) {
                if (direction === "ArrowDown") {
                    const firstItem = document.querySelector("#settings-main-view .settings-list-item:not([disabled])");
                    if (firstItem) return firstItem;
                }
                if (direction === "ArrowRight" && activeView) {
                    const firstControl = activeView.querySelector(
                        'input:not([disabled]):not([type="hidden"]), select:not([disabled]), button:not([disabled]):not([tabindex="-1"]), .theme-option, [tabindex="0"]'
                    );
                    if (firstControl) return firstControl;
                }
            } else if (inSidebar) {
                const items = Array.from(document.querySelectorAll("#settings-main-view .settings-list-item:not([disabled])"));
                const currentIdx = items.indexOf(currentEl);

                if (direction === "ArrowUp") {
                    if (currentIdx === 0 && editProfileBtn && window.getComputedStyle(editProfileBtn).display !== "none") {
                        return editProfileBtn;
                    }
                    if (currentIdx > 0) {
                        return items[currentIdx - 1];
                    }
                }
                if (direction === "ArrowDown") {
                    if (currentIdx !== -1 && currentIdx < items.length - 1) {
                        return items[currentIdx + 1];
                    }
                }
                if (direction === "ArrowRight") {
                    if (currentEl.classList.contains("settings-list-item")) {
                        currentEl.click();
                    }
                    const updatedActiveView = document.querySelector(".settings-view.active:not(#settings-main-view)");
                    if (updatedActiveView) {
                        const firstControl = updatedActiveView.querySelector(
                            'input:not([disabled]):not([type="hidden"]), select:not([disabled]), button:not([disabled]):not([tabindex="-1"]), .theme-option, [tabindex="0"]'
                        );
                        if (firstControl) return firstControl;
                    }
                }
            } else {
                if (direction === "ArrowLeft") {
                    const selectedNav = document.querySelector("#settings-main-view .settings-list-item.selected") ||
                        document.querySelector("#settings-main-view .settings-list-item[data-target]");
                    if (selectedNav) return selectedNav;
                }
            }
        }

        const inLogin = Boolean(currentEl.closest("#login-modal-overlay"));
        if (inLogin) {
            const modal = currentEl.closest("#login-modal-overlay");
            const mode = modal.querySelector("#login-form")?.dataset.mode || "login";
            const isSignup = mode === "signup";

            const loginTab = modal.querySelector('.tab-button[data-tab="login"]');
            const signupTab = modal.querySelector('.tab-button[data-tab="signup"]');
            const usernameInput = modal.querySelector("#username-input");
            const passwordInput = modal.querySelector("#password-input");
            const confirmInput = modal.querySelector("#confirm-password-input");
            const termsCheckbox = modal.querySelector("#terms-checkbox");
            const authBtn = modal.querySelector("#auth-action-btn");
            const guestBtn = modal.querySelector("#guest-btn");

            if (currentEl.classList.contains("tab-button")) {
                if (direction === "ArrowRight" && currentEl === loginTab && signupTab) {
                    signupTab.click();
                    return signupTab;
                }
                if (direction === "ArrowLeft" && currentEl === signupTab && loginTab) {
                    loginTab.click();
                    return loginTab;
                }
                if (direction === "ArrowDown") {
                    return usernameInput;
                }
            }

            if (currentEl === usernameInput) {
                if (direction === "ArrowDown") return passwordInput;
                if (direction === "ArrowUp") return modal.querySelector(".tab-button.active") || loginTab;
            }

            if (currentEl === passwordInput) {
                if (direction === "ArrowDown") return isSignup ? confirmInput : authBtn;
                if (direction === "ArrowUp") return usernameInput;
            }

            if (currentEl === confirmInput) {
                if (direction === "ArrowDown") return termsCheckbox || authBtn;
                if (direction === "ArrowUp") return passwordInput;
            }

            if (currentEl === termsCheckbox) {
                if (direction === "ArrowDown") return authBtn;
                if (direction === "ArrowUp") return confirmInput;
            }

            if (currentEl === authBtn) {
                if (direction === "ArrowDown") return guestBtn;
                if (direction === "ArrowUp") {
                    if (isSignup) return termsCheckbox || confirmInput;
                    return passwordInput;
                }
            }

            if (currentEl === guestBtn) {
                if (direction === "ArrowUp") return authBtn;
            }
        }

        if (inOverlay) {
            if (direction === "ArrowRight") {
                if (currentEl.id === "overlay-play-btn") {
                    const moreBtn = document.getElementById("overlay-more-actions-btn");
                    if (moreBtn && window.getComputedStyle(moreBtn).display !== "none") return moreBtn;
                    const favBtn = document.getElementById("overlay-favorite-btn");
                    if (favBtn && window.getComputedStyle(favBtn).display !== "none") return favBtn;
                }
                if (currentEl.id === "overlay-more-actions-btn") {
                    const iconActions = document.querySelector(".details-overlay-actions .icon-actions");
                    if (iconActions) {
                        iconActions.classList.add("expanded");
                        currentEl.classList.add("active");
                        currentEl.setAttribute("aria-expanded", "true");
                    }
                    const favBtn = document.getElementById("overlay-favorite-btn");
                    if (favBtn) return favBtn;
                }
            }

            if (direction === "ArrowLeft") {
                if (currentEl.closest(".overlay-more-dropdown")) {
                    const iconActions = document.querySelector(".details-overlay-actions .icon-actions");
                    const moreBtn = document.getElementById("overlay-more-actions-btn");
                    if (iconActions) iconActions.classList.remove("expanded");
                    if (moreBtn) {
                        moreBtn.classList.remove("active");
                        moreBtn.setAttribute("aria-expanded", "false");
                        return moreBtn;
                    }
                }
                if (currentEl.id === "overlay-more-actions-btn") {
                    const playBtn = document.getElementById("overlay-play-btn");
                    if (playBtn) return playBtn;
                }
            }

            if (currentEl.closest(".overlay-more-dropdown")) {
                const items = Array.from(document.querySelectorAll(".overlay-more-dropdown .more-menu-item"));
                const idx = items.indexOf(currentEl);
                if (direction === "ArrowDown" && idx >= 0 && idx < items.length - 1) {
                    return items[idx + 1];
                }
                if (direction === "ArrowUp") {
                    if (idx > 0) return items[idx - 1];
                    const moreBtn = document.getElementById("overlay-more-actions-btn");
                    if (moreBtn) return moreBtn;
                }
            }

            if (direction === "ArrowDown") {
                if (currentEl.closest(".details-overlay-actions")) {
                    const isVisible = (el) => {
                        if (!el) return false;
                        if (el.closest(".hidden")) return false;
                        const s = window.getComputedStyle(el);
                        return s.display !== "none" && s.visibility !== "hidden";
                    };

                    const seasonBtn = document.getElementById("season-select-button");
                    if (seasonBtn && isVisible(seasonBtn)) {
                        return seasonBtn;
                    }

                    const firstEp = document.querySelector("#overlay-episodes-grid .content-card");
                    if (firstEp && isVisible(firstEp)) return firstEp;

                    const firstTrailer = document.querySelector("#overlay-trailers-grid .content-card");
                    if (firstTrailer && isVisible(firstTrailer)) return firstTrailer;

                    const firstRelated = document.querySelector("#overlay-related-grid .content-card");
                    if (firstRelated && isVisible(firstRelated)) return firstRelated;

                    const firstCast = document.querySelector("#overlay-cast-grid .cast-card");
                    if (firstCast && isVisible(firstCast)) return firstCast;
                }

                if (currentEl.id === "season-select-button" || currentEl.closest(".season-select-ui-wrapper")) {
                    const firstEp = document.querySelector("#overlay-episodes-grid .content-card") ||
                        document.querySelector("#overlay-episodes-section .content-card");
                    if (firstEp) return firstEp;

                    const firstTrailer = document.querySelector("#overlay-trailers-grid .content-card");
                    if (firstTrailer) return firstTrailer;

                    const firstRelated = document.querySelector("#overlay-related-grid .content-card");
                    if (firstRelated) return firstRelated;
                }

                const currentCard = currentEl.closest(".content-card, .cast-card");
                if (currentCard) {
                    const currentGrid = currentCard.closest("#overlay-episodes-grid, #overlay-trailers-grid, #overlay-related-grid, #overlay-cast-grid");
                    const sections = [
                        document.querySelector("#overlay-episodes-grid"),
                        document.querySelector("#overlay-trailers-grid"),
                        document.querySelector("#overlay-related-grid"),
                        document.querySelector("#overlay-cast-grid")
                    ].filter(Boolean);

                    const currentIdx = sections.indexOf(currentGrid);
                    if (currentIdx !== -1 && currentIdx < sections.length - 1) {
                        for (let i = currentIdx + 1; i < sections.length; i++) {
                            const nextCard = sections[i].querySelector(".content-card, .cast-card");
                            if (nextCard && !nextCard.closest(".hidden")) return nextCard;
                        }
                    }
                }
            }

            if (direction === "ArrowUp") {
                const currentCard = currentEl.closest(".content-card, .cast-card");
                if (currentCard) {
                    const currentGrid = currentCard.closest("#overlay-episodes-grid, #overlay-trailers-grid, #overlay-related-grid, #overlay-cast-grid");
                    const sections = [
                        document.querySelector("#overlay-episodes-grid"),
                        document.querySelector("#overlay-trailers-grid"),
                        document.querySelector("#overlay-related-grid"),
                        document.querySelector("#overlay-cast-grid")
                    ].filter(Boolean);

                    const currentIdx = sections.indexOf(currentGrid);
                    if (currentIdx > 0) {
                        for (let i = currentIdx - 1; i >= 0; i--) {
                            const prevCard = sections[i].querySelector(".content-card, .cast-card");
                            if (prevCard && !prevCard.closest(".hidden")) return prevCard;
                        }
                    } else if (currentIdx === 0) {
                        const seasonBtn = document.getElementById("season-select-button");
                        if (seasonBtn && window.getComputedStyle(seasonBtn).display !== "none" && !seasonBtn.closest(".hidden")) {
                            return seasonBtn;
                        }
                        const playBtn = document.getElementById("overlay-play-btn");
                        if (playBtn) return playBtn;
                    }
                }

                if (currentEl.id === "season-select-button") {
                    const playBtn = document.getElementById("overlay-play-btn");
                    if (playBtn) return playBtn;
                }
            }
        }

        const isNav = Boolean(currentEl.closest(".nav-island-container, #mainNavbar"));
        const isHero = Boolean(currentEl.closest(".hero-banner-actions, .cta-button-wrapper, #homePageHeroBanner"));
        const isSpotlight = Boolean(currentEl.closest(".spotlight-carousel-wrapper"));

        if (isNav) {
            if (direction === "ArrowRight") {
                if (currentEl.matches('[data-tab="discover"]') || currentEl.closest('[data-tab="discover"]')) {
                    const moviesBtn = document.querySelector('.island-btn[data-tab="movies"]');
                    if (moviesBtn) return moviesBtn;
                }
                if (currentEl.matches('[data-tab="movies"]') || currentEl.closest('[data-tab="movies"]')) {
                    const tvShowsBtn = document.querySelector('.island-btn[data-tab="tv-shows"]');
                    if (tvShowsBtn) return tvShowsBtn;
                }
                if (currentEl.matches('[data-tab="tv-shows"]') || currentEl.closest('[data-tab="tv-shows"]')) {
                    const animeBtn = document.querySelector('.island-btn[data-tab="anime"]');
                    if (animeBtn) return animeBtn;
                }
                if (currentEl.matches('[data-tab="anime"]') || currentEl.closest('[data-tab="anime"]')) {
                    const settingsBtn = document.getElementById("settings-btn-island");
                    if (settingsBtn) return settingsBtn;
                }
                if (currentEl.id === "settings-btn-island") {
                    const searchBtn = document.getElementById("navbarSearchToggle") || document.querySelector(".nav-island-search-btn");
                    if (searchBtn && window.getComputedStyle(searchBtn).display !== "none") return searchBtn;
                }
            }
            if (direction === "ArrowLeft") {
                if (currentEl.id === "settings-btn-island") {
                    const animeBtn = document.querySelector('.island-btn[data-tab="anime"]');
                    if (animeBtn) return animeBtn;
                }
                if (currentEl.matches('[data-tab="anime"]') || currentEl.closest('[data-tab="anime"]')) {
                    const tvShowsBtn = document.querySelector('.island-btn[data-tab="tv-shows"]');
                    if (tvShowsBtn) return tvShowsBtn;
                }
                if (currentEl.matches('[data-tab="tv-shows"]') || currentEl.closest('[data-tab="tv-shows"]')) {
                    const moviesBtn = document.querySelector('.island-btn[data-tab="movies"]');
                    if (moviesBtn) return moviesBtn;
                }
                if (currentEl.matches('[data-tab="movies"]') || currentEl.closest('[data-tab="movies"]')) {
                    const discoverBtn = document.querySelector('.island-btn[data-tab="discover"]');
                    if (discoverBtn) return discoverBtn;
                }
                if (currentEl.id === "navbarSearchToggle" || currentEl.classList.contains("nav-island-search-btn")) {
                    const settingsBtn = document.getElementById("settings-btn-island");
                    if (settingsBtn) return settingsBtn;
                }
            }
        }

        const getActiveScope = () => document.querySelector(".tab-content.active") || document.body;

        const firstVisibleCard = (scopeEl) => Array.from(scopeEl.querySelectorAll(".content-card"))
            .find(c => !c.closest('.hidden, .skeleton-layer') && c.getBoundingClientRect().width > 0);

        if (!inOverlay && direction === "ArrowDown") {
            if (isNav) {
                const heroTarget = document.getElementById("heroBannerPlayBtn") ||
                    document.querySelector(".hero-banner-actions button, .hero-banner-actions a");
                if (heroTarget) return heroTarget;
            }
            if (isHero) {
                const activeScope = getActiveScope();

                const spotlightBanner = activeScope.querySelector(".spotlight-carousel-wrapper:not(.hidden):not(.skeleton-layer) .spotlight-slide.active .spotlight-banner") ||
                    activeScope.querySelector(".spotlight-carousel-wrapper:not(.hidden):not(.skeleton-layer) .spotlight-banner");

                if (spotlightBanner) return spotlightBanner;

                const firstContentCard = firstVisibleCard(activeScope);
                if (firstContentCard) return firstContentCard;

                const fallbackCard = firstVisibleCard(document.body);
                if (fallbackCard) return fallbackCard;
            }
            if (isSpotlight) {
                const spotlightWrapper = currentEl.closest(".spotlight-carousel-wrapper");
                const spotlightRect = spotlightWrapper ? spotlightWrapper.getBoundingClientRect() : curRect;
                const activeScope = getActiveScope();

                const firstCardBelow = Array.from(activeScope.querySelectorAll(".content-card"))
                    .find(c => !c.closest('.hidden, .skeleton-layer') && c.getBoundingClientRect().width > 0 && c.getBoundingClientRect().top >= spotlightRect.bottom - 4);

                if (firstCardBelow) return firstCardBelow;

                const anyCard = firstVisibleCard(activeScope);
                if (anyCard) return anyCard;
            }
        }

        if (!inOverlay && direction === "ArrowUp") {
            if (isSpotlight) {
                const heroTarget = document.getElementById("heroBannerPlayBtn") ||
                    document.querySelector(".hero-banner-actions button, .hero-banner-actions a");
                if (heroTarget) return heroTarget;
            }
            if (isHero) {
                const navTarget = document.querySelector(".nav-island-container .island-btn.active, .nav-island-container .island-btn, .nav-island-search-btn");
                if (navTarget) return navTarget;
            }
            const card = currentEl.closest(".content-card");
            if (card) {
                const activeScope = getActiveScope();
                const row = card.closest(".content-row-wrapper");
                const allRows = Array.from(activeScope.querySelectorAll(".content-row-wrapper:not(.hidden), .spotlight-carousel-wrapper:not(.hidden)"));
                const currentRowIdx = allRows.indexOf(row);
                if (currentRowIdx <= 0) {
                    const spotlightBanner = activeScope.querySelector(".spotlight-carousel-wrapper:not(.hidden):not(.skeleton-layer) .spotlight-slide.active .spotlight-banner");
                    if (spotlightBanner) return spotlightBanner;

                    const heroTarget = document.getElementById("heroBannerPlayBtn") ||
                        document.querySelector(".hero-banner-actions button, .hero-banner-actions a");
                    if (heroTarget) return heroTarget;
                }
            }
        }

        let bestCandidate = null;
        let minScore = Infinity;

        for (const candidate of candidates) {
            if (candidate === currentEl || candidate.contains(currentEl) || currentEl.contains(candidate)) continue;
            const targetRect = candidate.getBoundingClientRect();
            const targetCenter = {
                x: targetRect.left + targetRect.width / 2,
                y: targetRect.top + targetRect.height / 2
            };

            const dx = targetCenter.x - curCenter.x;
            const dy = targetCenter.y - curCenter.y;

            let isDirectionMatch = false;
            let primaryDist = 0;
            let secondaryDist = 0;

            if (direction === "ArrowRight") {
                isDirectionMatch = dx > 8;
                primaryDist = dx;
                secondaryDist = Math.abs(dy);
            } else if (direction === "ArrowLeft") {
                isDirectionMatch = dx < -8;
                primaryDist = Math.abs(dx);
                secondaryDist = Math.abs(dy);
            } else if (direction === "ArrowDown") {
                isDirectionMatch = dy > 8;
                primaryDist = dy;
                secondaryDist = Math.abs(dx);
            } else if (direction === "ArrowUp") {
                isDirectionMatch = dy < -8;
                primaryDist = Math.abs(dy);
                secondaryDist = Math.abs(dx);
            }

            if (isDirectionMatch) {
                const score = primaryDist + secondaryDist * 2.2;
                if (score < minScore) {
                    minScore = score;
                    bestCandidate = candidate;
                }
            }
        }
        return bestCandidate;
    }

    let lastFocusedCard = null;

    const focusActiveIslandBtn = () => {
        if (!document.documentElement.classList.contains("tv-mode")) return;
        if (document.querySelector(".details-overlay.active, .login-modal-overlay.active, #settings-overlay.active, #media-preview-modal.active, #custom-confirm-overlay.active")) return;
        const targetBtn = document.querySelector(".nav-island-container .island-btn.active") || document.querySelector(".nav-island-container .island-btn:not([tabindex='-1'])");
        if (targetBtn) targetBtn.focus({ preventScroll: true });
    };

    if (document.documentElement.classList.contains("tv-mode")) {
        requestAnimationFrame(focusActiveIslandBtn);
        setTimeout(focusActiveIslandBtn, 150);
        setTimeout(focusActiveIslandBtn, 900);
    }

    document.addEventListener("keydown", (e) => {
        const activeDropdown = document.querySelector(".floating-dropdown.active");

        if (e.key === "Escape" || e.key === "Back" || e.key === "BrowserBack" || e.key === "GoBack") {
            const liveOverlay = (typeof syncActiveOverlay === "function") ? syncActiveOverlay() : activeOverlay;
            if (liveOverlay) {
                e.preventDefault();
                if (liveOverlay.id === "details-overlay") {
                    if (typeof goBackOverlay === "function" && window.overlayNavStack?.length > 0) {
                        goBackOverlay();
                    } else {
                        closeDetailsOverlay();
                    }
                } else if (liveOverlay.id === "settings-overlay") {
                    const inContent = document.activeElement && document.activeElement.closest(".settings-view:not(#settings-main-view)");
                    if (inContent) {
                        const selectedNav = document.querySelector("#settings-main-view .settings-list-item.selected") ||
                            document.querySelector("#settings-main-view .settings-list-item[data-target]");
                        if (selectedNav) {
                            selectedNav.focus({ preventScroll: true });
                            return;
                        }
                    }
                    if (window.settingsManager) window.settingsManager.close();
                } else if (liveOverlay.id === "login-modal-overlay") {
                    liveOverlay.querySelector(".login-modal-backdrop")?.click();
                    const playBtn = document.getElementById("heroBannerPlayBtn") || document.querySelector(".hero-banner-actions .hero-play-btn, .hero-banner-actions .cta-button");
                    if (playBtn) {
                        requestAnimationFrame(() => playBtn.focus({ preventScroll: true }));
                    }
                    return;
                } else if (liveOverlay.id === "media-preview-modal") {
                    if (typeof closeTrailerModal === "function") closeTrailerModal();
                } else if (liveOverlay.id === "custom-confirm-overlay") {
                    liveOverlay.querySelector("#custom-confirm-cancel-btn")?.click();
                }
                return;
            }
        }

        if (activeDropdown) {
            const items = Array.from(activeDropdown.querySelectorAll(".floating-dropdown-item"));
            const curIdx = items.indexOf(document.activeElement);

            if (e.key === "ArrowDown") {
                e.preventDefault();
                const nextIdx = (curIdx + 1) % items.length;
                items[nextIdx].focus();
                return;
            }

            if (e.key === "ArrowUp") {
                e.preventDefault();
                const prevIdx = (curIdx - 1 + items.length) % items.length;
                items[prevIdx].focus();
                return;
            }

            if (e.key === "Enter") {
                e.preventDefault();
                if (document.activeElement && document.activeElement.classList.contains("floating-dropdown-item")) {
                    document.activeElement.click();
                }
                return;
            }
            return;
        }

        const isInput = document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "TEXTAREA");

        const isTextInput = document.activeElement && (
            document.activeElement.tagName === "TEXTAREA" ||
            (document.activeElement.tagName === "INPUT" && !["checkbox", "radio", "button", "submit", "reset"].includes(document.activeElement.type) && !document.activeElement.closest("#settings-overlay"))
        );

        if (isTextInput && !["ArrowUp", "ArrowDown"].includes(e.key)) return;

        if (e.key === "Escape" && !activeOverlay && document.body.classList.contains("search-route-active")) {
            e.preventDefault();
            window.closeSearchPage?.(true);
            return;
        }

        if (e.key === "/" && !isInput && !activeOverlay) {
            e.preventDefault();
            if (typeof window.openSearchPage === "function") {
                window.openSearchPage(undefined, undefined, true);
            }
            return;
        }

        if (isInput && !["ArrowUp", "ArrowDown"].includes(e.key)) return;

        if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)) {
            const currentFocused = document.activeElement;
            const liveOverlay = (typeof syncActiveOverlay === "function") ? syncActiveOverlay() : activeOverlay;
            const scope = liveOverlay ? liveOverlay.querySelector(".details-overlay-pane, .login-modal-pane, .custom-confirm-box, .media-preview-pane") || liveOverlay : document.body;
            const candidates = getFocusableElements(scope);

            const spotlightBanner = currentFocused?.closest(".spotlight-banner");
            if (spotlightBanner && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
                e.preventDefault();
                const carouselEl = spotlightBanner.closest(".spotlight-carousel-wrapper");
                const track = carouselEl?.querySelector(".spotlight-track");
                const allSlides = Array.from(track?.querySelectorAll(".spotlight-slide") || []);
                const currentSlide = spotlightBanner.closest(".spotlight-slide");
                const curIdx = allSlides.indexOf(currentSlide);
                const nextIdx = e.key === "ArrowRight" ? curIdx + 1 : curIdx - 1;

                if (allSlides[nextIdx]) {
                    const nextBanner = allSlides[nextIdx].querySelector(".spotlight-banner");
                    if (nextBanner) {
                        nextBanner.focus({ preventScroll: true });
                        const slideWidth = allSlides[nextIdx].offsetWidth || 300;
                        track.scrollBy({ left: e.key === "ArrowRight" ? slideWidth : -slideWidth, behavior: "smooth" });
                    }
                }
                return;
            }

            const isTV = document.documentElement.classList.contains("tv-mode") || (typeof window.isTVDevice === "function" && window.isTVDevice());
            const heroBanner = !liveOverlay && (
                currentFocused?.closest(".hero-banner, .hero-banner-content, #homePageHeroBanner") ||
                ((!currentFocused || currentFocused === document.body) && window.scrollY < 300 && document.body.dataset.pageContext === "home")
            );
            if (!isTV && heroBanner && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
                e.preventDefault();
                if (window.homePageCarousel && typeof window.homePageCarousel.next === "function" && typeof window.homePageCarousel.prev === "function") {
                    if (e.key === "ArrowRight") {
                        window.homePageCarousel.next();
                    } else {
                        window.homePageCarousel.prev();
                    }
                }
                return;
            }

            if (currentFocused && currentFocused !== document.body) {
                const nextTarget = findDirectionalTarget(currentFocused, e.key, candidates);
                if (nextTarget) {
                    e.preventDefault();
                    const isHorizontalRow = nextTarget.closest(".search-results-grid, .overlay-grid, .cast-grid-overlay, .scroller-grid, .episode-grid");

                    nextTarget.focus({ preventScroll: Boolean(isHorizontalRow) });
                    if (isHorizontalRow && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
                        nextTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
                    } else if (typeof nextTarget.scrollIntoView === "function") {
                        nextTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
                    }
                    return;
                }
            }
        }

        if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
            const focused = document.activeElement;
            if (!focused || focused === document.body) return;
            if (focused.id === "guest-btn" || focused.id === "auth-action-btn") {
                e.preventDefault();
                focused.click();
                return;
            }
            if (focused.classList.contains("settings-list-item") || focused.classList.contains("tab-button")) {
                e.preventDefault();
                focused.click();
                return;
            }
            if (focused.tagName === "INPUT" && (focused.type === "checkbox" || focused.type === "radio")) {
                if (e.key === "Enter") {
                    e.preventDefault();
                    focused.click();
                    return;
                }
            }
            if (focused.id === "username-input" && e.key === "Enter") {
                e.preventDefault();
                const pwd = document.getElementById("password-input");
                if (pwd) pwd.focus();
                return;
            }
            if (focused.id === "password-input" && e.key === "Enter") {
                e.preventDefault();
                const form = document.getElementById("login-form");
                if (form?.dataset.mode === "signup") {
                    const confirmPwd = document.getElementById("confirm-password-input");
                    if (confirmPwd) confirmPwd.focus();
                } else {
                    const submitBtn = document.getElementById("auth-action-btn");
                    if (submitBtn) submitBtn.click();
                }
                return;
            }
            if (focused.tagName === "INPUT" || focused.tagName === "TEXTAREA" || focused.tagName === "SELECT") return;
            if (focused.classList.contains("content-card")) {
                e.preventDefault();
                const cardLink = focused.querySelector(".card-link") || focused;
                if (cardLink) cardLink.click();
                return;
            }
            if (focused.classList.contains("spotlight-banner") || focused.classList.contains("cast-card")) {
                e.preventDefault();
                focused.click();
                return;
            }
            if (e.key === " " && (focused.tagName === "BUTTON" || focused.tagName === "A")) {
                e.preventDefault();
                focused.click();
            }
        }
    });

    window.addEventListener("popstate", (event) => {
        const { pageId, params } = parsePathAndParams(),
            newUrl = new URL(window.location.href),
            isSearchPath = newUrl.pathname.startsWith("/search"),
            isSettingsPath = newUrl.pathname.startsWith("/settings"),
            isSettingsActive = Boolean(document.getElementById("settings-overlay")?.classList.contains("active")),
            hasOverlayParams =
                newUrl.searchParams.has("type") && newUrl.searchParams.has("id"),
            wasDetailsOverlayActive =
                detailsOverlay && detailsOverlay.classList.contains("active");

        if (isSettingsPath && !isSettingsActive) {
            window.settingsManager?.open({ fromHistory: true });
        } else if (!isSettingsPath && isSettingsActive) {
            window.settingsManager?.close({ fromHistory: true });
        }

        if (isSearchPath && !document.body.classList.contains("search-route-active")) {
            window.openSearchPage?.(params.inlineSearchQuery || newUrl.searchParams.get("q") || "", newUrl.searchParams.get("mode") || "titles", false);
        } else if (!isSearchPath && !isSettingsPath && document.body.classList.contains("search-route-active")) {
            window.closeSearchPage?.(false);
        }

        if (hasOverlayParams) {
            if (
                !detailsOverlay ||
                !detailsOverlay.classList.contains("active") ||
                detailsOverlay.dataset.id !== newUrl.searchParams.get("id") ||
                detailsOverlay.dataset.type !== newUrl.searchParams.get("type")
            )
                openDetailsOverlay(
                    newUrl.searchParams.get("type"),
                    newUrl.searchParams.get("id"),
                    newUrl.searchParams.get("s"),
                    newUrl.searchParams.get("e"),
                    !0,
                );
            if (detailsOverlayBack)
                detailsOverlayBack.classList.toggle(
                    "hidden",
                    !(event.state && event.state.wasOpenedFromOverlay),
                );
        } else if (wasDetailsOverlayActive && !hasOverlayParams) {
            closeDetailsOverlay(!1);
        } else if (!isSearchPath) {
            loadPageContent(pageId, params);
        }
    });

    if (clearHistoryBtn) {
        clearHistoryBtn.addEventListener("click", async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const confirmed = await window.auth.showCustomConfirm({
                title: "Clear Watch History?",
                message: "This will permanently remove all of your watch history. This action cannot be undone.",
                okText: "Clear History",
                isDestructive: !0,
            });
            if (confirmed) {
                if (window.auth.currentUser) {
                    try {
                        if (typeof window.auth.clearAllWatchProgress === 'function') {
                            await window.auth.clearAllWatchProgress();
                        } else if (typeof window.auth.saveUserData === 'function') {
                            window.auth.currentUser.watchProgress = {};
                            await window.auth.saveUserData();
                        }
                    } catch (error) {
                    }
                    window.auth.currentUser.watchProgress = {};
                    if (typeof window.renderHistoryRow === "function") window.renderHistoryRow();
                    window.dispatchEvent(new CustomEvent("user-lists-updated"));
                    if (typeof showNotification === 'function') showNotification("Watch history has been cleared.", "success");
                }
            }
        });
    }

    let scrollRaf = null;
    let lastBodyAfterRatio = null;
    let lastFadeOpacity = null;
    let heroTransformApplied = false;
    const heroBg = heroBannerBackground || document.querySelector(".hero-banner-background");

    window.addEventListener(
        "scroll",
        () => {
            if (scrollRaf) return;
            scrollRaf = requestAnimationFrame(() => {
                scrollRaf = null;
                if (document.body.classList.contains("scroll-locked")) return;

                const currentScrollY = getScrollY();
                if (currentScrollY === lastBodyBgScrollY) return;
                lastBodyBgScrollY = currentScrollY;

                const isMinimal = document.body.classList.contains("minimal-mode-active");
                if (heroBg && !isMinimal) {
                    if (window.innerWidth <= 909 && currentScrollY > 0) {
                        const heroScale = 1 + Math.min(currentScrollY * 0.0002, 0.12);
                        heroBg.style.transform = `scale(${heroScale}) translateZ(0)`;
                        heroTransformApplied = true;
                    } else if (heroTransformApplied) {
                        heroBg.style.transform = "";
                        heroTransformApplied = false;
                    }
                }

                if (document.body.classList.contains("has-dynamic-bg")) {
                    const ratio = Math.max(0, Math.min(currentScrollY / 2000, 1));
                    if (ratio !== lastBodyAfterRatio) {
                        lastBodyAfterRatio = ratio;
                        document.body.style.setProperty("--body-after-opacity", ratio);
                    }
                }

                if (document.getElementById("body-trailer-container")) {
                    const fadeOpacity = isMinimal
                        ? Math.min(currentScrollY / 100 + 0.85, 1)
                        : Math.min(currentScrollY / 800, 1);
                    if (fadeOpacity !== lastFadeOpacity) {
                        lastFadeOpacity = fadeOpacity;
                        document.body.style.setProperty("--fade-opacity", fadeOpacity);
                    }
                }
            });
        },
        { passive: true }
    );

    if (detailsOverlayBack)
        detailsOverlayBack.addEventListener("click", () => {
            if (typeof goBackOverlay === "function") {
                goBackOverlay();
            }
        });
    setupSettingsOverlay();

    function focusFirstInOverlay(overlayEl) {
        if (!overlayEl) return;
        requestAnimationFrame(() => {
            if (overlayEl.id === "settings-overlay") {
                const selectedItem = overlayEl.querySelector("#settings-main-view .settings-list-item.selected") ||
                    overlayEl.querySelector("#settings-main-view .settings-list-item[data-target]") ||
                    overlayEl.querySelector(".settings-list-item");
                if (selectedItem) {
                    selectedItem.focus({ preventScroll: true });
                    return;
                }
            }
            if (overlayEl.id === "login-modal-overlay") {
                const target = overlayEl.querySelector(".auth-tabs .tab-button.active") ||
                    overlayEl.querySelector('.tab-button[data-tab="login"]') ||
                    overlayEl.querySelector(".tab-button");
                if (target) {
                    target.focus({ preventScroll: true });
                    return;
                }
            }
            const pane = overlayEl.querySelector(".details-overlay-pane, .login-modal-pane, .custom-confirm-box, .media-preview-pane") || overlayEl;
            const target = pane.querySelector(
                "#overlay-play-btn, .tab-button.active, #custom-confirm-ok-btn, button:not([disabled]):not([tabindex='-1']), [href], input:not([disabled])"
            );
            if (target && typeof target.focus === "function") target.focus({ preventScroll: true });
        });
    }

    let _lastFocusedBeforeOverlay = null;

    document.querySelectorAll("#details-overlay, #settings-overlay, #login-modal-overlay, #media-preview-modal, #custom-confirm-overlay").forEach(overlayEl => {
        new MutationObserver(() => {
            const isActive = overlayEl.classList.contains("active");
            if (isActive && overlayEl.dataset._focusHandled !== "true") {
                overlayEl.dataset._focusHandled = "true";
                _lastFocusedBeforeOverlay = document.activeElement;
                focusFirstInOverlay(overlayEl);
            } else if (!isActive && overlayEl.dataset._focusHandled === "true") {
                delete overlayEl.dataset._focusHandled;
                const anotherActiveOverlay = document.querySelector("#details-overlay.active, #settings-overlay.active, #login-modal-overlay.active, #media-preview-modal.active, #custom-confirm-overlay.active");
                if (anotherActiveOverlay) {
                    focusFirstInOverlay(anotherActiveOverlay);
                    return;
                }
                if (overlayEl.id === "login-modal-overlay") {
                    const playBtn = document.getElementById("heroBannerPlayBtn") || document.querySelector(".hero-banner-actions .hero-play-btn, .hero-banner-actions .cta-button");
                    if (playBtn) {
                        playBtn.focus({ preventScroll: true });
                        _lastFocusedBeforeOverlay = null;
                        return;
                    }
                }
                if (_lastFocusedBeforeOverlay && document.body.contains(_lastFocusedBeforeOverlay)) {
                    _lastFocusedBeforeOverlay.focus({ preventScroll: true });
                }
                _lastFocusedBeforeOverlay = null;
            }
        }).observe(overlayEl, { attributes: true, attributeFilter: ["class"] });
    });

    if (document.documentElement.classList.contains("tv-mode")) {
        requestAnimationFrame(() => {
            const firstNavBtn = document.querySelector(".nav-island-container .island-btn.active, .nav-island-container .island-btn");
            if (firstNavBtn) firstNavBtn.focus({ preventScroll: true });
        });
    }
    updateTimeBasedGreeting();
    applyUserSettings();
    requestAnimationFrame(() => {
        lastBodyBgScrollY = null;
        refreshBodyBackground("setup-init");
    });

    document.querySelectorAll('.island-btn[data-tab]').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const wasSettingsOpen = document.getElementById("settings-overlay")?.classList.contains("active");
            const wasSearchOpen = document.body.classList.contains("search-route-active");
            if (wasSettingsOpen && window.settingsManager) {
                window.settingsManager.close();
            }
            if (wasSearchOpen && typeof window.closeSearchPage === "function") {
                window.closeSearchPage(true);
            }
            const targetTab = btn.dataset.tab;
            const targetContent = document.getElementById(`${targetTab}-content`);
            if (targetContent?.classList.contains("active") && (btn.classList.contains("active") || wasSearchOpen)) {
                document.querySelectorAll('.island-btn[data-tab]').forEach(b => b.classList.toggle('active', b === btn));
                if (!wasSettingsOpen && !wasSearchOpen) {
                    window.scrollTo({ top: 0, behavior: "smooth" });
                }
                return;
            }
            document.querySelectorAll('.island-btn[data-tab]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            document.querySelectorAll(".tab-content").forEach(content => {
                content.classList.remove("active");
                content.classList.add("hidden");
            });

            const activeContent = document.getElementById(`${targetTab}-content`);
            if (activeContent) {
                activeContent.classList.remove("hidden");
                activeContent.classList.add("active");
            }

            let carouselType = "all";
            if (targetTab === "movies") {
                if (typeof loadMovieTabData === 'function') loadMovieTabData();
                carouselType = "movie";
            } else if (targetTab === "tv-shows") {
                if (typeof loadTvShowTabData === 'function') loadTvShowTabData();
                carouselType = "tv";
            } else if (targetTab === "anime") {
                if (typeof loadAnimeTabData === 'function') loadAnimeTabData();
                carouselType = "anime";
            } else if (targetTab === "discover") {
                carouselType = "all";
            }

            const heroBanner = document.getElementById("homePageHeroBanner");
            if (heroBanner) {
                heroBanner.style.removeProperty("display");
                heroBanner.style.removeProperty("--hero-gradient");
            }
            const heroBg = document.getElementById("heroBannerBackground");
            if (heroBg) {
                heroBg.style.backgroundImage = "none";
                heroBg.classList.remove("has-gradient", "transitioning");
                const iframe = heroBg.querySelector("iframe");
                if (iframe) { iframe.src = ""; iframe.remove(); }
                const stage = heroBg.querySelector(".morph-stage");
                if (stage) stage.innerHTML = "";
            }

            document.body.style.removeProperty("--body-hero-bg");
            document.body.style.removeProperty("--hero-gradient");
            document.body.style.removeProperty("--current-body-bg-override");
            document.body.style.setProperty("--current-body-bg", "var(--background-color-page)");
            document.body.classList.remove("has-dynamic-bg");
            window.heroColorRgb = null;
            if (typeof refreshBodyTrailer === "function") refreshBodyTrailer(null, false);

            const homeConfig = getHeroConfigForPage("home");
            if (homeConfig && homeConfig.container) {
                await createAndInitCarousel(homeConfig, carouselType);
            }

        });
    });

    const settingsBtnIsland = document.getElementById('settings-btn-island');
    if (settingsBtnIsland) {
        settingsBtnIsland.addEventListener('click', () => {
            const settingsOverlay = document.getElementById('settings-overlay');
            if (settingsOverlay?.classList.contains('active')) {
                if (window.settingsManager) window.settingsManager.close();
                else {
                    settingsOverlay.classList.remove('active');
                    document.documentElement.classList.remove('overlay-open');
                }
                return;
            }
            if (window.settingsManager) {
                window.settingsManager.open();
            } else if (settingsOverlay) {
                settingsOverlay.classList.add('active');
                document.documentElement.classList.add('overlay-open');
            }
        });
    }

    const initNavPos = window.auth ? window.auth.getSetting("vyla_nav_position", "top") : (localStorage.getItem("vyla_nav_position") || "top");
    document.body.classList.toggle('nav-bottom', initNavPos === "bottom" || initNavPos === true || initNavPos === "true");
}