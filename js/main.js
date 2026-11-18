/**
 * RABIUS SANI — PERSONAL PORTFOLIO
 * Core Interaction, Theme Switcher, Spotlight & Modal Engine
 */

document.addEventListener('DOMContentLoaded', () => {

  /* --------------------------------------------------------------------------
     1. Light / Dark Theme Switcher
     -------------------------------------------------------------------------- */
  const themeToggle = document.getElementById('themeToggle');
  const themeToggleText = document.getElementById('themeToggleText');
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const themeIcon = document.getElementById('themeIcon');
  const themeLabel = document.getElementById('themeLabel');
  const mobileThemeToggle = document.getElementById('mobileThemeToggle');
  const htmlEl = document.documentElement;

  const moonSvg = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>`;
  const sunSvg = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`;

  function applyTheme(theme) {
    htmlEl.setAttribute('data-theme', theme);
    if (theme === 'light') {
      if (themeIcon) themeIcon.innerHTML = sunSvg;
      if (themeLabel) themeLabel.textContent = 'Light';
      if (themeToggleText) themeToggleText.textContent = 'DARK';
      if (mobileThemeToggle) mobileThemeToggle.innerHTML = sunSvg;
    } else {
      if (themeIcon) themeIcon.innerHTML = moonSvg;
      if (themeLabel) themeLabel.textContent = 'Dark';
      if (themeToggleText) themeToggleText.textContent = 'LIGHT';
      if (mobileThemeToggle) mobileThemeToggle.innerHTML = moonSvg;
    }
    localStorage.setItem('rs_portfolio_theme', theme);
  }

  const savedTheme = localStorage.getItem('rs_portfolio_theme') || 'dark';
  applyTheme(savedTheme);

  function toggleTheme() {
    const current = htmlEl.getAttribute('data-theme') || 'dark';
    const nextTheme = current === 'dark' ? 'light' : 'dark';
    applyTheme(nextTheme);
  }

  if (themeToggle) {
    themeToggle.addEventListener('click', toggleTheme);
  }
  if (themeToggleText) {
    themeToggleText.addEventListener('click', toggleTheme);
  }
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', toggleTheme);
  }
  if (mobileThemeToggle) {
    mobileThemeToggle.addEventListener('click', toggleTheme);
  }

  /* --------------------------------------------------------------------------
     1.1 Mobile Drawer Navigation
     -------------------------------------------------------------------------- */
  const mobileMenuTrigger = document.getElementById('mobileMenuTrigger');
  const mobileDrawerClose = document.getElementById('mobileDrawerClose');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const mobileDrawerLinks = document.querySelectorAll('.mobile-drawer-link');

  function openMobileDrawer() {
    if (mobileDrawer) {
      mobileDrawer.classList.add('open');
      document.body.style.overflow = 'hidden';
    }
  }

  function closeMobileDrawer() {
    if (mobileDrawer) {
      mobileDrawer.classList.remove('open');
      document.body.style.overflow = '';
    }
  }

  if (mobileMenuTrigger) {
    mobileMenuTrigger.addEventListener('click', openMobileDrawer);
  }
  if (mobileDrawerClose) {
    mobileDrawerClose.addEventListener('click', closeMobileDrawer);
  }
  mobileDrawerLinks.forEach((link) => {
    link.addEventListener('click', closeMobileDrawer);
  });

  /* --------------------------------------------------------------------------
     2. Ambient Cursor Spotlight & Interactive Card Hover (Zero-Layout Thrashing)
     -------------------------------------------------------------------------- */
  const spotlight = document.querySelector('.cursor-spotlight');
  const isFinePointer = window.matchMedia('(pointer: fine)').matches;

  if (isFinePointer) {
    let spotlightRaf = null;
    let targetX = -9999;
    let targetY = -9999;

    window.addEventListener('pointermove', (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!spotlightRaf && spotlight) {
        spotlightRaf = requestAnimationFrame(() => {
          spotlight.style.transform = `translate3d(${targetX - 240}px, ${targetY - 240}px, 0)`;
          spotlightRaf = null;
        });
      }
    }, { passive: true });

    // Delegate card specular glow: only calculate when pointer interacts with THAT card
    const interactiveCards = document.querySelectorAll(
      '.glass-card, .service-card, .child-app-card, .parent-work-card, .category-mini-card, .process-step-card, .timeline-card, .edu-glass-card, .contact-form-card'
    );

    interactiveCards.forEach((card) => {
      let cardRect = null;
      let cardRaf = null;

      card.addEventListener('pointerenter', () => {
        cardRect = card.getBoundingClientRect();
      }, { passive: true });

      card.addEventListener('pointermove', (e) => {
        if (!cardRect) cardRect = card.getBoundingClientRect();
        if (cardRaf) return;
        const clientX = e.clientX;
        const clientY = e.clientY;
        cardRaf = requestAnimationFrame(() => {
          if (!cardRect) cardRect = card.getBoundingClientRect();
          if (cardRect) {
            const x = clientX - cardRect.left;
            const y = clientY - cardRect.top;
            card.style.setProperty('--mouse-x', `${x}px`);
            card.style.setProperty('--mouse-y', `${y}px`);
          }
          cardRaf = null;
        });
      }, { passive: true });

      card.addEventListener('pointerleave', () => {
        if (cardRaf) {
          cancelAnimationFrame(cardRaf);
          cardRaf = null;
        }
        cardRect = null;
      }, { passive: true });
    });
  } else if (spotlight) {
    // Touch/Mobile devices: disable spotlight to save battery & CPU
    spotlight.style.display = 'none';
  }

  /* --------------------------------------------------------------------------
     3. High-Performance Scroll-Spy Navigation (IntersectionObserver)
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
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          setActiveNav(entry.target.getAttribute('id'));
        }
      });
    }, {
      rootMargin: '-20% 0px -65% 0px',
      threshold: 0
    });

    sections.forEach((sec) => observer.observe(sec));
  } else {
    // Fallback throttled with RAF
    let scrollRaf = null;
    window.addEventListener('scroll', () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        const scrollPos = window.scrollY + 220;
        let matchedId = '';
        sections.forEach((section) => {
          if (scrollPos >= section.offsetTop && scrollPos < section.offsetTop + section.offsetHeight) {
            matchedId = section.getAttribute('id');
          }
        });
        if (matchedId) setActiveNav(matchedId);
        scrollRaf = null;
      });
    }, { passive: true });
  }

  /* --------------------------------------------------------------------------
     4. Smooth Anchor Link Navigation
     -------------------------------------------------------------------------- */
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId === '#' || !targetId) return;

      const targetEl = document.querySelector(targetId);
      if (targetEl) {
        e.preventDefault();
        targetEl.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }
    });
  });

  /* --------------------------------------------------------------------------
     5. Interactive Project Showcase Modal Data & Handler
     -------------------------------------------------------------------------- */
  const projectDatabase = {
    pichitv: {
      tag: 'Digital Product • 01',
      title: 'PichiTV — Digital Media & Streaming App',
      description: 'An interactive streaming and media content application engineered with a sleek modern interface, real-time media feeds, categorized channels, and ultra-smooth fluid navigation.',
      previewText: '📺 Media Interface Engine with ambient player controls, adaptive video grid, and responsive dark glass aesthetic.',
      techStack: ['React', 'JavaScript', 'HTML5', 'CSS3', 'Media Stream API', 'UI/UX Design'],
      isPrivate: false,
      githubUrl: 'https://github.com/mohammad-rabius-sani/PichiTv',
      demoLabel: 'View on GitHub',
      secondaryUrl: 'https://github.com/mohammad-rabius-sani/PichiPie_Tv_Apk-Only',
      secondaryLabel: 'Download APK Release'
    },
    pichicrm: {
      tag: 'Digital Product • 02',
      title: 'PichiCRM — Client & Workflow Platform',
      description: 'A comprehensive CRM and business pipeline application designed to organize client communications, track deal stages, manage invoices, and provide real-time sales visibility in one centralized dashboard.',
      previewText: '💼 Interactive Kanban stages, customer lifetime analytics, automated task reminders, and high-clarity data tables.',
      techStack: ['JavaScript', 'HTML5/CSS3', 'Data Pipelines', 'REST API', 'Chart.js', 'Figma'],
      isPrivate: true,
      privateNotice: 'Proprietary enterprise CRM built for client operations. The source code, client schemas, and production database are protected under non-disclosure agreements (NDA). System architecture breakdown and code samples are available upon request.',
      inquirySubject: 'Architecture Walkthrough for PichiCRM'
    },
    pichinote: {
      tag: 'Digital Product • 03',
      title: 'PichiNote — Private Offline Audio Notebook',
      description: 'A privacy-first personal audio notebook engineered for capturing voice memos, ambient thoughts, and structured notes completely offline with zero third-party data transmission.',
      previewText: '🎙️ Local-first audio engine, offline playback visualizer, encrypted local storage, and instant transcription workflows.',
      techStack: ['JavaScript', 'Web Audio API', 'IndexedDB', 'HTML5/CSS3', 'Privacy Architecture'],
      isPrivate: false,
      githubUrl: 'https://github.com/mohammad-rabius-sani/PichiNote-Private-Offline-Audio-Notebook',
      demoLabel: 'View on GitHub',
      secondaryUrl: 'https://github.com/mohammad-rabius-sani',
      secondaryLabel: 'Explore Open Source'
    },
    pichiscan: {
      tag: 'Digital Product • 03',
      title: 'PichiNote — Private Offline Audio Notebook',
      description: 'A privacy-first personal audio notebook engineered for capturing voice memos, ambient thoughts, and structured notes completely offline with zero third-party data transmission.',
      previewText: '🎙️ Local-first audio engine, offline playback visualizer, encrypted local storage, and instant transcription workflows.',
      techStack: ['JavaScript', 'Web Audio API', 'IndexedDB', 'HTML5/CSS3', 'Privacy Architecture'],
      isPrivate: false,
      githubUrl: 'https://github.com/mohammad-rabius-sani/PichiNote-Private-Offline-Audio-Notebook',
      demoLabel: 'View on GitHub',
      secondaryUrl: 'https://github.com/mohammad-rabius-sani',
      secondaryLabel: 'Explore Open Source'
    },
    ecommerce: {
      tag: 'Website Development • 01',
      title: 'E-commerce Platforms & Stores',
      description: 'Custom e-commerce platforms engineered for conversion, fast load times, dynamic product filtering, seamless shopping carts, and secure checkout experiences.',
      previewText: '🛒 High-converting product catalogs, intuitive cart workflows, mobile-optimized checkout, and payment gateways.',
      techStack: ['WordPress / WooCommerce', 'JavaScript', 'Responsive CSS', 'SEO Optimization'],
      isPrivate: false,
      githubUrl: 'https://github.com/mohammad-rabius-sani/E-Commerce-Website',
      demoLabel: 'View on GitHub',
      secondaryUrl: 'https://github.com/mohammad-rabius-sani',
      secondaryLabel: 'More Web Projects'
    },
    personal: {
      tag: 'Website Development • 02',
      title: 'Personal & Portfolio Websites',
      description: 'Distinctive personal branding and portfolio websites designed with high-end glassmorphism, smooth animations, and memorable storytelling.',
      previewText: '👤 Interactive portfolios, custom monogram branding, responsive docks, and contact terminals.',
      techStack: ['HTML5', 'CSS3 Glassmorphism', 'Vanilla JS', 'Three.js'],
      isPrivate: false,
      githubUrl: 'https://github.com/mohammad-rabius-sani/mohammad-rabius-sani.github.io',
      demoLabel: 'View on GitHub',
      secondaryUrl: 'https://rabiussani.me/',
      secondaryLabel: 'Visit Live Site (rabiussani.me)'
    },
    educational: {
      tag: 'Website Development • 03',
      title: 'Educational Websites & Portals',
      description: 'Academic platforms and learning resource hubs crafted to make coursework, educational materials, and student interaction clear and accessible.',
      previewText: '🎓 Course syllabus viewers, downloadable learning modules, and academic announcement boards.',
      techStack: ['WordPress', 'HTML5', 'CSS3', 'Responsive Design'],
      isPrivate: true,
      privateNotice: 'Custom academic web portal deployed for private educational institutions. Contains institutional syllabus structures and restricted student portal modules. Full case study and architecture breakdown available upon consultation.',
      inquirySubject: 'Case Study Request for Educational Portal'
    },
    organizational: {
      tag: 'Website Development • 04',
      title: 'Organizational & NGO Websites',
      description: 'Institutional websites built for non-profits and professional organizations, emphasizing structured records, programs, public notices, and governance credibility.',
      previewText: '🏛️ Program archives, administrative documentation, news bulletins, and stakeholder directories.',
      techStack: ['WordPress', 'Web Operations', 'Content Management', 'Security'],
      isPrivate: true,
      privateNotice: 'Production website developed for non-profit and institutional organizations. Live system credentials and source files are private to safeguard administrative transparency and donor records.',
      inquirySubject: 'Consultation for Organizational & NGO Platform'
    },
    wordpress: {
      tag: 'Website Development • 05',
      title: 'Custom WordPress Projects',
      description: 'Tailored WordPress solutions, including custom theme architecture, ACF dynamic fields, performance optimization, and clean admin experiences.',
      previewText: '🌐 Custom CMS layouts, lightweight assets, dynamic taxonomies, and SEO structure.',
      techStack: ['WordPress', 'PHP', 'HTML5', 'CSS3', 'MySQL'],
      isPrivate: true,
      privateNotice: 'Client-commissioned bespoke WordPress themes built with custom PHP templates and ACF Pro architectures. Repositories are private to preserve commercial licensing.',
      inquirySubject: 'WordPress Theme Development Inquiry'
    },
    excel: {
      tag: 'Data Analytics • 01',
      title: 'Excel Analysis & Dashboards',
      description: 'Advanced spreadsheets, automated calculation models, dynamic pivot tables, and executive KPI summary sheets transforming raw data into actionable summaries.',
      previewText: '📈 Automated formula workflows, scenario modeling, interactive slicers, and summary charts.',
      techStack: ['Microsoft Excel', 'Advanced Formulas', 'Pivot Tables', 'Data Modeling', 'VBA'],
      isPrivate: false,
      isData: true,
      githubUrl: 'https://github.com/mohammad-rabius-sani/Bike-Sales-Analysis',
      demoLabel: 'Bike Sales Repo (.xlsx)',
      secondaryUrl: 'https://github.com/mohammad-rabius-sani/Vrinda-Store-Data-Analysis',
      secondaryLabel: 'Vrinda Store Analysis'
    },
    powerbi: {
      tag: 'Data Analytics • 02',
      title: 'Power BI Business Reports',
      description: 'Multi-page visual analytics dashboards with drill-through parameters, relationship modeling, and executive KPI trackers delivering deep business intelligence.',
      previewText: '📊 Interactive business intelligence stories, KPI cards, trend comparisons, and geographic maps.',
      techStack: ['Power BI', 'DAX', 'Power Query', 'Data Visualization', 'SQL'],
      isPrivate: false,
      isData: true,
      githubUrl: 'https://github.com/mohammad-rabius-sani/Car-Sales-Dashboard',
      demoLabel: 'Car Sales Repo (.pbix)',
      secondaryUrl: 'https://github.com/mohammad-rabius-sani/-Mobile-Sales-Dashboard-Power-BI-',
      secondaryLabel: 'Mobile Sales Report'
    },
    sql: {
      tag: 'Data Analytics • 03',
      title: 'SQL Relational Queries & Database Design',
      description: 'Structured database queries, complex joins, data cleansing, aggregations, and performance-tuned relational schemas across business databases.',
      previewText: '🗄️ Relational database design, query optimization, aggregated metrics, and reporting views.',
      techStack: ['SQL', 'MySQL', 'BigQuery', 'Data Cleaning', 'Data Architecture'],
      isPrivate: false,
      isData: true,
      githubUrl: 'https://github.com/mohammad-rabius-sani/Music-Store-Data-Analysis',
      demoLabel: 'Music Store SQL Queries',
      secondaryUrl: 'https://github.com/mohammad-rabius-sani/Titanic-Dataset-Analysis',
      secondaryLabel: 'Titanic EDA Queries'
    },
    sales: {
      tag: 'Data Analytics • 04',
      title: 'Sales & Business Performance Analysis',
      description: 'In-depth sales metrics, customer cohorts, product performance comparisons, and predictive trend analysis supporting strategic decisions.',
      previewText: '📊 Revenue projections, retention analysis, channel attribution, and profitability indicators.',
      techStack: ['Excel', 'Power BI', 'Google Sheets', 'Looker Studio'],
      isPrivate: false,
      isData: true,
      githubUrl: 'https://github.com/mohammad-rabius-sani/SuperStore-Sales-Data',
      demoLabel: 'SuperStore Sales Repo',
      secondaryUrl: 'https://github.com/mohammad-rabius-sani/Madhav-Store-Ecommerce-Data',
      secondaryLabel: 'Madhav Store Dataset'
    }
  };

  const modalOverlay = document.getElementById('showcaseModal');
  const modalTag = document.getElementById('modalTag');
  const modalStatusBadge = document.getElementById('modalStatusBadge');
  const modalTitle = document.getElementById('modalTitle');
  const modalDesc = document.getElementById('modalDesc');
  const modalPreview = document.getElementById('modalPreviewText');
  const modalTechStack = document.getElementById('modalTechStack');
  const modalNoticeSlot = document.getElementById('modalNoticeSlot');
  const modalActions = document.getElementById('modalActions');
  const modalCloseBtn = document.getElementById('modalCloseBtn');

  const githubSvg = `<svg viewBox="0 0 24 24" style="width:16px; height:16px; fill:currentColor;"><path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg>`;
  const externalSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px; height:16px;"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>`;
  const lockSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px; height:14px;"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
  const chatSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px; height:16px;"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;

  function openShowcase(projectKey) {
    const data = projectDatabase[projectKey];
    if (!data || !modalOverlay) return;

    modalTag.textContent = data.tag;
    modalTitle.textContent = data.title;
    modalDesc.textContent = data.description;
    modalPreview.textContent = data.previewText;

    // Status Badge in Header
    if (modalStatusBadge) {
      if (data.isPrivate) {
        modalStatusBadge.innerHTML = `<span class="modal-status-pill client-protected">${lockSvg} Private Client Codebase (NDA)</span>`;
      } else if (data.isData) {
        modalStatusBadge.innerHTML = `<span class="modal-status-pill open-source">${githubSvg} Open Dataset & Codebase</span>`;
      } else {
        modalStatusBadge.innerHTML = `<span class="modal-status-pill open-source">${githubSvg} Public GitHub Repository</span>`;
      }
    }

    // Tech Stack Badges
    modalTechStack.innerHTML = '';
    data.techStack.forEach((tech) => {
      const pill = document.createElement('span');
      pill.className = 'tech-badge';
      pill.textContent = tech;
      modalTechStack.appendChild(pill);
    });

    // Private Notice Slot
    if (modalNoticeSlot) {
      if (data.isPrivate) {
        modalNoticeSlot.innerHTML = `
          <div class="modal-private-card">
            <div class="modal-private-header">
              <span class="modal-lock-pill">${lockSvg} Confidential Client Project</span>
              <span class="modal-nda-tag">Protected Under NDA</span>
            </div>
            <p class="modal-private-desc">${data.privateNotice}</p>
          </div>
        `;
      } else {
        modalNoticeSlot.innerHTML = '';
      }
    }

    // Dynamic Action Buttons
    if (modalActions) {
      modalActions.innerHTML = '';

      if (data.isPrivate) {
        // Smart handling for private projects
        const walkthroughBtn = document.createElement('a');
        walkthroughBtn.href = '#contact';
        walkthroughBtn.className = 'btn-primary modal-contact-trigger';
        walkthroughBtn.style.cssText = 'padding:10px 20px; font-size:0.88rem; cursor:pointer;';
        walkthroughBtn.innerHTML = `${chatSvg}<span>Request Architecture Walkthrough</span>`;
        walkthroughBtn.addEventListener('click', (e) => {
          e.preventDefault();
          closeShowcase();
          const contactSec = document.getElementById('contact');
          if (contactSec) {
            contactSec.scrollIntoView({ behavior: 'smooth' });
          }
          const subjInput = document.getElementById('formSubject');
          const msgInput = document.getElementById('formMessage');
          if (subjInput) {
            subjInput.value = data.inquirySubject || `Inquiry regarding ${data.title}`;
          }
          if (msgInput) {
            msgInput.focus();
          }
        });

        const githubProfileBtn = document.createElement('a');
        githubProfileBtn.href = 'https://github.com/mohammad-rabius-sani';
        githubProfileBtn.target = '_blank';
        githubProfileBtn.rel = 'noopener noreferrer';
        githubProfileBtn.className = 'btn-secondary';
        githubProfileBtn.style.cssText = 'padding:10px 20px; font-size:0.88rem;';
        githubProfileBtn.innerHTML = `${githubSvg}<span>Explore GitHub Profile</span>`;

        modalActions.appendChild(walkthroughBtn);
        modalActions.appendChild(githubProfileBtn);
      } else {
        // Public project with verified GitHub repo
        const primaryBtn = document.createElement('a');
        primaryBtn.href = data.githubUrl || 'https://github.com/mohammad-rabius-sani';
        primaryBtn.target = '_blank';
        primaryBtn.rel = 'noopener noreferrer';
        primaryBtn.className = 'btn-primary';
        primaryBtn.style.cssText = 'padding:10px 20px; font-size:0.88rem;';
        primaryBtn.innerHTML = `${githubSvg}<span>${data.demoLabel || 'View on GitHub'}</span>`;
        modalActions.appendChild(primaryBtn);

        if (data.secondaryUrl) {
          const secondaryBtn = document.createElement('a');
          secondaryBtn.href = data.secondaryUrl;
          secondaryBtn.target = '_blank';
          secondaryBtn.rel = 'noopener noreferrer';
          secondaryBtn.className = 'btn-secondary';
          secondaryBtn.style.cssText = 'padding:10px 20px; font-size:0.88rem;';
          secondaryBtn.innerHTML = `${externalSvg}<span>${data.secondaryLabel || 'Live Preview'}</span>`;
          modalActions.appendChild(secondaryBtn);
        }
      }
    }

    modalOverlay.removeAttribute('inert');
    modalOverlay.setAttribute('aria-hidden', 'false');
    modalOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeShowcase() {
    if (!modalOverlay) return;
    modalOverlay.classList.remove('active');
    modalOverlay.setAttribute('inert', '');
    modalOverlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  document.querySelectorAll('[data-showcase]').forEach((trigger) => {
    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      const key = trigger.getAttribute('data-showcase');
      openShowcase(key);
    });
  });

  if (modalCloseBtn) {
    modalCloseBtn.addEventListener('click', closeShowcase);
  }

  if (modalOverlay) {
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) {
        closeShowcase();
      }
    });
  }

  /* --------------------------------------------------------------------------
     5. Showcase Modal Escape Handler & Success Modal Escape Handler
     -------------------------------------------------------------------------- */
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const cvModal = document.getElementById('cvPreviewModal');
      if (cvModal && cvModal.classList.contains('active')) {
        closeCvModal();
        return;
      }
      const successModal = document.getElementById('contactSuccessModal');
      if (successModal && successModal.classList.contains('active')) {
        closeSuccessModal();
        return;
      }
      if (modalOverlay && modalOverlay.classList.contains('active')) {
        closeShowcase();
      }
    }
  });

  /* --------------------------------------------------------------------------
     6. Contact Form Validation, Submission & Animated Success Modal
     -------------------------------------------------------------------------- */
  const contactForm = document.getElementById('contactForm');
  const btnSubmit = document.getElementById('btnSubmitForm');
  const nameInput = document.getElementById('formName');
  const emailInput = document.getElementById('formEmail');
  const subjectInput = document.getElementById('formSubject');
  const messageInput = document.getElementById('formMessage');
  const hpInput = document.getElementById('rs_hp_website');

  const nameError = document.getElementById('formNameError');
  const emailError = document.getElementById('formEmailError');
  const subjectError = document.getElementById('formSubjectError');
  const messageError = document.getElementById('formMessageError');
  const formAlert = document.getElementById('contactFormAlert');

  const successModal = document.getElementById('contactSuccessModal');
  const successModalCloseBtn = document.getElementById('successModalCloseBtn');
  const successModalActionBtn = document.getElementById('successModalActionBtn');

  // Record form mount timestamp for bot interaction speed detection
  const formRenderTime = Date.now();

  function openSuccessModal() {
    if (!successModal) return;
    // Retrigger checkmark draw animation
    const circle = successModal.querySelector('.checkmark-circle');
    const check = successModal.querySelector('.checkmark-check');
    if (circle) {
      circle.style.animation = 'none';
      void circle.offsetHeight;
      circle.style.animation = '';
    }
    if (check) {
      check.style.animation = 'none';
      void check.offsetHeight;
      check.style.animation = '';
    }

    successModal.removeAttribute('inert');
    successModal.setAttribute('aria-hidden', 'false');
    successModal.classList.add('active');
    document.body.style.overflow = 'hidden';

    if (successModalActionBtn) {
      setTimeout(() => successModalActionBtn.focus(), 50);
    }
  }

  function closeSuccessModal() {
    if (!successModal) return;
    successModal.classList.remove('active');
    successModal.setAttribute('inert', '');
    successModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (btnSubmit) btnSubmit.focus();
  }

  if (successModalCloseBtn) {
    successModalCloseBtn.addEventListener('click', closeSuccessModal);
  }
  if (successModalActionBtn) {
    successModalActionBtn.addEventListener('click', closeSuccessModal);
  }
  if (successModal) {
    successModal.addEventListener('click', (e) => {
      if (e.target === successModal) {
        closeSuccessModal();
      }
    });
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
    clearFieldError(subjectInput, subjectError);
    clearFieldError(messageInput, messageError);
    if (formAlert) {
      formAlert.style.display = 'none';
      formAlert.className = 'form-alert-banner';
      formAlert.innerHTML = '';
    }
  }

  if (nameInput) {
    nameInput.addEventListener('input', () => clearFieldError(nameInput, nameError));
  }
  if (emailInput) {
    emailInput.addEventListener('input', () => clearFieldError(emailInput, emailError));
  }
  if (subjectInput) {
    subjectInput.addEventListener('input', () => clearFieldError(subjectInput, subjectError));
  }
  if (messageInput) {
    messageInput.addEventListener('input', () => clearFieldError(messageInput, messageError));
  }

  if (contactForm && btnSubmit) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAllErrors();

      // Check 30s Client Submission Cooldown
      const lastSubmitTs = parseInt(sessionStorage.getItem('rs_last_submit_ts') || '0', 10);
      const secondsSinceLast = Math.floor((Date.now() - lastSubmitTs) / 1000);
      if (secondsSinceLast < 30) {
        const remainingWait = 30 - secondsSinceLast;
        if (formAlert) {
          formAlert.className = 'form-alert-banner warning';
          formAlert.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <div><strong>Cooldown active:</strong> Please wait ${remainingWait} second${remainingWait === 1 ? '' : 's'} before submitting another message.</div>
          `;
          formAlert.style.display = 'flex';
          formAlert.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        return;
      }

      // Field Validation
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
      const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
      if (!emailVal) {
        setFieldError(emailInput, emailError, 'Please enter your email address.');
        isValid = false;
        if (!firstInvalidEl) firstInvalidEl = emailInput;
      } else if (emailVal.length > 254) {
        setFieldError(emailInput, emailError, 'Email address cannot exceed 254 characters.');
        isValid = false;
        if (!firstInvalidEl) firstInvalidEl = emailInput;
      } else if (!emailRegex.test(emailVal)) {
        setFieldError(emailInput, emailError, 'Please enter a valid email format (e.g. name@domain.com).');
        isValid = false;
        if (!firstInvalidEl) firstInvalidEl = emailInput;
      }

      const subjVal = subjectInput ? subjectInput.value.trim() : '';
      if (subjVal.length > 120) {
        setFieldError(subjectInput, subjectError, 'Subject cannot exceed 120 characters.');
        isValid = false;
        if (!firstInvalidEl) firstInvalidEl = subjectInput;
      }

      const msgVal = messageInput ? messageInput.value.trim() : '';
      if (!msgVal) {
        setFieldError(messageInput, messageError, 'Please enter your message.');
        isValid = false;
        if (!firstInvalidEl) firstInvalidEl = messageInput;
      } else if (msgVal.length < 10) {
        setFieldError(messageInput, messageError, 'Please enter at least 10 characters so I can assist you properly.');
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

      const hpVal = hpInput ? hpInput.value.trim() : '';
      const payload = {
        name: nameVal,
        email: emailVal,
        subject: subjVal || 'Portfolio Contact Inquiry',
        message: msgVal,
        rs_hp_website: hpVal,
        renderTime: formRenderTime
      };

      const payloadStr = JSON.stringify(payload);
      if (payloadStr.length > 10240) {
        if (formAlert) {
          formAlert.className = 'form-alert-banner error';
          formAlert.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <div><strong>Message too large:</strong> The submission exceeds the maximum allowed payload (10 KB). Please shorten your message.</div>
          `;
          formAlert.style.display = 'flex';
        }
        return;
      }

      // Loading state: Disable submit button to prevent double-submissions
      const btnText = btnSubmit.querySelector('.btn-text');
      const btnIcon = btnSubmit.querySelector('.btn-icon');
      const originalText = btnText ? btnText.textContent : 'Send Message';

      btnSubmit.disabled = true;
      btnSubmit.classList.add('is-loading');
      if (btnText) btnText.textContent = 'Securing & dispatching...';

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
          headers: { 
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: payloadStr
        });

        const data = await response.json().catch(() => ({}));

        if (response.ok && data.success) {
          // Record successful submission timestamp for client cooldown
          sessionStorage.setItem('rs_last_submit_ts', Date.now().toString());

          // Success: reset form and display animated success modal
          contactForm.reset();
          clearAllErrors();

          // Restore button state
          btnSubmit.disabled = false;
          btnSubmit.classList.remove('is-loading');
          if (btnText) btnText.textContent = originalText;
          if (spinner) spinner.style.display = 'none';
          if (btnIcon) btnIcon.style.display = '';

          openSuccessModal();
        } else {
          // Handle specific HTTP error status codes
          let friendlyErrorMsg = data.error || 'Server error while dispatching message.';
          
          if (response.status === 429) {
            const retrySec = data.retryAfter || response.headers.get('Retry-After') || 30;
            friendlyErrorMsg = `Rate limit exceeded. Please wait ${retrySec} second${retrySec === 1 ? '' : 's'} before submitting again.`;
          } else if (response.status === 409) {
            friendlyErrorMsg = 'Duplicate inquiry detected. You have already submitted this exact message recently. Please modify your text or reach out via email.';
          } else if (response.status === 413) {
            friendlyErrorMsg = 'Message exceeds maximum size limit (10 KB). Please shorten your message.';
          }

          throw new Error(friendlyErrorMsg);
        }
      } catch (err) {
        console.error('Contact form submission error:', err);

        // Failure handling: restore button, NEVER show success modal
        btnSubmit.disabled = false;
        btnSubmit.classList.remove('is-loading');
        if (btnText) btnText.textContent = originalText;
        if (spinner) spinner.style.display = 'none';
        if (btnIcon) btnIcon.style.display = '';

        if (formAlert) {
          formAlert.className = 'form-alert-banner error';
          formAlert.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <div>
              <strong>Submission Notice:</strong> ${err.message || 'Unable to connect to server'}. Your text has been preserved above so you can retry or email directly to <a href="mailto:mr.rabiussani@gmail.com" style="color:var(--accent-amber); text-decoration:underline;">mr.rabiussani@gmail.com</a>.
            </div>
          `;
          formAlert.style.display = 'flex';
          formAlert.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }
    });
  }

  /* --------------------------------------------------------------------------
     7. Copy Email Pill / Icon Button
     -------------------------------------------------------------------------- */
  const copyEmailBtn = document.getElementById('copyEmailBtn');
  if (copyEmailBtn) {
    copyEmailBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const email = copyEmailBtn.getAttribute('data-email') || 'mr.rabiussani@gmail.com';
      navigator.clipboard.writeText(email).then(() => {
        const textSpan = copyEmailBtn.querySelector('.email-text-label');
        if (textSpan) {
          const original = textSpan.textContent;
          textSpan.textContent = 'Copied to Clipboard! ✓';
          setTimeout(() => {
            textSpan.textContent = original;
          }, 2000);
        } else {
          const originalTitle = copyEmailBtn.getAttribute('title') || 'Copy Email Address';
          copyEmailBtn.setAttribute('title', 'Copied to Clipboard! ✓');
          copyEmailBtn.style.borderColor = '#10b981';
          copyEmailBtn.style.color = '#10b981';
          setTimeout(() => {
            copyEmailBtn.setAttribute('title', originalTitle);
            copyEmailBtn.style.borderColor = '';
            copyEmailBtn.style.color = '';
          }, 2000);
        }
      });
    });
  }

  /* --------------------------------------------------------------------------
     8. Floating Back-to-Top Button (RAF Throttled)
     -------------------------------------------------------------------------- */
  const floatingBackToTop = document.getElementById('floatingBackToTop');
  if (floatingBackToTop) {
    let isVisible = false;
    let bttRaf = null;

    window.addEventListener('scroll', () => {
      if (bttRaf) return;
      bttRaf = requestAnimationFrame(() => {
        const shouldShow = window.scrollY > 320;
        if (shouldShow !== isVisible) {
          isVisible = shouldShow;
          floatingBackToTop.classList.toggle('visible', isVisible);
        }
        bttRaf = null;
      });
    }, { passive: true });

    floatingBackToTop.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    });
  }

  /* --------------------------------------------------------------------------
     9. Smart CV Preview & Download Engine
     -------------------------------------------------------------------------- */
  const cvPreviewModal = document.getElementById('cvPreviewModal');
  const btnCloseCvModal = document.getElementById('btnCloseCvModal');
  const cvPdfViewer = document.getElementById('cvPdfViewer');
  const cvLoadingPlaceholder = document.getElementById('cvLoadingPlaceholder');
  const cvPreviewTriggers = document.querySelectorAll(
    '#btnPreviewCvSidebar, #btnPreviewCvDrawer, [data-cv-action="preview"], .trigger-cv-preview'
  );

  function openCvModal() {
    if (!cvPreviewModal) return;

    // Load PDF in iframe on first open
    if (cvPdfViewer && !cvPdfViewer.getAttribute('src')) {
      const srcUrl = cvPdfViewer.getAttribute('data-src') || './CV/Md_Rabius_Sani_CV.pdf#toolbar=1&navpanes=0&view=FitH';
      if (cvLoadingPlaceholder) cvLoadingPlaceholder.style.display = 'flex';

      cvPdfViewer.onload = () => {
        if (cvLoadingPlaceholder) cvLoadingPlaceholder.style.display = 'none';
      };

      cvPdfViewer.setAttribute('src', srcUrl);
    }

    cvPreviewModal.removeAttribute('inert');
    cvPreviewModal.classList.add('active');
    cvPreviewModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    if (btnCloseCvModal) btnCloseCvModal.focus();
  }

  function closeCvModal() {
    if (!cvPreviewModal) return;
    cvPreviewModal.classList.remove('active');
    cvPreviewModal.setAttribute('inert', '');
    cvPreviewModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
  }

  cvPreviewTriggers.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      // If mobile drawer is open, close it cleanly first
      const mobileDrawer = document.getElementById('mobileDrawer');
      if (mobileDrawer && mobileDrawer.classList.contains('active')) {
        mobileDrawer.classList.remove('active');
        const drawerBackdrop = document.getElementById('mobileDrawerBackdrop');
        if (drawerBackdrop) drawerBackdrop.classList.remove('active');
        document.body.classList.remove('drawer-open');
      }
      openCvModal();
    });
  });

  if (btnCloseCvModal) {
    btnCloseCvModal.addEventListener('click', closeCvModal);
  }

  if (cvPreviewModal) {
    cvPreviewModal.addEventListener('click', (e) => {
      if (e.target === cvPreviewModal) {
        closeCvModal();
      }
    });
  }

  // Expose for external calls if needed
  window.openCvModal = openCvModal;
  window.closeCvModal = closeCvModal;

  });
