import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import WebSocket from 'ws';
import { createHub } from '../kit/hub.mjs';

test('phones join, input reaches the game, and a returning phone gets its own seat back', async () => {
  const hub = createHub(), server = http.createServer();
  server.on('upgrade', (q, s, h) => hub.upgrade(q, s, h));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const where = `127.0.0.1:${server.address().port}`;
  const join = async (hello, origin = `http://${where}`) => {
    const ws = new WebSocket(`ws://${where}/ws`, { origin });
    const inbox = [], waiting = [];
    ws.on('message', (m) => { inbox.push(JSON.parse(m)); waiting.splice(0).forEach((f) => f()); });
    ws.until = async (t) => { for (;;) { const i = inbox.findIndex((m) => m.t === t); if (i >= 0) return inbox.splice(i, 1)[0]; await new Promise((r) => waiting.push(r)); } };
    await new Promise((ok, no) => { ws.on('open', ok); ws.on('error', no); });
    ws.send(JSON.stringify(hello));
    return ws;
  };
  try {
    await assert.rejects(join({ t: 'host', players: 2 }, 'http://evil.example'));
    const game = await join({ t: 'host', players: 2 });
    const a = await join({ t: 'phone' });
    const seatA = await a.until('seat');
    const b = await join({ t: 'phone' });
    const seatB = await b.until('seat');
    assert.deepEqual([seatA.seat, seatB.seat], [0, 1]);
    const c = await join({ t: 'phone' });
    await c.until('full');
    b.send('not json'); b.send('null');
    b.send(JSON.stringify({ t: 'in', n: 1, x: 0.5, b: 1, k: 0, seat: 0 })); // cannot pretend to be seat 0
    assert.equal((await game.until('in')).seat, 1);
    game.send(JSON.stringify({ t: 'buzz', to: 1, p: 30 }));
    assert.equal((await b.until('buzz')).p, 30);
    a.close();
    assert.equal((await game.until('gone')).seat, 0);
    const again = await join({ t: 'phone', secret: seatA.secret });
    assert.equal((await again.until('seat')).seat, 0);
    // The same phone in a second tab replaces the first, without the game losing the seat.
    const twin = await join({ t: 'phone', secret: seatB.secret });
    assert.equal((await twin.until('seat')).seat, 1);
    await new Promise((r) => b.on('close', r));
    twin.send(JSON.stringify({ t: 'in', n: 1, x: 0, b: 2, k: 0 }));
    assert.equal((await game.until('in')).b, 2);
  } finally { hub.close(); server.close(); }
});
