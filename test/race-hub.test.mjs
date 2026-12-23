import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import WebSocket from 'ws';
import { createRaceHub } from '../net/race-hub.mjs';
import { pack, unpack } from '../src/net/wire.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function serve(options, use) {
  const hub = createRaceHub({ tick: 10, leadMs: 60, loadMs: 400, ...options }), server = http.createServer();
  server.on('upgrade', (q, s, h) => hub.upgrade(q, s, h));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const where = `127.0.0.1:${server.address().port}`;
  const player = async (hello, origin = `http://${where}`) => {
    const ws = new WebSocket(`ws://${where}/race`, { origin }), p = { ws, cars: [], no: null };
    p.say = (m) => ws.send(JSON.stringify(m));
    p.when = async (check, what = 'something') => { for (let i = 0; i < 300; i++) { if (check()) return; await wait(5); } assert.fail(`never saw ${what}: ${JSON.stringify(p.state)?.slice(0, 400)}`); };
    ws.on('message', (d, binary) => { if (binary) return p.cars.push(...unpack(d)); const m = JSON.parse(d); if (m.t === 'room') p.state = m; else if (m.t === 'in') p.key = m.key; else if (m.t === 'no') p.no = m.why; else if (m.t === 'time') p.time = m; });
    ws.on('close', (c) => { p.closed = c; });
    await new Promise((ok, no) => { ws.on('open', ok); ws.on('error', no); });
    if (hello) { p.say({ t: 'enter', ...hello }); await p.when(() => p.state || p.no || p.closed, 'an answer'); }
    return p;
  };
  try { await use(player, hub); } finally { hub.close(); server.close(); }
}
const spot = (id, more = {}) => ({ id, time: 5, x: 1, y: 0, z: 2, heading: 1, vx: 10, vz: 0, yaw: 0, slip: 0, steer: 0, lap: 1, mark: 50, grounded: true, ...more });

