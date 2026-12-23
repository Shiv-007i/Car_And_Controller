// Midnight: chopped hot rod with exposed engine, blower, side pipes and flames.
import * as THREE from 'three/webgpu';
import { box, cyl, mesh, paint, roundel, slab, taper, wire } from '../shapes.js';

function lowerBody() {
  // Side view, nose at +z after rotation, round wheel arches cut out.
  const s = new THREE.Shape(), y0 = 0.40, yc = 0.56, R = 0.66;
  const a = Math.asin((yc - y0) / R), dx = Math.sqrt(R * R - (yc - y0) * (yc - y0));
  s.moveTo(-1.98, y0);
  s.lineTo(-1.35 - dx, y0); s.absarc(-1.35, yc, R, Math.PI + a, -a, true);
  s.lineTo(1.35 - dx, y0); s.absarc(1.35, yc, R, Math.PI + a, -a, true);
  s.lineTo(1.98, y0); s.lineTo(2.00, 1.06); s.lineTo(1.84, 1.16);
  s.lineTo(1.35, 1.26); s.lineTo(0.55, 1.14); s.lineTo(-0.75, 1.22);
  s.lineTo(-1.35, 1.26); s.lineTo(-1.98, 1.18); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.64, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.10, bevelSegments: 2, curveSegments: 14 });
  return g.translate(0, 0, -0.82).rotateY(-Math.PI / 2);
}

const sideSlab = (pts, d, b = 0.02) => slab(pts, d, b).translate(0, 0, -d / 2).rotateY(-Math.PI / 2);

export function midnight(tint = '#1B1F3A', number = 1) {
  const group = new THREE.Group();
  const shell = paint(tint, { rough: 0.28, coat: 1 }), cream = paint('#FFF1D6', { rough: 0.35, coat: 0.8 });
  const dark = paint('#1B2036', { rough: 0.42 }), brass = paint('#D9A441', { rough: 0.25, metal: 0.95 });
  const glass = paint('#28345C', { rough: 0.08, coat: 1 }), tangerine = paint('#FF6A1A', { rough: 0.30, coat: 0.9 });
  const put = (g, m, x = 0, y = 0, z = 0, turn = [0, 0, 0]) => { const o = mesh(g, m, x, y, z); o.rotation.set(...turn); group.add(o); return o; };

  put(lowerBody(), shell);
  put(taper(box(1.58, 0.44, 1.54, 0.07), 0.82, 0.72, 0.12), glass, 0, 1.38, -0.82); // chopped cabin
  put(taper(box(1.40, 0.12, 1.18, 0.05), 0.92, 0.90), shell, 0, 1.61, -0.92); // low roof

  // Exposed engine block and tall intake blower on long bonnet.
  put(box(0.46, 0.24, 0.64, 0.04), dark, 0, 1.20, 1.02);
  const blower = [[0.78, 1.28], [1.26, 1.28], [1.26, 1.46], [1.34, 1.46], [1.34, 1.66], [0.92, 1.62], [0.78, 1.44]];
  put(sideSlab(blower, 0.34, 0.03), cream, 0, 0, 0);
  put(box(0.28, 0.12, 0.08, 0.02), dark, 0, 1.56, 1.37);

  put(box(0.76, 0.56, 0.16, 0.05), cream, 0, 0.74, 2.06); // hot rod grille
  put(box(0.58, 0.44, 0.18, 0.03), dark, 0, 0.74, 2.07);
  put(box(1.26, 0.14, 0.18, 0.05), cream, 0, 0.46, 2.16); // bumpers
  put(box(1.26, 0.14, 0.18, 0.05), cream, 0, 0.48, -2.10);

  const flame = [[1.92, 0.90], [1.72, 1.04], [1.54, 1.20], [1.35, 1.23], [1.16, 1.20], [0.94, 1.02], [0.48, 0.92], [0.74, 1.02], [0.36, 1.05], [0.76, 1.09], [0.52, 1.16], [1.35, 1.28], [1.82, 1.14], [1.92, 1.04]];
  for (const s of [-1, 1]) {
    put(taper(box(0.54, 0.46, 0.36, 0.05), 0.84, 0.75, 0.10), shell, s * 0.49, 1.38, -1.40); // sail panels for small rear window
    put(box(0.08, 0.48, 0.09, 0.02), shell, s * 0.70, 1.38, -0.10, [-0.32, 0, s * 0.18]);
    put(box(0.32, 0.16, 1.24, 0.06), shell, s * 0.96, 1.30, -1.35); // fat rear flares
    put(box(0.18, 0.14, 0.60, 0.03), brass, s * 0.24, 1.27, 1.02, [0, 0, -s * 0.40]); // valve covers
    put(wire([[s * 0.78, 0.92, 0.72], [s * 0.96, 0.46, 0.50], [s * 0.96, 0.44, -0.62]], 0.065, 16, 10), cream); // side pipes
    put(sideSlab(flame, 0.04, 0.008), tangerine, s * 0.93, 0, 0); // fender flames
    put(cyl(0.14, 0.15, 0.20, 16), cream, s * 0.54, 0.88, 2.08, [Math.PI / 2, 0, 0]);
    put(cyl(0.08, 0.08, 0.22, 12), brass, s * 0.42, 0.46, -2.12, [Math.PI / 2, 0, 0]);
    group.add(roundel(number, s, s * 0.935, 0.84, -0.22, 0.28));
  }
  return {
    group,
    lamps: [[-0.54, 0.88, 2.18], [0.54, 0.88, 2.18]], tails: [[-0.56, 0.96, -2.08], [0.56, 0.96, -2.08]],
    key: [0, 1.10, -2.14], aerial: [-0.78, 1.24, -1.68], pipes: [[-0.42, 0.46, -2.20], [0.42, 0.46, -2.20]],
  };
}
