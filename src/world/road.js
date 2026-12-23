// The paper road and the start gate.
import * as THREE from 'three/webgpu';
import { abs, attribute, color, float, floor, fract, max, mix, mx_fractal_noise_float, mx_noise_float, positionWorld, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { bake, box, cyl, mesh, paint } from '../shapes.js';
import { POSTS } from './layout.js';

const CURB = 1.2;

export function buildRoad(track, solids) {
  // Rings of points across the road. It stops where the keyboard, books and ruler are the road.
  const own = (p) => !solids.list.some((s) => s.tag && s.tag !== 'rail' && solids.height(p.x, p.z, 9) > 0 && inside(s, p));
  const inside = (s, p) => { const dx = p.x - s.x, dz = p.z - s.z; return Math.abs(dx * s.cos - dz * s.sin) <= s.hw && Math.abs(dx * s.sin + dz * s.cos) <= s.hd; };
  const pos = [], across = [], along = [], bend = [], index = [];
  for (let i = 0; i <= track.count; i++) {
    const p = track.get(i);
    for (const side of [-1, 1]) {
      const r = side * (track.half + CURB);
      pos.push(p.x + p.tz * r, 0.05, p.z - p.tx * r);
      across.push(r); along.push(i * track.gap); bend.push(Math.abs(p.bend));
    }
    if (i < track.count && own(p) && own(track.get(i + 1))) { const a = i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  for (const [name, list] of Object.entries({ across, along, bend })) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 1));
  g.setIndex(index);

  const m = new THREE.MeshStandardNodeMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const a = abs(attribute('across', 'float')), s = attribute('along', 'float'), half = float(track.half);
  const cream = color('#FFF1D6'), red = color('#E2503B');
  const pulp = mx_noise_float(vec3(positionWorld.xz.mul(1.7), 2)).mul(0.05).add(mx_fractal_noise_float(vec3(positionWorld.xz.mul(0.09), 5), 3).mul(0.09));
  let c = color('#8D8799').mul(pulp.add(1));
  const line = (at, w) => smoothstep(w + 0.05, w, abs(a.sub(at)));
  c = mix(c, cream, line(half.sub(0.75), 0.22).mul(0.9));
  c = mix(c, cream, step(a, float(0.2)).mul(step(fract(s.div(9)), float(0.5))).mul(0.8));
  // Corners get striped curbs, straights get plain paper edges.
  const curved = step(float(0.014), attribute('bend', 'float'));
  const curb = mix(cream, red, step(0.5, fract(s.div(5))));
  c = mix(c, mix(color('#A49EB0'), curb, curved), step(half, a));
  const q = floor(vec2(attribute('across', 'float').div(1.25), s.div(1.25)));
  const check = fract(q.x.add(q.y).mul(0.5)).mul(2);
  c = mix(c, mix(cream, color('#1F2440'), check), step(s, float(3.75)).mul(step(a, half)));
  m.colorNode = c;
  m.roughnessNode = float(0.88);
  const road = new THREE.Mesh(g, m);
  road.receiveShadow = true;
  return road;
}

export function startGate() {
  const g = new THREE.Group(), r = POSTS.reach;
  for (const s of [-1, 1]) {
    g.add(mesh(cyl(1.5, 1.8, 1.6, 20), paint('#C9973F', { rough: 0.35, metal: 0.9 }), 0, 0.8, s * r));
    for (let i = 0; i < 6; i++) g.add(mesh(cyl(0.72, 0.72, 2.7, 16), paint(i % 2 ? '#E2503B' : '#FFF1D6', { rough: 0.4 }), 0, 2.9 + i * 2.7, s * r));
    g.add(mesh(new THREE.SphereGeometry(1.15, 18, 12), paint('#C9973F', { rough: 0.35, metal: 0.9 }), 0, 18.6, s * r));
  }
  const dark = paint('#1F2440', { rough: 0.7 }), cream = paint('#FFF1D6', { rough: 0.7 });
  const cols = 16, w = (r * 2 - 1.4) / cols;
  for (let i = 0; i < cols; i++) for (let j = 0; j < 3; j++) g.add(mesh(new THREE.BoxGeometry(0.3, w, w), (i + j) % 2 ? dark : cream, 0, 15.6 - j * w - Math.sin((i + 0.5) / cols * Math.PI) * 0.8, (i - cols / 2 + 0.5) * w));
  const tints = ['#E2503B', '#F6C66D', '#3E7C82', '#7759A8'];
  for (let i = 0; i < 9; i++) { // bunting
    const t = (i + 0.5) / 9, f = mesh(cyl(0.02, 0.85, 1.7, 3), paint(tints[i % 4], { rough: 0.8, flat: true }), 0, 11.2 - Math.sin(t * Math.PI) * 0.9, (t - 0.5) * (r * 2 - 2));
    f.rotation.set(Math.PI, Math.PI / 2, 0); f.scale.z = 0.12; g.add(f);
  }
  const out = bake(g);
  out.position.set(POSTS.x, 0, POSTS.z);
  return out;
}

/** Lolly sticks on brass pins. */
export function buildRails(rails) {
  const g = new THREE.Group(), brass = paint('#C9973F', { rough: 0.35, metal: 0.9 });
  rails.forEach((r, i) => {
    const piece = new THREE.Group();
    piece.position.set(r.x, r.y, r.z);
    piece.rotation.y = r.turn;
    piece.add(mesh(box(0.34, 1.05, r.length + 0.22, 0.16), paint(i % 2 ? '#E2503B' : '#FFF1D6', { rough: 0.55 }), 0, 1.75, 0));
    if (i % 2) piece.add(mesh(cyl(0.2, 0.24, 2.3, 10), brass, 0, 1.15, 0), mesh(cyl(0.55, 0.62, 0.22, 14), brass, 0, 0.11, 0));
    g.add(piece);
  });
  return bake(g);
}
