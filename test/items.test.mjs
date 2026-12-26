import assert from 'node:assert/strict';
import test from 'node:test';
import { Bot } from '../src/driver.js';
import { across, course, laneOf, spot } from '../src/items/course.js';
import { KINDS, roll } from '../src/items/list.js';
import { RULES, Things } from '../src/items/things.js';
import { MAPS } from '../src/maps/index.js';
import { Car } from '../src/car.js';
import { help } from '../src/assist.js';
import { bump } from '../src/contact.js';
import { Race } from '../src/race.js';

const DT = 1 / 120, desk = MAPS.desk.track(), solids = MAPS.desk.solids(desk);
/** A race without graphics: the parts of Field that matter here. */
function field(map, track, count) {
  const f = { world: { track, solids: map === MAPS.desk ? solids : map.solids(track) }, time: 0, home: [], racers: [], order() { return [...this.racers].sort((a, b) => b.race.progress - a.race.progress); } };
  for (let i = 0; i < count; i++) { let s = 77 + i; const race = new Race(track, 2, i), rand = () => ((s = (s * 16807) % 2147483647) / 2147483647); race.alone = count === 1; race.restartLap(); race.phase = 'racing'; f.racers.push({ id: i, race, body: new Car(race.grid(), map), bot: new Bot(i, rand), seen: {}, input: {} }); }
  return f;
}
const at = (f, r, i, lane = 0) => { const p = spot(f.world.track, i, lane); Object.assign(r.body, { x: p.x, y: p.y, z: p.z, grounded: true }); r.race.mark = i; };

