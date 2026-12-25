/**
 * Lifevuww Unified Motion Engine
 * Integrates:
 *  - Lenis (smooth wheel scroll synced to GSAP ticker + modal/drag guards)
 *  - GSAP + ScrollTrigger (hero, auth, showcase, bento, and app panel choreography)
 *  - Motion (Framer Motion DOM spring micro-interactions for buttons, dock, tabs, capsules, modals)
 *
 * Performance & Accessibility:
 *  - Animates compositor-friendly properties only (transform & opacity)
 *  - Strictly honors prefers-reduced-motion: reduce (always resolves to clean final visible state)
 */
(function () {
    'use strict';

    const root = document.documentElement;
    const mqReduce = window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : { matches: false };
    const canHover = !!(
        window.matchMedia &&
        window.matchMedia('(hover: hover) and (pointer: fine)').matches
    );

    const state = {
        gsap: false,
        scrollTrigger: false,
        lenis: false,
        motion: false,
        reducedMotion: !!mqReduce.matches,
        lenisInstance: null,
        motionApi: null
    };

    const LVMotion = {
        get lenis() {
            return state.lenisInstance;
        },
        get ready() {
            return state.gsap || state.lenis || state.motion;
        },
        status() {
            return {
                gsap: state.gsap,
                scrollTrigger: state.scrollTrigger,
                lenis: state.lenis,
                motion: state.motion,
                reducedMotion: !!mqReduce.matches
            };
        },
        animate(target, keyframes, options) {
            if (!target || mqReduce.matches) return null;
            if (state.motionApi && typeof state.motionApi.animate === 'function') {
                try {
                    return state.motionApi.animate(target, keyframes, options);
                } catch (_) {
                    return null;
                }
            }
            return null;
        },
        springPulse(el, peakScale) {
            if (!el || mqReduce.matches) return;
            const peak = typeof peakScale === 'number' ? peakScale : 1.055;
            if (state.motionApi && typeof state.motionApi.animate === 'function') {
                state.motionApi.animate(
                    el,
                    { scale: [1, peak, 1] },
                    { type: 'spring', stiffness: 460, damping: 22 }
                );
            } else if (window.gsap) {
                window.gsap.fromTo(
                    el,
                    { scale: 1 },
                    {
                        scale: peak,
                        duration: 0.14,
                        yoyo: true,
                        repeat: 1,
                        ease: 'power2.out',
                        clearProps: 'transform'
                    }
                );
            }
        },
        revealTabPane(pane) {
            if (!pane || mqReduce.matches) return;
            if (state.motionApi && typeof state.motionApi.animate === 'function') {
                state.motionApi.animate(
                    pane,
                    { opacity: [0, 1], y: [10, 0] },
                    { type: 'spring', stiffness: 360, damping: 30 }
                );
            } else if (window.gsap) {
                window.gsap.fromTo(
                    pane,
                    { opacity: 0, y: 10 },
                    {
                        opacity: 1,
                        y: 0,
                        duration: 0.34,
                        ease: 'power2.out',
                        clearProps: 'transform,opacity'
                    }
                );
            }
        }
    };

    window.LVMotion = LVMotion;

    /* ============================================================
       1. LENIS SMOOTH SCROLL (Desktop wheel inertia, native touch)
       ============================================================ */
    function initLenis() {
        if (mqReduce.matches) return null;
        if (typeof window.Lenis !== 'function') return null;

        // Auth pages are single-viewport centered forms; only enable Lenis on scrollable pages
        const isAuthPage = document.body.classList.contains('lv-auth-body');
        if (isAuthPage) return null;

        const lenis = new window.Lenis({
            duration: 1.05,
            easing: function (t) {
                return Math.min(1, 1.001 - Math.pow(2, -10 * t));
            },
            orientation: 'vertical',
            gestureOrientation: 'vertical',
            smoothWheel: true,
            wheelMultiplier: 0.95,
            touchMultiplier: 1.5,
            autoRaf: false,
            prevent: function (node) {
                if (
                    document.body.classList.contains('modal-open') ||
                    document.body.classList.contains('is-reordering-active')
                ) {
                    return true;
                }
                if (!node || typeof node.closest !== 'function') return false;
                if (
                    node.closest(
                        '.modal, [data-lenis-prevent], #cpResultsList, .mobile-more-drawer, .filter-pills-category'
                    )
                ) {
                    return true;
                }
                let cur = node;
                while (cur && cur !== document.body && cur !== document.documentElement) {
                    if (cur.scrollHeight > cur.clientHeight + 2) {
                        const oy = window.getComputedStyle(cur).overflowY;
                        if (oy === 'auto' || oy === 'scroll') return true;
                    }
                    cur = cur.parentElement;
                }
                return false;
            }
        });

        state.lenis = true;
        state.lenisInstance = lenis;
        window.lvLenis = lenis;

        // Sync Lenis cleanly with GSAP ticker + ScrollTrigger when available
        if (window.gsap) {
            if (window.ScrollTrigger) {
                lenis.on('scroll', window.ScrollTrigger.update);
            }
            window.gsap.ticker.add(function (time) {
                lenis.raf(time * 1000);
            });
            window.gsap.ticker.lagSmoothing(0);
        } else {
            let rafId = 0;
            const raf = function (time) {
                if (!state.lenisInstance) return;
                lenis.raf(time);
                rafId = requestAnimationFrame(raf);
            };
            rafId = requestAnimationFrame(raf);
            lenis._lvCancelRaf = function () {
                cancelAnimationFrame(rafId);
            };
        }

        // Pause Lenis automatically while Bootstrap modals or drag-to-reorder are active
        const syncLenisPause = function () {
            if (!state.lenisInstance) return;
            const shouldPause =
                document.body.classList.contains('modal-open') ||
                document.body.classList.contains('is-reordering-active');
            if (shouldPause) {
                state.lenisInstance.stop();
            } else {
                state.lenisInstance.start();
            }
        };

        document.addEventListener('show.bs.modal', function () {
            if (state.lenisInstance) state.lenisInstance.stop();
        });
        document.addEventListener('hidden.bs.modal', function () {
            if (state.lenisInstance) {
                state.lenisInstance.start();
                if (window.ScrollTrigger) window.ScrollTrigger.refresh();
            }
        });

        if (typeof MutationObserver === 'function') {
            const bodyObserver = new MutationObserver(syncLenisPause);
            bodyObserver.observe(document.body, {
                attributes: true,
                attributeFilter: ['class']
            });
        }

        // Smooth anchor navigation via Lenis (navbar links, internal hash jumps)
        document.addEventListener('click', function (e) {
            const link = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
            if (!link || !state.lenisInstance) return;
            const href = link.getAttribute('href');
            if (!href || href === '#') return;
            const target = document.querySelector(href);
            if (!target) return;
            e.preventDefault();
            const isLanding = document.body.classList.contains('landing-body');
            state.lenisInstance.scrollTo(target, {
                offset: isLanding ? -96 : -84,
                duration: 1.05
            });
            try {
                history.replaceState(null, '', href);
            } catch (_) {}
        });

        // Stop & destroy Lenis if user turns on reduced-motion dynamically
        if (typeof mqReduce.addEventListener === 'function') {
            mqReduce.addEventListener('change', function (ev) {
                state.reducedMotion = !!ev.matches;
                if (ev.matches && state.lenisInstance) {
                    if (state.lenisInstance._lvCancelRaf) state.lenisInstance._lvCancelRaf();
                    state.lenisInstance.destroy();
                    state.lenisInstance = null;
                    state.lenis = false;
                    window.lvLenis = null;
                }
            });
        }

        return lenis;
    }

    /* ============================================================
       2. GSAP + SCROLLTRIGGER CHOREOGRAPHY
       ============================================================ */
    function initGsap() {
        // Always release pending opacity guard first so nothing stays hidden
        root.classList.remove('lv-gsap-pending');

        if (!window.gsap) return;
        const gsap = window.gsap;
        const ScrollTrigger = window.ScrollTrigger || null;

        if (ScrollTrigger) {
            gsap.registerPlugin(ScrollTrigger);
            state.scrollTrigger = true;
        }
        state.gsap = true;

        const mm = gsap.matchMedia();

        mm.add('(prefers-reduced-motion: no-preference)', function () {
            const isLanding = document.body.classList.contains('landing-body');
            const isAuth = document.body.classList.contains('lv-auth-body');
            const isApp = !!document.querySelector('.app-layout');

            /* --- A. LANDING PAGE (index.php) --- */
            if (isLanding) {
                root.classList.add('lv-gsap-active');

                const navPill = document.querySelector('.lp-navbar-pill');
                const heroWords = document.querySelectorAll('.lp-hero-title .char-reveal');
                const heroSub = document.querySelector('.lp-hero-subtitle');
                const heroCtas = document.querySelectorAll('.lp-cta-group > *');
                const creationStage = document.getElementById('creationStage');

                // Prevent CSS charFadeIn from colliding with GSAP
                if (heroWords.length) {
                    gsap.set(heroWords, { animation: 'none' });
                }

                const heroTl = gsap.timeline({
                    defaults: { ease: 'power3.out' }
                });

                if (navPill) {
                    heroTl.fromTo(
                        navPill,
                        { opacity: 0, y: -14, xPercent: -50, x: 0 },
                        {
                            opacity: 1,
                            y: 0,
                            xPercent: -50,
                            x: 0,
                            duration: 0.46,
                            clearProps: 'transform,opacity'
                        },
                        0
                    );
                }

                if (heroWords.length) {
                    heroTl.fromTo(
                        heroWords,
                        { opacity: 0, y: 20 },
                        {
                            opacity: 1,
                            y: 0,
                            duration: 0.52,
                            stagger: 0.042,
                            clearProps: 'transform,opacity'
                        },
                        0.06
                    );
                }

                if (heroSub) {
                    heroTl.fromTo(
                        heroSub,
                        { opacity: 0, y: 14 },
                        {
                            opacity: 1,
                            y: 0,
                            duration: 0.44,
                            clearProps: 'transform,opacity'
                        },
                        '-=0.3'
                    );
                }

                if (heroCtas.length) {
                    heroTl.fromTo(
                        heroCtas,
                        { opacity: 0, y: 14 },
                        {
                            opacity: 1,
                            y: 0,
                            duration: 0.42,
                            stagger: 0.07,
                            clearProps: 'transform,opacity'
                        },
                        '-=0.3'
                    );
                }

                if (creationStage) {
                    heroTl.fromTo(
                        creationStage,
                        { opacity: 0, y: 16, scale: 0.985 },
                        {
                            opacity: 1,
                            y: 0,
                            scale: 1,
                            duration: 0.58,
                            ease: 'power2.out',
                            clearProps: 'transform,opacity'
                        },
                        '-=0.34'
                    );
                }

                if (ScrollTrigger) {
                    // Navbar scroll elevation
                    if (navPill) {
                        ScrollTrigger.create({
                            start: 'top -48',
                            end: 99999,
                            onEnter: function () {
                                navPill.classList.add('is-scrolled');
                            },
                            onLeaveBack: function () {
                                navPill.classList.remove('is-scrolled');
                            }
                        });
                    }

                    // Subtle scroll-linked aura depth on creation stage (does not touch hands/apple transforms)
                    const stageAura = document.querySelector('#creationStage .lp-stage-aura');
                    if (creationStage && stageAura) {
                        gsap.to(stageAura, {
                            scale: 1.18,
                            opacity: 0.6,
                            ease: 'none',
                            scrollTrigger: {
                                trigger: creationStage,
                                start: 'top 55%',
                                end: 'bottom top',
                                scrub: 0.6
                            }
                        });
                    }

                    // Flat Showcase Window rise entrance (zero rotateX skew)
                    const showcase = document.getElementById('lp-showcase');
                    if (showcase) {
                        gsap.from(showcase, {
                            opacity: 0,
                            y: 26,
                            duration: 0.66,
                            ease: 'power3.out',
                            clearProps: 'transform,opacity',
                            scrollTrigger: {
                                trigger: showcase,
                                start: 'top 90%',
                                once: true
                            }
                        });
                    }

                    // Rank Marquee strip entrance
                    const ranks = document.getElementById('lp-ranks');
                    if (ranks) {
                        gsap.from(ranks, {
                            opacity: 0,
                            y: 16,
                            duration: 0.52,
                            ease: 'power2.out',
                            clearProps: 'transform,opacity',
                            scrollTrigger: {
                                trigger: ranks,
                                start: 'top 94%',
                                once: true
                            }
                        });
                    }

                    // Bento Grid staggered reveal
                    const bentoCards = document.querySelectorAll('#lp-bento .landing-bento-item');
                    if (bentoCards.length) {
                        gsap.from(bentoCards, {
                            opacity: 0,
                            y: 28,
                            scale: 0.985,
                            duration: 0.62,
                            stagger: 0.09,
                            ease: 'power3.out',
                            clearProps: 'transform,opacity',
                            scrollTrigger: {
                                trigger: '#lp-bento',
                                start: 'top 88%',
                                once: true
                            }
                        });
                    }

                    // Closing CTA card settle
                    const closingCta = document.getElementById('lp-cta');
                    if (closingCta) {
                        gsap.from(closingCta, {
                            opacity: 0,
                            y: 24,
                            scale: 0.985,
                            duration: 0.62,
                            ease: 'power3.out',
                            clearProps: 'transform,opacity',
                            scrollTrigger: {
                                trigger: closingCta,
                                start: 'top 90%',
                                once: true
                            }
                        });
                    }
                }
            }

            /* --- B. AUTH PAGES (login.php, register.php) --- */
            if (isAuth) {
                const backLink = document.querySelector('.auth-back-top-left');
                const authShell = document.querySelector('.lv-auth-shell');
                if (authShell) {
                    gsap.set(authShell, { animation: 'none' });
                }
                const authChildren = document.querySelectorAll('.lv-auth-shell > *');
                const authTl = gsap.timeline({ defaults: { ease: 'power3.out' } });

                if (backLink) {
                    authTl.fromTo(
                        backLink,
                        { opacity: 0, x: -10 },
                        {
                            opacity: 1,
                            x: 0,
                            duration: 0.34,
                            clearProps: 'transform,opacity'
                        },
                        0
                    );
                }
                if (authChildren.length) {
                    authTl.fromTo(
                        authChildren,
                        { opacity: 0, y: 14 },
                        {
                            opacity: 1,
                            y: 0,
                            duration: 0.38,
                            stagger: 0.05,
                            clearProps: 'transform,opacity'
                        },
                        0.03
                    );
                }
            }

            /* --- C. LOGGED-IN APP PAGES (pages/*.php) --- */
            if (isApp) {
                const container = document.querySelector('.main-container');
                if (container) {
                    const panels = Array.from(
                        container.querySelectorAll(
                            ':scope > .page-header, :scope > .bento-panel, :scope > .row > [class*="col-"] > .bento-panel, :scope > .card-panel, :scope > .dashboard-hero, :scope > .world-hero-card'
                        )
                    );

                    const vh = window.innerHeight || 800;
                    const aboveFold = [];
                    const belowFold = [];

                    panels.forEach(function (el) {
                        const rect = el.getBoundingClientRect();
                        if (rect.top < vh * 0.96) {
                            aboveFold.push(el);
                        } else {
                            belowFold.push(el);
                        }
                    });

                    if (aboveFold.length) {
                        gsap.from(aboveFold.slice(0, 8), {
                            opacity: 0,
                            y: 14,
                            duration: 0.42,
                            stagger: 0.045,
                            ease: 'power2.out',
                            clearProps: 'transform,opacity'
                        });
                    }

                    if (belowFold.length && ScrollTrigger) {
                        ScrollTrigger.batch(belowFold, {
                            start: 'top 95%',
                            once: true,
                            onEnter: function (batch) {
                                gsap.fromTo(
                                    batch,
                                    { opacity: 0, y: 18 },
                                    {
                                        opacity: 1,
                                        y: 0,
                                        duration: 0.46,
                                        stagger: 0.05,
                                        ease: 'power2.out',
                                        clearProps: 'transform,opacity',
                                        overwrite: 'auto'
                                    }
                                );
                            }
                        });
                    }
                }
            }
        });

        // Refresh ScrollTrigger measurements once fonts & images finish settling
        window.addEventListener(
            'load',
            function () {
                if (window.ScrollTrigger) {
                    window.ScrollTrigger.refresh();
                }
            },
            { once: true }
        );
    }

    /* ============================================================
       3. MOTION (Framer Motion DOM) SPRING MICRO-INTERACTIONS
       ============================================================ */
    async function initMotion() {
        if (mqReduce.matches) return;

        let motionMod = null;
        try {
            motionMod = await import('https://cdn.jsdelivr.net/npm/motion@15.0.3/+esm');
        } catch (_) {
            // Graceful fallback when offline or CDN blocked
            return;
        }

        if (!motionMod || typeof motionMod.animate !== 'function') return;
        state.motion = true;
        state.motionApi = motionMod;

        const { animate } = motionMod;
        const pressSelector = [
            '.btn-core',
            '.lp-btn-adventure',
            '.lp-btn-capsule',
            '.lp-tab-btn',
            '.btn-filter-pill',
            '.hud-cmd-trigger',
            '.hud-btn-icon',
            '.hud-profile-btn',
            '.auth-back-top-left',
            '.btn-stepper'
        ].join(', ');

        // Tactile spring press on interactive buttons & pills
        let activePressedEl = null;

        document.addEventListener(
            'pointerdown',
            function (e) {
                if (mqReduce.matches) return;
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                const btn = e.target && e.target.closest ? e.target.closest(pressSelector) : null;
                if (!btn || btn.disabled || btn.classList.contains('disabled')) return;
                activePressedEl = btn;
                animate(
                    btn,
                    { scale: 0.975, y: 1 },
                    { type: 'spring', stiffness: 620, damping: 32 }
                );
            },
            { passive: true }
        );

        const releasePressed = function () {
            if (!activePressedEl) return;
            const btn = activePressedEl;
            activePressedEl = null;
            if (mqReduce.matches) return;
            animate(
                btn,
                { scale: 1, y: 0 },
                { type: 'spring', stiffness: 440, damping: 24 }
            );
        };

        document.addEventListener('pointerup', releasePressed, { passive: true });
        document.addEventListener('pointercancel', releasePressed, { passive: true });

        // Fine-pointer desktop micro-interactions (arrow nudges & magnetic dock spring lift)
        if (canHover) {
            document.addEventListener(
                'pointerenter',
                function (e) {
                    if (mqReduce.matches) return;
                    const t = e.target;
                    if (!t || typeof t.closest !== 'function') return;

                    // Arrow icon spring nudge on primary CTA & back links
                    const cta = t.closest('.lp-btn-adventure, .lp-btn-capsule, .auth-back-top-left');
                    if (cta && t === cta) {
                        const arrowR = cta.querySelector('.fa-arrow-right');
                        const arrowL = cta.querySelector('.fa-arrow-left');
                        if (arrowR) {
                            animate(arrowR, { x: 3 }, { type: 'spring', stiffness: 520, damping: 26 });
                        }
                        if (arrowL) {
                            animate(arrowL, { x: -3 }, { type: 'spring', stiffness: 520, damping: 26 });
                        }
                    }

                    // Floating Magnetic Dock spring lift on desktop
                    const dockItem = t.closest('.dock-item');
                    if (dockItem && t === dockItem) {
                        animate(
                            dockItem,
                            { y: -4, scale: 1.07 },
                            { type: 'spring', stiffness: 460, damping: 24 }
                        );
                    }
                },
                true
            );

            document.addEventListener(
                'pointerleave',
                function (e) {
                    if (mqReduce.matches) return;
                    const t = e.target;
                    if (!t || typeof t.closest !== 'function') return;

                    const cta = t.closest('.lp-btn-adventure, .lp-btn-capsule, .auth-back-top-left');
                    if (cta && t === cta) {
                        const arrowR = cta.querySelector('.fa-arrow-right');
                        const arrowL = cta.querySelector('.fa-arrow-left');
                        if (arrowR) {
                            animate(arrowR, { x: 0 }, { type: 'spring', stiffness: 420, damping: 26 });
                        }
                        if (arrowL) {
                            animate(arrowL, { x: 0 }, { type: 'spring', stiffness: 420, damping: 26 });
                        }
                    }

                    const dockItem = t.closest('.dock-item');
                    if (dockItem && t === dockItem) {
                        animate(
                            dockItem,
                            { y: 0, scale: 1 },
                            { type: 'spring', stiffness: 420, damping: 26 }
                        );
                    }
                },
                true
            );
        }

        // Dopamine toast spring pop-in (app pages)
        const toast = document.getElementById('dopamineToast');
        if (toast) {
            animate(
                toast,
                { opacity: [0, 1], y: [18, 0], scale: [0.95, 1] },
                { type: 'spring', stiffness: 420, damping: 26 }
            );
        }

        // Desktop Bootstrap Modal spring pop-in
        document.addEventListener('show.bs.modal', function (e) {
            if (mqReduce.matches || window.innerWidth <= 768) return;
            const modalContent = e.target && e.target.querySelector
                ? e.target.querySelector('.modal-content')
                : null;
            if (!modalContent) return;
            animate(
                modalContent,
                { opacity: [0, 1], y: [12, 0], scale: [0.97, 1] },
                { type: 'spring', stiffness: 420, damping: 30 }
            );
        });
    }

    function boot() {
        root.classList.add('lv-motion-ready');
        initGsap();
        initLenis();
        initMotion();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot, { once: true });
    } else {
        boot();
    }
})();
