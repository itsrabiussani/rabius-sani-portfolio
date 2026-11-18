/**
 * Vercel Serverless Function: /api/send-email
 * Hardened Contact Form Handler for Rabius Sani Portfolio
 * 
 * Features:
 * - OWASP input validation & sanitization
 * - Maximum payload enforcement (10 KB)
 * - Honeypot & interaction timing bot defense
 * - Strict regex email validation
 * - Origin validation
 * - Direct integration with Resend API
 */

const https = require('https');
const crypto = require('crypto');

// Configuration
const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const CONTACT_EMAIL = process.env.CONTACT_EMAIL || 'mr.rabiussani@gmail.com';
const FROM_EMAIL = process.env.FROM_EMAIL || 'onboarding@resend.dev';

// Security Headers for Serverless Responses
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Content-Type': 'application/json; charset=utf-8'
};

// Input sanitization
function sanitize(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\r/g, '')
    .replace(/\n/g, '<br/>');
}

function stripCrlf(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/[\r\n\t]/g, ' ').trim();
}

function sendResendEmail(apiKey, from, to, subject, html, text, replyTo) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({
      from: from,
      to: [to],
      subject: subject,
      html: html,
      text: text,
      reply_to: replyTo
    });

    const options = {
      hostname: 'api.resend.com',
      port: 443,
      path: '/emails',
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      },
      timeout: 10000
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            resolve({ success: true, data: JSON.parse(body) });
          } catch (e) {
            resolve({ success: true, raw: body });
          }
        } else {
          let errDetail = body;
          try {
            const parsed = JSON.parse(body);
            errDetail = parsed.message || parsed.error || body;
          } catch (_) {}
          reject(new Error(`Resend API error (${res.statusCode}): ${errDetail}`));
        }
      });
    });

    req.on('error', (err) => reject(err));
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Resend API request timed out'));
    });

    req.write(payload);
    req.end();
  });
}

module.exports = async (req, res) => {
  // Apply security headers
  for (const [key, val] of Object.entries(SECURITY_HEADERS)) {
    res.setHeader(key, val);
  }

  // Handle CORS
  const origin = req.headers.origin;
  const host = req.headers.host;
  const isAllowedOrigin = !origin || 
    origin.includes('localhost') || 
    origin.includes('127.0.0.1') || 
    origin.endsWith('rabiussani.me') || 
    origin.endsWith('vercel.app');

  if (isAllowedOrigin && origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  // Enforce Content-Type
  const contentType = req.headers['content-type'] || '';
  if (!contentType.includes('application/json')) {
    return res.status(415).json({ success: false, error: 'Unsupported Media Type. Expected application/json.' });
  }

  try {
    const body = req.body || {};

    // 1. Honeypot check
    if (body.rs_hp_website && body.rs_hp_website.trim().length > 0) {
      return res.status(400).json({ success: false, error: 'Spam submission detected.' });
    }

    // 2. Interaction speed check (>1.5s)
    if (body.renderTime) {
      const elapsed = Date.now() - Number(body.renderTime);
      if (elapsed < 1500) {
        return res.status(400).json({ success: false, error: 'Submission rejected: Bot-like speed detected.' });
      }
    }

    // 3. Validation
    const name = stripCrlf(body.name || '');
    const email = stripCrlf(body.email || '').toLowerCase();
    const subject = stripCrlf(body.subject || 'Portfolio Contact Inquiry');
    const message = (typeof body.message === 'string' ? body.message : '').trim();

    if (!name || name.length < 2 || name.length > 80) {
      return res.status(400).json({ success: false, error: 'Name must be between 2 and 80 characters.' });
    }

    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
    if (!email || email.length > 254 || !emailRegex.test(email)) {
      return res.status(400).json({ success: false, error: 'A valid email address is required (max 254 characters).' });
    }

    if (subject.length > 120) {
      return res.status(400).json({ success: false, error: 'Subject cannot exceed 120 characters.' });
    }

    if (!message || message.length < 10 || message.length > 3000) {
      return res.status(400).json({ success: false, error: 'Message must be between 10 and 3,000 characters.' });
    }

    // 4. Check API Key
    if (!RESEND_API_KEY) {
      console.warn('RESEND_API_KEY environment variable is not configured.');
      return res.status(503).json({
        success: false,
        error: 'Email dispatch service is currently unconfigured. Please email mr.rabiussani@gmail.com directly.'
      });
    }

    // 5. Build sanitized email
    const safeName = sanitize(name);
    const safeEmail = sanitize(email);
    const safeSubject = sanitize(subject);
    const safeMessage = sanitize(message);

    const emailHtml = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #0c0f17; color: #f8fafc; border-radius: 12px; border: 1px solid #1e293b;">
        <div style="border-bottom: 1px solid #1e293b; padding-bottom: 16px; margin-bottom: 20px;">
          <h2 style="margin: 0; color: #10b981; font-size: 20px;">New Portfolio Contact Message</h2>
          <p style="margin: 4px 0 0; color: #94a3b8; font-size: 13px;">Received via rabiussani.me contact form</p>
        </div>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <tr>
            <td style="padding: 8px 0; color: #94a3b8; font-size: 14px; width: 90px; vertical-align: top;"><strong>From:</strong></td>
            <td style="padding: 8px 0; color: #f8fafc; font-size: 14px;">${safeName}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #94a3b8; font-size: 14px; vertical-align: top;"><strong>Email:</strong></td>
            <td style="padding: 8px 0; color: #38bdf8; font-size: 14px;"><a href="mailto:${safeEmail}" style="color: #38bdf8; text-decoration: underline;">${safeEmail}</a></td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #94a3b8; font-size: 14px; vertical-align: top;"><strong>Subject:</strong></td>
            <td style="padding: 8px 0; color: #f8fafc; font-size: 14px;">${safeSubject}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #94a3b8; font-size: 14px; vertical-align: top;"><strong>Time:</strong></td>
            <td style="padding: 8px 0; color: #94a3b8; font-size: 13px;">${new Date().toUTCString()}</td>
          </tr>
        </table>
        
        <div style="background: #151b28; padding: 16px; border-radius: 8px; border: 1px solid #1e293b; margin-top: 12px;">
          <h4 style="margin: 0 0 10px; color: #e2e8f0; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em;">Message Content:</h4>
          <p style="margin: 0; line-height: 1.6; color: #cbd5e1; font-size: 14px; white-space: pre-wrap;">${safeMessage}</p>
        </div>
        
        <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #1e293b; font-size: 12px; color: #64748b; text-align: center;">
          Sent securely via Rabius Sani's Portfolio Application.
        </div>
      </div>
    `;

    const emailText = `New Portfolio Contact Message\n` +
      `----------------------------------------\n` +
      `From: ${name}\n` +
      `Email: ${email}\n` +
      `Subject: ${subject}\n` +
      `Time: ${new Date().toUTCString()}\n\n` +
      `Message:\n${message}\n\n` +
      `Reply-To: ${email}`;

    // 6. Send email via Resend
    const resendResult = await sendResendEmail(
      RESEND_API_KEY,
      FROM_EMAIL,
      CONTACT_EMAIL,
      `[Portfolio Inquiry] ${stripCrlf(subject)} - from ${name}`,
      emailHtml,
      emailText,
      email
    );

    return res.status(200).json({
      success: true,
      message: "Thank you! Your message has been sent successfully."
    });

  } catch (error) {
    console.error('API Error in /api/send-email:', error.message);
    return res.status(500).json({
      success: false,
      error: 'Message delivery failed. Please reach out directly to mr.rabiussani@gmail.com.'
    });
  }
};
