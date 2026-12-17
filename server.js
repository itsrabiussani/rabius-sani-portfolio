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
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const {
  MAX_PAYLOAD_BYTES,
  BASE_SECURITY_HEADERS,
  sanitizeHeader,
  getResendConfig,
  validateContactPayload,
  computeContactFingerprint,
  sendResendEmail,
  isAllowedOrigin,
} = require('./api/_lib/contact-core');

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
function envInt(name, fallback) {
  const n = parseInt(process.env[name], 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const RATE_LIMITS = {
  BURST_MAX: envInt('RATE_LIMIT_BURST', 3),
  BURST_WINDOW_MS: envInt('RATE_LIMIT_BURST_WINDOW_MS', 10 * 60 * 1000),
  DAILY_MAX: envInt('RATE_LIMIT_DAILY', 10),
  DAILY_WINDOW_MS: envInt('RATE_LIMIT_DAILY_WINDOW_MS', 24 * 60 * 60 * 1000),
  COOLDOWN_MS: envInt('RATE_LIMIT_COOLDOWN_MS', 30 * 1000),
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
const STATIC_ASSET_CACHE = new Map();
const MAX_CACHED_FILE_BYTES = 2 * 1024 * 1024;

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

// Shared helpers imported from ./api/_lib/contact-core.js
// -----------------------------------------------------------------------------
// 5. Security Headers Middleware
// -----------------------------------------------------------------------------
function setSecurityHeaders(req, res) {
  for (const [header, value] of Object.entries(BASE_SECURITY_HEADERS)) {
    res.setHeader(header, value);
  }

  // Content Security Policy (Aligned with vercel.json)
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com; " +
    "style-src 'self' 'unsafe-inline'; " +
    "font-src 'self' data:; " +
    "img-src 'self' data: https: blob:; " +
    "connect-src 'self' https://api.resend.com https://va.vercel-scripts.com https://vercel-insights.com https://*.vercel-insights.com; " +
    "frame-src 'self' blob:; " +
    "frame-ancestors 'self'; " +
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
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
    res.setHeader('Vary', 'Origin');
  }
}

// -----------------------------------------------------------------------------
// 8. HTTP Server & Request Dispatcher
// -----------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  setSecurityHeaders(req, res);

  if (req.method === 'OPTIONS') {
    const reqOrigin = req.headers.origin;
    res.writeHead(isAllowedOrigin(reqOrigin) ? 204 : 403);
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
  // API Route: POST /api/send-email
  // ---------------------------------------------------------------------------
  if (req.method === 'POST' && reqPath === '/api/send-email') {
    if (!isAllowedOrigin(req.headers.origin)) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: false,
        error: 'Cross-origin request forbidden.'
      }));
      return;
    }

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

        const validation = validateContactPayload(payload);
        if (!validation.ok) {
          if (validation.reason === 'honeypot') {
            console.warn(`[SECURITY] Honeypot triggered by ${maskIp(clientIp)}. Discarding bot transmission.`);
          } else if (validation.reason === 'timing') {
            console.warn(`[SECURITY] Bot timing heuristic triggered (<1.5s: ${validation.fillDuration}ms) by ${maskIp(clientIp)}.`);
          }
          res.writeHead(validation.status, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: validation.error }));
          return;
        }

        const { name: trimmedName, email: trimmedEmail, subject: trimmedSubject, message: trimmedMessage } = validation.data;

        // 9. Duplicate Submission Fingerprinting (SHA-256)
        const fingerprint = computeContactFingerprint({
          name: trimmedName,
          email: trimmedEmail,
          subject: trimmedSubject,
          message: trimmedMessage,
        });

        if (checkDuplicateSubmission(fingerprint)) {
          res.writeHead(409, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: false,
            error: 'You have already submitted this exact message recently. Please wait before re-sending.'
          }));
          return;
        }

        // 10. Free-Tier Quota Check & Resend Dispatch
        const { apiKey: resendApiKey, notificationEmail, fromEmail: resendFrom } = getResendConfig();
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
            ? 'Thank you. Your message has been sent.'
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

  // Local stub for Vercel edge-injected analytics scripts to avoid 404/MIME console errors
  if (reqPath === '/_vercel/insights/script.js' || reqPath === '/_vercel/speed-insights/script.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end('/* Vercel Analytics inactive in local dev */');
    return;
  }

  // Security Check 3: Block internal, sensitive or source directories & files (case-insensitive for Windows)
  const baseFileName = path.basename(reqPath).toLowerCase();
  const protectedDirs = new Set(['data', 'node_modules', 'lib', 'api', 'tests', 'scratch']);
  const hitsProtectedDir = pathParts.some((part) => protectedDirs.has(part.toLowerCase()));
  if (FORBIDDEN_FILES.has(baseFileName) || hitsProtectedDir) {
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

    // Gzip / Deflate compression + fast in-memory static buffer cache (invalidates on mtime/size change)
    const acceptEncoding = req.headers['accept-encoding'] || '';
    const shouldCompress = COMPRESSIBLE_EXTS.has(ext);
    const cacheStamp = `${stats.size}-${stats.mtimeMs}`;

    if (stats.size <= MAX_CACHED_FILE_BYTES) {
      let cached = STATIC_ASSET_CACHE.get(filePath);
      if (!cached || cached.stamp !== cacheStamp) {
        try {
          const rawBuf = fs.readFileSync(filePath);
          const gzBuf = shouldCompress ? zlib.gzipSync(rawBuf, { level: 6 }) : null;
          cached = { stamp: cacheStamp, raw: rawBuf, gz: gzBuf };
          if (STATIC_ASSET_CACHE.size > 100) STATIC_ASSET_CACHE.clear();
          STATIC_ASSET_CACHE.set(filePath, cached);
        } catch (readErr) {
          serve404(req, res);
          return;
        }
      }

      if (shouldCompress && cached.gz && acceptEncoding.includes('gzip')) {
        res.setHeader('Content-Length', cached.gz.length);
        res.writeHead(200, { 'Content-Encoding': 'gzip' });
        res.end(cached.gz);
        return;
      }

      res.setHeader('Content-Length', cached.raw.length);
      res.writeHead(200);
      res.end(cached.raw);
      return;
    }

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
