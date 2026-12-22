// Listeners and timers tied to the current page end when the next page replaces it
let pageLife;
function renewPageLife() {
    pageLife?.abort();
    pageLife = new AbortController();
    window.pageSignal = pageLife.signal;
}
renewPageLife();

// Site colors: "default" is the original white design
const SITE_PALETTES = ['cream', 'blue', 'green', 'purple'];

function setPalette(name) {
    const root = document.documentElement;
    if (SITE_PALETTES.includes(name)) {
        root.dataset.palette = name;
        localStorage.setItem('palette', name);
    } else {
        delete root.dataset.palette;
        localStorage.removeItem('palette');
    }
}

// Navigation
class Navigation {
    constructor() {
        this.navbar = document.getElementById('navbar');
        this.hamburger = document.getElementById('hamburger');
        this.navMenu = document.getElementById('navMenu');
        this.navLinks = document.querySelectorAll('.nav-link');
        this.scrollTop = document.getElementById('scrollTop');

        this.init();
    }

    init() {
        // Scroll handler
        window.addEventListener('scroll', () => this.handleScroll(), { signal: pageLife.signal });
        this.handleScroll();

        // Hamburger menu toggle
        if (this.hamburger) {
            this.hamburger.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleMenu();
            });
        }

        // Close menu when clicking on links
        this.navLinks.forEach(link => {
            link.addEventListener('click', () => {
                this.closeMenu();
            });
        });

        // Mobile dropdown toggle — tap "Tools" to open/close on touch devices
        const dropdownTrigger = document.querySelector('.nav-link-dropdown');
        const dropdownParent = document.querySelector('.nav-item-dropdown');
        if (dropdownTrigger && dropdownParent) {
            dropdownTrigger.addEventListener('click', (e) => {
                // Only handle as click-toggle on mobile (hover handles desktop)
                if (window.innerWidth <= 768) return; // mobile shows it always (CSS static)
                e.preventDefault();
                dropdownParent.classList.toggle('open');
            });
        }

        // Close dropdown when clicking outside
        document.addEventListener('click', (e) => {
            if (dropdownParent && !dropdownParent.contains(e.target)) {
                dropdownParent.classList.remove('open');
            }
            // Close nav menu when clicking outside
            if (this.navMenu && this.navMenu.classList.contains('active')) {
                if (!this.navMenu.contains(e.target) && !this.hamburger.contains(e.target)) {
                    this.closeMenu();
                }
            }
        }, { signal: pageLife.signal });

        // Scroll to top button
        if (this.scrollTop) {
            this.scrollTop.addEventListener('click', () => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });
        }

        // Smooth scroll for anchor links
        this.navLinks.forEach(link => {
            link.addEventListener('click', (e) => this.smoothScroll(e));
        });
    }

    handleScroll() {
        const scrollY = window.scrollY;

        // Navbar background
        if (this.navbar) {
            if (scrollY > 50) {
                this.navbar.classList.add('scrolled');
            } else {
                this.navbar.classList.remove('scrolled');
            }
        }

        // Scroll to top button visibility
        if (this.scrollTop) {
            if (scrollY > 500) {
                this.scrollTop.classList.add('visible');
            } else {
                this.scrollTop.classList.remove('visible');
            }
        }
    }

    toggleMenu() {
        if (this.hamburger && this.navMenu) {
            this.hamburger.classList.toggle('active');
            this.navMenu.classList.toggle('active');

            // Prevent body scroll when menu is open
            if (this.navMenu.classList.contains('active')) {
                document.body.style.overflow = 'hidden';
            } else {
                document.body.style.overflow = '';
            }
        }
    }

    closeMenu() {
        if (this.hamburger && this.navMenu) {
            this.hamburger.classList.remove('active');
            this.navMenu.classList.remove('active');
            document.body.style.overflow = '';
        }
    }

    smoothScroll(e) {
        const href = e.currentTarget.getAttribute('href');

        // Only handle internal anchor links
        if (href.startsWith('#')) {
            e.preventDefault();
            const target = href.length > 1 && document.querySelector(href);

            if (target) {
                const offset = target.offsetTop - 80;
                window.scrollTo({ top: offset, behavior: 'smooth' });
            }
        }
    }
}

// Animations
class Animator {
    constructor() {
        this.animatedElements = document.querySelectorAll('[data-animate]');
        this.counters = document.querySelectorAll('.stat-number');

        this.init();
    }

    init() {
        // Intersection Observer for fade-up animations
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const delay = entry.target.getAttribute('data-delay') || 0;
                    setTimeout(() => {
                        entry.target.classList.add('animated');
                    }, delay);
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

        this.animatedElements.forEach(el => observer.observe(el));

        // Counter animations
        const counterObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    this.animateCounter(entry.target);
                    counterObserver.unobserve(entry.target);
                }
            });
        }, { threshold: 0.5 });

        this.counters.forEach(counter => counterObserver.observe(counter));

        pageLife.signal.addEventListener('abort', () => {
            observer.disconnect();
            counterObserver.disconnect();
        }, { once: true });
    }

    animateCounter(element) {
    const target = parseFloat(element.getAttribute('data-count'));
    const duration = 2000;
    const startTime = performance.now();

    const update = (currentTime) => {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const ease = 1 - (1 - progress) * (1 - progress);
        const current = target * ease;

        element.textContent = Math.floor(current) + '+';

        if (progress < 1) {
            requestAnimationFrame(update);
        } else {
            element.textContent = target + '+';
        }
    };

    requestAnimationFrame(update);
}
}

// Form Handler
class FormHandler {
    constructor(form = document.getElementById('contactForm'), toast = document.getElementById('toast')) {
        this.form = form;
        this.toast = toast;

        if (this.form) {
            this.init();
        }
    }

    init() {
        this.form.addEventListener('submit', (e) => this.handleSubmit(e));
    }

    async handleSubmit(e) {
        e.preventDefault();
        const btn = this.form.querySelector('button[type="submit"]');
        const original = btn.innerHTML;

        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending...';
        btn.disabled = true;

        try {
            const response = await fetch(this.form.action, {
                method: 'POST',
                body: new FormData(this.form),
                headers: {
                    'Accept': 'application/json'
                }
            });

            if (response.ok) {
                this.showToast();
                this.form.reset();
            } else {
                throw new Error('Failed to send');
            }
        } catch (error) {
            this.showToast('error');
            console.error('Error:', error);
        } finally {
            btn.innerHTML = original;
            btn.disabled = false;
        }
    }

    showToast(type = 'success') {
        if (this.toast) {
            const icon = this.toast.querySelector('i');
            const msg = this.toast.querySelector('span');

            if (type === 'error') {
                icon.className = 'fas fa-exclamation-circle';
                msg.textContent = 'Oops! Something went wrong. Please try again.';
                this.toast.classList.add('error');
                this.toast.style.background = 'var(--danger)';
            } else {
                icon.className = 'fas fa-check-circle';
                msg.textContent = 'Message sent successfully!';
                this.toast.classList.remove('error');
                this.toast.style.background = 'var(--success)';
            }

            this.toast.classList.add('show');
            setTimeout(() => {
                this.toast.classList.remove('show', 'error');
            }, 3500);
        }
    }
}

// Projects Carousel
class ProjectCarousel {
    constructor() {
        this.track = document.getElementById('carouselTrack');
        this.prevBtn = document.getElementById('prevBtn');
        this.nextBtn = document.getElementById('nextBtn');
        this.dotsContainer = document.getElementById('carouselDots');
        this.slides = document.querySelectorAll('.carousel-slide');

        if (!this.track || this.slides.length === 0) return;

        this.currentIndex = 0;
        this.slidesPerView = this.getSlidesPerView();
        this.maxIndex = Math.ceil(this.slides.length / this.slidesPerView) - 1;

        this.init();
    }

    init() {
        this.createDots();
        this.dots = this.dotsContainer.querySelectorAll('.dot');
        this.updateButtons();
        this.addEventListeners();

        // Handle resize
        window.addEventListener('resize', () => {
            const newSlidesPerView = this.getSlidesPerView();
            if (newSlidesPerView !== this.slidesPerView) {
                this.slidesPerView = newSlidesPerView;
                this.maxIndex = Math.ceil(this.slides.length / this.slidesPerView) - 1;
                this.currentIndex = Math.min(this.currentIndex, this.maxIndex);
                this.goToSlide(this.currentIndex);
            }
        }, { signal: pageLife.signal });
    }

    createDots() {
        if (!this.dotsContainer) return;
        this.dotsContainer.innerHTML = '';
        for (let i = 0; i <= this.maxIndex; i++) {
            const dot = document.createElement('span');
            dot.classList.add('dot');
            if (i === 0) dot.classList.add('active');
            this.dotsContainer.appendChild(dot);
        }
    }

    getSlidesPerView() {
        if (window.innerWidth <= 768) return 1;
        if (window.innerWidth <= 1024) return 2;
        return 3;
    }

