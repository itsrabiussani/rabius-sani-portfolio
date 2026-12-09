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
          bi: 'BI & Excel',
          sql: 'SQL & commercial dataset',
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
      title: 'PichiTV — Digital Media & Streaming App',
      description:
        'An interactive streaming and media application built with a responsive channel grid, media feed navigation, and dark-mode player controls.',
      previewText:
        'Media interface engine supporting categorized channel feeds, adaptive video layouts, and keyboard-friendly channel browsing.',
      highlights: [
        'Categorized channel grid built with React components and Media Stream API controls.',
        'Responsive dark-mode video viewport with keyboard-navigable channel switching.',
        'Companion Android APK release repository maintained alongside the web client.',
      ],
      techStack: ['React', 'JavaScript', 'HTML5', 'CSS3', 'Media Stream API'],
      isPrivate: false,
      githubUrl: `${GITHUB_BASE}/PichiTv`,
      demoLabel: 'View on GitHub',
      secondaryUrl: `${GITHUB_BASE}/PichiPie_Tv_Apk-Only`,
      secondaryLabel: 'APK Release Repo',
    },
    pichicrm: {
      tag: 'Digital product · 02',
      title: 'PichiCRM — Client & Workflow Platform',
      description:
        'A centralized CRM and workflow platform for tracking deal stages, organizing client communications, managing invoices, and monitoring pipeline totals.',
      previewText:
        'Kanban deal stages, structured client records, automated follow-up reminders, and tabular revenue reporting.',
      highlights: [
        'Kanban pipeline board tracking deal progression across client stages.',
        'Structured contact directories paired with follow-up reminders and invoice logs.',
        'Revenue and pipeline totals rendered with Chart.js visualizations and REST endpoints.',
      ],
      techStack: ['JavaScript', 'HTML5', 'CSS3', 'REST API', 'Chart.js', 'Figma'],
      isPrivate: true,
      privateNotice:
        'Proprietary client CRM protected under non-disclosure agreements (NDA). Architecture walkthroughs and redacted samples are available on request.',
      inquirySubject: 'Architecture walkthrough for PichiCRM',
    },
    pichinote: {
      tag: 'Digital product · 03',
      title: 'PichiNote — Private Offline Audio Notebook',
      description:
        'A privacy-first local audio notebook engineered for capturing voice memos and structured notes completely offline without external server sync.',
      previewText:
        'Browser-native Web Audio recording, real-time waveform rendering, and persistent local storage via IndexedDB.',
      highlights: [
        'Zero-backend capture pipeline keeping voice memos and notes local inside IndexedDB.',
        'Live Web Audio API microphone capture with real-time waveform visualization.',
        'Works offline directly in the browser without external telemetry or account sync.',
      ],
      techStack: ['JavaScript', 'Web Audio API', 'IndexedDB', 'HTML5', 'CSS3'],
      isPrivate: false,
      githubUrl: `${GITHUB_BASE}/PichiNote-Private-Offline-Audio-Notebook`,
      demoLabel: 'View on GitHub',
      secondaryUrl: GITHUB_BASE,
      secondaryLabel: 'All repositories',
    },
    ecommerce: {
      tag: 'Web platform · 01',
      title: 'E-commerce Platforms & Stores',
      description:
        'Custom e-commerce storefronts engineered for fast page loads, dynamic product filtering, persistent shopping carts, and clean checkout flows.',
      previewText:
        'Responsive product catalogs, cart state management, mobile-ready checkout screens, and structured SEO metadata.',
      highlights: [
        'Dynamic category filtering and persistent cart state built on WooCommerce and JavaScript.',
        'Mobile-optimized checkout screens tuned for clean navigation and fast loading.',
        'Structured product metadata and clean URLs for search visibility.',
      ],
      techStack: ['WordPress', 'WooCommerce', 'JavaScript', 'CSS3', 'SEO'],
      isPrivate: false,
      githubUrl: `${GITHUB_BASE}/E-Commerce-Website`,
      demoLabel: 'View on GitHub',
      secondaryUrl: GITHUB_BASE,
      secondaryLabel: 'More web projects',
    },
    personal: {
      tag: 'Web platform · 02',
      title: 'Personal & Portfolio Websites',
      description:
        'Custom personal branding and portfolio websites focused on clear information architecture, WCAG accessibility, and zero-dependency performance.',
      previewText:
        'Responsive navigation rails, light and dark theme tokens, interactive case-study dialogs, and hardened contact APIs.',
      highlights: [
        'WCAG-checked dark and warm-paper light design tokens with zero-FOUC theme toggle.',
        'Responsive desktop rail and mobile drawer navigation paired with project dialogs.',
        'Hardened Node.js and Vercel contact API enforcing origin checks and rate limits.',
      ],
      techStack: ['HTML5', 'CSS3', 'Vanilla JS', 'Node.js'],
      isPrivate: false,
      githubUrl: `${GITHUB_BASE}/rabius-sani-portfolio`,
      demoLabel: 'View on GitHub',
      secondaryUrl: 'https://rabiussani.me/',
      secondaryLabel: 'Visit live site',
    },
    educational: {
      tag: 'Web platform · 03',
      title: 'Educational Websites & Portals',
      description:
        'Academic resource hubs designed to keep course syllabi, downloadable study materials, and student notices clear and easy to navigate.',
      previewText:
        'Structured course directories, syllabus viewers, downloadable learning packets, and announcement feeds.',
      highlights: [
        'Organized course directories separating syllabi, study packets, and notices.',
        'Accessible typography and responsive layout across phone and desktop screens.',
        'Role-scoped portal structure keeping restricted student sections protected.',
      ],
      techStack: ['WordPress', 'HTML5', 'CSS3', 'Responsive Design'],
      isPrivate: true,
      privateNotice:
        'Deployed for private educational institutions with restricted student portal sections. Case study details available upon request.',
      inquirySubject: 'Case study request for Educational Portal',
    },
    organizational: {
      tag: 'Web platform · 04',
      title: 'Organizational & Institutional Websites',
      description:
        'Institutional web platforms built around structured records, program archives, public notices, and clear governance directories.',
      previewText:
        'Program documentation archives, administrative directories, news bulletins, and role-based publishing workflows.',
      highlights: [
        'Searchable archives for program records, circulars, and governance notices.',
        'Role-based WordPress editorial publishing for administrative teams.',
        'Hardened hosting and security maintenance for continuous institutional operations.',
      ],
      techStack: ['WordPress', 'Web Operations', 'Content Management', 'Security'],
      isPrivate: true,
      privateNotice:
        'Production platform maintained for institutional operations. Credentials and internal records remain private.',
      inquirySubject: 'Consultation for Organizational Platform',
    },
    wordpress: {
      tag: 'Web platform · 05',
      title: 'Custom WordPress Builds',
      description:
        'Tailored WordPress themes using custom PHP templates, ACF dynamic fields, asset optimization, and clean editorial admin screens.',
      previewText:
        'Custom CMS layouts, lean template hierarchies, structured taxonomies, and technical SEO setup.',
      highlights: [
        'Hand-built PHP template hierarchies and structured custom taxonomies.',
        'Lean asset loading without heavy multipurpose page-builder bloat.',
        'Clean ACF editorial workflows tailored for non-technical content teams.',
      ],
      techStack: ['WordPress', 'PHP', 'HTML5', 'CSS3', 'MySQL'],
      isPrivate: true,
      privateNotice:
        'Client-commissioned custom themes and ACF architectures. Source repositories remain private under commercial agreements.',
      inquirySubject: 'WordPress development inquiry',
    },
    bike_sales: {
      tag: 'BI & Excel · 01',
      title: 'Bike Sales Executive Dashboard (.xlsx)',
      description:
        'Structured Excel workbook turning transactional cycling retail data into interactive regional, age-bracket, and channel KPI views.',
      previewText:
        'Multi-sheet Excel data model combining lookup normalization, pivot tables, slicers, and automated executive charts.',
      highlights: [
        'Cleaned transactional ledger with standardized age brackets and commute segments.',
        'Multi-pivot regional KPI summary driven by interactive timeline and demographic slicers.',
        'Automated executive chart sheet highlighting high-conversion buyer cohorts.',
      ],
      techStack: ['Microsoft Excel', 'Pivot Tables', 'Slicers', 'Data Cleaning'],
      isPrivate: false,
      isData: true,
      githubUrl: `${GITHUB_BASE}/Bike-Sales-Analysis`,
      demoLabel: 'View Repository (.xlsx)',
      secondaryUrl: `${GITHUB_BASE}/Vrinda-Store-Data-Analysis`,
      secondaryLabel: 'Vrinda Store Workbook',
    },
    vrinda_store: {
      tag: 'BI & Excel · 02',
      title: 'Vrinda Store Annual Sales Analysis (.xlsx)',
      description:
        'Annual e-commerce apparel workbook evaluating order fulfillment channels, customer demographics, and monthly revenue pacing.',
      previewText:
        'Cleaned order logs structured into interactive Excel views comparing Amazon, Flipkart, Myntra, and direct sales performance.',
      highlights: [
        'Annual order log normalization across Amazon, Flipkart, Myntra, and direct channels.',
        'Monthly revenue and order volume pacing across gender and age segments.',
        'Order-status breakdown isolating delivered, cancelled, and returned shares.',
      ],
      techStack: ['Microsoft Excel', 'Formulas', 'Pivot Reporting', 'KPI Tracking'],
      isPrivate: false,
      isData: true,
      githubUrl: `${GITHUB_BASE}/Vrinda-Store-Data-Analysis`,
      demoLabel: 'View Repository (.xlsx)',
      secondaryUrl: `${GITHUB_BASE}/Bike-Sales-Analysis`,
      secondaryLabel: 'Bike Sales Workbook',
    },
    car_sales: {
      tag: 'BI & Excel · 03',
      title: 'Car Sales Power BI Dashboard (.pbix)',
      description:
        'Interactive Power BI executive report featuring relational schema design, custom DAX measures, and dealer-level drill-through pages.',
      previewText:
        'Year-to-date automotive unit sales, body-style revenue mix, and regional dealer trend analysis powered by Power Query & DAX.',
      highlights: [
        'Star-schema Power BI model shaped in Power Query for dealer and body-style slicing.',
        'Custom DAX measures comparing YTD unit volume, average price, and revenue deltas.',
        'Interactive drill-through reporting by regional showroom and vehicle category.',
      ],
      techStack: ['Power BI', 'DAX', 'Power Query', 'Star Schema'],
      isPrivate: false,
      isData: true,
      githubUrl: `${GITHUB_BASE}/Car-Sales-Dashboard`,
      demoLabel: 'View Repository (.pbix)',
      secondaryUrl: `${GITHUB_BASE}/-Mobile-Sales-Dashboard-Power-BI-`,
      secondaryLabel: 'Mobile Sales Report',
    },
    mobile_sales: {
      tag: 'BI & Excel · 04',
      title: 'Mobile Sales Report — Power BI (.pbix)',
      description:
        'Multi-page Power BI intelligence dashboard monitoring handset brand market share, pricing tiers, and regional payment preferences.',
      previewText:
        'Interactive brand comparisons, average selling price tracking, and dynamic filtering parameters inside Power BI.',
      highlights: [
        'Brand market-share and average selling price (ASP) comparison visuals.',
        'Regional payment method breakdown across city tiers and price bands.',
        'Dynamic parameter filtering for multi-page executive exploration in Power BI.',
      ],
      techStack: ['Power BI', 'DAX', 'Data Modeling', 'KPI Visualization'],
      isPrivate: false,
      isData: true,
      githubUrl: `${GITHUB_BASE}/-Mobile-Sales-Dashboard-Power-BI-`,
      demoLabel: 'View Repository (.pbix)',
      secondaryUrl: `${GITHUB_BASE}/Car-Sales-Dashboard`,
      secondaryLabel: 'Car Sales Dashboard',
    },
    music_store_sql: {
      tag: 'SQL & Data · 01',
      title: 'Music Store Relational SQL Analysis',
      description:
        'Multi-table PostgreSQL / MySQL exploratory query suite answering customer lifetime value, genre popularity, and regional billing questions.',
      previewText:
        'CTEs, window functions, nested joins, and revenue ranking queries across normalized invoice and catalog schemas.',
      highlights: [
        'Normalized multi-table joins across invoice, customer, track, album, and artist tables.',
        'Common Table Expressions (CTEs) and window functions ranking top spenders per country.',
        'Genre demand and billing city aggregations answering structured business questions.',
      ],
      techStack: ['SQL', 'MySQL', 'CTEs & Window Functions', 'Schema Joins'],
      isPrivate: false,
      isData: true,
      githubUrl: `${GITHUB_BASE}/Music-Store-Data-Analysis`,
      demoLabel: 'View SQL Queries',
      secondaryUrl: `${GITHUB_BASE}/Titanic-Dataset-Analysis`,
      secondaryLabel: 'Titanic EDA Repo',
    },
    titanic_eda: {
      tag: 'SQL & Data · 02',
      title: 'Titanic Dataset Exploratory Data Analysis',
      description:
        'Structured exploratory analysis examining survival distributions, passenger classes, embarkation cohorts, and missing-value imputation.',
      previewText:
        'Reproducible SQL/spreadsheet cohort aggregations surfacing statistical survival factors across fare tiers and family groups.',
      highlights: [
        'Missing-value auditing and embarkation/cabin cleaning rules prior to aggregation.',
        'Survival rate segmentation across passenger class, fare tier, and family size.',
        'Reproducible cohort tables highlighting demographic outcome distributions.',
      ],
      techStack: ['SQL', 'EDA', 'Data Cleaning', 'Cohort Grouping'],
      isPrivate: false,
      isData: true,
      githubUrl: `${GITHUB_BASE}/Titanic-Dataset-Analysis`,
      demoLabel: 'View EDA Repo',
      secondaryUrl: `${GITHUB_BASE}/Music-Store-Data-Analysis`,
      secondaryLabel: 'Music Store SQL',
    },
    superstore_sales: {
      tag: 'SQL & Data · 03',
      title: 'SuperStore Commercial Sales Analytics',
      description:
        'End-to-end commercial dataset analysis breaking down category profitability, discount leakage, and shipping mode turnaround.',
      previewText:
        'Profit-margin segmentation, sub-category loss detection, and regional performance trends for retail operations.',
      highlights: [
        'Sub-category margin audit pinpointing discount thresholds driving negative profit.',
        'Shipping-mode turnaround and regional revenue comparisons across customer segments.',
        'Executive KPI views built across Excel, Power BI, and Looker Studio.',
      ],
      techStack: ['Excel', 'Power BI', 'Looker Studio', 'Margin Analysis'],
      isPrivate: false,
      isData: true,
      githubUrl: `${GITHUB_BASE}/SuperStore-Sales-Data`,
      demoLabel: 'View Analysis Repo',
      secondaryUrl: `${GITHUB_BASE}/Madhav-Store-Ecommerce-Data`,
      secondaryLabel: 'Madhav Store Data',
    },
    madhav_store: {
      tag: 'SQL & Data · 04',
      title: 'Madhav Store E-Commerce Dataset',
      description:
        'Commercial e-commerce order and customer cohort workbook tracking seasonal order peaks, category contribution, and state-level volume.',
      previewText:
        'Profitability breakdown, payment method distribution, and quarterly target variance across online retail SKUs.',
      highlights: [
        'Quarterly target variance and seasonal peak tracking across online retail SKUs.',
        'State-level order volume and category profit contribution analysis.',
        'Payment mode distribution comparing COD, UPI, card, and EMI order shares.',
      ],
      techStack: ['Excel', 'Google Sheets', 'Power BI', 'Cohort Metrics'],
      isPrivate: false,
      isData: true,
      githubUrl: `${GITHUB_BASE}/Madhav-Store-Ecommerce-Data`,
      demoLabel: 'View Analysis Repo',
      secondaryUrl: `${GITHUB_BASE}/SuperStore-Sales-Data`,
      secondaryLabel: 'SuperStore Sales',
    },
  };

  const modalOverlay = document.getElementById('showcaseModal');
  const modalTag = document.getElementById('modalTag');
  const modalStatusBadge = document.getElementById('modalStatusBadge');
  const modalTitle = document.getElementById('modalTitle');
  const modalDesc = document.getElementById('modalDesc');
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
