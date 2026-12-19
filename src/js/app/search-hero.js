let easterEggs = {
    audios: {},
    images: {}
};
let easterEggsLoaded = false;

let currentlyPlayingAudio = null;
let lastPlayedEasterEgg = null;
let easterEggCooldown = false;
let currentImageTimeout = null;

async function loadEasterEggs() {
    if (easterEggsLoaded) return;

    try {
        const response = await fetch('/database/easter_eggs.json');
        if (response.ok) {
            const data = await response.json();
            easterEggs = {
                audios: data.easter_eggs?.audios || {},
                images: data.easter_eggs?.images || {}
            };
            easterEggsLoaded = true;
        } else {
            easterEggs = { audios: {}, images: {} };
            easterEggsLoaded = true;
        }
    } catch (error) {
        easterEggs = { audios: {}, images: {} };
        easterEggsLoaded = true;
    }
}

function showEasterEggImage(imageFile) {
    if (currentImageTimeout) clearTimeout(currentImageTimeout);
    document.querySelectorAll('.easter-egg-image').forEach(el => el.remove());

    const img = document.createElement('img');
    img.src = `/assets/images/easter_eggs/${imageFile}.png`;
    img.alt = 'Easter Egg';
    img.className = 'easter-egg-image';
    img.style.cssText = 'position:fixed!important;bottom:0!important;left:50%!important;transform:translateX(-50%) translateY(100%) scale(0.9);width:min(340px, 75vw)!important;height:auto!important;z-index:2800!important;pointer-events:none!important;opacity:0;transition:transform 0.6s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.4s ease;display:block!important;';

    document.body.appendChild(img);

    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            img.style.opacity = '1';
            img.style.transform = 'translateX(-50%) translateY(0%) scale(1)';
        });
    });

    currentImageTimeout = setTimeout(() => {
        img.style.opacity = '0';
        img.style.transform = 'translateX(-50%) translateY(100%) scale(0.9)';
        setTimeout(() => {
            img.remove();
            currentImageTimeout = null;
        }, 600);
    }, 3200);
}

function triggerEasterEgg(term) {
    if (!term) return false;
    const normalized = term.toLowerCase().trim();

    if (!easterEggsLoaded) {
        loadEasterEggs().then(() => triggerEasterEgg(term));
        return false;
    }

    if (easterEggCooldown && normalized === lastPlayedEasterEgg) return false;

    const matchKey = (obj) => Object.keys(obj || {}).find(k => normalized === k.toLowerCase() || normalized.split(/\s+/).includes(k.toLowerCase()));
    const audioKey = matchKey(easterEggs.audios);
    const imageKey = matchKey(easterEggs.images);

    let triggered = false;

    if (audioKey) {
        if (currentlyPlayingAudio) {
            currentlyPlayingAudio.pause();
            currentlyPlayingAudio.currentTime = 0;
        }
        const audio = new Audio(`/assets/audios/easter_eggs/${easterEggs.audios[audioKey]}.mp3`);
        audio.volume = 0.5;
        audio.play().catch(() => { });
        currentlyPlayingAudio = audio;
        triggered = true;
        audio.onended = () => { currentlyPlayingAudio = null; };
    }

    if (imageKey) {
        showEasterEggImage(easterEggs.images[imageKey]);
        triggered = true;
    }

    if (triggered) {
        lastPlayedEasterEgg = normalized;
        easterEggCooldown = true;
        setTimeout(() => {
            easterEggCooldown = false;
            lastPlayedEasterEgg = null;
        }, 5000);
        return true;
    }

    return false;
}

window.playEasterEggAudio = triggerEasterEgg;
window.triggerEasterEgg = triggerEasterEgg;

const SEARCH_PROMPTS = [
    "What would you like to watch?",
    "Find your next favorite...",
    "What are you in the mood for?",
    "Discover something unforgettable.",
    "What's streaming tonight?",
    "Uncover your next obsession.",
    "Explore the Ascida library.",
    "Looking for a hidden gem?"
];

