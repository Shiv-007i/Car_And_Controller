// Where everything stands on the desk, and what the car can do with it.
import * as THREE from 'three/webgpu';
import { Fn, abs, color, float, floor, fract, max, mix, positionLocal, smoothstep, step, uv, vec2 } from 'three/tsl';
import * as F from './furniture.js';
import * as S from './stationery.js';
import { Dominoes, Loose } from './loose.js';
import { KEYBOARD, Keyboard } from './keyboard.js';
import { DESK, buildRoom, steam } from './room.js';
import { Solids } from './solids.js';
import { bake, box, cyl, mesh, paint, slab, wire } from './shapes.js';

export const SPAWN = { x: 0, z: 74, heading: Math.PI };

function notebook() {
  const g = new THREE.Group();
  const page = new THREE.MeshStandardNodeMaterial({ roughness: 0.92 });
  const p = positionLocal.xz, line = (v) => smoothstep(0.1, 0.03, abs(fract(v.div(4)).sub(0.5)).mul(4));
  let c = mix(color('#FBF1DC'), color('#A9B7D6'), max(line(p.x), line(p.y)).mul(0.6));
  // A start line drawn in felt tip.
  const q = floor(vec2(p.x, p.y.sub(2)).div(2));
  const check = fract(q.x.add(q.y).mul(0.5)).mul(2);
  const band = step(abs(p.y.sub(4)), float(2)).mul(step(abs(p.x), float(16)));
  c = mix(c, mix(color('#FBF1DC'), color('#263A40'), check), band);
  page.colorNode = c;
  g.add(mesh(box(92, 0.3, 58, 0.14), paint('#C85B48', { rough: 0.7 }), 0, 0.15, 0));
  const sheet = mesh(new THREE.BoxGeometry(89, 0.3, 55), page, 0, 0.42, 0);
  const rings = new THREE.Group();
  for (let x = -42; x <= 42; x += 4) rings.add(mesh(new THREE.TorusGeometry(1, 0.16, 6, 14), paint('#C9973F', { rough: 0.35, metal: 0.9 }), x, 0.5, 28)).children.at(-1).rotation.y = Math.PI / 2;
  const out = new THREE.Group();
  out.add(bake(g), sheet, bake(rings));
  return out;
}

function ruler(length) {
  const m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.4, clearcoat: 0.5 });
  const p = positionLocal.xz;
  const tick = (every, reach, w) => step(abs(fract(p.x.div(every)).sub(0.5)).mul(every), float(w)).mul(step(p.y, float(-8 + reach)));
  const marks = max(max(tick(1.2, 1.6, 0.09), tick(6, 2.6, 0.13)), tick(12, 4, 0.18));
  const lane = step(abs(p.y.sub(2)), float(0.22)).mul(step(fract(p.x.div(10)), float(0.55))); // centre dashes
  m.colorNode = mix(color('#F2BE4E'), color('#3A2A2A'), max(marks, lane.mul(0.7)));
  return mesh(box(length, 0.5, 16, 0.2), m, 0, 0.25, 0);
}

/** A hardback leaning on another book: a wedge you can drive up. Low end at local -z. */
function rampBook(w, d, h, tint) {
  const g = new THREE.Group(), slope = Math.atan2(h, d), len = Math.hypot(h, d);
  const lean = new THREE.Group();
  lean.add(mesh(box(w, 0.7, len, 0.25), paint(tint, { rough: 0.55 }), 0, -0.35, 0));
  for (const s of [-1, 1]) lean.add(mesh(box(1.1, 0.12, len - 2, 0.04), paint('#F7E7C6'), s * (w / 2 - 1.8), 0.02, 0));
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { // chevrons point the way up
    const c = mesh(box(7.4, 0.12, 1.5, 0.04), paint('#F7E7C6'), s * 2.5, 0.02, -7 + i * 7);
    c.rotation.y = s * 0.7; lean.add(c);
  }
  lean.rotation.x = -slope;
  lean.position.y = h / 2;
  g.add(lean, mesh(box(w - 3, h * 0.56, d * 0.3, 0.4), paint('#3E7C82', { rough: 0.7 }), 0, h * 0.28, d * 0.34));
  return bake(g);
}

