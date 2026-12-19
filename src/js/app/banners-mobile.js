const isMobileDevice = () => ('ontouchstart' in window || navigator.maxTouchPoints > 0) && (window.innerWidth <= 909 && window.innerHeight > window.innerWidth);

function enableMobileSwipeToClose(pane, onClose, config = {}) {
    if (!pane) return;
    if (pane._cleanupSwipeHandler) {
        pane._cleanupSwipeHandler();
        pane._cleanupSwipeHandler = null;
    }
    if (pane._pendingCleanupTimeout) {
        clearTimeout(pane._pendingCleanupTimeout);
        pane._pendingCleanupTimeout = null;
    }

    const {
        closeThreshold = 140,
        closeVelocity = 0.65,
        expandThreshold = -40,
        collapseThreshold = 60,
        resistanceFactor = 0.45,
        expandScale = false,
    } = config;

    const SLIDE_DURATION_MS = config.slideDuration ?? 300;
    const SLIDE_EASING = config.slideEasing || 'cubic-bezier(.22,.88,.36,1)';
    const SLIDE_TRANSITION = `transform ${SLIDE_DURATION_MS / 1000}s ${SLIDE_EASING}, border-radius ${SLIDE_DURATION_MS / 1000}s ${SLIDE_EASING}`;

    const scrollContainer = pane.querySelector('.details-overlay-scroll-container');
    const dragHandle = pane.querySelector('.drag-handle');
    let startY = 0, currentY = 0, isDragging = false, startTime = 0, isExpanded = false;
    let startedOnHandle = false;
    let overlayElement = null, backdropElement = null, baseBlur = 10;
    let pendingCleanupTimeout = null;

    const onTouchStart = (e) => {
        if (e.touches.length !== 1) return;
        if (window.matchMedia('(orientation: landscape)').matches) return;
        if (pane.dataset.justOpened === 'true') return;
        if (pane._pendingCleanupTimeout) {
            clearTimeout(pane._pendingCleanupTimeout);
            pane._pendingCleanupTimeout = null;
        }
        startedOnHandle = dragHandle && (e.target === dragHandle || dragHandle.contains(e.target));
        startY = e.touches[0].clientY;
        currentY = startY;
        startTime = Date.now();
        isDragging = false;
        isExpanded = pane.dataset.expanded === 'true';
        pane.style.transition = 'none';
        pane.style.willChange = 'transform';

        pane._cachedMaxDistance = pane.getBoundingClientRect().height || window.innerHeight;
        overlayElement = pane.closest('.details-overlay, .custom-confirm-overlay, .login-modal-overlay, #details-overlay, #settings-overlay, #login-modal-overlay');

        backdropElement = null;
        if (overlayElement) {
            backdropElement = overlayElement.querySelector('.details-overlay-backdrop, .login-modal-backdrop');
        }
        if (!backdropElement && pane.parentElement) {
            backdropElement = pane.parentElement.querySelector('.details-overlay-backdrop, .login-modal-backdrop');
        }
        if (!backdropElement) {
            backdropElement = document.querySelector('.details-overlay.active .details-overlay-backdrop, #settings-overlay.active .details-overlay-backdrop, .login-modal-overlay.active .login-modal-backdrop');
        }

        if (backdropElement) {
            backdropElement.style.setProperty('transition', 'none', 'important');
            backdropElement.style.setProperty('-webkit-transition', 'none', 'important');
        }
    };

    let touchMoveRaf = null;
    let pendingTouchEvent = null;

    const applyTouchMoveFrame = () => {
        touchMoveRaf = null;
        const e = pendingTouchEvent;
        if (!e) return;
        const deltaY = currentY - startY;

        if (deltaY > 0) {
            const drag = deltaY * resistanceFactor;
            const scale = (expandScale && !isExpanded) ? Math.max(0.92, 1 - (drag / window.innerHeight) * 0.3) : 1;
            pane.style.transform = scale !== 1
                ? `translate3d(0, ${drag}px, 0) scale(${scale})`
                : `translate3d(0, ${drag}px, 0)`;
            pane.style.borderRadius = '9px';

            const maxDistance = pane._cachedMaxDistance || window.innerHeight;
            const progress = Math.max(0, 1 - Math.min(drag / maxDistance, 1));

            if (backdropElement) {
                backdropElement.style.opacity = String(progress);
            }
        } else if (deltaY < 0 && !isExpanded) {
            const pull = Math.min(Math.abs(deltaY) * 0.25, 19);
            pane.style.transform = `translate3d(0, -${pull}px, 0)`;
        }
    };

    const onTouchMove = (e) => {
        if (e.touches.length !== 1) return;
        currentY = e.touches[0].clientY;
        const deltaY = currentY - startY;
        const isAtTop = !scrollContainer || scrollContainer.scrollTop <= 0;

        if (window.matchMedia('(orientation: landscape)').matches) return;

        if (!isDragging) {
            const dragSlop = startedOnHandle ? 8 : 24;
            if (Math.abs(deltaY) < dragSlop) return;

            if (deltaY > 0) {
                if (startedOnHandle || (isAtTop && deltaY > 30)) {
                    isDragging = true;
                } else {
                    return;
                }
            } else if (deltaY < 0) {
                if (startedOnHandle && !isExpanded) {
                    isDragging = true;
                } else {
                    return;
                }
            }
        }

        if (isDragging) {
            if (e.cancelable) {
                e.preventDefault();
            }
            pendingTouchEvent = e;
            if (!touchMoveRaf) touchMoveRaf = requestAnimationFrame(applyTouchMoveFrame);
        }
    };

    const onTouchEnd = (e) => {
        if (touchMoveRaf) {
            cancelAnimationFrame(touchMoveRaf);
            touchMoveRaf = null;
        }
        pendingTouchEvent = null;

        const deltaY = currentY - startY;
        const velocity = deltaY / Math.max(Date.now() - startTime, 1);
        const shouldClose = !isExpanded && (
            startedOnHandle
                ? (deltaY > closeThreshold || (deltaY > 50 && velocity > closeVelocity))
                : (deltaY > closeThreshold || (deltaY > 80 && velocity > closeVelocity))
        );

        pane.style.transition = SLIDE_TRANSITION;
        pane.style.borderRadius = '';
        pane.style.willChange = 'transform, opacity';

        if (!isDragging) {
            pane.style.willChange = '';
            pane.style.transition = '';
            if (backdropElement) {
                backdropElement.style.removeProperty('transition');
                backdropElement.style.removeProperty('-webkit-transition');
                backdropElement.style.removeProperty('backdrop-filter');
                backdropElement.style.removeProperty('-webkit-backdrop-filter');
            }
            return;
        }

        if (e && e.cancelable) {
            try { e.preventDefault(); } catch (err) { }
            try { e.stopPropagation(); } catch (err) { }
        }
        isDragging = false;

         const restoreBackdropOpacity = () => {
            if (!backdropElement) return;
            backdropElement.style.setProperty('transition', `opacity ${SLIDE_DURATION_MS}ms ${SLIDE_EASING}`, 'important');
            backdropElement.style.opacity = '';
        };

        if (isExpanded) {
            if (deltaY > collapseThreshold || velocity > closeVelocity) {
                delete pane.dataset.expanded;
            }
            pane.style.transform = '';
            restoreBackdropOpacity();
        } else {
            if (shouldClose) {
                const overlay = pane.closest('.details-overlay, .custom-confirm-overlay, .login-modal-overlay, #details-overlay, #settings-overlay');
                if (overlay) {
                    if (overlay._swipeClosingTimeout) clearTimeout(overlay._swipeClosingTimeout);
                    overlay.classList.add('swipe-closing');
                }

                const slideDownDistance = Math.max(window.innerHeight, pane.getBoundingClientRect().height) + 60;
                pane.style.setProperty('transition', `transform ${SLIDE_DURATION_MS}ms ${SLIDE_EASING}`, 'important');
                pane.style.setProperty('transform', `translate3d(0, ${slideDownDistance}px, 0)`, 'important');

                if (backdropElement) {
                    backdropElement.style.setProperty('transition', `opacity ${SLIDE_DURATION_MS}ms ease`, 'important');
                    backdropElement.style.opacity = '0';
                }

                void pane.offsetHeight;

                setTimeout(() => {
                    onClose({ cleanupDuration: 0, fadeBackdrop: false });
                    pane.style.removeProperty('transform');
                    pane.style.removeProperty('transition');
                    pane.style.removeProperty('border-radius');
                    pane.style.removeProperty('will-change');
                    if (backdropElement) {
                        backdropElement.style.removeProperty('transition');
                        backdropElement.style.removeProperty('-webkit-transition');
                        backdropElement.style.removeProperty('opacity');
                        backdropElement.style.removeProperty('background-color');
                    }
                    if (overlay) overlay.classList.remove('swipe-closing');
                    overlayElement = null;
                    backdropElement = null;
                }, SLIDE_DURATION_MS);
            } else if (deltaY < expandThreshold) {
                pane.dataset.expanded = 'true';
                pane.style.transform = '';
                restoreBackdropOpacity();
            } else {
                pane.style.transform = '';
                restoreBackdropOpacity();
            }
        }
    };

    pane.addEventListener('touchstart', onTouchStart, { passive: true });
    pane.addEventListener('touchmove', onTouchMove, { passive: false });
    pane.addEventListener('touchend', onTouchEnd, { passive: false });
    pane.addEventListener('touchcancel', onTouchEnd, { passive: false });

    pane._cleanupSwipeHandler = () => {
        if (touchMoveRaf) { cancelAnimationFrame(touchMoveRaf); touchMoveRaf = null; }
        if (pane._pendingCleanupTimeout) {
            clearTimeout(pane._pendingCleanupTimeout);
            pane._pendingCleanupTimeout = null;
        }
        pendingTouchEvent = null;
        pane.removeEventListener('touchstart', onTouchStart);
        pane.removeEventListener('touchmove', onTouchMove);
        pane.removeEventListener('touchend', onTouchEnd);
        pane.removeEventListener('touchcancel', onTouchEnd);
        pane.style.transform = '';
        pane.style.transition = '';
        pane.style.borderRadius = '';
        delete pane.dataset.expanded;
        pane._cleanupSwipeHandler = null;
        if (backdropElement) {
            backdropElement.style.removeProperty('transition');
            backdropElement.style.removeProperty('-webkit-transition');
            backdropElement.style.removeProperty('backdrop-filter');
            backdropElement.style.removeProperty('-webkit-backdrop-filter');
            backdropElement.style.removeProperty('background-color');
        }
    };
}

if ("ontouchstart" in window) {
    document.addEventListener("touchstart", e => {
        const overlay = e.target.closest(".details-overlay, .custom-confirm-overlay, .login-modal-overlay");
        if (overlay && overlay.classList.contains("active")) e.stopPropagation();
    }, {
        passive: !0
    });
    document.addEventListener("gesturestart", e => e.preventDefault());
    document.documentElement.style.touchAction = "manipulation";
    document.documentElement.style.webkitTapHighlightColor = "transparent";
}

window.PLAYER_SOURCES_CONFIG = [
    {
        id: "vylaapi",
        name: "Ascida",
        urls: {
            movie: "/?id={id}",
            tv: "/?id={id}&season={season}&episode={episode}"
        }
    },
    {
        id: "pstream",
        name: "Pstream",
        urls: {
            movie: "https://pstream.cfd/media/tmdb-movie-{id}",
            tv: "https://pstream.cfd/media/tmdb-tv-{id}/{season}/{episode}"
        }
    },
    {
        id: "cinejoy",
        name: "Cinejoy",
        urls: {
            movie: "https://cinejoy.pk/watch/movie/{id}",
            tv: "https://cinejoy.pk/watch/tv/{id}/{season}/{episode}"
        }
    }
];