const SearchPageController = {
    mode: "titles",
    initialized: false,
    token: 0,
    controller: null,
    debounceTimer: null,
    activeBgLayer: "a",
    currentBgUrl: "",
    bgReqId: 0,

    init() {
        if (this.initialized) return;
        this.initialized = true;

        this.section = document.getElementById("search-page");
        this.heading = document.getElementById("search-page-heading");
        this.input = document.getElementById("search-page-input");
        this.clearBtn = document.getElementById("search-page-clear");
        this.aiHint = document.getElementById("search-ai-enter-hint");
        this.pills = document.getElementById("search-mode-pills");
        this.status = document.getElementById("search-page-status");
        this.grid = document.getElementById("search-page-grid");
        this.layerA = document.getElementById("search-bg-layer-a");
        this.layerB = document.getElementById("search-bg-layer-b");

        if (!this.section || !this.input) return;

        this.input.addEventListener("input", () => {
            const val = this.input.value.trim();
            if (val) triggerEasterEgg(val);
            if (this.clearBtn) this.clearBtn.classList.toggle("hidden", !val);
            this.syncUrl(val);
            clearTimeout(this.debounceTimer);
            this.debounceTimer = setTimeout(() => {
                if (this.mode === "people") this.searchPeople(val);
                else this.searchTitles(val);
            }, 300);
        });

        this.input.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                clearTimeout(this.debounceTimer);
                const val = this.input.value.trim();
                if (!val) return;
                triggerEasterEgg(val);
                if (this.mode === "ai") this.searchAI(val);
                else if (this.mode === "people") this.searchPeople(val);
                else this.searchTitles(val);
            }
        });

        this.clearBtn?.addEventListener("click", () => {
            this.input.value = "";
            this.clearBtn.classList.add("hidden");
            this.syncUrl("");
            this.input.focus();
            if (this.mode === "people") this.searchPeople("");
            else this.searchTitles("");
        });

        this.pills?.addEventListener("click", (e) => {
            const pill = e.target.closest(".search-mode-pill[data-mode]");
            if (!pill) return;
            this.setMode(pill.dataset.mode);
        });

        const handleCardEnter = (e) => {
            const card = e.target.closest(".content-card[data-bg]");
            if (!card || card === this._lastHoveredCard) return;
            this._lastHoveredCard = card;
            if (card.dataset.bg) {
                this.setAmbientBg(card.dataset.bg);
            }
        };

        if (this.grid) {
            this.grid.addEventListener("mouseover", handleCardEnter);
            this.grid.addEventListener("mouseleave", () => {
                this._lastHoveredCard = null;
            });
        }
    },

    syncUrl(query) {
        if (!document.body.classList.contains("search-route-active")) return;
        const url = new URL(window.location.href);
        url.pathname = "/search";
        if (query) url.searchParams.set("q", query);
        else url.searchParams.delete("q");
        if (this.mode !== "titles") url.searchParams.set("mode", this.mode);
        else url.searchParams.delete("mode");
        history.replaceState({ page: "search" }, "", url.toString());
    },

    setAmbientBg(url) {
        if (!url || url === this.currentBgUrl || !this.layerA || !this.layerB) return;
        const reqId = ++this.bgReqId;
        const img = new Image();
        img.onload = () => {
            if (reqId !== this.bgReqId) return;
            this.currentBgUrl = url;
            const incoming = this.activeBgLayer === "a" ? this.layerB : this.layerA;
            const outgoing = this.activeBgLayer === "a" ? this.layerA : this.layerB;
            incoming.style.backgroundImage = `url('${url}')`;
            requestAnimationFrame(() => {
                incoming.classList.add("visible");
                outgoing.classList.remove("visible");
                this.activeBgLayer = this.activeBgLayer === "a" ? "b" : "a";
                if (typeof window.requestGlassAdaptiveContrast === "function") {
                    window.requestGlassAdaptiveContrast();
                }
            });
        };
        img.src = url;
    },

    clearAmbientBg() {
        this.bgReqId++;
        this.currentBgUrl = "";
        this.layerA?.classList.remove("visible");
        this.layerB?.classList.remove("visible");
    },

    setMode(mode, skipFetch = false) {
        if (!["titles", "people", "ai"].includes(mode)) mode = "titles";
        this.mode = mode;
        this.pills?.querySelectorAll(".search-mode-pill").forEach(btn => {
            const active = btn.dataset.mode === mode;
            btn.classList.toggle("active", active);
            btn.setAttribute("aria-selected", active ? "true" : "false");
        });

        if (this.input) {
            if (mode === "people") this.input.placeholder = "Search actors, directors, cast...";
            else if (mode === "ai") this.input.placeholder = "Describe a vibe, plot, or mood and press Enter...";
            else this.input.placeholder = "Search movies and TV shows...";
        }

        if (this.aiHint) {
            this.aiHint.classList.toggle("hidden", mode !== "ai");
        }

        const q = this.input ? this.input.value.trim() : "";
        this.syncUrl(q);
        if (skipFetch) return;

        if (mode === "people") this.searchPeople(q);
        else this.searchTitles(q);
    },

    open(initialQuery = "", initialMode = "titles", pushHistory = true) {
        this.init();
        if (!this.section) return;

        if (document.getElementById("settings-overlay")?.classList.contains("active") && window.settingsManager) {
            window.settingsManager.close({ fromHistory: true });
        }

        document.getElementById("home-page")?.classList.remove("active");
        this.section.classList.add("active");
        document.body.classList.add("search-route-active");

        document.querySelectorAll(".island-btn[data-tab]").forEach(b => b.classList.remove("active"));
        document.getElementById("navbarSearchToggle")?.classList.add("active");

        if (window.homePageCarousel && typeof window.homePageCarousel.pause === "function") {
            window.homePageCarousel.pause();
        }

        if (this.heading) {
            this.heading.textContent = SEARCH_PROMPTS[Math.floor(Math.random() * SEARCH_PROMPTS.length)];
        }

        if (pushHistory && !window.location.pathname.startsWith("/search")) {
            const url = new URL(window.location.href);
            url.pathname = "/search";
            if (initialQuery) url.searchParams.set("q", initialQuery);
            else url.searchParams.delete("q");
            history.pushState({ page: "search" }, "", url.toString());
        }

        window.scrollTo(0, 0);

        if (this.input) {
            if (initialQuery !== undefined && initialQuery !== null) {
                this.input.value = initialQuery;
            }
            const val = this.input.value.trim();
            if (this.clearBtn) this.clearBtn.classList.toggle("hidden", !val);
            this.setMode(initialMode || this.mode || "titles", false);
            setTimeout(() => this.input?.focus(), 60);
        }
    },

    close(updateHistory = true) {
        if (!this.section) return;
        clearTimeout(this.debounceTimer);
        if (this.controller) {
            this.controller.abort();
            this.controller = null;
        }
        this._lastHoveredCard = null;
        this.section.classList.remove("active");
        document.getElementById("home-page")?.classList.add("active");
        document.body.classList.remove("search-route-active");
        document.getElementById("navbarSearchToggle")?.classList.remove("active");

        if (updateHistory && window.location.pathname.startsWith("/search")) {
            const url = new URL(window.location.href);
            url.pathname = "/";
            url.searchParams.delete("q");
            url.searchParams.delete("mode");
            history.pushState({ page: "home" }, "", url.toString());
        }

        if (window.homePageCarousel && typeof window.homePageCarousel.resume === "function" && !window.homePageCarousel.disabled) {
            window.homePageCarousel.resume();
        }
    },

    showStatus(text) {
        if (!this.status) return;
        if (!text) {
            this.status.textContent = "";
            this.status.classList.add("hidden");
            return;
        }
        this.status.textContent = text;
        this.status.classList.remove("hidden");
    },

    buildSearchMediaCard(item) {
        const card = createContentCard(item);
        if (!card) return null;
        const bgPath = item.backdrop_path || item.poster_path;
        if (bgPath) {
            card.dataset.bg = getImagePath(bgPath, "g") || "";
        }
        return card;
    },

    buildPersonCard(person) {
        if (!person || !person.id || !person.profile_path) return null;
        const card = document.createElement("div");
        card.className = "content-card person-card";
        card.setAttribute("tabindex", "0");
        card.setAttribute("role", "button");
        card.setAttribute("aria-label", person.name || "Person");
        const imgUrl = getImagePath(person.profile_path, "m") || getImagePath(person.profile_path, "s");
        const bgUrl = getImagePath(person.profile_path, "g") || imgUrl;
        card.dataset.id = String(person.id);
        card.dataset.type = "person";
        card.dataset.bg = bgUrl || "";
        card.innerHTML = `
            <a class="card-link" href="/search?type=person&id=${person.id}" tabindex="-1" aria-label="${escapeHTML(person.name || "")}">
                <div class="card-poster-wrapper">
                    <img class="content-card-poster portrait"
                         src="${escapeHTML(imgUrl || "")}"
                         alt="${escapeHTML(person.name || "")}"
                         width="200" height="300"
                         loading="lazy"
                         decoding="async">
                </div>
            </a>
        `;
        card.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (typeof window.openPersonOverlay === "function") {
                window.openPersonOverlay(person.id);
            }
        });
        return card;
    },

    async searchTitles(query) {
        const currentToken = ++this.token;
        if (this.controller) this.controller.abort();
        this.controller = new AbortController();

        this.grid?.classList.remove("hidden");
        this.showStatus("");
        renderSkeletonGrid(this.grid, 12);

        try {
            const endpoint = query ? "/search/multi" : "/trending/all/day";
            const params = query
                ? { query, page: 1, include_adult: false, language: "en-US" }
                : { page: 1 };

            const data = await fetchFromTMDB(endpoint, params, { signal: this.controller.signal });
            if (currentToken !== this.token) return;

            const items = (data?.results || []).filter(item => {
                if (!item || !item.id || item.media_type === "person") return false;
                if (!item.poster_path && !item.backdrop_path) return false;
                const type = determineContentType(item);
                if (typeof globalDMCAList !== "undefined" && globalDMCAList) {
                    if (globalDMCAList.some(b => String(b.id) === String(item.id) && b.type === type)) return false;
                }
                return true;
            });

            this.grid.innerHTML = "";
            if (!items.length) {
                this.clearAmbientBg();
                this.showStatus(query ? `No titles found for "${query}".` : "No trending titles available.");
                return;
            }

            const frag = document.createDocumentFragment();
            let firstBg = "";
            items.forEach(item => {
                const card = this.buildSearchMediaCard(item);
                if (card) {
                    if (!firstBg && card.dataset.bg) firstBg = card.dataset.bg;
                    frag.appendChild(card);
                }
            });
            this.grid.appendChild(frag);
            if (firstBg) {
                this.setAmbientBg(firstBg);
            }
        } catch (err) {
            if (currentToken !== this.token) return;
            this.grid.innerHTML = "";
            this.showStatus("Could not load search results.");
        }
    },

    async searchPeople(query) {
        const currentToken = ++this.token;
        if (this.controller) this.controller.abort();
        this.controller = new AbortController();

        this.grid?.classList.remove("hidden");
        this.showStatus("");
        renderSkeletonGrid(this.grid, 12);

        try {
            const endpoint = query ? "/search/person" : "/trending/person/week";
            const params = query
                ? { query, page: 1, include_adult: false, language: "en-US" }
                : { page: 1 };

            const data = await fetchFromTMDB(endpoint, params, { signal: this.controller.signal });
            if (currentToken !== this.token) return;

            const people = (data?.results || []).filter(p => p && p.id && p.profile_path);

            this.grid.innerHTML = "";
            if (!people.length) {
                this.clearAmbientBg();
                this.showStatus(query ? `No people found for "${query}".` : "No trending people available.");
                return;
            }

            const frag = document.createDocumentFragment();
            let firstBg = "";
            people.forEach(person => {
                const card = this.buildPersonCard(person);
                if (card) {
                    if (!firstBg && card.dataset.bg) firstBg = card.dataset.bg;
                    frag.appendChild(card);
                }
            });
            this.grid.appendChild(frag);
            if (firstBg) {
                this.setAmbientBg(firstBg);
            }
        } catch (err) {
            if (currentToken !== this.token) return;
            this.grid.innerHTML = "";
            this.showStatus("Could not load cast results.");
        }
    },

    parseAiTitles(rawText) {
        const cleaned = String(rawText || "")
            .replace(/\[model:[^\]]*\]/gi, "")
            .replace(/```json/gi, "")
            .replace(/```/g, "")
            .trim();

        const startIdx = cleaned.indexOf("[");
        const endIdx = cleaned.lastIndexOf("]");
        if (startIdx !== -1 && endIdx > startIdx) {
            try {
                const parsed = JSON.parse(cleaned.slice(startIdx, endIdx + 1));
                if (Array.isArray(parsed)) {
                    const flat = parsed
                        .map(entry => typeof entry === "string" ? entry : (entry?.title || entry?.name || ""))
                        .map(t => String(t).replace(/\s*\(\d{4}\)\s*$/, "").trim())
                        .filter(Boolean);
                    if (flat.length > 0) return Array.from(new Set(flat)).slice(0, 20);
                }
            } catch (e) { }
        }

        const lines = cleaned
            .split(/\r?\n/)
            .map(line => line.replace(/^(\d+[\.\)]\s*|[-•*]\s*)/, "").replace(/^["']|["']$/g, "").replace(/\s*\(\d{4}\)\s*$/, "").trim())
            .filter(Boolean);
        return Array.from(new Set(lines)).slice(0, 20);
    },

    async searchAI(query) {
        if (!query || aiBusy) return;
        const currentToken = ++this.token;
        if (this.controller) this.controller.abort();
        this.controller = new AbortController();

        aiBusy = true;
        if (this.input) this.input.disabled = true;
        this.grid?.classList.remove("hidden");
        this.showStatus("AI is finding 20 matches...");
        renderSkeletonGrid(this.grid, 20);

        try {
            const prompt = `Return a valid JSON array of exactly 20 distinct real, well-known official movie or TV show titles that best match the user's request. Output ONLY a raw JSON string array like ["Title 1","Title 2"] with no markdown, no code fences, no years, no categories, and no extra text. User query: ${query}`;

            const response = await fetch("https://vexa-ai.pages.dev/query", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: this.controller.signal,
                body: JSON.stringify({ prompt, model: "vexa" })
            });
            const data = await response.json();
            if (currentToken !== this.token) return;

            const titles = this.parseAiTitles(data?.response || "");
            if (!titles.length) {
                this.showStatus("AI could not find matches. Showing regular title results instead.");
                this.searchTitles(query);
                return;
            }

            const resolveTitle = async (titleStr) => {
                try {
                    const res = await fetchFromTMDB("/search/multi", {
                        query: titleStr,
                        page: 1,
                        include_adult: false,
                        language: "en-US"
                    }, { signal: this.controller.signal });
                    const hit = (res?.results || []).find(item => {
                        if (!item || !item.id || item.media_type === "person") return false;
                        if (!item.poster_path && !item.backdrop_path) return false;
                        const type = determineContentType(item);
                        if (typeof globalDMCAList !== "undefined" && globalDMCAList) {
                            if (globalDMCAList.some(b => String(b.id) === String(item.id) && b.type === type)) return false;
                        }
                        return true;
                    });
                    return hit || null;
                } catch {
                    return null;
                }
            };

            const seen = new Set();
            let firstBgSet = false;
            let renderedCount = 0;

            for (let i = 0; i < titles.length; i += 5) {
                if (currentToken !== this.token) return;
                const batch = await Promise.all(titles.slice(i, i + 5).map(resolveTitle));
                if (currentToken !== this.token) return;

                if (i === 0) {
                    this.grid.innerHTML = "";
                    this.showStatus("");
                }

                const frag = document.createDocumentFragment();
                batch.forEach(item => {
                    if (!item) return;
                    const key = `${determineContentType(item)}_${item.id}`;
                    if (seen.has(key)) return;
                    seen.add(key);
                    const card = this.buildSearchMediaCard(item);
                    if (card) {
                        renderedCount++;
                        if (!firstBgSet && card.dataset.bg) {
                            firstBgSet = true;
                            this.setAmbientBg(card.dataset.bg);
                        }
                        frag.appendChild(card);
                    }
                });
                this.grid.appendChild(frag);
            }

            if (renderedCount === 0) {
                this.clearAmbientBg();
                this.showStatus(`No matches found for "${query}".`);
            }
        } catch (err) {
            if (currentToken !== this.token) return;
            this.showStatus("AI Search failed. Showing regular title results instead.");
            this.searchTitles(query);
        } finally {
            aiBusy = false;
            if (this.input) {
                this.input.disabled = false;
                this.input.focus();
            }
        }
    }
};

