window.siteLoadStart = performance.now();

if (window.location.hostname === 'vyla.pages.dev') {
    window.location.href = window.location.href.replace('vyla.pages.dev', 'vyla.cc');
}

var cache = new Map();
var MAX_CACHE_SIZE = 150;
var deferredInstallPrompt = null;
var TMDB_CACHE_PREFIX = "tmdb_cache_";
var TMDB_CACHE_EXPIRY_MINUTES = 60;
var SUPABASE_CACHE_PREFIX = "supabase_cache_ldvrktgafuiltqaqjatk_";
var SUPABASE_CACHE_EXPIRY_MINUTES = 60;
var aiBusy = false;

var mainNavbar, homePageHeroBanner, heroBannerBackground, heroBannerTitle, heroBannerOverview, heroBannerPlayBtn, heroBannerAddBtn, heroBannerMoreInfoBtn, heroCarouselNav, mainContentContainer, historyGrid, clearHistoryBtn, favoritesGrid, watchLaterGrid, awardsSeasonGrid, communityFavoritesGrid, hboHighlightsGrid, actionMoviesGrid, personalizedRecommendationsGrid, historySection, favoritesSection, watchLaterSection, personalizedRecommendationsSection, trailerModal, trailerModalIframe, detailsOverlay, detailsOverlayPane, detailsOverlayBackdrop, detailsOverlayClose, detailsOverlayBackground, detailsOverlayBack, overlayTrailerToggleBtn, detailsOverlayTitleContainer, detailsOverlayOverview, overlayRatingBadge, overlayRating, overlayYear, overlayRuntime, overlayPlayBtn, overlayFavoriteBtn, overlayWatchLaterBtn, overlayCastGrid, overlayEpisodesSection, overlaySeasonSelect, overlayEpisodesGrid, overlayTrailersSection, overlayTrailersGrid, overlayCastSection, overlayRelatedSection, trailerModalClose;

var globalBannedList = [];
var homePageCarousel = null;
var currentPlayerSource = null;
var activePageHeroConfig = null;
var defaultMetadata = {};
var syncHistoryTimeout = null;
var homeMoviesLoaded = false;
var homeTvShowsLoaded = false;
var preservedOverlayBackground = null;

function getElement(id) {
    return document.getElementById(id);
}

var activeOverlay = null;

function getActiveOverlayElement() {
    return document.querySelector(
        "#details-overlay.active, #settings-overlay.active, #login-modal-overlay.active, #media-preview-modal.active, #custom-confirm-overlay.active"
    );
}

function syncActiveOverlay() {
    activeOverlay = getActiveOverlayElement();
    window.activeOverlay = activeOverlay;
    return activeOverlay;
}

if (!window._vylaOverlayObserver) {
    window._vylaOverlayObserver = new MutationObserver(() => syncActiveOverlay());
    document.addEventListener("DOMContentLoaded", () => {
        ["details-overlay", "settings-overlay", "login-modal-overlay", "media-preview-modal", "custom-confirm-overlay"].forEach(id => {
            const el = document.getElementById(id);
            if (el) window._vylaOverlayObserver.observe(el, { attributes: true, attributeFilter: ["class"] });
        });
        syncActiveOverlay();
    });
}

var cachedGreeting = "";
var particlesInitialized = false;

window.isTVDevice = function () {
    const ua = navigator.userAgent.toLowerCase();
    const isTVUA = /tv|smarttv|googletv|appletv|hbbtv|pov_tv|netcast|viera|roku|firetv|crkey|mibox|bravia|tizen|webos/i.test(ua);
    return isTVUA;
};

window.isTVDevice.byUA = /tv|smarttv|googletv|appletv|hbbtv|pov_tv|netcast|viera|roku|firetv|crkey|mibox|bravia|tizen|webos/i.test(navigator.userAgent.toLowerCase());

let _svgGlassSupportCache = null;

