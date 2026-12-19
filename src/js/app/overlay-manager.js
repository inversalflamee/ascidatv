class OverlayManager {
    constructor(config) {
        this.overlayId = config.overlayId;
        this.triggerBtnId = config.triggerBtnId;
        this.onOpen = config.onOpen || (() => { });
        this.onClose = config.onClose || (() => { });
        this.customInit = config.customInit || (() => { });
        this.enableMobileSwipe = config.enableMobileSwipe !== !1;
        this.overlay = null;
        this.triggerBtn = null;
        this.closeBtns = null;
        this.backdrop = null;
        this.pane = null;
    }
    init() {
        this.overlay = document.getElementById(this.overlayId);
        if (!this.overlay) return !1;
        this.triggerBtn = document.getElementById(this.triggerBtnId);
        this.closeBtns = this.overlay?.querySelectorAll(".details-overlay-close");
        this.backdrop = this.overlay?.querySelector(".details-overlay-backdrop");
        this.pane = this.overlay?.querySelector(".details-overlay-pane");
        this.setupEventListeners();
        this.customInit(this);
        return !0;
    }
    setupEventListeners() {
        if (this.triggerBtn)
            this.triggerBtn.addEventListener("click", () => this.open());
        if (this.closeBtns)
            this.closeBtns.forEach((btn) =>
                btn.addEventListener("click", (e) => {
                    if (this.overlay && this.overlay.classList.contains('swipe-closing')) {
                        return;
                    }
                    this.close();
                }),
            );
        if (this.backdrop) {
            this.backdrop.addEventListener("click", () => {
                if (this.overlay && this.overlay.classList.contains('swipe-closing')) {
                    return;
                }
                this.close();
                const isSafariMobile =
                    /iPhone|iPad|iPod/.test(navigator.userAgent) &&
                    !window.navigator.standalone;
                if (!isSafariMobile && this.pane && this.pane._cleanupSwipeHandler)
                    setTimeout(() => {
                        if (this.pane && this.pane._cleanupSwipeHandler)
                            this.pane._cleanupSwipeHandler();
                    }, 50);
            });
        }
        if (this.enableMobileSwipe && this.pane && isMobileDevice()) {
            enableMobileSwipeToClose(this.pane, (opts) => this.close(opts), {
                closeThreshold: 140,
                closeVelocity: 0.65,
                expandThreshold: -40,
                collapseThreshold: 60,
                resistanceFactor: 0.45,
                expandScale: true,
                slideDuration: 300,
            });
        }
    }
    open(options = {}) {
        if (typeof preserveCurrentBackground === "function")
            preserveCurrentBackground();
        updateOverlayBackgrounds();

        if (this.overlay) {
            try {
                if (this.overlay._swipeClosingTimeout) {
                    clearTimeout(this.overlay._swipeClosingTimeout);
                    this.overlay._swipeClosingTimeout = null;
                }
                this.overlay.classList.remove('swipe-closing');
                this.overlay.style.opacity = "";
                this.overlay.style.transition = "";
            } catch (e) { }
        }

        this.overlay.classList.add("active");
        document.documentElement.classList.add("overlay-open");
        if (this.pane) {
            this.pane.dataset.justOpened = 'true';
            requestAnimationFrame(() => requestAnimationFrame(() => delete this.pane.dataset.justOpened));
        }

        if (this.backdrop) {
            this.backdrop.style.transition = "";
            this.backdrop.style.backdropFilter = "";
            this.backdrop.style.webkitBackdropFilter = "";
            this.backdrop.style.backgroundColor = "";
        }

        const _sc = this.overlay?.querySelector(
            ".details-overlay-scroll-container",
        );
        const resetOverlayScroll = () => {
            if (_sc) _sc.scrollTop = 0;
        };
        resetOverlayScroll();
        requestAnimationFrame(resetOverlayScroll);
        this.onOpen(this, options);
    }
    close(options = {}) {
        const isSwiping = options.fadeBackdrop === false;
        const isSafariMobile =
            /iPhone|iPad|iPod/.test(navigator.userAgent) &&
            !window.navigator.standalone;

        if (!isSwiping) {
            if (this.backdrop) {
                if (isSafariMobile) {
                    this.backdrop.style.backdropFilter = "none";
                    this.backdrop.style.webkitBackdropFilter = "none";
                    this.backdrop.style.transition = "opacity 0.2s ease-out, background-color 0.2s ease-out";
                } else {
                    this.backdrop.style.transition = "backdrop-filter 0.3s cubic-bezier(0.32, 0.72, 0, 1), background-color 0.3s cubic-bezier(0.32, 0.72, 0, 1)";
                    this.backdrop.style.backdropFilter = "";
                }
                this.backdrop.style.backgroundColor = "";
            }
            this.overlay.style.transition = isSafariMobile
                ? "opacity 0.2s ease-out"
                : "opacity 0.3s cubic-bezier(0.32, 0.72, 0, 1)";
            this.overlay.style.opacity = "0";
        }

        const cleanupDuration = options.cleanupDuration ?? (isSafariMobile ? 250 : 300);

        clearTimeout(this._closeTimeout);
        this._closeTimeout = setTimeout(() => {
            if (this.pane) delete this.pane.dataset.expanded;
            this.overlay.classList.remove("active", "swipe-closing");
            this.overlay.style.opacity = "";
            this.overlay.style.transition = "";
            if (this.backdrop) {
                this.backdrop.style.transition = "";
                this.backdrop.style.opacity = "";
                this.backdrop.style.backgroundColor = "";
                if (isSafariMobile) {
                    this.backdrop.style.backdropFilter = "";
                    this.backdrop.style.webkitBackdropFilter = "";
                }
            }
            if (!document.querySelector("#details-overlay.active, #settings-overlay.active, #login-modal-overlay.active, #media-preview-modal.active")) {
                document.documentElement.classList.remove("overlay-open");
            }
            document.body.style.removeProperty("--current-body-bg-override"); const scrollContainer = this.overlay?.querySelector(".details-overlay-scroll-container");
            if (scrollContainer) {
                scrollContainer.style.scrollBehavior = "auto";
                scrollContainer.scrollTop = 0;
            }
            if (typeof preservedOverlayBackground !== "undefined") preservedOverlayBackground = null;
            if (typeof refreshBodyBackground === "function") refreshBodyBackground("overlay-close");
            this.onClose(this, options);
        }, cleanupDuration);
    }
}