window.SearchPageController = SearchPageController;
window.openSearchPage = (q, mode, push) => SearchPageController.open(q, mode, push);
window.closeSearchPage = (updateHistory) => SearchPageController.close(updateHistory);
window.handleInlineSearch = (query) => SearchPageController.open(query, "titles", true);

function updateTimeBasedGreeting() {
    const greetingEl = document.getElementById("greeting-text"),
        heroInput = document.getElementById("heroSearchInput"),
        navInput = document.getElementById("navbarInlineSearchInput");
    if (heroInput && navInput && navInput.placeholder) heroInput.placeholder = navInput.placeholder;
    if (!greetingEl) return;
    if (typeof cachedGreeting !== "undefined" && cachedGreeting) {
        greetingEl.innerHTML = cachedGreeting;
        return;
    }
    const hour = new Date().getHours();
    let greetings = [];
    if (hour >= 5 && hour < 12) greetings = ["Good morning.<br>Start your day with a story.", "Rise and shine.<br>What are we watching?", "Morning.<br>Ready for some entertainment?", "Top of the morning.<br>Pick your first watch.", "What would you like to watch<br>this morning?", "New day, new stories.<br>What's your pick?"];
    else if (hour >= 12 && hour < 17) greetings = ["Good afternoon.<br>Time for a break?", "Afternoon.<br>Dive into something new.", "Good afternoon.<br>The screen is yours.", "Midday escape.<br>What's next on the list?", "What would you like to watch<br>this afternoon?", "The day is halfway done.<br>Relax with a movie."];
    else greetings = ["Good evening.<br>Unwind with a favorite.", "Evening.<br>The night is young, watch something.", "Good evening.<br>Perfect time for a movie.", "Night time.<br>Let's find a hidden gem.", "Late night?<br>We have plenty to show you.", "What would you like to watch<br>this evening?", "End the day right.<br>Pick a great story."];
    window.cachedGreeting = greetings[Math.floor(Math.random() * greetings.length)];
    greetingEl.innerHTML = window.cachedGreeting;
}

