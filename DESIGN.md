# Design System: Rabius Sani — Editorial Carbon & Signal Vermilion

## 1. Visual Theme & Atmosphere
An architectural, restrained engineering and data-analytics portfolio built on tactile matte surfaces (`#111113` Editorial Carbon & `#F6F4EF` Warm Paper), ultra-subtle studio ambient lighting + archival film-grain texture, and crisp `1px` structural hairlines. Global repeating blueprint grid lines are intentionally omitted behind body text so drafting grids appear exclusively inside focal portrait chambers (`Hero` and `About`). Zero neon glow, zero blurred color blobs, and balanced layout variety across every scroll zone.

## 2. Color Palette & Semantic Roles (WCAG AA Verified)

### Dark Mode (Editorial Carbon)
- **Canvas Charcoal** (`#111113`) — Primary viewport canvas & blueprint backdrop
- **Sidebar Slate** (`#141417`) — Navigation dock surface
- **Surface Carbon** (`#18181B`) — Primary cards, index container, spotlight frames
- **Elevated Carbon** (`#202025`) — Active tiles, inputs, secondary pills
- **Hover Carbon** (`#27272D`) — Interactive hover elevation
- **Hairline Border** (`rgba(244, 244, 245, 0.09)` / `0.18` strong) — Structural dividers
- **Chalk Ink** (`#F4F4F5`) — Display & primary reading text (16–17:1)
- **Slate Gray** (`#A1A1AA`) — Body paragraphs & secondary labels (~6.9:1)
- **Steel Muted** (`#94949E`) — Technical metadata, indices, timestamps (>= 5.4:1)
- **Signal Vermilion** (`#E85D3F` / hover `#F06E52` / readable ink `#F27A5F`) — Single signature accent (`#111113` ink on `#E85D3F` = 5.45:1)
- **Live Status Emerald** (`#34D399`) — Availability beacon & active repository status

### Light Mode (Warm Paper)
- **Warm Paper** (`#F6F4EF`) — Primary viewport canvas
- **Sidebar Alabaster** (`#FAF8F4`) — Navigation dock surface
- **Surface Parchment** (`#ECE9E2`) — Primary cards & frames
- **Elevated Stone** (`#E2DED5`) — Nested preview surfaces & pills
- **Hover Stone** (`#D8D3C8`) — Interactive hover elevation
- **Hairline Border** (`rgba(17, 17, 19, 0.10)` / `0.22` strong) — Structural dividers
- **Obsidian Ink** (`#111113`) — Primary reading & display ink (~16–17:1)
- **Graphite Secondary** (`#4A4A52`) — Body copy (~7.2:1)
- **Muted Slate** (`#575760`) — Metadata & technical annotations (>= 5.9:1)
- **Burnt Terracotta** (`#C84326` / hover `#B2391E` / readable ink `#A93218`) — Single signature accent (`#FFFFFF` on `#C84326` = 4.90:1)
- **Deep Emerald** (`#03664A`) — Active availability indicator (>= 5.5:1)

## 3. Typography & Browser Surfaces
- **Self-Hosted Webfonts (`/fonts/*.woff2`, `font-display: swap` + preloads):** `outfit-latin.woff2` (`32.3 KB`), `plus-jakarta-sans-latin.woff2` (`27.3 KB`), and `jetbrains-mono-latin.woff2` (`31.4 KB`) served with metric-adjusted system fallback faces (`Outfit Fallback`, `Plus Jakarta Fallback`) to prevent webfont swap layout shifts.
- **Display:** `Outfit` (`-0.025em` to `-0.03em` tracking, fluid scale up to `4.25rem`, balanced headings)
- **Body:** `Plus Jakarta Sans` (`15px–16px`, `1.65` line-height, `62ch–68ch` line measure)
- **Technical / Indices / Tabular Data:** `JetBrains Mono` with `font-variant-numeric: tabular-nums`
- **Browser Surfaces:** Custom `::selection` (accent tint + crisp ink), `caret-color` pinned to `--accent`, custom slim scrollbars styled from canvas/surface/border tokens, explicit `outline: 2px solid var(--accent)` focus rings, calibrated `text-underline-offset`, and `scroll-margin-top` offsets (`24px` desktop / `84px` mobile) clearing the fixed `64px` top bar.