function setupSettingsOverlay() {
    let openView = null;
    let syncDesktopScrollSpy = null;
    const isDesktopSettings = () => window.innerWidth >= 910 || window.matchMedia('(orientation: landscape) and (max-height: 600px)').matches;

    window.settingsManager = new OverlayManager({
        overlayId: "settings-overlay",
        triggerBtnId: "settings-btn",
        enableMobileSwipe: !0,
        onOpen: (manager, options = {}) => {
            if (!options.fromHistory && !window.location.pathname.startsWith("/settings")) {
                history.pushState({ page: "settings" }, "", "/settings");
            }
            updateNavbarAvatar();
            if (manager.refreshSettingsUI) manager.refreshSettingsUI();
            const currentUser = window.auth?.currentUser;
            const currentUsernameDisplay = document.getElementById("settings-current-username");
            const currentAvatarDisplay = document.getElementById("settings-current-avatar");
            const profileStatusDisplay = document.getElementById("settings-profile-status");
            const logoutBtn = document.getElementById("settings-logout-btn");
            const settingsBtnIsland = document.getElementById("settings-btn-island");
            if (settingsBtnIsland) settingsBtnIsland.classList.add("active");

            if (currentUser && !window.auth?.isGuest()) {
                if (currentUsernameDisplay) currentUsernameDisplay.textContent = currentUser.username;
                if (currentAvatarDisplay) currentAvatarDisplay.src = currentUser.avatar_url || "/assets/images/icon.png";
                if (profileStatusDisplay) profileStatusDisplay.textContent = currentUser.role === "owner" ? "Owner" : "Member";
            } else {
                if (currentUsernameDisplay) currentUsernameDisplay.textContent = "Guest";
                if (currentAvatarDisplay) currentAvatarDisplay.src = "/assets/images/icon.png";
                if (profileStatusDisplay) profileStatusDisplay.textContent = "Not Logged In";
            }

            if (logoutBtn) {
                const icon = logoutBtn.querySelector(".list-item-icon i");
                const label = logoutBtn.querySelector(".list-item-label");
                const isGuest = window.auth?.isGuest();

                if (isGuest) {
                    if (icon) {
                        icon.className = "fas fa-arrow-right-to-bracket";
                        icon.style.color = "#ffffff";
                    }
                    if (label) {
                        label.textContent = "Log In or Sign Up";
                        label.style.setProperty("color", "#ffffff", "important");
                    }
                } else {
                    if (icon) {
                        icon.className = "fas fa-arrow-right-from-bracket";
                        icon.style.color = "#ff453a";
                    }
                    if (label) {
                        label.textContent = "Log Out";
                        label.style.setProperty("color", "#ff453a", "important");
                    }
                }

                const container = logoutBtn.closest(".settings-list-group");
                if (container) container.style.display = "flex";
            }

            const profileEditView = document.getElementById("settings-profile-edit-view");
            if (profileEditView && isDesktopSettings()) {
                profileEditView.classList.remove("desktop-profile-open");
                document.getElementById("edit-profile-btn")?.classList.remove("active");
            }

            if (typeof openView === "function") {
                if (isDesktopSettings()) {
                    const col = document.getElementById("settings-sections-column");
                    if (col) col.scrollTop = 0;
                    openView("tab-general", "General", { instant: true });
                } else {
                    openView("settings-main-view", "Settings");
                }
            }

            if (document.documentElement.classList.contains("tv-mode")) {
                requestAnimationFrame(() => {
                    const selItem = document.querySelector("#settings-main-view .settings-list-item.selected") || document.querySelector("#settings-main-view .settings-list-item[data-target]");
                    if (selItem) selItem.focus({ preventScroll: true });
                });
            }
        },
        onClose: (manager, options = {}) => {
            const settingsBtnIsland = document.getElementById("settings-btn-island");
            if (settingsBtnIsland) settingsBtnIsland.classList.remove("active");
            const profileEditView = document.getElementById("settings-profile-edit-view");
            if (profileEditView) profileEditView.classList.remove("desktop-profile-open");
            document.getElementById("edit-profile-btn")?.classList.remove("active");
            if (!options.fromHistory && window.location.pathname.startsWith("/settings")) {
                const nextPath = document.body.classList.contains("search-route-active") ? "/search" : "/";
                history.pushState({ page: nextPath === "/search" ? "search" : "home" }, "", nextPath);
            }
        },
        customInit: (manager) => {
            const overlay = manager.overlay;
            const backBtn = document.getElementById("settings-back-btn");
            const titleEl = document.getElementById("settings-title");
            const navButtons = document.querySelectorAll(".settings-list-item[data-target]");
            const views = document.querySelectorAll(".settings-view");
            const sectionsColumn = document.getElementById("settings-sections-column");
            const scrollSections = Array.from(navButtons)
                .map(btn => document.getElementById(btn.dataset.target))
                .filter(Boolean);
            const editProfileBtn = document.getElementById("edit-profile-btn");
            const avatarBadge = document.querySelector(".avatar-edit-badge");
            const avatarInput = document.getElementById("avatar-upload-input");
            const customUploadBtn = document.getElementById("custom-upload-trigger");
            const triggerUploadBtn = document.getElementById("trigger-avatar-upload");
            const previewAvatar = document.getElementById("preview-avatar-large");
            const usernameInput = document.getElementById("edit-username-input");
            const saveProfileBtn = document.getElementById("save-profile-btn");
            const avatarPresets = document.querySelectorAll(".avatar-preset");
            const currentUsernameDisplay = document.getElementById("settings-current-username");
            const currentAvatarDisplay = document.getElementById("settings-current-avatar");
            const logoutBtn = document.getElementById("settings-logout-btn");
            let selectedAvatarUrl = null;
            let suppressSpyUntil = 0;

            const navGroups = overlay.querySelectorAll(".settings-nav-group[data-group]");
            const subButtons = overlay.querySelectorAll(".settings-sub-item[data-scroll-target]");

            const clearActiveSubItems = () => {
                subButtons.forEach(b => b.classList.remove("active"));
            };

            const setSelectedNav = (targetId) => {
                navButtons.forEach((btn) => btn.classList.toggle("selected", btn.dataset.target === targetId));
                navGroups.forEach((group) => {
                    const isActive = group.dataset.group === targetId;
                    group.classList.toggle("active", isActive);
                    if (!isActive) {
                        group.classList.remove("collapsed");
                    }
                });
            };

            subButtons.forEach((subBtn) => {
                subBtn.addEventListener("click", (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const el = document.getElementById(subBtn.dataset.scrollTarget);
                    const row = el?.closest(".setting-item") || el;
                    if (row && sectionsColumn) {
                        const top = sectionsColumn.scrollTop + row.getBoundingClientRect().top - sectionsColumn.getBoundingClientRect().top - 24;
                        sectionsColumn.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
                    }
                });
            });

            syncDesktopScrollSpy = (fromScroll = false) => {
                if (!isDesktopSettings() || !sectionsColumn || !overlay?.classList.contains("active")) return;
                if (Date.now() < suppressSpyUntil) return;

                const colRect = sectionsColumn.getBoundingClientRect();
                const nearBottom = sectionsColumn.scrollTop + sectionsColumn.clientHeight >= sectionsColumn.scrollHeight - 24;
                let activeId = scrollSections[0]?.id || "tab-general";

                if (nearBottom && scrollSections.length > 0) {
                    activeId = scrollSections[scrollSections.length - 1].id;
                } else {
                    const anchorY = colRect.top + 120;
                    for (const section of scrollSections) {
                        const rect = section.getBoundingClientRect();
                        if (rect.top <= anchorY) {
                            activeId = section.id;
                        }
                    }
                }
                setSelectedNav(activeId);

                if (!fromScroll || sectionsColumn.scrollTop <= 4) {
                    clearActiveSubItems();
                    return;
                }

                const activeGroup = overlay.querySelector(`.settings-nav-group[data-group="${activeId}"]`);
                const groupSubs = activeGroup ? Array.from(activeGroup.querySelectorAll(".settings-sub-item[data-scroll-target]")) : [];
                let activeSub = null;
                if (nearBottom && groupSubs.length > 0) {
                    activeSub = groupSubs[groupSubs.length - 1];
                } else {
                    const subAnchorY = colRect.top + 150;
                    for (const sub of groupSubs) {
                        const targetEl = document.getElementById(sub.dataset.scrollTarget);
                        const rowEl = targetEl?.closest(".setting-item") || targetEl;
                        if (rowEl && rowEl.getBoundingClientRect().top <= subAnchorY) {
                            activeSub = sub;
                        }
                    }
                }
                subButtons.forEach(b => b.classList.toggle("active", b === activeSub));
            };

            if (sectionsColumn) {
                let spyRaf = 0;
                sectionsColumn.addEventListener("scroll", () => {
                    if (spyRaf) return;
                    spyRaf = requestAnimationFrame(() => {
                        spyRaf = 0;
                        syncDesktopScrollSpy(true);
                    });
                }, { passive: true });
            }

            window.addEventListener("resize", () => {
                if (!overlay?.classList.contains("active")) return;
                if (isDesktopSettings()) {
                    views.forEach(v => { v.style.display = ""; });
                    syncDesktopScrollSpy();
                } else {
                    const anyActive = Array.from(views).some(v => v.classList.contains("active"));
                    if (!anyActive) openView("settings-main-view", "Settings");
                }
            }, { passive: true });

            openView = (targetId, title, opts = {}) => {
                const isDesktop = isDesktopSettings();
                const target = document.getElementById(targetId);

                if (isDesktop) {
                    views.forEach((view) => {
                        view.style.display = "";
                    });
                    if (targetId === "settings-main-view") {
                        targetId = "tab-general";
                    }
                    if (targetId === "settings-profile-edit-view") {
                        const editView = document.getElementById("settings-profile-edit-view");
                        if (editView) {
                            const isOpen = editView.classList.toggle("desktop-profile-open");
                            editProfileBtn?.classList.toggle("active", isOpen);
                            if (isOpen && sectionsColumn) {
                                suppressSpyUntil = Date.now() + 600;
                                sectionsColumn.scrollTo({ top: 0, behavior: "smooth" });
                            }
                        }
                        return;
                    }
                    const scrollTarget = document.getElementById(targetId);
                    setSelectedNav(targetId);
                    if (backBtn) backBtn.classList.add("hidden");
                    if (titleEl) titleEl.textContent = "Settings";
                    if (scrollTarget && sectionsColumn) {
                        suppressSpyUntil = Date.now() + 650;
                        const topOffset = Math.max(0, scrollTarget.offsetTop - 24);
                        sectionsColumn.scrollTo({
                            top: topOffset,
                            behavior: opts.instant ? "auto" : "smooth"
                        });
                    }
                    return;
                }

                views.forEach((view) => {
                    view.classList.remove("active");
                    view.style.display = "";
                });
                if (target) {
                    target.classList.add("active");
                }
                if (backBtn) backBtn.classList.toggle("hidden", targetId === "settings-main-view");
                if (titleEl) titleEl.textContent = targetId === "settings-main-view" ? "Settings" : (title || "Settings");

                const scrollContainer = overlay?.querySelector(".details-overlay-scroll-container");
                if (scrollContainer) scrollContainer.scrollTop = 0;

                if (document.documentElement.classList.contains("tv-mode") && target && overlay?.classList.contains("active")) {
                    requestAnimationFrame(() => {
                        const firstItem = target.querySelector("button:not([disabled]):not([tabindex='-1']), input:not([disabled]):not([tabindex='-1']), select:not([disabled]), a[href]");
                        if (firstItem) firstItem.focus({ preventScroll: true });
                    });
                }
            };

            navButtons.forEach((btn) => {
                btn.addEventListener("click", () => {
                    const group = btn.closest(".settings-nav-group");
                    if (isDesktopSettings() && group && group.classList.contains("active")) {
                        group.classList.toggle("collapsed");
                        return;
                    }
                    openView(btn.dataset.target, btn.querySelector(".list-item-label")?.textContent || "");
                });
            });

            if (backBtn) backBtn.addEventListener("click", () => openView("settings-main-view", "Settings"));
            if (triggerUploadBtn && avatarInput) triggerUploadBtn.addEventListener("click", () => avatarInput.click());
            if (customUploadBtn && avatarInput) customUploadBtn.addEventListener("click", () => avatarInput.click());

            const cancelProfileBtn = document.getElementById("cancel-profile-btn");
            if (cancelProfileBtn) {
                cancelProfileBtn.addEventListener("click", () => {
                    document.getElementById("settings-profile-edit-view")?.classList.remove("desktop-profile-open");
                    editProfileBtn?.classList.remove("active");
                });
            }

            const openProfileEditor = () => {
                if (window.auth.isGuest()) {
                    showNotification("Profile editing is not available in guest mode.", "info");
                    return;
                }
                const currentAvatar = window.auth.currentUser.avatar_url || "/assets/images/icon.png";
                if (usernameInput) usernameInput.value = window.auth.currentUser.username;
                if (previewAvatar) previewAvatar.src = currentAvatar;
                selectedAvatarUrl = currentAvatar;
                avatarPresets.forEach((preset) => {
                    preset.classList.toggle("selected", Boolean(preset.dataset.src && preset.dataset.src === currentAvatar));
                });
                openView("settings-profile-edit-view", "Edit Profile");
            };

            if (editProfileBtn) editProfileBtn.addEventListener("click", openProfileEditor);
            if (avatarBadge) avatarBadge.addEventListener("click", openProfileEditor);

            if (avatarInput) {
                avatarInput.addEventListener("change", (event) => {
                    const file = event.target.files[0];
                    if (!file) return;
                    if (!file.type.startsWith("image/")) {
                        showNotification("Please select a valid image file", "error");
                        return;
                    }
                    if (file.size > 5 * 1024 * 1024) {
                        showNotification("Image size must be less than 5MB", "error");
                        return;
                    }
                    const objectUrl = URL.createObjectURL(file);
                    const img = new Image();
                    img.onload = () => {
                        URL.revokeObjectURL(objectUrl);
                        const maxDim = 160;
                        const size = Math.min(img.naturalWidth || maxDim, img.naturalHeight || maxDim);
                        const sx = Math.max(0, ((img.naturalWidth || size) - size) / 2);
                        const sy = Math.max(0, ((img.naturalHeight || size) - size) / 2);
                        const canvas = document.createElement("canvas");
                        canvas.width = maxDim;
                        canvas.height = maxDim;
                        const ctx = canvas.getContext("2d");
                        ctx.drawImage(img, sx, sy, size, size, 0, 0, maxDim, maxDim);
                        let compressed = canvas.toDataURL("image/webp", 0.8);
                        if (!compressed.startsWith("data:image/webp")) {
                            compressed = canvas.toDataURL("image/jpeg", 0.8);
                        }
                        if (previewAvatar) previewAvatar.src = compressed;
                        selectedAvatarUrl = compressed;
                        avatarPresets.forEach((preset) => preset.classList.remove("selected"));
                    };
                    img.onerror = () => {
                        URL.revokeObjectURL(objectUrl);
                        showNotification("Failed to read image file", "error");
                    };
                    img.src = objectUrl;
                });
            }

            avatarPresets.forEach((preset) => {
                preset.addEventListener("click", () => {
                    avatarPresets.forEach((item) => item.classList.remove("selected"));
                    preset.classList.add("selected");
                    const src = preset.dataset.src;
                    if (previewAvatar) previewAvatar.src = src;
                    selectedAvatarUrl = src;
                });
            });

            if (saveProfileBtn) {
                saveProfileBtn.addEventListener("click", async () => {
                    const newUsername = usernameInput.value.trim();
                    if (newUsername.length < 3) {
                        showNotification("Username must be at least 3 characters", "error");
                        return;
                    }
                    saveProfileBtn.disabled = !0;
                    saveProfileBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
                    try {
                        await window.auth.updateProfile(newUsername, selectedAvatarUrl);
                        if (currentUsernameDisplay) currentUsernameDisplay.textContent = newUsername;
                        if (currentAvatarDisplay) currentAvatarDisplay.src = selectedAvatarUrl || "/assets/images/icon.png";
                        updateNavbarAvatar();
                        if (isDesktopSettings()) {
                            document.getElementById("settings-profile-edit-view")?.classList.remove("desktop-profile-open");
                            editProfileBtn?.classList.remove("active");
                        } else {
                            openView("settings-main-view", "Settings");
                        }
                        showNotification("Profile updated successfully", "success");
                    } catch (error) {
                        showNotification(error.message, "error");
                    } finally {
                        saveProfileBtn.disabled = !1;
                        saveProfileBtn.textContent = "Save Changes";
                    }
                });
            }

            if (logoutBtn) {
                logoutBtn.addEventListener("click", () => {
                    manager.close();
                    if (window.auth?.isGuest()) {
                        if (typeof window.auth.showLoginModal === "function") {
                            window.auth.showLoginModal();
                        }
                    } else {
                        window.auth.logout();
                    }
                });
            }

            const currentNavPos = window.auth ? window.auth.getSetting("vyla_nav_position", "top") : (localStorage.getItem("vyla_nav_position") || "top");
            document.body.classList.toggle('nav-bottom', currentNavPos === "bottom" || currentNavPos === true || currentNavPos === "true");

            if (window.vylaSettingsUI) {
                manager.refreshSettingsUI = () => window.vylaSettingsUI.sync();
                manager.refreshSettingsUI();
            }

            setupOverlayScrollFade(overlay);

            if (isDesktopSettings()) {
                setSelectedNav("tab-general");
            }
        },
    });
    window.settingsManager.init();
    return window.settingsManager;
}