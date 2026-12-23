// Key Bubble: a tiny round egg microcar with two-tone paint and luggage rack.
import * as THREE from 'three/webgpu';
import { box, cyl, mesh, paint, roundel, slab, taper } from '../shapes.js';

function lowerBody() {
  // Short rounded lower egg half with wheel arches cut out.
  const s = new THREE.Shape(), y0 = 0.40, arch = 0.66;
  s.moveTo(-1.94, y0 + 0.14);
  s.lineTo(-1.35 - arch, y0); s.absarc(-1.35, y0 + 0.16, arch, Math.PI, 0, true);
  s.lineTo(1.35 - arch, y0); s.absarc(1.35, y0 + 0.16, arch, Math.PI, 0, true);
  s.lineTo(1.94, y0 + 0.12);
  s.quadraticCurveTo(2.00, 1.02, 1.72, 1.18);
  s.lineTo(-1.76, 1.18);
  s.quadraticCurveTo(-2.00, 1.02, -1.94, y0 + 0.14);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.62, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.14, bevelSegments: 2, curveSegments: 12 });
  return g.translate(0, 0, -0.81).rotateY(-Math.PI / 2);
}

function chromeBelt() {
  // Egg-shaped chrome trim ring splitting the two-tone paint.
  const s = new THREE.Shape();
  s.moveTo(-0.98, -1.40);
  s.lineTo(-0.98, 1.38);
  s.quadraticCurveTo(-0.98, 1.80, 0, 1.80);
  s.quadraticCurveTo(0.98, 1.80, 0.98, 1.38);
  s.lineTo(0.98, -1.40);
  s.quadraticCurveTo(0.98, -1.82, 0, -1.82);
  s.quadraticCurveTo(-0.98, -1.82, -0.98, -1.40);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 14 });
  return g.rotateX(-Math.PI / 2).translate(0, 1.16, 0);
}

function upperDome() {
  // Rounded upper egg half peaking around y 1.88.
  const s = new THREE.Shape();
  s.moveTo(-1.68, 1.18);
  s.quadraticCurveTo(-1.60, 1.74, -0.15, 1.78);
  s.quadraticCurveTo(1.30, 1.76, 1.58, 1.18);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.40, bevelEnabled: true, bevelSize: 0.10, bevelThickness: 0.14, bevelSegments: 3, curveSegments: 14 });
  return g.translate(0, 0, -0.70).rotateY(-Math.PI / 2);
}

export function bubble(tint = '#F4B942', number = 5) {
  const group = new THREE.Group();
  const shell = paint(tint, { rough: 0.30, coat: 1 }), cream = paint('#FFF1D6', { rough: 0.35, coat: 0.8 });
  const dark = paint('#1B2036', { rough: 0.42 }), chrome = paint('#E6ECF5', { rough: 0.16, metal: 0.92 });
  const brass = paint('#D9A441', { rough: 0.25, metal: 0.95 }), glass = paint('#28345C', { rough: 0.08, coat: 1 });
  const put = (g, m, x = 0, y = 0, z = 0, turn = [0, 0, 0]) => { const o = mesh(g, m, x, y, z); o.rotation.set(...turn); group.add(o); return o; };

  put(lowerBody(), shell);
  put(chromeBelt(), chrome);
  put(upperDome(), cream);

  // Big curved front & side bubble glass + sunroof
  put(taper(box(1.80, 0.46, 1.96, 0.18), 0.88, 0.84, 0.04), glass, 0, 1.48, 0.68);
  put(box(0.84, 0.06, 0.68, 0.03), dark, 0, 1.87, -0.05);
  put(box(0.72, 0.05, 0.56, 0.02), glass, 0, 1.905, -0.05);

  // Four round fenders above y 1.20
  const fender = slab([[-0.38, 1.24], [-0.28, 1.36], [0.28, 1.36], [0.38, 1.24]], 0.16, 0.03).translate(0, 0, -0.08).rotateY(-Math.PI / 2);
  for (const s of [-1, 1]) {
    put(fender, shell, s * 0.96, 0, 1.35);
    put(fender, shell, s * 0.96, 0, -1.35);
  }

  // Luggage rack & vintage suitcase on the back slope below the key
  put(box(0.74, 0.05, 0.34, 0.02), chrome, 0, 0.72, -1.94);
  put(box(0.56, 0.22, 0.26, 0.04), brass, 0, 0.84, -1.96, [0.16, 0, 0]);
  put(box(0.08, 0.24, 0.29, 0.01), cream, 0, 0.84, -1.96, [0.16, 0, 0]);

  // Smile grille, bumpers, lamps, tails, mirrors, exhaust & roundels
  put(box(0.56, 0.14, 0.08, 0.04), dark, 0, 0.74, 2.00);
  put(box(1.30, 0.16, 0.18, 0.06), chrome, 0, 0.50, 2.04);
  put(box(1.30, 0.16, 0.18, 0.06), chrome, 0, 0.50, -2.04);
  put(cyl(0.06, 0.06, 0.22, 12), chrome, -0.36, 0.46, -2.02, [Math.PI / 2, 0, 0]);

  for (const s of [-1, 1]) {
    put(cyl(0.16, 0.16, 0.22, 16), cream, s * 0.52, 0.94, 2.00, [Math.PI / 2, 0, 0]);
    put(cyl(0.10, 0.10, 0.14, 14), cream, s * 0.56, 0.74, -2.04, [Math.PI / 2, 0, 0]);
    put(cyl(0.08, 0.06, 0.10, 12), chrome, s * 0.91, 1.32, 0.92, [Math.PI / 2, 0, 0]);
    group.add(roundel(number, s, s * 0.965, 0.86, -0.02, 0.32));
  }

  return {
    group,
    lamps: [[-0.52, 0.94, 2.12], [0.52, 0.94, 2.12]], tails: [[-0.56, 0.74, -2.12], [0.56, 0.74, -2.12]],
    key: [0, 1.58, -1.62], aerial: [-0.66, 1.34, -1.25], pipes: [[-0.36, 0.46, -2.13]],
  };
}
