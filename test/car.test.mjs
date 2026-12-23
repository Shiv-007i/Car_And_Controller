import assert from 'node:assert/strict';
import test from 'node:test';
import { Car } from '../src/car.js';
import { Solids } from '../src/world/solids.js';

const idle = { steer: 0, gas: false, brake: false, drift: false };
const drive = (car, world, input, seconds) => { for (let i = 0; i < seconds * 120; i++) car.step({ ...idle, ...input }, world, 1 / 120); };
const setup = () => { const world = new Solids(1000, 1000); const car = new Car({ x: 0, z: 0, heading: 0 }); drive(car, world, {}, 1); return { world, car }; };

test('gas goes forward, brake stops, then reverses', () => {
  const { world, car } = setup();
  drive(car, world, { gas: true }, 3);
  assert.ok(car.z > 60 && car.speed > 35 && car.speed < 46.1, `speed ${car.speed}`);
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
test('gas and brake together while turning drifts, slides wide and refills nitro', () => {
  const { world, car } = setup();
  drive(car, world, { gas: true }, 2);
  car.nitro = 0;
  drive(car, world, { gas: true, brake: true, steer: 0.8 }, 1.2);
  assert.equal(car.drift, 1);
  assert.ok(Math.abs(car.side) > 6, `slide ${car.side}`);
  assert.ok(car.speed > 18, `keeps speed ${car.speed}`);
  drive(car, world, { gas: true }, 0.1);
  assert.equal(car.drift, 0);
  assert.ok(car.nitro > 0.35);
});
test('nitro is faster than flat out, uses a charge, and fades', () => {
  const { world, car } = setup();
  drive(car, world, { gas: true }, 3);
  assert.ok(car.fireNitro());
  drive(car, world, { gas: true }, 1.2);
  assert.ok(car.speed > 58, `nitro ${car.speed}`);
  assert.equal(car.nitro, 2);
  drive(car, world, { gas: true }, 5);
  assert.ok(car.speed < 48);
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
  for (let i = 0; i < 480; i++) { car.step({ ...idle, gas: true }, world, 1 / 120); highest = Math.max(highest, car.y); air = Math.max(air, car.airTime); }
  assert.ok(highest > 8 && air > 0.4, `height ${highest}, air ${air}`);
  assert.ok(car.grounded && car.y === 0);
});
test('falling off the desk brings the car back', () => {
  const world = new Solids(20, 20), car = new Car({ x: 0, z: 0, heading: 0 });
  drive(car, world, { gas: true }, 4.5);
  assert.ok(car.y > -13);
  assert.ok(Math.abs(car.z) < 60);
});
test('a drift survives rolling over low edges', () => {
  const { world, car } = setup();
  world.box(0, 100, 400, 60, 0.55);
  drive(car, world, { gas: true }, 1.6);
  drive(car, world, { gas: true, drift: true, steer: 0.4 }, 1.6);
  assert.ok(car.charge > 0.6, `charge ${car.charge}`);
});
test('braking cuts nitro at once', () => {
  const { world, car } = setup();
  drive(car, world, { gas: true }, 2); car.fireNitro(); drive(car, world, { gas: true }, 0.4);
  drive(car, world, { brake: true }, 1);
  assert.ok(car.speed < 5 && car.boost === 0);
});
