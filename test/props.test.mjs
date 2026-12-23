// The models and the collision shapes in desk.js are separate, so check the sizes they agreed on.
import assert from 'node:assert/strict';
import test from 'node:test';
globalThis.self ??= globalThis;
const THREE = await import('three/webgpu');
const F = await import('../src/world/furniture.js'), S = await import('../src/world/stationery.js');

const WANT = { // width, height, depth; null where nothing depends on it
  pencil: [70, 3.6, 3.6], crayon: [26, 4, 4], eraser: [7, 3, 4], pushpin: [2.6, 3.2, 2.6], spool: [6, 6, 6], die: [3.4, 3.4, 3.4], sugarCube: [2.6, 2.6, 2.6],
  domino: [4, 7, 1.2], stickyNotes: [18, 2.4, 18], tapeRoll: [26, 26, 14], mug: [null, 24, 26], headphones: [null, 44, null], bookClosed: [36, 6, 50], puzzleCube: [null, 15, null],
};
for (const [name, want] of Object.entries(WANT)) test(`${name} stands on the desk at its agreed size`, () => {
  const box = new THREE.Box3().setFromObject((F[name] ?? S[name])('#C85B48'), true), size = box.getSize(new THREE.Vector3()).toArray();
  const text = `size ${size.map((v) => v.toFixed(2))}, bottom ${box.min.y.toFixed(2)}`;
  assert.ok(Math.abs(box.min.y) < 0.25, text);
  want.forEach((w, i) => w && assert.ok(Math.abs(size[i] - w) <= Math.max(0.3, w * 0.08), text));
});