    addEventListeners() {
        if (this.prevBtn) {
            this.prevBtn.addEventListener('click', () => this.prev());
        }
        if (this.nextBtn) {
            this.nextBtn.addEventListener('click', () => this.next());
        }

        if (this.dotsContainer) {
            this.dotsContainer.addEventListener('click', (e) => {
                if (e.target.classList.contains('dot')) {
                    const index = Array.from(this.dotsContainer.children).indexOf(e.target);
                    this.goToSlide(index);
                }
            });
        }

        // Touch support
        let touchStartX = 0;
        let touchEndX = 0;

        this.track.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].screenX;
        }, {passive: true});

        this.track.addEventListener('touchend', (e) => {
            touchEndX = e.changedTouches[0].screenX;
            this.handleSwipe(touchStartX, touchEndX);
        }, {passive: true});
    }

    handleSwipe(startX, endX) {
        const diff = startX - endX;
        if (Math.abs(diff) > 50) {
            if (diff > 0) this.next();
            else this.prev();
        }
    }

    prev() {
        if (this.currentIndex > 0) {
            this.currentIndex--;
            this.goToSlide(this.currentIndex);
        }
    }

    next() {
        if (this.currentIndex < this.maxIndex) {
            this.currentIndex++;
            this.goToSlide(this.currentIndex);
        }
    }

    goToSlide(index) {
        this.currentIndex = index;

        const slideWidth = this.slides[0].offsetWidth;
        const gap = 24;
        const moveAmount = (slideWidth + gap) * this.slidesPerView * index;

        this.track.style.transform = `translateX(-${moveAmount}px)`;
        this.updateButtons();
        this.updateDots();
    }

    updateButtons() {
        if (this.prevBtn) {
            this.prevBtn.disabled = this.currentIndex === 0;
            this.prevBtn.style.opacity = this.currentIndex === 0 ? '0.4' : '1';
        }
        if (this.nextBtn) {
            this.nextBtn.disabled = this.currentIndex >= this.maxIndex;
            this.nextBtn.style.opacity = this.currentIndex >= this.maxIndex ? '0.4' : '1';
        }
    }

    updateDots() {
        if (this.dots) {
            this.dots.forEach((dot, index) => {
                dot.classList.toggle('active', index === this.currentIndex);
            });
        }
    }
}

// Gallery Slider (Apple TV-style)
// A looping track: the current photo sits centred with its neighbours peeking
// in at both edges. Two clones of the last and first slides pad each end, so
// stepping past either end animates into a clone and then jumps silently back
// to the real slide. Autoplay pauses while the gallery is off screen, while the
// tab is hidden, and for reduced-motion users until they press play.
class GallerySlider {
    constructor() {
        this.root = document.getElementById('tvGallery');
        if (!this.root) return;

        this.viewport = this.root.querySelector('.tv-viewport');
        this.track = document.getElementById('tvTrack');
        this.slides = [...this.track.querySelectorAll('.tv-slide')];
        this.count = this.slides.length;
        if (this.count === 0) return;

        this.prevBtn = document.getElementById('galleryPrev');
        this.nextBtn = document.getElementById('galleryNext');
        this.dotsContainer = document.getElementById('galleryDots');
        this.playBtn = document.getElementById('galleryPlay');

        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.duration = 5000;
        this.pad = Math.min(2, this.count);
        this.index = 0;
        this.playing = !this.reducedMotion;
        this.onScreen = false;
        this.timer = null;

        this.root.style.setProperty('--tv-dur', this.duration + 'ms');
        this.addClones();
        this.generateDots();
        this.addEventListeners();
        this.place(false);
        this.update();
    }

    addClones() {
        const clone = (slide) => {
            const c = slide.cloneNode(true);
            c.classList.add('is-clone');
            c.setAttribute('aria-hidden', 'true');
            c.querySelectorAll('img').forEach(img => { img.alt = ''; });
            return c;
        };
        this.track.prepend(...this.slides.slice(-this.pad).map(clone));
        this.track.append(...this.slides.slice(0, this.pad).map(clone));
        this.all = [...this.track.children];
    }

    generateDots() {
        if (!this.dotsContainer) return;
        this.dotsContainer.innerHTML = '';
        for (let i = 0; i < this.count; i++) {
            const dot = document.createElement('button');
            dot.className = 'tv-dot';
            dot.setAttribute('aria-label', `Show photo ${i + 1} of ${this.count}`);
            dot.addEventListener('click', () => this.goTo(i));
            this.dotsContainer.appendChild(dot);
        }
        this.dots = [...this.dotsContainer.children];
    }

    addEventListeners() {
        this.prevBtn?.addEventListener('click', () => this.goTo(this.index - 1));
        this.nextBtn?.addEventListener('click', () => this.goTo(this.index + 1));
        this.playBtn?.addEventListener('click', () => this.setPlaying(!this.playing));

        // a click on a peeking neighbour brings it to the centre
        this.all.forEach((slide, pos) => {
            slide.addEventListener('click', () => {
                if (this.dragged) return;
                const target = pos - this.pad;
                if (target !== this.index) this.goTo(target);
            });
        });

        // after animating into a clone, jump to the real slide it copies
        this.track.addEventListener('transitionend', (e) => {
            if (e.target === this.track && this.position !== this.index + this.pad) this.place(false);
        });

        // swipe on touch, drag with a mouse
        let startX = null;
        this.track.addEventListener('pointerdown', (e) => {
            startX = e.clientX;
            this.dragged = false;
        });
        window.addEventListener('pointerup', (e) => {
            if (startX === null) return;
            const dx = e.clientX - startX;
            startX = null;
            if (Math.abs(dx) > 50) {
                this.dragged = true;
                this.goTo(this.index + (dx < 0 ? 1 : -1));
                setTimeout(() => { this.dragged = false; }, 0);
            }
        }, { signal: pageLife.signal });

        // Keyboard navigation — only when gallery is visible AND no input is focused
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            const active = document.activeElement;
            if (active && ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName)) return;
            if (!this.onScreen) return;
            this.goTo(this.index + (e.key === 'ArrowRight' ? 1 : -1));
        }, { signal: pageLife.signal });

        window.addEventListener('resize', () => this.place(false), { signal: pageLife.signal });
        document.addEventListener('visibilitychange', () => this.schedule(), { signal: pageLife.signal });

        const visibility = new IntersectionObserver(([entry]) => {
            this.onScreen = entry.isIntersecting;
            this.schedule();
        }, { threshold: 0.35 });
        visibility.observe(this.root);

        pageLife.signal.addEventListener('abort', () => {
            visibility.disconnect();
            this.playing = false;
            clearTimeout(this.timer);
        }, { once: true });
    }

    // target may run one past either end (-1 or count); the clones cover it
    goTo(target) {
        // if a jump back from a clone never ran (its transition was cut
        // short), make it now so this move starts from the real slide
        if (this.position !== this.index + this.pad) this.place();
        const animate = !this.reducedMotion;
        this.index = ((target % this.count) + this.count) % this.count;
        this.position = (animate ? target : this.index) + this.pad;
        this.translate(animate);
        this.update();
    }

    // snap the track to the real current slide without animating
    place() {
        this.position = this.index + this.pad;
        this.translate(false);
    }

    translate(animate) {
        const slideWidth = this.all[0].getBoundingClientRect().width;
        const gap = parseFloat(getComputedStyle(this.track).columnGap) || 0;
        const offset = (this.viewport.clientWidth - slideWidth) / 2 - this.position * (slideWidth + gap);
        if (!animate) this.track.style.transition = 'none';
        this.track.style.transform = `translate3d(${offset}px, 0, 0)`;
        if (!animate) {
            void this.track.offsetWidth;
            this.track.style.transition = '';
        }
    }

    update() {
        this.all.forEach((slide, pos) => {
            slide.classList.toggle('is-active', pos === this.position);
        });
        this.slides.forEach((slide, i) => {
            slide.setAttribute('aria-label', `${i + 1} of ${this.count}`);
        });
        this.dots?.forEach((dot, i) => {
            const on = i === this.index;
            dot.classList.toggle('is-active', on);
            if (on) dot.setAttribute('aria-current', 'true');
            else dot.removeAttribute('aria-current');
        });
        this.restartFill();
        this.schedule();
    }

    // restart the active dot's fill so it tracks the new interval
    restartFill() {
        this.dots?.forEach(dot => dot.classList.remove('is-filling'));
        const dot = this.dots?.[this.index];
        if (!dot) return;
        void dot.offsetWidth;
        dot.classList.add('is-filling');
    }

    setPlaying(on) {
        this.playing = on;
        if (this.playBtn) {
            this.playBtn.setAttribute('aria-label', on ? 'Pause slideshow' : 'Play slideshow');
            this.playBtn.innerHTML = `<i class="fas fa-${on ? 'pause' : 'play'}"></i>`;
        }
        this.restartFill();
        this.schedule();
    }

    schedule() {
        clearTimeout(this.timer);
        const running = this.playing && this.onScreen && !document.hidden;
        this.root.classList.toggle('is-playing', running);
        if (running) this.timer = setTimeout(() => this.goTo(this.index + 1), this.duration);
    }
}


