import assert from 'node:assert/strict';
import test from 'node:test';
const kept = {};
globalThis.localStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v); } };
let chip = 'NVIDIA GeForce RTX 4050 Laptop GPU';
globalThis.document = { createElement: () => ({ getContext: () => ({ getExtension: () => ({ loseContext() {} }), getParameter: () => chip }) }) };
const { LEVELS, Q, choose, fitting, guess, highest, learn } = await import('../src/quality.js');

test('the first guess goes by the name of the graphics chip', () => {
  const names = { 'RTX 4050 Laptop': 3, 'AMD Radeon RX 7600': 3, 'GTX 1650': 2, 'Intel(R) Iris(R) Xe': 1, 'Intel(R) UHD Graphics 620': 0, 'Google SwiftShader': 0, 'Apple M3 Max': 3, 'Apple M2': 1 };
  for (const [name, level] of Object.entries(names)) assert.equal(guess(name, 8), level, name);
});
test('measuring moves the level up or down one at a time, and always ends somewhere', () => {
  assert.equal(fitting(3, 12), 3); assert.equal(fitting(3, 30), 2); assert.equal(fitting(3, 90), 1); assert.equal(fitting(0, 90), 0); assert.equal(fitting(1, 3), 2); assert.equal(fitting(1, 3, 1), 1); assert.equal(fitting(3, 1), 3);
  for (const speed of [0.3, 1, 3, 9, 40]) { let level = 1, top = LEVELS.length - 1, n = 0; for (;; n++) { const next = fitting(level, speed * [1, 2.5, 6, 11][level], top); if (next === level) break; if (next < level) top = next; level = next; } assert.ok(n < 5, `${speed}: ${n}`); }
});
test('what suits this computer is remembered for its chip, but a limit does not last for ever', () => {
  choose('auto'); assert.equal(Q.name, 'Ultra');
  learn(2, 2); choose('auto'); assert.equal(Q.level, 2); assert.equal(highest(), 2);
  const f = JSON.parse(kept['tilt-graphics-fit']); kept['tilt-graphics-fit'] = JSON.stringify({ ...f, at: 0 }); assert.equal(highest(), 3);
  kept['tilt-graphics-fit'] = JSON.stringify({ ...f, chip: 'another' }); choose('auto'); assert.equal(Q.level, 3);
  kept['tilt-graphics-fit'] = 'nonsense'; choose('auto'); assert.equal(Q.level, 3);
  choose(1); assert.equal(Q.auto, false); assert.equal(Q.level, 1);
});