function checkSvgGlassSupport() {
    if (_svgGlassSupportCache !== null) return _svgGlassSupportCache;
    if (typeof window === 'undefined' || typeof document === 'undefined') {
        _svgGlassSupportCache = false;
        return false;
    }
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes('firefox')) {
        _svgGlassSupportCache = false;
        return false;
    }
    const isIOS = /iphone|ipad|ipod/.test(ua);
    const isSafari = ua.includes('safari') && !ua.includes('chrome');
    const isWebkitOnly = ua.includes('webkit') && !ua.includes('chrome');
    if (isIOS || isSafari || isWebkitOnly) {
        _svgGlassSupportCache = false;
        return false;
    }
    const div = document.createElement('div');
    div.style.backdropFilter = 'url(#glass-filter-test)';
    _svgGlassSupportCache = div.style.backdropFilter !== '';
    return _svgGlassSupportCache;
}

const _glassMapUriCache = new Map();
const _GLASS_MAP_CACHE_MAX = 48;
const _activeGlassInstances = new Set();
const _glassPixelCache = new Map();
const _GLASS_PIXEL_CACHE_MAX = 60;
const _glassSampleCanvas = document.createElement('canvas');
const _glassSampleCtx = _glassSampleCanvas.getContext('2d', { willReadFrequently: true });
_glassSampleCanvas.width = 32;
_glassSampleCanvas.height = 32;
let _adaptiveContrastTimer = null;
let _adaptiveContrastRaf = null;
let _adaptiveContrastTrailing = false;
let _adaptiveListenersBound = false;

function _normalizeGlassSampleUrl(url) {
    if (!url || typeof url !== 'string' || url.startsWith('data:image/svg+xml')) return null;
    if (url.includes('image.tmdb.org')) {
        const small = url.replace(/\/t\/p\/(original|w1280|w780|w500|w342|w185)\//, '/t/p/w92/');
        return small.includes('cors=1') ? small : `${small}${small.includes('?') ? '&' : '?'}cors=1`;
    }
    return url;
}

function _sampleImageAtUv(rawUrl, u, v) {
    const url = _normalizeGlassSampleUrl(rawUrl);
    if (!url) return null;
    const cached = _glassPixelCache.get(url);
    if (cached === 'loading' || cached === 'error') return null;
    if (!cached) {
        if (_glassPixelCache.size >= _GLASS_PIXEL_CACHE_MAX) {
            _glassPixelCache.delete(_glassPixelCache.keys().next().value);
        }
        _glassPixelCache.set(url, 'loading');
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            try {
                _glassSampleCtx.clearRect(0, 0, 32, 32);
                _glassSampleCtx.drawImage(img, 0, 0, 32, 32);
                const data = _glassSampleCtx.getImageData(0, 0, 32, 32).data;
                _glassPixelCache.set(url, data);
                requestAdaptiveContrastUpdate();
            } catch (e) {
                _glassPixelCache.set(url, 'error');
            }
        };
        img.onerror = () => {
            _glassPixelCache.set(url, 'error');
        };
        img.src = url;
        return null;
    }
    const px = Math.min(31, Math.max(0, Math.floor(u * 32)));
    const py = Math.min(31, Math.max(0, Math.floor(v * 32)));
    const idx = (py * 32 + px) * 4;
    return [cached[idx], cached[idx + 1], cached[idx + 2], cached[idx + 3] / 255];
}

function _parseCssColor(str) {
    if (!str || str === 'transparent' || str === 'none') return null;
    const m = str.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
    if (!m) return null;
    const a = m[4] !== undefined ? parseFloat(m[4]) : 1;
    if (a <= 0.01) return null;
    return [parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]), a];
}

function _parseBgImageUrl(bgImage) {
    if (!bgImage || bgImage === 'none') return null;
    const match = bgImage.match(/url\(["']?([^"')]+)["']?\)/);
    return match ? match[1] : null;
}

function _blendRgb(base, top, alphaScale = 1) {
    const a = Math.min(1, Math.max(0, top[3] * alphaScale));
    if (a <= 0.005) return base;
    return [
        base[0] * (1 - a) + top[0] * a,
        base[1] * (1 - a) + top[1] * a,
        base[2] * (1 - a) + top[2] * a
    ];
}

