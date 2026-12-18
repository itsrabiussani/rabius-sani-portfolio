/**
 * RABIUS SANI — PERSONAL PORTFOLIO
 * Theme Switcher, Accessible Modals, Scroll-Spy & Hardened Contact Form
 */

document.addEventListener('DOMContentLoaded', () => {
  const htmlEl = document.documentElement;

  /* --------------------------------------------------------------------------
     1. Light / Dark Theme Switcher
     -------------------------------------------------------------------------- */
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const mobileThemeToggle = document.getElementById('mobileThemeToggle');
  const metaThemeColor = document.getElementById('metaThemeColor');

  function svgUse(id, size = 16) {
    return `<svg width="${size}" height="${size}" aria-hidden="true"><use href="#${id}"/></svg>`;
  }

  function applyTheme(theme) {
    const isLight = theme === 'light';
    htmlEl.classList.add('theme-switching');
    htmlEl.setAttribute('data-theme', theme);
    void htmlEl.offsetHeight;
    requestAnimationFrame(() => {
      htmlEl.classList.remove('theme-switching');
    });
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', isLight ? '#F6F4EF' : '#111113');
    }
    if (mobileThemeToggle) {
      mobileThemeToggle.innerHTML = svgUse(isLight ? 'icon-sun' : 'icon-moon', 18);
      mobileThemeToggle.setAttribute('aria-pressed', String(isLight));
    }
    if (themeToggleBtn) {
      themeToggleBtn.setAttribute('aria-pressed', String(isLight));
    }
    try {
      localStorage.setItem('rs_portfolio_theme', theme);
    } catch (_) {}
  }

  function toggleTheme() {
    const current = htmlEl.getAttribute('data-theme') || 'dark';
    applyTheme(current === 'dark' ? 'light' : 'dark');
  }

  applyTheme(htmlEl.getAttribute('data-theme') || 'dark');
  if (themeToggleBtn) themeToggleBtn.addEventListener('click', toggleTheme);
  if (mobileThemeToggle) mobileThemeToggle.addEventListener('click', toggleTheme);

  /* --------------------------------------------------------------------------
     2. Shared Focus Trap & Modal Manager
     -------------------------------------------------------------------------- */
  const FOCUSABLE_SELECTOR =
    'a[href], button:not([disabled]), input:not([disabled]):not([tabindex="-1"]), textarea:not([disabled]), select:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';

  let activeDialog = null;
  let lastFocusedElement = null;

  function getFocusable(container) {
    return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter((el) => {
      const style = window.getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden';
    });
  }

  function trapTabKey(e) {
    if (e.key !== 'Tab' || !activeDialog) return;
    const focusables = getFocusable(activeDialog);
    if (focusables.length === 0) {
      e.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === first || !activeDialog.contains(document.activeElement)) {
        e.preventDefault();
        last.focus();
      }
    } else if (document.activeElement === last || !activeDialog.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
  }

  function focusElementSafely(target) {
    if (!target) return;
    target.focus({ preventScroll: true });
    if (document.activeElement !== target) {
      requestAnimationFrame(() => target.focus({ preventScroll: true }));
    }
  }

  function openDialogOverlay(overlayEl, initialFocusEl, bodyClass = 'modal-open') {
    if (!overlayEl) return;
    lastFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    activeDialog = overlayEl;

    overlayEl.removeAttribute('inert');
    overlayEl.setAttribute('aria-hidden', 'false');
    overlayEl.classList.add(overlayEl.id === 'mobileDrawer' ? 'open' : 'active');
    document.body.classList.add(bodyClass);

    const target = initialFocusEl || getFocusable(overlayEl)[0];
    focusElementSafely(target);
  }

  function closeDialogOverlay(overlayEl, { restoreFocus = true, bodyClass = 'modal-open' } = {}) {
    if (!overlayEl) return;
    overlayEl.classList.remove('active', 'open');
    overlayEl.setAttribute('inert', '');
    overlayEl.setAttribute('aria-hidden', 'true');
    document.body.classList.remove(bodyClass);

    if (activeDialog === overlayEl) {
      activeDialog = null;
    }
    if (restoreFocus && lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus({ preventScroll: true });
      lastFocusedElement = null;
    }
  }

  /* --------------------------------------------------------------------------
     3. Mobile Drawer Navigation
     -------------------------------------------------------------------------- */
  const mobileMenuTrigger = document.getElementById('mobileMenuTrigger');
  const mobileDrawerClose = document.getElementById('mobileDrawerClose');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const mobileDrawerLinks = document.querySelectorAll('.mobile-drawer-link');

  function openMobileDrawer() {
    if (!mobileDrawer) return;
    if (mobileMenuTrigger) mobileMenuTrigger.setAttribute('aria-expanded', 'true');
    openDialogOverlay(mobileDrawer, mobileDrawerClose, 'drawer-open');
  }

  function closeMobileDrawer(restoreFocus = true) {
    if (!mobileDrawer) return;
    if (mobileMenuTrigger) mobileMenuTrigger.setAttribute('aria-expanded', 'false');
    closeDialogOverlay(mobileDrawer, { restoreFocus, bodyClass: 'drawer-open' });
  }

  if (mobileMenuTrigger) mobileMenuTrigger.addEventListener('click', openMobileDrawer);
  if (mobileDrawerClose) mobileDrawerClose.addEventListener('click', () => closeMobileDrawer(true));
  mobileDrawerLinks.forEach((link) => {
    link.addEventListener('click', () => closeMobileDrawer(false));
  });

  /* --------------------------------------------------------------------------
     4. Scroll-Spy, Swiss Index Filter & GSAP Choreography
     -------------------------------------------------------------------------- */
  const sections = document.querySelectorAll('section[id]');
  const desktopNavItems = document.querySelectorAll('.sidebar-dock .nav-item');
  let currentNavId = '';

  function setActiveNav(id) {
    if (!id || id === currentNavId) return;
    currentNavId = id;

    desktopNavItems.forEach((link) => {
      link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
    });
    mobileDrawerLinks.forEach((link) => {
      link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
    });
  }

  if ('IntersectionObserver' in window) {
    const navObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveNav(entry.target.getAttribute('id'));
          }
        });
      },
      { rootMargin: '-20% 0px -65% 0px', threshold: 0 }
    );
    sections.forEach((sec) => navObserver.observe(sec));
  }

  // Interactive 2-Column Editorial Project Index Filter
  const filterButtons = document.querySelectorAll('.swiss-filter-btn[data-filter]');
  const projectCards = document.querySelectorAll('#swissProjectIndex .project-ledger-item');
  const swissCountLabel = document.getElementById('swissIndexCount');

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const domain = btn.getAttribute('data-filter') || 'all';
      filterButtons.forEach((other) => {
        const isSelected = other === btn;
        other.classList.toggle('active', isSelected);
        other.setAttribute('aria-selected', String(isSelected));
      });

      const shownCards = [];
      projectCards.forEach((card) => {
        const cardDomain = card.getAttribute('data-domain');
        const visible = domain === 'all' || cardDomain === domain;
        card.classList.toggle('is-filtered-out', !visible);
        if (visible) shownCards.push(card);
      });

      if (swissCountLabel) {
        const domainMap = {
          web: 'web platform',
          data: 'data & BI',
        };
        const label = domainMap[domain] || '';
        swissCountLabel.textContent = label
          ? `Showing ${shownCards.length} ${label} projects — select any card for architecture & links`
          : `Showing ${shownCards.length} projects across web platforms and data systems`;
      }

      if (
        typeof window.gsap !== 'undefined' &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
        shownCards.length > 0
      ) {
        window.gsap.fromTo(
          shownCards,
          { opacity: 0.25, y: 10 },
          { opacity: 1, y: 0, duration: 0.28, stagger: 0.025, ease: 'power2.out', clearProps: 'transform,opacity' }
        );
      }
      if (typeof window.ScrollTrigger !== 'undefined') {
        window.ScrollTrigger.refresh();
      }
    });
  });

  // Process S-Curve SVG Conduit Geometry (Always laid out regardless of motion preference)
  const processStage = document.getElementById('processDiagramStage');
  const processTrack = document.getElementById('processConduitTrack');
  const processTrace = document.getElementById('processConduitTrace');
  const processSteps = [...document.querySelectorAll('#processNodeGrid .process-node-step')];
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let processLitDone = prefersReducedMotion || typeof window.gsap === 'undefined';

  function layoutProcessConduit() {
    if (!processStage || !processTrack || !processTrace || processSteps.length < 6) return;
    const stageRect = processStage.getBoundingClientRect();
    if (!stageRect.width || !stageRect.height) return;

    const pts = processSteps.map((step) => {
      const dot = step.querySelector('.process-node-dot');
      const r = (dot || step).getBoundingClientRect();
      return {
        cx: Math.round((r.left - stageRect.left + r.width / 2) * 10) / 10,
        cy: Math.round((r.top - stageRect.top + r.height / 2) * 10) / 10,
      };
    });

    let d = '';
    const isTwoRows = Math.abs(pts[3].cy - pts[0].cy) > 36 && window.innerWidth > 760;
    if (isTwoRows) {
      const rBend = 18;
      const row1Bottom = Math.max(
        ...processSteps.slice(0, 3).map((s) => s.getBoundingClientRect().bottom - stageRect.top)
      );
      const step3AnchorRect = processSteps[2].querySelector('.process-node-anchor')?.getBoundingClientRect();
      const step3Rect = processSteps[2].getBoundingClientRect();
      const step3Right = step3Rect.right - stageRect.left;
      const anchorRight = step3AnchorRect ? step3AnchorRect.right - stageRect.left : pts[2].cx + 120;
      const xRight = Math.round(Math.min(stageRect.width - 8, Math.max(anchorRight + 24, step3Right + 20)));
      const xLeft = Math.round(Math.max(8, pts[3].cx - 38));
      const yMid = Math.round((row1Bottom + (pts[3].cy - 22)) / 2);
      d = [
        `M ${pts[0].cx} ${pts[0].cy}`,
        `L ${pts[1].cx} ${pts[1].cy}`,
        `L ${xRight - rBend} ${pts[2].cy}`,
        `Q ${xRight} ${pts[2].cy} ${xRight} ${pts[2].cy + rBend}`,
        `L ${xRight} ${yMid - rBend}`,
        `Q ${xRight} ${yMid} ${xRight - rBend} ${yMid}`,
        `L ${xLeft + rBend} ${yMid}`,
        `Q ${xLeft} ${yMid} ${xLeft} ${yMid + rBend}`,
        `L ${xLeft} ${pts[3].cy - rBend}`,
        `Q ${xLeft} ${pts[3].cy} ${xLeft + rBend} ${pts[3].cy}`,
        `L ${pts[4].cx} ${pts[4].cy}`,
        `L ${pts[5].cx} ${pts[5].cy}`,
      ].join(' ');
    } else {
      d = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.cx} ${p.cy}`).join(' ');
    }

    processTrack.setAttribute('d', d);
    processTrace.setAttribute('d', d);
    const totalLen = Math.ceil(processTrace.getTotalLength());
    processTrace.style.strokeDasharray = String(totalLen);
    processTrace.style.strokeDashoffset = processLitDone ? '0' : String(totalLen);
  }

  if (processStage) {
    if (processLitDone) {
      processSteps.forEach((step) => step.classList.add('is-lit'));
    }
    layoutProcessConduit();
    if ('ResizeObserver' in window) {
      const conduitResizeObserver = new ResizeObserver(() => layoutProcessConduit());
      conduitResizeObserver.observe(processStage);
    } else {
      window.addEventListener('resize', layoutProcessConduit);
    }
  }

  // GSAP 3 + ScrollTrigger Motion Engine (Prefers-Reduced-Motion & Offscreen Aware)
  function initMotionChoreography() {
    if (typeof window.gsap === 'undefined') return;
    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    if (ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
    }

    const scrollRail = document.getElementById('scrollProgressRail');
    if (scrollRail && ScrollTrigger) {
      gsap.to(scrollRail, {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: document.documentElement,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
        },
      });
    }

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // 1. Focal Hero Entrance Sequence
      const heroItems = document.querySelectorAll('[data-hero-anim]');
      const heroVisual = document.querySelector('[data-hero-visual]');
      const heroTl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      if (heroItems.length > 0) {
        heroTl.fromTo(
          heroItems,
          { opacity: 0.9, y: 8 },
          {
            opacity: 1,
            y: 0,
            duration: 0.24,
            stagger: 0.025,
            clearProps: 'transform,opacity',
          }
        );
      }
      if (heroVisual) {
        heroTl.fromTo(
          heroVisual,
          { opacity: 0.92, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.26,
            clearProps: 'transform,opacity',
          },
          0
        );
      }

      // 2. Bounded Architectural Reticle Orbit (Paused Offscreen & Hidden Tab)
      const orbitSvg = document.querySelector('.hero-orbit-svg');
      let orbitTween = null;
      let orbitObserver = null;
      let orbitOnscreen = true;

      let visCleanup = null;
      if (orbitSvg) {
        orbitTween = gsap.to(orbitSvg, {
          rotation: 360,
          duration: 42,
          repeat: -1,
          ease: 'none',
          transformOrigin: '50% 50%',
          paused: true,
        });

        const syncOrbit = () => {
          if (!orbitTween) return;
          if (!document.hidden && orbitOnscreen) {
            orbitTween.play();
          } else {
            orbitTween.pause();
          }
        };

        if ('IntersectionObserver' in window) {
          orbitObserver = new IntersectionObserver(
            ([entry]) => {
              orbitOnscreen = Boolean(entry && entry.isIntersecting);
              syncOrbit();
            },
            { threshold: 0.05 }
          );
          orbitObserver.observe(orbitSvg);
        }
        document.addEventListener('visibilitychange', syncOrbit);
        visCleanup = () => document.removeEventListener('visibilitychange', syncOrbit);
        syncOrbit();
      }

      // 3. Sealed Chamber Atmospheric Depth + Connected Process Conduit + Batched Cards
      let revealCleanup = null;

      if (ScrollTrigger) {
        const heroGrid = document.querySelector('.hero-shape-atmosphere .backplane-grid');
        if (heroGrid) {
          gsap.to(heroGrid, {
            yPercent: -6,
            ease: 'none',
            scrollTrigger: {
              trigger: '#hero',
              start: 'top top',
              end: 'bottom top',
              scrub: 0.6,
            },
          });
        }

        const aboutGrid = document.querySelector('.about-gallery-atmosphere .about-subtle-grid');
        if (aboutGrid) {
          gsap.to(aboutGrid, {
            yPercent: -5,
            ease: 'none',
            scrollTrigger: {
              trigger: '#about',
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.6,
            },
          });
        }

        if (processStage && processTrace) {
          const igniteProcess = () => {
            if (processLitDone) return;
            processLitDone = true;
            layoutProcessConduit();
            gsap.to(processTrace, {
              strokeDashoffset: 0,
              duration: 1.25,
              ease: 'power2.out',
            });
            processSteps.forEach((step, idx) => {
              gsap.delayedCall(idx * 0.14, () => step.classList.add('is-lit'));
            });
          };

          ScrollTrigger.create({
            trigger: processStage,
            start: 'top 82%',
            once: true,
            onEnter: igniteProcess,
          });
          if (processStage.getBoundingClientRect().top < window.innerHeight * 0.85) {
            igniteProcess();
          }
        }

        const revealPastTargets = () => {
          document.querySelectorAll('.gs-card').forEach((el) => {
            if (el.classList.contains('is-filtered-out')) return;
            if (el.getBoundingClientRect().top < window.innerHeight * 0.96) {
              gsap.set(el, { opacity: 1, x: 0, y: 0, clearProps: 'transform,opacity' });
            }
          });
          if (processStage && processTrace && !processLitDone && processStage.getBoundingClientRect().top < window.innerHeight * 0.92) {
            processLitDone = true;
            processTrace.style.strokeDashoffset = '0';
            processSteps.forEach((step) => step.classList.add('is-lit'));
          }
        };

        const runBatchReveal = (batch, axisProp, offset) => {
          const entering = [];
          const skipped = [];
          batch.forEach((el) => {
            if (el.getBoundingClientRect().bottom < 0) skipped.push(el);
            else entering.push(el);
          });
          if (skipped.length) {
            gsap.set(skipped, { opacity: 1, [axisProp]: 0, clearProps: 'transform,opacity' });
          }
          if (entering.length) {
            gsap.fromTo(
              entering,
              { opacity: 0.6, [axisProp]: offset },
              {
                opacity: 1,
                [axisProp]: 0,
                duration: 0.22,
                stagger: 0.025,
                ease: 'power2.out',
                overwrite: 'auto',
                clearProps: 'transform,opacity',
              }
            );
          }
        };

        ScrollTrigger.batch('.gs-card', {
          start: 'top 92%',
          batchMax: 6,
          once: true,
          onEnter: (batch) => runBatchReveal(batch, 'y', 10),
          onEnterBack: (batch) => runBatchReveal(batch, 'y', 0),
        });

        ScrollTrigger.addEventListener('scrollEnd', revealPastTargets);
        revealCleanup = () => ScrollTrigger.removeEventListener('scrollEnd', revealPastTargets);
        revealPastTargets();
      }

      // 5. Desktop Magnetic Primary CTA (<= 5px Clamped Pull)
      const magneticCleanup = [];
      if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        document.querySelectorAll('.magnetic-cta').forEach((btn) => {
          const xTo = gsap.quickTo(btn, 'x', { duration: 0.28, ease: 'power3.out' });
          const yTo = gsap.quickTo(btn, 'y', { duration: 0.28, ease: 'power3.out' });
          const onMove = (ev) => {
            const rect = btn.getBoundingClientRect();
            const dx = Math.max(-5, Math.min(5, (ev.clientX - rect.left - rect.width / 2) * 0.14));
            const dy = Math.max(-5, Math.min(5, (ev.clientY - rect.top - rect.height / 2) * 0.14));
            xTo(dx);
            yTo(dy);
          };
          const onLeave = () => {
            xTo(0);
            yTo(0);
          };
          btn.addEventListener('pointermove', onMove);
          btn.addEventListener('pointerleave', onLeave);
          magneticCleanup.push(() => {
            btn.removeEventListener('pointermove', onMove);
            btn.removeEventListener('pointerleave', onLeave);
          });
        });
      }

      return () => {
        if (orbitObserver) orbitObserver.disconnect();
        if (orbitTween) orbitTween.kill();
        if (visCleanup) visCleanup();
        if (revealCleanup) revealCleanup();
        magneticCleanup.forEach((fn) => fn());
      };
    });
  }

  initMotionChoreography();

  /* --------------------------------------------------------------------------
     5. Smooth Anchor Navigation
     -------------------------------------------------------------------------- */
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (!targetId || targetId === '#') return;
      const targetEl = document.querySelector(targetId);
      if (targetEl) {
        e.preventDefault();
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  /* --------------------------------------------------------------------------
     6. Project Showcase Modal
     -------------------------------------------------------------------------- */
  const GITHUB_BASE = 'https://github.com/itsrabiussani';

  const projectDatabase = {
    pichitv: {
      tag: 'Digital product · 01',
      title: 'PichiTV — Android TV & Mobile Streaming',
      description:
        'Landscape-first streaming platform engineered for Android TV, Google TV, and mobile devices featuring live broadcast channels, live sports, and movies.',
      previewText:
        'Single-activity Obsidian Glass interface powered by AndroidX Leanback and Google Media3 ExoPlayer with HLS/DASH decoding and 10-foot D-Pad + touch gesture navigation.',
      highlights: [
        'Supports HLS (.m3u8), DASH (.mpd), MP4, and embedded OTT WebView fallback playback.',
        'Shared D-Pad and vertical swipe gesture HUDs for brightness, volume boost, and track selection.',
        'Built with Kotlin, OkHttp, Kotlin Coroutines, Glide, and remote in-app update metadata.',
      ],
      techStack: ['Kotlin', 'AndroidX Leanback', 'Media3 ExoPlayer', 'OkHttp', 'Coroutines'],
      imageUrl: './Images/work/pichitv-home.webp',
      imageAlt: 'PichiTV Android TV Live TV home interface showing broadcast channel playlists',
      imageCaption: 'PichiTV Live TV home interface on Android TV',
      imageAspect: 'landscape',
      isPrivate: false,
      githubUrl: `${GITHUB_BASE}/PichiTV`,
      demoLabel: 'View on GitHub',
      secondaryUrl: `${GITHUB_BASE}?tab=repositories`,
      secondaryLabel: 'All repositories',
    },
    pichitube: {
      tag: 'Digital product · 02',
      title: 'PichiTube — Ad-Free Android Video Client',
      description:
        'Privacy-focused, 100% ad-free YouTube streaming client for Android built from the ground up with Modern Android Development and Clean Architecture.',
      previewText:
        'Streams up to 4K Ultra HD video and background audio via Media3 ExoPlayer and NewPipeExtractor without Google Play Services or account login.',
      highlights: [
        '4K (2160p) adaptive playback with MergingMediaSource and MediaSession lock-screen controls.',
        'Clean Architecture + MVI/MVVM powered by Jetpack Compose Material 3 and Dagger Hilt.',
        'Local-only subscriptions, search history, and watch states stored in AndroidX Room.',
      ],
      techStack: ['Kotlin', 'Jetpack Compose', 'Media3 ExoPlayer', 'Dagger Hilt', 'Room', 'NewPipeExtractor'],
      imageUrl: './Images/work/pichitube-home.webp',
      imageAlt: 'PichiTube Android mobile video feed showing category filters and 4K stream cards',
      imageCaption: 'PichiTube mobile feed interface',
      imageAspect: 'portrait',
      isPrivate: false,
      githubUrl: `${GITHUB_BASE}/PichiTube`,
      demoLabel: 'View on GitHub',
      secondaryUrl: `${GITHUB_BASE}?tab=repositories`,
      secondaryLabel: 'All repositories',
    },
    pichinote: {
      tag: 'Digital product · 03',
      title: 'PichiNote — Private Offline Audio Notebook',
      description:
        'Offline-first Android audio notebook capturing voice recordings, memos, and meeting notes on-device using AES-256-GCM encryption.',
      previewText:
        'Strict local data ownership: INTERNET permission is intentionally omitted from AndroidManifest, cloud backups are disabled, and audio files are encrypted via Android Keystore.',
      highlights: [
        'Foreground RecordingService with real-time amplitude waveform, pause/resume, and noise suppression.',
        'AES-256-GCM file encryption backed by Android Keystore plus PIN and Biometric app lock.',
        'Room database organization with tags, full-text search, and local M4A/MP3 SAF export.',
      ],
      techStack: ['Kotlin', 'Jetpack Compose', 'Room', 'AES-256-GCM', 'Media3', 'Biometric'],
      imageUrl: './Images/work/pichinote-home.webp',
      imageAlt: 'PichiNote Android mobile home screen with voice recording trigger and recent thoughts',
      imageCaption: 'PichiNote encrypted offline voice notebook UI',
      imageAspect: 'portrait',
      isPrivate: false,
      githubUrl: `${GITHUB_BASE}/PichiNote--A-audio-notebook`,
      demoLabel: 'View on GitHub',
      secondaryUrl: `${GITHUB_BASE}?tab=repositories`,
      secondaryLabel: 'All repositories',
    },
    pichibdecrm: {
      tag: 'Web platform · 01',
      title: 'Pichi BDE CRM — Desktop & Web Intake Platform',
      description:
        'End-to-end CRM ecosystem for vocational education and admissions, pairing a Tauri v2 + React 19 desktop app with public web intake portals and Google Workspace sync.',
      previewText:
        'Manages student lead capture, multi-stage pipeline tracking, deterministic A5 PDF invoice generation, and direct Google Sheets/Drive integration via native OAuth 2.0 PKCE.',
      highlights: [
        'Desktop CRM built with Tauri v2 (Rust IPC) and React 19 + TypeScript + Vite.',
        'Public web intake landing pages deployable on Vercel with Schema.org metadata and Google Apps Script webhooks.',
        'Automated A5 PDF invoice generation with pdf-lib and Google Drive document storage.',
      ],
      techStack: ['Tauri v2', 'React 19', 'TypeScript', 'Rust', 'Google Sheets & Drive API'],
      imageUrl: './Images/work/pichibdecrm-home.webp',
      imageAlt: 'Pichi BDE CRM desktop dashboard showing lead metrics, follow-ups, and payment summary',
      imageCaption: 'Pichi BDE CRM desktop workspace dashboard',
      imageAspect: 'landscape',
      isPrivate: false,
      githubUrl: `${GITHUB_BASE}/PichiBDEcrm`,
      demoLabel: 'View on GitHub',
      secondaryUrl: `${GITHUB_BASE}?tab=repositories`,
      secondaryLabel: 'All repositories',
    },
    pichiecommerce: {
      tag: 'Web platform · 02',
      title: 'PichiPie Store — Full-Stack E-Commerce Platform',
      description:
        'Full-stack Bangladeshi retail storefront and admin management platform built with React, TypeScript, Tailwind CSS v4, Three.js, and Supabase PostgreSQL.',
      previewText:
        'Features BDT (৳) pricing, 64-district division/district/upazila delivery coverage, atomic stock-validated checkout RPCs, and Row Level Security.',
      highlights: [
        'Supabase PostgreSQL schema with product variants, combo packages, orders, and RLS policies.',
        'Atomic checkout RPC (process_pichipie_checkout) plus local demo mode fallback.',
        'Interactive storefront UI with Framer Motion, Lucide React, and Three.js visuals.',
      ],
      techStack: ['React 18', 'TypeScript', 'Tailwind CSS v4', 'Supabase', 'PostgreSQL', 'Three.js'],
      imageUrl: './Images/work/pichiecommerce-home.webp',
      imageAlt: 'PichiPie Store homepage featuring handcrafted Jamdani hero banner and navigation',
      imageCaption: 'PichiPie Store storefront homepage',
      imageAspect: 'landscape',
      isPrivate: false,
      githubUrl: `${GITHUB_BASE}/PichiEcommerce`,
      demoLabel: 'View on GitHub',
      secondaryUrl: `${GITHUB_BASE}?tab=repositories`,
      secondaryLabel: 'All repositories',
    },
    portfolio: {
      tag: 'Web platform · 03',
      title: 'Personal Portfolio — Web & Systems Showcase',
      description:
        'Zero-framework personal portfolio website engineered for performance, WCAG accessibility, light/dark token theming, and hardened Node.js/Vercel contact delivery.',
      previewText:
        'Built with semantic HTML5, modular CSS custom properties, GSAP scroll choreography, PDF CV viewer, and a rate-limited serverless contact API.',
      highlights: [
        'WCAG-checked dark carbon and warm-paper light design tokens with zero-FOUC theme persistence.',
        'Responsive desktop rail and mobile drawer paired with accessible project dialogs.',
        'Hardened Node.js and Vercel contact API enforcing origin checks, honeypot traps, and rate limits.',
      ],
      techStack: ['HTML5', 'CSS3', 'Vanilla JS', 'Node.js', 'Vercel'],
      imageUrl: './Images/work/portfolio-home.webp',
      imageAlt: 'Rabius Sani portfolio homepage showing hero portrait, navigation rail, and KPI bar',
      imageCaption: 'Live portfolio homepage at rabiussani.vercel.app',
      imageAspect: 'landscape',
      isPrivate: false,
      githubUrl: `${GITHUB_BASE}/rabius-sani-portfolio`,
      demoLabel: 'View on GitHub',
      secondaryUrl: 'https://rabiussani.vercel.app/',
      secondaryLabel: 'Visit live site',
    },
    profol_healthcare: {
      tag: 'Data & BI · 01',
      title: 'Profol Healthcare Dataset Analysis (.pbix)',
      description:
        'Power BI hospital operations dashboard analyzing patient admissions, billing vs. health insurance coverage, bed occupancy, diagnosis volume, and doctor feedback.',
      previewText:
        'Cleaned and transformed hospital records using DAX in Power BI to surface billing/insurance totals (190.43M vs 171.39M) and occupancy across Private, General, and ICU beds.',
      highlights: [
        'DAX data cleaning and transformation handling missing values and billing anomalies.',
        'Bed occupancy breakdown (Private, General, ICU) and diagnosis-level funnel analysis.',
        'Doctor feedback volume distribution alongside billing vs. insurance trend lines.',
      ],
      techStack: ['Power BI', 'DAX', 'Data Cleaning', 'Healthcare Analytics'],
      imageUrl: './Images/work/profol-healthcare.webp',
      imageAlt: 'Profol Healthcare Power BI dashboard displaying hospital billing, bed occupancy, and diagnosis metrics',
      imageCaption: 'Profol Hospital Power BI dashboard report',
      imageAspect: 'landscape',
      isPrivate: false,
      isData: true,
      githubUrl: `${GITHUB_BASE}/Profol-Healthcare-Dataset-Analysis`,
      demoLabel: 'View Repository (.pbix)',
      secondaryUrl: `${GITHUB_BASE}?tab=repositories`,
      secondaryLabel: 'All repositories',
    },
    music_store_sql: {
      tag: 'Data & BI · 02',
      title: 'Music Store Relational SQL Analysis',
      description:
        'Relational SQL query suite analyzing a normalized 11-table music store database to uncover top customers, high-revenue cities, and genre demand.',
      previewText:
        'Multi-table JOINs, GROUP BY aggregations, subqueries, and window functions across employee, customer, invoice, invoice_line, track, album, artist, and genre tables.',
      highlights: [
        'Normalized 11-table schema exploration connecting invoices, tracks, albums, and artists.',
        'Top spender, best-performing city, and country-level invoice distribution queries.',
        'Rock genre listener segmentation and artist track-count rankings.',
      ],
      techStack: ['SQL', 'Relational Schema', 'JOINs & Subqueries', 'Window Functions'],
      imageUrl: './Images/work/music-store-schema.webp',
      imageAlt: 'Music Store relational database schema diagram showing 11 connected tables',
      imageCaption: 'Music Store 11-table relational database schema',
      imageAspect: 'landscape',
      isPrivate: false,
      isData: true,
      githubUrl: `${GITHUB_BASE}/Music-Store-Data-Analysis`,
      demoLabel: 'View SQL Queries',
      secondaryUrl: `${GITHUB_BASE}?tab=repositories`,
      secondaryLabel: 'All repositories',
    },
    vrinda_store: {
      tag: 'Data & BI · 03',
      title: 'Vrinda Store Annual Sales Analysis (.xlsx)',
      description:
        'Comprehensive Excel sales analysis workbook cleaning 31,048 retail order records into an interactive annual dashboard across channels, demographics, and states.',
      previewText:
        'Pivot tables, dynamic charts, and slicers tracking 31,047 orders, 92% delivery fulfillment, gender/age splits (64% Women / 36% Men), and marketplace share.',
      highlights: [
        'Cleaned 31,048 order rows across SKU, size, fulfillment status, channel, and ship state.',
        'Channel contribution breakdown comparing Amazon (35%), Myntra (23%), Flipkart (22%), and others.',
        'Interactive Gender, Age Group, Month, and Category slicers driving multi-chart KPIs.',
      ],
      techStack: ['Microsoft Excel', 'Pivot Tables', 'Slicers', 'Data Cleaning'],
      imageUrl: './Images/work/vrinda-store-dashboard.webp',
      imageAlt: 'Vrinda Store 2022 Excel annual sales dashboard with slicers and channel charts',
      imageCaption: 'Vrinda Store Annual Report Excel dashboard',
      imageAspect: 'landscape',
      isPrivate: false,
      isData: true,
      githubUrl: `${GITHUB_BASE}/Vrinda-Store-Data-Analysis`,
      demoLabel: 'View Workbook (.xlsx)',
      secondaryUrl: `${GITHUB_BASE}?tab=repositories`,
      secondaryLabel: 'All repositories',
    },
  };

  const modalOverlay = document.getElementById('showcaseModal');
  const modalTag = document.getElementById('modalTag');
  const modalStatusBadge = document.getElementById('modalStatusBadge');
  const modalTitle = document.getElementById('modalTitle');
  const modalDesc = document.getElementById('modalDesc');
  const modalMediaFigure = document.getElementById('modalMediaFigure');
  const modalPreviewImg = document.getElementById('modalPreviewImg');
  const modalMediaCaption = document.getElementById('modalMediaCaption');
  const modalPreview = document.getElementById('modalPreviewText');
  const modalHighlights = document.getElementById('modalHighlights');
  const modalTechStack = document.getElementById('modalTechStack');
  const modalNoticeSlot = document.getElementById('modalNoticeSlot');
  const modalActions = document.getElementById('modalActions');
  const modalCloseBtn = document.getElementById('modalCloseBtn');

  function openShowcase(projectKey) {
    const data = projectDatabase[projectKey];
    if (!data || !modalOverlay) return;

    modalTag.textContent = data.tag;
    modalTitle.textContent = data.title;
    modalDesc.textContent = data.description;
    modalPreview.textContent = data.previewText;

    if (modalMediaFigure && modalPreviewImg) {
      const mediaFrame = modalMediaFigure.querySelector('.modal-media-frame');
      if (data.imageUrl) {
        modalPreviewImg.src = data.imageUrl;
        modalPreviewImg.alt = data.imageAlt || data.title;
        if (mediaFrame) {
          mediaFrame.classList.toggle('is-portrait', data.imageAspect === 'portrait');
        }
        if (modalMediaCaption) {
          modalMediaCaption.textContent = data.imageCaption || '';
          modalMediaCaption.hidden = !data.imageCaption;
        }
        modalMediaFigure.hidden = false;
      } else {
        modalPreviewImg.removeAttribute('src');
        modalPreviewImg.alt = '';
        modalMediaFigure.hidden = true;
      }
    }

    if (modalHighlights) {
      modalHighlights.innerHTML = '';
      if (Array.isArray(data.highlights) && data.highlights.length > 0) {
        data.highlights.forEach((point) => {
          const li = document.createElement('li');
          li.textContent = point;
          modalHighlights.appendChild(li);
        });
        modalHighlights.hidden = false;
      } else {
        modalHighlights.hidden = true;
      }
    }

    if (modalStatusBadge) {
      if (data.isPrivate) {
        modalStatusBadge.innerHTML = `<span class="modal-status-pill client-protected">${svgUse('icon-lock', 14)}<span>Private client codebase (NDA)</span></span>`;
      } else if (data.isData) {
        modalStatusBadge.innerHTML = `<span class="modal-status-pill open-source">${svgUse('icon-github', 14)}<span>Open dataset &amp; code</span></span>`;
      } else {
        modalStatusBadge.innerHTML = `<span class="modal-status-pill open-source">${svgUse('icon-github', 14)}<span>Public GitHub repository</span></span>`;
      }
    }

    modalTechStack.innerHTML = '';
    data.techStack.forEach((tech) => {
      const pill = document.createElement('span');
      pill.className = 'tech-chip';
      pill.textContent = tech;
      modalTechStack.appendChild(pill);
    });

    if (modalNoticeSlot) {
      modalNoticeSlot.innerHTML = '';
      if (data.isPrivate) {
        const card = document.createElement('div');
        card.className = 'modal-private-card';
        card.innerHTML = `<div class="modal-private-header"><span class="modal-lock-pill">${svgUse('icon-lock', 14)}<span>Confidential client project</span></span><span class="modal-nda-tag">Protected under NDA</span></div>`;
        const p = document.createElement('p');
        p.className = 'modal-private-desc';
        p.textContent = data.privateNotice;
        card.appendChild(p);
        modalNoticeSlot.appendChild(card);
      }
    }

    if (modalActions) {
      modalActions.innerHTML = '';
      if (data.isPrivate) {
        const walkthroughBtn = document.createElement('a');
        walkthroughBtn.href = '#contact';
        walkthroughBtn.className = 'btn-primary';
        walkthroughBtn.textContent = 'Request walkthrough';
        walkthroughBtn.addEventListener('click', (e) => {
          e.preventDefault();
          closeDialogOverlay(modalOverlay, { restoreFocus: false });
          const contactSec = document.getElementById('contact');
          if (contactSec) contactSec.scrollIntoView({ behavior: 'smooth' });
          const msgInput = document.getElementById('formMessage');
          if (msgInput) {
            if (!msgInput.value.trim()) {
              msgInput.value = `Hi Rabius, I would like to request a walkthrough of ${data.title}.`;
            }
            setTimeout(() => msgInput.focus(), 250);
          }
        });

        const profileBtn = document.createElement('a');
        profileBtn.href = GITHUB_BASE;
        profileBtn.target = '_blank';
        profileBtn.rel = 'noopener noreferrer';
        profileBtn.className = 'btn-secondary';
        profileBtn.innerHTML = `${svgUse('icon-github', 16)}<span>GitHub profile</span>`;

        modalActions.appendChild(walkthroughBtn);
        modalActions.appendChild(profileBtn);
      } else {
        const primaryBtn = document.createElement('a');
        primaryBtn.href = data.githubUrl || GITHUB_BASE;
        primaryBtn.target = '_blank';
        primaryBtn.rel = 'noopener noreferrer';
        primaryBtn.className = 'btn-primary';
        primaryBtn.innerHTML = `${svgUse('icon-github', 16)}<span></span>`;
        primaryBtn.querySelector('span').textContent = data.demoLabel || 'View on GitHub';
        modalActions.appendChild(primaryBtn);

        if (data.secondaryUrl) {
          const secondaryBtn = document.createElement('a');
          secondaryBtn.href = data.secondaryUrl;
          secondaryBtn.target = '_blank';
          secondaryBtn.rel = 'noopener noreferrer';
          secondaryBtn.className = 'btn-secondary';
          secondaryBtn.innerHTML = `${svgUse('icon-external', 16)}<span></span>`;
          secondaryBtn.querySelector('span').textContent = data.secondaryLabel || 'Live preview';
          modalActions.appendChild(secondaryBtn);
        }
      }
    }

    openDialogOverlay(modalOverlay, modalCloseBtn);
  }

  document.querySelectorAll('[data-showcase]').forEach((trigger) => {
    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      openShowcase(trigger.getAttribute('data-showcase'));
    });
  });

  if (modalCloseBtn) {
    modalCloseBtn.addEventListener('click', () => closeDialogOverlay(modalOverlay));
  }
  if (modalOverlay) {
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) closeDialogOverlay(modalOverlay);
    });
  }

  /* --------------------------------------------------------------------------
     7. Contact Form Validation, Submission & Success Modal
     -------------------------------------------------------------------------- */
  const contactForm = document.getElementById('contactForm');
  const btnSubmit = document.getElementById('btnSubmitForm');
  const nameInput = document.getElementById('formName');
  const emailInput = document.getElementById('formEmail');
  const messageInput = document.getElementById('formMessage');
  const hpInput = document.getElementById('rs_hp_website');

  const nameError = document.getElementById('formNameError');
  const emailError = document.getElementById('formEmailError');
  const messageError = document.getElementById('formMessageError');
  const formAlert = document.getElementById('contactFormAlert');

  const successModal = document.getElementById('contactSuccessModal');
  const successModalCloseBtn = document.getElementById('successModalCloseBtn');
  const successModalActionBtn = document.getElementById('successModalActionBtn');

  const formRenderTime = Date.now();

  function openSuccessModal() {
    if (!successModal) return;
    const circle = successModal.querySelector('.checkmark-circle');
    const check = successModal.querySelector('.checkmark-check');
    [circle, check].forEach((el) => {
      if (el) {
        el.style.animation = 'none';
        void el.offsetHeight;
        el.style.animation = '';
      }
    });
    openDialogOverlay(successModal, successModalActionBtn);
  }

  if (successModalCloseBtn) {
    successModalCloseBtn.addEventListener('click', () => closeDialogOverlay(successModal));
  }
  if (successModalActionBtn) {
    successModalActionBtn.addEventListener('click', () => closeDialogOverlay(successModal));
  }
  if (successModal) {
    successModal.addEventListener('click', (e) => {
      if (e.target === successModal) closeDialogOverlay(successModal);
    });
  }

  function showFormAlert(variant, leadText, detailText, includeMailFallback = false) {
    if (!formAlert) return;
    formAlert.className = `form-alert-banner ${variant}`;
    formAlert.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';
    const body = document.createElement('div');
    const strong = document.createElement('strong');
    strong.textContent = `${leadText} `;
    body.appendChild(strong);
    body.appendChild(document.createTextNode(detailText));
    if (includeMailFallback) {
      body.appendChild(document.createTextNode(' You can also email '));
      const mailLink = document.createElement('a');
      mailLink.href = 'mailto:mr.rabiussani@gmail.com';
      mailLink.textContent = 'mr.rabiussani@gmail.com';
      mailLink.style.color = 'inherit';
      body.appendChild(mailLink);
      body.appendChild(document.createTextNode('.'));
    }
    formAlert.appendChild(body);
    formAlert.style.display = 'flex';
    formAlert.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function clearFieldError(input, errorEl) {
    if (input) {
      input.classList.remove('is-invalid');
      input.setAttribute('aria-invalid', 'false');
    }
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.classList.remove('visible');
    }
  }

  function setFieldError(input, errorEl, message) {
    if (input) {
      input.classList.add('is-invalid');
      input.setAttribute('aria-invalid', 'true');
    }
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.classList.add('visible');
    }
  }

  function clearAllErrors() {
    clearFieldError(nameInput, nameError);
    clearFieldError(emailInput, emailError);
    clearFieldError(messageInput, messageError);
    if (formAlert) {
      formAlert.style.display = 'none';
      formAlert.className = 'form-alert-banner';
      formAlert.innerHTML = '';
    }
  }

  [
    [nameInput, nameError],
    [emailInput, emailError],
    [messageInput, messageError],
  ].forEach(([input, errEl]) => {
    if (input) {
      input.addEventListener('input', () => clearFieldError(input, errEl));
    }
  });

  if (contactForm && btnSubmit) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAllErrors();

      const lastSubmitTs = parseInt(sessionStorage.getItem('rs_last_submit_ts') || '0', 10);
      const secondsSinceLast = Math.floor((Date.now() - lastSubmitTs) / 1000);
      if (lastSubmitTs > 0 && secondsSinceLast < 30) {
        const remainingWait = 30 - secondsSinceLast;
        showFormAlert(
          'warning',
          'Cooldown active:',
          `Please wait ${remainingWait} second${remainingWait === 1 ? '' : 's'} before sending another message.`
        );
        return;
      }

      let isValid = true;
      let firstInvalidEl = null;

      const nameVal = nameInput ? nameInput.value.trim() : '';
      if (!nameVal || nameVal.length < 2) {
        setFieldError(nameInput, nameError, 'Please enter your name (at least 2 characters).');
        isValid = false;
        if (!firstInvalidEl) firstInvalidEl = nameInput;
      } else if (nameVal.length > 80) {
        setFieldError(nameInput, nameError, 'Name cannot exceed 80 characters.');
        isValid = false;
        if (!firstInvalidEl) firstInvalidEl = nameInput;
      }

      const emailVal = emailInput ? emailInput.value.trim() : '';
      const emailRegex =
        /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
      if (!emailVal) {
        setFieldError(emailInput, emailError, 'Please enter your email address.');
        isValid = false;
        if (!firstInvalidEl) firstInvalidEl = emailInput;
      } else if (emailVal.length > 254 || !emailRegex.test(emailVal)) {
        setFieldError(emailInput, emailError, 'Please enter a valid email address (for example, name@company.com).');
        isValid = false;
        if (!firstInvalidEl) firstInvalidEl = emailInput;
      }

      const msgVal = messageInput ? messageInput.value.trim() : '';
      if (!msgVal) {
        setFieldError(messageInput, messageError, 'Please enter your message.');
        isValid = false;
        if (!firstInvalidEl) firstInvalidEl = messageInput;
      } else if (msgVal.length < 10) {
        setFieldError(messageInput, messageError, 'Please enter at least 10 characters.');
        isValid = false;
        if (!firstInvalidEl) firstInvalidEl = messageInput;
      } else if (msgVal.length > 3000) {
        setFieldError(messageInput, messageError, 'Message cannot exceed 3,000 characters.');
        isValid = false;
        if (!firstInvalidEl) firstInvalidEl = messageInput;
      }

      if (!isValid) {
        if (firstInvalidEl) firstInvalidEl.focus();
        return;
      }

      const payloadStr = JSON.stringify({
        name: nameVal,
        email: emailVal,
        subject: 'Portfolio Contact Inquiry',
        message: msgVal,
        rs_hp_website: hpInput ? hpInput.value.trim() : '',
        renderTime: formRenderTime,
      });

      if (payloadStr.length > 10240) {
        showFormAlert('error', 'Message too large:', 'Submission exceeds the 10 KB limit.');
        return;
      }

      const btnText = btnSubmit.querySelector('.btn-text');
      const btnIcon = btnSubmit.querySelector('.btn-icon');
      const originalText = btnText ? btnText.textContent : 'Send message';

      btnSubmit.disabled = true;
      if (btnText) btnText.textContent = 'Sending...';
      let spinner = btnSubmit.querySelector('.btn-submit-spinner');
      if (!spinner) {
        spinner = document.createElement('span');
        spinner.className = 'btn-submit-spinner';
        spinner.setAttribute('aria-hidden', 'true');
        btnSubmit.insertBefore(spinner, btnSubmit.firstChild);
      }
      spinner.style.display = 'inline-block';
      if (btnIcon) btnIcon.style.display = 'none';

      try {
        const response = await fetch('/api/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: payloadStr,
        });
        const data = await response.json().catch(() => ({}));

        if (response.ok && data.success) {
          sessionStorage.setItem('rs_last_submit_ts', Date.now().toString());
          contactForm.reset();
          clearAllErrors();
          openSuccessModal();
        } else {
          let errMsg = data.error || 'Server error while dispatching message.';
          if (response.status === 429) {
            const retrySec = data.retryAfter || response.headers.get('Retry-After') || 30;
            errMsg = `Rate limit exceeded. Please wait ${retrySec} second${retrySec === 1 ? '' : 's'} before trying again.`;
          } else if (response.status === 409) {
            errMsg = 'This exact message was recently sent. Please update your message or email directly.';
          } else if (response.status === 413) {
            errMsg = 'Message exceeds the 10 KB size limit.';
          }
          throw new Error(errMsg);
        }
      } catch (err) {
        showFormAlert(
          'error',
          'Submission notice:',
          err.message || 'Unable to connect to the server. Your text is preserved above.',
          true
        );
      } finally {
        btnSubmit.disabled = false;
        if (btnText) btnText.textContent = originalText;
        if (spinner) spinner.style.display = 'none';
        if (btnIcon) btnIcon.style.display = '';
      }
    });
  }

  /* --------------------------------------------------------------------------
     8. Copy Email Button
     -------------------------------------------------------------------------- */
  const copyEmailBtn = document.getElementById('copyEmailBtn');
  const copyEmailStatus = document.getElementById('copyEmailStatus');
  if (copyEmailBtn) {
    copyEmailBtn.addEventListener('click', () => {
      const email = copyEmailBtn.getAttribute('data-email') || 'mr.rabiussani@gmail.com';
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(email).then(() => {
        const label = copyEmailBtn.querySelector('.email-text-label');
        if (label) {
          label.textContent = 'Copied';
          setTimeout(() => {
            label.textContent = 'Copy';
          }, 2000);
        }
        if (copyEmailStatus) {
          copyEmailStatus.textContent = 'Email address copied to clipboard.';
          setTimeout(() => {
            copyEmailStatus.textContent = '';
          }, 2000);
        }
      });
    });
  }

  /* --------------------------------------------------------------------------
     9. Floating Back-to-Top
     -------------------------------------------------------------------------- */
  const floatingBackToTop = document.getElementById('floatingBackToTop');
  if (floatingBackToTop) {
    let isVisible = false;
    let bttRaf = null;
    window.addEventListener(
      'scroll',
      () => {
        if (bttRaf) return;
        bttRaf = requestAnimationFrame(() => {
          const shouldShow = window.scrollY > 320;
          if (shouldShow !== isVisible) {
            isVisible = shouldShow;
            floatingBackToTop.classList.toggle('visible', isVisible);
          }
          bttRaf = null;
        });
      },
      { passive: true }
    );
    floatingBackToTop.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* --------------------------------------------------------------------------
     10. CV Preview Modal
     -------------------------------------------------------------------------- */
  const cvPreviewModal = document.getElementById('cvPreviewModal');
  const btnCloseCvModal = document.getElementById('btnCloseCvModal');
  const cvPdfViewer = document.getElementById('cvPdfViewer');
  const cvLoadingPlaceholder = document.getElementById('cvLoadingPlaceholder');
  const cvPreviewTriggers = document.querySelectorAll(
    '#btnPreviewCvSidebar, #btnPreviewCvDrawer, .trigger-cv-preview'
  );

  function openCvModal() {
    if (!cvPreviewModal) return;
    if (cvPdfViewer && !cvPdfViewer.getAttribute('src')) {
      const srcUrl =
        cvPdfViewer.getAttribute('data-src') ||
        './CV/Md_Rabius_Sani_CV.pdf#toolbar=1&navpanes=0&view=FitH';
      if (cvLoadingPlaceholder) cvLoadingPlaceholder.style.display = 'flex';
      cvPdfViewer.onload = () => {
        if (cvLoadingPlaceholder) cvLoadingPlaceholder.style.display = 'none';
      };
      cvPdfViewer.setAttribute('src', srcUrl);
    }
    openDialogOverlay(cvPreviewModal, btnCloseCvModal);
  }

  cvPreviewTriggers.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (mobileDrawer && mobileDrawer.classList.contains('open')) {
        closeMobileDrawer(false);
      }
      openCvModal();
    });
  });

  if (btnCloseCvModal) {
    btnCloseCvModal.addEventListener('click', () => closeDialogOverlay(cvPreviewModal));
  }
  if (cvPreviewModal) {
    cvPreviewModal.addEventListener('click', (e) => {
      if (e.target === cvPreviewModal) closeDialogOverlay(cvPreviewModal);
    });
  }

  /* --------------------------------------------------------------------------
     11. Global Keyboard Handling (Escape & Focus Trap)
     -------------------------------------------------------------------------- */
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      trapTabKey(e);
      return;
    }
    if (e.key === 'Escape' && activeDialog) {
      if (activeDialog === mobileDrawer) {
        closeMobileDrawer(true);
      } else {
        closeDialogOverlay(activeDialog);
      }
    }
  });
});
