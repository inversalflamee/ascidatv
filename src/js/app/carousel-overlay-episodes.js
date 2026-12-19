const MORPH_TRANSITIONS = { melt: 0, ripple: 1, shear: 2, swirl: 3 };

const morphVertexShader = `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const morphFragmentShader = `
precision highp float;

uniform sampler2D tCurrent;
uniform sampler2D tNext;
uniform vec2 uResolution;
uniform vec2 uCurrentSize;
uniform vec2 uNextSize;
uniform float uProgress;
uniform float uDir;
uniform int uMode;
uniform float uIntensity;
uniform float uScale;
uniform float uAberration;
uniform float uDrift;
uniform float uTime;
uniform float uReduce;
uniform vec2 uPointer;
uniform vec3 uOverlay;

varying vec2 vUv;

const float PI = 3.14159265359;

float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p *= 2.0;
    a *= 0.5;
  }
  return v;
}

mat2 rot(float a) {
  float s = sin(a);
  float c = cos(a);
  return mat2(c, -s, s, c);
}

vec2 coverUV(vec2 uv, vec2 res, vec2 img) {
  float rA = res.x / max(res.y, 1.0);
  float iA = img.x / max(img.y, 1.0);
  vec2 s = vec2(1.0);
  float ratio = rA / max(iA, 0.0001);
  if (ratio > 1.0) {
    s.y = 1.0 / ratio;
  } else {
    s.x = ratio;
  }
  return (uv - 0.5) * s + 0.5;
}

