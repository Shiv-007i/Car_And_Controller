import assert from 'node:assert/strict';
import test from 'node:test';
import { Car } from '../src/car.js';
import { Race } from '../src/race.js';
import { DOMINOES, LOOSE, desk } from '../src/maps/desk.js';
import { help } from '../src/assist.js';
import { Person, drive } from '../src/driver.js';

const track = desk.track(), solids = desk.solids(track);

test('the road is clear, stays on the desk and never touches itself', () => {
  track.at.forEach((p, i) => {
    for (const side of [-1, 0, 1]) {
      const x = p.x + p.tz * side * track.half, z = p.z - p.tx * side * track.half;
      assert.ok(Math.abs(x) < 298 && Math.abs(z) < 174, `off the desk at ${x}, ${z}`);
      const here = solids.height(p.x, p.z, 9);
      for (const w of solids.walls(x, z, 0.1, here + 1.4, here + 3)) if (w.solid.tag !== 'book') assert.fail(`blocked at ${x.toFixed(0)}, ${z.toFixed(0)} by ${JSON.stringify(w.solid)}`);
    }
    for (let j = i + 40; j < track.count - 40 + Math.min(0, i - 40); j++) { const q = track.at[j]; if (Math.hypot(p.x - q.x, p.z - q.z) < track.half * 2 + 1) assert.fail(`road overlaps at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`); }
  });
});

