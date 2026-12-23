import assert from 'node:assert/strict';
import test from 'node:test';
import { Car } from '../src/car.js';
import { Race } from '../src/race.js';
import { deskTrack } from '../src/track.js';
import { DOMINOES, LOOSE, buildSolids } from '../src/world/layout.js';
import { drive } from './driver.mjs';

const track = deskTrack(), solids = buildSolids();

test('the road is clear, stays on the desk and never touches itself', () => {
  track.at.forEach((p, i) => {
    for (const side of [-1, 0, 1]) {
      const x = p.x + p.tz * side * track.half, z = p.z - p.tx * side * track.half;
      assert.ok(Math.abs(x) < 168 && Math.abs(z) < 98, `off the desk at ${x}, ${z}`);
      const here = solids.height(p.x, p.z, 9);
      for (const w of solids.walls(x, z, 0.1, here + 1.4, here + 3)) if (w.solid.tag !== 'book') assert.fail(`blocked at ${x.toFixed(0)}, ${z.toFixed(0)} by ${JSON.stringify(w.solid)}`);
    }
    for (let j = i + 40; j < track.count - 40 + Math.min(0, i - 40); j++) { const q = track.at[j]; if (Math.hypot(p.x - q.x, p.z - q.z) < track.half * 2 + 1) assert.fail(`road overlaps at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`); }
  });
});

function run(laps, options, limit = 240) {
  const race = new Race(track, laps), car = new Car(race.spot());
  race.start();
  const seen = { hits: 0, fell: 0, drift: 0, slip: 0, off: 0, air: 0, where: [], finish: null };
  for (let i = 0; i < limit * 120 && race.phase !== 'done'; i++) {
    car.step(race.phase === 'racing' ? drive(car, track, race.mark, options) : { steer: 0 }, solids, 1 / 120);
    race.step(car, 1 / 120);
    car.onRoad = race.off < track.half + 1.5;
    for (const e of car.events.splice(0)) { if (e.type === 'hit') { seen.hits++; seen.where.push(`${car.x.toFixed(0)},${car.z.toFixed(0)}`); } if (e.type === 'fell') { seen.fell++; car.reset(race.spot()); } }
    if (car.drift) seen.drift += 1 / 120;
    seen.slip = Math.max(seen.slip, Math.abs(car.slip)); seen.off = Math.max(seen.off, race.off); seen.air = Math.max(seen.air, car.airTime);
  }
  return { race, car, seen };
}
export { run };

test('a computer driver can finish the laps it was given, drifting, jumping and crossing the keys', () => {
  const { race, seen } = run(2, {});
  const text = JSON.stringify({ times: race.times, ...seen });
  assert.equal(race.phase, 'done', text);
  assert.equal(race.times.length, 2);
  assert.ok(seen.fell === 0 && seen.drift > 4 && seen.air > 0.2, text);
  assert.ok(race.times.every((t) => t > 15 && t < 60), text);
});
test('a careful driver who never drifts can finish too', () => {
  const { race, seen } = run(1, { drifts: false, pace: 0.8 });
  assert.equal(race.phase, 'done', JSON.stringify(seen));
});
test('cutting across the desk or driving backwards over the line earns no lap', () => {
  const race = new Race(track, 3), car = new Car(race.spot());
  race.start(); race.phase = 'racing';
  for (let i = 0; i < 40; i++) { Object.assign(car, { x: 20 + Math.cos(i) * 30, z: 60 + Math.sin(i) * 60, vx: 5, vz: 5 }); race.step(car, 0.1); }
  assert.equal(race.lap, 1);
  race.start(); race.phase = 'racing';
  for (let i = 0; i < track.count + 30; i++) { const p = track.get(-6 - i); Object.assign(car, { x: p.x, z: p.z, vx: -p.tx * 20, vz: -p.tz * 20 }); race.step(car, 0.05); }
  assert.equal(race.times.length, 0);
  assert.ok(race.wrong > 0.5);
});
test('lap choice stays in range and cannot change mid-race', () => {
  const race = new Race(track, 3);
  race.setLaps(0); assert.equal(race.laps, 1);
  race.setLaps(99); assert.equal(race.laps, 20);
  race.start(); race.setLaps(5); assert.equal(race.laps, 20);
});
test('nothing loose is left lying on the road', () => {
  for (const [x, z] of [...Object.values(LOOSE).flat(), ...DOMINOES]) for (const p of track.at) if (Math.hypot(p.x - x, p.z - z) < track.half + 1) assert.fail(`${x}, ${z}`);
});
