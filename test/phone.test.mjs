// The real phone code, with a pretend browser around it.
import assert from 'node:assert/strict';
import test from 'node:test';

const heard = {}, turned = [];
const define = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
define('addEventListener', (type, fn) => { heard[type] = fn; });
define('document', { documentElement: { requestFullscreen: async () => {} }, addEventListener() {}, visibilityState: 'visible' });
define('screen', { orientation: { angle: 0, lock: async () => {}, addEventListener: (_, fn) => turned.push(fn) } });
define('navigator', { wakeLock: { request: async () => ({}) } });
define('location', { protocol: 'https:', host: 'x' });
const sockets = [];
define('WebSocket', class { readyState = 1; sent = []; constructor() { sockets.push(this); } send(m) { this.sent.push(JSON.parse(m)); } close() {} hear(m) { this.onmessage({ data: JSON.stringify(m) }); } });
define('localStorage', { getItem: () => null, setItem() {} });
define('setTimeout', () => 0);
define('setInterval', () => 0);
const { PhonePad } = await import('../kit/phone.js');

let now = 0;
define('performance', { now: () => now });
const hold = (beta, gamma, ms = 400) => { for (let t = 0; t < ms; t += 16) { now += 16; heard.deviceorientation({ beta, gamma }); } };
const rotateScreen = (angle) => { screen.orientation.angle = angle; turned.forEach((fn) => fn()); };

test('starting with the phone upright does not make that angle straight (seen on a real phone)', async () => {
  const pad = new PhonePad();
  await pad.start();
  hold(35, 0); // tapped Start in portrait, leaning back
  rotateScreen(90); // the page turns at once, the hand has not yet
  hold(35, 0);
  hold(0, -35); // now sideways and level
  assert.equal(pad.x, 0);
  hold(34, -35); assert.ok(pad.x > 0.95, `tipped right: ${pad.x}`);
  hold(-34, -35); assert.ok(pad.x < -0.95, `tipped left: ${pad.x}`);
  hold(0, -60); assert.equal(pad.x, 0);
});
test('Set straight uses the present angle, and turning the phone round goes back to level', async () => {
  screen.orientation.angle = 90;
  const pad = new PhonePad();
  await pad.start();
  hold(12, -40); assert.ok(pad.x > 0.1);
  pad.centerHere(); hold(12, -40); assert.equal(pad.x, 0);
  hold(46, -40); assert.ok(pad.x > 0.9);
  rotateScreen(270); hold(0, 40); assert.equal(pad.x, 0);
  hold(-34, 40); assert.ok(pad.x > 0.95, 'right is still right the other way round');
});
test('joins with the code, sends its whole state, and asks again only if it was playing', async () => {
  const pad = new PhonePad(), news = [];
  for (const type of ['seat', 'noroom', 'lost']) pad.addEventListener(type, () => news.push(type));
  await pad.start('ABCDE');
  const ws = sockets.at(-1);
  ws.onopen();
  assert.deepEqual(ws.sent[0], { t: 'phone', secret: null, room: 'ABCDE', direct: false });
  ws.hear({ t: 'noroom' });
  ws.hear({ t: 'seat', seat: 0, secret: 'x', room: 'ABCDE' });
  pad.press(1, true);
  assert.deepEqual([ws.sent.at(-1).t, ws.sent.at(-1).b], ['in', 1]);
  ws.hear({ t: 'noroom' });
  assert.deepEqual(news, ['noroom', 'seat', 'lost']);
});
test('a phone that let go or was sent away stays away until its player asks again', async () => {
  const pad = new PhonePad(), news = [];
  pad.addEventListener('out', (e) => news.push(e.detail.why));
  await pad.start('ABCDE', true);
  let ws = sockets.at(-1); ws.onopen(); assert.equal(ws.sent[0].take, true);
  ws.hear({ t: 'seat', seat: 0, secret: 'x', room: 'ABCDE' });
  pad.press(1, true); pad.leave(); assert.equal(ws.sent.at(-1).t, 'bye');
  const count = ws.sent.length; pad.press(2, true); ws.onclose({ code: 1006 }); assert.equal(ws.sent.length, count); assert.equal(sockets.at(-1), ws);
  await pad.start('ABCDE'); ws = sockets.at(-1); ws.onopen(); assert.equal(ws.sent[0].take, undefined);
  ws.hear({ t: 'seat', seat: 0, secret: 'x', room: 'ABCDE' }); ws.hear({ t: 'out', why: 'taken' });
  assert.deepEqual(news, ['left', 'taken']);
});
