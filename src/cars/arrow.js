// Key Arrow: a golden-age open-wheel racer with a cigar body and toy driver.
import * as THREE from 'three/webgpu';
import { box, cyl, lathe, mesh, paint, roundel, slab, taper, wire } from '../shapes.js';

function cigarBody() {
  // Lathe spun around Y, then tipped forward so +Y becomes +Z (nose).
  const pts = [
    [0.001, -2.14], [0.16, -2.06], [0.32, -1.75], [0.43, -1.15],
    [0.48, -0.35], [0.48, 0.35], [0.42, 1.05], [0.33, 1.72],
    [0.24, 2.08], [0.001, 2.12],
  ];
  return lathe(pts, 24).rotateX(Math.PI / 2).translate(0, 0.80, 0);
}

function sphere(r, cap = false) {
  const n = cap ? 6 : 10, a0 = cap ? 0 : -Math.PI / 2;
  return lathe(Array.from({ length: n }, (_, i) => {
    const a = a0 + (i / (n - 1)) * (Math.PI / 2 - a0);
    return [Math.max(0.001, Math.cos(a) * r), Math.sin(a) * r];
  }), 16);
}

export function arrow(tint = '#C8282B', number = 4) {
  const group = new THREE.Group();
  const shell = paint(tint, { rough: 0.30, coat: 1 }), cream = paint('#FFF1D6', { rough: 0.35, coat: 0.8 });
  const dark = paint('#1B2036', { rough: 0.42 }), chrome = paint('#E6ECF5', { rough: 0.16, metal: 0.92 });
  const brass = paint('#D9A441', { rough: 0.25, metal: 0.95 }), glass = paint('#28345C', { rough: 0.08, coat: 1 });
  const put = (g, m, x = 0, y = 0, z = 0, turn = [0, 0, 0]) => { const o = mesh(g, m, x, y, z); o.rotation.set(...turn); group.add(o); return o; };

  put(cigarBody(), shell);

  // Nose grille bezel, dark mesh & center bar
  put(cyl(0.24, 0.24, 0.08, 18), chrome, 0, 0.80, 2.09, [Math.PI / 2, 0, 0]);
  put(cyl(0.20, 0.20, 0.08, 16), dark, 0, 0.80, 2.12, [Math.PI / 2, 0, 0]);
  put(box(0.05, 0.34, 0.06, 0.02), chrome, 0, 0.80, 2.15);

  // Open cockpit, windscreen, steering wheel & headrest fin
  put(taper(box(0.62, 0.20, 0.78, 0.14), 0.96, 0.96), dark, 0, 1.21, -0.24);
  put(taper(box(0.50, 0.18, 0.08, 0.03), 0.84, 0.8), glass, 0, 1.36, 0.18, [-0.4, 0, 0]);
  put(cyl(0.11, 0.11, 0.03, 14), dark, 0, 1.30, -0.02, [0.95, 0, 0]);
  const fin = slab([[-1.56, 1.12], [-0.66, 1.24], [-0.70, 1.52], [-1.06, 1.48], [-1.56, 1.24]], 0.14, 0.03);
  put(fin.translate(0, 0, -0.07).rotateY(-Math.PI / 2), shell);

  // Round-headed toy driver with helmet and goggles (highest point <= 1.60)
  put(cyl(0.19, 0.22, 0.18, 14), cream, 0, 1.30, -0.28);
  put(sphere(0.13), cream, 0, 1.42, -0.28);
  put(sphere(0.145, true), dark, 0, 1.44, -0.29, [-0.12, 0, 0]);
  put(box(0.22, 0.07, 0.08, 0.03), glass, 0, 1.44, -0.17);

  // Leather bonnet straps & brass buckles
  put(cyl(0.47, 0.47, 0.07, 22), dark, 0, 0.80, 0.62, [Math.PI / 2, 0, 0]);
  put(cyl(0.42, 0.42, 0.07, 22), dark, 0, 0.80, 1.10, [Math.PI / 2, 0, 0]);
  put(box(0.10, 0.04, 0.10, 0.01), brass, 0, 1.27, 0.62);
  put(box(0.10, 0.04, 0.10, 0.01), brass, 0, 1.22, 1.10);

  // Side exhaust tubes, stalk headlamps, tail lamps, bullet mirrors & roundels
  for (const s of [-1, 1]) {
    put(wire([[s * 0.36, 0.78, 0.95], [s * 0.54, 0.62, 0.72], [s * 0.56, 0.48, 0.1], [s * 0.52, 0.46, -1.35], [s * 0.34, 0.46, -2.06]], 0.045, 22, 8), chrome);
    put(box(0.24, 0.06, 0.06, 0.02), chrome, s * 0.34, 0.82, 1.94);
    put(cyl(0.12, 0.12, 0.12, 14), cream, s * 0.44, 0.84, 2.04, [Math.PI / 2, 0, 0]);
    put(cyl(0.08, 0.08, 0.12, 12), cream, s * 0.22, 0.80, -2.05, [Math.PI / 2, 0, 0]);
    put(cyl(0.06, 0.04, 0.10, 10), chrome, s * 0.52, 1.26, 0.14, [Math.PI / 2, 0, 0]);
    group.add(roundel(number, s, s * 0.495, 0.80, -0.25, 0.24));
  }

  return {
    group,
    lamps: [[-0.44, 0.84, 2.11], [0.44, 0.84, 2.11]], tails: [[-0.22, 0.80, -2.12], [0.22, 0.80, -2.12]],
    key: [0, 0.80, -2.16], aerial: [-0.30, 1.08, -1.35], pipes: [[-0.34, 0.46, -2.06], [0.34, 0.46, -2.06]],
  };
}
