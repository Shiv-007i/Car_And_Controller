// After the finish: your car rolls to a stop, is in nobody's way, and the others drive on.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
globalThis.self ??= globalThis;
const { addModel } = await import('../src/models.js'), dir = new URL('../public/models/cars/', import.meta.url);
for (const f of await fs.readdir(dir)) { const b = await fs.readFile(new URL(f, dir)); await addModel(`cars/${f.replace('.glb', '')}`, b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); }
const { Scene } = await import('three/webgpu'), { Field } = await import('../src/field.js'), { MAPS } = await import('../src/maps/index.js');

test('a car that is home stops, and nobody runs into it', () => {
  const map = MAPS.desk, track = map.track(), f = new Field({ map, track, solids: map.solids(track), scene: new Scene() }, 1), bot = f.add({ id: 1, name: 'B', car: 'scoop', kind: 'bot', place: 0 }), me = f.add({ id: 0, name: 'A', car: 'roadster', kind: 'me', place: 1 });
  f.start(0); for (let i = 0; i < 60 * 6; i++) f.step(1 / 60, { gas: true, steer: 0 });
  assert.ok(me.body.speed > 20, `drives: ${me.body.speed}`); me.race.phase = 'done';
  for (let i = 0; i < 60 * 3; i++) f.step(1 / 60, { gas: true, steer: 1 });
  assert.ok(Math.hypot(me.body.vx, me.body.vz) < 1, `still moving at ${me.body.speed}`); assert.equal(me.body.home, true);
  const { x, z, y } = me.body; Object.assign(bot.body, { x: x + 0.5, z, y }); for (let i = 0; i < 30; i++) f.step(1 / 60, {});
  assert.ok(Math.hypot(me.body.x - x, me.body.z - z) < 0.2, 'pushed away'); assert.ok(bot.body.speed > 3 || bot.race.phase !== 'racing', 'the other one drives on');
});
