// The models and the collision shapes in desk.js are separate, so check the sizes they agreed on.
import assert from 'node:assert/strict';
import test from 'node:test';
globalThis.self ??= globalThis;
const THREE = await import('three/webgpu');
const F = await import('../src/props/furniture.js'), S = await import('../src/props/stationery.js');

const WANT = { // width, height, depth; null where nothing depends on it
  pencil: [70, 3.6, 3.6], crayon: [26, 4, 4], eraser: [7, 3, 4], pushpin: [2.6, 3.2, 2.6], spool: [6, 6, 6], die: [3.4, 3.4, 3.4], sugarCube: [2.6, 2.6, 2.6],
  domino: [4, 7, 1.2], stickyNotes: [18, 2.4, 18], tapeRoll: [26, 26, 14], mug: [null, 24, 26], headphones: [null, 44, null], bookClosed: [36, 6, 50], puzzleCube: [null, 15, null],
};
for (const [name, want] of Object.entries(WANT)) test(`${name} stands on the desk at its agreed size`, () => {
  const box = new THREE.Box3().setFromObject((F[name] ?? S[name])('#C85B48'), true), size = box.getSize(new THREE.Vector3()).toArray();
  const text = `size ${size.map((v) => v.toFixed(2))}, bottom ${box.min.y.toFixed(2)}`;
  assert.ok(Math.abs(box.min.y) < 0.25, text);
  want.forEach((w, i) => w && assert.ok(Math.abs(size[i] - w) <= Math.max(0.3, w * 0.08), text));
});

const { MAPS } = await import('../src/maps/index.js');
const { CARS } = await import('../src/cars/index.js');
for (const map of Object.values(MAPS)) if (map.world) test(`${map.id}: every prop can be built, stands on the ground and fits what the car bumps into`, async () => {
  const wrong = [], seen = new Map(), files = { popup: 'toonland' };
  const models = [...map.placed(map.track()).map(([m, a, , , , s]) => [m, a, s]), ...map.loose(map.track()).map(([m, a]) => [m, a, null])];
  for (const [name, args, shape] of models) {
    const key = name + JSON.stringify(args);
    if (seen.has(key)) continue;
    if (name.startsWith('asset.')) continue; // models of the 3D Engine, checked below
    const [set, what] = name.split('.'), make = (await import(`../src/props/${files[set] ?? set}.js`))[what];
    if (!make) { wrong.push(`${name} does not exist`); seen.set(key); continue; }
    const box = new THREE.Box3().setFromObject(make(...args), true), size = box.getSize(new THREE.Vector3());
    seen.set(key);
    if (Math.abs(box.min.y) > 0.6 && !/hill|mountain/.test(name)) wrong.push(`${key} stands at ${box.min.y.toFixed(2)}`);
    if (shape && !Array.isArray(shape)) {
      const [w, d] = shape.r ? [shape.r * 2, shape.r * 2] : [shape.w, shape.d];
      if (size.x < w * 0.8 || size.z < d * 0.7) wrong.push(`${key} is ${size.x.toFixed(1)} x ${size.z.toFixed(1)}, the car hits ${w} x ${d}`);
    }
  }
  assert.deepEqual(wrong, []);
});
// The models made in Blender, full and light versions.
const { addModel, model } = await import('../src/models.js'), { themeOf } = await import('../src/items/course.js'), fs = await import('node:fs/promises');
for (const kind of ['cars', 'items', 'walkers', 'rollers']) for (const f of await fs.readdir(new URL(`../public/models/${kind}/`, import.meta.url))) { const b = await fs.readFile(new URL(`../public/models/${kind}/${f}`, import.meta.url)); await addModel(`${kind}/${f.replace('.glb', '')}`, b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); }
test('every world has its toys, and obstacles are as big as what you bump into', () => {
  for (const map of Object.values(MAPS)) for (const far of ['', '.far']) {
    const { walker, roller } = themeOf(map), w = new THREE.Box3().setFromObject(model(`walkers/${walker}${far}`), true), r = new THREE.Box3().setFromObject(model(`rollers/${roller}${far}`), true);
    assert.ok(Math.abs(w.min.y) < 0.15 && w.max.y < 6 && w.max.x < 2.6 && w.min.x > -2.6, `${walker} ${JSON.stringify(w)}`); assert.ok(r.max.x > 1.9 && r.max.x < 2.3 && r.min.y > -2.3, `${roller} ${JSON.stringify(r)}`);
  }
});
test('the garden has its trees and houses, and every gate is wider than the road', async () => {
  const facts = async (n) => { const b = await fs.readFile(new URL(`../public/models/nature/${n}.glb`, import.meta.url)); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); };
  for (const map of [MAPS.shrine, MAPS.maple]) {
    const track = map.track(), used = new Set(map.placed(track).filter(([m]) => m.startsWith('asset.')).map(([m, [kind]]) => (m === 'asset.tree' ? kind : m.slice(6))));
    for (const n of used) for (const f of [n, `${n}.far`]) assert.ok((await facts(f)).meshes.length, f);
    const post = Math.min(...(await facts('torii_01')).asset.extras.solid.boxes.filter((b) => b[1] < 0.5 && b[3] > 0).map((b) => b[0]));
    for (const [m, [size], , , , shapes] of map.placed(track)) if (m === 'asset.torii_01') { assert.ok(post * size > track.edge + 0.4, `gate ${post * size}`); for (const s of shapes) assert.ok(Math.abs(s.dx) - s.w / 2 > track.edge && Math.abs(Math.abs(s.dx) - s.w / 2 - post * size) < 1.2); }
  }
});
for (const id in CARS) for (const far of ['', '.far']) test(`${id}${far} fits the shared chassis`, () => {
  const shape = model(`cars/${id}${far}`), car = shape.userData.facts, box = new THREE.Box3().setFromObject(shape, true);
  assert.ok(box.min.x > -1.45 && box.max.x < 1.45 && box.min.z > -2.6 && box.max.z < 2.6 && box.min.y > 0.05 && box.max.y < 4.2, JSON.stringify(box));
  assert.ok(car.lamps.length && car.tails.length && car.pipes.length && car.key.length === 3 && car.aerial.length === 3);
});

