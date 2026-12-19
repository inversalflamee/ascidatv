const determineContentType = (item, sectionTitle = null) => {

    if (item.media_type) return item.media_type;
    if (item.first_air_date || item.seasons || item.episode_run_time || item.number_of_seasons || item.number_of_episodes) return "tv";
    if (item.release_date && !item.first_air_date) return "movie";
    if (sectionTitle) return sectionTitle === "Movies" ? "movie" : "tv";
    return item.name ? "tv" : "movie";
};

function updateNavbarAvatar() {
    const navAvatar = document.getElementById("navbar-avatar-img"),
        settingsAvatar = document.getElementById("settings-current-avatar"),
        settingsUsername = document.getElementById("settings-current-username"),
        settingsStatus = document.getElementById("settings-profile-status"),
        previewAvatar = document.getElementById("preview-avatar-large"),
        settingsUserAvatar = document.querySelector(".settings-user-avatar"),
        settingsFavicon = document.querySelector(".settings-favicon");
    const user = window.auth && window.auth.currentUser;
    const isGuest = !user || user.isGuest;
    const avatarSrc = (user && user.avatar_url) ? user.avatar_url : "/assets/images/icon.png";

    document.body.setAttribute("data-user-status", isGuest ? "guest" : "logged-in");

    if (navAvatar) navAvatar.src = isGuest ? "/assets/images/icon.png" : avatarSrc;
    if (settingsAvatar) settingsAvatar.src = avatarSrc;
    if (previewAvatar) previewAvatar.src = avatarSrc;
    if (settingsUsername) settingsUsername.textContent = isGuest ? "Guest" : (user.username || "User");
    if (settingsStatus) settingsStatus.textContent = isGuest ? "Not logged in" : "Member";

    if (settingsUserAvatar) {
        settingsUserAvatar.src = avatarSrc;
        settingsUserAvatar.style.display = isGuest ? "none" : "block";
    }
    if (settingsFavicon) {
        settingsFavicon.style.display = isGuest ? "block" : "none";
    }
}

const setupNavSearch = () => {
    const navbarSearchToggle = document.getElementById("navbarSearchToggle") || document.querySelector(".search-toggle-button");

    if (navbarSearchToggle) {
        navbarSearchToggle.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (typeof window.openSearchPage === "function") {
                window.openSearchPage(undefined, undefined, true);
            }
        });
    }
};

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setupNavSearch);
} else {
    setupNavSearch();
}

const runInitialPageSetup = () => {
    updateNavbarAvatar();
    requestAnimationFrame(() => updateNavbarAvatar());
};
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", runInitialPageSetup, {
        once: !0,
        passive: !0
    });
} else runInitialPageSetup();

(function () {
    let activeMenu = null;
    let activeCleanup = null;

    window.openCustomDropdownForSelect = function (select, trigger) {
        if (!select || !trigger) return;

        if (activeMenu) {
            const wasCurrent = activeMenu._select === select;
            closeDropdown();
            if (wasCurrent) return;
        }

        const menu = document.createElement("div");
        menu.className = "floating-dropdown";
        menu.setAttribute("data-lenis-prevent", "");
        menu._select = select;
        menu._trigger = trigger;

        Array.from(select.options).forEach((opt) => {
            const item = document.createElement("button");
            item.type = "button";
            item.setAttribute("tabindex", "0");
            item.className = `floating-dropdown-item ${opt.selected ? "selected" : ""}`;
            item.textContent = opt.textContent;

            item.addEventListener("click", (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                select.value = opt.value;
                select.dispatchEvent(new Event("change", { bubbles: true }));
                closeDropdown();
                trigger.focus();
            });

            menu.appendChild(item);
        });

        document.body.appendChild(menu);

        const positionMenu = () => {
            const rect = trigger.getBoundingClientRect();
            const menuWidth = Math.max(rect.width, 140);
            menu.style.minWidth = `${menuWidth}px`;
            menu.style.zIndex = "2400";

            let left = rect.right - menuWidth;
            if (left < 12) left = rect.left;
            if (left + menuWidth > window.innerWidth - 12) {
                left = window.innerWidth - menuWidth - 12;
            }
            menu.style.left = `${left}px`;

            const spaceBelow = window.innerHeight - rect.bottom;
            if (spaceBelow < 250 && rect.top > 250) {
                menu.style.bottom = `${window.innerHeight - rect.top + 6}px`;
                menu.style.top = "auto";
            } else {
                menu.style.top = `${rect.bottom + 6}px`;
                menu.style.bottom = "auto";
            }
        };

        positionMenu();
        requestAnimationFrame(() => {
            menu.classList.add("active");
            const selItem = menu.querySelector(".selected") || menu.querySelector(".floating-dropdown-item");
            if (selItem) selItem.focus();
        });
        trigger.classList.add("open");

        activeMenu = menu;

        const onScroll = (e) => {
            if (e && (e.target === menu || menu.contains(e.target))) return;
            if (activeMenu) positionMenu();
        };

        window.addEventListener("scroll", onScroll, { passive: true, capture: true });
        window.addEventListener("resize", onScroll, { passive: true });

        activeCleanup = () => {
            window.removeEventListener("scroll", onScroll, true);
            window.removeEventListener("resize", onScroll);
            trigger.classList.remove("open");
            menu.remove();
            activeMenu = null;
            activeCleanup = null;
        };
    };

    function closeDropdown() {
        if (activeCleanup) activeCleanup();
    }

    document.addEventListener("click", (e) => {
        if (!e.target.closest(".floating-dropdown") && !e.target.closest(".custom-select-wrapper") && !e.target.closest(".season-select-ui-wrapper")) {
            closeDropdown();
        }
    });

    window.attachCustomDropdown = function (select) {
        if (!select || select._customAttached) return;
        select._customAttached = true;

        select.style.setProperty("pointer-events", "none", "important");
        select.tabIndex = -1;

        const wrapper = select.closest(".season-select-ui-wrapper") || select.closest(".custom-select-wrapper");
        if (!wrapper) return;

        const trigger = wrapper.querySelector(".season-select-button") || wrapper;

        trigger.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (trigger.classList.contains("disabled")) return;
            window.openCustomDropdownForSelect(select, trigger);
        });
    };

    function scanDropdownRoot(root) {
        if (!root || root.nodeType !== 1) return;
        if (root.tagName === "SELECT" && !root.hasAttribute("data-custom-scanned")) {
            root.setAttribute("data-custom-scanned", "true");
            window.attachCustomDropdown(root);
            return;
        }
        if (root.querySelectorAll) {
            root.querySelectorAll("select:not([data-custom-scanned])").forEach(sel => {
                sel.setAttribute("data-custom-scanned", "true");
                window.attachCustomDropdown(sel);
            });
        }
    }

    document.addEventListener("DOMContentLoaded", () => scanDropdownRoot(document.body));
    new MutationObserver((mutations) => {
        for (let i = 0; i < mutations.length; i++) {
            const added = mutations[i].addedNodes;
            for (let j = 0; j < added.length; j++) {
                const node = added[j];
                if (node.nodeType === 1 && (node.tagName === "SELECT" || node.id === "download-dropdown-wrapper" || node.classList?.contains("custom-select-wrapper"))) {
                    scanDropdownRoot(node);
                }
            }
        }
    }).observe(document.body || document.documentElement, { childList: true, subtree: true });
})();