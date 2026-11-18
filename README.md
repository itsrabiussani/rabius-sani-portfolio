# Mohammad Rabius Sani — Software Engineering Portfolio

A modern, high-performance, cybersecurity-hardened portfolio website and interactive showcase built for **Mohammad Rabius Sani** (Software Engineer & Creative Builder).

The project is architected with a vanilla JavaScript and modern CSS frontend, an interactive WebGL canvas background, an embedded curriculum vitae preview system, and a zero-dependency hardened Node.js backend server with multi-tier rate limiting and Resend email integration.

---

## Key Highlights

- **Lighthouse Scores:** 100/100 Accessibility, 100/100 Best Practices, 100/100 SEO.
- **Core Web Vitals:** Cumulative Layout Shift (CLS) of `0.0159`, instant First Contentful Paint, and preloaded Largest Contentful Paint (LCP) hero asset.
- **Next-Gen Asset Pipeline:** 91.6% media payload reduction through WebP conversion with alpha-channel preservation and fallback `<picture>` elements.
- **Cybersecurity Hardening:** Built-in OWASP Top 10 mitigations, strict CSP/HSTS/CORS headers, RFC 5321 email sanitization, and directory traversal blocks.
- **Bot & Spam Protection:** Anti-bot honeypot fields, 1.5-second human interaction timing defense, SHA-256 duplicate submission fingerprinting, and multi-tier rate limiting.
- **Interactive CV Viewer:** Integrated browser-based PDF preview modal with dynamic `inert` accessibility management, responsive fallback cards, and direct download links.
- **Zero Runtime Dependencies:** Standalone production server runs entirely on native Node.js core modules (`http`, `https`, `crypto`, `fs`, `path`, `zlib`), eliminating npm supply-chain vulnerabilities.
- **Deployment Flexibility:** Runs seamlessly as a standalone Node.js server, Docker container, or Vercel serverless application.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Semantic HTML5, Modern CSS3 (CSS Variables, Flexbox, Grid, Glassmorphism), Vanilla ES6+ JavaScript |
| **Visuals & 3D** | Three.js (WebGL background particle field), Custom SVG vector icon library |
| **Backend Runtime** | Node.js (>= 18.0.0) standard library HTTP server (`server.js`) |
| **Serverless Integration** | Vercel Serverless Functions (`/api/send-email.js`, `/api/contact.js`) |
| **Email Delivery** | Resend API (HTTPS REST integration with free-tier quota protection) |
| **Accessibility & SEO** | WCAG 2.1 AA compliant, Schema.org Person JSON-LD, Open Graph, Twitter Cards, `robots.txt`, `sitemap.xml` |
| **Testing & Verification** | Node.js cybersecurity test harness, Playwright browser test suite |

---

## Project Structure

```text
├── api/                     # Vercel serverless function endpoints
│   ├── contact.js           # Route alias pointing to send-email handler
│   └── send-email.js        # Hardened contact form handler for Vercel
├── css/
│   └── style.css            # Core stylesheet (Design system, themes, animations)
├── CV/
│   └── Md_Rabius_Sani_CV.pdf# Curriculum Vitae PDF asset
├── Images/                  # Optimized WebP and PNG production image assets
│   ├── hero-cutout-main.webp
│   ├── hero-cutout-main.png
│   ├── about-opt.webp
│   ├── journey-opt.webp
│   ├── contact-opt.webp
│   ├── avatar-opt.webp
│   └── og-image.jpg         # 1200x630 social preview card
├── js/
│   └── main.js              # Frontend logic (Three.js canvas, modals, form, theme)
├── tests/
│   └── security_test.js     # 21-point automated cybersecurity test suite
├── .env.example             # Documented environment variable template
├── .gitignore               # Strict exclusion policy for secrets and temporary files
├── 404.html                 # Branded standalone 404 error page
├── favicon.svg              # Vector favicon
├── index.html               # Main single-page application document
├── package.json             # Project metadata and npm scripts
├── robots.txt               # Search engine crawler policies and sitemap reference
├── server.js                # Hardened standalone Node.js production HTTP server
├── sitemap.xml              # XML search engine sitemap
└── vercel.json              # Vercel deployment and HTTP security header configuration
```

---

## Getting Started

### Prerequisites

- **Node.js**: Version 18.0.0 or higher
- **npm**: Version 8.0.0 or higher (or equivalent package manager)

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/itsrabiussani/rabius-sani-portfolio.git
   cd rabius-sani-portfolio
   ```

2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```

