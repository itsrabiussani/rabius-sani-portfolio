/**
 * Shared Contact Form Validation, Sanitization & Resend Dispatch Core
 * Zero external dependencies — shared by server.js and api/send-email.js
 */

const https = require('https');
const crypto = require('crypto');

const MAX_PAYLOAD_BYTES = 10 * 1024;
const BASE_SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};
const RFC_EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHeader(str) {
  return String(str || '').replace(/[\r\n\t]/g, ' ').trim();
}

function getResendConfig() {
  return {
    apiKey: (process.env.RESEND_API_KEY || '').trim(),
    notificationEmail: (
      process.env.NOTIFICATION_EMAIL ||
      process.env.CONTACT_EMAIL ||
      'mr.rabiussani@gmail.com'
    ).trim(),
    fromEmail: (
      process.env.RESEND_FROM ||
      process.env.FROM_EMAIL ||
      'Rabius Sani Portfolio <onboarding@resend.dev>'
    ).trim(),
  };
}

function validateContactPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, status: 400, error: 'Invalid JSON request format.' };
  }

  const hp = typeof payload.rs_hp_website === 'string' ? payload.rs_hp_website.trim() : '';
  if (hp.length > 0) {
    return {
      ok: false,
      status: 400,
      reason: 'honeypot',
      error: 'Automated submission rejected by bot filter.',
    };
  }

  const timingVal = payload.formRenderTime ?? payload.renderTime;
  if (timingVal !== undefined && timingVal !== null && Number.isFinite(Number(timingVal))) {
    const fillDuration = Date.now() - Number(timingVal);
    if (fillDuration < 1500) {
      return {
        ok: false,
        status: 400,
        reason: 'timing',
        fillDuration,
        error: 'Submission rejected: too rapid for human input.',
      };
    }
  }

  const name = sanitizeHeader(typeof payload.name === 'string' ? payload.name : '');
  if (!name || name.length < 2 || name.length > 80) {
    return { ok: false, status: 400, error: 'Name must be between 2 and 80 characters.' };
  }

  const email = sanitizeHeader(typeof payload.email === 'string' ? payload.email : '').toLowerCase();
  if (!email || email.length > 254 || !RFC_EMAIL_REGEX.test(email)) {
    return {
      ok: false,
      status: 400,
      error: 'Please provide a valid, RFC-compliant email address (max 254 characters).',
    };
  }

  let subject = sanitizeHeader(typeof payload.subject === 'string' ? payload.subject : '') || 'Project Inquiry';
  if (subject.length < 3) subject = 'Project Inquiry';
  if (subject.length > 120) subject = subject.slice(0, 120);

  const message = (typeof payload.message === 'string' ? payload.message : '').replace(/\r/g, '').trim();
  if (!message || message.length < 10 || message.length > 3000) {
    return { ok: false, status: 400, error: 'Message must be between 10 and 3,000 characters.' };
  }

  return {
    ok: true,
    data: { name, email, subject, message },
  };
}

