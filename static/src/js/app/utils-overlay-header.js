async function fetchWithTimeout(resource, options = {}, timeout = 15000) {
    const controller = new AbortController(),
        id = setTimeout(() => controller.abort(), timeout);
    if (options.signal) options.signal.addEventListener("abort", () => controller.abort());
    try {
        const response = await fetch(resource, {
            ...options,
            signal: controller.signal
        });
        clearTimeout(id);
        return response;
    } catch (error) {
        clearTimeout(id);
        throw error;
    }
}

function escapeHTML(str) {
    if (typeof str !== "string") return "";
    return str.replace(/[&<>"']/g, match => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[match]));
}

function renderSkeletonGrid(container, count = 10) {
    if (!container) return;
    const oldGrids = container.querySelectorAll(".scroller-grid, .search-results-grid, #overlay-trailers-grid");
    oldGrids.forEach(g => {
        if (g._resizeObserver) g._resizeObserver.disconnect();
    });
    if (container._resizeObserver) container._resizeObserver.disconnect();
    container.innerHTML = "";
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
        const skeletonWrapper = document.createElement("div");
        skeletonWrapper.className = "content-card";
        const posterSkeleton = document.createElement("div");
        posterSkeleton.className = "skeleton-card";
        posterSkeleton.style.marginBottom = "var(--spacing-sm)";
        skeletonWrapper.appendChild(posterSkeleton);
        fragment.appendChild(skeletonWrapper);
    }
    container.appendChild(fragment);
}

const STORAGE_KEY_WATCH_PROGRESS = "Vyla_watch_progress",
    STORAGE_KEY_FAVORITES = "Vyla_favorites",
    STORAGE_KEY_WATCH_LATER = "Vyla_watch_later",
    STORAGE_KEY_PLAYER_SOURCE = "vylaPlayerSource";

const currentPlayerState = {
    id: null,
    type: null,
    title: null,
    season: null,
    episode: null,
    poster_path: null
};

const VYLA_IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
window.VYLA_IS_IOS = VYLA_IS_IOS;

function isLocalImagePath(path) {
    return path.startsWith("http") || path.startsWith("data:") || path.startsWith("/api/") || path.startsWith("api/") || path.startsWith("assets/images/") || path.startsWith("/assets/images/") || path.startsWith("images/") || path.startsWith("./") || path.startsWith("../");
}

function getBestBackdropSize(path) {
    if (!path) return null;
    if (isLocalImagePath(path)) return path;
    const cleanPath = path.startsWith("/") ? path.substring(1) : path;
    const isLowQuality = window.auth ? window.auth.getSetting("vyla_low_quality_images", !1) : !1;
    if (isLowQuality) return `https://image.tmdb.org/t/p/w780/${cleanPath}`;
    return `https://image.tmdb.org/t/p/w1280/${cleanPath}`;
}

function getImagePath(path, sizeCode = "s") {
    if (!path) return null;
    if (isLocalImagePath(path)) return path;
    if (sizeCode === "l") return getBestBackdropSize(path);
    const cleanPath = path.startsWith("/") ? path.substring(1) : path,
        isLowQuality = window.auth ? window.auth.getSetting("vyla_low_quality_images", !1) : !1;
    if (cleanPath.endsWith(".svg") || sizeCode === "o") {
        return `https://image.tmdb.org/t/p/original/${cleanPath}`;
    }
    if (sizeCode === "e") {
        return `https://image.tmdb.org/t/p/${isLowQuality ? "w300" : "w500"}/${cleanPath}`;
    }
    if (sizeCode === "h") {
        return `https://image.tmdb.org/t/p/${isLowQuality ? "w500" : "w780"}/${cleanPath}`;
    }
    if (sizeCode === "g") {
        return `https://image.tmdb.org/t/p/w92/${cleanPath}`;
    }
    let baseUrl;
    switch (sizeCode) {
        case "m":
            baseUrl = "https://image.tmdb.org/t/p/w500";
            break;
        case "s":
        default:
            baseUrl = isLowQuality ? "https://image.tmdb.org/t/p/w185" : "https://image.tmdb.org/t/p/w342";
            break;
    }
    return `${baseUrl}/${cleanPath}`;
}

function isMediaReleased(item) {
    if (!item) return true;
    const status = String(item.status || "").trim();
    if (["Rumored", "Planned", "In Production", "Post Production"].includes(status)) {
        return false;
    }
    const rawDate = item.release_date ?? item.first_air_date ?? item.air_date;
    if (rawDate === "") {
        return status === "Released" || status === "Returning Series" || status === "Ended";
    }
    if (!rawDate || typeof rawDate !== "string") return true;
    const match = rawDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return true;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    return match[0] <= todayStr;
}

function renderCastSkeleton(container, count = 12) {
    if (!container) return;
    container.innerHTML = "";
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
        const skeleton = document.createElement("div");
        skeleton.className = "skeleton-cast-card";
        skeleton.innerHTML = '<div class="skeleton-avatar"></div><div class="skeleton-text"></div><div class="skeleton-text short"></div>';
        fragment.appendChild(skeleton);
    }
    container.appendChild(fragment);
}