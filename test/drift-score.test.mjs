import assert from 'node:assert/strict';
import test from 'node:test';
import { DriftScore } from '../src/drift-score.js';

const slide = (score, drift, seconds, slip = 0.6) => { let won = null; for (let i = 0; i < seconds * 120; i++) won = score.step({ drift, slip: slip * drift, vx: 45, vz: 0 }, 1 / 120) ?? won; return won; };
test('linked slides multiply, and the chain is banked once the car has gone straight for a while', () => {
  const s = new DriftScore();
  assert.equal(slide(s, 1, 1.5), null);
  slide(s, 0, 1); slide(s, -1, 1.5);
  assert.equal(s.times, 2);
  const points = s.points, won = slide(s, 0, 3);
  assert.equal(won.times, 2);
  assert.ok(Math.abs(won.points - points * 2) < 25 && s.total === won.points && s.points === 0, JSON.stringify(won));
});
test('wiggling does not raise the multiplier, and a crash loses the chain', () => {
  const s = new DriftScore();
  for (let i = 0; i < 6; i++) slide(s, i % 2 ? 1 : -1, 0.2);
  assert.ok(s.times < 3, `× ${s.times}`);
  slide(s, 1, 2);
  assert.equal(s.crash(), true);
  assert.equal(slide(s, 0, 3), null); assert.equal(s.total, 0);
});
