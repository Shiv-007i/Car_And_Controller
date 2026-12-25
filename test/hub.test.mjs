import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import WebSocket from 'ws';
import { addressOf, createHub } from '../kit/hub.mjs';

async function serve(options, use) {
  const hub = createHub(options), server = http.createServer();
  server.on('upgrade', (q, s, h) => hub.upgrade(q, s, h));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const where = `127.0.0.1:${server.address().port}`;
  const join = async (hello, { origin = `http://${where}`, headers } = {}) => {
    const ws = new WebSocket(`ws://${where}/ws`, { origin, headers });
    const inbox = [], waiting = [];
    ws.on('message', (m) => { inbox.push(JSON.parse(m)); waiting.splice(0).forEach((f) => f()); });
    ws.inbox = inbox;
    ws.until = async (t) => { for (;;) { const i = inbox.findIndex((m) => m.t === t); if (i >= 0) return inbox.splice(i, 1)[0]; await new Promise((r) => waiting.push(r)); } };
    ws.closed = new Promise((r) => ws.on('close', r));
    await new Promise((ok, no) => { ws.on('open', ok); ws.on('error', no); });
    ws.say = (m) => ws.send(JSON.stringify(m));
    if (hello) ws.say(hello);
    return ws;
  };
  try { await use(join, hub); } finally { hub.close(); server.close(); }
}

