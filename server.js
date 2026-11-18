/**
 * RABIUS SANI — PORTFOLIO PRODUCTION SERVER
 * Hardened HTTP Server, Security Engine, Rate Limiter & Resend Email Handler
 *
 * Implements:
 * - OWASP Top 10 Defenses (Path traversal prevention, strict file whitelist)
 * - Complete HTTP Security Headers (CSP, HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy)
 * - Persistent Multi-Tier Rate Limiting (3/10m burst, 10/24h daily, 30s cooldown)
 * - Honeypot & Bot Heuristic Protection
 * - Cryptographic Duplicate Submission Fingerprinting
 * - Strict Input Validation & RFC 5321 Email Sanitization
 * - CRLF Email Header Injection & HTML Injection Immunity
 * - Privacy-Preserving IP Anonymization & 30-Day Auto-Pruning
 * - Free-Tier Resend Quota Guard with Graceful Local Fallback
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const PORT = parseInt(process.env.PORT, 10) || 8080;
const BASE_DIR = __dirname;
const DATA_DIR = path.join(BASE_DIR, 'data');

// Ensure protected data directory exists
if (!fs.existsSync(DATA_DIR)) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (e) {
    console.error('[SECURITY] Error creating data directory:', e.message);
  }
}

// -----------------------------------------------------------------------------
// 1. Native Secure .env Loader (Zero external dependencies)
// -----------------------------------------------------------------------------
function loadEnv() {
  const envPath = path.join(BASE_DIR, '.env');
  if (fs.existsSync(envPath)) {
    try {
      const content = fs.readFileSync(envPath, 'utf8');
      content.split(/\r?\n/).forEach(line => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) return;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx !== -1) {
          const key = trimmed.slice(0, eqIdx).trim();
          let val = trimmed.slice(eqIdx + 1).trim();
          if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
          }
          if (process.env[key] === undefined) {
            process.env[key] = val;
          }
        }
      });
      console.log('[ENV] Loaded .env configuration successfully.');
    } catch (e) {
      console.warn('[ENV] Warning: could not parse .env file:', e.message);
    }
  }
}
loadEnv();

// -----------------------------------------------------------------------------
// 2. Security Constants & Allowed Whitelists
// -----------------------------------------------------------------------------
const MAX_PAYLOAD_BYTES = 10 * 1024; // Strict 10 KB Payload Limit

const RATE_LIMITS = {
  BURST_MAX: 3,                 // Max 3 submissions
  BURST_WINDOW_MS: 10 * 60 * 1000, // Per 10 minutes
  DAILY_MAX: 10,                // Max 10 submissions
  DAILY_WINDOW_MS: 24 * 60 * 60 * 1000, // Per 24 hours
  COOLDOWN_MS: 30 * 1000,       // 30 seconds between successful submissions
  DUPLICATE_WINDOW_MS: 60 * 60 * 1000 // 1 hour duplicate fingerprint memory
};

const RESEND_MONTHLY_LIMIT = 3000; // Free plan limit

const ALLOWED_PUBLIC_EXTS = new Set([
  '.html',
  '.css',
  '.js',
  '.svg',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.ico',
  '.pdf',
  '.woff2',
  '.woff',
  '.ttf',
  '.xml',
  '.txt'
]);

const FORBIDDEN_FILES = new Set([
  '.env',
  '.env.example',
  '.gitignore',
  'server.js',
  'inquiries.json',
  'package.json',
  'package-lock.json'
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

const COMPRESSIBLE_EXTS = new Set(['.html', '.css', '.js', '.svg', '.xml', '.txt']);

// -----------------------------------------------------------------------------
// 3. Persistent Security State & Rate Limiter Engine
// -----------------------------------------------------------------------------
const SECURITY_STATE_FILE = path.join(DATA_DIR, 'security-state.json');

function loadSecurityState() {
  try {
    if (fs.existsSync(SECURITY_STATE_FILE)) {
      const data = JSON.parse(fs.readFileSync(SECURITY_STATE_FILE, 'utf8'));
      if (data && typeof data === 'object') {
        data.ips = data.ips || {};
        data.fingerprints = data.fingerprints || {};
        data.monthlyQuota = data.monthlyQuota || { month: '', count: 0 };
        return data;
      }
    }
  } catch (e) {
    console.warn('[SECURITY] Could not read security-state.json, initializing fresh state.');
  }
  return { ips: {}, fingerprints: {}, monthlyQuota: { month: '', count: 0 } };
}

function saveSecurityState(state) {
  try {
    // Prune stale records before writing to prevent unbounded growth
    const now = Date.now();
    for (const ipKey in state.ips) {
      const rec = state.ips[ipKey];
      rec.recent = (rec.recent || []).filter(t => now - t < RATE_LIMITS.BURST_WINDOW_MS);
      rec.daily = (rec.daily || []).filter(t => now - t < RATE_LIMITS.DAILY_WINDOW_MS);
      if (rec.recent.length === 0 && rec.daily.length === 0 && (!rec.lastSuccess || now - rec.lastSuccess > RATE_LIMITS.DAILY_WINDOW_MS)) {
        delete state.ips[ipKey];
      }
    }
    for (const fp in state.fingerprints) {
      if (now - state.fingerprints[fp] > RATE_LIMITS.DUPLICATE_WINDOW_MS) {
        delete state.fingerprints[fp];
      }
    }
    fs.writeFileSync(SECURITY_STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch (err) {
    console.error('[SECURITY] Error saving security-state.json:', err.message);
  }
}

function hashIp(rawIp) {
  const ip = (rawIp || '127.0.0.1').replace(/^.*:/, ''); // normalize IPv4-mapped IPv6
  return crypto.createHash('sha256').update(ip + '-rs-portfolio-salt').digest('hex').slice(0, 16);
}

function maskIp(rawIp) {
  if (!rawIp) return 'unknown';
  if (rawIp.includes('.')) {
    const parts = rawIp.replace(/^.*:/, '').split('.');
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.xxx`;
  }
  if (rawIp.includes(':')) {
    const parts = rawIp.split(':');
    return `${parts.slice(0, 3).join(':')}::xxxx`;
  }
  return 'anonymized';
}

function checkRateLimit(clientIp) {
  const ipKey = hashIp(clientIp);
  const state = loadSecurityState();
  const now = Date.now();

  const record = state.ips[ipKey] || { recent: [], daily: [], lastSuccess: 0 };
  const recent = (record.recent || []).filter(t => now - t < RATE_LIMITS.BURST_WINDOW_MS);
  const daily = (record.daily || []).filter(t => now - t < RATE_LIMITS.DAILY_WINDOW_MS);
  const lastSuccess = record.lastSuccess || 0;

  // 1. Cooldown Check (30 seconds between successful submissions)
  if (lastSuccess > 0 && now - lastSuccess < RATE_LIMITS.COOLDOWN_MS) {
    const retryAfter = Math.ceil((RATE_LIMITS.COOLDOWN_MS - (now - lastSuccess)) / 1000);
    return {
      allowed: false,
      reason: 'cooldown',
      retryAfter,
      message: `Please wait ${retryAfter} second${retryAfter === 1 ? '' : 's'} before sending another message.`
    };
  }

  // 2. Burst Check (3 per 10 minutes)
  if (recent.length >= RATE_LIMITS.BURST_MAX) {
    const oldestInBurst = recent[0];
    const retryAfter = Math.ceil((RATE_LIMITS.BURST_WINDOW_MS - (now - oldestInBurst)) / 1000);
    return {
      allowed: false,
      reason: 'burst_limit',
      retryAfter,
      message: `Too many submissions from your connection. Please wait ${Math.ceil(retryAfter / 60)} minute(s) before trying again.`
    };
  }

  // 3. Daily Check (10 per 24 hours)
  if (daily.length >= RATE_LIMITS.DAILY_MAX) {
    const oldestInDaily = daily[0];
    const retryAfter = Math.ceil((RATE_LIMITS.DAILY_WINDOW_MS - (now - oldestInDaily)) / 1000);
    return {
      allowed: false,
      reason: 'daily_limit',
      retryAfter,
      message: 'Daily message limit reached (10 submissions per day). Please reach out directly via email or wait 24 hours.'
    };
  }

  return {
    allowed: true,
    recentCount: recent.length,
    dailyCount: daily.length,
    ipKey,
    state
  };
}

function recordSuccessfulSubmission(clientIp, messageFingerprint) {
  const ipKey = hashIp(clientIp);
  const state = loadSecurityState();
  const now = Date.now();

  const record = state.ips[ipKey] || { recent: [], daily: [], lastSuccess: 0 };
  record.recent = (record.recent || []).filter(t => now - t < RATE_LIMITS.BURST_WINDOW_MS);
  record.daily = (record.daily || []).filter(t => now - t < RATE_LIMITS.DAILY_WINDOW_MS);

  record.recent.push(now);
  record.daily.push(now);
  record.lastSuccess = now;
  state.ips[ipKey] = record;

  if (messageFingerprint) {
    state.fingerprints[messageFingerprint] = now;
  }

  // Monthly quota track
  const currentMonth = new Date().toISOString().slice(0, 7); // e.g. "2026-11"
  if (state.monthlyQuota.month !== currentMonth) {
    state.monthlyQuota = { month: currentMonth, count: 0 };
  }
  state.monthlyQuota.count = (state.monthlyQuota.count || 0) + 1;

  saveSecurityState(state);
}

function checkDuplicateSubmission(fingerprint) {
  if (!fingerprint) return false;
  const state = loadSecurityState();
  const now = Date.now();
  const recorded = state.fingerprints[fingerprint];
  if (recorded && now - recorded < RATE_LIMITS.DUPLICATE_WINDOW_MS) {
    return true;
  }
  return false;
}

// -----------------------------------------------------------------------------
// 4. Privacy-Safe Inquiries Storage (Protected data/ folder & 30-day retention)
// -----------------------------------------------------------------------------
const INQUIRIES_FILE = path.join(DATA_DIR, 'inquiries.json');

function saveInquiryLocally(inquiry) {
  let list = [];
  try {
    if (fs.existsSync(INQUIRIES_FILE)) {
      list = JSON.parse(fs.readFileSync(INQUIRIES_FILE, 'utf8'));
      if (!Array.isArray(list)) list = [];
    }
  } catch (e) {
    list = [];
  }

  // Prune inquiries older than 30 days for data minimization & privacy compliance
  const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
  list = list.filter(item => {
    try {
      return new Date(item.timestamp).getTime() > thirtyDaysAgo;
    } catch (e) {
      return false;
    }
  });

  list.unshift(inquiry);
  if (list.length > 200) list = list.slice(0, 200);

  try {
    fs.writeFileSync(INQUIRIES_FILE, JSON.stringify(list, null, 2), 'utf8');
  } catch (err) {
    console.error('[STORAGE] Error saving inquiries.json in data/ folder:', err.message);
  }
}

// -----------------------------------------------------------------------------
// 5. Input Sanitization & HTML Escaping
// -----------------------------------------------------------------------------
function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHeader(str) {
  // Prevent CRLF email header injection
  return String(str || '').replace(/[\r\n\t]/g, ' ').trim();
}

const RFC_EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

// -----------------------------------------------------------------------------
// 6. Resend API Email Sender (Encapsulated HTTPS with Timeout)
// -----------------------------------------------------------------------------
function sendResendEmail({ apiKey, from, to, replyTo, subject, name, email, userSubject, message }) {
  return new Promise((resolve, reject) => {
    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeSubject = escapeHtml(userSubject || 'Portfolio Inquiry');
    const safeMsg = escapeHtml(message).replace(/\n/g, '<br/>');

    const htmlContent = `
      <div style="margin:0; padding:24px; background-color:#07080c; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#f8fafc;">
        <div style="max-width:600px; margin:0 auto; background:linear-gradient(180deg, #10121a 0%, #0d0f15 100%); border:1px solid rgba(245, 158, 11, 0.3); border-radius:16px; overflow:hidden; box-shadow:0 20px 40px rgba(0,0,0,0.6);">
          <div style="padding:28px 32px; background:linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(56, 189, 248, 0.08) 100%); border-bottom:1px solid rgba(255,255,255,0.08);">
            <span style="display:inline-block; font-size:11px; font-weight:700; letter-spacing:0.08em; text-transform:uppercase; color:#fbbf24; background:rgba(245, 158, 11, 0.15); padding:4px 10px; border-radius:999px; border:1px solid rgba(245, 158, 11, 0.3); margin-bottom:10px;">New Portfolio Inquiry</span>
            <h1 style="margin:0; font-size:22px; font-weight:700; color:#ffffff;">${safeSubject}</h1>
          </div>
          <div style="padding:32px;">
            <div style="margin-bottom:20px; padding:16px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.06); border-radius:10px;">
              <table style="width:100%; border-collapse:collapse; font-size:14px;">
                <tr>
                  <td style="padding:6px 0; color:#94a3b8; width:90px; font-weight:600;">From:</td>
                  <td style="padding:6px 0; color:#f8fafc; font-weight:600;">${safeName}</td>
                </tr>
                <tr>
                  <td style="padding:6px 0; color:#94a3b8; font-weight:600;">Email:</td>
                  <td style="padding:6px 0;"><a href="mailto:${safeEmail}" style="color:#38bdf8; text-decoration:none;">${safeEmail}</a></td>
                </tr>
                <tr>
                  <td style="padding:6px 0; color:#94a3b8; font-weight:600;">Date:</td>
                  <td style="padding:6px 0; color:#cbd5e1;">${new Date().toUTCString()}</td>
                </tr>
              </table>
            </div>
            
            <div style="margin-top:20px;">
              <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.06em; color:#94a3b8; margin-bottom:8px;">Message Content:</div>
              <div style="background:#07080c; border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:18px; font-size:15px; line-height:1.65; color:#e2e8f0; white-space:pre-wrap;">
${safeMsg}
              </div>
            </div>

            <div style="margin-top:28px; text-align:center;">
              <a href="mailto:${safeEmail}?subject=Re: ${encodeURIComponent(safeSubject)}" style="display:inline-block; background:linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color:#08090d; text-decoration:none; font-weight:700; font-size:14px; padding:12px 26px; border-radius:999px; box-shadow:0 4px 14px rgba(245, 158, 11, 0.4);">
                Reply to ${safeName} &rarr;
              </a>
            </div>
          </div>
          <div style="padding:16px 32px; background:#07080c; border-top:1px solid rgba(255,255,255,0.05); font-size:12px; color:#64748b; text-align:center;">
            Sent automatically from your verified portfolio contact engine via Resend.
          </div>
        </div>
      </div>
    `;

    const postData = JSON.stringify({
      from: sanitizeHeader(from),
      to: Array.isArray(to) ? to.map(sanitizeHeader) : [sanitizeHeader(to)],
      reply_to: sanitizeHeader(replyTo),
      subject: sanitizeHeader(subject),
      html: htmlContent
    });

    const options = {
      hostname: 'api.resend.com',
      port: 443,
      path: '/emails',
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: 10000
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ ok: true, data: parsed });
          } else {
            resolve({ ok: false, status: res.statusCode, error: parsed });
          }
        } catch (e) {
          resolve({ ok: false, status: res.statusCode, error: data });
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Resend request timed out after 10 seconds'));
    });

    req.write(postData);
    req.end();
  });
}

// -----------------------------------------------------------------------------
// 7. Security Headers Middleware
// -----------------------------------------------------------------------------
function setSecurityHeaders(req, res) {
  // 1. Defend MIME Sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // 2. Clickjacking / Frame-busting Protection
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');

  // 3. Referrer Privacy Policy
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  // 4. Permissions Policy (Restrict unneeded hardware APIs)
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');

  // 5. Cross-Origin Protections
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');

  // 6. Content Security Policy (Allows Google Fonts, Lucide/SVG, and inlined visual styles)
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline'; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src 'self' https://fonts.gstatic.com data:; " +
    "img-src 'self' data: https: blob:; " +
    "connect-src 'self' https://api.resend.com; " +
    "frame-src 'self' blob:; " +
    "object-src 'none'; " +
    "base-uri 'self'; " +
    "form-action 'self';"
  );

  // 7. HSTS (Enforce HTTPS if running in production behind SSL)
  if (req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }

  // 8. Restricted, Safe CORS
  const origin = req.headers['origin'];
  if (origin) {
    const isAllowed = origin.includes('localhost') ||
                      origin.includes('127.0.0.1') ||
                      origin.includes('rabiussani.me');
    if (isAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Vary', 'Origin');
    }
  }
}

// -----------------------------------------------------------------------------
// 8. HTTP Server & Request Dispatcher
// -----------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  setSecurityHeaders(req, res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  let reqPath;
  try {
    reqPath = decodeURI(req.url.split('?')[0]);
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: 'Malformed URL sequence.' }));
    return;
  }

  const clientIp = req.headers['x-forwarded-for']
    ? req.headers['x-forwarded-for'].split(',')[0].trim()
    : req.socket.remoteAddress;

  // ---------------------------------------------------------------------------
  // API Route: POST /api/send-email (and alias /api/contact)
  // ---------------------------------------------------------------------------
  if (req.method === 'POST' && (reqPath === '/api/send-email' || reqPath === '/api/contact')) {
    // 1. Rate Limiting Pre-Check
    const rateCheck = checkRateLimit(clientIp);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfter || 30));
      res.setHeader('X-RateLimit-Limit', String(RATE_LIMITS.BURST_MAX));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: false,
        error: rateCheck.message,
        retryAfter: rateCheck.retryAfter
      }));
      return;
    }

    // 2. Strict Payload Size Limit (Max 10 KB)
    let body = '';
    let isPayloadTooLarge = false;

    req.on('data', chunk => {
      body += chunk;
      if (!isPayloadTooLarge && Buffer.byteLength(body) > MAX_PAYLOAD_BYTES) {
        isPayloadTooLarge = true;
        res.setHeader('Connection', 'close');
        res.writeHead(413, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: false,
          error: 'Payload size exceeds the 10 KB security threshold.'
        }));
        req.resume();
      }
    });

    req.on('end', async () => {
      if (isPayloadTooLarge) return;

      try {
        let payload = {};
        try {
          payload = JSON.parse(body || '{}');
        } catch (parseErr) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Invalid JSON request format.' }));
          return;
        }

        const { name, email, subject, message, rs_hp_website, formRenderTime, renderTime } = payload;

        // 3. Honeypot Spam Protection
        if (rs_hp_website && rs_hp_website.trim() !== '') {
          // Bot detected: Silent discard to conserve server & API resources
          console.warn(`[SECURITY] Honeypot triggered by ${maskIp(clientIp)}. Discarding bot transmission.`);
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Automated submission rejected by bot filter.' }));
          return;
        }

        // 4. Submission Speed Heuristic (Humans take > 1.5s to fill form)
        const timingVal = formRenderTime || renderTime;
        if (timingVal && typeof timingVal === 'number') {
          const fillDuration = Date.now() - timingVal;
          if (fillDuration < 1500) {
            console.warn(`[SECURITY] Bot timing heuristic triggered (<1.5s: ${fillDuration}ms) by ${maskIp(clientIp)}.`);
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'Submission rejected: too rapid for human input.' }));
            return;
          }
        }

        // 5. Server-Side Validation: Name (2 - 80 characters)
        const trimmedName = (name || '').trim();
        if (!trimmedName || trimmedName.length < 2 || trimmedName.length > 80) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: false,
            error: 'Name must be between 2 and 80 characters.'
          }));
          return;
        }

        // 6. Server-Side Validation: Email (RFC 5321 compliant, max 254 characters)
        const trimmedEmail = (email || '').trim().toLowerCase();
        if (!trimmedEmail || trimmedEmail.length > 254 || !RFC_EMAIL_REGEX.test(trimmedEmail)) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: false,
            error: 'Please provide a valid, RFC-compliant email address (max 254 characters).'
          }));
          return;
        }

        // 7. Server-Side Validation: Subject (3 - 120 characters)
        let trimmedSubject = (subject || 'Project Inquiry').trim();
        if (trimmedSubject.length < 3) trimmedSubject = 'Project Inquiry';
        if (trimmedSubject.length > 120) trimmedSubject = trimmedSubject.slice(0, 120);

        // 8. Server-Side Validation: Message (10 - 3,000 characters)
        const trimmedMessage = (message || '').trim();
        if (!trimmedMessage || trimmedMessage.length < 10 || trimmedMessage.length > 3000) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: false,
            error: 'Message must be between 10 and 3,000 characters.'
          }));
          return;
        }

        // 9. Duplicate Submission Fingerprinting (SHA-256)
        const fingerprint = crypto.createHash('sha256')
          .update(`${trimmedName.toLowerCase()}||${trimmedEmail}||${trimmedSubject.toLowerCase()}||${trimmedMessage}`)
          .digest('hex');

        if (checkDuplicateSubmission(fingerprint)) {
          res.writeHead(409, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: false,
            error: 'You have already submitted this exact message recently. Please wait before re-sending.'
          }));
          return;
        }

        // 10. Free-Tier Quota Check & Resend Dispatch
        const resendApiKey = process.env.RESEND_API_KEY;
        const notificationEmail = process.env.NOTIFICATION_EMAIL || 'mr.rabiussani@gmail.com';
        const resendFrom = process.env.RESEND_FROM || 'Rabius Sani Portfolio <onboarding@resend.dev>';
        const emailSubject = `[Portfolio Contact] ${sanitizeHeader(trimmedSubject)} from ${sanitizeHeader(trimmedName)}`;

        const timestamp = new Date().toISOString();
        let deliveredViaResend = false;
        let resendResponseData = null;
        let resendError = null;

        // Quota safeguard
        const state = loadSecurityState();
        const currentMonth = timestamp.slice(0, 7);
        const currentMonthCount = (state.monthlyQuota && state.monthlyQuota.month === currentMonth)
          ? state.monthlyQuota.count
          : 0;

        const isQuotaExceeded = currentMonthCount >= RESEND_MONTHLY_LIMIT;

        if (resendApiKey && resendApiKey.trim() !== '' && !isQuotaExceeded) {
          try {
            const sendResult = await sendResendEmail({
              apiKey: resendApiKey.trim(),
              from: resendFrom,
              to: notificationEmail,
              replyTo: trimmedEmail,
              subject: emailSubject,
              name: trimmedName,
              email: trimmedEmail,
              userSubject: trimmedSubject,
              message: trimmedMessage
            });

            if (sendResult.ok) {
              deliveredViaResend = true;
              resendResponseData = sendResult.data;
              console.log(`[RESEND] Email dispatched successfully to ${notificationEmail}. Resend ID:`, sendResult.data.id);
            } else {
              resendError = sendResult.error;
              console.warn('[RESEND] API returned an error:', sendResult.error);
            }
          } catch (err) {
            resendError = err.message;
            console.error('[RESEND] Request error:', err.message);
          }
        } else if (isQuotaExceeded) {
          console.warn(`[SECURITY] Monthly Resend quota reached (${currentMonthCount}/${RESEND_MONTHLY_LIMIT}). Gracefully storing inquiry locally.`);
        } else {
          console.log('[RESEND] No RESEND_API_KEY configured in .env. Saving message to inquiries.json.');
        }

        // 11. Secure, Anonymized Storage in data/inquiries.json
        saveInquiryLocally({
          timestamp,
          name: trimmedName,
          email: trimmedEmail,
          subject: trimmedSubject,
          message: trimmedMessage,
          deliveredViaResend,
          resendId: resendResponseData ? resendResponseData.id : null,
          resendError: resendError ? (typeof resendError === 'string' ? resendError : JSON.stringify(resendError)) : null,
          ip: maskIp(clientIp)
        });

        // 12. Update Rate Limit & Duplicate Registry on Success
        recordSuccessfulSubmission(clientIp, fingerprint);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          message: deliveredViaResend
            ? 'Message dispatched successfully via Resend!'
            : 'Message received and saved securely on server.',
          provider: deliveredViaResend ? 'resend' : 'local_storage',
          id: resendResponseData ? resendResponseData.id : null
        }));
      } catch (err) {
        console.error('[SECURITY] Server exception processing form submission:', err);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: false,
          error: 'An unexpected internal server error occurred while processing your message.'
        }));
      }
    });
    return;
  }

  // ---------------------------------------------------------------------------
  // Static File Serving & Path Traversal / Secret Leakage Protection
  // ---------------------------------------------------------------------------
  if (reqPath === '/') reqPath = '/index.html';

  // Security Check 1: Deny directory traversal sequences
  if (reqPath.includes('..') || reqPath.includes('\0')) {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('400 Bad Request');
    return;
  }

  // Security Check 2: Block ALL dotfiles and dotfolders (e.g. /.env, /.git, /.playwright-mcp)
  const pathParts = reqPath.split('/').filter(Boolean);
  const hasHiddenPart = pathParts.some(part => part.startsWith('.'));
  if (hasHiddenPart) {
    serve404(req, res);
    return;
  }

  // Security Check 3: Block internal, sensitive or source files
  const baseFileName = path.basename(reqPath).toLowerCase();
  if (FORBIDDEN_FILES.has(baseFileName) || pathParts[0] === 'data' || pathParts[0] === 'node_modules') {
    serve404(req, res);
    return;
  }

  const filePath = path.normalize(path.join(BASE_DIR, reqPath));

  // Security Check 4: Confirm physical file resides strictly inside BASE_DIR
  if (!filePath.startsWith(BASE_DIR)) {
    serve404(req, res);
    return;
  }

  // Security Check 5: Extension whitelist
  const ext = path.extname(filePath).toLowerCase();
  if (!ALLOWED_PUBLIC_EXTS.has(ext)) {
    serve404(req, res);
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      serve404(req, res);
      return;
    }

    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    // HTTP Caching: ETag & Last-Modified
    const etag = `"${stats.size.toString(16)}-${stats.mtime.getTime().toString(16)}"`;
    res.setHeader('ETag', etag);
    res.setHeader('Last-Modified', stats.mtime.toUTCString());

    if (req.headers['if-none-match'] === etag || req.headers['if-modified-since'] === stats.mtime.toUTCString()) {
      res.writeHead(304);
      res.end();
      return;
    }

    // Cache-Control headers
    if (ext === '.html') {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    } else if (ext === '.css' || ext === '.js') {
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    } else if (ext === '.webp' || ext === '.png' || ext === '.jpg' || ext === '.jpeg' || ext === '.ico' || ext === '.woff2' || ext === '.woff' || ext === '.ttf') {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    }

    res.setHeader('Content-Type', contentType);

    // Gzip / Deflate compression for text assets
    const acceptEncoding = req.headers['accept-encoding'] || '';
    const shouldCompress = COMPRESSIBLE_EXTS.has(ext);

    if (shouldCompress && acceptEncoding.includes('gzip')) {
      res.writeHead(200, { 'Content-Encoding': 'gzip' });
      const raw = fs.createReadStream(filePath);
      raw.pipe(zlib.createGzip({ level: 6 })).pipe(res);
    } else if (shouldCompress && acceptEncoding.includes('deflate')) {
      res.writeHead(200, { 'Content-Encoding': 'deflate' });
      const raw = fs.createReadStream(filePath);
      raw.pipe(zlib.createDeflate()).pipe(res);
    } else {
      res.setHeader('Content-Length', stats.size);
      res.writeHead(200);
      const stream = fs.createReadStream(filePath);
      stream.pipe(res);
    }
  });
});

// Dedicated 404 handler that delivers status 404 with custom 404.html
function serve404(req, res) {
  const reqUrl = req.url || '';
  if (reqUrl.startsWith('/api/')) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: 'API route not found' }));
    return;
  }

  const notFoundPath = path.join(BASE_DIR, '404.html');
  fs.readFile(notFoundPath, 'utf8', (readErr, content404) => {
    if (!readErr && content404) {
      const acceptEncoding = req.headers['accept-encoding'] || '';
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');

      if (acceptEncoding.includes('gzip')) {
        zlib.gzip(Buffer.from(content404, 'utf8'), (gzErr, gzipped) => {
          if (!gzErr) {
            res.writeHead(404, { 'Content-Encoding': 'gzip' });
            res.end(gzipped);
          } else {
            res.writeHead(404);
            res.end(content404);
          }
        });
      } else {
        res.writeHead(404);
        res.end(content404);
      }
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
    }
  });
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[SERVER] Hardened portfolio server listening on http://localhost:${PORT}/`);
  if (!process.env.RESEND_API_KEY) {
    console.log('[NOTICE] RESEND_API_KEY is not set in .env. Form submissions will be logged to data/inquiries.json.');
  } else {
    console.log('[NOTICE] Resend Email API is active. Form submissions protected with rate limiting & bot defense.');
  }
});
