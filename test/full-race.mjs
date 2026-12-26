// Dev only: six computer drivers race on every map with all items and obstacles, and everything that goes wrong is written down. node test/full-race.mjs [map ...]
import { fork } from 'node:child_process';
import { help } from '../src/assist.js';
import { Car } from '../src/car.js';
import { bump, slipstream } from '../src/contact.js';
import { Bot } from '../src/driver.js';
import { Things } from '../src/items/things.js';
import { MAPS } from '../src/maps/index.js';
import { Race } from '../src/race.js';

if (process.send) {
  const id = process.argv[2], map = MAPS[id], track = map.track(), solids = map.solids(track), DT = 1 / 120, at = {}, note = (what, r) => { const k = `${what} ${Math.floor(((r.race.mark % track.count) + track.count) % track.count / track.count * 50) * 2}%`; at[k] = (at[k] ?? 0) + 1; }; let done = 0, total = 0, slowest = 0, seen = {};
  for (let round = 0; round < 3; round++) {
    const f = { world: { track, solids }, time: 0, home: [], racers: [], order() { return [...this.racers].sort((a, b) => b.race.progress - a.race.progress); } };
    for (let i = 0; i < 6; i++) { let s = 77 + i * 31 + round * 1009; const race = new Race(track, 2, i), rand = () => ((s = (s * 16807) % 2147483647) / 2147483647); race.alone = false; race.restartLap(); race.phase = 'racing'; f.racers.push({ id: i, race, body: new Car(race.grid(), map), bot: new Bot(i, rand), seen: {}, input: {}, still: 0 }); }
    const things = new Things(f);
    for (let i = 0; i < 120 * 330 && f.racers.some((r) => r.race.phase !== 'done'); i++) {
      f.time += DT; const bodies = f.racers.map((r) => r.body);
      for (const r of f.racers) {
        const { body, race, bot } = r; if (race.phase === 'done') { body.x = 1e4; continue; }
        const w = bot.think(body, race); if (w.nitro) body.fireNitro(); body.pull = slipstream(body, bodies) * bot.speed; body.step({ ...w, steer: help(w.steer, body, race), wheel: w.steer }, solids, DT); bump(body, bodies.filter((b) => b !== body)); race.step(body, DT); body.onRoad = race.off < track.half + 1.5;
        for (const e of [...race.events.splice(0), ...body.events.splice(0)]) if (['lost', 'fell'].includes(e.type)) { note(e.type === 'fell' ? 'fell' : 'lost', r); body.reset(race.rescue(solids), 2.5); r.safeUntil = f.time + 3; break; }
        r.still = Math.hypot(body.vx, body.vz) < 2 && race.clock > 4 ? r.still + 1 : 0; if (r.still === 360) note('STUCK', r);
      }
      things.step(DT); for (const e of things.events.splice(0)) seen[e.type] = (seen[e.type] ?? 0) + 1;
    }
    for (const r of f.racers) { total++; if (r.race.phase === 'done') { done++; slowest = Math.max(slowest, ...r.race.times); } }
  }
  console.log(`${id.padEnd(10)} home ${done}/${total}  slowest lap ${slowest.toFixed(0)}  ${Object.entries(at).filter(([k, n]) => n > 1 || /STUCK/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, n]) => `${k}: ${n}`).join(', ') || 'clean'}   | ${JSON.stringify(seen)}`);
} else for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(MAPS)) fork(import.meta.filename, [id]);
