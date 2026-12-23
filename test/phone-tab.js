// Drives the real phone page the way a hand would: by sending it tilt, shake and touch events.
// Needs `npm run dev`, with the game open in one tab and /play in another.
import { deskTrack } from '/src/track.js';
import { Person } from '/test/driver.mjs';

const $ = (id) => document.getElementById(id), track = deskTrack();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const touch = (id, down) => $(id).dispatchEvent(new PointerEvent(down ? 'pointerdown' : 'pointerup', { pointerId: { gas: 1, brake: 2 }[id] ?? 3, bubbles: true }));
let bank = 0, auto = null, person = null, game = null;
const down = {};
const press = (id, on) => { if (!!down[id] !== on) { down[id] = on; touch(id, on); } };
new BroadcastChannel('tilt-test').onmessage = (e) => { game = e.data; };

setInterval(() => {
  if (auto && game?.phase === 'racing') {
    let want;
    for (let i = 0; i < 2; i++) want = person.step(game.car, track, game.mark);
    bank = person.bank;
    press('gas', want.gas); press('brake', !!want.brake);
  }
  const shake = auto?.tremor ? (Math.random() - 0.5) * auto.tremor : 0, a = screen.orientation.angle, tilt = bank + shake;
  const pose = { 0: { beta: 0, gamma: tilt }, 90: { beta: tilt, gamma: 0 }, 180: { beta: 0, gamma: -tilt }, 270: { beta: -tilt, gamma: 0 } }[a];
  dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, ...pose }));
}, 16);

window.phone = {
  tilt(deg) { auto = null; bank = deg; },
  press: (id) => press(id, true), release: (id) => press(id, false),
  async tap(id) { press(id, true); await wait(120); press(id, false); },
  async shake(strength = 24) { for (const s of [1, -1, 1, -1]) { dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x: s * strength, y: 0, z: 0 } })); await wait(70); } },
  /** reaction: ms before responding. hand: degrees per second. tremor: degrees. */
  drive(options = {}) { auto = { reaction: 180, hand: 260, tremor: 1.2, ...options }; person = new Person({ ...auto, tremor: 0 }); },
  stop() { auto = null; bank = 0; for (const id of ['gas', 'brake']) press(id, false); },
  look: () => ({ line: $('line').textContent, wheel: $('wheel').style.transform, gasLabel: $('gas').innerText, resting: document.body.classList.contains('resting'), lit: $('pad').dataset.lit, game }),
};
