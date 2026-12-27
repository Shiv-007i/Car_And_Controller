// The road and everything that belongs to it: curbs, bridges, pillars, boost pads, jumps, rails and the start gate.
import * as THREE from 'three/webgpu';
import { abs, attribute, cameraPosition, cameraViewMatrix, color, dot, float, floor, fract, hash, max, mix, normalWorldGeometry, normalize, positionWorld, pow, reflect, reflector, smoothstep, step, time, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { Q } from '../quality.js';
import { ToyMaterial, grain, surroundings } from '../shader.js';
import { bake, box, cyl, mesh, paint } from '../shapes.js';

const THICK = 1.2;
/** How a road looks. Each world changes what it wants. */
export const ROAD = { base: '#8D8799', shoulder: '#A49EB0', line: '#FFF1D6', curbs: ['#FFF1D6', '#E2503B'], ink: '#1F2440', side: '#C98B57', post: '#C9973F', rails: ['#E2503B', '#FFF1D6'], glow: 0, rough: 0.88, bank: false, wet: 0.5 }; // wet: how much the road mirrors, on computers that can

/** mirror: what is reflected at the height `level`. */
function roadPaint(track, look, mirror, level) {
  const a = abs(attribute('across', 'float')), s = attribute('along', 'float'), half = float(track.half);
  const line = color(look.line);
  const pulp = grain(positionWorld.xz.mul(0.011)).r.sub(0.5).mul(0.3).add(grain(positionWorld.xz.mul(0.13)).a.sub(0.5).mul(0.09));
  const stripe = (at, w) => smoothstep(w + 0.05, w, abs(a.sub(at)));
  const lines = stripe(half.sub(0.75), 0.22).mul(0.9).max(step(a, float(0.2)).mul(step(fract(s.div(9)), float(0.5))).mul(0.8));
  // Tyres polish two tracks into the road, dirt gathers at its edges, and a fine speckle catches the eye up close.
  const patchy = grain(positionWorld.xz.mul(0.031)).r, worn = smoothstep(half.mul(0.3), 0, abs(a.sub(half.mul(0.42)))).mul(patchy.mul(0.9).add(0.25)), dirt = smoothstep(half.mul(0.72), half, a).mul(grain(positionWorld.xz.mul(0.05)).g);
  const speck = smoothstep(0.86, 0.96, grain(positionWorld.xz.mul(0.37)).a).mul(0.09), scuffed = smoothstep(0.35, 0.62, grain(positionWorld.xz.mul(0.09)).g.add(patchy.mul(0.25)));
  let c = mix(color(look.base).mul(pulp.add(1.02).sub(worn.mul(0.2)).sub(dirt.mul(0.26)).add(speck)), line, lines.mul(scuffed.mul(0.45).add(0.55)));
  // Corners get striped curbs, straights get plain edges.
  const curved = step(float(0.014), attribute('bend', 'float'));
  const curb = mix(color(look.curbs[0]), color(look.curbs[1]), step(0.5, fract(s.div(5))));
  c = mix(c, mix(color(look.shoulder), curb, curved), step(half, a));
  const q = floor(vec2(attribute('across', 'float').div(1.25), s.div(1.25)));
  const check = fract(q.x.add(q.y).mul(0.5)).mul(2);
  let paint = mix(c, mix(line, color(look.ink), check), step(s, float(3.75)).mul(step(a, half))), rough = float(look.rough).sub(worn.mul(0.3)), glow = look.glow ? line.mul(lines).mul(look.glow) : null;
  const more = {};
  if (!Q.mirror) {
    // The same road for weaker computers: stones as light and dark specks, slopes from two neighbours, and damp patches that mirror the photograph of the world.
    const p = positionWorld.xz.mul(0.71), near = smoothstep(48, 4, positionWorld.distance(cameraPosition)), here = grain(p), smooth = lines.mul(0.7).oneMinus();
    paint = paint.mul(here.g.mul(0.55).add(here.b.mul(0.45)).sub(0.48).mul(near).mul(smooth).mul(0.3).add(1));
    const slope = vec2(grain(p.add(vec2(1 / 256, 0))).g.sub(here.g), grain(p.add(vec2(0, 1 / 256))).g.sub(here.g)).mul(near).mul(smooth);
    const puddle = smoothstep(0.42, 0.66, grain(positionWorld.xz.mul(0.017)).r.add(worn.mul(0.12))), film = mix(0.35, 1, puddle).mul(look.wet);
    const up = normalize(normalWorldGeometry.sub(vec3(slope.x, 0, slope.y).mul(puddle.oneMinus().mul(0.6).add(0.08)))), eye = normalize(positionWorld.sub(cameraPosition)), graze = pow(max(eye.y.negate(), 0).oneMinus(), 4);
    glow = (glow ?? vec3(0)).add(surroundings(reflect(eye, up), mix(3.4, 1.2, puddle)).mul(graze.mul(0.7).add(0.04)).mul(film));
    if (look.walls) {
      // A street between houses, without drawing it twice: the mirrored ray is followed to the wall, and what hangs at that height is known: windows, lit boards, tall signs.
      const way = attribute('way', 'vec2'), ray = reflect(eye, up), left = ray.x.mul(way.y).sub(ray.z.mul(way.x)), ahead = dot(ray.xz, way), gap = mix(float(look.walls).add(attribute('across', 'float')), float(look.walls).sub(attribute('across', 'float')), step(0, left)), t = gap.div(abs(left).max(0.03)), high = ray.y.mul(t), u = s.add(ahead.mul(t)).add(step(0, left).mul(371));
      const some = (size, k) => hash(floor(u.div(size)).add(k).toUint()), between = (a, b, soft) => smoothstep(a - soft, a + soft, high).mul(smoothstep(b + soft, b - soft, high)), tint = (k) => mix(mix(color('#ffa14a'), color('#ff1440'), step(0.45, k)), color('#39d6c8'), step(0.75, k));
      const signs = tint(some(9, 11)).mul(step(0.45, some(9, 5))).mul(between(7.8, 10.6, 1.8)).mul(1.5).add(tint(some(27, 900)).mul(smoothstep(0.1, 0.05, abs(fract(u.div(27)).sub(0.5)))).mul(step(0.4, some(27, 77))).mul(between(13, 27, 4)).mul(2.2));
      const rooms = color('#ffb266').mul(between(1, 7, 2).mul(0.42).add(step(0.62, hash(floor(u.div(5.4)).add(floor(high.div(6.4)).mul(57)).add(4000).toUint())).mul(smoothstep(11, 14, high)).mul(0.3)));
      glow = glow.add(signs.add(rooms).mul(smoothstep(150, 25, t)).mul(graze.mul(0.75).add(0.05)).mul(mix(0.55, 1, puddle)).mul(look.wet).mul(0.62));
    }
    paint = paint.mul(film.mul(puddle.mul(0.3).add(0.12)).oneMinus());
    rough = rough.sub(puddle.mul(look.wet).mul(0.25));
  }
  if (Q.mirror) {
    // Close by you see the stones in the road: their slopes come from the difference between neighbouring grains.
    const p = positionWorld.xz.mul(0.43), d = 1 / 256, near = smoothstep(55, 5, positionWorld.distance(cameraPosition)), at = (x, y) => { const g = grain(p.add(vec2(x, y))); return g.g.mul(0.5).add(g.b.mul(0.35)).add(g.a.mul(0.15)); };
    const slope = vec2(at(d, 0).sub(at(-d, 0)), at(0, d).sub(at(0, -d))).mul(near), smooth = lines.mul(0.7).oneMinus(), stones = grain(p.mul(0.73)).b.mul(0.5).add(grain(p.mul(1.9)).b.mul(0.5));
    more.normalNode = normalize(cameraViewMatrix.mul(vec4(normalWorldGeometry.sub(vec3(slope.x, 0, slope.y).mul(smooth).mul(0.45)), 0)).xyz);
    paint = paint.mul(stones.sub(0.42).mul(near).mul(smooth).mul(0.2).add(1));
    // A damp film in the hollows mirrors the world. It lies flat, so it only works at the height where you drive.
    const flat = mirror.uvNode, eye = normalize(cameraPosition.sub(positionWorld)), graze = pow(max(eye.y, 0).oneMinus(), 4), here = smoothstep(1.1, 0.25, abs(positionWorld.y.sub(level)));
    const puddle = smoothstep(0.42, 0.66, grain(positionWorld.xz.mul(0.017)).r.add(worn.mul(0.12))), film = mix(0.35, 1, puddle).mul(here).mul(look.wet);
    mirror.uvNode = flat.add(slope.mul(0.03).mul(puddle.mul(0.75).oneMinus()));
    mirror.levelNode = mix(3.6, 1.7, puddle);
    const share = graze.mul(0.8).add(0.05).mul(film);
    paint = paint.mul(film.mul(puddle.mul(0.3).add(0.12)).oneMinus());
    glow = (glow ?? vec3(0)).add(mirror.rgb.min(5).mul(share));
    rough = rough.sub(puddle.mul(look.wet).mul(0.25));
  }
  return new ToyMaterial({ color: paint, rough, glow, ...more, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
}

const strip = (attributes, index) => {
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of attributes) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  g.setIndex(index);
  return g;
};

/** covers: tags of solid things that take the place of the paper road, such as the keyboard. */
export function buildRoad(track, solids, look = ROAD, covers = ['keys', 'book', 'ruler']) {
  const out = new THREE.Group(), E = track.edge, level = uniform(0), mirror = Q.mirror ? reflector({ resolutionScale: Q.mirror, generateMipmaps: true, bounces: false }) : null;
  const taken = solids.list.filter((s) => covers.includes(s.tag));
  const inside = (s, p) => { const dx = p.x - s.x, dz = p.z - s.z; return Math.abs(dx * s.cos - dz * s.sin) <= s.hw && Math.abs(dx * s.sin + dz * s.cos) <= s.hd; };
  const own = (p) => !taken.some((s) => inside(s, p));
  const pos = [], normal = [], across = [], along = [], way = [], bend = [], index = [], body = [], bodyIndex = [];
  const lift = (p) => track.surface(p, 0) > 0.05;
  for (let i = 0; i <= track.count; i++) {
    const p = track.get(i), n = new THREE.Vector3(-p.tz * p.lean, 1, p.tx * p.lean).addScaledVector(new THREE.Vector3(p.tx, 0, p.tz), -p.grade).normalize();
    for (const side of [-1, 1]) {
      const r = side * E, x = p.x + p.tz * r, z = p.z - p.tx * r, y = track.surface(p, r);
      pos.push(x, y + 0.05, z); normal.push(n.x, n.y, n.z);
      across.push(r); along.push(i * track.gap); way.push(p.tx, p.tz); bend.push(Math.abs(p.bend));
      const low = look.bank ? -0.2 : Math.max(-0.2, y - THICK);
      body.push(x, y + 0.02, z, x + p.tz * side * (look.bank ? (y - low) * 0.5 : 0), low, z - p.tx * side * (look.bank ? (y - low) * 0.5 : 0));
    }
    if (i === track.count) break;
    const q = track.get(i + 1);
    if (own(p) && own(q)) { const a = i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    if (lift(p) || lift(q)) {
      const a = i * 4, b = a + 4; // right top, right low, left top, left low
      bodyIndex.push(a, a + 1, b, b, a + 1, b + 1, a + 2, b + 2, a + 3, b + 2, b + 3, a + 3, a + 1, a + 3, b + 1, b + 1, a + 3, b + 3);
    }
  }
  const road = new THREE.Mesh(strip([['position', pos, 3], ['normal', normal, 3], ['across', across, 1], ['along', along, 1], ['way', way, 2], ['bend', bend, 1]], index), roadPaint(track, look, mirror, level));
  road.receiveShadow = true;
  out.add(road);
  if (mirror) {
    mirror.target.rotation.x = -Math.PI / 2;
    out.add(mirror.target);
    out.wet = (car) => { if (car.grounded) level.value += (car.y + 0.05 - level.value) * (Math.abs(car.y - level.value) > 4 ? 1 : 0.25); mirror.target.position.y = level.value; mirror.target.updateMatrixWorld(); };
    out.dry = () => mirror.dispose();
  }
  if (bodyIndex.length) {
    const g = strip([['position', body, 3]], bodyIndex).toNonIndexed();
    g.computeVertexNormals();
    const m = mesh(g, look.sideMaterial ?? paint(look.side, { rough: 0.8, side: THREE.DoubleSide }));
    out.add(m);
    if (!look.bank) out.add(pillars(track, look));
  }
  return out;
}

function pillars(track, look) {
  const g = new THREE.Group(), wood = paint(look.side, { rough: 0.8 }), trim = paint(look.post, { rough: 0.5 });
  let last = -99;
  track.at.forEach((p, i) => {
    const top = p.y - THICK;
    if (top < 2.4 || i - last < 15) return;
    // Not in the middle of a road passing underneath.
    if (track.at.some((q) => q.y < p.y - 5 && Math.hypot(q.x - p.x, q.z - p.z) < track.half * 2 + 3)) return;
    last = i;
    for (const s of [-1, 1]) {
      const r = s * track.half * 0.62, x = p.x + p.tz * r, z = p.z - p.tx * r;
      g.add(mesh(cyl(1.3, 1.5, top, 12), wood, x, top / 2, z), mesh(cyl(2.1, 2.3, 0.8, 14), trim, x, 0.4, z), mesh(cyl(1.9, 1.5, 0.8, 14), trim, x, top - 0.4, z));
    }
  });
  return bake(g);
}

/** Glowing arrows that run forwards. */
export function buildPads(track, tint = '#45E0FF') {
  const out = new THREE.Group();
  const m = new THREE.MeshBasicNodeMaterial({ polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const u = attribute('u', 'float'), v = attribute('v', 'float');
  const arrow = step(0.45, fract(v.mul(3).add(abs(u).mul(1.1)).sub(time.mul(2.2))));
  const frame = step(0.93, abs(u)).max(step(0.94, abs(v.sub(0.5)).mul(2)));
  m.colorNode = mix(color('#14224d'), color(tint).mul(3.2), arrow.max(frame));
  for (const pad of track.pads) {
    const pos = [], us = [], vs = [], index = [], R = track.half * 0.52, n = 6;
    for (let k = 0; k <= n; k++) {
      const p = track.get(pad - 3 + k);
      for (const s of [-1, 1]) { const r = s * R; pos.push(p.x + p.tz * r, track.surface(p, r) + 0.1, p.z - p.tx * r); us.push(s); vs.push(k / n); }
      if (k < n) { const a = k * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = strip([['position', pos, 3], ['u', us, 1], ['v', vs, 1]], index);
    g.computeVertexNormals();
    out.add(new THREE.Mesh(g, m));
  }
  return out;
}

/** A wedge to drive up, with arrows. Low end at local -z. */
export function wedge(w, d, h, tint, under = '#3E7C82') {
  const g = new THREE.Group(), slope = Math.atan2(h, d), len = Math.hypot(h, d), lean = new THREE.Group(), cream = paint('#F7E7C6');
  lean.add(mesh(box(w, 0.7, len, 0.25), paint(tint, { rough: 0.55 }), 0, -0.35, 0));
  for (const s of [-1, 1]) lean.add(mesh(box(w * 0.04, 0.12, len - 2, 0.04), cream, s * (w / 2 - w * 0.065), 0.02, 0));
  const k = Math.min(1, w / 28 + 0.1), n = Math.max(1, Math.round(len / 12));
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { // chevrons point the way up
    const c = mesh(box(7.4 * k, 0.12, 1.5 * k, 0.04), cream, s * 2.5 * k, 0.02, (i - (n - 1) / 2) * 7);
    c.rotation.y = s * 0.7; lean.add(c);
  }
  lean.rotation.x = -slope;
  lean.position.y = h / 2;
  g.add(lean, mesh(box(w * 0.89, h * 0.56, d * 0.3, 0.4), paint(under, { rough: 0.7 }), 0, h * 0.28, d * 0.34));
  return bake(g);
}

export function startGate(track, look = ROAD) {
  const g = new THREE.Group(), r = track.half + 4.5, brass = paint(look.post, { rough: 0.35, metal: look.post === ROAD.post ? 0.9 : 0 });
  for (const s of [-1, 1]) {
    g.add(mesh(cyl(1.5, 1.8, 1.6, 20), brass, 0, 0.8, s * r));
    for (let i = 0; i < 6; i++) g.add(mesh(cyl(0.72, 0.72, 2.7, 16), paint(look.rails[i % 2], { rough: 0.4 }), 0, 2.9 + i * 2.7, s * r));
    g.add(mesh(new THREE.SphereGeometry(1.15, 18, 12), brass, 0, 18.6, s * r));
  }
  const dark = paint(look.ink, { rough: 0.7 }), cream = paint('#FFF1D6', { rough: 0.7 });
  const cols = 16, w = (r * 2 - 1.4) / cols;
  for (let i = 0; i < cols; i++) for (let j = 0; j < 3; j++) g.add(mesh(new THREE.BoxGeometry(0.3, w, w), (i + j) % 2 ? dark : cream, 0, 15.6 - j * w - Math.sin((i + 0.5) / cols * Math.PI) * 0.8, (i - cols / 2 + 0.5) * w));
  const tints = ['#E2503B', '#F6C66D', '#3E7C82', '#7759A8'];
  for (let i = 0; i < 9; i++) { // bunting
    const t = (i + 0.5) / 9, f = mesh(cyl(0.02, 0.85, 1.7, 3), paint(tints[i % 4], { rough: 0.8, flat: true }), 0, 11.2 - Math.sin(t * Math.PI) * 0.9, (t - 0.5) * (r * 2 - 2));
    f.rotation.set(Math.PI, Math.PI / 2, 0); f.scale.z = 0.12; g.add(f);
  }
  const out = bake(g), p = track.get(0);
  out.position.set(p.x, track.surface(p), p.z);
  out.rotation.y = p.heading - Math.PI / 2;
  return out;
}

/** Sticks on pins, along the corners and the bridges. */
export function buildRails(rails, look = ROAD) {
  const g = new THREE.Group(), brass = paint(look.post, { rough: 0.35, metal: look.post === ROAD.post ? 0.9 : 0 });
  const [a, b] = look.rails.map((c) => paint(c, { rough: 0.55, glow: look.railGlow ?? 0 }));
  rails.forEach((r, i) => {
    const piece = new THREE.Group();
    piece.position.set(r.x, r.y, r.z);
    piece.rotation.set(-(r.rise ?? 0), r.turn, 0, 'YXZ');
    piece.add(mesh(new THREE.BoxGeometry(0.34, 1.05, r.length + 0.24), i % 2 ? a : b, 0, 1.75, 0));
    if (i % 2) piece.add(mesh(cyl(0.2, 0.24, 2.3, 8), brass, 0, 1.15, 0), mesh(cyl(0.55, 0.62, 0.22, 10), brass, 0, 0.11, 0));
    g.add(piece);
  });
  return bake(g);
}
