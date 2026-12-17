/**
 * Vercel Serverless Function: /api/send-email
 * Hardened Contact Form Handler for Rabius Sani Portfolio
 */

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
} = require('./_lib/contact-core');

const SECURITY_HEADERS = {
  ...BASE_SECURITY_HEADERS,
  'Content-Type': 'application/json; charset=utf-8',
};

// Best-effort warm-instance rate limit & duplicate memory for serverless execution
const instanceRateMap = new Map();
const instanceFingerprints = new Map();

function checkInstanceRate(ip) {
  const now = Date.now();
  const key = crypto.createHash('sha256').update(`${ip}-serverless`).digest('hex').slice(0, 16);
  const rec = instanceRateMap.get(key) || { recent: [], lastSuccess: 0 };
  rec.recent = rec.recent.filter((ts) => now - ts < 10 * 60 * 1000);

  if (rec.lastSuccess && now - rec.lastSuccess < 30 * 1000) {
    return { allowed: false, retryAfter: Math.ceil((30 * 1000 - (now - rec.lastSuccess)) / 1000) };
  }
  if (rec.recent.length >= 3) {
    return { allowed: false, retryAfter: Math.ceil((10 * 60 * 1000 - (now - rec.recent[0])) / 1000) };
  }
  return { allowed: true, key, rec };
}

function recordInstanceSuccess(key, fingerprint) {
  const now = Date.now();
  const rec = instanceRateMap.get(key) || { recent: [], lastSuccess: 0 };
  rec.recent = rec.recent.filter((ts) => now - ts < 10 * 60 * 1000);
  rec.recent.push(now);
  rec.lastSuccess = now;
  instanceRateMap.set(key, rec);
  if (fingerprint) {
    instanceFingerprints.set(fingerprint, now);
  }
  // Prune expired fingerprints
  for (const [fp, ts] of instanceFingerprints.entries()) {
    if (now - ts > 60 * 60 * 1000) instanceFingerprints.delete(fp);
  }
}

module.exports = async (req, res) => {
  for (const [key, val] of Object.entries(SECURITY_HEADERS)) {
    res.setHeader(key, val);
  }

  const origin = req.headers.origin;
  const allowedOrigin = isAllowedOrigin(origin);

  if (allowedOrigin && origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');

  if (req.method === 'OPTIONS') {
    return res.status(allowedOrigin ? 204 : 403).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  if (!allowedOrigin) {
    return res.status(403).json({ success: false, error: 'Origin not permitted.' });
  }

  const contentType = req.headers['content-type'] || '';
  if (!contentType.includes('application/json')) {
    return res.status(415).json({ success: false, error: 'Unsupported Media Type. Expected application/json.' });
  }

  const contentLength = Number(req.headers['content-length'] || 0);
  if (contentLength > MAX_PAYLOAD_BYTES) {
    return res.status(413).json({ success: false, error: 'Payload size exceeds the 10 KB security threshold.' });
  }

  const rawIp = req.headers['x-forwarded-for']
    ? String(req.headers['x-forwarded-for']).split(',')[0].trim()
    : req.socket?.remoteAddress || '0.0.0.0';

  const rateCheck = checkInstanceRate(rawIp);
  if (!rateCheck.allowed) {
    res.setHeader('Retry-After', String(rateCheck.retryAfter || 30));
    return res.status(429).json({
      success: false,
      error: `Please wait ${rateCheck.retryAfter} second(s) before submitting again.`,
      retryAfter: rateCheck.retryAfter,
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    if (Buffer.byteLength(JSON.stringify(body), 'utf8') > MAX_PAYLOAD_BYTES) {
      return res.status(413).json({ success: false, error: 'Payload size exceeds the 10 KB security threshold.' });
    }

    const validation = validateContactPayload(body);
    if (!validation.ok) {
      return res.status(validation.status).json({ success: false, error: validation.error });
    }

    const { name, email, subject, message } = validation.data;
    const fingerprint = computeContactFingerprint({ name, email, subject, message });

    const prevTs = instanceFingerprints.get(fingerprint);
    if (prevTs && Date.now() - prevTs < 60 * 60 * 1000) {
      return res.status(409).json({
        success: false,
        error: 'Duplicate inquiry detected. You have already submitted this exact message recently.',
      });
    }

    const { apiKey, notificationEmail, fromEmail } = getResendConfig();
    if (!apiKey) {
      console.warn('[API] RESEND_API_KEY is not configured.');
      return res.status(503).json({
        success: false,
        error: 'Email dispatch service is currently unconfigured. Please email mr.rabiussani@gmail.com directly.',
      });
    }

    const emailSubject = `[Portfolio Contact] ${sanitizeHeader(subject)} from ${sanitizeHeader(name)}`;
    const result = await sendResendEmail({
      apiKey,
      from: fromEmail,
      to: notificationEmail,
      replyTo: email,
      subject: emailSubject,
      name,
      email,
      userSubject: subject,
      message,
    });

    if (!result.ok) {
      throw new Error(typeof result.error === 'string' ? result.error : JSON.stringify(result.error));
    }

    recordInstanceSuccess(rateCheck.key, fingerprint);

    return res.status(200).json({
      success: true,
      message: 'Thank you. Your message has been sent.',
      id: result.data?.id || null,
    });
  } catch (error) {
    console.error('API Error in /api/send-email:', error.message);
    return res.status(500).json({
      success: false,
      error: 'Message delivery failed. Please reach out directly to mr.rabiussani@gmail.com.',
    });
  }
};
