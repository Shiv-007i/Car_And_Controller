// Drives the real phone page the way hands would: with tilt and thumbs.
// Needs `npm run dev`, with the game open in one tab and /play in another.
import { MAPS } from '/src/maps/index.js';
import { Person } from '/src/driver.js';

const $ = (id) => document.getElementById(id), tracks = {}, wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bank = 0, auto = false, person = null, game = null;
const down = {};
/** pad: 'gas', 'brake' or 'nitro'. */
function thumb(pad, on) {
  if (!!down[pad] === !!on) return;
  const el = $(pad);
  el.setPointerCapture = () => {};
  el.dispatchEvent(new PointerEvent(on ? 'pointerdown' : 'pointerup', { pointerId: { gas: 1, brake: 2, nitro: 3 }[pad], bubbles: true }));
  down[pad] = on;
}
new BroadcastChannel('tilt-test').onmessage = (e) => { game = e.data; };
setInterval(() => {
  if (auto && game?.phase === 'racing') {
    let want;
    for (let i = 0; i < 2; i++) want = person.step(game.car, tracks[game.map] ??= MAPS[game.map].track(), game.mark);
    bank = person.bank;
    thumb('gas', want.gas); thumb('brake', want.brake);
  }
  const a = screen.orientation.angle, t = bank, pose = { 0: { beta: 0, gamma: t }, 90: { beta: t, gamma: 0 }, 180: { beta: 0, gamma: -t }, 270: { beta: -t, gamma: 0 } }[a];
  dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, ...pose }));
}, 16);
window.phone = {
  thumb, tilt(deg) { auto = false; bank = deg; },
  async tap(id) { const el = $(id); el.setPointerCapture = () => {}; el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 4, bubbles: true })); await wait(140); el.dispatchEvent(new PointerEvent('pointerup', { pointerId: 4, bubbles: true })); },
  jerk() { for (const s of [1, -1, 1, -1]) dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x: s * 30, y: 0, z: 0 } })); },
  drive(traits = {}) { person = new Person({ ...traits, tremor: 0 }); auto = true; },
  stop() { auto = false; bank = 0; for (const p of ['gas', 'brake', 'nitro']) thumb(p, false); },
  look: () => ({ line: $('line').textContent, action: $('action').textContent, car: $('car').textContent, menu: document.body.classList.contains('menu'), lit: $('pad').dataset.lit, game }),
};
