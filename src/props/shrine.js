// Small things of the shrine garden, made in code. The big ones come from the 3D Engine, see src/nature.
import * as THREE from 'three/webgpu';
import { cyl, lathe, mesh, paint } from '../shapes.js';

const ball = (r, n) => new THREE.SphereGeometry(r, n, n >> 1);
const random = (seed) => { let s = Math.max(1, Math.floor(seed * 9973) % 2147483647); return () => (s = (s * 16807) % 2147483647) / 2147483647; };

/** A mossy stone, about as high as size. */
export function rock(size = 5, seed = 1) {
  const r = random(seed), g = new THREE.Group(), lump = (s, x, z, y, color) => {
    const m = new THREE.IcosahedronGeometry(s, 2), p = m.attributes.position, bumps = Array.from({ length: 7 }, () => [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]);
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), k = 1 - bumps.reduce((a, b) => Math.max(a, (v.x * b[0] + v.y * b[1] + v.z * b[2]) / s / Math.hypot(...b) - 0.72), 0) * 0.9; p.setXYZ(i, v.x * k, Math.max(v.y * k * 0.78, -y), v.z * k); }
    m.computeVertexNormals(); g.add(mesh(m, paint(color, { rough: 0.92 }), x, y, z));
  };
  lump(size, 0, 0, size * 0.45, '#8a8790'); lump(size * 0.55, size * 0.8, size * 0.3, size * 0.25, '#7b7a84'); lump(size * 0.7, -size * 0.12, -size * 0.1, size * 0.72, '#6f8a4e');
  return g;
}
/** Bamboo stems with leaves at the top, 46 to 60 high. */
export function bamboo(count = 14) {
  const g = new THREE.Group(), r = random(count);
  for (let i = 0; i < count; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 5, x = Math.sin(a) * d, z = Math.cos(a) * d, h = 44 + r() * 14, green = ['#7fa84a', '#92b555', '#6d983f'][i % 3];
    const stem = new THREE.Group();
    stem.add(mesh(cyl(0.5, 0.62, h, 9), paint(green, { rough: 0.35, coat: 0.5 }), 0, h / 2, 0));
    for (let y = 5; y < h; y += 5.4) stem.add(mesh(cyl(0.66, 0.66, 0.24, 9), paint('#c9cf8a', { rough: 0.5 }), 0, y, 0));
    for (let k = 0; k < 9; k++) { const leaf = mesh(new THREE.SphereGeometry(1, 6, 4).scale(0.5, 0.12, 2.6).translate(0, 0, 2.3), paint(k % 2 ? '#8fbf4d' : '#6fa53f', { rough: 0.7 }), 0, h * (0.62 + k * 0.045), 0); leaf.rotation.set(0.35 + r() * 0.4, r() * 6.28, 0, 'YXZ'); stem.add(leaf); }
    stem.position.set(x, 0, z); stem.rotation.set((r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.12);
    g.add(stem);
  }
  return g;
}
/** A daruma: a round wishing doll that always stands up again. */
export function daruma(color = '#d8321f') {
  const g = new THREE.Group(), red = paint(color, { rough: 0.3, coat: 0.8 }), cream = paint('#fff1dc', { rough: 0.5 }), ink = paint('#1b1a22', { rough: 0.5 }), gold = paint('#e0a93a', { rough: 0.3, metal: 0.8 });
  g.add(mesh(lathe([[0, 0], [1.1, 0.04], [1.65, 0.6], [1.85, 1.4], [1.7, 2.3], [1.25, 3.1], [0.6, 3.55], [0, 3.65]], 28), red));
  const face = mesh(new THREE.SphereGeometry(1, 20, 12), cream, 0, 2.05, 1.1); face.scale.set(1.12, 0.95, 0.62); g.add(face);
  for (const s of [-1, 1]) { g.add(mesh(ball(0.3, 12), paint('#ffffff', { rough: 0.3 }), s * 0.45, 2.15, 1.6), mesh(ball(0.15, 10), ink, s * 0.45, 2.15, 1.83)); const brow = mesh(cyl(0.09, 0.13, 0.8, 8), ink, s * 0.5, 2.62, 1.52); brow.rotation.z = Math.PI / 2 - s * 0.35; g.add(brow); }
  const mouth = mesh(cyl(0.05, 0.05, 0.5, 6), ink, 0, 1.6, 1.68); mouth.rotation.z = Math.PI / 2; g.add(mouth);
  for (const x of [-0.7, 0, 0.7]) { const line = mesh(cyl(0.07, 0.07, 0.8, 6), gold, x, 0.85, 1.72 - Math.abs(x) * 0.28); line.rotation.x = -0.32; g.add(line); }
  return g;
}
