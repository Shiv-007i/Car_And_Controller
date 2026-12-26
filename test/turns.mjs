// Dev only: every turn of a map, one line each: how tight, whether rails guard the outside, what stands on it, and how three kinds of players get through. node test/turns.mjs castle popup
import { help } from '../src/assist.js';
import { Car } from '../src/car.js';
import { Person } from '../src/driver.js';
import { course } from '../src/items/course.js';
import { MAPS } from '../src/maps/index.js';
import { Race } from '../src/race.js';

const PEOPLE = { beginner: { reaction: 280, hand: 160, tremor: 2.5, drifts: false, pace: 0.8 }, average: {}, good: { reaction: 120, hand: 350, tremor: 0.8 } };
/** [{ from, to, way, radius }] in samples. */
export function turns(track) {
  const out = []; let t = null;
  for (let i = 0; i <= track.count; i++) { const { bend } = track.get(i), on = Math.abs(bend) > 0.009; if (t && (!on || Math.sign(bend) !== t.way)) { if (t.to - t.from > 14) out.push({ ...t, radius: 1 / t.most }); t = null; } if (on) { t ??= { from: i, way: Math.sign(bend), most: 0 }; t.to = i; t.most = Math.max(t.most, Math.abs(bend)); } }
  return out;
}
if (process.argv[1].endsWith('turns.mjs')) for (const id of process.argv.slice(2)) {
  const map = MAPS[id], track = map.track(), solids = map.solids(track), c = course(track, solids), list = turns(track), pc = (i) => `${(i / track.count * 100).toFixed(0)}%`;
  console.log(`${id}: ${Math.round(track.length)} long, ${list.length} turns`);
  for (const [n, t] of list.entries()) {
    const mid = Math.round((t.from + t.to) / 2), bad = []; let off = 0, hits = 0, slow = 99;
    let open = 0; for (let i = t.from; i <= t.to; i += 4) { const p = track.get(i), r = t.way * (track.half + 0.8); if (!solids.rails.some((s) => Math.hypot(s.x - p.x - p.tz * r, s.z - p.z + p.tx * r) < 6)) open++; }
    for (const [who, traits] of Object.entries(PEOPLE)) for (const lane of [-0.6, 0, 0.6]) {
      let s = 7919 + n; const race = new Race(track, 9), car = new Car(race.grid(), map), person = new Person({ ...traits, lane: 0, random: () => ((s = (s * 16807) % 2147483647) / 2147483647) }), at = Math.max(20, t.from - 60), p = track.get(at), r = lane * track.half;
      race.phase = 'racing'; race.mark = at; car.reset({ x: p.x + p.tz * r, z: p.z - p.tx * r, y: Math.max(track.surface(p, r), solids.height(p.x, p.z, 14)), heading: p.heading }, 0.1); const v = who === 'beginner' ? 40 : 58; car.vx = p.tx * v; car.vz = p.tz * v;
      for (let k = 0; k < 8 * 120 && race.mark < t.to + 20; k++) { const w = person.step(car, track, race.mark); car.step({ ...w, steer: help(w.steer, car, race), wheel: w.steer }, solids, 1 / 120); race.step(car, 1 / 120); car.onRoad = race.off < track.half + 1.5; if (race.off > track.half + 1.5) off++; slow = Math.min(slow, Math.hypot(car.vx, car.vz)); for (const e of car.events.splice(0)) if (e.type === 'hit' && e.power > 0.45) hits++; if (race.events.splice(0).some((e) => e.type === 'lost')) { bad.push(who); break; } }
      if (race.mark < t.to && !bad.includes(who)) bad.push(`${who} stuck`);
    }
    const on = [...c.hazards.map((h) => [h.kind, h.i]), ...c.stacks.map((h) => ['blocks', h.i]), ...c.pins.map((h) => ['pins', h.i])].filter(([, i]) => i > t.from - 14 && i < t.to + 4).map(([k]) => k);
    console.log(`${String(n + 1).padStart(3)} ${pc(t.from).padStart(4)}-${pc(t.to).padEnd(4)} ${t.way > 0 ? 'right' : 'left '} radius ${t.radius.toFixed(0).padStart(3)}  open ${open}  off ${(off / 120 / 9).toFixed(1)}s  hard hits ${hits}  slowest ${slow.toFixed(0)}${on.length ? `  on it: ${[...new Set(on)]}` : ''}${bad.length ? `  <<< ${[...new Set(bad)].join(', ')}` : ''}`);
  }
}
