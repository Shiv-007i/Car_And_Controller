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
define('WebSocket', class { readyState = 0; send() {} });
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
