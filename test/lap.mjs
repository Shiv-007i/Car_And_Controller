// One simulated person drives a map with a phone, and we write down everything that goes wrong.
import { help } from '../src/assist.js';
import { Car } from '../src/car.js';
import { Person } from '../src/driver.js';
import { Race } from '../src/race.js';

export function lap(map, traits, seed = 1, laps = 1, watch) {
  let r = seed * 7919; const random = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const track = map.track(), solids = map.solids(track), race = new Race(track, laps), car = new Car(race.grid(), map), person = new Person({ ...traits, random });
  race.phase = 'racing';
  const seen = { fell: 0, hits: [], missed: 0, stuck: [], air: 0, off: 0 };
  let slow = 0;
  for (let i = 0; i < laps * 170 * 120 && race.phase !== 'done' && seen.off < 30; i++) {
    const input = person.step(car, track, race.mark);
    car.step({ ...input, steer: help(input.steer, car, race), wheel: input.steer }, solids, 1 / 120);
    race.step(car, 1 / 120);
    watch?.(car, race, input);
    car.onRoad = race.off < track.half + 1.5;
    if (race.off > track.half + 3) seen.off += 1 / 120;
    slow = race.clock > 2 && Math.hypot(car.vx, car.vz) < 2 ? slow + 1 : 0;
    if (slow === 240) seen.stuck.push(`${car.x.toFixed(0)},${car.z.toFixed(0)}`);
    seen.air = Math.max(seen.air, car.airTime);
    for (const e of car.events.splice(0)) { if (e.type === 'hit') seen.hits.push(`${car.x.toFixed(0)},${car.z.toFixed(0)}`); if (e.type === 'fell') { seen.fell++; car.reset(race.rescue(solids)); } }
    for (const e of race.events.splice(0)) if (e.type === 'lost') { seen.missed++; car.reset(race.rescue(solids)); }
  }
  return { race, seen, track };
}