function _computeCoverUv(x, y, rect, naturalW, naturalH, posX = 0.5, posY = 0.5) {
    if (!rect.width || !rect.height) return [0.5, 0.5];
    let u = (x - rect.left) / rect.width;
    let v = (y - rect.top) / rect.height;
    if (naturalW > 0 && naturalH > 0) {
        const rA = rect.width / rect.height;
        const iA = naturalW / naturalH;
        if (rA > iA) {
            const scale = iA / rA;
            v = posY + (v - posY) * scale;
        } else {
            const scale = rA / iA;
            u = posX + (u - posX) * scale;
        }
    }
    return [Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v))];
}

function _getBasePageRgb() {
    const bodyStyle = getComputedStyle(document.body);
    const raw = (bodyStyle.getPropertyValue('--current-body-bg') || getComputedStyle(document.documentElement).getPropertyValue('--background-color-page') || '0, 0, 0').trim();
    const parts = raw.split(',').map(n => parseFloat(n.trim()));
    if (parts.length === 3 && parts.every(n => !isNaN(n))) return parts;
    return [0, 0, 0];
}

function _sampleBackdropLuminance(glassEl) {
    const r = glassEl.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) return null;

    const points = [
        [r.left + r.width * 0.5, r.top + r.height * 0.5],
        [r.left + r.width * 0.25, r.top + r.height * 0.35],
        [r.left + r.width * 0.75, r.top + r.height * 0.35],
        [r.left + r.width * 0.25, r.top + r.height * 0.65],
        [r.left + r.width * 0.75, r.top + r.height * 0.65]
    ];

    const baseRgb = _getBasePageRgb();
    let totalLum = 0;
    let count = 0;

    for (let p = 0; p < points.length; p++) {
        const px = Math.min(window.innerWidth - 1, Math.max(0, points[p][0]));
        const py = Math.min(window.innerHeight - 1, Math.max(0, points[p][1]));
        let rgb = [baseRgb[0], baseRgb[1], baseRgb[2]];

        if (document.body.classList.contains('has-dynamic-bg')) {
            const bodyBgUrl = _parseBgImageUrl(getComputedStyle(document.body).getPropertyValue('--body-hero-bg'));
            const afterFade = parseFloat(getComputedStyle(document.body).getPropertyValue('--body-after-opacity')) || 0;
            const dynOpacity = Math.max(0, Math.min(1, 1 - afterFade));
            if (bodyBgUrl && dynOpacity > 0.05) {
                const bodySample = _sampleImageAtUv(bodyBgUrl, px / Math.max(1, window.innerWidth), py / Math.max(1, window.innerHeight));
                if (bodySample) rgb = _blendRgb(rgb, bodySample, dynOpacity);
            }
        }

        const stack = document.elementsFromPoint(px, py);
        for (let i = stack.length - 1; i >= 0; i--) {
            const node = stack[i];
            if (!node || node === document.documentElement || node === document.body) continue;
            if (glassEl === node || glassEl.contains(node)) continue;
            if (node.closest && node.closest('svg.glass-surface__filter')) continue;

            const cs = getComputedStyle(node);
            if (cs.display === 'none' || cs.visibility === 'hidden') continue;
            const nodeOpacity = parseFloat(cs.opacity);
            if (isNaN(nodeOpacity) || nodeOpacity <= 0.02) continue;

            const bgCol = _parseCssColor(cs.backgroundColor);
            if (bgCol) {
                rgb = _blendRgb(rgb, bgCol, nodeOpacity);
            }

            if (node.classList.contains('details-overlay-pane')) {
                const paneBg = document.getElementById('details-overlay-pane-bg');
                const paneBgUrl = paneBg ? _parseBgImageUrl(getComputedStyle(paneBg).backgroundImage) : null;
                if (paneBgUrl) {
                    const nr = node.getBoundingClientRect();
                    const u = nr.width ? Math.min(1, Math.max(0, (px - nr.left) / nr.width)) : 0.5;
                    const v = nr.height ? Math.min(1, Math.max(0, (py - nr.top) / nr.height)) : 0.5;
                    const paneSample = _sampleImageAtUv(paneBgUrl, u, v);
                    if (paneSample) rgb = _blendRgb(rgb, paneSample, nodeOpacity);
                }
            }

            if (node.id === 'search-page') {
                const ambientLayer = node.querySelector('.search-ambient-layer.visible');
                const ambientUrl = ambientLayer ? _parseBgImageUrl(getComputedStyle(ambientLayer).backgroundImage) : null;
                if (ambientUrl) {
                    const u = px / Math.max(1, window.innerWidth);
                    const v = py / Math.max(1, window.innerHeight);
                    const ambientSample = _sampleImageAtUv(ambientUrl, u, v);
                    if (ambientSample) rgb = _blendRgb(rgb, ambientSample, nodeOpacity * 0.65);
                }
            }

            if (node.tagName === 'IMG' && node.complete && node.naturalWidth > 0) {
                const ir = node.getBoundingClientRect();
                const [u, v] = _computeCoverUv(px, py, ir, node.naturalWidth, node.naturalHeight);
                const imgSample = _sampleImageAtUv(node.currentSrc || node.src, u, v);
                if (imgSample) rgb = _blendRgb(rgb, imgSample, nodeOpacity);
            } else if (node.id === 'heroBannerBackground' || node.classList.contains('morph-slider-canvas') || node.classList.contains('morph-stage')) {
                const bgUrl = _parseBgImageUrl(cs.backgroundImage);
                const carousel = window.homePageCarousel;
                const engine = carousel?.morphEngine;
                const activeHeroItem = (engine?.dragging && carousel?.items?.[engine.dragPreviewIndex]) || carousel?.currentItem;
                const heroUrl = bgUrl || (activeHeroItem?.backdrop_path && typeof getImagePath === 'function' ? getImagePath(activeHeroItem.backdrop_path, 'l') : null);
                if (heroUrl && !document.body.classList.contains('minimal-mode-active')) {
                    const nr = node.getBoundingClientRect();
                    const u = nr.width ? Math.min(1, Math.max(0, (px - nr.left) / nr.width)) : 0.5;
                    const v = nr.height ? Math.min(1, Math.max(0, (py - nr.top) / nr.height)) : 0.5;
                    const heroSample = _sampleImageAtUv(heroUrl, u, v);
                    if (heroSample) {
                        const maskScale = v > 0.3 ? Math.max(0, 1 - (v - 0.3) / 0.58) : 1;
                        rgb = _blendRgb(rgb, heroSample, nodeOpacity * maskScale);
                    }
                }
            } else {
                const bgUrl = _parseBgImageUrl(cs.backgroundImage);
                if (bgUrl) {
                    const nr = node.getBoundingClientRect();
                    const u = nr.width ? Math.min(1, Math.max(0, (px - nr.left) / nr.width)) : 0.5;
                    const v = nr.height ? Math.min(1, Math.max(0, (py - nr.top) / nr.height)) : 0.5;
                    const bgSample = _sampleImageAtUv(bgUrl, u, v);
                    if (bgSample) {
                        let maskScale = 1;
                        if (node.classList.contains('hero-banner-background')) {
                            maskScale = v > 0.3 ? Math.max(0, 1 - (v - 0.3) / 0.58) : 1;
                        } else if (node.classList.contains('details-overlay-background')) {
                            maskScale = v > 0.7 ? Math.max(0, 1 - (v - 0.7) / 0.3) : 1;
                        }
                        rgb = _blendRgb(rgb, bgSample, nodeOpacity * maskScale);
                    }
                }
            }
        }

        totalLum += (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
        count++;
    }

    return count > 0 ? totalLum / count : null;
}

