import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import https from 'node:https';
import test from 'node:test';

const get = (port, path) => new Promise((ok, no) => https.get({ host: '127.0.0.1', port, path, rejectUnauthorized: false }, (r) => { let b = ''; r.on('data', (d) => { b += d; }); r.on('end', () => ok({ code: r.statusCode, body: b })); }).on('error', no));

test('developer mode serves the phone page but never private files', async () => {
  const child = spawn(process.execPath, ['server/index.mjs', '--dev'], { env: { ...process.env, PORT: '3911', PHONE_PORT: '3912' } });
  try {
    await new Promise((ok, no) => { child.stdout.on('data', (d) => String(d).includes('Game') && ok()); child.on('exit', () => no(new Error('server stopped'))); });
    assert.equal((await get(3912, '/play')).code, 200);
    for (const path of ['/.certs/cert.json', '/%2ecerts/cert.json', '/src/../.certs/cert.json', '/src/%2e%2e/.certs/cert.json', '/src/..%2f.certs/cert.json', '/src/..%5c.certs/cert.json', '//.certs/cert.json', '/.certs/cert.json?raw', '/.certs/cert.json?import&raw', '/.git/config', `/@fs/${process.cwd().replaceAll('\\', '/')}/.certs/cert.json`]) {
      const { code, body } = await get(3912, path);
      assert.ok(!body.includes('PRIVATE KEY') && !body.includes('[core]'), `${path} leaked (${code})`);
    }
  } finally { child.kill(); }
});
