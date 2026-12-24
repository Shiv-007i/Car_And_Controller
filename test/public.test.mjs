import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import test from 'node:test';

const PORT = 3921;
const get = (path, headers = {}) => new Promise((ok, no) => http.get({ host: '127.0.0.1', port: PORT, path, headers: { host: 'race.example', ...headers } }, (r) => { const b = []; r.on('data', (d) => b.push(d)); r.on('end', () => ok({ code: r.statusCode, headers: r.headers, size: Buffer.concat(b).length, body: Buffer.concat(b).toString() })); }).on('error', no));

test('as a public website: right links, small files, nothing private, and nonsense does not stop it', { skip: !fs.existsSync('dist') && 'needs npm run build' }, async (t) => {
  const server = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PUBLIC: '1', PORT: String(PORT), RENDER_EXTERNAL_URL: 'https://race.example' }, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => server.kill());
  await new Promise((ok, no) => { server.stdout.once('data', ok); server.once('exit', no); });
  for (const page of ['/', '/tracks', '/multiplayer', '/records', '/garage', '/how-to-play', '/race', '/play', '/play?room=ABCDE', '/share.jpg', '/maps/city.jpg', '/cars/comet.webp']) assert.equal((await get(page)).code, 200, page);
  assert.ok((await get('/')).body.includes('content="https://race.example/share.jpg"'));
  const tracks = (await get('/tracks')).body;
  assert.ok(tracks.includes('href="/tracks" aria-current="page"') && !tracks.includes('<!-- part:'), 'the shared parts are filled in');
  const join = JSON.parse((await get('/api/join?room=ABCDE')).body);
  assert.equal(join.online, true);
  assert.deepEqual(join.links.map((l) => l.link), ['https://race.example/play?room=ABCDE']); // never the server's inner address
  assert.equal(JSON.parse((await get('/api/join?room=%22%3E%3Cb%3E')).body).links[0].link, 'https://race.example/play');
  const script = (await get('/race')).body.match(/\/assets\/race-[^"]+\.js/)[0], whole = await get(script), small = await get(script, { 'accept-encoding': 'gzip' });
  assert.match(whole.headers['cache-control'], /immutable/);
  assert.ok(small.headers['content-encoding'] === 'gzip' && small.size < whole.size / 2);
  const film = fs.readdirSync('dist/assets').find((f) => f.endsWith('.webm')), piece = await get(`/assets/${film}`, { range: 'bytes=100-299' });
  assert.deepEqual([piece.code, piece.size, piece.headers['content-range']], [206, 200, `bytes 100-299/${fs.statSync(`dist/assets/${film}`).size}`]);
  assert.equal((await get(`/assets/${film}`, { range: 'bytes=999999999999-' })).code, 416); assert.equal((await get('/assets/none.webm')).code, 404);
  for (const path of ['/.certs/cert.json', '/..%2f..%2fpackage.json', '/..%5c..%5cpackage.json', '/server/index.mjs', '/kit/hub.mjs', '/.git/config', '/%zz']) assert.ok((await get(path)).code >= 400, path);
  for (const raw of ['GET // HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n', 'GET /ws HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n', 'nonsense\r\n\r\n', 'GET // HTTP/1.1\r\nHost: x\r\n\r\n']) {
    await new Promise((done) => { const s = net.connect(PORT, '127.0.0.1', () => { s.write(raw); setTimeout(() => s.destroy(), 150); }); s.on('close', done); s.on('error', done); });
  }
  assert.equal((await get('/')).code, 200);
});
