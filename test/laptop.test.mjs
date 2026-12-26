// The laptop's side of both connections, against the real server code: kit/host.js for its phone, src/net/room.js for its room.
import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import WebSocket from 'ws';
import { createHub } from '../kit/hub.mjs';
import { createRaceHub } from '../net/race-hub.mjs';

// A pretend browser around them.
const hub = createHub({ online: true }), races = createRaceHub({ online: true }), server = http.createServer(), kept = {}, lines = [], every = globalThis.setInterval;
server.on('upgrade', (q, s, h) => (q.url === '/ws' ? hub : races).upgrade(q, s, h));
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const host = `127.0.0.1:${server.address().port}`, define = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
define('setInterval', (...a) => every(...a).unref());
define('location', { protocol: 'http:', host });
define('sessionStorage', { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; }, removeItem: (k) => { delete kept[k]; } });
define('WebSocket', class extends WebSocket { constructor(url) { super(url, { origin: `http://${host}` }); lines.push(this); } });
define('localStorage', sessionStorage);
const { PhoneHost } = await import('../kit/host.js'), { Room, lastRoom } = await import('../src/net/room.js');
test.after(() => { for (const l of lines) { l.onclose = null; l.terminate(); } hub.close(); races.close(); server.close(); });

/** Everything these events say, in order, and a way to wait for the next one. */
function listen(from, ...types) {
  const heard = [], waits = [];
  for (const type of types) from.addEventListener(type, (e) => { heard.push([type, e.detail]); waits.splice(0).forEach((f) => f()); });
  return async (type) => { for (;;) { const i = heard.findIndex(([t]) => t === type); if (i >= 0) return heard.splice(i, 1)[0][1]; await new Promise((r) => waits.push(r)); } };
}
async function phone(room, more) {
  const ws = new WebSocket(`ws://${host}/ws`, { origin: `http://${host}` }), next = listen({ addEventListener: (type, f) => ws.on('message', (d) => { const m = JSON.parse(d); if (m.t === type) f({ detail: m }); }) }, 'seat', 'out', 'full', 'buzz');
  lines.push(ws);
  await new Promise((r) => ws.on('open', r));
  ws.send(JSON.stringify({ t: 'phone', room, ...more }));
  return { ws, next, steer: (n, x) => ws.send(JSON.stringify({ t: 'in', n, x, b: 1, k: 0 })) };
}
const until = async (f) => { for (let i = 0; !f(); i++) { assert.ok(i < 300, `never: ${f}`); await new Promise((r) => setTimeout(r, 10)); } };

test('a laptop hears its phone, sends it away, and hears the next one', async () => {
  const game = new PhoneHost({ players: 1 }), next = listen(game, 'room', 'join', 'leave'), { room } = await next('room');
  const a = await phone(room); await a.next('seat'); assert.equal((await next('join')).back, false);
  a.steer(1, 0.5); await until(() => game.input(0)?.x === 0.5); assert.equal(game.input(0).buttons, 1);
  game.free(0); assert.equal((await a.next('out')).why, 'freed'); assert.deepEqual(await next('leave'), { seat: 0, bye: true }); assert.equal(game.input(0), null);
  const b = await phone(room); await b.next('seat'); await next('join');
  await new Promise((r) => setTimeout(r, 100)); assert.equal(game.seats.size, 1, 'sending the first phone away must not touch the second');
  b.steer(1, -1); await until(() => game.input(0)?.x === -1);
  const c = await phone(room, { take: true }); await c.next('seat'); assert.equal((await b.next('out')).why, 'taken'); await next('leave'); await next('join');
  c.ws.send(JSON.stringify({ t: 'bye' })); assert.equal((await next('leave')).bye, true);
});
test('a phone that only loses its line leaves without a goodbye, and a laptop that loses its own keeps its code', async () => {
  delete kept['tilt-room'];
  const game = new PhoneHost({ players: 1 }), next = listen(game, 'room', 'join', 'leave'), { room } = await next('room');
  const a = await phone(room); await a.next('seat'); await next('join');
  a.ws.close(); assert.deepEqual(await next('leave'), { seat: 0, bye: false });
  game.ws.close(); assert.equal((await next('room')).room, room);
});
test('a laptop keeps its seat in the room when its line drops, and hears why it is turned away', async () => {
  const mine = new Room({ name: 'Ann', car: 'roadster', where: 'new' }), next = listen(mine, 'state', 'line', 'end');
  await next('state'); await next('line'); const { you, code } = mine.state;
  mine.say({ t: 'wheel', how: 'keys' }); await until(() => mine.me.wheel === 'keys'); assert.equal(mine.leads, true);
  mine.ws.close(); assert.equal((await next('line')).up, false); assert.equal((await next('line')).up, true);
  await until(() => mine.me?.here); assert.deepEqual([mine.state.you, mine.state.code, mine.me.wheel, mine.state.seats.filter((s) => !s.bot).length], [you, code, 'keys', 1]);
  await until(() => mine.delay !== null); assert.ok(Math.abs(mine.now() - performance.now()) < 100, 'one clock for everybody');
  mine.leave();
  const lost = new Room({ name: 'Bob', car: 'scoop', where: '123456' }); assert.equal((await listen(lost, 'end')('end')).why, 'room');
});
test('a phone that is connected but says nothing is noticed, and so is its return', async () => {
  delete kept['tilt-room'];
  const game = new PhoneHost({ players: 1 }), next = listen(game, 'room', 'join', 'quiet', 'back'), { room } = await next('room'), a = await phone(room); await a.next('seat'); await next('join');
  assert.equal((await next('quiet')).seat, 0); assert.equal(game.seats.size, 1);
  const talk = every(() => a.steer(++a.n, 0), 50); a.n = 0; assert.equal((await next('back')).seat, 0); clearInterval(talk);
});
test('back in a race after the internet went: same seat, and how far everybody had come', async () => {
  const mine = new Room({ name: 'Ann', car: 'roadster', where: 'new' });
  await until(() => mine.me); mine.say({ t: 'wheel', how: 'keys' }); mine.say({ t: 'go' }); await until(() => mine.state.phase === 'loading'); mine.say({ t: 'loaded' }); await until(() => mine.state.phase === 'racing');
  mine.send([{ id: mine.state.you, x: 1, y: 0, z: 2, heading: 0, vx: 0, vz: 0, yaw: 0, slip: 0, steer: 0, lap: 2, mark: 345 }]); await new Promise((r) => setTimeout(r, 120));
  const { you, code } = mine.state; mine.ws.onclose = null; mine.ws.terminate(); delete kept['tilt-race-room']; // the whole tab is gone
  assert.equal(lastRoom.get().room, code);
  const again = new Room({ name: 'Ann', car: 'roadster', where: code, back: true }); await until(() => again.state);
  assert.deepEqual([again.state.you, again.state.phase, again.me.racing, again.far[you]], [you, 'racing', true, [2, 345]]);
  again.leave(); assert.equal(lastRoom.get(), null);
});
