const DEFAULT_SETTINGS = {
    vyla_carousel_enabled: true,
    vyla_banner_view: true,
    vyla_show_home_feeds: true,
    vyla_hero_content_type: 'movies_top_rated',
    vyla_hide_continue_watching: false,
    vyla_show_details_modal: true,
    vyla_text_titles: false,
    vyla_opendyslexic: false,
    vyla_reduced_motion: false,
    vyla_dynamic_coloring: true,
    vyla_font_size: 14.5,
    vylaTrailerBackground: false,
    vyla_low_quality_images: false,
    vyla_cno_only: false,
    vyla_player_source_only: '',
    vylaPlayerSource: null,
    vyla_nav_position: 'top',
    vyla_region: 'US',
    vyla_language: 'en',
    vyla_theme: 'default',
    vyla_font_family: 'system',
    vyla_high_contrast: false,
    vyla_grid_density: 'normal'
};

function getSupabaseCacheKey(table, userId, additionalParams = '') {
    return `${SUPABASE_CACHE_PREFIX}${table}_${userId}${additionalParams ? '_' + additionalParams : ''}`;
}

function getFromSupabaseCache(key) {
    try {
        const cachedItem = localStorage.getItem(key);
        if (!cachedItem) return null;

        const { timestamp, data } = JSON.parse(cachedItem);
        const expiryTime = SUPABASE_CACHE_EXPIRY_MINUTES * 60 * 1000;

        if (Date.now() - timestamp > expiryTime) {
            localStorage.removeItem(key);
            return null;
        }

        return data;
    } catch (error) {
        localStorage.removeItem(key);
        return null;
    }
}

function setToSupabaseCache(key, data) {
    try {
        localStorage.setItem(key, JSON.stringify({
            timestamp: Date.now(),
            data: data
        }));
    } catch (error) {
        if (error.name === 'QuotaExceededError' || (error.code && (error.code === 22 || error.code === 1014))) {
            clearOldSupabaseCaches();
            try {
                localStorage.setItem(key, JSON.stringify({
                    timestamp: Date.now(),
                    data: data
                }));
            } catch (e) { }
        }
    }
}

function clearOldSupabaseCaches() {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
        const currentKey = localStorage.key(i);
        if (currentKey && currentKey.startsWith(SUPABASE_CACHE_PREFIX)) {
            keysToRemove.push(currentKey);
        }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
}

function clearUserSupabaseCache(userId) {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
        const currentKey = localStorage.key(i);
        if (currentKey && currentKey.startsWith(SUPABASE_CACHE_PREFIX) && currentKey.includes(userId)) {
            keysToRemove.push(currentKey);
        }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
}

