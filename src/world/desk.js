// Where everything stands on the desk, and what the car can do with it.
import * as THREE from 'three/webgpu';
import { abs, color, float, fract, max, mix, positionLocal, smoothstep, step } from 'three/tsl';
import * as F from '../props/furniture.js';
import * as S from '../props/stationery.js';
import { Dominoes, Loose } from './loose.js';
import { Keyboard } from './keyboard.js';
import * as L from './layout.js';
import { buildRails, buildRoad, startGate } from './road.js';
import { buildRoom, steam } from './room.js';
import { bake, box, cyl, mesh, paint } from '../shapes.js';

function notebook(w, d) {
  const g = new THREE.Group();
  const page = new THREE.MeshStandardNodeMaterial({ roughness: 0.92 });
  const p = positionLocal.xz, line = (v) => smoothstep(0.1, 0.03, abs(fract(v.div(4)).sub(0.5)).mul(4));
  const c = mix(color('#FBF1DC'), color('#A9B7D6'), max(line(p.x), line(p.y)).mul(0.6));
  page.colorNode = c;
  g.add(mesh(box(w, 0.3, d, 0.14), paint('#C85B48', { rough: 0.7 }), 0, 0.15, 0));
  const sheet = mesh(new THREE.BoxGeometry(w - 3, 0.3, d - 3), page, 0, 0.42, 0);
  const rings = new THREE.Group();
  for (let x = 4 - w / 2; x < w / 2 - 3; x += 4) rings.add(mesh(new THREE.TorusGeometry(1, 0.16, 6, 14), paint('#C9973F', { rough: 0.35, metal: 0.9 }), x, 0.5, d / 2 - 1)).children.at(-1).rotation.y = Math.PI / 2;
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

export function buildDesk(scene, renderer, track) {
  const solids = L.buildSolids(track);
  buildRoom(scene, renderer);
  const put = (model, x, z, turn = 0, y = 0) => { model.position.set(x, y, z); model.rotation.y = turn; scene.add(model); return model; };
  const still = (model, ...at) => put(bake(model), ...at);
  const { KEYS, RAMP, BOOK, DOWN, RULER, NOTE, MUG, GATE, LAMP, PLANT, CUP, CUBE, NOTES, TAPE } = L;

  scene.add(buildRoad(track, solids), startGate(), buildRails(solids.rails));
  still(F.headphones(), GATE.x, GATE.z);
  put(rampBook(RAMP.w, RAMP.d, RAMP.h, '#C85B48'), RAMP.x, RAMP.z, Math.PI);
  still(F.bookClosed('#7759A8', BOOK.w, BOOK.h, BOOK.d), BOOK.x, BOOK.z);
  still(F.bookClosed('#3E7C82', L.STEP.w, L.STEP.h, L.STEP.d), L.STEP.x, L.STEP.z);
  put(rampBook(DOWN.w, DOWN.d, DOWN.h, '#E69B3A'), DOWN.x, DOWN.z);
  put(ruler(RULER.w), RULER.x, RULER.z);
  put(notebook(NOTE.w, NOTE.d), NOTE.x, NOTE.z);
  const keyboard = new Keyboard(KEYS.x, KEYS.z, track);
  scene.add(keyboard);

  put(mesh(cyl(20, 20.4, 0.5, 48), paint('#7FA07A', { rough: 0.95 })), MUG.x, MUG.z, 0, 0.25);
  still(F.mug(), MUG.x, MUG.z, MUG.turn, 0.5);
  scene.add(steam(MUG.x, 21, MUG.z));

  const thread = ['#C85B48', '#F6C66D', '#3E7C82', '#7759A8', '#E69B3A', '#7FA07A', '#C85B48'];
  L.SPOOLS.forEach(([x, z], i) => still(S.spool(thread[i]), x, z, i));
  for (const [c, x, z, len, turn] of L.PENCILS) still(S.pencil(c, len), x, z, turn);
  for (const [c, x, z, turn] of L.CRAYONS) still(S.crayon(c), x, z, turn);
  still(F.lamp(), LAMP.x, LAMP.z); still(F.plant(), PLANT.x, PLANT.z, 0.4); still(F.pencilCup(), CUP.x, CUP.z, 0.3);
  still(F.puzzleCube(), CUBE.x, CUBE.z, CUBE.turn); still(S.stickyNotes(), NOTES.x, NOTES.z, NOTES.turn); still(S.tapeRoll(), TAPE.x, TAPE.z, TAPE.turn);
  const dominoes = new Dominoes(scene, S.domino('#F7E7C6'), L.DOMINOES);

  // The window sill, out of reach.
  still(F.globe(), -36, -119, 0.5, 12); still(F.cactus(), 40, -119, 0, 12); still(F.cactus(), 56, -121, 2, 12);
  [[-100, 0], [92, 1], [122, 2]].forEach(([x, seed]) => still(F.polaroid(seed), x, -120, seed * 0.15 - 0.1, 12));

  const loose = new Loose(scene, solids);
  const at = L.LOOSE;
  loose.add(S.pushpin('#C85B48'), at.pinRed, 1.3, 1.2, 0.8); loose.add(S.pushpin('#F6C66D'), at.pinGold, 1.3, 1.2, 0.8);
  loose.add(S.sugarCube(), at.sugar, 1.4, 1.3, 0.7);
  loose.add(S.die('#C85B48'), at.dieRed, 1.9, 1.7); loose.add(S.die('#F7E7C6'), at.dieCream, 1.9, 1.7);
  loose.add(S.eraser(), at.eraser, 2.6, 1.5, 1.5);
  loose.add(S.paperclip('#7759A8'), at.clipViolet, 2, 0.25, 0.4); loose.add(S.paperclip('#C9973F'), at.clipBrass, 2, 0.25, 0.4);

  // A paper plane that never lands.
  const plane = new THREE.Group();
  const paper = paint('#FFF6E4', { rough: 0.9, side: THREE.DoubleSide });
  const fold = new THREE.BufferGeometry();
  fold.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 7, -5, 1.2, -5, -0.7, 0, -5, 0, 0, 7, 0.7, 0, -5, 5, 1.2, -5, 0, 0, 7, -0.7, 0, -5, 0, -2.4, -5, 0, 0, 7, 0, -2.4, -5, 0.7, 0, -5], 3));
  fold.computeVertexNormals();
  plane.add(mesh(fold, paper));
  scene.add(plane);

  return {
    solids, dominoes: dominoes.items,
    update(car, dt, now, hear, bump) {
      keyboard.update(car, dt, (k, i) => { hear('key', 0.5, i); bump(); });
      dominoes.update(car, dt, () => hear('click', 0.6));
      loose.update(car, dt, (it, power) => hear('knock', power));
      const a = now * 0.22, path = (t) => new THREE.Vector3(Math.cos(t) * 105, 44 + Math.sin(t * 2.3) * 8, Math.sin(t) * 62 - 5);
      plane.position.copy(path(a));
      plane.lookAt(path(a + 0.05));
      plane.rotateZ(0.42);
    },
  };
}