// Fullscreen toggle (desktop only, the CSS hides it on touch and narrow screens)
class FullscreenToggle {
    constructor() {
        this.btn = document.getElementById('fullscreenToggle');
        const root = document.documentElement;
        if (!this.btn || !(root.requestFullscreen || root.webkitRequestFullscreen)) return;

        this.btn.hidden = false;
        this.btn.addEventListener('click', () => this.toggle());
        document.addEventListener('fullscreenchange', () => this.onChange(), { signal: pageLife.signal });
        document.addEventListener('webkitfullscreenchange', () => this.onChange(), { signal: pageLife.signal });
        this.sync();
    }

    onChange() {
        this.sync();
        this.realignHero();
    }

    // The hero is sized to the viewport, but the browser keeps the old scroll
    // offset across the switch, so a page sitting a few pixels down showed a
    // strip of the next section under the band. If the reader was on the hero,
    // put it back at the top once the new viewport has laid out; anywhere
    // further down the page is left alone.
    realignHero() {
        const hero = document.querySelector('.hero');
        if (!hero) return;
        requestAnimationFrame(() => requestAnimationFrame(() => {
            const y = window.scrollY;
            if (y > 0 && y <= hero.offsetHeight / 2) {
                window.scrollTo({ top: 0, behavior: 'instant' });
            }
        }));
    }

    current() {
        return document.fullscreenElement || document.webkitFullscreenElement;
    }

    toggle() {
        const root = document.documentElement;
        if (this.current()) {
            (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        } else {
            const p = (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
            if (p && p.catch) p.catch(() => {});
        }
    }

    sync() {
        const on = !!this.current();
        this.btn.classList.toggle('is-fullscreen', on);
        this.btn.setAttribute('aria-label', on ? 'Exit fullscreen' : 'Enter fullscreen');
    }
}

// Color picker: hover or tap the palette to fan out the available colors
class PalettePicker {
    constructor() {
        this.root = document.getElementById('palette');
        if (!this.root) return;

        this.toggle = document.getElementById('paletteToggle');
        this.swatches = [...this.root.querySelectorAll('[data-palette-choice]')];
        this.positions = [[-48, 14], [-46, -24], [-20, -52], [20, -52]];
        this.hovering = false;
        this.sync();

        this.root.addEventListener('pointerenter', (e) => {
            if (e.pointerType !== 'mouse') return;
            this.hovering = true;
            this.setOpen(true);
        });
        this.root.addEventListener('pointerleave', (e) => {
            if (e.pointerType !== 'mouse') return;
            this.hovering = false;
            if (!this.root.contains(document.activeElement) || !document.activeElement.matches(':focus-visible')) this.setOpen(false);
        });
        this.toggle.addEventListener('click', () => {
            if (!this.hovering) this.setOpen(!this.isOpen());
        });
        this.swatches.forEach(swatch => swatch.addEventListener('click', () => {
            setPalette(swatch.dataset.paletteChoice);
            this.sync();
            if (!this.hovering) {
                this.setOpen(false);
                this.toggle.focus();
            }
        }));
        this.root.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isOpen()) {
                this.setOpen(false);
                this.toggle.focus();
            }
        });
        this.root.addEventListener('focusout', (e) => {
            if (!this.root.contains(e.relatedTarget) && !this.hovering) this.setOpen(false);
        });
        document.addEventListener('pointerdown', (e) => {
            if (!this.root.contains(e.target)) this.setOpen(false);
        }, { signal: pageLife.signal });
    }

    isOpen() {
        return this.root.classList.contains('is-open');
    }

    setOpen(open) {
        this.root.classList.toggle('is-open', open);
        this.toggle.setAttribute('aria-expanded', String(open));
    }

    sync() {
        const current = document.documentElement.dataset.palette || 'default';
        let order = 0;
        this.swatches.forEach(swatch => {
            const active = swatch.dataset.paletteChoice === current;
            swatch.hidden = active;
            if (active) return;
            const [x, y] = this.positions[order];
            swatch.style.setProperty('--x', x + 'px');
            swatch.style.setProperty('--y', y + 'px');
            swatch.style.setProperty('--order', order);
            order += 1;
        });
    }
}

// Homepage intro
// Splits the intro into words for the reveal, then restores the original text
// so nothing about the finished page depends on the animation.
class HeroIntro {
    constructor() {
        this.ready = new Promise(resolve => { this.markReady = resolve; });
        this.hero = document.querySelector('.hero');
        this.blocks = [...document.querySelectorAll('.hero-intro, .hero-current')];
        if (!this.hero || !this.blocks.length) {
            document.documentElement.classList.add('intro-done');
            this.markReady();
            return;
        }

        this.root = document.documentElement;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            this.root.classList.add('intro-done');
            this.markReady();
            return;
        }

        this.words = 0;
        this.originals = this.blocks.map(block => block.innerHTML);
        this.blocks.forEach(block => this.split(block));

        const delay = this.root.classList.contains('page-entering') ? 450 : 0;
        this.hero.style.setProperty('--intro-delay', delay + 'ms');
        this.hero.style.setProperty('--intro-words', this.words);
        this.root.classList.remove('intro-done');
        this.root.classList.add('intro-run');

        const finish = () => this.finish();
        this.timer = setTimeout(finish, delay + this.words * 70 + 800);
        pageLife.signal.addEventListener('abort', finish, { once: true });
    }

    split(node) {
        [...node.childNodes].forEach(child => {
            if (child.nodeType === Node.ELEMENT_NODE) {
                if (child.tagName !== 'BR') this.split(child);
                return;
            }
            if (child.nodeType !== Node.TEXT_NODE || !child.textContent.trim()) return;

            const parts = document.createDocumentFragment();
            child.textContent.split(/(\s+)/).forEach(part => {
                if (!part) return;
                if (!part.trim()) {
                    parts.append(part);
                    return;
                }
                const word = document.createElement('span');
                const inner = document.createElement('span');
                word.className = 'hero-word';
                inner.style.setProperty('--word', this.words++);
                inner.textContent = part;
                word.append(inner);
                parts.append(word);
            });
            child.replaceWith(parts);
        });
    }

    finish() {
        if (this.finished) return;
        this.finished = true;
        clearTimeout(this.timer);
        this.blocks.forEach((block, i) => { block.innerHTML = this.originals[i]; });
        this.root.classList.remove('intro-run');
        this.root.classList.add('intro-done');
        this.markReady();
    }
}

// Homepage slider
// After the intro, a bar fills and blue shutters change to the featured project,
// then keeps alternating. It waits while off screen, in a hidden tab, while the
// pointer rests on the bar, or while the keyboard is inside the bar.
class HeroSlider {
    constructor(intro) {
        this.hero = document.querySelector('.hero');
        this.track = document.querySelector('.hero-track');
        if (!this.hero || !this.track) return;

        this.slides = [...this.track.children];
        this.segments = [...this.hero.querySelectorAll('.hero-segment')];
        this.bar = this.hero.querySelector('.hero-bar');
        this.index = 0;
        this.addShutters();
        this.holds = new Set();
        this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.life = pageLife.signal;

        this.segments.forEach((segment, i) => {
            segment.addEventListener('click', () => this.go(i));
            segment.addEventListener('animationend', (e) => {
                if (e.animationName === 'hero-bar-fill') this.go((this.index + 1) % this.slides.length);
            });
        });
        const pause = this.hero.querySelector('.hero-pause');
        const togglePause = () => {
            const paused = pause.getAttribute('aria-pressed') !== 'true';
            pause.setAttribute('aria-pressed', String(paused));
            pause.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
            this.hold('user', paused);
        };
        pause?.addEventListener('click', togglePause);
        document.addEventListener('keydown', (e) => {
            if (e.code !== 'Space' || !pause || this.reduced || this.holds.has('offscreen')) return;
            if (e.target.closest('input, textarea, select, button, a, [contenteditable]')) return;
            e.preventDefault();
            togglePause();
        }, { signal: this.life });
        this.bar.addEventListener('pointerenter', () => this.hold('pointer', true));
        this.bar.addEventListener('pointerleave', () => this.hold('pointer', false));
        this.bar.addEventListener('focusin', (e) => this.hold('keyboard', e.target.matches(':focus-visible')));
        this.bar.addEventListener('focusout', () => this.hold('keyboard', false));
        document.addEventListener('visibilitychange', () => this.hold('hidden', document.hidden), { signal: this.life });
        this.hold('hidden', document.hidden);

        const visibility = new IntersectionObserver(([entry]) => this.hold('offscreen', !entry.isIntersecting), { threshold: 0.5 });
        visibility.observe(this.hero);
        this.life.addEventListener('abort', () => visibility.disconnect(), { once: true });

        this.hero.classList.toggle('is-static', this.reduced);
        intro.ready.then(() => {
            if (this.life.aborted) return;
            this.hero.querySelector('.hero-project-image, .hero-vr-img').loading = 'eager';
            this.go(0);
        });
    }