const auth = {
    _sb: null,
    currentUser: null,
    isInitialized: false,
    isSubmitting: false,
    turnstileToken: null,
    turnstileWidgetId: null,
    _settingsSaveTimer: null,
    _settingsDirty: false,
    _isFlushingSettings: false,
    _authListenerBound: false,

    _syncProfileCache() {
        if (!this.currentUser || this.isGuest()) return;
        const cacheKey = getSupabaseCacheKey('profiles', this.currentUser.id);
        setToSupabaseCache(cacheKey, {
            username: this.currentUser.username,
            avatar_url: this.currentUser.avatar_url || null,
            role: this.currentUser.role || 'user',
            settings: { ...(this.currentUser.settings || {}) }
        });
    },

    _syncListCache(table) {
        if (!this.currentUser || this.isGuest()) return;
        const cacheKey = getSupabaseCacheKey(table, this.currentUser.id);
        if (table === 'favorites') {
            setToSupabaseCache(cacheKey, (this.currentUser.favorites || []).map(f => ({
                media_id: String(f.id),
                media_type: f.type,
                title: f.title || null,
                poster_path: f.poster_path || null,
                date_added: new Date(f.dateAdded || Date.now()).toISOString()
            })));
        } else if (table === 'watch_later') {
            setToSupabaseCache(cacheKey, (this.currentUser.watchLater || []).map(w => ({
                media_id: String(w.id),
                media_type: w.type,
                title: w.title || null,
                poster_path: w.poster_path || null,
                date_added: new Date(w.dateAdded || Date.now()).toISOString()
            })));
        } else if (table === 'watch_progress') {
            setToSupabaseCache(cacheKey, Object.values(this.currentUser.watchProgress || {}).map(p => ({
                media_id: String(p.id),
                media_type: p.type,
                title: p.title || null,
                poster_path: p.poster_path || null,
                season: p.season ?? null,
                episode: p.episode ?? null,
                progress_seconds: p.progress || 0,
                duration_seconds: p.duration || 0,
                last_updated: new Date(p.last_updated || Date.now()).toISOString()
            })));
        }
    },

    isGuest() {
        return !this.currentUser || this.currentUser.isGuest === true;
    },

    getSetting(key, fallback) {
        if (!this.currentUser || !this.currentUser.settings) {
            return fallback;
        }
        const v = this.currentUser.settings[key];
        return v === undefined ? fallback : v;
    },

    updateSetting(key, value) {
        if (!this.currentUser) {
            return;
        }
        this.currentUser.settings = this.currentUser.settings || {};
        if (this.currentUser.settings[key] === value) {
            return;
        }
        this.currentUser.settings[key] = value;

        try {
            localStorage.setItem('vyla_settings', JSON.stringify(this.currentUser.settings));
            localStorage.setItem(key, String(value));
        } catch (e) { }

        if (this.isGuest()) {
            this._persistGuestSettings();
            return;
        }

        this._syncProfileCache();
        this._settingsDirty = true;
        clearTimeout(this._settingsSaveTimer);
        this._settingsSaveTimer = setTimeout(() => this._flushSettings(), 1200);
    },

    async _flushSettings() {
        if (!this._sb || !this.currentUser || this.isGuest() || !this._settingsDirty || this._isFlushingSettings) {
            return;
        }
        this._isFlushingSettings = true;
        this._settingsDirty = false;
        this._settingsSaveTimer = null;
        try {
            const settingsToPersist = { ...this.currentUser.settings };
            const { error } = await this._sb
                .from('profiles')
                .update({ settings: settingsToPersist })
                .eq('id', this.currentUser.id);
            if (error) {
                this._settingsDirty = true;
                if (typeof window.showNotification === 'function') window.showNotification('Failed to save settings. They may not persist after refresh.', 'error');
            } else {
                this._syncProfileCache();
            }
        } catch (e) {
            this._settingsDirty = true;
        } finally {
            this._isFlushingSettings = false;
            if (this._settingsDirty) {
                clearTimeout(this._settingsSaveTimer);
                this._settingsSaveTimer = setTimeout(() => this._flushSettings(), 1200);
            }
        }
    },

    flushSettingsImmediately() {
        if (this._settingsSaveTimer) {
            clearTimeout(this._settingsSaveTimer);
            this._settingsSaveTimer = null;
        }
        if (this._settingsDirty) {
            this._flushSettings();
        }
    },

    _initConfirmModalElements() {
        this.confirmOverlay = document.getElementById('custom-confirm-overlay');
        this.confirmTitleEl = document.getElementById('custom-confirm-title');
        this.confirmMessageEl = document.getElementById('custom-confirm-message');
        this.confirmOkBtn = document.getElementById('custom-confirm-ok-btn');
        this.confirmCancelBtn = document.getElementById('custom-confirm-cancel-btn');
    },

    async init() {
        this._initConfirmModalElements();
        const sb = window.getSupabaseClient();
        if (!sb) {
            this.currentUser = null;
            this.isInitialized = true;
            this.updateUIVisibility();
            window.dispatchEvent(new CustomEvent('auth-ready'));
            return;
        }
        this._sb = sb;

        if (!this._authListenerBound) {
            this._authListenerBound = true;

            this._sb.auth.onAuthStateChange((event, session) => {
                if (event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') return;
                if (event === 'SIGNED_OUT') {
                    this.currentUser = null;
                    if (typeof window.updateNavbarAvatar === 'function') window.updateNavbarAvatar();
                    if (typeof window.auth?.showLoginModal === 'function') window.auth.showLoginModal();
                }
            });
        }

        const { data: { session } } = await this._sb.auth.getSession();
        if (session?.user) {
            await this._loadProfile(session.user);
        }
        if (!this.currentUser) {
            this.currentUser = null;
        }

        this.isInitialized = true;
        this.updateUIVisibility();
        if (typeof window.updateNavbarAvatar === 'function') window.updateNavbarAvatar();
        window.dispatchEvent(new CustomEvent('auth-ready'));

        window.addEventListener('pagehide', () => this.flushSettingsImmediately());
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') this.flushSettingsImmediately();
        });
    },

    _applyUserData(favData, wlData, wpData) {
        if (!this.currentUser) return;
        this.currentUser.favorites = (favData || []).map(f => ({
            id: f.media_id,
            type: f.media_type,
            title: f.title || null,
            poster_path: f.poster_path || null,
            dateAdded: new Date(f.date_added).getTime()
        }));
        this.currentUser.watchLater = (wlData || []).map(w => ({
            id: w.media_id,
            type: w.media_type,
            title: w.title || null,
            poster_path: w.poster_path || null,
            dateAdded: new Date(w.date_added).getTime()
        }));
        const wp = {};
        (wpData || []).forEach(p => {
            const key = p.season != null ? `${p.media_id}-${p.season}-${p.episode}` : p.media_id;
            wp[key] = {
                id: p.media_id,
                type: p.media_type,
                title: p.title,
                poster_path: p.poster_path,
                season: p.season,
                episode: p.episode,
                progress: p.progress_seconds,
                duration: p.duration_seconds,
                last_updated: new Date(p.last_updated).getTime()
            };
        });
        this.currentUser.watchProgress = wp;
    },

    _fetchUserLists(uid) {
        const favCacheKey = getSupabaseCacheKey('favorites', uid);
        const wlCacheKey = getSupabaseCacheKey('watch_later', uid);
        const wpCacheKey = getSupabaseCacheKey('watch_progress', uid);
        const cachedFav = getFromSupabaseCache(favCacheKey);
        const cachedWl = getFromSupabaseCache(wlCacheKey);
        const cachedWp = getFromSupabaseCache(wpCacheKey);

        return Promise.all([
            cachedFav
                ? Promise.resolve({ data: cachedFav })
                : this._sb.from('favorites').select('media_id,media_type,date_added').eq('user_id', uid).order('date_added', { ascending: false }).limit(200).then(r => { if (r.data) setToSupabaseCache(favCacheKey, r.data); return r; }),
            cachedWl
                ? Promise.resolve({ data: cachedWl })
                : this._sb.from('watch_later').select('media_id,media_type,date_added').eq('user_id', uid).order('date_added', { ascending: false }).limit(200).then(r => { if (r.data) setToSupabaseCache(wlCacheKey, r.data); return r; }),
            cachedWp
                ? Promise.resolve({ data: cachedWp })
                : this._sb.from('watch_progress').select('media_id,media_type,title,poster_path,season,episode,progress_seconds,duration_seconds,last_updated').eq('user_id', uid).order('last_updated', { ascending: false }).limit(100).then(r => { if (r.data) setToSupabaseCache(wpCacheKey, r.data); return r; })
        ]);
    },

    async _loadProfile(sbUser) {
        try {
            const uid = sbUser.id;
            const cacheKey = getSupabaseCacheKey('profiles', uid);
            const cachedProfile = getFromSupabaseCache(cacheKey);

            const profilePromise = cachedProfile
                ? Promise.resolve({ data: cachedProfile, error: null })
                : this._sb
                    .from('profiles')
                    .select('username,avatar_url,role,settings')
                    .eq('id', uid)
                    .single()
                    .then(r => { if (!r.error && r.data) setToSupabaseCache(cacheKey, r.data); return r; });

            const [profileRes, listRes] = await Promise.all([
                profilePromise,
                this._fetchUserLists(uid).catch(() => [{ data: [] }, { data: [] }, { data: [] }])
            ]);

            if (profileRes.error || !profileRes.data) throw profileRes.error || new Error('Profile missing');
            const data = profileRes.data;

            let localFallbackSettings = {};
            try {
                const raw = localStorage.getItem('vyla_settings');
                if (raw) localFallbackSettings = JSON.parse(raw);
            } catch (e) { }

            this.currentUser = {
                id: uid,
                email: sbUser.email,
                username: data.username,
                avatar_url: data.avatar_url,
                role: data.role || 'user',
                settings: { ...DEFAULT_SETTINGS, ...localFallbackSettings, ...(data.settings || {}) },
                isGuest: false,
                favorites: [],
                watchLater: [],
                watchProgress: {}
            };
            try {
                localStorage.setItem('vyla_settings', JSON.stringify(this.currentUser.settings));
            } catch (e) { }
            this._applyUserData(listRes[0]?.data, listRes[1]?.data, listRes[2]?.data);
        } catch (e) {
            this.currentUser = null;
        }
    },

    async _loadUserData() {
        if (!this.currentUser || this.isGuest()) return;
        try {
            const [favRes, wlRes, wpRes] = await this._fetchUserLists(this.currentUser.id);
            this._applyUserData(favRes?.data, wlRes?.data, wpRes?.data);
        } catch (e) {
        }
    },

    async toggleFavorite(item) {
        if (!this.currentUser) return;

        const exists = this.currentUser.favorites.find(f => f.type === item.type && String(f.id) === String(item.id));

        if (exists) {
            this.currentUser.favorites = this.currentUser.favorites.filter(f => f !== exists);
            if (!this.isGuest()) {
                try {
                    await this._sb.from('favorites').delete()
                        .eq('user_id', this.currentUser.id)
                        .eq('media_id', exists.id)
                        .eq('media_type', exists.type);
                    this._syncListCache('favorites');
                } catch (e) { }
            }
        } else {
            const entry = {
                id: String(item.id),
                type: item.type,
                title: item.title || null,
                poster_path: item.poster_path || null,
                backdrop_path: item.backdrop_path || null,
                release_date: item.release_date || null,
                dateAdded: Date.now()
            };
            this.currentUser.favorites.push(entry);
            if (!this.isGuest()) {
                try {
                    const { error } = await this._sb.from('favorites').upsert({
                        user_id: this.currentUser.id,
                        media_id: entry.id,
                        media_type: entry.type,
                        date_added: new Date(entry.dateAdded).toISOString()
                    }, { onConflict: 'user_id,media_id,media_type' });
                    if (error) {
                        this.currentUser.favorites = this.currentUser.favorites.filter(f => f !== entry);
                        if (typeof window.showNotification === 'function') window.showNotification(`Failed to save "${entry.title}" to favorites.`, 'error');
                    } else {
                        this._syncListCache('favorites');
                    }
                } catch (e) {
                    this.currentUser.favorites = this.currentUser.favorites.filter(f => f !== entry);
                    if (typeof window.showNotification === 'function') window.showNotification(`Failed to save "${entry.title}" to favorites.`, 'error');
                }
            }
        }
        if (this.isGuest()) this._persistGuestData();
    },

    _loadGuest() {
        let guestId = localStorage.getItem('vyla_guest_id');
        if (!guestId) {
            const rand = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
                ? crypto.randomUUID()
                : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
            guestId = 'guest_' + rand;
            localStorage.setItem('vyla_guest_id', guestId);
        }
        let guestSettings = {};
        try {
            const raw = localStorage.getItem('vyla_settings');
            if (raw) guestSettings = JSON.parse(raw);
        } catch (e) { }
        let guestData = { favorites: [], watchLater: [], watchProgress: {} };
        try {
            const raw = localStorage.getItem('vyla_guest_data');
            if (raw) guestData = { ...guestData, ...JSON.parse(raw) };
        } catch (e) { }
        this.currentUser = {
            id: guestId,
            username: 'Guest',
            isGuest: true,
            settings: { ...DEFAULT_SETTINGS, ...guestSettings },
            favorites: guestData.favorites,
            watchLater: guestData.watchLater,
            watchProgress: guestData.watchProgress
        };
    },

    _persistGuestSettings() {
        try {
            localStorage.setItem('vyla_settings', JSON.stringify(this.currentUser.settings));
        } catch (e) { }
    },

    _persistGuestData() {
        try {
            localStorage.setItem('vyla_guest_data', JSON.stringify({
                favorites: this.currentUser.favorites,
                watchLater: this.currentUser.watchLater,
                watchProgress: this.currentUser.watchProgress
            }));
        } catch (e) { }
    },

    async signup(username, password) {
        if (this.isSubmitting) return;
        this.isSubmitting = true;
        try {
            if (!this._sb) {
                const sb = window.getSupabaseClient();
                if (!sb) throw new Error('Supabase not initialized.');
                this._sb = sb;
            }
            const usernameClean = username.trim();
            if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(usernameClean)) {
                throw new Error('Username must be 3-24 characters (letters, numbers, _, ., -).');
            }
            if (typeof password !== 'string' || password.length < 6) {
                throw new Error('Password must be at least 6 characters long.');
            }
            const usernameLower = usernameClean.toLowerCase();
            const email = `${usernameLower}@vyla.cc`;

            const { data: available, error: availErr } = await this._sb
                .rpc('is_username_available', { check_username: usernameLower });
            if (availErr) throw availErr;
            if (!available) throw new Error('That username is already taken.');

            const { data: signUpData, error: signUpErr } = await this._sb.auth.signUp({
                email, password
            });
            if (signUpErr) throw signUpErr;
            const sbUser = signUpData.user;

            if (!signUpData.session) {
                throw new Error('Account created but not signed in — email confirmation may be required in Supabase settings. Contact support.');
            }

            const { error: insertErr } = await this._sb.from('profiles').insert({
                id: sbUser.id,
                username: usernameClean,
                username_lower: usernameLower,
                settings: {}
            });
            if (insertErr) {
                if (insertErr.code === '23505') throw new Error('That username is already taken.');
                throw insertErr;
            }

            await this._loadProfile(sbUser);
            showNotification('Account created! Enjoy!', 'success');
            await this.handleLoginSuccess();
        } catch (e) {
            throw new Error(e.message || 'Signup failed.');
        } finally {
            if (typeof turnstile !== 'undefined' && this.turnstileWidgetId) {
                try { turnstile.reset(this.turnstileWidgetId); } catch (e) { }
            }
            this.turnstileToken = null;
            this.isSubmitting = false;
        }
    },

    async login(emailOrUsername, password) {
        if (!this._sb) throw new Error('Supabase not initialized.');
        if (this.isSubmitting) {
            return;
        }
        this.isSubmitting = true;
        const identifier = emailOrUsername.trim();
        const email = identifier.includes('@') ? identifier : `${identifier.toLowerCase()}@vyla.cc`;

        try {
            const { data, error } = await this._sb.auth.signInWithPassword({ email, password });
            if (error) throw error;
            await this._loadProfile(data.user);
            await this.handleLoginSuccess();
        } catch (e) {
            this.currentUser = null;
            const friendly = /invalid.*credential|invalid.*login/i.test(e.message || '')
                ? 'Invalid username or password.'
                : e.message;
            throw new Error(friendly);
        } finally {
            this.isSubmitting = false;
        }
    },

    async continueAsGuest() {
        throw new Error('Guest access is disabled. Please sign in or create an account.');
    },

    async logout() {
        this.flushSettingsImmediately();
        if (this._sb) await this._sb.auth.signOut();
        if (this.currentUser && this.currentUser.id) {
            clearUserSupabaseCache(this.currentUser.id);
        }
        this.currentUser = null;
        this.updateUIVisibility();
        if (typeof window.updateNavbarAvatar === 'function') window.updateNavbarAvatar();
        if (typeof applyUserSettings === 'function') applyUserSettings();
        window.dispatchEvent(new CustomEvent('user-lists-updated'));
        if (typeof window.auth?.showLoginModal === 'function') window.auth.showLoginModal();
    },

    showCustomConfirm({
        title = 'Are you sure?',
        message = 'This action cannot be undone.',
        okText = 'OK',
        cancelText = 'Cancel',
        isDestructive = false
    }) {
        return new Promise((resolve, reject) => {
            if (!this.confirmOverlay || !this.confirmTitleEl || !this.confirmMessageEl || !this.confirmOkBtn || !this.confirmCancelBtn) {
                const errorMsg = "Custom confirm modal elements were not found during initialization.";
                reject(new Error(errorMsg));
                return;
            }

            this.confirmTitleEl.textContent = title;
            this.confirmMessageEl.textContent = message;
            this.confirmOkBtn.textContent = okText;
            this.confirmCancelBtn.textContent = cancelText;
            this.confirmOkBtn.classList.toggle('destructive', isDestructive);

            this.confirmCancelBtn.style.display = cancelText === null || cancelText === undefined ? 'none' : '';

            const cleanup = (result) => {
                this.confirmOverlay.classList.remove('visible');
                const newOkBtn = this.confirmOkBtn.cloneNode(true);
                this.confirmOkBtn.parentNode.replaceChild(newOkBtn, this.confirmOkBtn);
                this.confirmOkBtn = newOkBtn;

                const newCancelBtn = this.confirmCancelBtn.cloneNode(true);
                this.confirmCancelBtn.parentNode.replaceChild(newCancelBtn, this.confirmCancelBtn);
                this.confirmCancelBtn = newCancelBtn;

                resolve(result);
            };

            const handleOk = () => cleanup(true);
            const handleCancel = () => cleanup(false);

            this.confirmOkBtn.addEventListener('click', handleOk, { once: true });
            this.confirmCancelBtn.addEventListener('click', handleCancel, { once: true });

            this.confirmOverlay.classList.add('visible');
        });
    },

    async updateProfile(username, avatar_url) {
        if (!this.currentUser || this.isGuest()) throw new Error('You must be logged in to update your profile.');
        if (!this._sb) throw new Error('Supabase not initialized.');
        const updates = {};
        if (typeof username === 'string' && username.trim() && username.trim() !== this.currentUser.username) {
            const usernameClean = username.trim();
            const usernameLower = usernameClean.toLowerCase();
            if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(usernameClean)) {
                throw new Error('Username must be 3-24 characters (letters, numbers, _, ., -).');
            }
            const { data: available, error: availErr } = await this._sb
                .rpc('is_username_available', { check_username: usernameLower });
            if (availErr) throw availErr;
            if (!available) throw new Error('That username is already taken.');
            updates.username = usernameClean;
            updates.username_lower = usernameLower;
        }
        if (typeof avatar_url === 'string' && avatar_url && avatar_url !== this.currentUser.avatar_url) {
            if (avatar_url.length > 65000) {
                throw new Error('Avatar image is too large. Please choose a smaller image.');
            }
            updates.avatar_url = avatar_url;
        }
        if (Object.keys(updates).length === 0) {
            return;
        }
        try {
            const { error } = await this._sb
                .from('profiles')
                .update(updates)
                .eq('id', this.currentUser.id);
            if (error) {
                throw error;
            }
            if (updates.username) this.currentUser.username = updates.username;
            if (updates.avatar_url) this.currentUser.avatar_url = updates.avatar_url;
            if (typeof window.updateNavbarAvatar === 'function') window.updateNavbarAvatar();
            this._syncProfileCache();
        } catch (e) {
            throw new Error(e.message || 'Failed to update profile.');
        }
    },

    async toggleWatchLater(item) {
        if (!this.currentUser) return;
        const exists = this.currentUser.watchLater.find(w => w.id === String(item.id) && w.type === item.type);
        if (exists) {
            this.currentUser.watchLater = this.currentUser.watchLater.filter(w => !(w.id === String(item.id) && w.type === item.type));
            if (!this.isGuest()) {
                try {
                    await this._sb.from('watch_later').delete()
                        .eq('user_id', this.currentUser.id)
                        .eq('media_id', String(item.id))
                        .eq('media_type', item.type);
                    this._syncListCache('watch_later');
                } catch (e) { }
            }
        } else {
            const entry = { id: String(item.id), type: item.type, title: item.title, poster_path: item.poster_path, backdrop_path: item.backdrop_path || null, release_date: item.release_date || null, dateAdded: Date.now() };
            this.currentUser.watchLater.push(entry);
            if (!this.isGuest()) {
                try {
                    const { error } = await this._sb.from('watch_later').upsert({
                        user_id: this.currentUser.id,
                        media_id: entry.id,
                        media_type: entry.type,
                        date_added: new Date(entry.dateAdded).toISOString()
                    }, { onConflict: 'user_id,media_id,media_type' });
                    if (error) {
                        this.currentUser.watchLater = this.currentUser.watchLater.filter(w => !(w.id === entry.id && w.type === entry.type));
                        if (typeof window.showNotification === 'function') window.showNotification(`Failed to save "${entry.title}" to Watch Later.`, 'error');
                    } else {
                        this._syncListCache('watch_later');
                    }
                } catch (e) {
                    this.currentUser.watchLater = this.currentUser.watchLater.filter(w => !(w.id === entry.id && w.type === entry.type));
                    if (typeof window.showNotification === 'function') window.showNotification(`Failed to save "${entry.title}" to Watch Later.`, 'error');
                }
            }
        }
        if (this.isGuest()) this._persistGuestData();
    },

    async updateWatchProgress(item, progressSeconds, durationSeconds) {
        if (!this.currentUser) return;
        const normalizedItem = typeof item === 'object' && item !== null
            ? item
            : (this.currentUser.watchProgress?.[item] || { id: String(item) });

        const mediaId = String(normalizedItem.id || item);
        const mediaType = normalizedItem.type || normalizedItem.media_type || (normalizedItem.season != null ? "tv" : "movie");
        if (!mediaId || mediaId === "undefined" || mediaId === "null" || !mediaType) return;

        const season = normalizedItem.season ?? null;
        const episode = normalizedItem.episode ?? null;
        const key = season != null ? `${mediaId}-${season}-${episode}` : mediaId;

        this.currentUser.watchProgress[key] = {
            id: mediaId,
            type: mediaType,
            title: normalizedItem.title || "Untitled",
            poster_path: normalizedItem.poster_path || null,
            backdrop_path: normalizedItem.backdrop_path || null,
            release_date: normalizedItem.release_date || null,
            season: season,
            episode: episode,
            progress: progressSeconds || 0,
            duration: durationSeconds || 0,
            last_updated: Date.now()
        };

        if (this.isGuest()) {
            this._persistGuestData();
            window.dispatchEvent(new CustomEvent("user-lists-updated"));
            return true;
        }

        window.dispatchEvent(new CustomEvent("user-lists-updated"));

        const userId = this.currentUser.id;
        const payload = {
            user_id: userId,
            media_id: mediaId,
            media_type: mediaType,
            season,
            episode,
            title: normalizedItem.title || null,
            poster_path: normalizedItem.poster_path || null,
            progress_seconds: progressSeconds || 0,
            duration_seconds: durationSeconds || 0,
            last_updated: new Date().toISOString()
        };

        try {
            if (!this._sb) throw new Error('Supabase is not initialized.');
            let updateQuery = this._sb
                .from('watch_progress')
                .update({
                    title: payload.title,
                    poster_path: payload.poster_path,
                    progress_seconds: payload.progress_seconds,
                    duration_seconds: payload.duration_seconds,
                    last_updated: payload.last_updated
                })
                .eq('user_id', userId)
                .eq('media_id', mediaId)
                .eq('media_type', mediaType);
            if (season == null && episode == null) {
                updateQuery = updateQuery.is('season', null).is('episode', null);
            } else {
                updateQuery = updateQuery.eq('season', season).eq('episode', episode);
            }
            const { data: updatedRows, error: updateError } = await updateQuery.select('media_id');
            if (updateError) throw updateError;
            if (!updatedRows || updatedRows.length === 0) {
                const { error: insertError } = await this._sb.from('watch_progress').insert(payload);
                if (insertError) throw insertError;
            }

            if (this.currentUser?.id === userId) this._syncListCache('watch_progress');
            return true;
        } catch (error) {
            console.error('Could not save watch progress to the account.', error);
            if (typeof window.showNotification === 'function') {
                window.showNotification('Could not sync watch progress to your account. Please try again.', 'error');
            }
            return false;
        }
    },

    async clearAllWatchProgress() {
        if (!this.currentUser) return;
        this.currentUser.watchProgress = {};
        if (this.isGuest()) {
            this._persistGuestData();
            return;
        }
        try {
            await this._sb.from('watch_progress').delete()
                .eq('user_id', this.currentUser.id);
            this._syncListCache('watch_progress');
        } catch (e) {
        }
    },

    async removeWatchProgressItem(mediaId) {
        if (!this.currentUser) return;
        const stringId = String(mediaId);
        Object.keys(this.currentUser.watchProgress || {}).forEach(k => {
            if (k === stringId || k.startsWith(`${stringId}-`)) {
                delete this.currentUser.watchProgress[k];
            }
        });
        if (this.isGuest()) {
            this._persistGuestData();
            window.dispatchEvent(new CustomEvent("user-lists-updated"));
            return;
        }
        try {
            await this._sb.from('watch_progress').delete()
                .eq('user_id', this.currentUser.id)
                .eq('media_id', stringId);
            this._syncListCache('watch_progress');
        } catch (e) { }
        window.dispatchEvent(new CustomEvent("user-lists-updated"));
    },

    updateUIVisibility() {
        const guest = this.isGuest();
        document.body.classList.toggle('is-guest', guest);
        document.body.classList.toggle('is-authenticated', !guest);
        const loginBtn = document.getElementById('login-signup-btn'),
            logoutBtn = document.getElementById('logout-btn'),
            loginBtnDesktop = document.getElementById('login-signup-btn-desktop'),
            logoutBtnDesktop = document.getElementById('logout-btn-desktop');
        if (loginBtn) loginBtn.classList.toggle('hidden', !guest);
        if (logoutBtn) logoutBtn.classList.toggle('hidden', guest);
        if (loginBtnDesktop) loginBtnDesktop.classList.toggle('hidden', !guest);
        if (logoutBtnDesktop) logoutBtnDesktop.classList.toggle('hidden', guest);
    },

    async handleLoginSuccess() {
        this.updateUIVisibility();
        if (typeof window.updateNavbarAvatar === 'function') window.updateNavbarAvatar();
        if (typeof renderHistoryRow === 'function') renderHistoryRow();
        if (typeof renderFavoritesRow === 'function') renderFavoritesRow();
        if (typeof renderWatchLaterRow === 'function') renderWatchLaterRow();
        if (typeof applyUserSettings === 'function') {
            applyUserSettings();
        }
        if (typeof this.hideLoginModal === 'function') {
            this.hideLoginModal();
        }
        if (typeof startApp === 'function') {
            await startApp();
        }
    }
};

window.auth = auth;