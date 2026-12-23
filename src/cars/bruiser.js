// Key Bruiser: a burly pickup truck with an open bed, bull bar and stacks.
import * as THREE from 'three/webgpu';
import { box, cyl, mesh, paint, roundel, slab, taper, wire } from '../shapes.js';

function centerBody() {
  // Center chassis, cab base, lower cargo bed floor and tailgate between the wheels.
  const s = new THREE.Shape();
  s.moveTo(-1.98, 0.44);
  s.lineTo(-1.35 - 0.28, 0.44); s.absarc(-1.35, 0.56, 0.28, Math.PI, 0, true);
  s.lineTo(1.35 - 0.28, 0.44); s.absarc(1.35, 0.56, 0.28, Math.PI, 0, true);
  s.lineTo(1.98, 0.46); s.lineTo(1.98, 1.24); s.lineTo(0.0, 1.26);
  s.lineTo(-0.08, 0.94); s.lineTo(-1.82, 0.94); s.lineTo(-1.86, 1.28);
  s.lineTo(-1.98, 1.28); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.32, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 10 });
  return g.translate(0, 0, -0.66).rotateY(-Math.PI / 2);
}

function sideWall(xMid) {
  // Left or right pickup flank with full wheel arches cut out.
  const s = new THREE.Shape(), y0 = 0.42, arch = 0.66;
  s.moveTo(-1.98, y0 + 0.08);
  s.lineTo(-1.35 - arch, y0); s.absarc(-1.35, y0 + 0.14, arch, Math.PI, 0, true);
  s.lineTo(1.35 - arch, y0); s.absarc(1.35, y0 + 0.14, arch, Math.PI, 0, true);
  s.lineTo(1.98, y0 + 0.06); s.lineTo(1.98, 1.28); s.lineTo(-1.98, 1.28); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 12 });
  return g.translate(0, 0, -0.08).rotateY(-Math.PI / 2).translate(xMid, 0, 0);
}

function sideFender(xMid) {
  // Wide arch flares strictly above y 1.20.
  const out = [[-1.84, 1.24], [-1.62, 1.35], [-1.08, 1.35], [-0.86, 1.24], [0.86, 1.24], [1.08, 1.35], [1.62, 1.35], [1.84, 1.24]];
  return slab(out, 0.20, 0.03).translate(0, 0, -0.10).rotateY(-Math.PI / 2).translate(xMid, 0, 0);
}

export function bruiser(tint = '#E05A2B', number = 3) {
  const group = new THREE.Group();
  const shell = paint(tint, { rough: 0.34, coat: 0.9 }), cream = paint('#FFF1D6', { rough: 0.35, coat: 0.8 });
  const dark = paint('#1B2036', { rough: 0.42 }), chrome = paint('#E6ECF5', { rough: 0.16, metal: 0.92 });
  const wood = paint('#A66E38', { rough: 0.8 }), glass = paint('#28345C', { rough: 0.08, coat: 1 });
  const put = (g, m, x = 0, y = 0, z = 0, turn = [0, 0, 0]) => { const o = mesh(g, m, x, y, z); o.rotation.set(...turn); group.add(o); return o; };

  put(centerBody(), shell);
  for (const s of [-1, 1]) {
    put(sideWall(s * 0.83), shell);
    put(sideFender(s * 0.98), dark);
  }

  // High square cab, wrap-around glass, cream roof & 4-lamp light bar
  put(taper(box(1.80, 0.82, 1.28, 0.10), 0.93, 0.92, 0.04), shell, 0, 1.70, 0.50);
  put(taper(box(1.88, 0.46, 1.36, 0.06), 0.94, 0.93, 0.04), glass, 0, 1.74, 0.50);
  put(box(1.68, 0.12, 1.16, 0.05), cream, 0, 2.13, 0.46);
  put(box(1.50, 0.07, 0.14, 0.03), dark, 0, 2.21, 0.78);
  for (const x of [-0.51, -0.17, 0.17, 0.51]) put(cyl(0.09, 0.09, 0.12, 12), cream, x, 2.26, 0.82, [Math.PI / 2, 0, 0]);

  // Cargo bed: wooden crate and leaned spare tyre
  put(box(0.62, 0.46, 0.62, 0.04), wood, -0.30, 1.21, -0.78, [0, 0.16, 0]);
  put(cyl(0.34, 0.34, 0.22, 16), dark, 0.53, 1.29, -1.26, [0, 0, Math.PI / 2 - 0.26]);
  put(cyl(0.18, 0.18, 0.24, 12), cream, 0.53, 1.29, -1.26, [0, 0, Math.PI / 2 - 0.26]);

  // Front grille, bumpers, bull bar & rear/stack pipes
  put(box(1.16, 0.44, 0.12, 0.04), dark, 0, 0.96, 2.02);
  put(box(1.32, 0.20, 0.22, 0.06), chrome, 0, 0.52, 2.09);
  put(box(1.32, 0.18, 0.18, 0.06), chrome, 0, 0.52, -2.07);
  put(wire([[-0.52, 0.58, 2.14], [-0.52, 1.12, 2.22], [0.52, 1.12, 2.22], [0.52, 0.58, 2.14]], 0.055, 18, 8), chrome);

  for (const s of [-1, 1]) {
    put(wire([
      [s * 0.56, 0.46, -2.16], [s * 0.56, 0.46, -1.92], [s * 0.56, 0.74, -1.65], [s * 0.56, 0.74, -0.22],
      [s * 0.94, 1.28, -0.22], [s * 1.06, 2.24, -0.22], [s * 1.06, 2.30, -0.32],
    ], 0.055, 22, 8), chrome);
    put(cyl(0.13, 0.13, 0.10, 14), cream, s * 0.54, 1.06, 2.05, [Math.PI / 2, 0, 0]);
    put(box(0.12, 0.28, 0.10, 0.04), cream, s * 0.62, 1.06, -2.06);
    put(box(0.22, 0.18, 0.12, 0.04), dark, s * 0.96, 1.54, 0.96);
    group.add(roundel(number, s, s * 0.975, 0.88, 0.20));
  }

  return {
    group,
    lamps: [[-0.54, 1.06, 2.11], [0.54, 1.06, 2.11]], tails: [[-0.62, 1.06, -2.12], [0.62, 1.06, -2.12]],
    key: [0, 1.22, -2.04], aerial: [-0.74, 1.32, 1.55], pipes: [[-0.56, 0.46, -2.16], [0.56, 0.46, -2.16]],
  };
}