    addShutters() {
        this.hero.querySelectorAll('.geometric-profile').forEach(profile => {
            const shutters = document.createElement('div');
            shutters.className = 'hero-shutters';
            shutters.setAttribute('aria-hidden', 'true');
            for (let i = 0; i < 6; i++) {
                const shutter = document.createElement('i');
                shutter.style.setProperty('--shutter', i);
                shutters.append(shutter);
            }
            profile.append(shutters);
        });
    }

    hold(reason, active) {
        if (active) this.holds.add(reason);
        else this.holds.delete(reason);
        this.hero.classList.toggle('is-paused', this.holds.size > 0);
    }

    go(index) {
        if (index !== this.index && !this.reduced) this.hero.classList.add('has-switched');
        this.index = index;
        this.slides.forEach((slide, i) => {
            slide.inert = i !== index;
            slide.toggleAttribute('aria-hidden', i !== index);
            if (i !== index) slide.setAttribute('aria-hidden', 'true');
        });
        this.segments.forEach(segment => {
            segment.classList.remove('is-active');
            segment.removeAttribute('aria-current');
        });
        void this.hero.offsetWidth;
        const active = this.segments[index];
        active.style.setProperty('--hero-dwell', active.dataset.dwell + 'ms');
        active.classList.add('is-active');
        active.setAttribute('aria-current', 'true');
    }
}

// Page transitions
// Links between pages load the next page in the background first, then slide it
// in within this window, so every click animates the same way. Each page is still
// a real HTML file: anything unsupported falls back to a normal page load.
class PageRouter {
    constructor() {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!document.startViewTransition || reduced) return;

        this.pages = new Map();
        this.scrollPositions = new Map();
        this.navigationId = 0;
        this.path = location.pathname;
        this.index = history.state?.pageIndex ?? 0;
        this.key = history.state?.pageKey ?? this.newKey();

        history.scrollRestoration = 'manual';
        history.replaceState({ ...history.state, pageKey: this.key, pageIndex: this.index }, '', location.href);
        document.head.querySelectorAll('style').forEach(style => { style.dataset.pageStyle = ''; });

        document.addEventListener('click', (e) => this.onClick(e));
        window.addEventListener('popstate', (e) => this.onPopState(e));
        ['pointerover', 'focusin', 'touchstart'].forEach(type => {
            document.addEventListener(type, (e) => this.onIntent(e), { passive: true });
        });
        this.preloadMenuPages();
    }

    newKey() {
        return Math.random().toString(36).slice(2);
    }

    // The page a link leads to, or null when the browser should handle it
    linkTarget(link) {
        if (!link || link.hasAttribute('download')) return null;
        if (link.target && link.target !== '_self') return null;
        const url = new URL(link.href, location.href);
        if (url.origin !== location.origin) return null;
        if (!/(\.html|\/)$/.test(url.pathname)) return null;
        return url;
    }

    onClick(e) {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const url = this.linkTarget(e.target.closest?.('a[href]'));
        if (!url) return;

        if (url.pathname === this.path) {
            if (url.hash) return;
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }
        e.preventDefault();
        this.navigate(url, { push: true });
    }

    onIntent(e) {
        const url = this.linkTarget(e.target.closest?.('a[href]'));
        if (url && url.pathname !== this.path) this.load(url).catch(() => {});
    }

    onPopState(e) {
        if (location.pathname === this.path) return;
        const index = e.state?.pageIndex ?? 0;
        this.navigate(new URL(location.href), {
            push: false,
            back: index < this.index,
            top: this.scrollPositions.get(e.state?.pageKey) || 0,
            key: e.state?.pageKey ?? this.newKey(),
            index
        });
    }

    preloadMenuPages() {
        if (navigator.connection?.saveData) return;
        const preload = () => document.querySelectorAll('.nav-menu a[href]').forEach(link => {
            const url = this.linkTarget(link);
            if (url && url.pathname !== this.path) this.load(url).catch(() => {});
        });
        if (window.requestIdleCallback) requestIdleCallback(preload, { timeout: 2500 });
        else setTimeout(preload, 1200);
    }

    load(url) {
        const key = url.pathname;
        if (!this.pages.has(key)) {
            const page = fetch(key, { credentials: 'same-origin' }).then(response => {
                const type = response.headers.get('content-type') || '';
                if (!response.ok || !type.includes('text/html')) throw new Error('Page unavailable');
                return response.text();
            });
            page.catch(() => this.pages.delete(key));
            this.pages.set(key, page);
        }
        return this.pages.get(key);
    }

    // Everything the first screen needs, so nothing pops in during the slide
    async prepare(next) {
        const have = (selector, attr, href) =>
            [...document.querySelectorAll(selector)].some(el => el[attr] === href);

        const styles = [...next.head.querySelectorAll('link[rel="stylesheet"]')]
            .filter(link => !have('link[rel="stylesheet"]', 'href', link.href))
            .map(link => this.addToHead(link.cloneNode()));
        const scripts = [...next.head.querySelectorAll('script[src]')]
            .filter(script => !have('script[src]', 'src', script.src))
            .map(script => {
                const el = document.createElement('script');
                el.src = script.src;
                el.async = false;
                return this.addToHead(el);
            });
        await Promise.all([...styles, ...scripts]);

        const images = [...next.querySelectorAll('img:not([loading="lazy"])')].slice(0, 6).map(img => {
            const image = new Image();
            image.src = img.src;
            return image.decode().catch(() => {});
        });
        await Promise.race([Promise.all(images), new Promise(done => setTimeout(done, 1500))]);
    }

    addToHead(el) {
        return new Promise((resolve, reject) => {
            el.onload = resolve;
            el.onerror = reject;
            document.head.appendChild(el);
        });
    }

    startProgress() {
        document.querySelector('.page-progress')?.remove();
        this.progress = document.createElement('div');
        this.progress.className = 'page-progress';
        document.documentElement.appendChild(this.progress);
    }

    finishProgress() {
        const bar = this.progress;
        if (!bar) return;
        bar.classList.add('is-done');
        setTimeout(() => bar.remove(), 450);
    }

    async navigate(url, { push, back = false, top = 0, key, index }) {
        const id = ++this.navigationId;
        this.startProgress();

        let next;
        try {
            const html = await this.load(url);
            next = new DOMParser().parseFromString(html, 'text/html');
            await this.prepare(next);
        } catch (error) {
            location.assign(url.href);
            return;
        }
        if (id !== this.navigationId) return;

        const root = document.documentElement;
        root.toggleAttribute('data-nav-back', back);

        const transition = document.startViewTransition(() => {
            // stop any smooth scroll still running on the page being left
            window.scrollTo({ top: window.scrollY, behavior: 'instant' });
            this.scrollPositions.set(this.key, window.scrollY);
            if (push) {
                this.key = this.newKey();
                this.index += 1;
                history.pushState({ pageKey: this.key, pageIndex: this.index }, '', url.href);
            } else {
                this.key = key;
                this.index = index;
            }
            this.path = url.pathname;
            this.show(next, url, top);
        });

        transition.updateCallbackDone.catch(() => location.assign(url.href));
        transition.ready.catch(() => {});
        transition.finished.finally(() => {
            if (id !== this.navigationId) return;
            root.removeAttribute('data-nav-back');
            root.classList.remove('page-entering');
            this.finishProgress();
        }).catch(() => {});
    }

    show(next, url, top) {
        document.title = next.title;
        ['meta[name="description"]', 'link[rel="canonical"]'].forEach(selector => {
            const current = document.head.querySelector(selector);
            const incoming = next.head.querySelector(selector);
            if (current && incoming) current.replaceWith(document.adoptNode(incoming));
        });

        document.head.querySelectorAll('style[data-page-style]').forEach(style => style.remove());
        next.head.querySelectorAll('style').forEach(style => {
            style.dataset.pageStyle = '';
            document.head.appendChild(document.adoptNode(style));
        });

        const inlineScripts = [...next.body.querySelectorAll('script')]
            .filter(script => !script.src)
            .map(script => script.textContent);
        next.body.querySelectorAll('script').forEach(script => script.remove());

        renewPageLife();
        document.documentElement.classList.add('page-entering');
        document.body.className = next.body.className;
        document.body.removeAttribute('style');
        document.body.replaceChildren(...[...next.body.childNodes].map(node => document.adoptNode(node)));

        inlineScripts.forEach(code => {
            try {
                new Function(code)();
            } catch (error) {
                console.error(error);
            }
        });
        startPage();

        const target = url.hash && document.getElementById(url.hash.slice(1));
        const place = () => {
            if (target) target.scrollIntoView({ behavior: 'instant' });
            else window.scrollTo({ top, behavior: 'instant' });
        };
        place();
        requestAnimationFrame(place);

        // the first screen arrives finished; lower content still fades in on scroll
        document.querySelectorAll('[data-animate]').forEach(el => {
            if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add('animated');
        });

        const main = document.querySelector('main');
        if (main) {
            main.tabIndex = -1;
            main.focus({ preventScroll: true });
        }
    }
}

// Set up everything that belongs to the current page
function startPage() {
    new PalettePicker();
    new Navigation();
    new Animator();
    new FormHandler();
    new ProjectCarousel();
    new GallerySlider();
    new FullscreenToggle();
    new HeroSlider(new HeroIntro());
}

