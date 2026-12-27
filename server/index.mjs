import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import QRCode from 'qrcode';
import { addressOf, createHub } from '../kit/hub.mjs';
import { signs } from '../kit/where.js';
import { createRaceHub } from '../net/race-hub.mjs';
import { ensureCert, lanAddresses } from './network.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const DEV = process.argv.includes('--dev');
// On the internet (PUBLIC=1) the hosting company gives one port and does the https itself.
const PUBLIC = process.env.PUBLIC === '1';
const PORT = Number(process.env.PORT) || 3210; // this laptop: plain http, localhost counts as secure
const PHONE_PORT = Number(process.env.PHONE_PORT) || 8443; // phones: https, or tilt stays silent
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webm': 'video/webm', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const PAGES = { '/': '/index.html', ...Object.fromEntries(['tracks', 'multiplayer', 'records', 'garage', 'how-to-play', 'race', 'play', 'test'].map((p) => [`/${p}`, `/${p}.html`])) };

const vite = DEV && await (await import('vite')).createServer({ root: ROOT, appType: 'mpa', server: { middlewareMode: true, hmr: false, ws: false, allowedHosts: true, fs: { deny: ['.certs/**', '.env*', '.git/**', '.gemini-team/**'] } } });

const small = new Map(); // squeezed copies of our own files, made once
function squeeze(file, body) {
  if (file.endsWith('.html')) return gzipSync(body); // keeps its name when the game is built again, and then points to other files
  if (!small.has(file)) small.set(file, gzipSync(body));
  return small.get(file);
}

/** What a page may load and who may frame it. The few scripts written inside our own pages are known by their fingerprint, so nothing slipped into a page can run. */
const inside = DEV ? [] : [...new Set(fs.readdirSync(DIST, { withFileTypes: true }).filter((f) => f.name.endsWith('.html')).flatMap((f) => [...fs.readFileSync(path.join(DIST, f.name), 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)))];
const GUARD = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'accelerometer=(self), gyroscope=(self), camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), midi=()',
  ...(PUBLIC && { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' }),
  ...(!DEV && { 'Content-Security-Policy': `default-src 'self'; script-src 'self' 'wasm-unsafe-eval' ${inside.join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ws: wss: blob: ${process.env.VITE_SERVERS?.replaceAll(',', ' ') ?? ''}; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'` }),
};
/** For big crowds: the pages that may use this game server from another address, and the game servers our own pages use. */
const SITES = new Set((process.env.SITES ?? '').split(',').map((s) => s.trim()).filter(Boolean));
const HOST = /^[a-z0-9.-]{1,120}(:\d{1,5})?$|^\[[0-9a-f:]+\](:\d{1,5})?$/i;
/** How often one address asks the two questions that cost us something, per minute. */
const asked = new Map();
setInterval(() => asked.clear(), 60_000).unref();
const tooOften = (req) => { const who = addressOf(req, PUBLIC), n = (asked.get(who) ?? 0) + 1; asked.set(who, n); return n > 1500; }; // a whole college shares one address

/** Films are big, so they are never held in memory: they flow from the disk, or just the piece a browser asks for. */
function film(req, res, file, page) {
  fs.stat(file, (err, info) => {
    if (err || !info.isFile()) return res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    const asked = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? ''), from = asked ? Number(asked[1]) : 0, to = asked?.[2] ? Math.min(Number(asked[2]), info.size - 1) : info.size - 1;
    if (from > to) return res.writeHead(416, { 'Content-Range': `bytes */${info.size}` }).end();
    res.writeHead(asked ? 206 : 200, { 'Content-Type': TYPES[path.extname(file)], 'Content-Length': to - from + 1, 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': page.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', ...(asked && { 'Content-Range': `bytes ${from}-${to}/${info.size}` }) });
    if (req.method === 'HEAD') return res.end();
    const flow = fs.createReadStream(file, { start: from, end: to });
    flow.on('error', () => res.destroy());
    res.on('close', () => flow.destroy()); // the visitor left halfway
    flow.pipe(res);
  });
}

async function handle(req, res, isPhone) {
  for (const [k, v] of Object.entries(GUARD)) res.setHeader(k, v);
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405, { Allow: 'GET, HEAD', Connection: 'close' }).end();
  if (req.url.length > 2000 || !URL.canParse(req.url, 'http://x') || !HOST.test(req.headers.host ?? '')) return res.writeHead(400).end();
  const url = new URL(req.url, 'http://x'), site = SITES.has(req.headers.origin) ? req.headers.origin : null;
  if (site) { res.setHeader('Access-Control-Allow-Origin', site); res.setHeader('Vary', 'Origin'); res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); }
  if (isPhone && url.pathname === '/') return res.writeHead(302, { Location: '/play' }).end();
  if (url.pathname.startsWith('/api/') && tooOften(req)) return res.writeHead(429, { 'Content-Type': 'text/plain', 'Retry-After': '60' }).end('Too many questions');
  if (url.pathname === '/api/join') {
    const room = url.searchParams.get('room') ?? '', tail = `/play${/^\w{5}(\w\w)?$/.test(room) ? `?room=${room}` : ''}`;
    const homes = PUBLIC ? [site ?? `https://${req.headers.host}`] : lanAddresses().map((ip) => `https://${ip}:${PHONE_PORT}`);
    const links = await Promise.all(homes.map(async (home) => {
      const link = home + tail;
      return { link, qr: await QRCode.toString(link, { type: 'svg', margin: 1 }) };
    }));
    return res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }).end(JSON.stringify({ online: PUBLIC, links }));
  }
  if (url.pathname === '/api/room') { // a phone asks which laptops are in this room
    const code = url.searchParams.get('code') ?? '', seats = /^\d{6}(\d\d)?$/.test(code) ? races.laptops(code, req) : null;
    return res.writeHead(seats ? 200 : seats === null ? 404 : 429, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }).end(JSON.stringify({ seats: (seats ?? []).map((s) => (s.phone ? { ...s, phone: hub.ticket(s.phone) } : s)).filter((s) => s.taken || s.phone) }));
  }
  let page;
  try { page = PAGES[url.pathname] ?? decodeURIComponent(url.pathname); } catch { return res.writeHead(400).end(); }
  if (page.includes('\0')) return res.writeHead(400).end();
  const plain = path.posix.normalize(page.replaceAll('\\', '/'));
  if (PUBLIC && /^\/+test/i.test(plain)) return res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); // a workshop page, not for the internet
  if (/^\/+(\.|@fs)/.test(plain)) return res.writeHead(403).end(); // private files, such as the certificate key
  if (vite) { req.url = (PAGES[url.pathname] ?? url.pathname) + url.search; return vite.middlewares(req, res); }
  const file = path.join(DIST, page);
  if (!file.startsWith(DIST + path.sep)) return res.writeHead(403).end();
  if (/^\.(webm|mp4)$/.test(path.extname(file))) return film(req, res, file, page);
  fs.readFile(file, (err, body) => {
    // Link previews need the picture's full address, which only the host knows.
    if (!err && page === '/index.html' && process.env.RENDER_EXTERNAL_URL) body = Buffer.from(body.toString().replace('content="/share.jpg"', `content="${process.env.RENDER_EXTERNAL_URL}/share.jpg"`));
    const type = TYPES[path.extname(file)] ?? 'application/octet-stream';
    if (err) return res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    const head = { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', Vary: 'Accept-Encoding', 'Cache-Control': page.startsWith('/assets/') || (page.startsWith('/models/') && url.searchParams.has('v')) ? 'public, max-age=31536000, immutable' : 'no-cache' }; // assets carry a fingerprint in their name
    const zip = /^text|json|svg|gltf/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    if (zip) { head['Content-Encoding'] = 'gzip'; body = squeeze(file, body); }
    res.writeHead(200, head).end(body);
  });
}