function updateAllGlassAdaptiveContrast() {
    _activeGlassInstances.forEach(inst => {
        const el = inst?.el;
        if (!el || !el.isConnected) return;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return;
        const lum = _sampleBackdropLuminance(el);
        if (lum === null) return;
        const isLight = el.classList.contains('glass-surface--on-light');
        if (!isLight && lum > 0.56) {
            el.classList.add('glass-surface--on-light');
        } else if (isLight && lum < 0.48) {
            el.classList.remove('glass-surface--on-light');
        }
    });
}

function requestAdaptiveContrastUpdate() {
    if (_adaptiveContrastTimer) {
        _adaptiveContrastTrailing = true;
        return;
    }
    if (_adaptiveContrastRaf) return;
    _adaptiveContrastRaf = requestAnimationFrame(() => {
        _adaptiveContrastRaf = null;
        updateAllGlassAdaptiveContrast();
        _adaptiveContrastTimer = setTimeout(() => {
            _adaptiveContrastTimer = null;
            if (_adaptiveContrastTrailing) {
                _adaptiveContrastTrailing = false;
                requestAdaptiveContrastUpdate();
            }
        }, 90);
    });
}

function _bindAdaptiveContrastListeners() {
    if (_adaptiveListenersBound) return;
    _adaptiveListenersBound = true;
    window.addEventListener('scroll', requestAdaptiveContrastUpdate, { passive: true, capture: true });
    window.addEventListener('resize', requestAdaptiveContrastUpdate, { passive: true });
    document.addEventListener('transitionend', (e) => {
        if (e.target && e.target.classList && (
            e.target.classList.contains('overlay-more-dropdown') ||
            e.target.classList.contains('details-overlay') ||
            e.target.classList.contains('search-ambient-layer') ||
            e.target.classList.contains('hero-banner-background')
        )) {
            requestAdaptiveContrastUpdate();
        }
    }, { passive: true });
}