// Copy email button on the contact page
document.addEventListener('click', (e) => {
    const button = e.target.closest('.copy-email');
    if (!button) return;
    navigator.clipboard.writeText(button.dataset.copy).then(() => {
        const label = button.querySelector('span');
        label.textContent = 'Copied';
        clearTimeout(button.copyTimer);
        button.copyTimer = setTimeout(() => { label.textContent = 'Copy'; }, 1500);
    });
});

// My Work: open a project in the panel over the page
function closeWorkDialog() {
    const dialog = document.getElementById('workDialog');
    if (dialog && dialog.open) dialog.close();
}

document.addEventListener('click', (e) => {
    const dialog = document.getElementById('workDialog');
    if (!dialog) return;

    const card = e.target.closest('.work-card, a[data-page]');
    if (card) {
        e.preventDefault();
        const d = card.dataset;
        const frame = dialog.querySelector('.work-frame');
        const summary = dialog.querySelector('.work-summary');
        dialog.querySelector('.work-title').textContent = d.title;

        // a project with its own page: show that page inside the panel
        if (d.page) {
            frame.title = d.title;
            frame.src = `${d.page}?embed`;
            frame.hidden = false;
            summary.hidden = true;
            dialog.classList.add('is-page');
            dialog.showModal();
            return;
        }

        frame.hidden = true;
        summary.hidden = false;
        dialog.classList.remove('is-page');
        dialog.style.setProperty('--work-color', card.style.getPropertyValue('--work-color'));
        const cover = dialog.querySelector('.work-cover');
        const img = cover.querySelector('img');
        const cardImg = card.querySelector('.work-card-img, .work-card-cc .vrui-app img');
        if (cardImg) {
            img.src = cardImg.currentSrc || cardImg.src;
            img.alt = d.alt || d.title;
        } else {
            img.removeAttribute('src');
            img.alt = '';
        }
        cover.classList.toggle('has-image', Boolean(cardImg));
        cover.querySelector('i').className = `fas ${d.icon || ''}`;
        dialog.querySelector('.work-text').textContent = d.text;
        const tools = dialog.querySelector('.work-tools');
        tools.replaceChildren(...d.tools.split(',').map(t => {
            const li = document.createElement('li');
            li.textContent = t.trim();
            return li;
        }));
        dialog.querySelector('.work-github').href = d.github || '';
        dialog.querySelector('.work-github').style.display = d.github ? '' : 'none';
        dialog.showModal();
        return;
    }

    // close with the X or a click on the dark area outside the panel
    if (e.target.closest('.work-close') || e.target === dialog) dialog.close();
});

// unload the project page on close so its video stops
document.addEventListener('close', (e) => {
    if (!e.target.matches || !e.target.matches('.work-dialog')) return;
    const frame = e.target.querySelector('.work-frame');
    if (frame && !frame.hidden) frame.src = 'about:blank';
}, true);

// Esc pressed inside the project page closes the panel
window.addEventListener('message', (e) => {
    if (e.origin === location.origin && e.data === 'work-close') closeWorkDialog();
});

if (document.documentElement.hasAttribute('data-embed') && window.parent !== window) {
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !document.querySelector('dialog[open]')) window.parent.postMessage('work-close', location.origin === 'null' ? '*' : location.origin);
    });
}

// My Work tiles: shrink a little while scrolling, spring back when it stops
(function () {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cards = [], last = 0, vel = 0, smooth = 0, running = false;

    function tick() {
        const v = window.scrollY - last;
        last = window.scrollY;
        vel += (v - vel) * 0.2;
        smooth += (Math.min(Math.abs(v), 40) - smooth) * 0.15;
        const scale = 1 - Math.min(smooth / 40, 1) * 0.12;
        cards.forEach((card) => {
            card.style.scale = scale.toFixed(3);
        });
        if (smooth > 0.05 || Math.abs(vel) > 0.05) {
            requestAnimationFrame(tick);
        } else {
            running = false;
            cards.forEach((card) => { card.style.scale = ''; });
        }
    }

    last = window.scrollY;
    window.addEventListener('scroll', () => {
        if (running) return;
        cards = [...document.querySelectorAll('.work-card')];
        if (!cards.length || reduce.matches) { last = window.scrollY; return; }
        running = true;
        requestAnimationFrame(tick);
    }, { passive: true });
})();