function run(laps, options, limit = 240) {
  const race = new Race(track, laps), car = new Car(race.grid());
  race.start();
  const seen = { hits: 0, fell: 0, drift: 0, slip: 0, off: 0, air: 0, where: [], finish: null };
  for (let i = 0; i < limit * 120 && race.phase !== 'done'; i++) {
    car.step(race.phase === 'racing' ? drive(car, track, race.mark, options) : { steer: 0 }, solids, 1 / 120);
    race.step(car, 1 / 120);
    car.onRoad = race.off < track.half + 1.5;
    for (const e of car.events.splice(0)) { if (e.type === 'hit') { seen.hits++; seen.where.push(`${car.x.toFixed(0)},${car.z.toFixed(0)}`); } if (e.type === 'fell') { seen.fell++; car.reset(race.grid()); } }
    if (car.drift) seen.drift += 1 / 120;
    seen.slip = Math.max(seen.slip, Math.abs(car.slip)); seen.off = Math.max(seen.off, race.off); seen.air = Math.max(seen.air, car.airTime);
  }
  return { race, car, seen };
}
test('a computer driver can finish the laps it was given, drifting, jumping and crossing the keys', () => {
  const { race, seen } = run(2, {});
  const text = JSON.stringify({ times: race.times, ...seen });
  assert.equal(race.phase, 'done', text);
  assert.equal(race.times.length, 2);
  assert.ok(seen.fell === 0 && seen.drift > 4 && seen.air > 0.2, text);
  assert.ok(race.times.every((t) => t > 15 && t < 60), text);
});
test('a careful driver who never drifts can finish too', () => {
  const { race, seen } = run(1, { drifts: false, pace: 0.8 });
  assert.equal(race.phase, 'done', JSON.stringify(seen));
});
const away = { x: 0, z: -400, vx: 0, vz: 0 }; // off every road
const follow = (race, from, to) => { const way = Math.sign(to - from); for (let i = from; i !== to; i += way) { const p = track.get(i); race.step({ x: p.x, z: p.z, vx: p.tx * 20 * way, vz: p.tz * 20 * way }, 0.02); } };
const begin = () => { const race = new Race(track, 3); race.start(); race.phase = 'racing'; race.clock = race.lapStart = 0; return race; };
const names = (race) => race.events.splice(0).map((e) => e.type);
test('a whole lap counts', () => {
  const race = begin(); follow(race, -6, track.count + 3);
  assert.deepEqual(names(race), ['lap']); assert.equal(race.lap, 2);
});
const beside = (i, out, v = 20) => { const p = track.get(i); return { x: p.x + p.tz * (track.half + out), z: p.z - p.tx * (track.half + out), vx: v, vz: 0 }; };
test('a car that skips a piece is sent back to where it left, and then the lap counts', () => {
  for (const [out, back] of [[100, 200], [60, 640], [420, 600]]) {
    const race = begin(); follow(race, -6, out); names(race); race.step(beside(out, 9), 0.1); const p = track.get(back); race.step({ x: p.x, z: p.z, vx: 1, vz: 1 }, 0.1);
    assert.deepEqual(race.events.splice(0), [{ type: 'lost', cut: true }], `cut from ${out} to ${back}`);
    const spot = race.rescue(solids); assert.ok(Math.abs(race.mark - (out - 11)) <= 1, `${race.mark}`); assert.ok(track.near(spot.x, spot.z, race.mark).off < 0.1);
    follow(race, race.mark, track.count + 3); assert.deepEqual(names(race), ['lap']);
  }
});
test('running wide or clipping a corner is forgiven', () => {
  const race = begin(); follow(race, -6, 200); for (let i = 0; i < 15; i++) race.step(beside(200, 8), 0.1); follow(race, 224, track.count + 3);
  assert.deepEqual(names(race), ['lap']);
});
test('a car that cannot come back is put on the road 15 units before the spot where it left, in the same lap', () => {
  const trouble = { 'far away': [away, 1], 'off for long': [beside(300, 8), 30], 'stuck beside the road': [beside(300, 8, 0), 15] };
  for (const [why, [car, steps]] of Object.entries(trouble)) {
    const race = begin(); follow(race, -6, track.count + 300); names(race); const { clock, lapStart } = race;
    for (let i = 0; i < steps - 1; i++) race.step(car, 0.1);
    if (steps > 1) assert.deepEqual(names(race), [], `${why}: too early`);
    race.step(car, 0.1); race.step(car, 0.1); assert.equal(names(race)[0], 'lost', why);
    race.rescue(solids); assert.deepEqual([race.lap, race.mark, race.lapStart, race.lost], [2, 289, lapStart, 0], why); assert.ok(race.clock > clock);
  }
});
test('driving backwards round the track earns nothing', () => {
  const race = begin(); follow(race, -6, -track.count - 20);
  assert.equal(race.times.length, 0);
});
test('restarting a lap keeps the lap number and the race clock, and starts the lap clock again', () => {
  const race = begin(); follow(race, -6, track.count + 100); names(race);
  const clock = race.clock; race.restartLap();
  assert.deepEqual([race.lap, race.times.length, race.clock, race.lapStart], [2, 1, clock, clock]);
  follow(race, -6, track.count + 3);
  assert.deepEqual(names(race), ['lap']); assert.ok(race.times[1] < race.clock - clock + 0.01);
});
test('guardrails line the corners and the way out of them, and stop a car that does not turn', () => {
  assert.ok(solids.rails.length > 60);
  const straight = track.at.filter((p, i) => [-12, -6, 0, 6, 12].every((k) => Math.abs(track.get(i + k).bend) < 0.01)), railed = straight.filter((p) => solids.rails.some((r) => Math.hypot(r.x - p.x, r.z - p.z) < track.half + 3));
  assert.ok(straight.length > 50 && railed.length < straight.length * 0.4, `${railed.length} of ${straight.length} straight samples have a rail`);
  for (const start of [100, 470, 1370]) for (const v of [30, 64]) {
    const p = track.get(start), car = new Car({ x: p.x, z: p.z, heading: p.heading });
    Object.assign(car, { y: 0, grounded: true, vx: p.tx * v, vz: p.tz * v });
    let met = false;
    for (let k = 0; k < 200; k++) { car.step({ steer: 0, gas: true }, solids, 1 / 120); const { off } = track.near(car.x, car.z, start, 5, 90); met ||= off > track.half - 0.5; assert.ok(off < track.half + 3.2, `through the rail from ${start} at ${v}: ${off}`); }
    assert.ok(met, `never reached the rail from ${start}`);
  }
});
test('lap choice stays in range and cannot change mid-race', () => {
  const race = new Race(track, 3);
  race.setLaps(0); assert.equal(race.laps, 1);
  race.setLaps(99); assert.equal(race.laps, 20);
  race.start(); race.setLaps(5); assert.equal(race.laps, 20);
});
test('nothing loose is left lying on the road or in a guardrail', () => {
  for (const [x, z] of [...Object.values(LOOSE).flat(), ...DOMINOES]) for (const r of solids.rails) assert.ok(Math.hypot(r.x - x, r.z - z) > 2, `rail at ${x}, ${z}`);
  for (const [x, z] of [...Object.values(LOOSE).flat(), ...DOMINOES]) for (const p of track.at) if (Math.hypot(p.x - x, p.z - z) < track.half + 1) assert.fail(`${x}, ${z}`);
});