if (!DEV && !fs.existsSync(DIST)) { console.error('Run "npm start" so the game is built first.'); process.exit(1); }

const mine = process.env.SERVER_NO ? signs(Number(process.env.SERVER_NO)) : {};
const hub = createHub({ online: PUBLIC, sites: SITES, letters: mine.letters, secretKey: process.env.SHARED_KEY }), races = createRaceHub({ online: PUBLIC, sites: SITES, digits: mine.digits });
const guard = (isPhone) => (req, res) => handle(req, res, isPhone).catch((e) => { console.error(e); if (!res.headersSent) res.writeHead(500); res.end(); });
const servers = [[http.createServer({ maxHeaderSize: 12_288 }, guard(false)), PORT, process.env.HOST ?? (PUBLIC ? '0.0.0.0' : '127.0.0.1')]];
if (!PUBLIC) servers.push([https.createServer(await ensureCert(path.join(ROOT, '.certs')), guard(true)), PHONE_PORT, '0.0.0.0']);
for (const [server, port, address] of servers) {
  // A visitor who sends his question one letter at a time must not hold a line for ever.
  Object.assign(server, { headersTimeout: 10_000, requestTimeout: 20_000, keepAliveTimeout: 8_000, maxHeadersCount: 60, maxConnections: 4000 });
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => {}); // a stranger hanging up must not stop everybody's game
    if (req.url === '/ws') hub.upgrade(req, socket, head); else if (req.url === '/race') races.upgrade(req, socket, head); else socket.destroy();
  });
  server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy. Is the game already running?` : e); process.exit(1); });
  await new Promise((done) => server.listen(port, address, done));
}
console.log(`\n  Game (open on this laptop):  http://localhost:${PORT}`);
if (!PUBLIC) for (const ip of lanAddresses()) console.log(`  Phone:                       https://${ip}:${PHONE_PORT}/play`);
if (!PUBLIC) console.log('\n  If Windows asks about the firewall, choose Allow, or phones cannot connect.\n');
