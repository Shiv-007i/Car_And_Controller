// Everything somebody might try on the public server.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import test from 'node:test';
import WebSocket from 'ws';
import { createHub } from '../kit/hub.mjs';
import { createRaceHub } from '../net/race-hub.mjs';

const PORT = 3931, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ask = (path, { method = 'GET', headers = {} } = {}) => new Promise((ok, no) => { const q = http.request({ host: '127.0.0.1', port: PORT, path, method, headers: { host: 'race.example', ...headers } }, (r) => { let b = ''; r.on('data', (d) => { b += d; }); r.on('end', () => ok({ code: r.statusCode, headers: r.headers, body: b })); }); q.on('error', no); q.end(method === 'POST' ? 'x' : undefined); });

test('the public server refuses what it does not need and tells browsers to be strict', { skip: !fs.existsSync('dist') && 'needs npm run build' }, async (t) => {
  const server = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PUBLIC: '1', PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] }); t.after(() => server.kill());
  await new Promise((ok, no) => { server.stdout.once('data', ok); server.once('exit', no); });
  for (const page of ['/', '/race', '/play', '/multiplayer', '/api/join?room=ABCDE', '/nothing']) {
    const { headers, body } = await ask(page), csp = headers['content-security-policy'] ?? '';
    assert.equal(headers['x-frame-options'], 'DENY', page); assert.equal(headers['x-content-type-options'], 'nosniff'); assert.match(headers['strict-transport-security'], /max-age=\d{7}/); assert.match(csp, /frame-ancestors 'none'/); assert.match(csp, /object-src 'none'/); assert.ok(!/script-src[^;]*('unsafe-inline'|'unsafe-eval'|\*)/.test(csp), csp);
    for (const [, script] of body.matchAll(/<script>([\s\S]*?)<\/script>/g)) assert.ok(csp.includes(createHash('sha256').update(script).digest('base64')), `${page}: its own script would be blocked`);
    assert.ok(!/ on\w+=|javascript:/i.test(body), `${page} has scripts in its attributes`);
  }
  for (const method of ['POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH', 'TRACE']) assert.equal((await ask('/', { method })).code, 405, method);
  for (const host of ['evil.example/"><script>', 'a b', '%0d%0aX']) assert.ok((await ask('/api/join?room=ABCDE', { headers: { host } })).code >= 400, `host ${host}`);
  assert.equal((await ask(`/?${'x'.repeat(3000)}`)).code, 400); assert.equal((await ask('/test')).code, 404); assert.equal((await ask('/test.html')).code, 404);
  for (const path of ['/%00', '/..%00/package.json', '/assets/..%2f..%2fpackage.json', '/%2e%2e/%2e%2e/package.json', '/....//package.json', '/C:/Windows/win.ini', '/node_modules/ws/package.json']) { const r = await ask(path); assert.ok(r.code >= 400 && !r.body.includes('"version"'), path); }
  const mine = { headers: { 'cf-connecting-ip': '7.7.7.7' } }; let last; for (let i = 0; i < 245; i++) last = (await ask('/api/join?room=ABCDE', mine)).code; assert.equal(last, 429); assert.equal((await ask('/api/join?room=ABCDE', { headers: { 'cf-connecting-ip': '7.7.7.8' } })).code, 200); // others are not affected
  // a header of 40 kB, and two hundred lines that only half say hello
  await new Promise((done) => { const s = net.connect(PORT, '127.0.0.1', () => s.write(`GET / HTTP/1.1\r\nHost: x\r\nX: ${'a'.repeat(40_000)}\r\n\r\n`)); s.on('data', (d) => assert.match(String(d), /431/)); s.on('close', done); s.on('error', done); });
  const slow = Array.from({ length: 200 }, () => { const s = net.connect(PORT, '127.0.0.1', () => s.write('GET / HTTP/1.1\r\nHost: x\r\n')); s.on('error', () => {}); return s; }); await wait(200); assert.equal((await ask('/play')).code, 200); slow.forEach((s) => s.destroy());
});

test('a line that never says what it wants is closed, and a game may only send its phones what phones understand', async () => {
  const hub = createHub({ online: true, helloMs: 150 }), races = createRaceHub({ online: true, helloMs: 150 }), server = http.createServer(); server.on('upgrade', (q, s, h) => (q.url === '/ws' ? hub : races).upgrade(q, s, h)); await new Promise((r) => server.listen(0, '127.0.0.1', r)); const at = `127.0.0.1:${server.address().port}`;
  const open = async (path) => { const ws = new WebSocket(`ws://${at}${path}`, { origin: `http://${at}` }); ws.heard = []; ws.on('message', (m) => ws.heard.push(JSON.parse(m))); ws.on('error', () => {}); ws.gone = new Promise((r) => ws.on('close', r)); await new Promise((r) => ws.on('open', r)); return ws; };
  try {
    await Promise.all([(await open('/ws')).gone, (await open('/race')).gone]);
    const game = await open('/ws'); game.send('{"t":"host","players":1}'); while (!game.heard.length) await wait(5);
    const phone = await open('/ws'); phone.send(JSON.stringify({ t: 'phone', room: game.heard[0].room })); while (!phone.heard.length) await wait(5);
    for (const m of [{ t: 'seat', seat: 3 }, { t: '__proto__' }, { t: 'noroom' }, { t: 'tell', data: { ok: 1 } }]) game.send(JSON.stringify({ ...m, to: 0 })); await wait(60);
    assert.deepEqual(phone.heard.slice(1).map((m) => m.t), ['tell']); assert.equal(phone.readyState, 1); // and who did say hello stays
  } finally { hub.close(); races.close(); server.close(); }
});
