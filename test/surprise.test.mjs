// A surprise may never leave a player without a way on: at every moment a whole car fits past it, on the side the green arrows show.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Car } from '../src/car.js';
import { drive } from '../src/driver.js';
import { SURPRISES, Surprise } from '../src/items/surprise.js';
import { MAPS } from '../src/maps/index.js';

for (const id of Object.keys(SURPRISES)) test(`${id}: ${SURPRISES[id].kind} can always be avoided`, () => {
  const map = MAPS[id], track = map.track(), solids = map.solids(track), s = Surprise.of(map, track), { half } = track; let met = 0;
  for (const p of s.at) for (let late = 0; late < s.every; late += 0.31) {
    // Somebody comes along the free lane at racing speed, whatever the moment, and is never hit, slowed or washed away.
    const lane = -p.side * half * 0.5, from = track.get(p.i - 60), car = new Car({ x: from.x + from.tz * lane, z: from.z - from.tx * lane, y: track.surface(from, lane), heading: from.heading }, map); car.reset(car.spawn, 0.02); car.vx = from.tx * 58; car.vz = from.tz * 58;
    let mark = p.i - 60, t = 60 + late;
    for (let k = 0; k < 120 * 9; k++, t += 1 / 120) {
      const at = track.near(car.x, car.z, mark, 4, 8); mark = at.i; if (mark > p.i + 40) break;
      car.step(drive(car, track, mark, { drifts: false, pace: 0.95, lane }), solids, 1 / 120);
      const hit = s.touch(car, mark, t); if (hit) met++; if (hit?.spring) { car.hop(); continue; }
      assert.equal(hit, null, `${JSON.stringify(hit)} at ${(p.i / track.count * 100).toFixed(0)}%, ${late.toFixed(1)} s, lane ${lane.toFixed(1)}, ${mark - p.i} from it, really at ${((car.x - track.get(mark).x) * track.get(mark).tz - (car.z - track.get(mark).z) * track.get(mark).tx).toFixed(1)}, speed ${car.speed.toFixed(0)}, bend ${(1 / Math.abs(track.get(mark).bend)).toFixed(0)}, age ${s.age(p, t)?.toFixed(1)}`);
    }
    assert.ok(mark > p.i + 25, `stuck at ${mark - p.i}`);
  }
  if (s.kind === 'train') assert.ok(met > 0, 'the spring pad works');
});