test('phones join, input reaches the game, and a returning phone gets its own seat back', () => serve({}, async (join) => {
  await assert.rejects(join({ t: 'host', players: 2 }, { origin: 'http://evil.example' }));
  const game = await join({ t: 'host', players: 2 });
  await game.until('room');
  const a = await join({ t: 'phone' }), seatA = await a.until('seat'); // at home one game needs no code
  const b = await join({ t: 'phone' }), seatB = await b.until('seat');
  assert.deepEqual([seatA.seat, seatB.seat], [0, 1]);
  await (await join({ t: 'phone' })).until('full');
  b.send('not json'); b.send('null');
  b.say({ t: 'in', n: 1, x: 0.5, b: 1, k: 0, seat: 0 }); // cannot pretend to be seat 0
  assert.equal((await game.until('in')).seat, 1);
  game.say({ t: 'buzz', to: 1, p: 30 });
  assert.equal((await b.until('buzz')).p, 30);
  a.close();
  assert.equal((await game.until('gone')).seat, 0);
  const again = await join({ t: 'phone', secret: seatA.secret });
  assert.equal((await again.until('seat')).seat, 0);
  // The same phone in a second tab replaces the first, without the game losing the seat.
  const twin = await join({ t: 'phone', secret: seatB.secret });
  assert.equal((await twin.until('seat')).seat, 1);
  assert.equal(await b.closed, 4001);
  twin.say({ t: 'in', n: 1, x: 0, b: 2, k: 0 });
  assert.equal((await game.until('in')).b, 2);
}));
test('online, games are separate: a phone reaches only the game whose code it has', () => serve({ online: true }, async (join) => {
  const one = await join({ t: 'host', players: 1 }), two = await join({ t: 'host', players: 1 });
  const codeOne = (await one.until('room')).room, codeTwo = (await two.until('room')).room;
  assert.match(codeOne, /^[A-Z2-9]{5}$/); assert.notEqual(codeOne, codeTwo);
  for (const room of [undefined, '', 'ZZZZZ', 42, { a: 1 }]) await (await join({ t: 'phone', room })).until('noroom');
  const phone = await join({ t: 'phone', room: codeTwo.toLowerCase() });
  await phone.until('seat');
  phone.say({ t: 'in', n: 1, x: 1, b: 1, k: 0 }); phone.say({ t: 'host', players: 4 }); phone.say({ t: 'gone' });
  await two.until('in');
  one.say({ t: 'buzz', to: 0, p: 9 }); one.say({ t: 'ping', to: 0, id: 'x' });
  two.say({ t: 'ping', to: 0, id: 'y' });
  assert.equal((await phone.until('ping')).id, 'y');
  assert.equal(one.inbox.length, 0, JSON.stringify(one.inbox));
  assert.deepEqual(two.inbox.filter((m) => m.t !== 'join'), []);
}));
test('a game keeps its code after a reload or a server restart, but nobody can steal it', async () => {
  let saved;
  await serve({ online: true }, async (join) => {
    const game = await join({ t: 'host', players: 1 }); saved = await game.until('room');
    const phone = await join({ t: 'phone', room: saved.room }); const { secret } = await phone.until('seat');
    const thief = await join({ t: 'host', players: 1, room: saved.room, key: 'f'.repeat(32) });
    assert.notEqual((await thief.until('room')).room, saved.room);
    game.close(); await phone.until('host');
    const reloaded = await join({ t: 'host', players: 1, room: saved.room, key: saved.key });
    assert.equal((await reloaded.until('room')).room, saved.room);
    assert.equal((await reloaded.until('join')).seat, 0);
    phone.close(); await reloaded.until('gone');
    const back = await join({ t: 'phone', room: saved.room, secret, direct: true }); await back.until('seat');
    const news = await reloaded.until('join'); assert.deepEqual([news.back, news.direct], [true, true]);
  });
  await serve({ online: true }, async (join) => {
    const game = await join({ t: 'host', players: 1, room: saved.room, key: saved.key });
    assert.equal((await game.until('room')).room, saved.room);
  });
});
test('guessing codes, flooding, and too many games or connections are all stopped', async () => {
  await serve({ online: true, maxRooms: 1, maxWrongCodes: 3, maxPerAddress: 6 }, async (join) => {
    const mine = { headers: { 'x-forwarded-for': '9.9.9.9, 10.0.0.1' } };
    const game = await join({ t: 'host', players: 1 }, mine); await game.until('room');
    await (await join({ t: 'host', players: 1 }, mine)).until('busy');
    const guesser = await join(null);
    for (let i = 0; i < 4; i++) guesser.say({ t: 'phone', room: 'AAAAA' });
    assert.equal(await guesser.closed, 4003);
    const loud = await join(null, mine);
    for (let i = 0; i < 400; i++) loud.say({ t: 'x' });
    assert.equal(await loud.closed, 1006);
    const big = await join(null, mine); big.on('error', () => {}); big.send('x'.repeat(9000));
    assert.equal(await big.closed, 1009);
    for (let i = 0; i < 4; i++) await join(null, mine);
    await assert.rejects(join(null, mine));
    await join(null, { headers: { 'x-forwarded-for': '8.8.8.8' } }); // someone else is unaffected
  });
});
test('one phone hands the wheel to the next: by letting go, by being sent away, or by being pushed out', () => serve({ online: true }, async (join) => {
  const game = await join({ t: 'host', players: 1 }), { room } = await game.until('room'), phone = (more) => join({ t: 'phone', room, ...more });
  const a = await phone(), { secret } = await a.until('seat'); await game.until('join');
  a.say({ t: 'bye' }); assert.deepEqual(await game.until('gone'), { t: 'gone', seat: 0, bye: true });
  const b = await phone(); await b.until('seat'); assert.equal((await game.until('join')).back, false);
  await (await phone({ secret })).until('full'); // letting go is final: the first phone has no claim any more
  a.say({ t: 'in', n: 1, x: 1, b: 1, k: 0 }); // and cannot steer
  const c = await phone({ take: true }); await c.until('seat'); assert.equal((await b.until('out')).why, 'taken'); await game.until('gone'); await game.until('join');
  b.say({ t: 'in', n: 1, x: 1, b: 1, k: 0 }); c.say({ t: 'in', n: 1, x: -1, b: 2, k: 0 }); assert.equal((await game.until('in')).x, -1);
  game.say({ t: 'free', seat: 0 }); assert.equal((await c.until('out')).why, 'freed'); await game.until('gone');
  game.say({ t: 'free', seat: 7 }); game.say({ t: 'free', seat: '__proto__' }); game.say({ t: 'free' });
  await (await phone()).until('seat'); await game.until('join'); assert.equal(game.inbox.length, 0, JSON.stringify(game.inbox));
}));
test('a visitor is known by the address the hosting company gives, whatever else they claim', () => {
  const from = (headers) => ({ headers, socket: { remoteAddress: '10.0.0.1' } });
  assert.equal(addressOf(from({ 'cf-connecting-ip': '8.8.8.8', 'x-forwarded-for': 'made-up, 8.8.8.8' }), true), '8.8.8.8');
  assert.equal(addressOf(from({ 'x-forwarded-for': '9.9.9.9, 10.0.0.1' }), true), '9.9.9.9'); assert.equal(addressOf(from({}), true), '10.0.0.1');
  assert.equal(addressOf(from({ 'cf-connecting-ip': '8.8.8.8' }), false), '10.0.0.1'); // at home nobody stands in between
});