class GlassSurface {
    constructor(element, config = {}) {
        this.el = element;
        this.config = Object.assign({
            borderRadius: 50,
            borderWidth: 0.07,
            brightness: 50,
            opacity: 0.93,
            blur: 11,
            backdropBlur: 0.7,
            displace: 0.7,
            backgroundOpacity: 0.1,
            saturation: 1.5,
            distortionScale: -180,
            redOffset: 0,
            greenOffset: 0,
            blueOffset: 0,
            xChannel: 'R',
            yChannel: 'G',
            mixBlendMode: 'screen'
        }, config);

        this.uniqueId = Math.random().toString(36).substring(2, 9);
        this.filterId = `glass-filter-${this.uniqueId}`;

        this.init();
    }

    init() {
        const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        const glassEnabled = window.auth ? window.auth.getSetting("vyla_liquid_glass", !window.isTVDevice()) : !window.isTVDevice();
        this.svgSupported = glassEnabled && checkSvgGlassSupport();

        this.el.classList.add('glass-surface');
        this.el.classList.add(this.svgSupported ? 'glass-surface--svg' : 'glass-surface--fallback');
        this.el.style.backfaceVisibility = 'hidden';

        this.el.style.setProperty('--glass-frost', this.config.backgroundOpacity);
        this.el.style.setProperty('--glass-saturation', this.config.saturation);

        const bgColor = isDark
            ? `hsl(0 0% 0% / ${this.config.backgroundOpacity})`
            : `hsl(0 0% 100% / ${this.config.backgroundOpacity})`;

        const contentDiv = document.createElement('div');
        contentDiv.className = 'glass-surface__content';
        const activeEl = document.activeElement;
        const hadFocus = activeEl && this.el.contains(activeEl);
        while (this.el.firstChild) {
            contentDiv.appendChild(this.el.firstChild);
        }
        if (hadFocus && activeEl && typeof activeEl.focus === 'function') {
            requestAnimationFrame(() => activeEl.focus({ preventScroll: true }));
        }

        if (this.svgSupported) {
            this.svgContainer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            this.svgContainer.setAttribute("class", "glass-surface__filter");

            const blurStd = Number.isFinite(this.config.backdropBlur) ? this.config.backdropBlur : 0.7;
            const hasChromatic = this.config.redOffset !== this.config.greenOffset || this.config.greenOffset !== this.config.blueOffset;
            const filterInner = hasChromatic
                ? `<feImage href="" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map" class="fe-image" /><feDisplacementMap in="SourceGraphic" in2="map" result="dispRed" scale="${this.config.distortionScale + this.config.redOffset}" xChannelSelector="${this.config.xChannel}" yChannelSelector="${this.config.yChannel}" /><feColorMatrix in="dispRed" type="matrix" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="red" /><feDisplacementMap in="SourceGraphic" in2="map" result="dispGreen" scale="${this.config.distortionScale + this.config.greenOffset}" xChannelSelector="${this.config.xChannel}" yChannelSelector="${this.config.yChannel}" /><feColorMatrix in="dispGreen" type="matrix" values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0" result="green" /><feDisplacementMap in="SourceGraphic" in2="map" result="dispBlue" scale="${this.config.distortionScale + this.config.blueOffset}" xChannelSelector="${this.config.xChannel}" yChannelSelector="${this.config.yChannel}" /><feColorMatrix in="dispBlue" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0" result="blue" /><feBlend in="red" in2="green" mode="screen" result="rg" /><feBlend in="rg" in2="blue" mode="screen" result="output" /><feGaussianBlur in="output" stdDeviation="${blurStd}" edgeMode="duplicate" />`
                : `<feImage href="" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map" class="fe-image" /><feDisplacementMap in="SourceGraphic" in2="map" result="output" scale="${this.config.distortionScale + this.config.redOffset}" xChannelSelector="${this.config.xChannel}" yChannelSelector="${this.config.yChannel}" /><feGaussianBlur in="output" stdDeviation="${blurStd}" edgeMode="duplicate" />`;

            this.svgContainer.innerHTML = `<defs><filter id="${this.filterId}" color-interpolation-filters="sRGB" x="0%" y="0%" width="100%" height="100%">${filterInner}</filter></defs>`;
            this._feImage = this.svgContainer.querySelector('.fe-image');

            this.el.style.setProperty('--filter-id', `url(#${this.filterId})`);
            this.el.style.background = bgColor;
            this.el.style.backdropFilter = `url(#${this.filterId}) saturate(${this.config.saturation})`;
            this.el.style.webkitBackdropFilter = `url(#${this.filterId}) saturate(${this.config.saturation})`;

            this.el.appendChild(this.svgContainer);

            this._mapPending = false;
            this.resizeObserver = new ResizeObserver((entries) => {
                const entry = entries[0];
                const box = entry?.borderBoxSize?.[0];
                const w = box ? Math.round(box.inlineSize) : Math.round(entry?.contentRect?.width || 0);
                const h = box ? Math.round(box.blockSize) : Math.round(entry?.contentRect?.height || 0);
                if (w < 1 || h < 1) return;
                if (this._lastWidth === w && this._lastHeight === h) return;
                if (this._mapPending) return;
                this._mapPending = true;
                requestAnimationFrame(() => {
                    this._mapPending = false;
                    this.updateDisplacementMap(w, h);
                });
            });
            this.resizeObserver.observe(this.el);
        }

        this.el.appendChild(contentDiv);
        _activeGlassInstances.add(this);
        _bindAdaptiveContrastListeners();
        requestAdaptiveContrastUpdate();
    }

