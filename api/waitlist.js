const { createHmac, timingSafeEqual } = require('node:crypto');

const allowedOrigins = new Set(['https://parcelmortem.com', 'https://www.parcelmortem.com']);
const attempts = new Map();
const WINDOW = 10 * 60 * 1000;
const LIMIT = 8;
const hex = /^[a-f0-9]{64}$/;
const mac = (key, value) => createHmac('sha256', key).update(value).digest('hex');

function limited(req, key) {
  const now = Date.now();
  const ip = String(req.headers['x-vercel-forwarded-for'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  const bucket = mac(key, 'rate:' + ip);
  for (const [k, v] of attempts) if (v.until <= now) attempts.delete(k);
  if (attempts.size >= 10000 && !attempts.has(bucket)) return true;
  const item = attempts.get(bucket) || { count: 0, until: now + WINDOW };
  item.count++;
  attempts.set(bucket, item);
  return item.count > LIMIT;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (code, error) => res.status(code).json({ error });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return fail(405, 'Method not allowed.');
  }
  if (!allowedOrigins.has(req.headers.origin)) return fail(403, 'Request origin not allowed.');
  if (!String(req.headers['content-type'] || '').startsWith('application/json')) return fail(415, 'Expected JSON.');
  const key = process.env.FIRESTORE_WAITLIST_GATE || '';
  if (!hex.test(key)) return fail(503, 'Notifications are temporarily unavailable.');
  let body = req.body;
  if (typeof body === 'string') {
    if (body.length > 4096) return fail(413, 'Request too large.');
    try { body = JSON.parse(body); } catch { return fail(400, 'Invalid request.'); }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body) || JSON.stringify(body).length > 4096) return fail(400, 'Invalid request.');
  if (limited(req, key)) return fail(429, 'Too many attempts. Please try again in a few minutes.');
  const base = 'https://firestore.googleapis.com/v1/projects/parcelmortem/databases/(default)/documents/steamWaitlist/' + key + '/subscribers';
  const options = { signal: AbortSignal.timeout(8000) };
  try {
    if (body.action === 'unsubscribe') {
      const receipt = typeof body.receipt === 'string' ? body.receipt.split('.') : [];
      if (receipt.length !== 2 || !receipt.every(x => hex.test(x))) return fail(400, 'Invalid removal link.');
      const [id, signature] = receipt;
      if (!timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(mac(key, 'unsubscribe:' + id), 'hex'))) return fail(400, 'Invalid removal link.');
      const result = await fetch(base + '/' + id, { ...options, method: 'DELETE' });
      if (result.ok || result.status === 404) return res.status(200).json({ ok: true });
      console.error('Waitlist removal failed', result.status);
      return fail(503, 'Could not remove your email. Please try again.');
    }
    if (body.website) return fail(400, 'Invalid request.');
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (body.consent !== true || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, 'Enter a valid email and agree to the notification.');
    const id = mac(key, 'email:' + email);
    const result = await fetch(base + '?documentId=' + id, {
      ...options, method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: {
        email: { stringValue: email }, consent: { booleanValue: true },
        createdAt: { timestampValue: new Date().toISOString() }, source: { stringValue: 'steam-notify' }
      } })
    });
    if (result.ok) return res.status(200).json({ ok: true, receipt: id + '.' + mac(key, 'unsubscribe:' + id) });
    if (result.status === 409) return res.status(200).json({ ok: true });
    console.error('Waitlist registration failed', result.status);
    return fail(503, 'Could not save your email. Please try again.');
  } catch {
    console.error('Waitlist request failed');
    return fail(503, 'Notifications are temporarily unavailable. Please try again.');
  }
};
