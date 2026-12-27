// Dev only: throws cars at the rails, edges and seams of every map and counts what should never happen. node test/bumps.mjs [map ...]
import { fork } from 'node:child_process';
import { Car } from '../src/car.js';
import { MAPS } from '../src/maps/index.js';
const DT = 1 / 120;

export function bumps(id, every = 9) {
  const map = MAPS[id], track = map.track(), solids = map.solids(track), bad = { jump: 0, pop: 0, through: 0, stuck: 0, shake: 0 }, where = {}; let runs = 0;
  const note = (what, i, more) => { bad[what]++; (where[what] ??= []).push(`${(i / track.count * 100).toFixed(1)}% ${more}`); };
  for (let i = 0; i < track.count; i += every) for (const side of [-1, 1]) for (const [angle, speed] of [[0, 90], [0.25, 64], [0.6, 60], [1.4, 45]]) {
    const p = track.get(i), lane = side * track.half * 0.5, x = p.x + p.tz * lane, z = p.z - p.tx * lane, car = new Car({ x, z, y: track.surface(p, lane), heading: Math.atan2(p.tx, p.tz) + side * angle }, map); runs++;
    car.reset(car.spawn, 0.02); car.vx = Math.sin(car.heading) * speed; car.vz = Math.cos(car.heading) * speed; if (speed > 70) car.boost = 1.2;
    let still = 0, turns = 0, last = 0, at = i, done = {};
    for (let k = 0; k < 150; k++) {
      const was = { x: car.x, z: car.z, y: car.y, h: car.heading, vy: car.vy, g: car.grounded }; car.step({ steer: 0, gas: 1 }, solids, DT);
      const n = track.near(car.x, car.z, at, 6, 10); at = n.i; const q = track.get(at), r = (car.x - q.x) * q.tz - (car.z - q.z) * q.tx, moved = Math.hypot(car.x - was.x, car.z - was.z);
      if (!done.jump && moved > Math.hypot(car.vx, car.vz) * DT + 1.5) { done.jump = 1; note('jump', at, `${moved.toFixed(1)} sideways, y ${car.y.toFixed(1)}`); }
      if (!done.pop && was.g && !car.grounded && car.vy > 12) { const slope = Math.max(...[-3, -2, -1, 0, 1].map((d) => track.get(at + d).grade)); if (car.vy > 12 + slope * 1.9 * Math.hypot(car.vx, car.vz) && !solids.list.some((s) => ['kick', 'ramp', 'book'].includes(s.tag) && Math.hypot(s.x - car.x, s.z - car.z) < s.reach + 6)) { done.pop = 1; note('pop', at, `up ${car.vy.toFixed(0)} at speed ${car.speed.toFixed(0)}`); } }
      if (!done.through && q.y > 4 && car.y < track.surface(q, 0) - 3 && Math.abs(r) < track.edge + 8) { done.through = 1; note('through', at, `angle ${angle}`); }
      still = Math.hypot(car.vx, car.vz) < 3 ? still + 1 : 0; if (!done.stuck && still > 60) { done.stuck = 1; note('stuck', at, `angle ${angle}`); }
      const dh = car.heading - was.h; if (Math.abs(dh) > 0.015 && Math.sign(dh) === -last) turns++; if (Math.abs(dh) > 0.015) last = Math.sign(dh); if (!done.shake && turns > 6) { done.shake = 1; note('shake', at, `angle ${angle}`); }
    }
  }
  return { runs, bad, where };
}
if (process.argv[1] === import.meta.filename) {
  if (process.send) { const id = process.argv[2], { runs, bad, where } = bumps(id); console.log(`${id.padEnd(10)} ${runs} runs  ${Object.entries(bad).map(([k, v]) => `${k} ${String(v).padStart(3)}`).join('  ')}   ${Object.entries(where).map(([k, l]) => `${k}: ${l.slice(0, 2).join(', ')}`).join(' | ')}`); }
  else for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(MAPS)) fork(import.meta.filename, [id]);
}