function initParticles() {
    if (typeof particlesInitialized !== "undefined" && particlesInitialized) return;
    const el = document.getElementById("hero-particles");
    if (!el || el.children.length > 0) return;
    const icons = ["fa-film", "fa-video", "fa-tv"],
        frag = document.createDocumentFragment();
    for (let i = 0; i < 20; i++) {
        const p = document.createElement("i");
        p.className = `fas ${icons[i % icons.length]} particle`;
        const size = 1 + Math.random() * .8,
            left = Math.random() * 100,
            yOffset = Math.random() * 150,
            duration = 15 + Math.random() * 15,
            delay = -Math.random() * 20,
            rotation = (45 + Math.random() * 90) * (Math.random() > .5 ? 1 : -1),
            opacity = .2 + Math.random() * .3,
            blur = Math.random() * .5;
        p.style.setProperty("--p-left", `${left}%`);
        p.style.setProperty("--p-size", `${size}rem`);
        p.style.setProperty("--p-duration", `${duration}s`);
        p.style.setProperty("--p-delay", `${delay}s`);
        p.style.setProperty("--p-rotation", `${rotation}deg`);
        p.style.setProperty("--p-opacity", opacity);
        p.style.setProperty("--p-blur", `${blur}px`);
        p.style.setProperty("--p-y-offset", `${yOffset}px`);
        frag.appendChild(p);
    }
    el.appendChild(frag);
    window.particlesInitialized = !0;
}

function loadMinimalHero() {
    const container = document.getElementById("minimal-hero-container");
    if (!container || !container.classList.contains("active")) return;
    const content = document.getElementById("minimal-hero-content");
    const skeleton = document.getElementById("minimal-hero-skeleton");
    if (skeleton) skeleton.remove();

    updateTimeBasedGreeting();
    initParticles();

    if (content) {
        content.style.display = "flex";
        content.classList.add("active");
        content.style.opacity = "1";
        content.style.transform = "translateY(0)";
    }
}

function cleanupParticles() {
    const el = document.getElementById("hero-particles");
    if (el && el.children.length > 0) {
        el.innerHTML = "";
        window.particlesInitialized = !1;
    }
}