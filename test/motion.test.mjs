import assert from 'node:assert/strict';
import test from 'node:test';
import { ShakeDetector, bankDegrees, shapeSteer } from '../kit/motion.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);
test('dipping the right end of the screen is positive in every way of holding the phone', () => {
  near(bankDegrees(20, 0, 90), 20);    // flat, top of phone to the left and lifted
  near(bankDegrees(-20, 0, 270), 20);  // flat, turned the other way round
  near(bankDegrees(0, 20, 0), 20);     // flat, portrait
  near(bankDegrees(0, -20, 180), 20);
  near(bankDegrees(20, -80, 90), 20);  // upright like a wheel
  near(bankDegrees(160, 80, 90), 20);  // past vertical, where the raw angles jump
});
test('steering curve: still hands go straight, full lock is reached and never passed', () => {
  assert.equal(shapeSteer(1.5), 0);
  assert.equal(shapeSteer(80), 1);
  assert.equal(shapeSteer(-80), -1);
  assert.ok(shapeSteer(12) > 0.1 && shapeSteer(12) < shapeSteer(20));
});
test('a real shake fires once; a single knock or a quick steer does not', () => {
  const s = new ShakeDetector();
  assert.equal(s.next(25, 0, 0, 1000), false);
  assert.equal(s.next(22, 0, 0, 1050), false);
  assert.equal(s.next(-24, 0, 0, 1130), true);
  assert.equal(s.next(24, 0, 0, 1230), false);
  assert.ok(s.isRough(1300) && !s.isRough(1600));
  const calm = new ShakeDetector();
  for (let i = 0; i < 50; i++) assert.equal(calm.next(Math.sin(i) * 8, 0, 0, i * 16), false);
});