// About panel: the menu's About link slides a panel in from the right
// and pushes the page to the left, instead of opening a new page
class AboutPanel {
    constructor() {
        if (document.documentElement.hasAttribute('data-embed')) return;
        this.stack = [];
        this.current = null;
        // About and Contact: the menu link slides a panel in from the right
        this.panels = [
            this.make('aboutPanel', 'About Tamim', 'about-details.html', `
                        <img class="about-photo" src="assets/n1-clean.webp" alt="Tamim">
                        <p>I turn what people need into working software. At Federation University Australia I built Cloud Control, a six-episode game that teaches students about vaping.</p>
                        <p>It started with a degree in Computer Science and Engineering, where I built my first real projects: an Android app for a farming company and a healthcare platform for doctors and patients.</p>
            <p>In 2023 I moved to Ballarat for a Master of Technology at Federation University Australia. Outside class, I worked in customer service, supported students as a Residential Advisor and led the Student Senate as Chair.</p>
            <p>My Master's project was a virtual reality app for VicHealth that shows young people how vaping harms the body. That work led the University to hire me for Cloud Control.</p>
            <h2 class="about-panel-h">Experience</h2>
            <ul class="about-panel-list">
                <li><span>2026</span><div><b>ICT Systems Project Officer</b><small>Federation University</small></div></li>
                <li><span>2025 &ndash; 2026</span><div><b>Project IT Officer</b><small>Federation University</small></div></li>
                <li><span>2024</span><div><b>Developer and Scrum Master</b><small>Federation University, internship</small></div></li>
                <li><span>2022</span><div><b>Web Developer</b><small>North South University, internship</small></div></li>
                <li><span>2020</span><div><b>Mobile App Developer</b><small>Agro Ltd, internship</small></div></li>
            </ul>
            <h2 class="about-panel-h">Leadership</h2>
            <ul class="about-panel-list">
                <li><span>2024</span><div><b>Student Senate Representative and Chair</b><small>Federation University</small></div></li>
                <li><span>2023 &ndash; 2024</span><div><b>Student Residential Advisor</b><small>Federation University</small></div></li>
                <li><span>2023 &ndash; 2024</span><div><b>Crew Member</b><small>Ballarat Association of Residential Students</small></div></li>
            </ul>
            <h2 class="about-panel-h">Customer Service</h2>
            <ul class="about-panel-list">
                <li><span>2023 &ndash; 2025</span><div><b>Front of House</b><small>The Pancake Kitchen, Ballarat</small></div></li>
                <li><span>2023 &ndash; 2024</span><div><b>Customer Service Representative</b><small>Dusk Wendouree</small></div></li>
                <li><span>2023 &ndash; 2024</span><div><b>Customer Service Volunteer</b><small>The Salvation Army, Ballarat</small></div></li>
            </ul>`),
            this.make('contactPanel', 'Contact Tamim', 'contact.html', `
            <span class="section-tag">Contact</span>
            <h2 class="about-panel-title">Let's Connect</h2>
            <div class="contact-methods">
                <div class="contact-method">
                    <div class="method-details">
                        <span class="method-label">Email</span>
                        <a href="mailto:tamim.hasan9607@gmail.com">tamim.hasan9607@gmail.com</a>
                    </div>
                    <button type="button" class="copy-email" data-copy="tamim.hasan9607@gmail.com" aria-label="Copy email address">
                        <i class="far fa-copy" aria-hidden="true"></i><span>Copy</span>
                    </button>
                </div>
            </div>
            <div class="social-buttons">
                <a href="https://github.com/tamimhasan9607" target="_blank" rel="noopener noreferrer" class="social-button" aria-label="GitHub"><i class="fab fa-github" aria-hidden="true"></i></a>
                <a href="https://linkedin.com/in/tamim9607" target="_blank" rel="noopener noreferrer" class="social-button" aria-label="LinkedIn"><i class="fab fa-linkedin-in" aria-hidden="true"></i></a>
            </div>
            <form class="contact-form" action="https://formspree.io/f/mbdapydr" method="POST">
                <div class="form-group">
                    <label for="cpName">Name</label>
                    <input type="text" id="cpName" name="name" placeholder="Your name" required>
                </div>
                <div class="form-group">
                    <label for="cpEmail">Email</label>
                    <input type="email" id="cpEmail" name="email" placeholder="youremail@example.com" required>
                </div>
                <div class="form-group">
                    <label for="cpMessage">Message</label>
                    <textarea id="cpMessage" name="message" rows="4" placeholder="Tell me about your project..." required></textarea>
                </div>
                <input type="hidden" name="_replyto" value="tamim.hasan9607@gmail.com">
                <button type="submit" class="btn btn-primary btn-full">
                    <span>Send Message</span> <i class="fas fa-paper-plane"></i>
                </button>
            </form>
            <div class="toast"><i class="fas fa-check-circle"></i><span>Message sent successfully!</span></div>`, true),
            this.make('projectsPanel', 'Projects', '#projects', `
            <div class="proj-grid">
                <a class="proj-item" href="cloud-control-project.html"><span class="proj-icon"><img src="assets/cc/koala-park.jpg" alt="" loading="lazy"></span>Cloud Control</a>
                <a class="proj-item" href="vr-project.html"><span class="proj-icon"><img src="assets/tiles/vr.jpg" alt="" loading="lazy"></span>Beyond the Vape</a>
                <a class="proj-item" href="heartland-project.html"><span class="proj-icon"><img src="assets/tiles/heartland.jpg" alt="" loading="lazy"></span>Heartland Equestrian App</a>
                <a class="proj-item" href="ev-project.html"><span class="proj-icon"><img src="assets/tiles/ev.jpg" alt="" loading="lazy"></span>EV Adoption Analytics</a>
                <a class="proj-item" href="fhir-project.html"><span class="proj-icon"><img src="assets/tiles/fhir.jpg" alt="" loading="lazy"></span>FHIR Patient Lookup</a>
                <a class="proj-item" href="car-insurance-project.html"><span class="proj-icon"><img src="assets/tiles/car.jpg" alt="" loading="lazy"></span>Car Insurance Claims</a>
                <a class="proj-item" href="biometrics-project.html"><span class="proj-icon"><img src="assets/tiles/biometrics.jpg" alt="" loading="lazy"></span>Biometrics and Privacy</a>
                <a class="proj-item" href="supply-chain-project.html"><span class="proj-icon"><img class="art" src="assets/tiles/supply-art.png" alt="" loading="lazy"></span>Supply Chain Optimization</a>
                <a class="proj-item" href="cardio-project.html"><span class="proj-icon"><img class="art" src="assets/tiles/cardio-art.png" alt="" loading="lazy"></span>Cardio Predict</a>
                <a class="proj-item" href="covid-project.html"><span class="proj-icon"><img class="art" src="assets/tiles/covid-art.png" alt="" loading="lazy"></span>COVID-19 and TB Classification</a>
                <a class="proj-item" href="nsu-web-project.html"><span class="proj-icon"><i class="fas fa-stethoscope" aria-hidden="true"></i></span>Doctor and Patient Platform</a>
                <a class="proj-item" href="agro-app-project.html"><span class="proj-icon"><i class="fas fa-mobile-screen" aria-hidden="true"></i></span>Stock and Staff App</a>
            </div>`, false, 'Projects'),
            this.make('projectViewer', 'Project', '#project-view', `<iframe class="proj-frame" title="Project"></iframe>`, false, 'Project')
        ];
        this.setupViewer(this.panels[3]);
        const contact = this.panels[1].el;
        new FormHandler(contact.querySelector('form'), contact.querySelector('.toast'));

        // Capture phase, so the page router never sees a panel menu click
        document.addEventListener('click', (e) => {
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            // A project icon opens its page inside a window, not a new page
            const item = e.target.closest?.('.proj-item, [data-open-project]');
            if (item) {
                e.preventDefault();
                e.stopPropagation();
                const href = item.getAttribute('href');
                // Already open: bring that project to the front
                const same = this.stack.find(p => p.viewer && p.page === href);
                if (same) { this.open(same, true); return; }
                // Otherwise use a closed project window, or make a new one
                let viewer = this.panels.find(p => p.viewer && !this.stack.includes(p));
                if (!viewer) {
                    viewer = this.make('projectViewer' + this.panels.length, 'Project', '#project-view', `<iframe class="proj-frame" title="Project"></iframe>`, false, 'Project');
                    this.panels.push(viewer);
                    this.setupViewer(viewer);
                }
                viewer.page = href;
                const name = item.dataset.title || item.textContent.trim();
                viewer.el.querySelector('.panel-bar b').textContent = name;
                const frame = viewer.el.querySelector('.proj-frame');
                frame.title = name;
                frame.src = `${href}?embed`;
                // Each new project window sits a little lower and to the right
                const n = this.stack.filter(p => p.viewer).length;
                viewer.el.style.translate = n ? `${n * 28}px ${n * 28}px` : '';
                // Like a Mac: the windows already open stay behind
                this.open(viewer, true);
                return;
            }
            const link = e.target.closest?.('.nav-menu a[href], .dock a[href]');
            const panel = link && this.panels.find(p => link.getAttribute('href').endsWith(p.href));
            if (panel) {
                e.preventDefault();
                e.stopPropagation();
                // About and Contact open on top of the project windows, outside Stage Manager
                if (panel === this.panels[0] || panel === this.panels[1]) {
                    if (this.overlay === panel) this.hideOverlay();
                    else this.showOverlay(panel);
                    return;
                }
                this.hideOverlay();
                if (this.current === panel) this.closePanel(panel);
                else this.open(panel, this.stack.includes(panel));
                return;
            }
            if (!this.stack.length && !this.overlay) return;
            if (e.target.closest('.navbar a[href]')) {
                this.close();
                return;
            }
            // A click outside About or Contact closes it, and nothing else
            if (this.overlay && !e.target.closest('.navbar, .dock')) {
                if (!this.overlay.el.contains(e.target)) this.hideOverlay();
                return;
            }
            // Like Stage Manager: a click on the empty desktop moves every window to the previews
            // (the press must start on the desktop too: a preview grows away from under the pointer)
            if (this.stack.length && window.innerWidth > 768 && !this.pressOnWindow && !e.target.closest('.about-panel, .navbar, .dock, a, button')) {
                // A second click brings the last window back, like on a Mac
                this.desktop = !this.desktop;
                this.update();
            }
        }, true);
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            if (this.overlay) this.hideOverlay();
            else if (this.current) this.closePanel(this.current);
        });
        // Esc pressed inside a project page closes its window
        window.addEventListener('message', (e) => {
            if (e.origin === location.origin && e.data === 'work-close' && this.current && !this.overlay) this.closePanel(this.current);
        });
        window.addEventListener('popstate', () => this.close());
        window.addEventListener('resize', () => this.update());
        document.addEventListener('pointerdown', (e) => { this.pressOnWindow = Boolean(e.target.closest?.('.about-panel')); }, true);
    }

    make(id, label, href, html, left = false, title = '') {
        const el = document.createElement('aside');
        el.className = left ? 'about-panel contact-panel' : title ? 'about-panel projects-panel' : 'about-panel';
        el.id = id;
        el.setAttribute('aria-label', label);
        el.setAttribute('aria-hidden', 'true');
        el.inert = true;
        el.innerHTML = `<div class="panel-bar"><b>${title || (left ? 'Contact' : 'About')}</b><button type="button" class="about-panel-close" aria-label="Close"><i class="fas fa-xmark" aria-hidden="true"></i></button></div>` + html;
        document.body.appendChild(el);
        el.querySelector('.about-panel-close').addEventListener('click', () => this.closePanel(this.panels.find(p => p.el === el)));
        // Clicking a window behind another brings it to the front
        el.addEventListener('pointerdown', () => {
            const panel = this.panels.find(p => p.el === el);
            if (panel && this.stack.includes(panel) && this.current !== panel) this.open(panel, true);
        });
        // Resize from any edge or corner, like a Mac window
        const EDGE = 7;
        const edgeAt = (e) => {
            const overlay = el.classList.contains('is-overlay');
            if (window.innerWidth <= 768 || (!overlay && (document.documentElement.classList.contains('stage') || !el.classList.contains('is-front')))) return '';
            const r = el.getBoundingClientRect();
            const t = e.clientY - r.top, b = r.bottom - e.clientY, l = e.clientX - r.left, rt = r.right - e.clientX;
            // Corners get a bigger grab area, since the window's rounded corners are cut away
            const C = 13;
            if (Math.min(t, b) < C && Math.min(l, rt) < C) return (t < b ? 'n' : 's') + (l < rt ? 'w' : 'e');
            const v = t < EDGE ? 'n' : b < EDGE ? 's' : '';
            const h = l < EDGE ? 'w' : rt < EDGE ? 'e' : '';
            return v + h;
        };
        const CURSOR = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', ne: 'nesw-resize', sw: 'nesw-resize', nw: 'nwse-resize', se: 'nwse-resize' };
        el.addEventListener('pointermove', (e) => { if (!el.classList.contains('is-resizing') && !el.classList.contains('is-dragging')) el.style.cursor = CURSOR[edgeAt(e)] || ''; });
        el.addEventListener('pointerdown', (e) => {
            const dir = e.button === 0 ? edgeAt(e) : '';
            if (!dir) return;
            e.preventDefault();
            e.stopPropagation();
            const r = el.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
            el.setPointerCapture(e.pointerId);
            el.classList.add('is-resizing', 'is-moved');
            const move = (ev) => {
                const dx = ev.clientX - x0, dy = ev.clientY - y0;
                let L = r.left, T = r.top, R = r.right, B = r.bottom;
                if (dir.includes('w')) L = Math.min(Math.max(r.left + dx, 0), R - 340);
                if (dir.includes('e')) R = Math.max(Math.min(r.right + dx, window.innerWidth), L + 340);
                if (dir.includes('n')) T = Math.min(Math.max(r.top + dy, 50), B - 260);
                if (dir.includes('s')) B = Math.max(Math.min(r.bottom + dy, window.innerHeight - 8), T + 260);
                Object.assign(el.style, { width: (R - L) + 'px', height: (B - T) + 'px', bottom: 'auto', maxHeight: 'none' });
                // Shift the window so its edges land where the pointer put them
                const [sx = 0, sy = 0] = (el.style.translate || '0px 0px').split(' ').map(parseFloat);
                const nr = el.getBoundingClientRect();
                el.style.translate = `${sx + L - nr.left}px ${(sy || 0) + T - nr.top}px`;
            };
            const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.classList.remove('is-resizing'); };
            el.addEventListener('pointermove', move);
            el.addEventListener('pointerup', up);
        }, true);
        // Drag the window by its title bar, like a Mac window
        const bar = el.querySelector('.panel-bar');
        bar.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 || e.target.closest('button') || window.innerWidth <= 768 || (document.documentElement.classList.contains('stage') && !el.classList.contains('is-overlay'))) return;
            const [sx = 0, sy = 0] = (el.style.translate || '0px 0px').split(' ').map(parseFloat);
            const r = el.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
            bar.setPointerCapture(e.pointerId);
            el.classList.add('is-dragging', 'is-moved');
            const move = (ev) => {
                const dx = Math.min(Math.max(ev.clientX - x0, -r.left), window.innerWidth - r.right);
                const dy = Math.min(Math.max(ev.clientY - y0, 50 - r.top), window.innerHeight - r.top - 40);
                el.style.translate = `${sx + dx}px ${sy + (dy || 0)}px`;
            };
            const up = () => { bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); el.classList.remove('is-dragging'); };
            bar.addEventListener('pointermove', move);
            bar.addEventListener('pointerup', up);
        });
        return { el, href, left, center: Boolean(title) };
    }

    hide(panel) {
        // A Projects or project window keeps its spot and size while it fades out,
        // instead of jumping back to its starting place first
        if (panel.el.classList.contains('projects-panel') && panel.el.classList.contains('is-open')) {
            const r = panel.el.getBoundingClientRect();
            Object.assign(panel.el.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, right: 'auto', bottom: 'auto', margin: '0', maxHeight: 'none', translate: 'none' });
        }
        panel.el.classList.remove('is-open', 'is-front', 'is-overlay');
        setTimeout(() => { if (!panel.el.classList.contains('is-open')) { Object.assign(panel.el.style, { translate: '', width: '', height: '', bottom: '', maxHeight: '', left: '', top: '', right: '', margin: '' }); panel.el.classList.remove('is-moved'); } }, 600);
        panel.el.setAttribute('aria-hidden', 'true');
        panel.el.inert = true;
    }

    open(panel, keep = false) {
        this.desktop = false;
        if (!this.stack) this.stack = [];
        // A new window replaces the open ones, unless it opens on top of them
        if (!keep) {
            this.stack.filter(p => p !== panel).forEach(p => this.hide(p));
            this.stack = [];
        }
        // Page changes can replace the body's children, so put the panels back
        this.panels.forEach(p => {
            if (!p.el.isConnected) {
                document.body.appendChild(p.el);
                p.el.getBoundingClientRect(); // let it start from the closed spot, so it slides in
            }
        });
        this.stack = this.stack.filter(p => p !== panel).concat(panel);
        // Reopened soon after closing: drop the spot it was held at while fading out
        if (panel.el.classList.contains('projects-panel') && !panel.el.classList.contains('is-open')) {
            Object.assign(panel.el.style, { left: '', top: '', right: '', bottom: '', margin: '', maxHeight: '' });
            if (!panel.el.classList.contains('is-moved')) Object.assign(panel.el.style, { width: '', height: '' });
        }
        panel.el.classList.add('is-open');
        panel.el.setAttribute('aria-hidden', 'false');
        panel.el.inert = false;
        this.update();
        document.querySelectorAll('.nav-menu.active').forEach(menu => menu.classList.remove('active'));
        document.querySelectorAll('.hamburger.active').forEach(btn => btn.classList.remove('active'));
    }

    // A project window: back dot returns to the Projects window
    setupViewer(viewer) {
        viewer.viewer = true;
        viewer.el.classList.add('proj-viewer');
        viewer.el.querySelector('.panel-bar').insertAdjacentHTML('beforeend', '<button type="button" class="proj-back" aria-label="Back to Projects"><i class="fas fa-chevron-left" aria-hidden="true"></i></button>');
        viewer.el.querySelector('.proj-back').addEventListener('click', () => {
            this.closePanel(viewer);
            this.open(this.panels[2], true);
        });
    }

    // Front window on top, and the dock dots for every open window
    update() {
        // Remember where each open window is, so it can glide to its new spot
        const before = new Map();
        this.panels.forEach(p => { if (p.el.classList.contains('is-open')) before.set(p, p.el.getBoundingClientRect()); });
        this.layout();
        if (window.innerWidth <= 768) return;
        const html = document.documentElement;
        html.classList.add('flipping');
        clearTimeout(this.flipTimer);
        this.flipTimer = setTimeout(() => html.classList.remove('flipping'), 380);
        before.forEach((a, p) => {
            if (!p.el.classList.contains('is-open')) return;
            const b = p.el.getBoundingClientRect();
            if (Math.abs(a.left - b.left) < 1 && Math.abs(a.top - b.top) < 1 && Math.abs(a.width - b.width) < 1) return;
            // One even scale for width and height, so nothing inside stretches while it moves
            const L = p.el.offsetLeft, T = p.el.offsetTop, W = p.el.offsetWidth;
            const at = r => `translate(${r.left - L}px, ${r.top - T}px) scale(${r.width / W})`;
            p.el.animate([
                { translate: 'none', transformOrigin: '0 0', transform: at(a) },
                { translate: 'none', transformOrigin: '0 0', transform: at(b) }
            ], { duration: 420, easing: 'cubic-bezier(0.25, 0.9, 0.25, 1)' });
        });
    }

    layout() {
        // Desktop shown: every open window waits as a preview
        const desk = Boolean(this.desktop && this.stack.length);
        this.stack.forEach((p, i) => { p.el.style.zIndex = 900 + i; p.el.classList.toggle('is-front', !desk && i === this.stack.length - 1); });
        // Stage Manager: with two or more windows, the others become previews on the left
        const stage = (this.stack.length > 1 || desk) && window.innerWidth > 768;
        document.documentElement.classList.toggle('stage', stage);
        // Previews keep the same real size as the front window and are only scaled down,
        // so a project page inside never has to re-lay itself out when it moves
        document.documentElement.style.setProperty('--stage-scale', (180 / Math.max(400, window.innerWidth - 290)).toFixed(4));
        document.documentElement.classList.toggle('desk-clear', stage && desk);
        (desk ? this.stack.slice() : this.stack.slice(0, -1)).reverse().forEach((p, i) => p.el.style.setProperty('--stage-y', `${100 + i * 140}px`));
        this.current = desk ? null : this.stack[this.stack.length - 1] || null;
        const html = document.documentElement;
        html.classList.toggle('about-open', this.stack.length > 0 || Boolean(this.overlay));
        html.classList.toggle('panel-left', this.overlay === this.panels[1]);
        html.classList.toggle('open-about', this.overlay === this.panels[0]);
        html.classList.toggle('open-contact', this.overlay === this.panels[1]);
        html.classList.toggle('open-projects', this.stack.some(p => p === this.panels[2] || p.viewer));
    }

    showOverlay(panel) {
        if (this.overlay && this.overlay !== panel) this.hide(this.overlay);
        if (!panel.el.isConnected) { document.body.appendChild(panel.el); panel.el.getBoundingClientRect(); }
        this.overlay = panel;
        panel.el.classList.add('is-open', 'is-overlay');
        panel.el.style.zIndex = 1000;
        panel.el.setAttribute('aria-hidden', 'false');
        panel.el.inert = false;
        this.update();
    }

    hideOverlay() {
        if (!this.overlay) return;
        this.hide(this.overlay);
        this.overlay = null;
        this.update();
    }

    closePanel(panel) {
        if (panel && panel === this.overlay) { this.hideOverlay(); return; }
        if (!panel || !this.stack) return;
        this.hide(panel);
        this.stack = this.stack.filter(p => p !== panel);
        this.update();
    }

    close() {
        this.desktop = false;
        if (this.overlay) { this.hide(this.overlay); this.overlay = null; }
        (this.stack || []).forEach(p => this.hide(p));
        this.stack = [];
        this.update();
    }
}

