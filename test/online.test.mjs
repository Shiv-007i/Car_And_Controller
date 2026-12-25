import assert from 'node:assert/strict';
import test from 'node:test';
import { help } from '../src/assist.js';
import { Car } from '../src/car.js';
import { bump, slipstream } from '../src/contact.js';
import { Bot } from '../src/driver.js';
import { Ghost, Recorder } from '../src/ghost.js';
import { MAPS } from '../src/maps/index.js';
import { Rival } from '../src/net/rival.js';
import { pack, unpack } from '../src/net/wire.js';
import { Race } from '../src/race.js';

const dice = (seed) => { let s = seed * 7919; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const track = MAPS.playroom.track(), solids = MAPS.playroom.solids(track);
function racer(place, seed) {
  const race = new Race(track, 2, place), bot = new Bot(place, dice(seed));
  race.alone = false; race.restartLap(); race.phase = 'racing';
  const car = new Car(race.grid());
  return { race, bot, car, input: {}, step(others) {
    this.input = bot.think(car, race);
    if (this.input.nitro) car.fireNitro();
    car.pull = slipstream(car, others) * bot.speed;
    car.step({ ...this.input, steer: help(this.input.steer, car, race), wheel: this.input.steer }, solids, 1 / 120);
    bump(car, others);
    race.step(car, 1 / 120);
    if (race.events.splice(0).some((e) => e.type === 'lost')) car.reset(race.rescue(solids));
    car.onRoad = race.off < track.half + 1.5;
  } };
}

test('a rival seen over the internet is close to where it really is, and moves smoothly', () => {
  const r = racer(0, 3), rival = new Rival({ id: 0 }), post = [], rand = dice(5);
  let clock = 0, sum = 0, worst = 0, n = 0, jerk = 0, last = null;
  for (let i = 0; i < 60 * 120; i++) {
    clock += 1000 / 120;
    r.step([]);
    if (i % 6 === 0 && rand() > 0.03) post.push({ due: clock + 85 + rand() * 40, data: pack([{ ...r.car, id: 0, time: Math.round(clock), lap: r.race.lap, mark: r.race.mark }]) }); // 85 to 125 ms late, some never arrive
    while (post.length && post[0].due <= clock) rival.hear(unpack(post.shift().data)[0]);
    if (i % 2) continue;
    const s = rival.update(clock, 1 / 60, solids);
    if (!s || i < 600) continue;
    const off = Math.hypot(s.x - r.car.x, s.z - r.car.z);
    sum += off; n++; worst = Math.max(worst, off);
    if (last) jerk = Math.max(jerk, Math.abs(Math.hypot(s.x - last.x, s.z - last.z) - Math.hypot(r.car.vx, r.car.vz) / 60));
    last = { x: s.x, z: s.z };
  }
  assert.ok(sum / n < 0.5 && worst < 4, `off by ${(sum / n).toFixed(2)} on average, ${worst.toFixed(2)} at worst (a car is 4.2 long)`);
  assert.ok(jerk < 0.75, `jumps of ${jerk.toFixed(2)}`);
});
test('a rival that goes quiet stops instead of driving through the wall', () => {
  const rival = new Rival({ id: 0 });
  rival.hear({ time: 0, x: 0, y: 0, z: 0, heading: 0, vx: 0, vz: 40, yaw: 0, slip: 0, steer: 0, grounded: false });
  for (let t = 0; t < 6000; t += 16) rival.update(t, 0.016);
  assert.ok(rival.shown.z < 40 * 0.5 && rival.quiet && rival.shown.vz === 0);
});
test('eight computer cars race each other: all finish, few get stuck, and the order changes', () => {
  const field = Array.from({ length: 8 }, (_, i) => racer(i, i + 11)), cars = field.map((f) => f.car);
  let bumps = 0, changes = 0, first = -1, fell = 0;
  for (let i = 0; i < 260 * 120 && field.some((f) => f.race.phase !== 'done'); i++) {
    for (const f of field) { f.step(cars.filter((c) => c !== f.car)); for (const e of f.car.events.splice(0)) { if (e.type === 'bump') bumps++; if (e.type === 'fell') { fell++; f.car.reset(f.race.rescue(solids)); } } }
    const lead = field.reduce((a, b) => (b.race.progress > a.race.progress ? b : a)); if (field.indexOf(lead) !== first) { first = field.indexOf(lead); changes++; }
  }
  const times = field.map((f) => f.race.times.reduce((a, b) => a + b, 0));
  assert.ok(field.every((f) => f.race.phase === 'done'), JSON.stringify(field.map((f) => [f.race.phase, f.race.lap, f.race.mark, f.car.x | 0, f.car.z | 0])));
  assert.ok(fell === 0 && bumps > 3 && changes > 2, JSON.stringify({ fell, bumps, changes }));
  assert.ok(Math.max(...times) - Math.min(...times) < 30, `spread ${times.map((t) => t.toFixed(0))}`);
});
test('cars cannot overlap, and a bump passes speed on', () => {
  const a = new Car({ x: 0, z: 0, heading: 0 }), b = new Car({ x: 0.4, z: 3.4, heading: 0 });
  Object.assign(a, { y: 0, vz: 40 }); Object.assign(b, { y: 0, vz: 20 });
  for (let i = 0; i < 30; i++) { const seen = { ...a }; bump(a, [b]); bump(b, [seen]); a.x += a.vx / 120; a.z += a.vz / 120; b.x += b.vx / 120; b.z += b.vz / 120; }
  assert.ok(b.vz > 24 && a.vz < 36, `${a.vz} ${b.vz}`); assert.ok(b.z - a.z > 3 || Math.abs(a.x - b.x) > 2, `${b.z - a.z}`);
  const high = new Car({ x: 0, z: 0, heading: 0 }); high.y = 12; high.vz = 40; bump(high, [{ ...b, x: 0, z: 1 }]); assert.equal(high.vz, 40); // one on the bridge, one below
  assert.ok(slipstream({ x: 0, z: 0, heading: 0 }, [{ x: 0.5, z: 8, vx: 0, vz: 40 }]) > 1.04); assert.equal(slipstream({ x: 0, z: 0, heading: 0 }, [{ x: 0, z: -8, vx: 0, vz: 40 }]), 1);
});
test('a ghost drives the recorded lap again, and knows how far ahead you are', () => {
  const r = racer(0, 21), rec = new Recorder(), seen = [];
  rec.start();
  for (let i = 0; i < 40 * 120; i++) { r.step([]); rec.add(r.car, r.race.clock, r.race.mark); if (i % 97 === 0) seen.push([r.race.clock, r.car.x, r.car.z, r.race.mark]); }
  const ghost = new Ghost(JSON.parse(JSON.stringify({ time: 40, car: 'scoop', marks: rec.marks, notes: [...rec.notes] })));
  for (const [t, x, z, mark] of seen.slice(4)) { const g = ghost.at(t); assert.ok(Math.hypot(g.x - x, g.z - z) < 0.6, `${t}: ${g.x - x} ${g.z - z}`); assert.ok(Math.abs(ghost.gap(t + 1, mark) - 1) < 0.5); }
  assert.equal(ghost.at(41), null); assert.ok(ghost.at(1).x !== undefined);
});
