
let _loginBgController = null;

window.showNotification = function (message, type = "info", duration = 5000, onUndo = null) {
    if (window.haptics && typeof window.haptics.trigger === 'function') {
        const hapticMap = {
            success: 'success',
            error: 'error',
            remove: 'warning',
            add: 'light',
            info: 'light',
            action: 'medium'
        };
        window.haptics.trigger(hapticMap[type] || 'light');
    }

    const container = document.getElementById("notification-container");
    if (!container) return;
    const notification = document.createElement("div");
    notification.className = `notification notification--${type}`;
    const iconClass = {
        "info": "fas fa-info-circle",
        "success": "fas fa-check-circle",
        "error": "fas fa-exclamation-triangle",
        "add": "fas fa-plus-circle",
        "remove": "fas fa-minus-circle",
        "action": "fas fa-bell"
    }[type] || "fas fa-bell";
    const hasAutoDismiss = typeof duration === "number" && duration > 0;
    let html = `<div class="notification-icon"><i class="${iconClass}"></i></div><div class="notification-body"><p class="notification-message">${escapeHTML(String(message))}</p></div>`;
    if (onUndo) html += '<button class="notification-undo-btn">Undo</button>';
    html += `<button class="notification-close">×</button>${hasAutoDismiss ? `<div class="notification-progress" style="animation: progress-bar-animation ${duration / 1000}s linear forwards;"></div>` : ''}`;
    notification.innerHTML = html;
    container.appendChild(notification);

    if (typeof applyGlassSurface === 'function') {
        applyGlassSurface(notification, {
            borderRadius: 16,
            borderWidth: 0.07,
            brightness: 50,
            opacity: 0.93,
            blur: 11,
            displace: 0.7,
            backgroundOpacity: 0.15,
            saturation: 1,
            distortionScale: -140,
            redOffset: 0,
            greenOffset: 8,
            blueOffset: 16,
            mixBlendMode: "screen"
        });
    }

    setTimeout(() => notification.classList.add("show"), 10);
    const closeBtn = notification.querySelector(".notification-close"),
        undoBtn = notification.querySelector(".notification-undo-btn");
    let removeTimeout = null;
    let isDismissed = false;
    const closeNotification = () => {
        if (isDismissed) return;
        isDismissed = true;
        clearTimeout(removeTimeout);
        notification.classList.remove("show");
        let cleaned = false;
        const finishRemove = () => {
            if (cleaned) return;
            cleaned = true;
            if (typeof destroyGlassSurface === 'function') destroyGlassSurface(notification);
            notification.remove();
        };
        notification.addEventListener("transitionend", finishRemove, { once: true });
        setTimeout(finishRemove, 450);
    };
    if (hasAutoDismiss) {
        removeTimeout = setTimeout(closeNotification, duration);
    }
    closeBtn.addEventListener("click", closeNotification);
    if (undoBtn && onUndo) undoBtn.addEventListener("click", () => {
        onUndo();
        closeNotification();
    });
    return notification;
};

async function populateLoginBackground(scroller, {
    force = !1
} = {}) {
    if (!scroller) return;
    if (!force && scroller.dataset.bgPopulated === "1") {
        scroller.classList.add("animations-active");
        return;
    }
    if (_loginBgController) _loginBgController.abort();
    _loginBgController = new AbortController();
    const signal = _loginBgController.signal;
    scroller.innerHTML = "";
    scroller.classList.remove("animations-active");
    try {
        const [d1, d2] = await Promise.all([fetchFromTMDB("/movie/popular", {
            page: 1
        }, signal), fetchFromTMDB("/movie/popular", {
            page: 2
        }, signal)]);
        if (signal.aborted) return;
        let posters = Array.from(new Set([...(d1?.results || []), ...(d2?.results || [])].map(i => i.poster_path).filter(Boolean)));
        if (!posters.length) return;
        for (let i = posters.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [posters[i], posters[j]] = [posters[j], posters[i]];
        }
        const isMobile = window.innerWidth <= 768,
            numRows = isMobile ? 3 : 4,
            perRow = isMobile ? 12 : 12,
            frag = document.createDocumentFragment();
        for (let i = 1; i <= numRows; i++) {
            const row = document.createElement("div");
            row.className = `scroller-row scroller-row-${i}`;
            const inner = document.createDocumentFragment();
            for (let j = 0; j < perRow; j++) {
                const img = document.createElement("img");
                img.src = getImagePath(posters[(i * perRow + j) % posters.length], "s") || LOCAL_SVG_PLACEHOLDER_CARD;
                img.alt = "";
                img.loading = "lazy";
                img.decoding = "async";
                img.setAttribute("aria-hidden", "true");
                img.onerror = () => { img.src = LOCAL_SVG_PLACEHOLDER_CARD; };
                inner.appendChild(img);
            }
            const originals = Array.from(inner.childNodes).map(n => n.cloneNode(!0));
            row.appendChild(inner);
            originals.forEach(n => row.appendChild(n));
            frag.appendChild(row);
        }
        if (signal.aborted) return;
        scroller.appendChild(frag);
        scroller.dataset.bgPopulated = "1";
        requestAnimationFrame(() => scroller.classList.add("animations-active"));
    } catch (e) {
        if (e.name !== "AbortError");
    }
}

function getYear(dateString) {
    return dateString ? new Date(dateString).getFullYear() : "N/A";
}

function getContentRating(data) {
    if (data.content_ratings?.results) {
        const usRating = data.content_ratings.results.find(r => r.iso_3166_1 === "US");
        if (usRating?.rating) return usRating.rating;
    }
    if (data.release_dates?.results) {
        const usRelease = data.release_dates.results.find(r => r.iso_3166_1 === "US");
        if (usRelease?.release_dates?.[0]?.certification) return usRelease.release_dates[0].certification;
    }
    return data.adult ? "18+" : "NR";
}

document.addEventListener("DOMContentLoaded", async () => {
    try {
        cacheDOMElements();
        setupDetailsOverlay();
        storeDefaultMetadata();
        setupEventListeners();
        updateOverlayBackgrounds();
        window.addEventListener("auth-ready", async () => {
            const hasDeepLink = new URLSearchParams(window.location.search).has("id");
            if ((!window.auth?.currentUser || window.auth.isGuest()) && !hasDeepLink) {
                if (typeof window.auth?.showLoginModal === "function") window.auth.showLoginModal();
                return;
            }
            if (typeof applyUserSettings === "function") applyUserSettings();
            await startApp();
            showPwaInstallPrompt();
        }, { once: true });

        await window.auth.init();
    } catch (error) { }
});

window.addEventListener("auth-ready", () => {
    updateNavbarAvatar();
});
document.body.dataset.path = window.location.pathname;

window.addEventListener("beforeunload", () => {
    if (syncHistoryTimeout) clearTimeout(syncHistoryTimeout);
    if (window.auth && typeof window.auth.flushSettingsImmediately === "function") window.auth.flushSettingsImmediately();
    if (homePageCarousel) homePageCarousel.destroy();
});

window.fetchFromTMDB = fetchFromTMDB;