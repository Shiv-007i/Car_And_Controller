// Comet: fifties convertible with tail fins, smiling grille and open cabin.
import * as THREE from 'three/webgpu';
import { box, cyl, lathe, mesh, paint, roundel, slab, taper } from '../shapes.js';

function lowerBody() {
  // Side view, nose at +z after rotation, wheel arches cut out and cabin dipped.
  const s = new THREE.Shape(), y0 = 0.40, yc = 0.56, R = 0.66;
  const a = Math.asin((yc - y0) / R), dx = Math.sqrt(R * R - (yc - y0) * (yc - y0));
  s.moveTo(-2.00, y0);
  s.lineTo(-1.35 - dx, y0); s.absarc(-1.35, yc, R, Math.PI + a, -a, true);
  s.lineTo(1.35 - dx, y0); s.absarc(1.35, yc, R, Math.PI + a, -a, true);
  s.lineTo(2.00, y0); s.lineTo(2.00, 0.88);
  s.quadraticCurveTo(1.94, 1.18, 1.35, 1.21); s.lineTo(0.70, 1.10);
  s.lineTo(0.62, 0.68); s.lineTo(-0.66, 0.68); s.lineTo(-0.74, 1.10);
  s.lineTo(-1.35, 1.21); s.lineTo(-1.98, 1.14); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.70, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.10, bevelSegments: 2, curveSegments: 14 });
  return g.translate(0, 0, -0.85).rotateY(-Math.PI / 2);
}

const sideSlab = (pts, d, b = 0.02) => slab(pts, d, b).translate(0, 0, -d / 2).rotateY(-Math.PI / 2);
const topSlab = (pts, d, b = 0.015) => slab(pts, d, b).translate(0, 0, -d / 2).rotateX(-Math.PI / 2);

export function comet(tint = '#E04F5F', number = 1) {
  const group = new THREE.Group();
  const shell = paint(tint, { rough: 0.30, coat: 1 }), cream = paint('#FFF1D6', { rough: 0.35, coat: 0.8 });
  const dark = paint('#1B2036', { rough: 0.42 }), chrome = paint('#E8EEF5', { rough: 0.18, metal: 0.9, coat: 0.6 });
  const brass = paint('#D9A441', { rough: 0.25, metal: 0.95 }), glass = paint('#28345C', { rough: 0.08, coat: 1 });
  const put = (g, m, x = 0, y = 0, z = 0, turn = [0, 0, 0]) => { const o = mesh(g, m, x, y, z); o.rotation.set(...turn); group.add(o); return o; };

  put(lowerBody(), shell);
  put(box(1.30, 0.58, 0.30, 0.08), shell, 0, 0.82, 2.04); // nose center
  put(box(1.16, 0.24, 0.08, 0.03), dark, 0, 0.74, 2.14); // grille recess
  put(slab([[-0.58, 0.80], [-0.28, 0.65], [0.28, 0.65], [0.58, 0.80], [0.52, 0.86], [0.24, 0.73], [-0.24, 0.73], [-0.52, 0.86]], 0.08, 0.02).translate(0, 0, -0.04), chrome, 0, 0, 2.18); // smiling grille
  put(box(1.32, 0.16, 0.18, 0.05), chrome, 0, 0.48, 2.18); // bumpers
  put(box(1.32, 0.16, 0.18, 0.05), chrome, 0, 0.48, -2.14);

  // Open cabin: two bench seats, dashboard, steering wheel, wraparound screen.
  const bench = [[-0.22, 0.70], [0.22, 0.70], [0.22, 0.84], [-0.06, 0.84], [-0.14, 1.08], [-0.26, 1.08]];
  put(sideSlab(bench, 1.32, 0.03), cream, 0, 0, 0.18);
  put(sideSlab(bench, 1.32, 0.03), cream, 0, 0, -0.42);
  put(box(1.36, 0.24, 0.24, 0.05), dark, 0, 1.04, 0.66);
  put(lathe([[0, 0], [0.025, 0], [0.025, 0.20], [0.16, 0.25], [0.16, 0.28], [0.13, 0.28], [0.13, 0.25], [0.025, 0.20]], 16), dark, 0.34, 1.08, 0.56, [-0.85, 0, 0]);
  const screen = [[-0.78, -0.34], [-0.46, -0.58], [0, -0.68], [0.46, -0.58], [0.78, -0.34], [0.72, -0.34], [0.42, -0.52], [0, -0.62], [-0.42, -0.52], [-0.72, -0.34]];
  const screenTop = screen.map(([x, y]) => [x * 0.92, y * 0.90 + 0.12]);
  put(taper(topSlab(screen, 0.38, 0.015), 0.92, 0.90, 0.12), glass, 0, 1.30, 0);
  put(topSlab(screenTop, 0.05, 0.015), chrome, 0, 1.50, 0);

  const fin = [[-0.85, 1.12], [-1.60, 1.48], [-2.20, 1.78], [-2.22, 1.50], [-2.02, 1.24], [-2.00, 1.08], [-0.85, 1.08]];
  const rocket = lathe([[0.01, -0.14], [0.09, -0.22], [0.12, -0.22], [0.12, 0.16], [0.06, 0.34], [0, 0.42]], 14);
  for (const s of [-1, 1]) {
    put(box(0.24, 0.42, 1.56, 0.05), shell, s * 0.83, 0.90, -0.02); // doors
    put(sideSlab(fin, 0.14, 0.03), shell, s * 0.82, 0, 0); // tail fins
    put(rocket, chrome, s * 0.82, 1.62, -1.98, [Math.PI / 2, 0, 0]); // rocket tips
    put(cyl(0.14, 0.15, 0.20, 16), chrome, s * 0.52, 0.96, 2.08, [Math.PI / 2, 0, 0]);
    put(box(0.05, 0.07, 3.65, 0.02), chrome, s * 0.955, 1.06, 0.02); // side spear
    put(box(0.20, 0.12, 0.14, 0.04), chrome, s * 1.02, 1.27, 0.56); // mirrors
    put(cyl(0.08, 0.08, 0.22, 12), brass, s * 0.42, 0.46, -2.14, [Math.PI / 2, 0, 0]);
    group.add(roundel(number, s, s * 0.965, 0.74, 0, 0.28));
  }
  return {
    group,
    lamps: [[-0.52, 0.96, 2.18], [0.52, 0.96, 2.18]], tails: [[-0.82, 1.62, -2.22], [0.82, 1.62, -2.22]],
    key: [0, 1.12, -2.14], aerial: [-0.80, 1.22, -1.35], pipes: [[-0.42, 0.46, -2.22], [0.42, 0.46, -2.22]],
  };
}