    updateDisplacementMap(measuredW, measuredH) {
        if (!this.svgSupported || !this._feImage) return;
        let actualWidth = measuredW;
        let actualHeight = measuredH;
        if (!actualWidth || !actualHeight) {
            const rect = this.el.getBoundingClientRect();
            actualWidth = Math.round(rect.width);
            actualHeight = Math.round(rect.height);
        }
        if (actualWidth < 1 || actualHeight < 1) return;
        if (this._lastWidth === actualWidth && this._lastHeight === actualHeight) return;
        this._lastWidth = actualWidth;
        this._lastHeight = actualHeight;

        const c = this.config;
        const cacheKey = `${actualWidth}x${actualHeight}|${c.borderRadius}|${c.borderWidth}|${c.brightness}|${c.opacity}|${c.blur}|${c.mixBlendMode}`;
        let uri = _glassMapUriCache.get(cacheKey);
        if (!uri) {
            const edgeSize = Math.min(actualWidth, actualHeight) * (c.borderWidth * 0.5);
            const svgContent = `<svg viewBox="0 0 ${actualWidth} ${actualHeight}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="rg" x1="100%" y1="0%" x2="0%" y2="0%"><stop offset="0%" stop-color="#0000"/><stop offset="100%" stop-color="red"/></linearGradient><linearGradient id="bg" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#0000"/><stop offset="100%" stop-color="blue"/></linearGradient></defs><rect x="0" y="0" width="${actualWidth}" height="${actualHeight}" fill="black"></rect><rect x="0" y="0" width="${actualWidth}" height="${actualHeight}" rx="${c.borderRadius}" fill="url(#rg)" /><rect x="0" y="0" width="${actualWidth}" height="${actualHeight}" rx="${c.borderRadius}" fill="url(#bg)" style="mix-blend-mode:${c.mixBlendMode}" /><rect x="${edgeSize}" y="${edgeSize}" width="${actualWidth - edgeSize * 2}" height="${actualHeight - edgeSize * 2}" rx="${c.borderRadius}" fill="hsl(0 0% ${c.brightness}% / ${c.opacity})" style="filter:blur(${c.blur}px)" /></svg>`;
            uri = `data:image/svg+xml,${encodeURIComponent(svgContent)}`;
            if (_glassMapUriCache.size >= _GLASS_MAP_CACHE_MAX) {
                _glassMapUriCache.delete(_glassMapUriCache.keys().next().value);
            }
            _glassMapUriCache.set(cacheKey, uri);
        }

        this._feImage.setAttribute('href', uri);
    }
}

