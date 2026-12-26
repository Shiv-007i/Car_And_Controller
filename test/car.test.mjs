import assert from 'node:assert/strict';
import test from 'node:test';
import { Car, TUNE } from '../src/car.js';
import { Suspension } from '../src/suspension.js';
import { Solids } from '../src/world/solids.js';
import { KEYS, desk } from '../src/maps/desk.js';

const idle = { steer: 0, gas: false, brake: false, drift: false };
const drive = (car, world, input, seconds, watch) => { for (let i = 0; i < seconds * 120; i++) { car.step({ ...idle, ...input }, world, 1 / 120); watch?.(car); } };
const setup = (gas = 0) => { const world = new Solids(4000, 4000); const car = new Car({ x: 0, z: 0, heading: 0 }); drive(car, world, {}, 1); if (gas) drive(car, world, { gas: true }, gas); return { world, car }; };
const radius = (car) => { const a = Math.atan2(car.vx, car.vz); return (world, input) => { drive(car, world, input, 0.25); const b = Math.atan2(car.vx, car.vz); return Math.hypot(car.vx, car.vz) * 0.25 / Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))); }; };

test('gas goes forward, brake stops, then reverses', () => {
  const { world, car } = setup(3);
  assert.ok(car.z > 60 && car.speed > 50 && car.speed < TUNE.topSpeed + 0.1, `speed ${car.speed}`);
  drive(car, world, { brake: true }, 0.7);
  assert.ok(Math.abs(car.speed) < 6, `after braking ${car.speed}`);
  drive(car, world, { brake: true }, 1.5);
  assert.ok(car.speed < -10);
});
test('steering right moves the car to its own right, left to its left', () => {
  for (const steer of [1, -1]) {
    const { world, car } = setup();
    drive(car, world, { gas: true, steer }, 0.8);
    assert.equal(Math.sign(-car.x), steer); // facing +z, right is -x
  }
});
test('a drift points the nose into the turn, keeps its speed and refills nitro', () => {
  for (const way of [1, -1]) {
    const { world, car } = setup(2.5);
    car.nitro = 0;
    drive(car, world, { gas: true, brake: true, steer: way }, 1.6);
    assert.equal(car.drift, way);
    assert.ok(car.slip * way > 0.55 && car.slip * way < 1, `slip ${car.slip}`);
    assert.ok(Math.hypot(car.vx, car.vz) > 27, 'keeps speed');
    drive(car, world, { gas: true }, 0.6);
    assert.equal(car.drift, 0);
    assert.ok(car.nitro > 0.6);
  }
});
test('steering in tightens a drift, steering out opens it', () => {
  const at = (steer) => { const { world, car } = setup(2.5); drive(car, world, { gas: true, drift: true, steer: 1 }, 0.5); drive(car, world, { gas: true, drift: true, steer }, 0.8); return radius(car)(world, { gas: true, drift: true, steer }); };
  const [tight, middle, wide] = [at(1), at(0.05), at(-0.5)];
  assert.ok(tight < 30 && tight < middle * 0.75 && middle < wide * 0.75, `${tight} ${middle} ${wide}`);
});
test('the drift carries on without the pedal while steering in, and straightening up ends it smoothly', () => {
  const { world, car } = setup(2.5);
  drive(car, world, { gas: true, drift: true, steer: 0.8 }, 0.4);
  drive(car, world, { gas: true, steer: 0.8 }, 1);
  assert.equal(car.drift, 1);
  let jerk = 0, last = car.yaw;
  drive(car, world, { gas: true }, 1.2, (c) => { jerk = Math.max(jerk, Math.abs(c.yaw - last)); last = c.yaw; });
  assert.ok(!car.sliding && Math.abs(car.slip) < 0.06, `slip ${car.slip}`);
  assert.ok(jerk < 0.6, `jerk ${jerk}`);
});
test('flicking the wheel swings the tail from one side to the other', () => {
  const { world, car } = setup(2.5);
  drive(car, world, { gas: true, drift: true, steer: 1 }, 0.8);
  drive(car, world, { gas: true, drift: true, steer: -1 }, 0.8);
  assert.equal(car.drift, -1);
  assert.ok(car.slip < -0.5, `slip ${car.slip}`);
});
test('nitro is faster than flat out, uses a charge, fades, and braking cuts it', () => {
  const { world, car } = setup(3);
  assert.ok(car.fireNitro());
  drive(car, world, { gas: true }, 1.2);
  assert.ok(car.speed > TUNE.topSpeed + 14, `nitro ${car.speed}`);
  assert.equal(car.nitro, 2);
  drive(car, world, { gas: true }, 5);
  assert.ok(car.speed < TUNE.topSpeed + 3);
  car.fireNitro(); drive(car, world, { gas: true }, 0.4); drive(car, world, { brake: true }, 1);
  assert.ok(car.speed < 5 && car.boost === 0);
});
test('walls stop the car at any speed and at any angle', () => {
  for (const rot of [0, 0.4, 1.1]) {
    const { world, car } = setup();
    world.box(0, 60, 80, 6, 10, { rot });
    drive(car, world, { gas: true }, 1.5); car.fireNitro(); drive(car, world, { gas: true }, 1);
    const lz = car.x * Math.sin(rot) + (car.z - 60) * Math.cos(rot), lx = car.x * Math.cos(rot) - (car.z - 60) * Math.sin(rot);
    assert.ok(Math.abs(lz) > 3 || Math.abs(lx) > 40, `inside the wall at rot ${rot}: ${lx}, ${lz}`);
  }
});
test('a ramp launches the car and it lands', () => {
  const { world, car } = setup();
  world.box(0, 60, 24, 34, 0, { h2: 7 });
  let highest = 0, air = 0;
  drive(car, world, { gas: true }, 4, () => { highest = Math.max(highest, car.y); air = Math.max(air, car.airTime); });
  assert.ok(highest > 8 && air > 0.4, `height ${highest}, air ${air}`);
  assert.ok(car.grounded && car.y === 0);
});
test('the keyboard can be driven onto from every open side, fast or slow, and drifted on', () => {
  for (const [x, z, heading] of [[KEYS.x + 40, KEYS.z + 40, Math.PI], [KEYS.x + 90, KEYS.z, -Math.PI / 2], [KEYS.x + 90, KEYS.z - 18, -Math.PI / 2], [KEYS.x + 82, KEYS.z + 34, -2.1]]) for (const run of [0, 20]) {
    const world = desk.solids(desk.track()), car = new Car({ x, z, heading });
    drive(car, world, {}, 1);
    car.vx = Math.sin(heading) * run; car.vz = Math.cos(heading) * run;
    let hits = 0, top = 0;
    drive(car, world, { gas: true }, run ? 0.9 : 1.3, (c) => { hits += c.events.splice(0).filter((e) => e.type === 'hit').length; top = Math.max(top, c.y); });
    assert.equal(hits, 0, `hit something from ${x}, ${z}`);
    assert.equal(top, KEYS.top, `never got on from ${x}, ${z}`);
    drive(car, world, { gas: true, drift: true, steer: 1 }, 0.4);
  }
});
test('falling off is reported', () => {
  const world = new Solids(20, 20), car = new Car({ x: 0, z: 0, heading: 0 });
  drive(car, world, { gas: true }, 4);
  assert.ok(car.events.some((e) => e.type === 'fell'));
});
test('the body leans out of the turn, dives under braking, and bounces before it settles', () => {
  const run = (lat, fwd, t, s = new Suspension()) => { let least = 1, most = -1; for (let i = 0; i < t * 60; i++) { s.step(lat, fwd, true, 1 / 60); least = Math.min(least, s.roll); most = Math.max(most, s.roll); } return { s, least, most }; };
  const right = run(50, 0, 3).s;
  assert.ok(right.roll > 0.18 && right.roll < 0.3, `lean ${right.roll}`); // turning right presses the left springs
  assert.ok(run(0, -60, 2).s.pitch > 0.07);
  const after = run(0, 0, 4, right);
  assert.ok(after.least < -0.05, `should swing past the middle, ${after.least}`);
  assert.ok(Math.abs(after.s.roll) < 0.01, 'and then rest');
  for (const dt of [1 / 144, 1 / 60, 1 / 12]) { const s = new Suspension(); for (let i = 0; i < 4 / dt; i++) s.step(Math.sin(i) * 400, 0, i % 9 > 2, dt); assert.ok(s.press.every((p) => Math.abs(p) <= 0.35)); }
});
test('no drift button: a brake tap with the gas down, or full lock at speed, lets the tail go; plain braking does not', () => {
  const after = (run) => { const { world, car } = setup(2.5); run((input, s) => drive(car, world, input, s)); return car; };
  const tap = after((go) => { go({ gas: true, steer: 0.6 }, 0.2); go({ gas: true, brake: true, steer: 0.6 }, 0.12); go({ gas: true, steer: 0.6 }, 0.6); });
  assert.equal(tap.drift, 1);
  assert.equal(after((go) => go({ gas: true, steer: 1 }, 0.7)).drift, 1);
  assert.equal(after((go) => go({ gas: true, steer: 0.7 }, 1.5)).drift, 0);
  assert.equal(after((go) => go({ brake: true, steer: 0.7 }, 0.5)).drift, 0);
  // Steering help may turn the wheels fully, but only the player's own hands start a slide.
  assert.equal(after((go) => go({ gas: true, steer: 1, wheel: 0.5 }, 1)).drift, 0);
});
test('lifting off the gas ends a slide, and a hard flick swings into the next one', () => {
  const { world, car } = setup(2.5);
  drive(car, world, { gas: true, brake: true, steer: 1 }, 0.2); drive(car, world, { gas: true, steer: 0.9 }, 0.6);
  assert.equal(car.drift, 1);
  drive(car, world, { gas: true, steer: -1 }, 0.5);
  assert.equal(car.drift, -1);
  drive(car, world, { steer: -0.6 }, 0.6);
  assert.equal(car.drift, 0);
});
test('a guardrail lets a car outside come back to the road, and keeps one on the road there', () => {
  const run = (from) => { const { world } = setup(); world.box(0, 0, 0.8, 400, 3.6, { tag: 'rail', road: 1 }); const car = new Car({ x: from, z: -100, heading: from > 0 ? -0.3 : 0.3 }); drive(car, world, { gas: true }, 3); return car.x; };
  assert.ok(run(-8) > 5, `from outside: ${run(-8)}`);
  assert.ok(run(8) > 1, `from the road: ${run(8)}`);
});
test('a car that slid to a halt can back away', () => {
  const car = new Car({ x: 0, z: 0, heading: 1.2 }), flat = { height: () => 0, *walls() {} }; Object.assign(car, { y: 0, grounded: true, sliding: true, slip: 0.4, vx: 0, vz: 0 });
  for (let i = 0; i < 120; i++) car.step({ steer: 0.6, brake: true }, flat, 1 / 120); assert.ok(car.speed < -5, String(car.speed)); assert.ok(Math.abs(car.heading - 1.2) < 1.6);
});