test('a car survives the trip through 26 bytes', () => {
  const car = { id: 7, time: 123456789, x: -401.25, y: 13.5, z: 288.025, heading: -3.1, vx: -69.5, vz: 12.25, yaw: -2.4, slip: 0.72, steer: -1, lap: 3, mark: 1999, grounded: true, sliding: true, boost: 1, braking: false };
  const [back] = unpack(pack([car]));
  for (const k in car) assert.ok(typeof car[k] === 'number' ? Math.abs(back[k] - car[k]) < 0.06 : back[k] === car[k], `${k}: ${back[k]}`);
  assert.equal(pack([car, car]).byteLength, 52);
});
test('friends meet by room number, get different cars, and computers fill the rest', () => serve({}, async (player) => {
  await assert.rejects(player({ room: 'new' }, 'http://evil.example'));
  const a = await player({ room: 'new', name: '  Ana\u0000 \n Maria the very long name ', car: 'comet' });
  assert.match(a.state.code, /^\d{6}$/);
  assert.equal(a.state.seats.find((s) => s.id === a.state.you).name, 'Ana Maria the');
  const b = await player({ room: a.state.code, name: '<b>Bo</b>', car: 'comet' });
  await a.when(() => a.state.seats.filter((s) => !s.bot).length === 2, 'the second player');
  assert.equal(new Set(a.state.seats.map((s) => s.car)).size, a.state.seats.length);
  assert.equal(a.state.leader, a.state.you); assert.notEqual(b.state.you, a.state.you);
  assert.equal(a.state.seats.filter((s) => s.bot).length, 3);
  b.say({ t: 'set', bots: 0, map: 'beach' }); a.say({ t: 'set', bots: 7, laps: 99, map: 'winter' }); a.say({ t: 'set', map: 'nowhere' }); // only the leader decides
  await b.when(() => b.state.map === 'winter' && b.state.seats.length === 8 && b.state.laps === 9, 'the settings');
  const c = await player({ room: a.state.code, name: 'Cy', car: 'comet' });
  assert.equal(c.state.seats.filter((s) => s.bot).length, 5); assert.equal(c.state.seats.length, 8);
  assert.equal((await player({ room: '000000' })).no, 'room');
}));
test('eight people fit, the ninth does not', () => serve({}, async (player) => {
  const first = await player({ room: 'new' }), rest = [];
  for (let i = 0; i < 7; i++) rest.push(await player({ room: first.state.code, name: `P${i}` }));
  await first.when(() => first.state.seats.filter((s) => !s.bot).length === 8, 'eight people');
  assert.equal(new Set(first.state.seats.map((s) => s.car)).size, 8);
  assert.equal((await player({ room: first.state.code })).no, 'full');
}));
test('a whole race: load, start together, see each other, finish in order, go again', () => serve({}, async (player) => {
  const a = await player({ room: 'new', name: 'A' }), b = await player({ room: a.state.code, name: 'B' });
  a.say({ t: 'set', bots: 1, laps: 1 }); b.say({ t: 'go' }); a.say({ t: 'go' });
  await b.when(() => b.state.phase === 'loading', 'loading');
  a.say({ t: 'loaded' }); await wait(30); assert.equal(a.state.phase, 'loading'); b.say({ t: 'loaded' });
  await a.when(() => a.state.phase === 'racing', 'the race');
  await b.when(() => b.state.phase === 'racing', 'the race'); assert.equal(a.state.startAt, b.state.startAt);
  const bot = a.state.seats.find((s) => s.bot).id;
  a.ws.send(pack([spot(a.state.you), spot(bot, { x: 9 }), spot(b.state.you, { x: 99 })])); // may speak for its own car and the computer's, not for B's
  b.ws.send(pack([spot(b.state.you, { x: 5 }), spot(bot, { x: 77 })])); b.ws.send(Buffer.from([1, 2, 3])); b.ws.send(Buffer.alloc(26 * 9));
  await a.when(() => a.cars.length, "B's car"); await b.when(() => b.cars.length >= 2, "A's cars");
  assert.deepEqual([...new Set(a.cars.map((c) => `${c.id}:${c.x}`))], [`${b.state.you}:5`]);
  assert.deepEqual([...new Set(b.cars.map((c) => `${c.id}:${c.x}`))].sort(), [`${a.state.you}:1`, `${bot}:9`].sort());
  a.say({ t: 'done', id: a.state.you, time: 20 }); // nobody is that quick
  b.say({ t: 'done', id: a.state.you, time: 20 });
  await wait(50); assert.equal(a.state.results.length, 0);
  a.say({ t: 'time', c: 1 }); await a.when(() => a.time, 'the clock'); assert.equal(a.time.c, 1);
}));
test('finishing times are kept and the race ends when all people are home', () => serve({ leadMs: -20_000 }, async (player) => {
  const a = await player({ room: 'new', name: 'A' }), b = await player({ room: a.state.code, name: 'B' });
  a.say({ t: 'set', bots: 1, laps: 1 }); await b.when(() => b.state.laps === 1, 'one lap'); a.say({ t: 'ready', on: true }); b.say({ t: 'ready', on: true });
  await a.when(() => a.state.phase === 'loading', 'loading'); a.say({ t: 'loaded' }); b.say({ t: 'loaded' });
  await a.when(() => a.state.phase === 'racing', 'the race');
  b.say({ t: 'done', id: b.state.you, time: 21.25, best: 21.25 }); await a.when(() => a.state.results.length === 1, 'B home');
  b.say({ t: 'done', id: b.state.you, time: 18 }); a.say({ t: 'done', id: a.state.you, time: 20.5, best: 20.5 });
  await a.when(() => a.state.phase === 'results', 'the results');
  assert.deepEqual(a.state.results.map((r) => [r.name, r.time]).slice(0, 2), [['A', 20.5], ['B', 21.25]]);
  assert.equal(a.state.results[2].time, null); // the computer was still on its way
  b.say({ t: 'again' }); await wait(30); assert.equal(a.state.phase, 'results'); a.say({ t: 'again' });
  await b.when(() => b.state.phase === 'lobby', 'the lobby'); assert.ok(b.state.seats.every((s) => s.bot || !s.ready));
}));
test('a lost player keeps the seat for a while, and someone else takes over the computers', () => serve({}, async (player) => {
  const a = await player({ room: 'new', name: 'A' }), b = await player({ room: a.state.code, name: 'B' });
  const seat = a.state.you; a.ws.terminate();
  await b.when(() => b.state.leader === b.state.you, 'B leading'); assert.equal(b.state.seats.find((s) => s.id === seat).here, false);
  const back = await player({ room: b.state.code, key: a.key, name: 'A' });
  assert.equal(back.state.you, seat); assert.equal(back.state.leader, b.state.you);
  back.say({ t: 'leave' }); await b.when(() => !b.state.seats.some((s) => s.id === seat && !s.bot), 'A gone');
}));
test('quick race puts strangers together, never into private rooms, and starts by itself', () => serve({ autoMs: 50 }, async (player) => {
  const secret = await player({ room: 'new' }), a = await player({ room: 'quick' }), b = await player({ room: 'quick' });
  assert.equal(a.state.code, b.state.code); assert.notEqual(a.state.code, secret.state.code); assert.ok(b.state.autoAt > 0);
  await a.when(() => a.state.phase !== 'lobby', 'an automatic start');
  const late = await player({ room: 'quick' }); assert.equal(late.state.code, a.state.code); assert.equal(late.state.seats.find((s) => s.id === late.state.you).racing, false);
}));
test('nonsense, guessing and flooding do no harm', () => serve({ maxWrong: 3 }, async (player, hub) => {
  const a = await player({ room: 'new' });
  for (const m of ['x', 'null', '[]', '{"t":"constructor"}', '{"t":"__proto__"}', '{"t":"set","laps":"many"}', '{"t":"car","car":{}}', '{"t":"done","id":"a"}', '{"t":"enter"}']) a.ws.send(m);
  a.ws.send(pack([spot(200)])); a.say({ t: 'name', name: 'Still here' });
  await a.when(() => a.state.seats.find((s) => s.id === a.state.you).name === 'Still here', 'the new name');
  const g = await player(null); for (let i = 0; i < 5; i++) g.say({ t: 'enter', room: '111111' }); await g.when(() => g.closed === 4003, 'the door closing');
  const f = await player(null); for (let i = 0; i < 200; i++) f.say({ t: 'time', c: 1 }); await f.when(() => f.closed, 'the flood stopped');
  assert.equal(hub.rooms.size, 1);
}));
test('someone arriving during a race never leads it, and never waits for a race everybody left', () => serve({}, async (player) => {
  const a = await player({ room: 'new', name: 'A' }), b = await player({ room: a.state.code, name: 'B' });
  a.say({ t: 'go' }); await b.when(() => b.state.phase === 'loading', 'loading');
  a.say({ t: 'loaded' }); b.say({ t: 'loaded' }); await b.when(() => b.state.phase === 'racing', 'racing');
  a.ws.close(); await b.when(() => b.state.leader === b.state.you, 'B leading');
  const c = await player({ room: b.state.code, name: 'C' });
  assert.equal(c.state.phase, 'racing'); assert.equal(c.state.leader, b.state.you);
  b.ws.close(); c.ws.close(); await wait(40);
  const d = await player({ room: b.state.code, name: 'D' });
  assert.equal(d.state.phase, 'lobby'); assert.equal(d.state.leader, d.state.you); assert.equal(d.state.seats.filter((s) => !s.bot).length, 1);
}));
