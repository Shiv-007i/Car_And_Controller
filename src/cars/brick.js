// Brick: boxy off-road 4x4 with roof rack gear, winch, snorkel and flared arches.
import * as THREE from 'three/webgpu';
import { box, cyl, lathe, mesh, paint, roundel, slab, taper, wire } from '../shapes.js';

function lowerBody() {
  // Side view, nose at +z after rotation, round wheel arches cut out.
  const s = new THREE.Shape(), y0 = 0.40, yc = 0.56, R = 0.66;
  const a = Math.asin((yc - y0) / R), dx = Math.sqrt(R * R - (yc - y0) * (yc - y0));
  s.moveTo(-1.98, y0);
  s.lineTo(-1.35 - dx, y0); s.absarc(-1.35, yc, R, Math.PI + a, -a, true);
  s.lineTo(1.35 - dx, y0); s.absarc(1.35, yc, R, Math.PI + a, -a, true);
  s.lineTo(1.98, y0); s.lineTo(2.00, 1.14); s.lineTo(1.94, 1.24);
  s.lineTo(0.62, 1.28); s.lineTo(-1.98, 1.28); s.lineTo(-2.00, 1.18); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.66, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.10, bevelSegments: 2, curveSegments: 14 });
  return g.translate(0, 0, -0.83).rotateY(-Math.PI / 2);
}

const sideSlab = (pts, d, b = 0.02) => slab(pts, d, b).translate(0, 0, -d / 2).rotateY(-Math.PI / 2);

export function brick(tint = '#D97724', number = 1) {
  const group = new THREE.Group();
  const shell = paint(tint, { rough: 0.34, coat: 0.9 }), cream = paint('#FFF1D6', { rough: 0.35, coat: 0.8 });
  const dark = paint('#1B2036', { rough: 0.45 }), brass = paint('#D9A441', { rough: 0.25, metal: 0.95 });
  const glass = paint('#28345C', { rough: 0.08, coat: 1 });
  const put = (g, m, x = 0, y = 0, z = 0, turn = [0, 0, 0]) => { const o = mesh(g, m, x, y, z); o.rotation.set(...turn); group.add(o); return o; };

  put(lowerBody(), shell);
  put(taper(box(1.66, 0.66, 2.40, 0.06), 0.94, 0.94, 0.08), glass, 0, 1.60, -0.72);
  put(box(1.78, 0.14, 2.46, 0.06), cream, 0, 1.98, -0.76); // safari roof

  // Side window frames (A, B, C pillars) and flared upper arches.
  const frame = [[-1.90, 1.24], [0.50, 1.24], [0.42, 1.95], [0.28, 1.95], [0.36, 1.32], [-0.42, 1.32], [-0.42, 1.95], [-0.56, 1.95], [-0.56, 1.32], [-1.68, 1.32], [-1.68, 1.95], [-1.90, 1.95]];
  for (const s of [-1, 1]) {
    put(sideSlab(frame, 0.08, 0.02), shell, s * 0.82, 0, 0);
    put(box(0.24, 0.12, 1.30, 0.04), dark, s * 0.97, 1.28, 1.35);
    put(box(0.24, 0.12, 1.30, 0.04), dark, s * 0.97, 1.28, -1.35);
    put(box(0.18, 0.16, 0.12, 0.04), dark, s * 1.01, 1.42, 0.44);
    put(cyl(0.15, 0.15, 0.14, 16), cream, s * 0.50, 0.98, 2.06, [Math.PI / 2, 0, 0]);
    group.add(roundel(number, s, s * 0.945, 0.88, -0.05, 0.30));
  }

  put(box(1.28, 0.34, 0.10, 0.04), dark, 0, 0.98, 2.02); // grille
  put(box(1.32, 0.20, 0.24, 0.05), dark, 0, 0.50, 2.12); // bumpers
  put(box(1.32, 0.20, 0.22, 0.05), dark, 0, 0.50, -2.10);
  put(cyl(0.11, 0.11, 0.46, 14), brass, 0, 0.66, 2.12, [0, 0, Math.PI / 2]); // front winch
  put(cyl(0.08, 0.08, 0.24, 12), brass, 0.42, 0.46, -2.12, [Math.PI / 2, 0, 0]); // exhaust

  // Low offset spare wheel on back door so key has room.
  const spare = lathe([[0, -0.10], [0.18, -0.10], [0.22, -0.05], [0.30, -0.06], [0.30, 0.08], [0.18, 0.10], [0, 0.10]], 16);
  put(spare, dark, -0.28, 0.88, -2.02, [Math.PI / 2, 0, 0]);

  // Roof rack with rolled tent, jerry can and shovel, plus snorkel.
  const rack = [[-1.82, 2.04], [0.22, 2.04], [0.22, 2.16], [0.14, 2.16], [0.14, 2.09], [-1.74, 2.09], [-1.74, 2.16], [-1.82, 2.16]];
  put(sideSlab(rack, 1.48, 0.02), dark, 0, 0, 0);
  put(cyl(0.14, 0.14, 1.18, 14), cream, 0, 2.16, -0.24, [0, 0, Math.PI / 2]); // rolled tent
  put(box(0.32, 0.16, 0.44, 0.03), brass, -0.42, 2.15, -1.16); // jerry can
  const shovel = [[-0.03, 0.62], [0.03, 0.62], [0.03, 1.32], [0.13, 1.38], [0.11, 1.66], [-0.11, 1.66], [-0.13, 1.38], [-0.03, 1.32]];
  put(slab(shovel, 0.04, 0.01).translate(0, 0, -0.02).rotateX(-Math.PI / 2), brass, 0.40, 2.11, 0);
  put(wire([[0.90, 1.16, 0.96], [0.90, 1.24, 0.56], [0.88, 1.62, 0.48], [0.88, 2.02, 0.42], [0.88, 2.04, 0.54]], 0.055, 16, 10), dark); // snorkel

  return {
    group,
    lamps: [[-0.50, 0.98, 2.13], [0.50, 0.98, 2.13]], tails: [[-0.64, 1.04, -2.08], [0.64, 1.04, -2.08]],
    key: [0.38, 1.50, -2.06], aerial: [-0.78, 1.28, 0.95], pipes: [[0.42, 0.46, -2.22]],
  };
}
