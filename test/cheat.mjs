// Dev only: drives every map honestly, then beside the road on both sides, and by cutting. node test/cheat.mjs [map ...]   Several maps run side by side.
import { fork } from 'node:child_process';
import { help } from '../src/assist.js';
import { Car } from '../src/car.js';
import { drive } from '../src/driver.js';
import { MAPS } from '../src/maps/index.js';
import { Race } from '../src/race.js';

if (process.send) {
  const id = process.argv[2], map = MAPS[id], track = map.track(), solids = map.solids(track);
  const go = (lane, seconds = 60) => {
    const race = new Race(track, 9), car = new Car(race.grid(), map), back = [], stuck = []; race.phase = 'racing'; let off = 0, still = 0;
    for (let i = 0; i < seconds * 120; i++) {
      const w = drive(car, track, race.mark, { drifts: false, pace: 0.95, lane: i < 240 ? 0 : lane });
      car.step({ ...w, steer: lane ? w.steer : help(w.steer, car, race), wheel: w.steer }, solids, 1 / 120); race.step(car, 1 / 120); car.onRoad = race.off < track.half + 1.5; if (race.off > track.half + 1.5) off++;
      still = Math.hypot(car.vx, car.vz) < 2 && race.clock > 3 ? still + 1 : 0; if (still === 300) stuck.push(`${(race.mark / track.count * 100).toFixed(1)}%`);
      if ([...race.events.splice(0), ...car.events.splice(0)].some((e) => ['lost', 'fell'].includes(e.type))) { back.push(`${(race.mark / track.count * 100).toFixed(0)}%`); car.reset(race.rescue(solids), 2.5); }
    }
    return { far: race.progress, off: off / 120, back, stuck };
  };
  const honest = go(0); console.log(`${id.padEnd(10)} honest ${honest.far} back ${honest.back.join(' ') || '-'} stuck ${honest.stuck.join(' ') || '-'}`);
  for (const lane of [-1, 1]) for (const out of [2, 4, 7]) { const r = go(lane * (track.half + out)); const share = r.far / honest.far; if (share > 0.85 || r.stuck.length) console.log(`${id.padEnd(10)}   ${lane < 0 ? 'right' : 'left'} +${out}: ${(share * 100).toFixed(0)}% as far, ${r.off.toFixed(0)} s off the road, put back ${r.back.length}, stuck ${r.stuck.join(' ') || '-'}`); }
} else for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(MAPS)) fork(import.meta.filename, [id]);