## 4. Layout & Component Architecture
- **Navbar Profile Avatar & Availability:** Dedicated `512x512` close-up studio portrait (`Images/avatar-opt.webp`) framed inside a circular `42px` avatar beside a streamlined single-line `Open to opportunities` pill anchored above the CV actions, paired with centered `15px` borderless social icon links sharing the blooming accent-halo treatment with the `Connect with me` row.
- **Poster-Scale Asymmetric Hero & Sealed Chamber:** Full-viewport composition (`hero-top-rail` corner coordinates, conversational `Hi, I'm` greeting leading into mega `Rabius Sani` display lockup, grounded 4-column `hero-kpi-bar` covering Experience, Projects, Client satisfaction, and Education) paired with a sealed geometric portrait vessel (`clip-path` + `overflow: hidden` on the root stage, internal atmospheric reticle, bottom gradient floor blend, and perimeter `chamfer-outline-svg` on top so subject and shape merge seamlessly).
- **About Composition:** Centered 2-column editorial bio paired with a sealed chamfered studio portrait container (`about-gallery-frame`, zero overlapping dashed shapes or raw trouser seam cutoff via bottom tonal gradient glaze).
- **Capabilities (`03 / CAPABILITIES`):** Sticky left manifesto column paired on desktop with a borderless 4-row `1px` hairline specification ledger on the right (zero rounded boxes).
- **Selected Work (`04 / SELECTED WORK`):**
  - *Digital Products Spotlight:* Asymmetric 3-product spotlight showcase (`PichiTV`, `PichiCRM`, `PichiNote`) standing as the primary card feature mid-page.
  - *2-Column Editorial Hairline Index:* Interactive domain filter tabs (`All (13)`, `Web (5)`, `BI & Excel (4)`, `SQL & Data (4)`) controlling compact, borderless `1px` hairline index rows triggering enriched showcase dialogs with crisp key highlights and live or NDA-scoped actions.
- **Skills & Tools (`05 / SKILLS & TOOLS`):** Architectural 2×2 crosshair grid (`1px` center dividers, zero outer rounded card frames) organizing 23 tools across balanced domains (`01 Web & application`, `02 Data & analytics`, `03 Design & developer tooling`, `04 AI & workflow`) with compact `6px` vector-icon chips.
- **Connected Process Diagram (Zero Cards):** Continuous SVG S-curve engineering conduit (`01 Think -> 02 Research -> 03 Prototype -> 04 Test -> 05 Build -> 06 Improve`) traced dynamically down a reserved right gutter outside Step `03` and cleanly across the empty inter-row channel via ResizeObserver + GSAP ScrollTrigger.
- **Career Timeline & Education Monograph (`07 / EXPERIENCE`):** Connected vertical `1px` hairline milestone spine on the left (`.exp-spine-list` with active emerald beacon + hover vermilion nodes, context-accurate eyebrows, role lockups, impact summaries, and inline dot-delimited stack tags) paired beside a sticky right-hand `Education` panel (`B.Sc. in Software Engineering — Daffodil International University`).
- **Simple Contact (`08 / CONTACT`), Centered Connect Strip & 2-Row Footer:** Non-repetitive editorial prompt (`Need a digital product built, or have a question or feedback?` + 1-hour direct reply SLA + paired tactile `Direct channels` controls for Email `mailto`/Copy and WhatsApp direct chat) beside a clean 3-field box (`Name`, `Email`, `Message`); followed by a centered `Connect with me` hairline eyebrow and compact `15px` icon-only social links with blooming accent halos (`GitHub`, `WhatsApp`, `X`, `YouTube`, `Instagram`, `Facebook`), and finished with a compact 2-row hairline footer.

## 5. Motion Thesis (GSAP 3 + ScrollTrigger)
- **Focal Moment:** Staggered hero load sequence (`top rail` -> `display name` -> `tagline/copy/actions` -> `bottom rail` -> `sealed portrait geometry`) resolving cleanly within `~650ms`.
- **Scroll Continuity:** Scrubbed `.scroll-progress-rail` across full document height; internal blueprint grid depth parallax strictly confined *inside* sealed portrait chambers so borders never detach from subjects; sequential SVG stroke draw (`strokeDashoffset`) + node activation along the Process flow; `ScrollTrigger.batch()` staggered entrances (`once: true`) for spotlight/grid cards and ledger rows.
- **Perpetual Loop (Bounded & Paused Offscreen):** Slow `42s` orbital degree-ring rotation stopped automatically via `IntersectionObserver`, `document.visibilityState`, and `(prefers-reduced-motion: reduce)`.
- **Safe Defaults & Reduced Motion:** Every element renders at full readable visibility by default (`gsap.matchMedia()` gates spatial entrance offsets so disabled JS or reduced motion never hides content or leaves conduit paths unlit).
