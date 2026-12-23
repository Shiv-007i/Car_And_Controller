// Key Roadster: the first car, a small coupe with a wing.
import * as THREE from 'three/webgpu';
import { box, cyl, mesh, paint, roundel, taper } from '../shapes.js';

function lowerBody() {
  // Side view, nose at +x, with round wheel arches cut out.
  const s = new THREE.Shape(), y0 = 0.36, arch = 0.62;
  s.moveTo(-2.02, y0 + 0.12);
  s.lineTo(-1.35 - arch, y0); s.absarc(-1.35, y0 + 0.08, arch, Math.PI, 0, true);
  s.lineTo(1.35 - arch, y0); s.absarc(1.35, y0 + 0.08, arch, Math.PI, 0, true);
  s.lineTo(2.08, y0 + 0.05); s.lineTo(2.14, 0.62);
  s.quadraticCurveTo(2.1, 0.92, 1.5, 1.04); s.lineTo(0.7, 1.14); s.lineTo(-1.5, 1.2);
  s.quadraticCurveTo(-2.05, 1.2, -2.1, 0.95); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.66, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.14, bevelSegments: 3, curveSegments: 14 });
  return g.translate(0, 0, -0.83).rotateY(-Math.PI / 2);
}

export function roadster(tint = '#1F6FEB', number = 1) {
  const group = new THREE.Group();
  const shell = paint(tint, { rough: 0.32, coat: 1 }), cream = paint('#FFF1D6', { rough: 0.35, coat: 0.8 });
  const dark = paint('#1B2036', { rough: 0.4 }), brass = paint('#D9A441', { rough: 0.25, metal: 0.95 }), glass = paint('#28345C', { rough: 0.08, coat: 1 });
  const put = (g, m, x = 0, y = 0, z = 0, turn = [0, 0, 0]) => { const o = mesh(g, m, x, y, z); o.rotation.set(...turn); group.add(o); return o; };

  put(lowerBody(), shell);
  put(taper(box(1.72, 0.74, 2.1, 0.12), 0.78, 0.66, 0.1), glass, 0, 1.44, -0.4);
  put(taper(box(1.4, 0.16, 1.5, 0.07), 0.94, 0.92), shell, 0, 1.86, -0.5);
  for (const s of [-1, 1]) { // pillars hold the roof visually
    put(box(0.09, 0.82, 0.12, 0.03), shell, s * 0.75, 1.47, -1.17, [0.3, 0, s * 0.2]);
    put(box(0.09, 0.9, 0.11, 0.03), shell, s * 0.75, 1.47, 0.32, [-0.52, 0, s * 0.2]);
    put(box(0.08, 0.76, 0.12, 0.03), shell, s * 0.77, 1.47, -0.46, [0, 0, s * 0.22]);
    put(box(0.26, 0.17, 0.2, 0.06), cream, s * 1.08, 1.24, 0.38);
    put(cyl(0.21, 0.21, 0.14, 18), cream, s * 0.62, 0.8, 2.12, [Math.PI / 2, 0, 0]);
    put(cyl(0.12, 0.12, 0.3, 12), brass, s * 0.42, 0.46, -2.12, [Math.PI / 2, 0, 0]);
    put(box(0.06, 0.5, 0.36, 0.03), dark, s * 0.62, 1.42, -1.86);
  }
  put(box(0.46, 0.035, 1.35, 0.015), cream, 0, 1.115, 1.12, [0.1, 0, 0]); // racing stripe
  put(box(0.44, 0.04, 1.2, 0.015), cream, 0, 1.955, -0.55);
  put(box(1.9, 0.1, 0.5, 0.05), cream, 0, 1.7, -1.94, [0.12, 0, 0]); // wing
  put(box(1.7, 0.2, 0.26, 0.08), cream, 0, 0.47, 2.14); // bumpers
  put(box(1.7, 0.2, 0.22, 0.08), cream, 0, 0.5, -2.12);
  put(box(0.78, 0.2, 0.1, 0.05), dark, 0, 0.76, 2.13);
  put(box(1.5, 0.22, 3.2, 0.05), dark, 0, 0.36, 0);
  for (const s of [-1, 1]) group.add(roundel(number, s, s * 0.985, 0.86, -0.08));
  return {
    group,
    lamps: [[-0.62, 0.8, 2.2], [0.62, 0.8, 2.2]], tails: [[-0.6, 0.88, -2.16], [0.6, 0.88, -2.16]],
    key: [0, 1.14, -2.1], aerial: [-0.68, 1.12, -1.55], pipes: [[-0.42, 0.46, -2.25], [0.42, 0.46, -2.25]],
  };
}
