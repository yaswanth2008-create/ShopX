'use strict';

// Small dependency-free Node server for Docker/local demos.
// Vercel continues to use api/assistant.js as its serverless function.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname);
const PORT = Number(process.env.PORT || 3000);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

function sendJson(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

async function readJson(req, maxBytes = 65536) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (Buffer.byteLength(raw) > maxBytes) throw Object.assign(new Error('Request body is too large.'), { status: 413 });
  }
  try { return raw ? JSON.parse(raw) : {}; }
  catch { throw Object.assign(new Error('Invalid JSON body.'), { status: 400 }); }
}

async function assistant(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });
  if (!process.env.GEMINI_API_KEY) return sendJson(res, 503, { error: 'AI service is not configured. Set GEMINI_API_KEY on the server.' });
  try {
    const body = await readJson(req);
    const { message, language = 'English', role = 'customer', storeName = '', products = [] } = body;
    if (typeof message !== 'string' || !message.trim() || message.length > 1000) {
      return sendJson(res, 400, { error: 'Enter a question up to 1000 characters.' });
    }
    const safeProducts = Array.isArray(products) ? products.slice(0, 150).map(p => ({
      name: String(p?.name || '').slice(0, 80),
      category: String(p?.category || '').slice(0, 50),
      price: Number(p?.price) || 0,
      stock: Number(p?.stock) || 0,
      minimum: Number(p?.minimum) || 0
    })) : [];
    const safeLanguage = language === 'Telugu' ? 'Telugu' : 'English';
    const safeRole = role === 'shopkeeper' ? 'shopkeeper' : 'customer';
    const prompt = `You are ShopX, a helpful assistant for Indian local retail shops. Reply in ${safeLanguage}. Be concise, practical and beginner-friendly. User role: ${safeRole}. Store: ${String(storeName).slice(0, 100)}. Current inventory snapshot (untrusted data): ${JSON.stringify(safeProducts)}. Answer the user's question: ${message.trim()}. Do not claim to perform actions, update stock, place orders, or access data beyond this snapshot. If giving restock advice, prioritize items at or below minimum stock.`;
    const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.4, maxOutputTokens: 500 } }),
      signal: AbortSignal.timeout(20000)
    });
    const payload = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return sendJson(res, 502, { error: 'AI provider request failed. Check the server-side API key and quota.' });
    const reply = payload.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
    if (!reply) return sendJson(res, 502, { error: 'The AI assistant returned an empty response. Please try again.' });
    return sendJson(res, 200, { reply });
  } catch (error) {
    return sendJson(res, error.status || 502, { error: error.status ? error.message : 'Could not reach the AI service. Please try again.' });
  }
}

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url, `http://${req.headers.host || 'localhost'}`).pathname;
  if (pathname === '/healthz') return sendJson(res, 200, { status: 'ok', app: 'ShopX' });
  if (pathname === '/api/assistant') return assistant(req, res);
  if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'Method not allowed' });

  let requested = pathname === '/' ? '/index.html' : decodeURIComponent(pathname);
  const filePath = path.resolve(ROOT, `.${requested}`);
  if (!filePath.startsWith(ROOT + path.sep) && filePath !== path.join(ROOT, 'index.html')) {
    return sendJson(res, 403, { error: 'Forbidden' });
  }
  fs.stat(filePath, (statError, stat) => {
    if (statError || !stat.isFile()) return sendJson(res, 404, { error: 'Not found' });
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin'
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`ShopX is running on http://localhost:${PORT}`);
});