test('every track gets enough boxes and obstacles, on straight flat road, never too close together', () => {
  for (const map of Object.values(MAPS)) {
    const track = map.track(), rock = map.solids(track), c = course(track, rock), all = [...new Set(c.boxes.map((b) => b.i)), ...new Set(c.hazards.map((h) => h.i)), ...c.pins.map((p) => p.i), ...c.stacks.map((p) => p.i)].sort((a, b) => a - b);
    assert.ok(new Set(c.boxes.map((b) => b.i)).size >= 3 && c.hazards.length >= 3 && c.pins.length >= 1 && c.stacks.length >= 1 && c.hazards.some((h) => h.kind === 'bumper'), `${map.id}: ${c.boxes.length / 4} rows, ${c.hazards.length} obstacles, ${c.pins.length} pins`);
    all.forEach((i, k) => { const next = all[k + 1] ?? all[0] + track.count; assert.ok(next - i >= 70, `${map.id}: ${i} and ${next}`); assert.ok(track.get(i).y < 4 && track.pads.every((p) => Math.abs(p - i) > 20), `${map.id}: ${i}`); });
    assert.deepEqual(course(track, rock), c); // the same on every computer
  }
});
test('what crosses the road stays on it and always leaves room to pass', () => {
  for (const kind of ['roller', 'walker', 'mallet']) for (let t = 0; t < 20; t += 0.05) { const a = across({ kind, phase: 1, period: 5 }, 8.5, t); assert.ok(Math.abs(a.lane) < 8.5); if (kind !== 'mallet') assert.ok(8.5 + Math.abs(a.lane) > 5); }
});
test('the leader never draws what only the last should get, and luck reaches everything', () => {
  const draws = (place) => new Set(Array.from({ length: 2000 }, (_, i) => roll(place, i / 2000)));
  assert.ok(!draws(0).has('plane') && !draws(0).has('fizz')); assert.ok(draws(1).has('plane') && !draws(1).has('jam')); assert.equal(draws(0.5).size, KINDS.length); assert.equal(roll(1, 1), 'bubble');
});
test('a marble spins the car ahead once; then it is safe for a while', () => {
  const f = field(MAPS.desk, desk, 2), [a, b] = f.racers, things = new Things(f);
  things.hazards = []; at(f, a, 100); at(f, b, 120); a.item = 'marble'; a.itemAt = 0; f.time = 1;
  assert.ok(things.use(a)); assert.equal(a.item, null); assert.equal(things.use(a), false);
  for (let i = 0; i < 120 && !(b.body.dizzy > 0); i++) { f.time += DT; things.step(DT); }
  assert.ok(b.body.dizzy > 0 && !(a.body.dizzy > 0)); assert.equal(things.thrown.size, 0); assert.ok(things.twirl(b) >= 0);
  a.item = 'marble'; const until = f.time + 1; assert.ok(things.use(a)); while (f.time < until) { f.time += DT; things.step(DT); } assert.ok(!(b.spunAt > until - 1));
});
test('a bubble takes the hit, a spring jumps it, nitro shakes off the plane', () => {
  const f = field(MAPS.desk, desk, 2), [a, b] = f.racers, things = new Things(f); things.hazards = []; f.time = 1;
  const shoot = (kind, before) => { f.time += 5; at(f, a, 100); at(f, b, 125); b.safeUntil = 0; b.body.dizzy = 0; before?.(); a.item = kind; a.itemAt = 0; things.use(a); for (let i = 0; i < 200; i++) { f.time += DT; things.step(DT); if (!things.thrown.size) break; } return b.body.dizzy > 0; };
  assert.equal(shoot('marble', () => { b.item = 'bubble'; b.itemAt = 0; things.use(b); }), false); assert.equal(b.bubbleUntil, 0);
  assert.equal(shoot('marble', () => { b.body.y += 5; }), false);
  assert.equal(shoot('plane'), true); assert.equal(shoot('plane', () => { b.body.boost = 1; }), false);
  b.body.boost = 0; at(f, b, 97); f.time += 5; b.safeUntil = 0; b.body.dizzy = 0; at(f, a, 100); a.item = 'jam'; things.use(a); f.time += DT; things.step(DT); assert.ok(b.body.sticky > 0 && !(b.body.dizzy > 0));
});
test('news from the server is shown for the cars of others, and never spins our own twice', () => {
  const f = field(MAPS.desk, desk, 2), [a, b] = f.racers, sent = [], things = new Things(f, (m) => sent.push(m)); things.hazards = []; f.time = 3;
  a.item = 'jam'; a.itemAt = 0; things.use(a); assert.equal(things.thrown.size, 0); assert.equal(sent[0].t, 'item');
  things.hear({ do: 'use', id: 0, kind: 'jam', n: 4, mark: 50, lane: 0 }, 3); assert.equal(things.thrown.size, 1);
  delete b.body; things.hear({ do: 'hit', id: 1, n: 4 }, 3); assert.equal(things.thrown.size, 0); assert.equal(b.spunAt, 3);
  things.hear({ do: 'hit', id: 0, n: 0 }, 3); assert.equal(a.spunAt, undefined); things.hear({ do: 'box', id: 0, n: 1 }, 3); assert.equal(things.boxes[1].goneAt, 3); things.hear({ do: 'box', id: 0, n: 999 }, 3); things.hear({ do: 'use', id: 77, kind: 'jam', n: 9 }, 3);
});
test('five computer drivers get round with everything on the road', () => {
  const f = field(MAPS.desk, desk, 5), things = new Things(f), seen = {};
  for (let i = 0; i < 120 * 230 && f.racers.some((r) => r.race.phase !== 'done'); i++) {
    f.time += DT;
    const bodies = f.racers.map((r) => r.body);
    for (const r of f.racers) { const { body, race, bot } = r, w = bot.think(body, race); if (w.nitro) body.fireNitro(); body.step({ ...w, steer: help(w.steer, body, race), wheel: w.steer }, solids, DT); bump(body, bodies); race.step(body, DT); if ([...race.events.splice(0), ...body.events.splice(0)].some((e) => ['lost', 'fell'].includes(e.type))) body.reset(race.rescue(solids)); }
    things.step(DT); for (const e of things.events.splice(0)) seen[e.type] = (seen[e.type] ?? 0) + 1;
  }
  assert.ok(f.racers.every((r) => r.race.phase === 'done'), JSON.stringify(f.racers.map((r) => [r.race.lap, r.race.mark])));
  assert.ok(seen.got > 8 && seen.used > 6, JSON.stringify(seen)); assert.ok((seen.hit ?? 0) < 45, JSON.stringify(seen));
  console.log(JSON.stringify(seen), f.racers.map((r) => r.race.times.map((x) => x.toFixed(1)).join('/')).join('  '));
});
test('a paper plane goes for the first car that is still racing, not for one that is home', () => {
  const f = field(MAPS.desk, desk, 3), [a, b, c] = f.racers, things = new Things(f); f.time = 1; f.order = () => [a, b, c]; f.home = [0];
  const throwIt = (r) => { r.item = 'plane'; r.itemAt = 0; r.race.phase = 'racing'; assert.ok(things.use(r)); return [...things.thrown.values()].at(-1).to; };
  assert.equal(throwIt(c), 1); assert.equal(throwIt(b), 2); f.home = [0, 1]; assert.equal(throwIt(c), null);
});
test('a bumper throws the car back the way it came, without spinning it', () => {
  const f = field(MAPS.desk, desk, 1), [a] = f.racers, things = new Things(f), h = things.hazards.find((x) => x.kind === 'bumper'); f.time = 5; at(f, a, h.i, h.lane); const p = desk.get(h.i); a.body.x -= p.tx * 2; a.body.z -= p.tz * 2; a.body.vx = p.tx * 40; a.body.vz = p.tz * 40;
  things.step(DT); assert.ok(a.body.vx * p.tx + a.body.vz * p.tz < -5); assert.ok(!(a.body.dizzy > 0)); assert.equal(things.events.at(-1).type, 'boing');
});
test('a plane thrown by the leader flies back and gives a warning, and one jam catches one car', () => {
  const f = field(MAPS.desk, desk, 3), [a, b, c] = f.racers, things = new Things(f); things.hazards = []; things.boxes = []; f.time = 1; at(f, a, 400); at(f, b, 200); at(f, c, 100);
  a.item = 'plane'; a.itemAt = 0; assert.ok(things.use(a)); things.step(DT); assert.ok(!(b.body.dizzy > 0)); assert.ok(things.danger(b) > 100); for (let i = 0; i < 400 && !(b.body.dizzy > 0); i++) { f.time += DT; things.step(DT); } assert.ok(b.body.dizzy > 0);
  const net = new Things(f, () => {}); net.hazards = []; net.boxes = []; f.time = 50; for (const r of [b, c]) { r.safeUntil = 0; r.body.dizzy = r.body.sticky = 0; at(f, r, 97); } at(f, a, 700); net.hear({ do: 'use', id: 0, kind: 'jam', n: 1, mark: 100, lane: 0 }, 40); net.step(DT); assert.equal([b, c].filter((r) => r.body.sticky > 0).length, 1);
});