3. Edit `.env` to configure your credentials:
   ```ini
   PORT=8080
   RESEND_API_KEY=re_your_api_key_here
   NOTIFICATION_EMAIL=mr.rabiussani@gmail.com
   RESEND_FROM=Rabius Sani Portfolio <onboarding@resend.dev>
   ```

---

## Running the Application

### Development / Local Server

Start the local server using npm:

```bash
npm start
```

Or invoke Node directly:

```bash
node server.js
```

The application will bind to `http://localhost:8080` (or the port defined in your `.env`).

---

## Security Architecture

The server implements a multi-layer defense strategy against common web vulnerabilities:

1. **Strict Path Traversal Protection:** Request URLs are sanitized and canonicalized with `path.resolve()`. Any request attempting to traverse outside the workspace root is rejected with HTTP 403.
2. **Payload Size Enforcement:** Request bodies are restricted to a maximum of **10 KB** (`MAX_PAYLOAD_BYTES`), preventing buffer overflow and memory exhaustion attacks.
3. **Multi-Tier Rate Limiting:**
   - **Burst Limit:** Maximum 3 form submissions per IP per 10 minutes.
   - **Daily Limit:** Maximum 10 submissions per IP per 24 hours.
   - **Cooldown:** Mandatory 30-second delay between successful submissions.
   - **Duplicate Detection:** Computes a SHA-256 fingerprint (`name + email + subject + message`) and blocks identical re-submissions within 1 hour with HTTP 409.
4. **Anti-Bot Defenses:**
   - **Honeypot Trap:** Hidden field (`rs_hp_website`) that instantly rejects bot-filled requests with HTTP 400.
   - **Timing Defense:** Submissions completed in under 1.5 seconds from page render are flagged as automated and rejected.
5. **HTTP Security Headers:**
   - `Content-Security-Policy`: Restricts scripts, styles, fonts, and frame ancestors.
   - `Strict-Transport-Security`: `max-age=63072000; includeSubDomains; preload`.
   - `X-Content-Type-Options`: `nosniff`.
   - `X-Frame-Options`: `SAMEORIGIN`.
   - `Referrer-Policy`: `strict-origin-when-cross-origin`.
   - `Permissions-Policy`: Restricts camera, microphone, geolocation, and payment APIs.
6. **Privacy & Data Retention:**
   - IP addresses stored in runtime rate-limiting state are hashed/anonymized.
   - Expired records are automatically pruned every 60 minutes.

---

## Verification & Testing

The repository includes a 21-point automated cybersecurity and functional test suite:

```bash
npm test
```

Or:

```bash
node tests/security_test.js
```

### Verified Test Categories:
- Information disclosure and path traversal (`/.env`, `/server.js`, `/data/*`, `../`)
- HTTP security header presence (`X-Content-Type-Options`, `CSP`, `HSTS`, `Referrer-Policy`)
- Request payload ceiling rejection (HTTP 413 on >10 KB payloads)
- Anti-bot honeypot detection (HTTP 400)
- Automated submission timing defense (HTTP 400 on submissions < 1.5s)
- RFC 5321 input sanitization and email validation
- Cryptographic duplicate fingerprinting (HTTP 409 Conflict)
- Multi-tier burst and daily rate limits (HTTP 429 Too Many Requests)

---

## Deployment

### Option A: Vercel (Recommended for Edge)

The project includes native configuration for Vercel deployment:

1. Push your repository to GitHub.
2. Import the repository into your [Vercel Dashboard](https://vercel.com).
3. Set your production environment variables in the Vercel project settings:
   - `RESEND_API_KEY`
   - `NOTIFICATION_EMAIL`
   - `RESEND_FROM`
4. Deploy. Vercel will automatically route `/api/send-email` and apply the security headers declared in `vercel.json`.

### Option B: Node.js VPS / Docker

The application can be hosted on any Linux/Windows VPS (Ubuntu, Debian, Alpine) using Node.js:

```bash
# Clone and setup
git clone https://github.com/itsrabiussani/rabius-sani-portfolio.git
cd rabius-sani-portfolio
cp .env.example .env
# Edit .env with your credentials

# Run in production with PM2 process manager
npm install -g pm2
pm2 start server.js --name "rabius-portfolio"
pm2 save
pm2 startup
```

---

## Author & Contact

**Mohammad Rabius Sani**  
- Email: [mr.rabiussani@gmail.com](mailto:mr.rabiussani@gmail.com)  
- GitHub: [@itsrabiussani](https://github.com/itsrabiussani)  
- WhatsApp: [Chat on WhatsApp](https://wa.me/message/LBZ3AZJPCXFAC1)  

---

## License

This project and its original assets are proprietary and confidential.  
© 2026 Mohammad Rabius Sani. All rights reserved.
