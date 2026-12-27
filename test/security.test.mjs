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
  assert.equal((await ask(`/?${'x'.repeat(3000)}`)).code, 400); assert.equal((await ask('/test')).code, 404); for (const p of ['/test.html', '/%74est.html', '/x%2f..%2ftest.html', '/TEST.html']) assert.equal((await ask(p)).code, 404, p);
  for (const path of ['/%00', '/..%00/package.json', '/assets/..%2f..%2fpackage.json', '/%2e%2e/%2e%2e/package.json', '/....//package.json', '/C:/Windows/win.ini', '/node_modules/ws/package.json']) { const r = await ask(path); assert.ok(r.code >= 400 && !r.body.includes('"version"'), path); }
  const mine = { headers: { 'cf-connecting-ip': '7.7.7.7' } }; let last; for (let i = 0; i < 1505; i++) last = (await ask('/api/join?room=ABCDE', mine)).code; assert.equal(last, 429); assert.equal((await ask('/api/join?room=ABCDE', { headers: { 'cf-connecting-ip': '7.7.7.8' } })).code, 200); // others are not affected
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
test('no message, however twisted, stops the server or the others', async () => {
  const hub = createHub({ online: true }), races = createRaceHub({ online: true, maxRooms: 40 }), server = http.createServer(); server.on('upgrade', (q, s, h) => (q.url === '/ws' ? hub : races).upgrade(q, s, h)); await new Promise((r) => server.listen(0, '127.0.0.1', r)); const at = `127.0.0.1:${server.address().port}`, broken = [];
  const caught = (e) => broken.push(e.message); process.on('uncaughtException', caught);
  const open = async (path, first) => { const ws = new WebSocket(`ws://${at}${path}`, { origin: `http://${at}` }); ws.heard = []; ws.on('message', (m, bin) => { if (!bin) ws.heard.push(JSON.parse(m)); }); ws.on('error', () => {}); await new Promise((r) => ws.on('open', r)); if (first) ws.send(JSON.stringify(first)); await wait(20); return ws; };
  const trap = { toString: null, valueOf: null }, odd = [trap, null, [], [trap], {}, '__proto__', 'constructor', 'x'.repeat(1500), -1, 1e308, 0.5, true], words = { '/ws': ['host', 'phone', 'in', 'pong', 'rtc', 'bye', 'free', 'tell', 'ping', trap, null], '/race': ['enter', 'car', 'name', 'ready', 'wheel', 'kick', 'item', 'set', 'go', 'loaded', 'done', 'again', 'leave', 'time', trap, null] };
  const fields = { '/ws': ['room', 'key', 'players', 'secret', 'take', 'to', 'seat', 'd', 'data', 'p'], '/race': ['room', 'key', 'name', 'car', 'how', 'code', 'id', 'do', 'n', 'kind', 'mark', 'lane', 'to', 'time', 'best', 'map', 'laps', 'bots', 'on', 'c'] };
  try {
    const good = await open('/race', { t: 'enter', room: 'new', name: 'Good', car: 'roadster' }), code = good.heard.find((m) => m.t === 'room').code, game = await open('/ws', { t: 'host', players: 1 });
    for (const path of ['/ws', '/race']) for (const start of [null, path === '/ws' ? { t: 'host', players: 1 } : { t: 'enter', room: code, name: 'Bad' }]) for (const t of words[path]) { const bad = await open(path, start); for (const v of odd) bad.send(JSON.stringify({ t, ...Object.fromEntries(fields[path].map((f) => [f, v])) })); for (const raw of ['', '[', 'null', '1', '"x"', '{"__proto__":{"t":"host"}}', '[]']) bad.send(raw); for (const n of [0, 1, 26, 27, 208, 1999]) bad.send(Buffer.alloc(n, 255)); await wait(8); bad.terminate(); }
    await wait(60); assert.deepEqual(broken, []); assert.equal(({}).t, undefined);
    good.heard.length = 0; good.send(JSON.stringify({ t: 'time', c: 1 })); await wait(40); assert.ok(good.heard.some((m) => m.t === 'time')); assert.equal(game.readyState, 1); assert.equal(hub.rooms.size, 1, 'rooms nobody waits in are gone');
    // one visitor cannot take all the rooms, and rooms people leave are gone at once
    const greedy = []; for (let i = 0; i < 30; i++) greedy.push(await open('/race', { t: 'enter', room: 'new', name: 'G' })); assert.ok(greedy.filter((w) => w.heard.some((m) => m.t === 'no' && m.why === 'busy')).length >= 9); const before = races.rooms.size; for (const w of greedy) w.send('{"t":"leave"}'); await wait(60); assert.ok(races.rooms.size < before - 15);
    // a guest's ticket leads to a laptop without a phone, but never pushes a phone out, and never shows the real code
    const { room } = game.heard.find((m) => m.t === 'room'), ticket = hub.ticket(room), guest = await open('/ws', { t: 'phone', room: ticket }), seat = guest.heard.find((m) => m.t === 'seat'); assert.equal(seat.room, ticket); assert.ok(!JSON.stringify(guest.heard).includes(room));
    const second = await open('/ws', { t: 'phone', room: ticket, take: true }); assert.equal(second.heard[0].t, 'full'); const owner = await open('/ws', { t: 'phone', room, take: true }); assert.equal(owner.heard[0].t, 'seat');
  } finally { process.off('uncaughtException', caught); hub.close(); races.close(); server.close(); }
});