const PEOPLE = { beginner: { reaction: 280, hand: 160, tremor: 2.5, drifts: false, pace: 0.8 }, average: {}, good: { reaction: 120, hand: 350, tremor: 0.8 } };
for (const [name, traits] of Object.entries(PEOPLE)) test(`a ${name} person with a phone can finish, without falling off or getting stuck`, () => {
  for (let seed = 1; seed <= 4; seed++) {
    let r = seed * 7919; const random = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    const race = new Race(track, 3), car = new Car(race.grid()), person = new Person({ ...traits, random });
    race.phase = 'racing';
    let fell = 0;
    for (let i = 0; i < 260 * 120 && race.phase !== 'done'; i++) {
      const input = person.step(car, track, race.mark);
      car.step({ ...input, steer: help(input.steer, car, race), wheel: input.steer }, solids, 1 / 120);
      race.step(car, 1 / 120);
      car.onRoad = race.off < track.half + 1.5;
      if (car.events.splice(0).some((e) => e.type === 'fell')) { fell++; car.reset(race.rescue(solids)); }
    }
    assert.ok(race.phase === 'done' && fell === 0 && race.times.every((s) => s < 90), JSON.stringify({ seed, times: race.times, fell }));
  }
});
test('steering help never fights a player who steers hard, and is off outside the race', () => {
  const race = new Race(track, 1), car = new Car(race.grid());
  Object.assign(car, { grounded: true, speed: 30, vx: 30 });
  assert.equal(help(0.5, car, race), 0.5);
  race.phase = 'racing';
  assert.ok(help(1, car, race) > 0.4 && help(-1, car, race) < -0.4);
});
test('driving beside or below the road gets nobody further', async () => {
  const { MAPS } = await import('../src/maps/index.js'), city = MAPS.playroom, road = city.track(), high = road.at.findIndex((p, i) => p.y > 2 && p.y < 4 && road.get(i + 60).y > 1.2);
  const cheat = (t, from, side, y) => { const race = new Race(t, 3); race.phase = 'racing'; race.mark = from; let lost = 0; for (let i = 0; i < 600; i++) { const p = t.get(from + i * 0.3); race.step({ x: p.x + p.tz * side, z: p.z - p.tx * side, y, grounded: true, vx: p.tx * 40, vz: p.tz * 40 }, 0.02); if (race.events.splice(0).some((e) => e.type === 'lost')) { lost++; break; } } return { gained: race.mark - from, lost }; };
  for (const [name, r] of Object.entries({ beside: cheat(track, 300, track.half + 4, 0), 'under the raised road': cheat(road, high, 0, 0) })) assert.ok(r.lost === 1 && r.gained < 12, `${name}: ${JSON.stringify(r)}`);
  // Dipping back onto the road for a moment does not start the patience again.
  const race = new Race(track, 3); race.phase = 'racing'; race.mark = 300; let at = 300, sent = false; for (let i = 0; i < 400 && !sent; i++) { at += 0.3; const p = track.get(at), side = i % 60 < 12 ? 0 : track.half + 4; race.step({ x: p.x + p.tz * side, z: p.z - p.tx * side, y: 0, grounded: true, vx: p.tx * 40, vz: p.tz * 40 }, 0.02); sent = race.events.splice(0).some((e) => e.type === 'lost'); } assert.ok(sent);
});
test('a race can be joined again where it was left', () => {
  const race = new Race(track, 3); race.start(); race.resume(70, 2, 400); assert.deepEqual([race.phase, race.lap, race.mark, race.clock, race.lapStart], ['racing', 2, 400, 70, 70]);
  const late = new Race(track, 3); late.start(); late.resume(4); assert.deepEqual([late.lap, late.mark, late.lapStart], [1, late.behind, 0]);
});
test('down from a bridge onto another part of the road, further back or further on: put back on the bridge', () => {
  for (const [from, to] of [[900, 300], [300, 900]]) { const race = begin(); race.mark = from; race.step(away, 0.02); names(race); const p = track.get(to); race.step({ x: p.x, z: p.z, y: 0, grounded: true, vx: 1, vz: 1 }, 0.02); assert.equal(names(race).at(-1), 'lost'); race.rescue(solids); assert.equal(race.mark, from - 10); }
});
test('no turn of the newest tracks is so tight that cars nearly stop in it', async () => {
  const { MAPS } = await import('../src/maps/index.js'); for (const id of ['castle', 'popup']) { const t = MAPS[id].track(), i = t.at.reduce((a, p, k) => (Math.abs(p.bend) > Math.abs(t.at[a].bend) ? k : a), 0); assert.ok(1 / Math.abs(t.at[i].bend) > 36, `${id}: radius ${(1 / Math.abs(t.at[i].bend)).toFixed(0)} at ${(i / t.count * 100).toFixed(0)}%`); }
});
