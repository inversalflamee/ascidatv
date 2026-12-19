const MaintenanceBanner = {
    config: {
        enabled: false,
        type: 'info',
        message: "Our GitHub has been suspended, requiring us to erase all Supabase data. New data will be saved normally going forward.",
        bgImageUrl: '',
        imageUrl: '',
        link: { url: '', text: '' },
        audioUrl: ''
    },
    init() {
        if (!this.config.enabled) {
            document.documentElement.style.setProperty('--banner-offset', '0px');
            return;
        }
        this.render();
        this.bindEvents();
    },


    render() {
        this.el = document.createElement('div');
        this.el.id = 'maintenance-banner';
        this.el.className = `maintenance-banner ${this.config.type} expanded`;

        let bgHtml = this.config.bgImageUrl ? `<img src="${this.config.bgImageUrl}" class="maintenance-bg-image">` : '';
        let imgHtml = this.config.imageUrl ? `<img src="${this.config.imageUrl}" class="maintenance-inner-image">` : '';
        let linkHtml = this.config.link?.url ? `<a href="${this.config.link.url}" class="maintenance-link" target="_blank">${this.config.link.text || 'Learn More'}</a>` : '';
        let audioHtml = this.config.audioUrl ? `<button class="maintenance-audio-btn"><i class="fas fa-play"></i></button>` : '';

        this.el.innerHTML = `
            ${bgHtml}
            <div class="maintenance-drag-handle"></div>
            <div class="maintenance-content">
                <div class="maintenance-main-row">
                    ${imgHtml}
                    <div class="maintenance-text-col">
                        <span>${this.config.message}</span>
                        ${(linkHtml || audioHtml) ? `<div class="maintenance-actions">${linkHtml}${audioHtml}</div>` : ''}
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(this.el);

        let roRaf = null;
        const ro = new ResizeObserver(() => {
            if (roRaf) return;
            roRaf = requestAnimationFrame(() => {
                roRaf = null;
                const val = (window.innerWidth > 909 || this.el.classList.contains('expanded')) ? `${this.el.offsetHeight + 20}px` : '0px';
                if (document.documentElement.style.getPropertyValue('--banner-offset') !== val) {
                    document.documentElement.style.setProperty('--banner-offset', val);
                }
            });
        });
        ro.observe(this.el);
    },

    bindEvents() {
        let isManuallyToggled = false;
        let manualToggleTimeout = null;

        const audioBtn = this.el.querySelector('.maintenance-audio-btn');
        if (audioBtn && this.config.audioUrl) {
            const audio = new Audio(this.config.audioUrl);
            audioBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (audio.paused) {
                    audio.play();
                    audioBtn.innerHTML = '<i class="fas fa-pause"></i>';
                } else {
                    audio.pause();
                    audioBtn.innerHTML = '<i class="fas fa-play"></i>';
                }
            });
        }

        const linkBtn = this.el.querySelector('.maintenance-link');
        if (linkBtn) {
            linkBtn.addEventListener('click', (e) => {
                e.stopPropagation();
            });
        }

        let lastScrollY = window.scrollY || document.documentElement.scrollTop || 0;
        let bannerScrollRaf = null;
        window.addEventListener('scroll', (e) => {
            if (window.innerWidth > 909 || isManuallyToggled) return;
            if (e.target !== document && e.target !== window && e.target !== document.documentElement && e.target !== document.body) return;
            if (bannerScrollRaf) return;
            bannerScrollRaf = requestAnimationFrame(() => {
                bannerScrollRaf = null;
                const currentScroll = window.scrollY || document.documentElement.scrollTop || 0;

                if (currentScroll <= 20) {
                    this.el.classList.add('expanded');
                    this.el.classList.remove('minified');
                } else if (currentScroll > lastScrollY && currentScroll > 20) {
                    this.el.classList.add('minified');
                    this.el.classList.remove('expanded');
                }

                lastScrollY = currentScroll;
            });
        }, { passive: true });

        this.el.addEventListener('click', () => {
            if (window.innerWidth > 909) return;

            isManuallyToggled = true;
            clearTimeout(manualToggleTimeout);
            manualToggleTimeout = setTimeout(() => isManuallyToggled = false, 1500);

            if (this.el.classList.contains('minified')) {
                this.el.classList.remove('minified');
                this.el.classList.add('expanded');
            } else {
                this.el.classList.remove('expanded');
                this.el.classList.add('minified');
            }
        });

        let startY = 0;
        let isDragging = false;

        this.el.addEventListener('touchstart', (e) => {
            if (window.innerWidth > 909) return;
            startY = e.touches[0].clientY;
            isDragging = true;

            isManuallyToggled = true;
            clearTimeout(manualToggleTimeout);
        }, { passive: true });

        this.el.addEventListener('touchmove', (e) => {
            if (!isDragging || window.innerWidth > 909) return;
            const dy = e.touches[0].clientY - startY;

            if (dy > 15) {
                this.el.classList.add('expanded');
                this.el.classList.remove('minified');
            } else if (dy < -15) {
                this.el.classList.add('minified');
                this.el.classList.remove('expanded');
            }
        }, { passive: true });

        this.el.addEventListener('touchend', () => {
            isDragging = false;
            manualToggleTimeout = setTimeout(() => isManuallyToggled = false, 1500);
        });
    }
};

document.addEventListener('DOMContentLoaded', () => MaintenanceBanner.init());