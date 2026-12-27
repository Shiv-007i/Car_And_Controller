import assert from 'node:assert/strict';
import test from 'node:test';
import { help } from '../src/assist.js';
import { Car } from '../src/car.js';
import { Person } from '../src/driver.js';
import { Race } from '../src/race.js';
import { MAPS } from '../src/maps/index.js';
import { lap } from './lap.mjs';

const PEOPLE = { beginner: { reaction: 280, hand: 160, tremor: 2.5, drifts: false, pace: 0.8 }, average: {}, good: { reaction: 120, hand: 350, tremor: 0.8 } };
/** Split over a few files, so they run at the same time. */
export const checkMaps = (part, parts) => Object.values(MAPS).filter((_, i) => i % parts === part).forEach((map) => {
  const track = map.track(), solids = map.solids(track);
  test(`${map.id}: the road is wide open, carries the car and never runs into itself`, () => {
    const wrong = [];
    track.at.forEach((p, i) => {
      const [hw, hd] = map.size ?? [170, 100];
      for (const side of [-1, 0, 1]) {
        const x = p.x + p.tz * side * track.half, z = p.z - p.tx * side * track.half, y = track.surface(p, side * track.half);
        if (Math.abs(x) > hw - 1.5 || Math.abs(z) > hd - 1.5) wrong.push(`over the edge ${x.toFixed(0)},${z.toFixed(0)}`);
        const floor = solids.height(x, z, y + 9);
        if (floor < y - 0.6) wrong.push(`no floor at ${x.toFixed(0)},${z.toFixed(0)}: ${floor.toFixed(1)} instead of ${y.toFixed(1)}`);
        for (const w of solids.walls(x, z, 0.1, Math.max(floor, y) + 1.4, Math.max(floor, y) + 3)) if (!['book', 'kick', 'rail'].includes(w.solid.tag)) wrong.push(`blocked at ${x.toFixed(0)},${z.toFixed(0)}`);
      }
      for (let j = i + 30; j < track.count - Math.max(0, 30 - i); j++) { const q = track.at[j]; if (Math.abs(p.y - q.y) < 7 && Math.hypot(p.x - q.x, p.z - q.z) < track.half * 2 + 1) { wrong.push(`meets itself at ${p.x.toFixed(0)},${p.z.toFixed(0)}`); break; } }
    });
    const tight = 1 / Math.max(...track.at.map((p) => Math.abs(p.bend)));
    if (tight < 14) wrong.push(`bend of radius ${tight.toFixed(1)}`);
    if (Math.max(...track.at.map((p) => Math.abs(p.grade))) > 0.2) wrong.push('too steep');
    assert.deepEqual([...new Set(wrong)].slice(0, 12), []);
  });
  test(`${map.id}: wherever a car is put back, it can drive on`, () => {
    const wrong = [];
    for (let i = 20; i < track.count; i += 12) {
      const race = new Race(track, 9), car = new Car(race.grid(), map), person = new Person({ random: () => 0.5 });
      race.phase = 'racing'; race.mark = i; car.reset(race.rescue(solids), 2.5);
      for (let k = 0; k < 4 * 120; k++) { const input = person.step(car, track, race.mark); car.step({ ...input, steer: help(input.steer, car, race), wheel: input.steer }, solids, 1 / 120); race.step(car, 1 / 120); if ([...car.events.splice(0), ...race.events.splice(0)].some((e) => ['fell', 'lost'].includes(e.type))) { wrong.push(`lost again from ${i}`); break; } }
      if (race.progress < i + 40) wrong.push(`stuck at ${race.mark}, put back from ${i}`);
    }
    assert.deepEqual(wrong, []);
  });
  if (map.loose) test(`${map.id}: loose things stand beside the road, clear of everything`, () => {
    const wrong = [];
    for (const [model, , radius, , , spots] of map.loose(track)) for (const [x, z] of spots) {
      if (track.at.some((p) => p.y < 4 && Math.hypot(p.x - x, p.z - z) < track.edge + radius)) wrong.push(`${model} ${x},${z} on the road`);
      if ([...solids.walls(x, z, radius, 0.4, 3)].length) wrong.push(`${model} ${x},${z} inside something`);
    }
    assert.deepEqual(wrong, []);
  });
  for (const [name, traits] of Object.entries(PEOPLE)) test(`${map.id}: a ${name} player gets round`, () => {
    for (const seed of [1, 2]) {
      const { race, seen } = lap(map, traits, seed, 2);
      assert.ok(race.phase === 'done' && seen.fell === 0 && seen.missed <= (name === 'beginner' ? 1 : 0) && !seen.stuck.length, JSON.stringify({ seed, mark: race.mark, times: race.times, ...seen, hits: [...new Set(seen.hits)].slice(0, 10) }));
    }
  });
});
