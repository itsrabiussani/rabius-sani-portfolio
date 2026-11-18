/**
 * Vercel Serverless Function: /api/contact
 * Alias route forwarding to /api/send-email
 */

const handler = require('./send-email');
module.exports = handler;
