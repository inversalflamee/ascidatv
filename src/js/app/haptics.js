(function () {
    const PATTERNS = {
        light: [12],
        medium: [24],
        heavy: [40],
        selection: [8],
        success: [15, 60, 22],
        warning: [28, 70, 28],
        error: [35, 60, 35, 60, 45]
    };

    const TARGET_SELECTOR = [
        'button:not([disabled])',
        'a[href]',
        '.content-card',
        '.card-link',
        '.card-play-btn',
        '.favorite-toggle',
        '.watch-later-toggle',
        '.island-btn',
        '.nav-island-search-btn',
        '.action-icon-btn',
        '.hero-icon-btn',
        '.hero-trailer-toggle-btn',
        '.scroller-arrow',
        '.trailer-scroll-arrow',
        '.cast-scroll-arrow',
        '.tab-link',
        '.tab-button',
        '.settings-list-item',
        '.theme-option',
        '.avatar-preset',
        '.details-overview-more-btn',
        '.spotlight-banner',
        '.search-dropdown-item',
        '[data-haptic]'].join(', ');

    function isIOS() {
        if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
        const ua = navigator.userAgent;
        const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
        if (!isTouch) return false;
        return (
            /iPhone|iPod|iPad/.test(ua) ||
            (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ||
            (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
        );
    }

    function isAndroid() {
        if (typeof navigator === 'undefined') return false;
        return /Android/i.test(navigator.userAgent);
    }

    function isTV() {
        if (typeof window.isTVDevice === 'function' && window.isTVDevice()) return true;
        if (document.documentElement.classList.contains('tv-mode')) return true;
        return false;
    }

    function isMotionReduced() {
        return (document.body && document.body.classList.contains('reduce-motion')) ||
            (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function trigger(type = 'light') {
        if (isTV() || isMotionReduced()) return;
        if (isAndroid() && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            const pattern = PATTERNS[type] || PATTERNS.light;
            try {
                navigator.vibrate(pattern);
            } catch (_) { }
        }
    }

    function resolveAttachTarget(el, type = 'light') {
        if (!isIOS() || isTV()) return null;
        if (!el || el.nodeType !== 1) return null;
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return null;
        if (el.closest('.toggle-switch') || el.classList.contains('toggle-switch')) return null;
        if (el.closest('.skeleton-loading, .skeleton-card, .skeleton-layer')) return null;
        if (el.closest('.floating-dropdown, .custom-select-wrapper, .season-select-ui-wrapper') || el.classList.contains('floating-dropdown-item')) return null;
        if (el.closest('.search-results-grid, .search-page-grid, .scroller-grid, .spotlight-track, .spotlight-carousel-wrapper, .episode-grid, .overlay-grid')) {
            if (!el.matches('.card-play-btn, .favorite-toggle, .action-icon-btn, .scroller-arrow, .spotlight-arrow')) return null;
        }
        let host = el;
        const posterWrapper = el.querySelector('.card-poster-wrapper');
        if (posterWrapper) {
            host = posterWrapper;
        }
        if (host.dataset.hasHapticSwitch || host.querySelector(':scope > .haptic-switch')) return null;
        const isChildButton = el.classList.contains('card-play-btn') || el.classList.contains('favorite-toggle') || el.classList.contains('action-icon-btn');
        const zIndexVal = isChildButton ? '15' : (posterWrapper ? '2' : '5');
        const needsRelative = window.getComputedStyle(host).position === 'static';
        return { host, zIndexVal, type, needsRelative };
    }

    function applyAttachTarget(item) {
        if (!item || !item.host || item.host.dataset.hasHapticSwitch) return;
        const { host, zIndexVal, type, needsRelative } = item;
        host.dataset.hasHapticSwitch = 'true';

        const switchEl = document.createElement('input');
        switchEl.type = 'checkbox';
        switchEl.setAttribute('switch', '');
        switchEl.className = 'haptic-switch';
        switchEl.tabIndex = -1;
        switchEl.setAttribute('aria-hidden', 'true');
        switchEl.setAttribute('aria-label', 'Haptic feedback');
        if (type) switchEl.dataset.haptic = type;

        switchEl.style.cssText = `position:absolute!important;inset:0!important;width:100%!important;height:100%!important;opacity:0!important;margin:0!important;padding:0!important;border:none!important;outline:none!important;background:transparent!important;cursor:pointer!important;pointer-events:auto!important;z-index:${zIndexVal}!important;border-radius:inherit!important;-webkit-tap-highlight-color:transparent!important;box-sizing:border-box!important;`;

        if (needsRelative) {
            host.style.position = 'relative';
        }

        const glassContent = host.querySelector(':scope > .glass-surface__content');
        if (glassContent) {
            glassContent.appendChild(switchEl);
        } else {
            host.appendChild(switchEl);
        }
    }

    function attach(el, type = 'light') {
        const target = resolveAttachTarget(el, type);
        if (target) applyAttachTarget(target);
    }

    function scanAndAttach(root = document) {
        if (!isIOS() || isTV() || !root) return;
        const elements = root.querySelectorAll(TARGET_SELECTOR);
        const batch = [];
        for (let i = 0; i < elements.length; i++) {
            const el = elements[i];
            if (!el.dataset.hasHapticSwitch) {
                const target = resolveAttachTarget(el, el.dataset.haptic || 'light');
                if (target) batch.push(target);
            }
        }
        for (let i = 0; i < batch.length; i++) {
            applyAttachTarget(batch[i]);
        }
    }

    function init() {
        if (isTV()) return;

        if (isIOS()) {
            scanAndAttach(document.body);

            let pendingNodes = new Set();
            let hapticRaf = 0;

            const flushPending = () => {
                hapticRaf = 0;
                const nodes = Array.from(pendingNodes);
                pendingNodes.clear();
                const batch = [];
                for (let i = 0; i < nodes.length; i++) {
                    const node = nodes[i];
                    if (!node.isConnected) continue;
                    if (node.matches && node.matches(TARGET_SELECTOR) && !node.dataset.hasHapticSwitch) {
                        const t = resolveAttachTarget(node, node.dataset.haptic || 'light');
                        if (t) batch.push(t);
                    }
                    if (node.querySelectorAll) {
                        const children = node.querySelectorAll(TARGET_SELECTOR);
                        for (let k = 0; k < children.length; k++) {
                            const ch = children[k];
                            if (!ch.dataset.hasHapticSwitch) {
                                const t = resolveAttachTarget(ch, ch.dataset.haptic || 'light');
                                if (t) batch.push(t);
                            }
                        }
                    }
                }
                for (let i = 0; i < batch.length; i++) {
                    applyAttachTarget(batch[i]);
                }
            };

            const observer = new MutationObserver((mutations) => {
                for (let i = 0; i < mutations.length; i++) {
                    const added = mutations[i].addedNodes;
                    for (let j = 0; j < added.length; j++) {
                        if (added[j].nodeType === 1) pendingNodes.add(added[j]);
                    }
                }
                if (pendingNodes.size > 0 && !hapticRaf) {
                    hapticRaf = requestAnimationFrame(flushPending);
                }
            });

            observer.observe(document.body, { childList: true, subtree: true });

            window.addEventListener('click', (e) => {
                if (!e.target || !e.target.classList || !e.target.classList.contains('haptic-switch')) return;
                const link = e.target.closest('a[href]');
                if (link && !e.defaultPrevented) {
                    const href = link.getAttribute('href');
                    if (href && href !== '#' && !href.startsWith('javascript:')) {
                        if (link.target === '_blank') {
                            window.open(link.href, '_blank', 'noopener,noreferrer');
                        } else {
                            window.location.href = link.href;
                        }
                    }
                }
            }, false);
        } else if (isAndroid()) {
            let lastTriggerTime = 0;
            let lastTarget = null;

            window.addEventListener('pointerdown', (e) => {
                if (e.pointerType === 'mouse') return;
                const target = e.target.closest(TARGET_SELECTOR);
                if (!target || target.disabled || target.classList.contains('disabled')) return;
                if (target.closest('.toggle-switch') || target.classList.contains('toggle-switch')) return;

                const now = Date.now();
                if (lastTarget === target && now - lastTriggerTime < 80) return;
                lastTarget = target;
                lastTriggerTime = now;

                const type = target.dataset.haptic || (target.classList.contains('destructive') ? 'warning' : 'light');
                trigger(type);
            }, { passive: true, capture: true });

            document.addEventListener('change', (e) => {
                if (e.target && e.target.matches('.toggle-switch input')) {
                    trigger('selection');
                }
            }, { passive: true });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }

    window.haptics = {
        trigger,
        attach,
        scanAndAttach,
        isIOS,
        isAndroid,
        isSupported: () => (isIOS() || isAndroid()) && !isTV()
    };
})();