GlassSurface.prototype.destroy = function () {
    _activeGlassInstances.delete(this);
    if (this.resizeObserver) {
        this.resizeObserver.disconnect();
        this.resizeObserver = null;
    }
    if (this.svgContainer && this.svgContainer.parentNode) {
        this.svgContainer.remove();
    }
    if (this.el) {
        const contentDiv = this.el.querySelector(':scope > .glass-surface__content');
        if (contentDiv) {
            while (contentDiv.firstChild) {
                this.el.insertBefore(contentDiv.firstChild, contentDiv);
            }
            contentDiv.remove();
        }
        this.el.classList.remove('glass-surface', 'glass-surface--svg', 'glass-surface--fallback', 'glass-surface--on-light');
        this.el.style.removeProperty('--filter-id');
        this.el.style.removeProperty('--glass-frost');
        this.el.style.removeProperty('--glass-saturation');
        this.el.style.removeProperty('backdrop-filter');
        this.el.style.removeProperty('-webkit-backdrop-filter');
        this.el.style.removeProperty('background');
        this.el.style.removeProperty('box-shadow');
    }
};

window.applyGlassSurface = function (el, config) {
    if (!el || el.dataset.hasGlass) return null;
    el.dataset.hasGlass = "true";
    const instance = new GlassSurface(el, config);
    el._glassSurfaceInstance = instance;
    return instance;
};

window.destroyGlassSurface = function (el) {
    if (!el || !el._glassSurfaceInstance) return;
    el._glassSurfaceInstance.destroy();
    el._glassSurfaceInstance = null;
    delete el.dataset.hasGlass;
};

window.initLiquidGlass = function () {
    const config = {
        borderRadius: 50,
        borderWidth: 0.07,
        brightness: 50,
        opacity: 0.93,
        blur: 11,
        displace: 0.7,
        backgroundOpacity: 0.1,
        saturation: 0.99,
        distortionScale: -180,
        redOffset: 0,
        greenOffset: 0,
        blueOffset: 0,
        mixBlendMode: "screen"
    };

    const eagerSelectors = [
        '#navIslandMain',
        '#navIslandSecondary',
        '.hero-icon-group',
        '.details-overlay-actions .action-icon-btn',
        '.cta-button-wrapper .cta-button',
        '.auth-input',
        '.search-page-input-wrap',
        '.search-mode-pill',
        '#details-overlay-back',
        '#heroPrevBtn',
        '#heroNextBtn'
    ];

    document.querySelectorAll(eagerSelectors.join(', ')).forEach(el => window.applyGlassSurface(el, config));
    window._liquidGlassCardConfig = config;

    if (checkSvgGlassSupport() && !document.getElementById('vyla-tooltip-glass-svg')) {
        const w = 140;
        const h = 34;
        const edge = Math.min(w, h) * 0.035;
        const svgStr = `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="rg" x1="100%" y1="0%" x2="0%" y2="0%"><stop offset="0%" stop-color="#0000"/><stop offset="100%" stop-color="red"/></linearGradient><linearGradient id="bg" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#0000"/><stop offset="100%" stop-color="blue"/></linearGradient></defs><rect x="0" y="0" width="${w}" height="${h}" fill="black"/><rect x="0" y="0" width="${w}" height="${h}" rx="17" fill="url(#rg)"/><rect x="0" y="0" width="${w}" height="${h}" rx="17" fill="url(#bg)" style="mix-blend-mode:screen"/><rect x="${edge}" y="${edge}" width="${w - edge * 2}" height="${h - edge * 2}" rx="17" fill="hsl(0 0% 50% / 0.93)" style="filter:blur(9px)"/></svg>`;
        const uri = `data:image/svg+xml,${encodeURIComponent(svgStr)}`;
        const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svgEl.id = 'vyla-tooltip-glass-svg';
        svgEl.setAttribute('class', 'glass-surface__filter');
        svgEl.setAttribute('aria-hidden', 'true');
        svgEl.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none;opacity:0;';
        svgEl.innerHTML = `<defs><filter id="vyla-tooltip-glass-filter" color-interpolation-filters="sRGB" x="0%" y="0%" width="100%" height="100%"><feImage href="${uri}" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" result="output" scale="-45" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur in="output" stdDeviation="9" edgeMode="duplicate"/></filter></defs>`;
        document.body.appendChild(svgEl);
        document.documentElement.style.setProperty('--tooltip-glass-filter', 'url(#vyla-tooltip-glass-filter) saturate(1.6)');
    }
};

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", window.initLiquidGlass, { once: true });
} else {
    window.initLiquidGlass();
}