function buildContactEmail({ name, email, subject, message }) {
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeSubject = escapeHtml(subject || 'Portfolio Inquiry');
  const safeMessage = escapeHtml(message);
  const sentAt = new Date().toUTCString();

  const html = `
    <div style="margin:0; padding:24px; background-color:#0b0d11; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#eef0f5;">
      <div style="max-width:600px; margin:0 auto; background:#12151c; border:1px solid rgba(245, 158, 11, 0.28); border-radius:14px; overflow:hidden;">
        <div style="padding:24px 28px; background:#171b24; border-bottom:1px solid rgba(255,255,255,0.08);">
          <span style="display:inline-block; font-size:11px; font-weight:600; color:#fbbf24; background:rgba(245, 158, 11, 0.14); padding:4px 10px; border-radius:999px; border:1px solid rgba(245, 158, 11, 0.3); margin-bottom:10px;">New Portfolio Inquiry</span>
          <h1 style="margin:0; font-size:20px; font-weight:600; color:#ffffff;">${safeSubject}</h1>
        </div>
        <div style="padding:28px;">
          <table style="width:100%; border-collapse:collapse; font-size:14px; margin-bottom:20px; background:#0e1117; border:1px solid rgba(255,255,255,0.07); border-radius:10px;">
            <tr>
              <td style="padding:10px 14px; color:#9ca3b8; width:88px; font-weight:600;">From</td>
              <td style="padding:10px 14px; color:#eef0f5;">${safeName}</td>
            </tr>
            <tr>
              <td style="padding:10px 14px; color:#9ca3b8; font-weight:600;">Email</td>
              <td style="padding:10px 14px;"><a href="mailto:${safeEmail}" style="color:#fbbf24; text-decoration:underline;">${safeEmail}</a></td>
            </tr>
            <tr>
              <td style="padding:10px 14px; color:#9ca3b8; font-weight:600;">Date</td>
              <td style="padding:10px 14px; color:#cbd5e1;">${sentAt}</td>
            </tr>
          </table>
          <div style="font-size:12px; font-weight:600; color:#9ca3b8; margin-bottom:8px;">Message</div>
          <div style="background:#0e1117; border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:16px; font-size:14px; line-height:1.65; color:#e2e8f0; white-space:pre-wrap;">${safeMessage}</div>
          <div style="margin-top:24px; text-align:center;">
            <a href="mailto:${safeEmail}?subject=${encodeURIComponent(`Re: ${subject}`)}" style="display:inline-block; background:#f59e0b; color:#0b0d11; text-decoration:none; font-weight:600; font-size:14px; padding:11px 22px; border-radius:8px;">Reply to ${safeName}</a>
          </div>
        </div>
      </div>
    </div>
  `;

  const text =
    `New Portfolio Contact Message\n` +
    `----------------------------------------\n` +
    `From: ${name}\n` +
    `Email: ${email}\n` +
    `Subject: ${subject}\n` +
    `Time: ${sentAt}\n\n` +
    `Message:\n${message}\n\n` +
    `Reply-To: ${email}`;

  return { html, text };
}

function sendResendEmail({ apiKey, from, to, replyTo, subject, name, email, userSubject, message }) {
  return new Promise((resolve, reject) => {
    const { html, text } = buildContactEmail({
      name,
      email,
      subject: userSubject,
      message,
    });

    const postData = JSON.stringify({
      from: sanitizeHeader(from),
      to: Array.isArray(to) ? to.map(sanitizeHeader) : [sanitizeHeader(to)],
      reply_to: sanitizeHeader(replyTo),
      subject: sanitizeHeader(subject),
      html,
      text,
    });

    const options = {
      hostname: 'api.resend.com',
      port: 443,
      path: '/emails',
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
      },
      timeout: 10000,
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        let parsed = null;
        try {
          parsed = JSON.parse(data);
        } catch (_) {}

        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve({ ok: true, status: res.statusCode, data: parsed || { raw: data } });
        } else {
          resolve({
            ok: false,
            status: res.statusCode,
            error: parsed ? parsed.message || parsed.error || parsed : data,
          });
        }
      });
    });

    req.on('error', (err) => reject(err));
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Resend request timed out after 10 seconds'));
    });

    req.write(postData);
    req.end();
  });
}

function computeContactFingerprint({ name, email, subject, message }) {
  return crypto
    .createHash('sha256')
    .update(`${String(name || '').toLowerCase()}||${email}||${String(subject || '').toLowerCase()}||${message}`)
    .digest('hex');
}

function isAllowedOrigin(origin) {
  if (!origin) return true;
  try {
    const { hostname } = new URL(origin);
    return (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === 'rabiussani.me' ||
      hostname.endsWith('.rabiussani.me') ||
      hostname.endsWith('.vercel.app')
    );
  } catch (_) {
    return false;
  }
}

module.exports = {
  MAX_PAYLOAD_BYTES,
  BASE_SECURITY_HEADERS,
  RFC_EMAIL_REGEX,
  escapeHtml,
  sanitizeHeader,
  getResendConfig,
  validateContactPayload,
  buildContactEmail,
  computeContactFingerprint,
  sendResendEmail,
  isAllowedOrigin,
};