void main() {
  float p = clamp(uProgress, 0.0, 1.0);
  vec2 uv = vUv;
  vec3 col;

  if (p <= 0.0001) {
    vec2 sC = coverUV(uv, uResolution, uCurrentSize);
    col = texture2D(tCurrent, sC).rgb;
  } else {
    float env = sin(p * PI);
    uv += vec2(sin(uTime * 0.25 + uv.y * 4.0), cos(uTime * 0.22 + uv.x * 4.0)) * uDrift * 0.008;
    uv = (uv - 0.5) * (1.0 - uDrift * 0.02 * sin(uTime * 0.4)) + 0.5;

    vec2 uvC = uv;
    vec2 uvN = uv;
    float m = smoothstep(0.0, 1.0, p);

    if (uReduce < 0.5) {
      if (uMode == 3) {
        vec2 c = uv - 0.5;
        float r = length(c);
        float ang = env * uIntensity * 3.5 * (1.0 - r);
        uvC = rot(ang) * c + 0.5;
        uvN = rot(-ang) * c + 0.5;
        m = smoothstep(0.0, 1.0, p);
      } else if (uMode == 1) {
        float d = distance(uv, uPointer);
        float ring = p * 1.6;
        float wave = sin((d - ring) * 30.0) * env;
        vec2 dir = normalize(uv - uPointer + 1e-4);
        vec2 disp = dir * wave * uIntensity * 0.25;
        uvC = uv + disp;
        uvN = uv + disp * 0.6;
        m = 1.0 - smoothstep(ring - 0.03, ring + 0.03, d);
      } else if (uMode == 2) {
        float slices = 14.0;
        float row = floor(uv.y * slices);
        float rnd = hash11(row);
        vec2 disp = vec2((rnd - 0.5) * env * uIntensity * 0.6, 0.0);
        uvC = uv + disp;
        uvN = uv + disp;
        float localX = uDir > 0.0 ? uv.x : 1.0 - uv.x;
        float th = p * 1.5 - 0.25 + (rnd - 0.5) * 0.25;
        m = 1.0 - smoothstep(th - 0.06, th + 0.06, localX);
      } else {
        float nn = fbm(uv * uScale + uTime * 0.03);
        float warp = fbm(uv * uScale * 1.7 - uTime * 0.02);
        vec2 g = vec2(nn, warp) - 0.5;
        uvC = uv + g * uIntensity * 0.5 * p;
        uvN = uv - g * uIntensity * 0.5 * (1.0 - p);
        m = smoothstep(nn - 0.15, nn + 0.15, p);
      }
    }

    vec2 sC = coverUV(uvC, uResolution, uCurrentSize);
    vec2 sN = coverUV(uvN, uResolution, uNextSize);

    float ca = uReduce < 0.5 ? uAberration * env * 0.03 : 0.0;
    vec3 colC;
    vec3 colN;

    if (ca > 0.0001) {
      colC = vec3(
        texture2D(tCurrent, sC + vec2(ca,0.0)).r,
        texture2D(tCurrent, sC).g,
        texture2D(tCurrent, sC - vec2(ca, 0.0)).b
      );
      colN = vec3(
        texture2D(tNext, sN + vec2(ca, 0.0)).r,
        texture2D(tNext, sN).g,
        texture2D(tNext, sN - vec2(ca, 0.0)).b
      );
    } else {
      colC = texture2D(tCurrent, sC).rgb;
      colN = texture2D(tNext, sN).rgb;
    }

    col = mix(colC, colN, m);
  }

  float vig = smoothstep(1.25, 0.25, length(uv - 0.5));
  col = mix(col, uOverlay, (1.0 - vig) * 0.28);

  gl_FragColor = vec4(col, 1.0);
}
`;

function makeFallbackTexture(gl, TextureClass) {
    const size = 4;
    const data = new Uint8Array(size * size * 4);
    for (let i = 0; i < size * size; i++) {
        data[i * 4] = 15;
        data[i * 4 + 1] = 15;
        data[i * 4 + 2] = 20;
        data[i * 4 + 3] = 255;
    }
    return new TextureClass(gl, { image: data, width: size, height: size, generateMipmaps: false });
}

class MorphEngine {
    constructor(container, { items, startIndex = 0, reducedMotion = false, onTransitionStart = null, onTransitionComplete = null, onDragPreview = null }) {
        this.container = container;
        this.items = items;
        this.reducedMotion = reducedMotion;
        this.current = startIndex;
        this.animating = false;
        this.dragging = false;
        this.dragDir = 0;
        this.dragPreviewIndex = startIndex;
        this.tween = null;
        this.onTransitionStart = onTransitionStart;
        this.onTransitionComplete = onTransitionComplete;
        this.onDragPreview = onDragPreview;

        const ogl = window.ogl;
        if (!ogl) return;
        const { Renderer, Triangle, Program, Mesh, Texture } = ogl;

        this.renderer = new Renderer({
            alpha: true,
            antialias: true,
            dpr: Math.min(window.devicePixelRatio || 1, 2)
        });
        this.gl = this.renderer.gl;
        this.gl.clearColor(0, 0, 0, 0);

        this.canvas = this.gl.canvas;
        this.canvas.className = 'morph-slider-canvas';
        this.container.innerHTML = "";
        this.container.appendChild(this.canvas);

        this.TextureClass = Texture;
        this.geometry = new Triangle(this.gl);
        this.textures = this.items.map(() => makeFallbackTexture(this.gl, Texture));
        this.sizes = this.items.map(() => [1, 1]);
        this.textureLoaded = this.items.map(() => false);
        this.pendingNextIndex = null;
        this.program = new Program(this.gl, {
            vertex: morphVertexShader,
            fragment: morphFragmentShader,
            uniforms: {
                tCurrent: { value: this.textures[this.current] },
                tNext: { value: this.textures[this.current] },
                uResolution: { value: [1, 1] },
                uCurrentSize: { value: this.sizes[this.current] },
                uNextSize: { value: this.sizes[this.current] },
                uProgress: { value: 0 },
                uDir: { value: 1 },
                uMode: { value: MORPH_TRANSITIONS.melt },
                uIntensity: { value: 1 },
                uScale: { value: 2.4 },
                uAberration: { value: 0 },
                uDrift: { value: 0.6 },
                uTime: { value: 0 },
                uReduce: { value: reducedMotion ? 1 : 0 },
                uPointer: { value: [0.5, 0.5] },
                uOverlay: { value: [0, 0, 0] }
            }
        });

        this.mesh = new Mesh(this.gl, { geometry: this.geometry, program: this.program });

        this.resizeObserver = new ResizeObserver(() => this.resize());
        this.resizeObserver.observe(container);
        this.resize();

        this.loadTextures(Texture);

        this.boundLoop = this.loop.bind(this);
        this.isVisible = true;
        this.renderStatic();
        if ('IntersectionObserver' in window) {
            this.io = new IntersectionObserver(entries => {
                this.isVisible = entries[0].isIntersecting;
                if (!this.isVisible && this.raf) {
                    cancelAnimationFrame(this.raf);
                    this.raf = null;
                }
            });
            this.io.observe(this.canvas);
        }
    }

    loadTextureAt(index) {
        if (!this.gl || !this.TextureClass || index < 0 || index >= this.items.length) return;
        if (this.textureLoaded[index]) return;
        const item = this.items[index];
        if (!item) return;
        let url = typeof getImagePath === "function" ? getImagePath(item.backdrop_path, "l") : item.backdrop_path;
        if (!url) return;
        this.textureLoaded[index] = "loading";
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.fetchPriority = index === this.current ? 'high' : 'low';
        img.decoding = 'async';
        img.src = url.includes("image.tmdb.org") ? `${url}${url.includes("?") ? "&" : "?"}cors=1` : url;
        img.onload = () => {
            if (!this.gl) return;
            this.textureLoaded[index] = true;
            const texture = new this.TextureClass(this.gl, { generateMipmaps: false });
            texture.image = img;
            this.textures[index] = texture;
            this.sizes[index] = [img.naturalWidth || 1, img.naturalHeight || 1];
            if (index === this.current) {
                this.program.uniforms.tCurrent.value = texture;
                this.program.uniforms.uCurrentSize.value = this.sizes[index];
                this.renderStatic();
                if (typeof window.requestGlassAdaptiveContrast === "function") {
                    window.requestGlassAdaptiveContrast();
                }
            } else if (index === this.pendingNextIndex) {
                this.program.uniforms.tNext.value = texture;
                this.program.uniforms.uNextSize.value = this.sizes[index];
                this.renderStatic();
            }
        };
        img.onerror = () => {
            if (this.textureLoaded) this.textureLoaded[index] = false;
        };
    }

    loadTextures(TextureClass) {
        this.TextureClass = TextureClass;
        this.loadTextureAt(this.current);
        if (this.items.length > 1) {
            this.loadTextureAt((this.current + 1) % this.items.length);
        }
    }

    renderStatic() {
        if (!this.program || !this.renderer || !this.gl) return;
        this.renderer.render({ scene: this.mesh });
    }

    startLoop() {
        if (!this.raf && this.isVisible) {
            this.raf = requestAnimationFrame(this.boundLoop);
        }
    }

    stopLoop() {
        if (this.raf) {
            cancelAnimationFrame(this.raf);
            this.raf = null;
        }
    }

    resize() {
        if (!this.container || !this.renderer) return;
        const rect = this.container.getBoundingClientRect();
        const w = Math.max(rect.width, 1);
        const h = Math.max(rect.height, 1);
        this.renderer.setSize(w, h);
        this.program.uniforms.uResolution.value = [this.gl.canvas.width, this.gl.canvas.height];
        this.renderStatic();
    }

    loop(t) {
        if (!this.program || !this.isVisible) {
            this.raf = null;
            return;
        }
        this.program.uniforms.uTime.value = t * 0.001;
        this.renderer.render({ scene: this.mesh });

        if (this.animating || this.dragging) {
            this.raf = requestAnimationFrame(this.boundLoop);
        } else {
            this.raf = null;
        }
    }

    wrap(i) {
        const n = this.items.length;
        return ((i % n) + n) % n;
    }

    prepareTransition(target, dir) {
        this.pendingNextIndex = target;
        this.loadTextureAt(target);
        this.program.uniforms.tCurrent.value = this.textures[this.current];
        this.program.uniforms.uCurrentSize.value = this.sizes[this.current];
        this.program.uniforms.tNext.value = this.textures[target];
        this.program.uniforms.uNextSize.value = this.sizes[target];
        this.program.uniforms.uDir.value = dir;
    }

    goTo(target, dir) {
        if (this.dragging || this.items.length < 2 || target === this.current) return;
        if (this.tween) this.tween.kill();

        const resolvedDir = dir !== undefined ? dir : (target > this.current ? 1 : -1);
        this.prepareTransition(target, resolvedDir);
        this.animating = true;
        this.startLoop();
        if (this.onTransitionStart) this.onTransitionStart(target);

        const duration = this.reducedMotion ? 0.3 : 0.5;
        if (window.gsap) {
            this.tween = window.gsap.fromTo(
                this.program.uniforms.uProgress,
                { value: 0 },
                {
                    value: 1,
                    duration,
                    ease: 'power2.out',
                    onComplete: () => this.commit(target)
                }
            );
        } else {
            this.commit(target);
        }
    }

    setInstant(target) {
        if (this.tween) this.tween.kill();
        this.commit(target);
    }

    commit(target) {
        this.current = target;
        if (this.textures[target]) {
            this.program.uniforms.tCurrent.value = this.textures[target];
            this.program.uniforms.uCurrentSize.value = this.sizes[target];
        }
        this.program.uniforms.uProgress.value = 0;
        this.animating = false;
        this.dragging = false;
        this.tween = null;
        this.renderStatic();
        this.stopLoop();
        if (typeof window.requestGlassAdaptiveContrast === "function") {
            window.requestGlassAdaptiveContrast();
        }
        if (this.onTransitionComplete) {
            this.onTransitionComplete(target);
        }
    }

    beginDrag() {
        if (this.animating || this.items.length < 2) return false;
        this.dragging = true;
        this.dragDir = 0;
        this.dragPreviewIndex = this.current;
        this.dragStartTime = Date.now();
        return true;
    }

    drag(ndx) {
        if (!this.dragging) return;
        const dir = ndx < 0 ? 1 : -1;
        if (dir !== this.dragDir) {
            this.dragDir = dir;
            const target = this.wrap(this.current + dir);
            this.prepareTransition(target, dir);
        }
        const progress = Math.min(Math.abs(ndx), 1);
        this.program.uniforms.uProgress.value = progress;
        this.renderStatic();

        const previewTarget = progress >= 0.5 ? this.wrap(this.current + this.dragDir) : this.current;
        if (previewTarget !== this.dragPreviewIndex) {
            this.dragPreviewIndex = previewTarget;
            if (this.onDragPreview) this.onDragPreview(previewTarget);
        }
    }

    endDrag() {
        if (!this.dragging) return;
        this.dragging = false;
        const p = this.program.uniforms.uProgress.value;
        if (this.dragDir === 0) return;
        const target = this.wrap(this.current + this.dragDir);
        const duration = this.reducedMotion ? 0.3 : 0.5;
        this.animating = true;
        this.startLoop();
        const elapsed = Math.max(Date.now() - (this.dragStartTime || 0), 1);
        const velocity = p / elapsed;
        const shouldCommit = p > 0.08 || velocity > 0.0025;
        if (shouldCommit) {
            if (this.dragPreviewIndex !== target) {
                this.dragPreviewIndex = target;
                if (this.onDragPreview) this.onDragPreview(target);
            }
            if (this.onTransitionStart) this.onTransitionStart(target);
            if (window.gsap) {
                this.tween = window.gsap.fromTo(
                    this.program.uniforms.uProgress,
                    { value: p },
                    {
                        value: 1,
                        duration,
                        ease: 'power2.out',
                        onComplete: () => this.commit(target)
                    }
                );
            } else {
                this.commit(target);
            }
        } else {
            if (this.dragPreviewIndex !== this.current) {
                this.dragPreviewIndex = this.current;
                if (this.onDragPreview) this.onDragPreview(this.current);
            }
            if (this.onTransitionStart) this.onTransitionStart(this.current);
            if (window.gsap) {
                this.tween = window.gsap.fromTo(
                    this.program.uniforms.uProgress,
                    { value: p },
                    {
                        value: 0,
                        duration,
                        ease: 'power2.out',
                        onComplete: () => {
                            this.animating = false;
                            this.tween = null;
                            this.stopLoop();
                            this.renderStatic();
                        }
                    }
                );
            } else {
                this.program.uniforms.uProgress.value = 0;
                this.animating = false;
                this.tween = null;
                this.stopLoop();
                this.renderStatic();
            }
        }
    }

    setPointer(x, y) {
        if (this.program) this.program.uniforms.uPointer.value = [x, y];
    }

    destroy() {
        if (this._idleTexTimer) {
            clearTimeout(this._idleTexTimer);
            this._idleTexTimer = null;
        }
        if (this._idleTexId && "cancelIdleCallback" in window) {
            cancelIdleCallback(this._idleTexId);
            this._idleTexId = null;
        }
        if (this.raf) {
            cancelAnimationFrame(this.raf);
            this.raf = null;
        }
        if (this.io) {
            this.io.disconnect();
            this.io = null;
        }
        if (this.tween) {
            this.tween.kill();
            this.tween = null;
        }
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        if (this.textures && this.gl) {
            this.textures.forEach(tex => {
                if (tex && tex.texture) this.gl.deleteTexture(tex.texture);
            });
            this.textures = [];
        }
        if (this.mesh) {
            if (this.mesh.geometry) this.mesh.geometry.remove();
            this.mesh = null;
        }
        if (this.program && this.program.program && this.gl) {
            this.gl.deleteProgram(this.program.program);
            this.program = null;
        }
        if (this.geometry) {
            this.geometry.remove();
            this.geometry = null;
        }
        if (this.canvas && this.canvas.parentNode) {
            this.canvas.parentNode.removeChild(this.canvas);
            this.canvas = null;
        }
        if (this.gl) {
            const ext = this.gl.getExtension('WEBGL_lose_context');
            if (ext) ext.loseContext();
            this.gl = null;
        }
        this.renderer = null;
    }

}

class Carousel {
    constructor(config) {
        this.pageContext = config.pageContext;
        this.elements = {
            container: config.container,
            background1: config.background,
            title: config.title,
            overview: config.overview,
            playBtn: config.playBtn,
            infoBtn: config.infoBtn,
            nav: config.nav,
            prevBtn: config.prevBtn,
            nextBtn: config.nextBtn
        };
        this.items = [];
        this.currentIndex = 0;
        this.isTransitioning = !1;
        this.intervalTime = 15000;
        this.transitionTimeout = null;
        this.slideTimer = null;
        this.disabled = !1;
        this.isPaused = !1;
        this.slideStartTime = 0;
        this.remainingTime = 0;
        this.currentProgressAnimation = null;
        this.morphEngine = null;
    }

    initMorphSlider() {
        if (this.morphEngine) {
            this.morphEngine.destroy();
            this.morphEngine = null;
        }
        if (!this.elements.background1 || !window.ogl) return;
        const reducedMotion = document.body.classList.contains("reduce-motion") || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        let stage = this.elements.background1.querySelector(".morph-stage");
        if (!stage) {
            stage = document.createElement("div");
            stage.className = "morph-stage";
            stage.style.cssText = "position:absolute;inset:0;z-index:0;pointer-events:none;";
            this.elements.background1.prepend(stage);
        }
        this.morphEngine = new MorphEngine(stage, {
            items: this.items,
            startIndex: 0,
            reducedMotion,
            onTransitionStart: (targetIndex) => this.handleMorphTransitionStart(targetIndex),
            onTransitionComplete: (targetIndex) => this.handleMorphTransitionComplete(targetIndex),
            onDragPreview: (targetIndex) => this.handleSlidePreview(targetIndex)
        });
    }

    handleSlidePreview(targetIndex) {
        const item = this.items[targetIndex];
        if (!item) return;
        this.updateSlideColor(item);
        this.updateContentForIndex(targetIndex, Boolean(this.morphEngine));
        if (typeof window.requestGlassAdaptiveContrast === "function") {
            window.requestGlassAdaptiveContrast();
        }
    }

    preloadItemColors() {
        if (!this.items || this.items.length < 2) return;
        const nextItem = this.items[(this.currentIndex + 1) % this.items.length];
        if (!nextItem || nextItem._cachedColor) return;
        const imgPath = typeof getImagePath === "function" ? getImagePath(nextItem.backdrop_path, "l") : nextItem.backdrop_path;
        if (imgPath && typeof extractDominantColor === "function") {
            extractDominantColor(imgPath).then(colors => {
                if (colors?.primary) nextItem._cachedColor = colors.primary;
            });
        }
    }

    handleMorphTransitionStart(targetIndex) {
        const item = this.items[targetIndex];
        if (item) {
            this.updateSlideColor(item);
        }
        this.clearTimer();
        this.updateNavDots(targetIndex);
        if (typeof window.requestGlassAdaptiveContrast === "function") {
            window.requestGlassAdaptiveContrast();
        }
    }

    handleMorphTransitionComplete(targetIndex) {
        this.currentIndex = targetIndex;
        this.currentItem = this.items[targetIndex];
        this.updateContentForIndex(targetIndex, true);
        this.clearTimer();
        if (!this.isPaused && this.items.length > 1) {
            this.startTimer(this.intervalTime);
        }
    }

    updateContentForIndex(index, fromMorph = false) {
        const item = this.items[index];
        if (!item) return;
        this.currentItem = item;
        if (fromMorph) {
            updateHeroBannerDisplay({ ...getHeroConfigForPage(this.pageContext), background: null }, item);
        } else {
            updateHeroBannerDisplay({ ...getHeroConfigForPage(this.pageContext), background: this.elements.background1 }, item);
        }
        this.updateNavDots(index);
        if (typeof updateHeroBannerAddButtonIcon === "function") updateHeroBannerAddButtonIcon();
    }

    applyColorValues(item, primary, imgPath) {
        if (typeof applyHeroColor === "function") applyHeroColor(primary, false, imgPath);
        const { r, g, b } = primary;
        const trailerEnabled = window.auth?.getSetting?.("vylaTrailerBackground", false);
        const hasTrailer = trailerEnabled && Boolean(item.hero_trailer_key);
        const cssImgPath = imgPath && imgPath.includes("image.tmdb.org")
            ? imgPath.replace(/\/t\/p\/(original|w1280|w780|w500|w342|w185)\//, "/t/p/w92/")
            : imgPath;
        const gradientCss = hasTrailer
            ? `linear-gradient(to bottom, rgba(${r}, ${g}, ${b}, 0.2) 0%, rgba(${r}, ${g}, ${b}, 0.8) 100%)`
            : `linear-gradient(to bottom, rgba(${r}, ${g}, ${b}, 0.2) 0%, rgba(${r}, ${g}, ${b}, 0.8) 100%), url('${cssImgPath}')`;
        document.body.style.setProperty("--hero-gradient", gradientCss);
        const heroBanner = document.getElementById("homePageHeroBanner");
        if (heroBanner) heroBanner.style.setProperty("--hero-gradient", gradientCss);
        this.elements.background1?.classList.add("has-gradient");
        if (typeof window.requestGlassAdaptiveContrast === "function") {
            window.requestGlassAdaptiveContrast();
        }
    }

    updateSlideColor(item) {
        if (!item) return;
        this._targetColorItem = item;
        const imgPath = typeof getImagePath === "function" ? getImagePath(item.backdrop_path, "l") : item.backdrop_path;
        if (!imgPath) return;

        if ((window.auth?.getSetting("vyla_dynamic_coloring", !0) ?? !0) && typeof extractDominantColor === "function") {
            const cached = item._cachedColor || (typeof _colorCache !== "undefined" && _colorCache.get(imgPath)?.primary);
            if (cached) {
                this.applyColorValues(item, cached, imgPath);
                return;
            }
            extractDominantColor(imgPath).then(colors => {
                if (colors?.primary) {
                    item._cachedColor = colors.primary;
                    if (this.disabled || this._targetColorItem !== item) return;
                    this.applyColorValues(item, colors.primary, imgPath);
                }
            });
        }
    }

    async init(type = "all") {
        if (this._isInitializing) return this._initPromise;
        this._isInitializing = true;
        this.currentType = type;
        this.disabled = false;
        this.clearTimer();
        this.currentItem = null;
        if (this.morphEngine) {
            this.morphEngine.destroy();
            this.morphEngine = null;
        }
        if (this.elements.background1) {
            this.elements.background1.style.backgroundImage = "none";
            this.elements.background1.classList.remove("has-gradient", "transitioning");
            const iframe = this.elements.background1.querySelector("iframe");
            if (iframe) { iframe.src = ""; iframe.remove(); }
            const stage = this.elements.background1.querySelector(".morph-stage");
            if (stage) stage.innerHTML = "";
        }
        if (this.elements.container) {
            this.elements.container.style.removeProperty("--hero-gradient");
        }
        const posterImg = document.getElementById("heroPosterImage");
        const posterContainer = document.getElementById("heroPosterContainer");
        if (posterImg) {
            posterImg.src = "";
            posterImg.classList.add("hidden");
        }
        if (posterContainer) {
            posterContainer.classList.add("loading-state");
            posterContainer.classList.remove("hidden");
            posterContainer.style.removeProperty("display");
        }
        document.body.style.removeProperty("--body-hero-bg");
        document.body.style.removeProperty("--hero-gradient");
        document.body.style.removeProperty("--current-body-bg-override");
        document.body.style.setProperty("--current-body-bg", "var(--background-color-page)");
        document.body.classList.remove("has-dynamic-bg");
        window.heroColorRgb = null;
        if (typeof refreshBodyTrailer === "function") refreshBodyTrailer(null, false);
        this.setLoadingState(!0);
        this._initPromise = (async () => {
            try {
                this.items = await this.fetchCarouselItems(type);
                if (this.items && this.items.length > 0) {
                    this.disabled = false;
                    this.currentIndex = 0;
                    this.initMorphSlider();
                    this.renderNav();
                    await this.renderSlide(0, !0);
                    this.setupEventListeners();
                    if (typeof updateHeroBannerAddButtonIcon === "function") updateHeroBannerAddButtonIcon();
                    this.setLoadingState(!1);
                    if ("requestIdleCallback" in window) {
                        requestIdleCallback(() => this.preloadItemColors(), { timeout: 1500 });
                    } else {
                        setTimeout(() => this.preloadItemColors(), 600);
                    }
                } else if (typeof notifyMissingTMDB === "function") {
                    notifyMissingTMDB();
                }
            } catch (err) {
            } finally {
                this._isInitializing = false;
            }
        })();
        return this._initPromise;
    }

    async switchType(type) {
        if (this.currentType === type && this.items && this.items.length > 0) {
            this.disabled = false;
            this.resume();
            return;
        }
        this.clearTimer();
        this.pause();
        this.disabled = false;
        this.isTransitioning = false;
        this.activeBackground = 1;
        this.currentIndex = 0;
        this.items = [];
        this.currentItem = null;
        if (this.morphEngine) {
            this.morphEngine.destroy();
            this.morphEngine = null;
        }
        if (this.elements.background1) {
            this.elements.background1.style.backgroundImage = "none";
            this.elements.background1.classList.remove("has-gradient", "transitioning");
            const iframe = this.elements.background1.querySelector("iframe");
            if (iframe) { iframe.src = ""; iframe.remove(); }
            const stage = this.elements.background1.querySelector(".morph-stage");
            if (stage) stage.innerHTML = "";
        }
        if (this.elements.container) {
            this.elements.container.style.removeProperty("--hero-gradient");
        }
        const posterImg = document.getElementById("heroPosterImage");
        const posterContainer = document.getElementById("heroPosterContainer");
        if (posterImg) {
            posterImg.src = "";
            posterImg.classList.add("hidden");
        }
        if (posterContainer) {
            posterContainer.classList.add("hidden");
        }
        document.body.style.removeProperty("--body-hero-bg");
        document.body.style.removeProperty("--hero-gradient");
        document.body.style.removeProperty("--current-body-bg-override");
        document.body.style.setProperty("--current-body-bg", "var(--background-color-page)");
        document.body.classList.remove("has-dynamic-bg");
        window.heroColorRgb = null;
        if (typeof refreshBodyTrailer === "function") refreshBodyTrailer(null, false);
        await this.init(type);
        if (this.items && this.items.length > 0) {
            this.disabled = false;
            this.resume();
        }
    }

    setLoadingState(isLoading) {
        if (document.body.classList.contains("minimal-mode-active")) return;
        const titleEl = this.elements.title;
        const overviewEl = this.elements.overview;
        const posterContainer = document.getElementById("heroPosterContainer");
        const posterImg = document.getElementById("heroPosterImage");
        const navEl = this.elements.nav;
        const navContainer = navEl?.closest(".hero-carousel-nav-container") || document.querySelector(".hero-carousel-nav-container");

        if (isLoading) {
            if (titleEl) {
                titleEl.classList.add("loading-state");
                titleEl.innerHTML = "";
            }
            if (overviewEl) {
                overviewEl.classList.add("loading-state");
                overviewEl.innerHTML = "";
            }
            if (posterContainer) {
                posterContainer.classList.add("loading-state");
                posterContainer.classList.remove("hidden");
                posterContainer.style.removeProperty("display");
            }
            if (posterImg) {
                posterImg.classList.add("hidden");
            }
            if (navContainer) {
                navContainer.classList.add("loading-state");
            }
            if (navEl) {
                navEl.innerHTML = `
                    <div class="skeleton-carousel-dot active"></div>
                    <div class="skeleton-carousel-dot visible"></div>
                    <div class="skeleton-carousel-dot visible"></div>
                    <div class="skeleton-carousel-dot visible"></div>
                    <div class="skeleton-carousel-dot visible"></div>
                `;
                navEl.style.display = "flex";
            }
            this.elements.prevBtn?.classList.add("skeleton-loading");
            this.elements.nextBtn?.classList.add("skeleton-loading");
        } else {
            if (titleEl) titleEl.classList.remove("loading-state");
            if (overviewEl) overviewEl.classList.remove("loading-state");
            if (posterContainer) posterContainer.classList.remove("loading-state");
            if (navContainer) navContainer.classList.remove("loading-state");
            this.elements.prevBtn?.classList.remove("skeleton-loading");
            this.elements.nextBtn?.classList.remove("skeleton-loading");
        }
    }

    renderNav() {
        if (!this.elements.nav) return;
        if (!this.items || this.items.length <= 1) {
            this.elements.nav.style.display = "none";
            return;
        }
        this.elements.nav.innerHTML = "";
        this.elements.nav.style.display = "flex";
        const count = Math.min(this.items.length, 8);
        for (let i = 0; i < count; i++) {
            const dot = document.createElement("div");
            dot.className = "hero-carousel-dot visible";
            dot.addEventListener("click", () => this.goTo(i));
            this.elements.nav.appendChild(dot);
        }
    }

    async fetchCarouselItems(type = "all") {
        let items = [];

        if (typeof globalDMCAList === "undefined" || globalDMCAList === null) {
            if (typeof getDMCAList === "function") await getDMCAList();
        }

        let endpoints = [];

        if (type === "movies" || type === "movie") {
            endpoints = [
                { ep: "/trending/movie/day", p: { page: 1 }, defaultType: "movie" },
                { ep: "/movie/now_playing", p: { page: 1, region: "US" }, defaultType: "movie" }
            ];
        } else if (type === "tv-shows" || type === "tv") {
            endpoints = [
                { ep: "/trending/tv/day", p: { page: 1 }, defaultType: "tv" },
                { ep: "/tv/on_the_air", p: { page: 1, language: "en-US" }, defaultType: "tv" }
            ];
        } else if (type === "anime") {
            endpoints = [
                { ep: "/discover/tv", p: { with_genres: "16", with_original_language: "ja", sort_by: "popularity.desc", page: 1 }, defaultType: "tv" },
                { ep: "/discover/movie", p: { with_genres: "16", with_original_language: "ja", sort_by: "popularity.desc", page: 1 }, defaultType: "movie" }
            ];
        } else {
            endpoints = [
                { ep: "/trending/all/day", p: { page: 1 } },
                { ep: "/movie/popular", p: { page: 1 }, defaultType: "movie" }
            ];
        }

        try {
            const responses = await Promise.all(
                endpoints.map(async req => {
                    const res = await fetchFromTMDB(req.ep, req.p).catch(() => null);
                    if (!res?.results) return [];
                    return res.results.map(item => ({
                        ...item,
                        _mediaType: req.defaultType || item.media_type || (item.first_air_date ? "tv" : "movie")
                    }));
                })
            );

            let pool = [];
            responses.forEach(itemsList => pool.push(...itemsList));

            const isMovieOnly = type === "movies" || type === "movie";
            const isTvOnly = type === "tv-shows" || type === "tv";
            const isAnimeOnly = type === "anime";

            const seen = new Set();
            const unique = pool.filter(item => {
                if (!item || !item.id || !item.backdrop_path) return false;
                const mediaType = item._mediaType === "tv" ? "tv" : "movie";
                if (isMovieOnly && mediaType !== "movie") return false;
                if (isTvOnly && mediaType !== "tv") return false;
                if (isAnimeOnly && item.original_language !== "ja") return false;
                if (Array.isArray(globalDMCAList) && globalDMCAList.some(b => String(b.id) === String(item.id) && b.type === mediaType)) return false;
                const key = `${mediaType}_${item.id}`;
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });

            const randomSelection = unique.sort(() => 0.5 - Math.random()).slice(0, 10);
            items = randomSelection.map((item) => {
                const mediaType = item._mediaType === "tv" ? "tv" : "movie";
                return {
                    id: item.id,
                    type: mediaType,
                    title: item.title || item.name,
                    overview: item.overview,
                    backdrop_path: item.backdrop_path,
                    poster_path: item.poster_path,
                    release_date: item.release_date ?? item.first_air_date ?? null,
                    logo_object: null,
                    hero_trailer_key: null
                };
            });
            if (items.length > 0) {
                const first = items[0];
                const trailerEnabled = window.auth?.getSetting?.("vylaTrailerBackground", false);
                const [logo, trailer] = await Promise.all([
                    typeof getLogoPathForItem === "function" ? getLogoPathForItem(first.type, first.id) : null,
                    trailerEnabled && typeof getTrailerKeyForItem === "function" ? getTrailerKeyForItem(first.type, first.id) : null
                ]);
                first.logo_object = logo;
                first.hero_trailer_key = trailer;
            }
        } catch (e) { }

        if (!items || items.length === 0) {
            return [];
        }

        return items;
    }

    async renderSlide(index, isInitialLoad = false, explicitDir = null) {
        if (this.disabled) return;
        if (document.getElementById("homePageHeroBanner")?.classList.contains("search-mode")) return;

        clearTimeout(this.transitionTimeout);
        this.clearTimer();
        this.isTransitioning = true;

        const item = this.items[index];
        if (!item) {
            this.isTransitioning = false;
            return;
        }

        const trailerEnabled = window.auth?.getSetting?.("vylaTrailerBackground", false);
        const needLogo = !item.logo_object && typeof getLogoPathForItem === "function";
        const needTrailer = trailerEnabled && !item.hero_trailer_key && typeof getTrailerKeyForItem === "function";
        if (needLogo || needTrailer) {
            try {
                const [logo, trailer] = await Promise.all([
                    needLogo ? getLogoPathForItem(item.type, item.id) : Promise.resolve(item.logo_object),
                    needTrailer ? getTrailerKeyForItem(item.type, item.id) : Promise.resolve(item.hero_trailer_key)
                ]);
                if (logo) item.logo_object = logo;
                if (trailer) item.hero_trailer_key = trailer;
            } catch (e) { }
            item._needsMeta = false;
        }

        const imgPath = typeof getImagePath === "function" ? getImagePath(item.backdrop_path, "l") : item.backdrop_path;
        this.currentItem = item;
        const bg = this.elements.background1;

        updateHeroBannerDisplay({ ...getHeroConfigForPage(this.pageContext), background: bg }, item);

        if (this.morphEngine) {
            this.elements.background1.style.backgroundImage = "none";
            this.elements.background1.classList.add("transitioning");
            if (isInitialLoad) {
                this.morphEngine.setInstant(index);
            } else {
                const dir = explicitDir !== null ? explicitDir : ((index > this.currentIndex || (this.currentIndex === this.items.length - 1 && index === 0)) ? 1 : -1);
                this.morphEngine.goTo(index, dir);
            }
        } else {
            this.elements.background1.classList.add("transitioning");
            this.elements.background1.style.backgroundImage = `url('${imgPath}')`;
        }

        this.updateSlideColor(item);
        this.updateNavDots(index);
        if (typeof window.requestGlassAdaptiveContrast === "function") {
            window.requestGlassAdaptiveContrast();
        }

        if (!this.morphEngine) {
            const transitionDuration = isInitialLoad ? 50 : 500;
            this.transitionTimeout = setTimeout(() => {
                this.isTransitioning = false;
                this.elements.background1?.classList.remove("transitioning");
                if (typeof updateHeroBannerAddButtonIcon === "function") updateHeroBannerAddButtonIcon();
            }, transitionDuration);
        } else {
            this.transitionTimeout = setTimeout(() => {
                this.isTransitioning = false;
                this.elements.background1?.classList.remove("transitioning");
            }, 50);
        }

        if (!this.isPaused && this.items.length > 1) this.startTimer(this.intervalTime);
        if (this.items.length > 1) {
            const nextIdx = (index + 1) % this.items.length;
            this.morphEngine?.loadTextureAt(nextIdx);
            const nextItem = this.items[nextIdx];
            if (nextItem && !nextItem.logo_object && typeof getLogoPathForItem === "function") {
                getLogoPathForItem(nextItem.type, nextItem.id).then(logo => {
                    if (logo) nextItem.logo_object = logo;
                }).catch(() => { });
            }
        }
    }

    startTimer(duration) {
        this.clearTimer();
        this.slideStartTime = Date.now();
        this.remainingTime = duration;
        this.slideTimer = setTimeout(() => this.next(), duration);
    }
    clearTimer() {
        if (this.slideTimer) {
            clearTimeout(this.slideTimer);
            this.slideTimer = null;
        }
    }
    updateNavDots(index) {
        if (!this.elements.nav || this.items.length === 0) return;
        const dots = this.elements.nav.querySelectorAll(".hero-carousel-dot");
        if (this.currentProgressAnimation) {
            this.currentProgressAnimation.cancel();
            this.currentProgressAnimation = null;
        }
        const activeIdx = index % Math.max(dots.length, 1);
        dots.forEach((dot, i) => {
            dot.classList.toggle("active", i === activeIdx);
            dot.querySelectorAll(".progress-bar").forEach(bar => bar.remove());
        });
    }
    next() {
        this.goTo((this.currentIndex + 1) % this.items.length);
    }
    prev() {
        this.goTo((this.currentIndex - 1 + this.items.length) % this.items.length);
    }
    async goTo(index) {
        if (index === this.currentIndex) return;
        if (this.isTransitioning) {
            clearTimeout(this.transitionTimeout);
            this.isTransitioning = false;
            this.elements.background1?.classList.remove("transitioning");
        }
        const content = this.elements.title?.closest(".hero-banner-content");
        if (content?.classList.contains("text-expanded")) {
            content.style.setProperty("--hero-center-shift", "0px");
            content.classList.remove("text-expanded");
            document.body.classList.remove("hero-text-expanded");
        }
        this.clearTimer();
        const prevIndex = this.currentIndex;
        const dir = (index > prevIndex && !(prevIndex === 0 && index === this.items.length - 1)) || (prevIndex === this.items.length - 1 && index === 0) ? 1 : -1;
        this.currentIndex = index;
        await this.renderSlide(index, false, dir);
    }
    start() {
        if (this.items.length > 1) this.renderSlide(this.currentIndex);
    }
    pause() {
        this.isPaused = !0;
        this.clearTimer();
        if (this.slideStartTime > 0) this.remainingTime = Math.max(0, this.intervalTime - (Date.now() - this.slideStartTime));
        if (this.currentProgressAnimation) this.currentProgressAnimation.pause();
        if (this.elements.nav) this.elements.nav.querySelectorAll(".hero-carousel-dot.active").forEach(dot => {
            dot.style.animationPlayState = "paused";
            const pb = dot.querySelector(".progress-bar");
            if (pb) pb.style.animationPlayState = "paused";
        });
    }

    resume() {
        if (!this.isPaused || this.disabled) return;
        this.isPaused = !1;
        if (this.currentProgressAnimation) this.currentProgressAnimation.play();
        if (this.elements.nav) this.elements.nav.querySelectorAll(".hero-carousel-dot.active").forEach(dot => {
            dot.style.animationPlayState = "running";
            const pb = dot.querySelector(".progress-bar");
            if (pb) pb.style.animationPlayState = "running";
        });
        if (this.remainingTime > 0) this.startTimer(this.remainingTime);
        else this.next();
    }

    destroy() {
        this.disabled = !0;
        this.pause();
        if (this.morphEngine) {
            this.morphEngine.destroy();
            this.morphEngine = null;
        }
        if (typeof refreshBodyTrailer === "function" && !document.getElementById("details-overlay")?.classList.contains("active")) {
            refreshBodyTrailer(null, false);
        }

        if (this._listenerController) {
            this._listenerController.abort();
            this._listenerController = null;
        }
        if (this.currentProgressAnimation) {
            this.currentProgressAnimation.cancel();
            this.currentProgressAnimation = null;
        }
        if (this.transitionTimeout) {
            clearTimeout(this.transitionTimeout);
            this.transitionTimeout = null;
        }
        if (this.elements.background1) {
            const iframe = this.elements.background1.querySelector("iframe.hero-video-background");
            if (iframe) {
                if (iframe._cleanup) iframe._cleanup();
                else {
                    iframe.src = "";
                    iframe.remove();
                }
            }
            this.elements.background1.style.backgroundImage = "none";
        }
    }

    setupEventListeners() {
        if (this._listenerController) this._listenerController.abort();
        this._listenerController = new AbortController();
        const { signal } = this._listenerController;
        this.elements.prevBtn?.addEventListener("click", () => this.prev(), { signal });
        this.elements.nextBtn?.addEventListener("click", () => this.next(), { signal });
        document.addEventListener("visibilitychange", () => {
            if (document.hidden) {
                this._pausedByVisibility = !this.isPaused;
                this.pause();
            } else if (this._pausedByVisibility) {
                this._pausedByVisibility = false;
                this.resume();
            }
        }, { signal });

        let startX = 0;
        let dragActive = false;
        let dragStartX = 0;
        let dragContainerWidth = 1;

        this.elements.container.addEventListener("pointerdown", e => {
            if (e.target.closest('button, a, .cta-button, .hero-icon-btn, .hero-trailer-toggle-btn')) return;
            const rect = this.elements.container.getBoundingClientRect();
            dragContainerWidth = rect.width || 1;
            dragStartX = e.clientX;
            startX = e.clientX;
            this._fallbackPreviewIndex = this.currentIndex;
            this.morphEngine?.setPointer(
                (e.clientX - rect.left) / rect.width,
                1 - (e.clientY - rect.top) / rect.height
            );
            dragActive = this.morphEngine?.beginDrag() ?? false;
            if (dragActive) {
                this.clearTimer();
                if (this.currentProgressAnimation) {
                    this.currentProgressAnimation.cancel();
                    this.currentProgressAnimation = null;
                }
                this.elements.nav?.querySelectorAll(".progress-bar").forEach(bar => bar.remove());
                try { this.elements.container.setPointerCapture(e.pointerId); } catch (_) { }
            }
        }, { signal });

        this.elements.container.addEventListener("pointermove", e => {
            if (!dragActive && !(!this.morphEngine && startX)) return;
            const ndx = (e.clientX - dragStartX) / dragContainerWidth;
            if (dragActive) {
                this.morphEngine?.drag(ndx);
            } else if (!this.morphEngine && startX) {
                const progress = Math.min(Math.abs(ndx), 1);
                const dir = ndx < 0 ? 1 : -1;
                const target = ((this.currentIndex + (progress >= 0.5 ? dir : 0)) % this.items.length + this.items.length) % this.items.length;
                if (target !== this._fallbackPreviewIndex) {
                    this._fallbackPreviewIndex = target;
                    this.handleSlidePreview(target);
                }
            }
        }, { signal });

        this.elements.container.addEventListener("pointerup", e => {
            if (dragActive) {
                dragActive = false;
                this.morphEngine?.endDrag();
            } else if (!this.morphEngine && startX) {
                const diffX = startX - e.clientX;
                if (Math.abs(diffX) > 4) {
                    if (diffX > 0) this.next();
                    else this.prev();
                }
            }
            startX = 0;
        }, { signal });

        this.elements.container.addEventListener("pointercancel", () => {
            if (dragActive) {
                dragActive = false;
                this.morphEngine?.endDrag();
            }
            startX = 0;
        }, { signal });
    }
}

let _carouselLock = false;
async function createAndInitCarousel(config, type = "all") {
    if (_carouselLock) {
        while (_carouselLock) await new Promise(r => setTimeout(r, 50));
    }
    const existing = window.homePageCarousel || (typeof homePageCarousel !== "undefined" ? homePageCarousel : null);
    if (existing && existing.items && existing.items.length > 0 && !existing.disabled) {
        if (existing.currentType === type) {
            existing.resume();
            return existing;
        }
        await existing.switchType(type);
        return existing;
    }
    if (existing && existing._isInitializing) {
        await existing._initPromise;
        if (existing.currentType === type) return existing;
        await existing.switchType(type);
        return existing;
    }
    if (existing && typeof existing.destroy === "function") {
        existing.destroy();
    }
    _carouselLock = true;

    const carousel = new Carousel(config);
    carousel.disabled = false;
    homePageCarousel = carousel;
    window.homePageCarousel = carousel;
    _carouselLock = false;
    await carousel.init(type);
    return carousel;
}

const EPISODE_BATCH_SIZE = 12;

function buildEpisodeCard(ep, ctx) {
    const card = document.createElement("div");
    card.className = "content-card";
    card.setAttribute("tabindex", "0");
    card.setAttribute("role", "link");
    card.dataset.type = "tv";
    card.dataset.id = ctx.tvId;
    card.dataset.title = ctx.tvTitle;
    card.dataset.season = ctx.seasonNumber;
    card.dataset.episode = ep.episode_number;
    card.dataset.poster = ctx.posterFull || "";

    const titleText = ep.name || `Episode ${ep.episode_number}`,
        poster = (ep.still_path ? getImagePath(ep.still_path, "e") : null) || ctx.posterCard || LOCAL_SVG_PLACEHOLDER_EPISODE,
        glow = (ep.still_path ? getImagePath(ep.still_path, "g") : null) || ctx.posterGlow || LOCAL_SVG_PLACEHOLDER_EPISODE,
        description = ep.overview || "No description available.",
        runtime = ep.runtime ? `${ep.runtime}m` : "45m";

    card.innerHTML = `
        <div class="card-link">
            <div class="card-poster-wrapper">
                <img class="content-card-poster" src="${poster}" alt="${escapeHTML(titleText)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${LOCAL_SVG_PLACEHOLDER_EPISODE}';const g=this.closest('.card-link')?.querySelector('.card-gradient');if(g)g.style.backgroundImage='url(${LOCAL_SVG_PLACEHOLDER_EPISODE})';">
            </div>
            <div class="card-gradient" style="background-image: url('${glow}'), url('${LOCAL_SVG_PLACEHOLDER_EPISODE}');"></div>
            <div class="card-content">
                <span class="sub-header">EPISODE ${ep.episode_number}</span>
                <h4 class="episode-title">${escapeHTML(titleText)}</h4>
                <p class="episode-desc">${escapeHTML(description)}</p>
                <div class="card-footer">
                    <span class="duration">${runtime}</span>
                    <button type="button" class="more-btn" aria-label="More options">•••</button>
                </div>
            </div>
        </div>
    `;
    return card;
}

function mountEpisodeWindow(grid, episodes, ctx) {
    if (grid._windowCleanup) grid._windowCleanup();
    let rendered = 0;
    const renderNext = () => {
        const end = Math.min(rendered + EPISODE_BATCH_SIZE, episodes.length);
        const frag = document.createDocumentFragment();
        for (; rendered < end; rendered++) frag.appendChild(buildEpisodeCard(episodes[rendered], ctx));
        grid.appendChild(frag);
    };
    renderNext();
    if (episodes.length <= EPISODE_BATCH_SIZE) return;
    let raf = 0;
    const onScroll = () => {
        if (raf || rendered >= episodes.length) return;
        raf = requestAnimationFrame(() => {
            raf = 0;
            if (grid.scrollWidth - grid.scrollLeft - grid.clientWidth < grid.clientWidth * 1.5) renderNext();
        });
    };
    grid.addEventListener("scroll", onScroll, { passive: true });
    grid._windowCleanup = () => {
        if (raf) cancelAnimationFrame(raf);
        grid.removeEventListener("scroll", onScroll);
        grid._windowCleanup = null;
    };
}

function loadOverlaySeasonsAndEpisodes(tvId, tvTitle, seasonsData, tvPosterPath) {
    const seasonSelect = document.getElementById("overlay-season-select"),
        seasonDisplayText = document.getElementById("season-select-text"),
        seasonSelectWrapper = document.querySelector(".season-select-ui-wrapper");

    if (seasonSelectWrapper) seasonSelectWrapper.style.display = "";

    let scrollerWrapper = overlayEpisodesSection?.querySelector(".scroller-wrapper");
    if (overlayEpisodesSection && !scrollerWrapper) {
        scrollerWrapper = document.createElement("div");
        scrollerWrapper.className = "scroller-wrapper";
        if (overlayEpisodesGrid && overlayEpisodesGrid.parentNode === overlayEpisodesSection) {
            overlayEpisodesSection.removeChild(overlayEpisodesGrid);
        }
        if (overlayEpisodesGrid) scrollerWrapper.appendChild(overlayEpisodesGrid);
        overlayEpisodesSection.appendChild(scrollerWrapper);
    }

    if (overlayEpisodesGrid) overlayEpisodesGrid.className = "episode-grid scroller-grid";

    if (!seasonSelect || !seasonDisplayText) return;
    if (overlayEpisodesGrid._episodeClickListener) {
        overlayEpisodesGrid.removeEventListener("click", overlayEpisodesGrid._episodeClickListener);
        overlayEpisodesGrid._episodeClickListener = null;
    }
    if (overlayEpisodesGrid._windowCleanup) overlayEpisodesGrid._windowCleanup();
    seasonSelect.innerHTML = "";
    overlayEpisodesGrid.innerHTML = "";

    const processedTvPosterPath = getImagePath(tvPosterPath, "l");
    const playableSeasons = (seasonsData || []).filter(s => s.episode_count > 0 && s.season_number >= 0).sort((a, b) => a.season_number - b.season_number);
    if (playableSeasons.length === 0) {
        overlayEpisodesSection.classList.add("hidden");
        return;
    }
    overlayEpisodesSection.classList.remove("hidden");
    playableSeasons.forEach(s => {
        const option = document.createElement("option");
        option.value = s.season_number;
        option.textContent = s.name || `Season ${s.season_number}`;
        seasonSelect.appendChild(option);
    });
    const updateSeasonDisplay = () => {
        const selectedOption = seasonSelect.options[seasonSelect.selectedIndex];
        if (selectedOption) seasonDisplayText.textContent = selectedOption.textContent;
    };

    const episodeCtx = {
        tvId,
        tvTitle,
        posterFull: processedTvPosterPath,
        posterCard: getImagePath(tvPosterPath, "e"),
        posterGlow: getImagePath(tvPosterPath, "g")
    };

    const loadEpisodes = async seasonNumber => {
        if (overlayEpisodesGrid._windowCleanup) overlayEpisodesGrid._windowCleanup();
        const token = (overlayEpisodesGrid._loadToken || 0) + 1;
        overlayEpisodesGrid._loadToken = token;
        renderEpisodeSkeleton(overlayEpisodesGrid);
        const data = await fetchAndCache(`tmdb_season_${tvId}_${seasonNumber}`, () => fetchFromTMDB(`/tv/${tvId}/season/${seasonNumber}`), 1440);
        if (overlayEpisodesGrid._loadToken !== token) return;
        overlayEpisodesGrid.replaceChildren();
        if (data?.episodes?.length > 0) {
            mountEpisodeWindow(overlayEpisodesGrid, data.episodes, { ...episodeCtx, seasonNumber });
            if (typeof window.setupScroller === "function" && scrollerWrapper) window.setupScroller(scrollerWrapper);
        } else {
            overlayEpisodesGrid.innerHTML = '<div class="empty-state"><p class="empty-state-title">No Episodes Found</p><p class="empty-state-subtitle">There are no episodes listed for this season.</p></div>';
        }
    };
    seasonSelect.onchange = () => {
        updateSeasonDisplay();
        loadEpisodes(seasonSelect.value);
    };
    updateSeasonDisplay();
    loadEpisodes(seasonSelect.value);

    const seasonSelectButton = document.getElementById("season-select-button");
    if (seasonSelectButton) {
        if (playableSeasons.length <= 1) {
            seasonSelectButton.classList.add("disabled");
        } else {
            seasonSelectButton.classList.remove("disabled");
        }
    }

    const handleEpisodeClick = e => {
        const cardLink = e.target.closest(".card-link");
        if (!cardLink) return;
        const card = cardLink.closest(".content-card");
        if (!card) return;
        e.preventDefault();
        e.stopPropagation();
        const clickedTvId = card.dataset.id,
            clickedTvTitle = card.dataset.title,
            clickedSeasonNumber = parseInt(card.dataset.season),
            clickedEpisodeNumber = parseInt(card.dataset.episode),
            clickedPosterPath = card.dataset.poster;
        if (clickedTvId && clickedTvTitle && !isNaN(clickedSeasonNumber) && !isNaN(clickedEpisodeNumber)) {
            openTheatreMode("tv", clickedTvId, clickedTvTitle, clickedSeasonNumber, clickedEpisodeNumber, clickedPosterPath, clickedPosterPath);
        }
    };
    overlayEpisodesGrid.addEventListener("click", handleEpisodeClick);
    overlayEpisodesGrid._episodeClickListener = handleEpisodeClick;
}