export function buildDesk(scene, renderer) {
  const solids = new Solids(DESK.hw, DESK.hd);
  const room = buildRoom(scene, renderer);
  const put = (model, x, z, turn = 0, y = 0) => { model.position.set(x, y, z); model.rotation.y = turn; scene.add(model); return model; };
  const still = (model, ...at) => put(bake(model), ...at);

  // Start: an open notebook in the middle of the front edge.
  put(notebook(), 0, 66);
  solids.box(0, 66, 92, 58, 0.55);

  // Right side: headphones to pass under, then the big book jump.
  still(F.headphones(), 66, 62, 0.12);
  for (const s of [-1, 1]) solids.post(66 + s * Math.sin(0.12) * 19, 62 + s * Math.cos(0.12) * 19, 8.5, 18);
  put(rampBook(28, 34, 8, '#C85B48'), 124, 34, Math.PI);
  solids.box(124, 34, 28, 34, 0, { rot: Math.PI, h2: 8 });
  still(F.bookClosed('#7759A8', 36, 5, 50), 124, -24, 0);
  solids.box(124, -24, 36, 50, 5);
  put(rampBook(28, 17, 5, '#E69B3A'), 124, -57.4, 0);
  solids.box(124, -57.4, 28, 17, 0, { h2: 5 });
  still(F.lamp(), 157, -26, 0);
  solids.post(157, -26, 12.2, 90);

  // Back: a ruler straight that runs into the keyboard.
  put(ruler(186), 62, -82);
  solids.box(62, -82, 186, 16, 0.5);
  const keyboard = new Keyboard(-99, -64);
  scene.add(keyboard);
  solids.box(-99, -64, KEYBOARD.w, KEYBOARD.d, KEYBOARD.base);
  solids.box(-99, -64, KEYBOARD.w - 5, KEYBOARD.d - 5, KEYBOARD.top);

  // Left: cotton reels for a slalom.
  const thread = ['#C85B48', '#F6C66D', '#3E7C82', '#7759A8', '#E69B3A', '#7FA07A'];
  thread.forEach((c, i) => {
    const x = -128 + (i % 2 ? 5 : -5), z = -20 + i * 17;
    still(S.spool(c), x, z, i); solids.post(x, z, 3, 6);
  });

  // Middle left: the mug, for drifting round and round.
  const mugAt = [-64, 26];
  put(mesh(cyl(20, 20.4, 0.5, 48), paint('#7FA07A', { rough: 0.95 }), 0, 0.25, 0), ...mugAt, 0, 0.25);
  solids.post(...mugAt, 20, 0.5);
  still(F.mug(), ...mugAt, -0.7, 0.5);
  solids.post(...mugAt, 13, 24);
  solids.box(mugAt[0] + Math.cos(0.7) * 17, mugAt[1] + Math.sin(0.7) * 17, 12, 4, 20, { rot: -0.7 });
  scene.add(steam(mugAt[0], 21, mugAt[1]));
  const runs = [];
  for (let i = 0; i < 30; i++) { const a = -2.5 + i * 0.075; runs.push([mugAt[0] + Math.cos(a) * 41, mugAt[1] + Math.sin(a) * 41, -a]); }
  const dominoes = new Dominoes(scene, S.domino('#F7E7C6'), runs);

  // Middle right: pencils laid out as a tight S.
  [['#E69B3A', 64, -56, 74, 0.02], ['#3E7C82', 50, -38, 62, -0.03], ['#C85B48', 68, -20, 62, 0.03]].forEach(([c, x, z, len, turn]) => {
    still(S.pencil(c, len), x, z, turn); solids.box(x, z, len, 3.6, 3.6, { rot: turn });
  });

  // Edges and corners: tall things stay out of the way of the view.
  still(F.plant(), -152, 82, 0.4); solids.post(-152, 82, 12.4, 70);
  still(F.pencilCup(), 156, 84, 0.3); solids.post(156, 84, 9, 40);
  still(F.puzzleCube(), 86, 12, 0.5); solids.box(86, 12, 15, 15, 15, { rot: 0.5 });
  still(S.stickyNotes(), 98, 86, 0.2); solids.box(98, 86, 18, 18, 2.4, { rot: 0.2 });
  still(S.tapeRoll(), -92, 74, 0.35); // drive straight through it
  for (const s of [-1, 1]) solids.box(-92 + s * Math.cos(0.35) * 11, 74 - s * Math.sin(0.35) * 11, 3.4, 14, 18, { rot: 0.35 });
  [['#C85B48', -34, 97.2, 0.02], ['#F6C66D', -62, 97, -0.03], ['#7FA07A', 60, 97.2, 0.03]].forEach(([c, x, z, turn]) => { still(S.crayon(c), x, z, turn); solids.box(x, z, 26, 4, 4, { rot: turn }); });

  // The window sill, out of reach.
  still(F.globe(), -36, -119, 0.5, 12); still(F.cactus(), 40, -119, 0, 12); still(F.cactus(), 56, -121, 2, 12);
  [[-100, 0], [92, 1], [122, 2]].forEach(([x, seed]) => still(F.polaroid(seed), x, -120, seed * 0.15 - 0.1, 12));

  const loose = new Loose(scene, solids);
  loose.add(S.pushpin('#C85B48'), [[-8, 14], [-8, 4], [8, 14], [8, 4], [36, 66, 1], [36, 50, 2]], 1.3, 1.2, 0.8);
  loose.add(S.pushpin('#F6C66D'), [[20, -52], [104, -66], [104, -48], [-20, -34], [-108, 4], [-108, 40]], 1.3, 1.2, 0.8);
  loose.add(S.sugarCube(), [[-34, 6, 0.3], [-31, 8, 1], [-33, 10, 0.7], [-30, 5, 0.2], [-36, 9, 1.3], [22, 26, 0.5], [25, 25, 1.1], [23, 29, 0.1]], 1.4, 1.3, 0.7);
  loose.add(S.die('#C85B48'), [[-12, -20, 0.4], [44, 24, 0.9]], 1.9, 1.7);
  loose.add(S.die('#F7E7C6'), [[-6, -23, 1.2], [-100, 52, 0.4]], 1.9, 1.7);
  loose.add(S.eraser(), [[0, -54, 0.4], [92, 40, 1.4], [-44, 70, 0.7]], 2.6, 1.5, 1.5);
  loose.add(S.paperclip('#7759A8'), [[14, -6, 0.6], [-86, -14, 2], [40, 4, 1.2]], 2, 0.25, 0.4);
  loose.add(S.paperclip('#C9973F'), [[-20, 34, 1.6], [84, -2, 2.6]], 2, 0.25, 0.4);

  // A paper plane that never lands.
  const plane = new THREE.Group();
  const paper = paint('#FFF6E4', { rough: 0.9, side: THREE.DoubleSide });
  const fold = new THREE.BufferGeometry();
  fold.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 7, -5, 1.2, -5, -0.7, 0, -5, 0, 0, 7, 0.7, 0, -5, 5, 1.2, -5, 0, 0, 7, -0.7, 0, -5, 0, -2.4, -5, 0, 0, 7, 0, -2.4, -5, 0.7, 0, -5], 3));
  fold.computeVertexNormals();
  plane.add(mesh(fold, paper));
  scene.add(plane);

  return {
    solids, sun: room.sun,
    update(car, dt, now, hear) {
      keyboard.update(car, dt, (k, i) => hear('key', 0.5, i));
      dominoes.update(car, dt, () => hear('click', 0.6));
      loose.update(car, dt, (it, power) => hear('knock', power));
      const a = now * 0.22, at = (t) => new THREE.Vector3(Math.cos(t) * 105, 44 + Math.sin(t * 2.3) * 8, Math.sin(t) * 62 - 5);
      plane.position.copy(at(a));
      plane.lookAt(at(a + 0.05));
      plane.rotateZ(0.42);
    },
  };
}