const { setLevel } = await import('../src/quality.js'), { buildCar } = await import('../src/car-model.js');
for (const level of [0, 1, 2]) test(`no broken shapes at graphics level ${level}`, async () => {
  setLevel(level);
  const wrong = [], look = (name, root) => root.traverse((o) => { if (o.isMesh && ['position', 'normal'].some((k) => o.geometry.attributes[k]?.array.some(Number.isNaN))) wrong.push(name); });
  for (const id in CARS) look(id, buildCar(id).root);
  for (const map of Object.values(MAPS)) if (map.world) {
    const seen = new Set();
    for (const [name, args] of [...map.placed(map.track()), ...map.loose(map.track())]) { const key = name + JSON.stringify(args); if (!name.startsWith('asset.') && !seen.has(key)) { seen.add(key); const [set, what] = name.split('.'); look(key, (await import(`../src/props/${set === 'popup' ? 'toonland' : set}.js`))[what](...args)); } }
  }
  setLevel(1);
  assert.deepEqual([...new Set(wrong)], []);
});
test('the quick way to stay clear of the road gives the same answers as looking at every piece of it', async () => {
  const { clearOf } = await import('../src/world/index.js');
  for (const id of ['shrine', 'desk']) { const track = MAPS[id].track(), clear = clearOf(track); let near = 0; for (let k = 0; k < 4000; k++) { const x = ((k * 97) % 1201) - 600, z = ((k * 61) % 801) - 400, gap = k % 9, slow = !track.at.some((p) => Math.hypot(p.x - x, p.z - z) < track.edge + gap); near += !slow; assert.equal(clear(x, z, gap), slow, `${id} ${x},${z} ${gap}`); } assert.ok(near > 100); }
});
