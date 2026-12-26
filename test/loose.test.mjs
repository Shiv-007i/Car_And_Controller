import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three/webgpu';
import { MAPS } from '../src/maps/index.js';
import { mesh, paint } from '../src/shapes.js';
import { Loose, startPhysics } from '../src/world/loose.js';

await startPhysics();
const DT = 1 / 120, track = MAPS.desk.track(), solids = MAPS.desk.solids(track), thing = () => new THREE.Group().add(mesh(new THREE.BoxGeometry(2, 2, 2), paint('#ffffff')));
test('a wall of blocks stands by itself, falls when a car drives through, and is built again', () => {
  const loose = new Loose(new THREE.Group(), solids), p = track.get(700), wall = [];
  for (let row = 0; row < 3; row++) for (let k = 0; k < 3 - row; k++) { const s = (k - (2 - row) / 2) * 2.1; wall.push([p.x + p.tz * s, p.z - p.tx * s, p.heading, row * 2]); }
  loose.add(thing(), wall, 1, 1, 0.5, { box: true, together: 6 });
  const spots = () => loose.items.map((i) => i.body.translation()), first = spots(), car = { x: p.x - p.tx * 30, y: 0, z: p.z - p.tz * 30, heading: p.heading, vx: p.tx * 50, vz: p.tz * 50 }; let knocks = 0, falls = 0;
  const idle = { ...car, x: p.x + p.tz * 7, z: p.z - p.tx * 7, vx: 0, vz: 0 }; for (let i = 0; i < 240; i++) loose.update([idle], DT); // somebody waits next to it: it must not collapse by itself
  spots().forEach((q, i) => assert.ok(Math.hypot(q.x - first[i].x, q.y - first[i].y, q.z - first[i].z) < 0.3, `block ${i} moved`));
  for (let i = 0; i < 180; i++) { car.x += car.vx * DT; car.z += car.vz * DT; loose.update([car], DT, () => knocks++, () => falls++); }
  assert.ok(knocks >= 1 && falls >= 4, `${knocks} hit, ${falls} fell`); assert.ok(Math.hypot(car.vx, car.vz) > 35 && Math.hypot(car.vx, car.vz) < 50, 'it costs a little speed');
  for (const q of spots()) assert.ok(q.y > -1 && q.y < 60 && Number.isFinite(q.x), JSON.stringify(q));
  for (let i = 0; i < 11 * 120; i++) loose.update([car], DT); spots().forEach((q, i) => assert.ok(Math.hypot(q.x - first[i].x, q.y - first[i].y, q.z - first[i].z) < 0.3, `block ${i} is not back`));
  loose.dispose();
});