window.refreshAllLiquidGlass = function () {
    const glassElements = document.querySelectorAll('[data-has-glass="true"]');
    glassElements.forEach(el => {
        const inst = el._glassSurfaceInstance;
        const config = inst ? inst.config : {};
        if (typeof destroyGlassSurface === 'function') destroyGlassSurface(el);
        if (typeof applyGlassSurface === 'function') applyGlassSurface(el, config);
    });
    requestAdaptiveContrastUpdate();
};

window.requestGlassAdaptiveContrast = requestAdaptiveContrastUpdate;

const _inflightCache = new Map();

async function fetchAndCache(key, fetchFunction, expiryInMinutes = 3) {
    const expiryMs = expiryInMinutes * 60 * 1000;
    const now = Date.now();
    const memEntry = cache.get(key);
    if (memEntry) {
        if (now - memEntry.timestamp <= expiryMs) {
            cache.delete(key);
            cache.set(key, memEntry);
            return memEntry.data;
        }
        cache.delete(key);
    }

    const isTMDBKey = key.startsWith('tmdb_');
    const storage = isTMDBKey ? localStorage : sessionStorage;
    try {
        const cachedItem = storage.getItem(key);
        if (cachedItem) {
            const parsed = JSON.parse(cachedItem);
            if (now - parsed.timestamp <= expiryMs) {
                if (cache.size >= MAX_CACHE_SIZE) cache.delete(cache.keys().next().value);
                cache.set(key, parsed);
                return parsed.data;
            }
            storage.removeItem(key);
        }
    } catch (error) {
        storage.removeItem(key);
    }

    if (_inflightCache.has(key)) {
        return _inflightCache.get(key);
    }

    const pending = (async () => {
        try {
            const freshData = await fetchFunction();
            if (freshData) {
                const entry = { timestamp: Date.now(), data: freshData };
                if (cache.size >= MAX_CACHE_SIZE) cache.delete(cache.keys().next().value);
                cache.set(key, entry);
                try {
                    const serialized = JSON.stringify(entry);
                    if (serialized.length <= 150000) {
                        storage.setItem(key, serialized);
                    }
                } catch (error) {
                    if (error.name === "QuotaExceededError" || (error.code && (error.code === 22 || error.code === 1014))) {
                        const keysToRemove = [];
                        const prefix = isTMDBKey ? 'tmdb_' : 'vyla_cache_';
                        for (let i = 0; i < storage.length; i++) {
                            const currentKey = storage.key(i);
                            if (currentKey && currentKey.startsWith(prefix)) keysToRemove.push(currentKey);
                        }
                        keysToRemove.forEach(k => storage.removeItem(k));
                    }
                }
            }
            return freshData;
        } finally {
            _inflightCache.delete(key);
        }
    })();

    _inflightCache.set(key, pending);
    return pending;
}