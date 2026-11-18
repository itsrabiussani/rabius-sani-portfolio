const http = require('http');

const PORT = 8080;
const HOST = '127.0.0.1';

function request(options, data = null) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: HOST,
      port: PORT,
      ...options
    }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: body
        });
      });
    });

    req.on('error', (err) => reject(err));
    if (data) req.write(data);
    req.end();
  });
}

async function runTests() {
  console.log('=== STARTING CYBERSECURITY VERIFICATION SUITE ===\n');
  let passed = 0;
  let failed = 0;

  function assert(name, condition, details = '') {
    if (condition) {
      console.log(`[PASS] ${name}`);
      passed++;
    } else {
      console.error(`[FAIL] ${name} -> ${details}`);
      failed++;
    }
  }

  try {
    // 1. Sensitive File Access & Information Disclosure Tests
    console.log('--- 1. Information Disclosure & Path Traversal ---');
    
    const envRes = await request({ path: '/.env', method: 'GET' });
    assert('Block /.env access', envRes.status === 404 && !envRes.body.includes('RESEND_API_KEY'), `Status: ${envRes.status}`);

    const serverJsRes = await request({ path: '/server.js', method: 'GET' });
    assert('Block /server.js access', serverJsRes.status === 404 && !serverJsRes.body.includes('crypto'), `Status: ${serverJsRes.status}`);

    const inqRes = await request({ path: '/data/inquiries.json', method: 'GET' });
    assert('Block /data/inquiries.json access', inqRes.status === 404, `Status: ${inqRes.status}`);

    const secStateRes = await request({ path: '/data/security-state.json', method: 'GET' });
    assert('Block /data/security-state.json access', secStateRes.status === 404, `Status: ${secStateRes.status}`);

    const pkgRes = await request({ path: '/package.json', method: 'GET' });
    assert('Block /package.json access', pkgRes.status === 404, `Status: ${pkgRes.status}`);

    const travRes = await request({ path: '/../server.js', method: 'GET' });
    assert('Block directory traversal (../)', travRes.status === 400 || travRes.status === 404, `Status: ${travRes.status}`);

    // 2. HTTP Security Headers
    console.log('\n--- 2. HTTP Security Headers ---');
    const homeRes = await request({ path: '/', method: 'GET' });
    assert('Status 200 on /', homeRes.status === 200, `Status: ${homeRes.status}`);
    assert('X-Content-Type-Options: nosniff', homeRes.headers['x-content-type-options'] === 'nosniff');
    assert('X-Frame-Options: SAMEORIGIN', homeRes.headers['x-frame-options'] === 'SAMEORIGIN');
    assert('Referrer-Policy: strict-origin-when-cross-origin', homeRes.headers['referrer-policy'] === 'strict-origin-when-cross-origin');
    assert('Permissions-Policy exists', !!homeRes.headers['permissions-policy']);
    assert('Content-Security-Policy configured', !!homeRes.headers['content-security-policy']);

    // 3. Payload Limit (10 KB Max)
    console.log('\n--- 3. Payload Limit (10 KB) ---');
    const largePayload = JSON.stringify({
      name: 'Security Tester',
      email: 'tester@example.com',
      message: 'A'.repeat(12000)
    });
    const largeRes = await request({
      path: '/api/send-email',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(largePayload)
      }
    }, largePayload);
    assert('Reject >10 KB payload with HTTP 413', largeRes.status === 413, `Status: ${largeRes.status}`);

    // 4. Honeypot Bot Trap
    console.log('\n--- 4. Honeypot Bot Detection ---');
    const botPayload = JSON.stringify({
      name: 'Spam Bot',
      email: 'spammer@bot.org',
      subject: 'Buy Cheap Products',
      message: 'Automated spam message here.',
      rs_hp_website: 'http://spamurl.ru'
    });
    const hpRes = await request({
      path: '/api/send-email',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, botPayload);
    assert('Reject honeypot-filled request with HTTP 400', hpRes.status === 400, `Status: ${hpRes.status}, Body: ${hpRes.body}`);

    // 5. Bot Speed Trap (<1.5s interaction)
    console.log('\n--- 5. Bot Timing Defense (< 1.5s) ---');
    const fastBotPayload = JSON.stringify({
      name: 'Fast Bot',
      email: 'fast@bot.org',
      subject: 'Instant Submission',
      message: 'Instant automated message submission.',
      renderTime: Date.now() - 400 // only 400ms ago
    });
    const speedRes = await request({
      path: '/api/send-email',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, fastBotPayload);
    assert('Reject submission under 1.5 seconds with HTTP 400', speedRes.status === 400, `Status: ${speedRes.status}, Body: ${speedRes.body}`);

    // 6. Input Validation
    console.log('\n--- 6. Server-Side Input Validation ---');
    const invalidEmailPayload = JSON.stringify({
      name: 'Alice',
      email: 'not-an-email',
      message: 'Testing validation on bad email.'
    });
    const valRes = await request({
      path: '/api/send-email',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, invalidEmailPayload);
    assert('Reject invalid email with HTTP 400', valRes.status === 400, `Status: ${valRes.status}`);

    const shortMsgPayload = JSON.stringify({
      name: 'Alice',
      email: 'alice@example.com',
      message: 'Hi'
    });
    const shortRes = await request({
      path: '/api/send-email',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, shortMsgPayload);
    assert('Reject short message (<10 chars) with HTTP 400', shortRes.status === 400, `Status: ${shortRes.status}`);

    // 7. Duplicate Submission Defense
    console.log('\n--- 7. Cryptographic Duplicate Fingerprint (HTTP 409) ---');
    const uniqueEmail = `test_${Date.now()}@example.com`;
    const validPayload = JSON.stringify({
      name: 'SecAuditor',
      email: uniqueEmail,
      subject: 'Audit Probe Verification',
      message: 'This is a genuine verification inquiry for security testing.',
      renderTime: Date.now() - 5000 // 5 seconds ago
    });
    
    // First submission
    const sub1 = await request({
      path: '/api/send-email',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, validPayload);
    assert('First valid submission accepted (HTTP 200 or 503 if mock/unreachable)', sub1.status === 200 || sub1.status === 503 || sub1.status === 429, `Status: ${sub1.status}`);

    // Immediate duplicate submission of identical content
    const sub2 = await request({
      path: '/api/send-email',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, validPayload);
    assert('Second identical submission blocked (HTTP 409 Conflict or 429 Rate Limit)', sub2.status === 409 || sub2.status === 429, `Status: ${sub2.status}`);

    // 8. Rate Limiting Multi-tier Check
    console.log('\n--- 8. Multi-Tier Rate Limiting (HTTP 429) ---');
    let got429 = false;
    for (let i = 0; i < 4; i++) {
      const p = JSON.stringify({
        name: `Tester${i}`,
        email: `tester_${i}_${Date.now()}@example.com`,
        subject: `Rate limit check ${i}`,
        message: `Testing multiple submissions in sequence: iteration ${i}.`,
        renderTime: Date.now() - 3000
      });
      const res = await request({
        path: '/api/send-email',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }, p);
      if (res.status === 429) {
        got429 = true;
        assert('HTTP 429 returned on burst limit', true);
        assert('Retry-After header present', !!res.headers['retry-after'], `Retry-After: ${res.headers['retry-after']}`);
        break;
      }
    }
    if (!got429) {
      assert('HTTP 429 triggered during burst test', false, 'Did not receive 429 within 4 requests');
    }

    console.log(`\n========================================`);
    console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
    console.log(`========================================`);

  } catch (err) {
    console.error('Test execution error:', err);
  }
}

runTests();
