// Many servers for big crowds: a code always leads to the server it was made on, and only our own pages may use them.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import test from 'node:test';
import WebSocket from 'ws';
import { numberOf, serverOf, signs } from '../kit/where.js';

test('a code names its server', () => {
  const all = Array.from({ length: 90 }, (_, i) => `https://g${i}.example`);
  for (const n of [0, 1, 30, 31, 89]) { const s = signs(n); assert.equal(serverOf(`${s.digits}123456`, all), all[n]); assert.equal(serverOf(`${s.letters}AB2CD`, all), all[n]); assert.equal(serverOf(`${s.letters}T${'0F'.repeat(35)}`, all), all[n]); }
  assert.equal(numberOf('123456'), -1); assert.equal(numberOf('ABCDE'), -1); assert.ok(all.includes(serverOf('new', all))); assert.ok(new Set(Array.from({ length: 200 }, () => serverOf('new', all))).size > 40);
});

test('two servers, one site: a room on the second, a laptop on the first, and a friend\'s phone finds it', { skip: !fs.existsSync('dist') && 'needs npm run build' }, async (t) => {
  const site = 'https://game.example', run = async (n) => { const s = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PUBLIC: '1', PORT: String(3941 + n), SERVER_NO: String(n), SITES: site, SHARED_KEY: 'test' }, stdio: ['ignore', 'pipe', 'inherit'] }); t.after(() => s.kill()); await new Promise((ok, no) => { s.stdout.once('data', ok); s.once('exit', no); }); };
  await Promise.all([run(0), run(1)]);
  const open = async (n, path, first, origin = site) => { const ws = new WebSocket(`ws://localhost:${3941 + n}${path}`, { origin }); const heard = []; ws.on('message', (m, bin) => { if (!bin) heard.push(JSON.parse(m)); }); await new Promise((ok, no) => { ws.on('open', ok); ws.on('error', no); }); t.after(() => ws.terminate()); ws.send(JSON.stringify(first)); return async (type) => { for (let i = 0; i < 200; i++) { const m = heard.find((h) => h.t === type); if (m) return m; await new Promise((r) => setTimeout(r, 10)); } assert.fail(`no ${type}: ${JSON.stringify(heard)}`); }; };
  const laptop = await (await open(0, '/ws', { t: 'host', players: 1 }))('room'); assert.equal(numberOf(laptop.room), 0);
  const socket = await open(1, '/race', { t: 'enter', room: 'new', name: 'Ann' }), room = await socket('room'); assert.equal(numberOf(room.code), 1); assert.equal(room.code.length, 8);
  const speaking = new WebSocket('ws://localhost:3942/race', { origin: site }); await new Promise((r) => speaking.on('open', r)); t.after(() => speaking.terminate()); speaking.send(JSON.stringify({ t: 'enter', room: room.code, name: 'Bob' })); speaking.send(JSON.stringify({ t: 'wheel', how: null, code: laptop.room })); await new Promise((r) => setTimeout(r, 80));
  const ask = await fetch(`http://localhost:3942/api/room?code=${room.code}`, { headers: { origin: site } }), { seats } = await ask.json(); assert.equal(ask.headers.get('access-control-allow-origin'), site);
  assert.equal(seats.length, 1); assert.equal(numberOf(seats[0].phone), 0); assert.ok(!seats[0].phone.includes(laptop.room));
  assert.equal((await (await open(0, '/ws', { t: 'phone', room: seats[0].phone }))('seat')).seat, 0);
  const link = await (await fetch(`http://localhost:3941/api/join?room=${laptop.room}`, { headers: { origin: site } })).json(); assert.equal(link.links[0].link, `${site}/play?room=${laptop.room}`);
  assert.equal((await fetch('http://localhost:3941/play', { headers: { origin: 'https://evil.example' } })).headers.get('access-control-allow-origin'), null); await assert.rejects(open(0, '/race', {}, 'https://evil.example'));
});
