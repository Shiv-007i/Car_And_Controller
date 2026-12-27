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
    ws.on('message', (d, binary) => { if (binary) return p.cars.push(...unpack(d)); const m = JSON.parse(d); if (m.t === 'room') p.state = m; else if (m.t === 'in') p.key = m.key; else if (m.t === 'no') p.no = m.why; else if (m.t === 'time') p.time = m; else if (m.t === 'item') (p.items ??= []).push(m); });
    ws.on('close', (c) => { p.closed = c; });
    await new Promise((ok, no) => { ws.on('open', ok); ws.on('error', no); });
    if (hello) { p.say({ t: 'enter', ...hello }); await p.when(() => p.state || p.no || p.closed, 'an answer'); }
    return p;
  };
  try { await use(player, hub); } finally { hub.close(); server.close(); }
}
const wheel = async (...all) => { for (const p of all) { p.say({ t: 'wheel', how: 'keys' }); p.say({ t: 'ready', on: true }); } await all[0].when(() => all.every((p) => all[0].state.seats.find((s) => s.id === p.state.you)?.ready), 'everyone ready'); };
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
  a.say({ t: 'set', bots: 1, laps: 1 }); b.say({ t: 'go' }); a.say({ t: 'go' }); await wait(30); assert.equal(a.state.phase, 'lobby'); // nobody has a wheel yet
  await wheel(a, b); b.say({ t: 'go' }); await wait(30); assert.equal(a.state.phase, 'lobby'); a.say({ t: 'go' });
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
test('finishing times are kept and the race ends when all people are home', () => serve({ leadMs: -40_000 }, async (player) => {
  const a = await player({ room: 'new', name: 'A' }), b = await player({ room: a.state.code, name: 'B' });
  a.say({ t: 'set', bots: 1, laps: 1 }); await b.when(() => b.state.laps === 1, 'one lap'); await wheel(a, b); a.say({ t: 'go' });
  await a.when(() => a.state.phase === 'loading', 'loading'); a.say({ t: 'loaded' }); b.say({ t: 'loaded' });
  await a.when(() => a.state.phase === 'racing', 'the race');
  b.say({ t: 'done', id: b.state.you, time: 41.25, best: 41.25 }); await wait(30); assert.equal(a.state.results.length, 0); // nobody saw that car drive
  for (const p of [a, b]) p.ws.send(pack([spot(p.state.you, { lap: 1 })])); await wait(30);
  b.say({ t: 'done', id: b.state.you, time: 'x', best: 5 }); await wait(30); assert.equal(a.state.results.length, 0);
  b.say({ t: 'done', id: b.state.you, time: 41.25, best: 41.25 }); await a.when(() => a.state.results.length === 1, 'B home');
  b.say({ t: 'done', id: b.state.you, time: 38 }); a.say({ t: 'done', id: a.state.you, time: 40.5, best: 40.5 });
  await a.when(() => a.state.phase === 'results', 'the results');
  assert.deepEqual(a.state.results.map((r) => [r.name, r.time]).slice(0, 2), [['A', 40.5], ['B', 41.25]]);
  assert.equal(a.state.results[2].time, null); // the computer was still on its way
  assert.deepEqual(a.state.results.map((r) => r.won), [10, 8, 6]); assert.equal(a.state.seats.find((s) => s.name === 'B').points, 8);
  b.say({ t: 'again' }); await wait(30); assert.equal(a.state.phase, 'results'); a.say({ t: 'again' });
  await b.when(() => b.state.phase === 'lobby', 'the lobby'); assert.ok(b.state.seats.every((s) => s.bot || (!s.ready && s.wheel === 'keys'))); assert.equal(b.state.seats.find((s) => s.name === 'A').points, 10);
}));
test('the maker of a room stays its host, cannot be thrown out, and whoever is thrown out cannot come back', () => serve({}, async (player, hub) => {
  const a = await player({ room: 'new', name: 'A' }), old = a.state.code, b = await player({ room: old, name: 'B' }), c = await player({ room: old, name: 'C' }), at = a.state.you, id = (p, n) => p.state.seats.find((s) => s.name === n)?.id;
  a.ws.terminate(); await b.when(() => b.state.leader === b.state.you, 'B looks after the room'); b.say({ t: 'kick', id: at }); await wait(40); assert.equal(id(b, 'A'), at);
  const back = await player({ room: old, name: 'A', key: a.key }); await back.when(() => back.state.leader === at, 'the maker is host again');
  c.ws.terminate(); await back.when(() => !back.state.seats.find((s) => s.name === 'C').here, 'C away'); back.say({ t: 'kick', id: b.state.you }); await b.when(() => b.no === 'kicked', 'the door'); await back.when(() => back.state.code !== old, 'a new number');
  assert.equal((await player({ room: old, name: 'B', key: b.key })).no, 'room'); const c2 = await player({ room: old, name: 'C', key: c.key }); assert.equal(c2.state.code, back.state.code); assert.equal(hub.rooms.size, 1); // C lost the line meanwhile, and still finds home
}));
test('a new name replaces the old one: no second car of the same player stays behind', () => serve({ keepMs: 60 }, async (player) => {
  const a = await player({ room: 'new', name: 'A' }), code = a.state.code, b = await player({ room: code, name: 'Old', car: 'scoop' }), seat = b.state.you, people = () => a.state.seats.filter((s) => !s.bot).map((s) => s.name).sort();
  b.ws.terminate(); await a.when(() => !a.state.seats.find((s) => s.id === seat).here, 'B away');
  const again = await player({ room: code, name: 'New', key: b.key, soft: true }); assert.equal(again.state.you, seat); await a.when(() => people().join() === 'A,New', 'the new name');
  const tab = await player({ room: code, name: 'Other tab', key: again.key, soft: true }); assert.notEqual(tab.state.you, seat); assert.equal(again.closed, undefined); // somebody sits there: a second tab gets its own seat
  tab.ws.terminate(); await wait(1200); assert.deepEqual(people(), ['A', 'New']); // and an empty seat does not stay in the room
  a.ws.terminate(); await wait(1300); const maker = await player({ room: code, name: 'A2', key: a.key }); await maker.when(() => maker.state.leader === maker.state.you, 'the maker is host again, even from a new seat');
}));
test('nobody wins by saying so: too early, laps nobody can have driven yet, or a time the clock does not know', () => serve({ leadMs: -40_000 }, async (player) => {
  const a = await player({ room: 'new', name: 'A' }), b = await player({ room: a.state.code, name: 'B' }); a.say({ t: 'set', bots: 0, laps: 2 }); await b.when(() => b.state.laps === 2, 'two laps'); await wheel(a, b); a.say({ t: 'go' });
  await a.when(() => a.state.phase === 'loading', 'loading'); a.say({ t: 'loaded' }); b.say({ t: 'loaded' }); await a.when(() => a.state.phase === 'racing', 'the race');
  a.ws.send(pack([spot(a.state.you, { lap: 9 })])); await wait(40); assert.ok(!b.cars.some((c) => c.id === a.state.you), 'a car in lap nine after half a minute'); a.say({ t: 'done', id: a.state.you, time: 41, best: 20 }); await wait(30); assert.equal(b.state.results.length, 0);
}));
test('a time that is too good is put right by the clock of the server', () => serve({ leadMs: -40_000 }, async (player) => {
  const a = await player({ room: 'new', name: 'A' }); a.say({ t: 'set', bots: 1, laps: 1 }); await a.when(() => a.state.laps === 1, 'one lap'); await wheel(a); a.say({ t: 'go' }); await a.when(() => a.state.phase === 'loading', 'loading'); a.say({ t: 'loaded' }); await a.when(() => a.state.phase === 'racing', 'the race');
  a.ws.send(pack([spot(a.state.you, { lap: 1 })])); await wait(30); a.say({ t: 'done', id: a.state.you, time: 5, best: 0.001 }); await a.when(() => a.state.results.length, 'home'); assert.ok(a.state.results[0].time > 38); assert.equal(a.state.results[0].best, null);
}));
test('two cars at one box both get something, and an empty box gives nothing', () => serve({ leadMs: 10 }, async (player) => {
  const a = await player({ room: 'new', name: 'A' }), b = await player({ room: a.state.code, name: 'B' }); await wheel(a, b); a.say({ t: 'go' }); await a.when(() => a.state.phase === 'loading', 'loading'); a.say({ t: 'loaded' }); b.say({ t: 'loaded' }); await a.when(() => a.state.phase === 'racing', 'the race'); await wait(40);
  for (const p of [a, b]) { p.say({ t: 'item', do: 'box', id: p.state.you, n: 2 }); p.say({ t: 'item', do: 'use', id: p.state.you, kind: 'jam', mark: 1, lane: 0 }); } await a.when(() => a.items?.length === 4, 'both');
  await wait(1250); a.say({ t: 'item', do: 'box', id: a.state.you, n: 2 }); a.say({ t: 'item', do: 'use', id: a.state.you, kind: 'jam', mark: 1, lane: 0 }); await wait(40); assert.equal(a.items.length, 4);
}));
test('a lost player keeps the seat for a while, and someone else takes over the computers', () => serve({}, async (player) => {
  const a = await player({ room: 'new', name: 'A' }), b = await player({ room: a.state.code, name: 'B' });
  const seat = a.state.you; a.ws.terminate();
  await b.when(() => b.state.leader === b.state.you, 'B leading'); assert.equal(b.state.seats.find((s) => s.id === seat).here, false);
  const back = await player({ room: b.state.code, key: a.key, name: 'A' });
  assert.equal(back.state.you, seat); assert.equal(back.state.leader, seat); // it is still their room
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
  for (const m of ['x', 'null', '[]', '{"t":"constructor"}', '{"t":"__proto__"}', '{"t":"set","laps":"many"}', '{"t":"car","car":{}}', '{"t":"done","id":"a"}', '{"t":"enter"}', '{"t":"kick","id":"__proto__"}', '{"t":"kick","id":"length"}', '{"t":"kick","id":0}', '{"t":"wheel","how":"__proto__","code":7}', '{"t":"item","do":"use","id":"__proto__"}']) a.ws.send(m);
  a.ws.send(pack([spot(200)])); a.say({ t: 'name', name: 'Still here' });
  await a.when(() => a.state.seats.find((s) => s.id === a.state.you).name === 'Still here', 'the new name');
  assert.ok(!('goneAt' in Array.prototype) && a.closed === undefined);
  const g = await player(null); for (let i = 0; i < 5; i++) g.say({ t: 'enter', room: '111111' }); await g.when(() => g.closed === 4003, 'the door closing');
  const f = await player(null); for (let i = 0; i < 200; i++) f.say({ t: 'time', c: 1 }); await f.when(() => f.closed, 'the flood stopped');
  assert.equal(hub.rooms.size, 1);
}));
test('someone arriving during a race never leads it, and never waits for a race everybody left', () => serve({ graceMs: 0 }, async (player) => {
  const a = await player({ room: 'new', name: 'A' }), b = await player({ room: a.state.code, name: 'B' });
  await wheel(a, b); a.say({ t: 'go' }); await b.when(() => b.state.phase === 'loading', 'loading');
  a.say({ t: 'loaded' }); b.say({ t: 'loaded' }); await b.when(() => b.state.phase === 'racing', 'racing');
  a.ws.close(); await b.when(() => b.state.leader === b.state.you, 'B leading');
  const c = await player({ room: b.state.code, name: 'C' });
  assert.equal(c.state.phase, 'racing'); assert.equal(c.state.leader, b.state.you);
  b.ws.close(); c.ws.close(); await wait(40);
  const d = await player({ room: b.state.code, name: 'D' });
  assert.equal(d.state.phase, 'lobby'); assert.equal(d.state.leader, d.state.you); assert.equal(d.state.seats.filter((s) => !s.bot && s.here).length, 1);
}));
test('the host waits for every phone, and one code finds every laptop', () => serve({ maxWrong: 3 }, async (player, hub) => {
  const req = { headers: {}, socket: { remoteAddress: '9.9.9.9' } }, a = await player({ room: 'new', name: 'A' }), b = await player({ room: a.state.code, name: 'B' }), seat = (p, name) => p.state.seats.find((s) => s.name === name);
  a.say({ t: 'wheel', how: 'phone', code: 'ABCDE' }); b.say({ t: 'wheel', how: null, code: 'FGHJK' }); b.say({ t: 'ready', on: true });
  await b.when(() => seat(b, 'A').wheel === 'phone', "A's phone"); await wait(30);
  assert.equal(seat(b, 'B').ready, false); // no wheel, not ready
  assert.ok(!JSON.stringify(b.state).includes('ABCDE')); // where a phone finds a laptop is nobody else's business
  assert.deepEqual(hub.laptops(a.state.code, req), [{ name: 'B', car: seat(b, 'B').car, phone: 'FGHJK', taken: false }, { name: 'A', car: seat(b, 'A').car, taken: true }]); // A has a phone already: that code stays on A's own screen
  a.say({ t: 'go' }); await wait(30); assert.equal(a.state.phase, 'lobby');
  b.say({ t: 'wheel', how: 'phone', code: 'FGHJK' }); b.say({ t: 'ready', on: true }); await a.when(() => seat(a, 'B').ready, 'B ready');
  b.say({ t: 'wheel', how: null }); await a.when(() => !seat(a, 'B').ready, 'a lost phone to undo Ready');
  const open = await player({ room: 'quick' }); assert.equal(hub.laptops(open.state.code, req), null); // never for strangers
  hub.laptops('111111', req); hub.laptops('111111', req); assert.equal(hub.laptops('111111', req), undefined);
  b.say({ t: 'kick', id: a.state.you }); await wait(30); assert.ok(!a.no); // only the host removes people
  a.say({ t: 'kick', id: b.state.you }); await b.when(() => b.no === 'kicked', 'the door'); await a.when(() => !seat(a, 'B'), 'B gone');
  a.say({ t: 'go' }); await a.when(() => a.state.phase === 'loading', 'a start without B');
}));
test('what is thrown reaches everybody once, with a number and a time', () => serve({}, async (player) => {
  const a = await player({ room: 'new', name: 'A' }), b = await player({ room: a.state.code, name: 'B' });
  await wheel(a, b); a.say({ t: 'item', do: 'use', id: a.state.you, kind: 'jam', mark: 1, lane: 0 }); a.say({ t: 'go' });
  await a.when(() => a.state.phase === 'loading', 'loading'); a.say({ t: 'loaded' }); b.say({ t: 'loaded' }); await b.when(() => b.state.phase === 'racing' && a.state.phase === 'racing', 'the race');
  const me = a.state.you, bot = a.state.seats.find((s) => s.bot).id;
  await wait(80); // the lights
  a.say({ t: 'item', do: 'use', id: me, kind: 'marble', mark: 1, lane: 0 }); // never picked anything up
  a.say({ t: 'item', do: 'box', id: me, n: 2 }); a.say({ t: 'item', do: 'use', id: me, kind: 'marble', mark: 40.5, lane: -2, extra: 'x' });
  for (const bad of [{ kind: 'bomb' }, { kind: 'jam', mark: 'x' }, { kind: 'jam', lane: 1e9 }, { do: 'explode' }]) a.say({ t: 'item', do: 'use', id: me, mark: 1, lane: 1, ...bad });
  b.say({ t: 'item', do: 'hit', id: bot, n: 1 }); // the computers belong to the host
  a.say({ t: 'item', do: 'hit', id: bot, n: 1 }); b.say({ t: 'item', do: 'box', id: b.state.you, n: 3 });
  await b.when(() => b.items?.length >= 4, 'the news'); await wait(30);
  assert.deepEqual(b.items.map((m) => [m.do, m.id, m.n]), [['box', me, 2], ['use', me, 1], ['hit', bot, 1], ['box', b.state.you, 3]]);
  assert.ok(b.items[1].at > 0 && !('extra' in b.items[1])); assert.equal(a.items.length, 4);
}));
test('Quick race never says full: with every seat of a running race taken, the next stranger gets a new room', () => serve({}, async (player, hub) => {
  const three = []; for (const name of ['A', 'B', 'C']) three.push(await player({ room: 'quick', name }));
  for (const p of three) p.say({ t: 'ready', on: true });
  await three[0].when(() => three[0].state.phase === 'loading', 'the race'); assert.equal(three[0].state.seats.length, 8);
  const d = await player({ room: 'quick', name: 'D' }); assert.equal(d.no, null); assert.notEqual(d.state.code, three[0].state.code); assert.equal(hub.rooms.size, 2);
  const e = await player({ room: 'quick', name: 'E' }); assert.equal(e.state.code, d.state.code); // and the one after that joins there
}));
test('a race waits for a driver who lost the line for a moment, also when somebody else is watching', () => serve({ graceMs: 400, keepMs: 2000 }, async (player) => {
  const a = await player({ room: 'new', name: 'A' }); a.say({ t: 'wheel', how: 'keys' }); a.say({ t: 'go' }); await a.when(() => a.state.phase === 'loading', 'loading'); a.say({ t: 'loaded' }); await a.when(() => a.state.phase === 'racing', 'racing');
  const { code, you } = a.state, { key } = a, b = await player({ room: code, name: 'B' });
  a.ws.terminate(); await b.when(() => !b.state.seats.find((s) => s.id === you).here, 'A gone'); await wait(80); assert.equal(b.state.phase, 'racing');
  const back = await player({ room: code, key, name: 'A' }); assert.deepEqual([back.state.you, back.state.phase, back.state.leader], [you, 'racing', you]); // and drives the computers again, not the one who watches
  back.ws.terminate(); await b.when(() => b.state.phase !== 'racing', 'the end of a race without drivers');
}));
test('who left or was removed during a race cannot take the seat back, and a race cannot last for ever', () => serve({ lapMs: 150 }, async (player) => {
  const a = await player({ room: 'new', name: 'A' }), b = await player({ room: a.state.code, name: 'B' }); await wheel(a, b); a.say({ t: 'set', laps: 1 }); a.say({ t: 'go' }); await a.when(() => a.state.phase === 'loading', 'loading'); a.say({ t: 'loaded' }); b.say({ t: 'loaded' }); await b.when(() => b.state.phase === 'racing', 'racing');
  const { you } = b.state; b.say({ t: 'leave' }); await wait(30); const again = await player({ room: a.state.code, key: b.key, name: 'B' }); assert.notEqual(again.state?.you, you);
  await a.when(() => a.state.phase === 'results', 'the results although nobody got home');
}));
