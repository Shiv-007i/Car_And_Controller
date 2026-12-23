// Key Scoop: a tall toy ice cream van with a striped awning and rooftop cone.
import * as THREE from 'three/webgpu';
import { box, cyl, lathe, mesh, paint, roundel, slab, taper } from '../shapes.js';

function lowerBody() {
  // Side view, nose at +x, with round wheel arches cut out.
  const s = new THREE.Shape(), y0 = 0.42, arch = 0.66;
  s.moveTo(-1.98, y0 + 0.08);
  s.lineTo(-1.35 - arch, y0); s.absarc(-1.35, y0 + 0.14, arch, Math.PI, 0, true);
  s.lineTo(1.35 - arch, y0); s.absarc(1.35, y0 + 0.14, arch, Math.PI, 0, true);
  s.lineTo(1.98, y0 + 0.06); s.lineTo(1.98, 1.24);
  s.lineTo(-1.98, 1.24); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.62, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.14, bevelSegments: 2, curveSegments: 12 });
  return g.translate(0, 0, -0.81).rotateY(-Math.PI / 2);
}

function scallopStrip() {
  // One full-width scalloped trim slab extruded across both roof sides.
  const out = [[-1.75, 2.16], [1.75, 2.16], [1.75, 2.08]];
  for (let i = 6; i >= 0; i--) {
    const z0 = -1.75 + i * 0.5, zc = z0 + 0.25;
    out.push([zc + 0.16, 2.01], [zc, 1.98], [zc - 0.16, 2.01], [z0, 2.08]);
  }
  return slab(out, 1.72, 0.02).translate(0, 0, -0.86).rotateY(-Math.PI / 2);
}

export function scoop(tint = '#5CC8D7', number = 2) {
  const group = new THREE.Group();
  const shell = paint(tint, { rough: 0.32, coat: 1 }), cream = paint('#FFF1D6', { rough: 0.35, coat: 0.8 });
  const dark = paint('#1B2036', { rough: 0.4 }), brass = paint('#D9A441', { rough: 0.25, metal: 0.95 }), glass = paint('#28345C', { rough: 0.08, coat: 1 });
  const put = (g, m, x = 0, y = 0, z = 0, turn = [0, 0, 0]) => { const o = mesh(g, m, x, y, z); o.rotation.set(...turn); group.add(o); return o; };

  put(lowerBody(), shell);
  put(taper(box(1.82, 0.84, 3.84, 0.12), 0.93, 0.96, 0.02), shell, 0, 1.64, -0.02);
  put(taper(box(1.74, 0.12, 3.66, 0.06), 0.94, 0.96), cream, 0, 2.10, -0.02); // cream roof
  put(scallopStrip(), cream);

  // Wrap-around cab glass + serving hatch and striped awning on +x side
  put(taper(box(1.84, 0.52, 1.06, 0.08), 0.93, 0.95), glass, 0, 1.66, 1.38);
  put(box(0.10, 0.48, 1.34, 0.03), dark, 0.89, 1.62, -0.46);
  put(box(0.24, 0.07, 1.44, 0.03), cream, 0.97, 1.34, -0.46);
  put(box(0.42, 0.07, 1.50, 0.03), cream, 1.00, 1.94, -0.46, [0, 0, -0.32]);
  for (const z of [-0.90, -0.02]) put(box(0.40, 0.06, 0.28, 0.02), shell, 1.01, 1.975, z, [0, 0, -0.32]);

  // Round rear doors & porthole windows
  for (const s of [-1, 1]) {
    put(box(0.70, 1.00, 0.08, 0.16), cream, s * 0.39, 1.28, -1.94);
    put(cyl(0.17, 0.17, 0.08, 14), glass, s * 0.39, 1.58, -1.97, [Math.PI / 2, 0, 0]);
    put(cyl(0.14, 0.14, 0.12, 16), cream, s * 0.48, 0.94, 2.12, [Math.PI / 2, 0, 0]);
    put(box(0.14, 0.24, 0.10, 0.04), cream, s * 0.56, 0.80, -2.06);
    put(box(0.24, 0.18, 0.12, 0.04), cream, s * 0.97, 1.48, 1.68); // mirrors above y 1.2
  }

  // Rooftop waffle cone with two stacked scoops peaking at y 2.75
  put(cyl(0.21, 0.03, 0.30, 16), brass, 0, 2.30, -0.15);
  const scoopProfile = (r) => Array.from({ length: 10 }, (_, i) => {
    const a = (i / 9) * Math.PI - Math.PI / 2;
    return [Math.max(0.001, Math.cos(a) * r), Math.sin(a) * r];
  });
  put(lathe(scoopProfile(0.20), 18), cream, 0, 2.47, -0.15);
  put(lathe(scoopProfile(0.15), 18), shell, 0.04, 2.60, -0.10);

  // Nose pod, grille, bumpers, exhaust
  put(box(1.24, 0.50, 0.22, 0.08), shell, 0, 0.92, 2.02);
  put(box(0.68, 0.22, 0.08, 0.03), dark, 0, 0.82, 2.12);
  put(box(1.30, 0.18, 0.20, 0.06), cream, 0, 0.46, 2.09);
  put(box(1.30, 0.18, 0.18, 0.06), cream, 0, 0.46, -2.07);
  put(cyl(0.075, 0.075, 0.24, 12), brass, -0.44, 0.46, -2.06, [Math.PI / 2, 0, 0]);

  for (const s of [-1, 1]) group.add(roundel(number, s, s * 0.965, 0.86, 0.0));
  return {
    group,
    lamps: [[-0.48, 0.94, 2.19], [0.48, 0.94, 2.19]], tails: [[-0.56, 0.80, -2.12], [0.56, 0.80, -2.12]],
    key: [0, 1.48, -2.03], aerial: [-0.70, 2.16, -1.55], pipes: [[-0.44, 0.46, -2.18]],
  };
}
