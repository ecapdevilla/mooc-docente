const https = require('https');
const http = require('http');

async function notifyAdmin(event, payload = {}) {
  const url = process.env.ADMIN_NOTIFY_WEBHOOK_URL;
  if (!url) return { skipped: true };
  try {
    const body = JSON.stringify({ event, at: new Date().toISOString(), ...payload });
    const u = new URL(url);
    const lib = u.protocol === 'https:' ? https : http;
    await new Promise((resolve, reject) => {
      const req = lib.request(u, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
        timeout: 5000,
      }, (res) => { res.resume(); res.statusCode >= 200 && res.statusCode < 300 ? resolve() : resolve(); });
      req.on('timeout', () => { req.destroy(); resolve(); });
      req.on('error', () => resolve());
      req.write(body); req.end();
    });
    return { ok: true };
  } catch (e) {
    console.error('notifyAdmin error:', e.message);
    return { ok: false };
  }
}

module.exports = { notifyAdmin };