// Homepage: clicking a project window brings it to the front
document.addEventListener('click', (e) => {
    const win = e.target.closest('.stack-win');
    if (!win || win.dataset.pos === '3' || e.target.closest('a')) return;
    const wins = [...win.parentElement.children].sort((a, b) => a.dataset.pos - b.dataset.pos).filter(w => w !== win);
    [...wins, win].forEach((w, i) => { w.dataset.pos = i; });
});

// Initialize everything when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    startPage();
    new PageRouter();
    new AboutPanel();
    // Load the Projects folder pictures quietly after the page is ready, so opening the folder never waits on them
    window.addEventListener('load', () => setTimeout(() => {
        document.querySelectorAll('.proj-icon img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
    }, 2500), { once: true });
    // The intro text plays its entrance once on page load, then the class goes
    const intro = document.querySelector('.home-intro.is-entering');
    if (intro) intro.lastElementChild.addEventListener('animationend', () => intro.classList.remove('is-entering'), { once: true });
    const dockIn = document.querySelector('.dock.is-entering');
    if (dockIn) dockIn.addEventListener('animationend', (e) => {
        if (e.target !== dockIn) return;
        dockIn.classList.remove('is-entering');
        // Once the dock is in, each icon lifts and shows its name in turn, so visitors see what they are
        const items = [...dockIn.querySelectorAll('.dock-item')].filter((i) => !i.hidden && i.offsetParent);
        let n = 0, t = null;
        const next = () => {
            items.forEach((i) => i.classList.remove('is-peek'));
            if (n >= items.length) {
                // When the tour ends, About opens by itself and stays open, unless the visitor already opened something
                if (window.innerWidth > 768 && !document.documentElement.classList.contains('about-open')) {
                    dockIn.querySelector('a[href*="about"]')?.click();
                    // 2 seconds later the close dot pulses a few times, so visitors know they can close it
                    const dot = document.querySelector('#aboutPanel .about-panel-close');
                    if (dot) setTimeout(() => {
                        dot.classList.add('is-hint');
                        dot.addEventListener('animationend', () => dot.classList.remove('is-hint'), { once: true });
                    }, 2000);
                }
                return;
            }
            items[n++].classList.add('is-peek');
            t = setTimeout(next, 750);
        };
        // Stops as soon as the visitor reaches for the dock
        dockIn.addEventListener('pointerenter', () => { clearTimeout(t); items.forEach((i) => i.classList.remove('is-peek')); n = items.length; }, { once: true });
        t = setTimeout(next, 200);
    });
    // Featured project windows: each one moves by its title bar, resizes from any edge and closes on its own
    const feat = document.querySelector('.feat-win:not(.feat-back)');
    const back = document.querySelector('.feat-back');
    const wins = [feat, back].filter(Boolean);
    if (feat) {
        const EDGE = 8, MIN_W = 170, MIN_H = 190;
        const featDock = document.querySelector('.dock-featured');
        // The dock icon shows while a featured window is closed
        const sync = () => { if (featDock) featDock.hidden = !wins.some((w) => w.hidden); };
        // Play a short animation class, then run what comes after it
        const play = (el, cls, done) => {
            el.classList.add(cls);
            el.addEventListener('animationend', () => { el.classList.remove(cls); if (done) done(); }, { once: true });
        };
        // The window clicked last sits on top of the other one
        // After the page loads, each window plays its entrance once, then the class goes
        wins.forEach((w) => w.addEventListener('animationend', () => w.classList.remove('is-entering'), { once: true }));
        const toTop = (w) => wins.forEach((o) => o.classList.toggle('is-top', o === w));
        toTop(feat);
        // Put both windows back in their starting places
        const restack = () => {
            wins.forEach((w) => {
                w.classList.remove('is-placed');
                ['left', 'top', 'width', 'height'].forEach((p) => w.style.removeProperty(p));
                w.classList.remove('is-sized');
            });
            toTop(feat);
        };

        // Open and close
        wins.forEach((w) => {
            w.querySelector('.feat-close').addEventListener('click', () => {
                if (w.classList.contains('is-closing')) return;
                const wasShown = featDock && featDock.hidden;
                play(w, 'is-closing', () => {
                    w.hidden = true;
                    w.classList.remove('is-raised');
                    sync();
                    if (wasShown && featDock) play(featDock, 'is-arriving');
                });
            });
        });
        // The dock icon opens any closed one again, on top of any open windows
        if (featDock) featDock.addEventListener('click', () => {
            if (featDock.classList.contains('is-leaving')) return;
            restack();
            wins.forEach((w) => {
                w.classList.add('is-raised');
                if (w.hidden) { w.hidden = false; play(w, 'is-opening'); }
            });
            play(featDock, 'is-leaving', sync);
        });
        // Clicking anywhere else lets them go back behind the other windows
        document.addEventListener('pointerdown', (e) => {
            const inWin = wins.find((w) => w.contains(e.target));
            if (inWin) { toTop(inWin); return; }
            if (!e.target.closest('.dock-featured')) wins.forEach((w) => w.classList.remove('is-raised'));
        }, true);
        sync();

        // Moving and resizing, the same for each window
        const cursors = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', ne: 'nesw-resize', sw: 'nesw-resize', nw: 'nwse-resize', se: 'nwse-resize' };
        wins.forEach((win) => {
            const bar = win.querySelector('.feat-bar');
            // Swap the centred start position for plain pixels, so moving and resizing are simple
            const place = () => {
                if (win.classList.contains('is-placed')) return;
                // A tilted window straightens when it is first moved, keeping its centre in place
                const r = win.getBoundingClientRect(), p = win.offsetParent.getBoundingClientRect();
                const w = win.offsetWidth, h = win.offsetHeight;
                win.style.left = `${r.left + r.width / 2 - w / 2 - p.left}px`;
                win.style.top = `${r.top + r.height / 2 - h / 2 - p.top}px`;
                win.style.width = `${w}px`;
                win.classList.add('is-placed');
            };
            const edgeAt = (e) => {
                if (window.innerWidth <= 768) return '';
                const r = win.getBoundingClientRect();
                // Rounded corners get a bigger grab area, like the other windows
                const top = e.clientY - r.top, bottom = r.bottom - e.clientY, left = e.clientX - r.left, right = r.right - e.clientX;
                const near = (a, b) => a < 16 && b < 16;
                if (near(top, left)) return 'nw';
                if (near(top, right)) return 'ne';
                if (near(bottom, left)) return 'sw';
                if (near(bottom, right)) return 'se';
                let d = '';
                if (top < EDGE) d += 'n'; else if (bottom < EDGE) d += 's';
                if (left < EDGE) d += 'w'; else if (right < EDGE) d += 'e';
                return d;
            };
            win.addEventListener('pointermove', (e) => {
                if (win.classList.contains('is-dragging') || win.classList.contains('is-resizing')) return;
                win.style.cursor = cursors[edgeAt(e)] || '';
            });
            win.addEventListener('pointerdown', (e) => {
                if (e.button !== 0 || window.innerWidth <= 768 || e.target.closest('.feat-close')) return;
                const dir = edgeAt(e);
                const onBar = !dir && bar.contains(e.target);
                if (!dir && !onBar) return;
                e.preventDefault();
                place();
                const r = win.getBoundingClientRect();
                const sx = e.clientX, sy = e.clientY;
                const l0 = parseFloat(win.style.left), t0 = parseFloat(win.style.top), w0 = r.width, h0 = r.height;
                const top = 44, vw = window.innerWidth, vh = window.innerHeight;
                win.setPointerCapture(e.pointerId);
                win.classList.add(dir ? 'is-resizing' : 'is-dragging');
                const move = (ev) => {
                    let dx = ev.clientX - sx, dy = ev.clientY - sy;
                    if (!dir) {
                        dx = Math.min(vw - r.right, Math.max(-r.left, dx));
                        dy = Math.min(vh - r.bottom, Math.max(top - r.top, dy));
                        win.style.left = `${l0 + dx}px`;
                        win.style.top = `${t0 + dy}px`;
                        return;
                    }
                    let w = w0, h = h0, l = l0, t = t0;
                    if (dir.includes('e')) w = Math.min(vw - r.left, Math.max(MIN_W, w0 + dx));
                    if (dir.includes('w')) { w = Math.min(r.right, Math.max(MIN_W, w0 - dx)); l = l0 + (w0 - w); }
                    if (dir.includes('s')) h = Math.min(vh - r.top, Math.max(MIN_H, h0 + dy));
                    if (dir.includes('n')) { h = Math.min(r.bottom - top, Math.max(MIN_H, h0 - dy)); t = t0 + (h0 - h); }
                    win.style.width = `${w}px`;
                    win.style.left = `${l}px`;
                    if (dir.includes('n') || dir.includes('s')) { win.style.height = `${h}px`; win.style.top = `${t}px`; win.classList.add('is-sized'); }
                };
                const up = () => {
                    win.classList.remove('is-dragging', 'is-resizing');
                    win.removeEventListener('pointermove', move);
                    win.removeEventListener('pointerup', up);
                    win.removeEventListener('pointercancel', up);
                };
                win.addEventListener('pointermove', move);
                win.addEventListener('pointerup', up);
                win.addEventListener('pointercancel', up);
            });
        });
    }
});

