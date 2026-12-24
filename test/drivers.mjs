// Dev only: three kinds of players drive two laps of a map. node test/drivers.mjs [map ...]   Several maps run side by side.
import { fork } from 'node:child_process';
import { MAPS } from '../src/maps/index.js';
import { lap } from './lap.mjs';
const PEOPLE = { beginner: { reaction: 280, hand: 160, tremor: 2.5, drifts: false, pace: 0.8 }, average: {}, good: { reaction: 120, hand: 350, tremor: 0.8 } };
if (process.send) for (const [name, traits] of Object.entries(PEOPLE)) for (const seed of [1, 2]) {
  const { race, seen, track } = lap(MAPS[process.argv[2]], traits, seed, 2), where = race.phase === 'done' ? '' : ` STOPPED at ${(race.mark / track.count * 100).toFixed(0)}%`;
  console.log(`${process.argv[2].padEnd(10)} ${name.padEnd(8)} laps ${race.times.map((t) => t.toFixed(0)).join(' ').padEnd(6)} fell ${seen.fell} missed ${seen.missed} stuck ${seen.stuck.length} off ${seen.off.toFixed(1)}s hits ${seen.hits.length}${where}  ${[...new Set([...seen.stuck, ...seen.hits])].slice(0, 6).join(' ')}`);
} else for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(MAPS)) fork(import.meta.filename, [id]);
