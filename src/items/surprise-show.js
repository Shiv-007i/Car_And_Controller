// How the surprises look. What they do is in surprise.js.
import * as THREE from 'three/webgpu';
import { abs, color, float, length, mix, positionLocal, sin, smoothstep, step, time, uniform, uv, vec2 } from 'three/tsl';
import { ToyMaterial, grain } from '../shader.js';
import { bake, box, cyl, mesh, paint, slab } from '../shapes.js';
import { Q } from '../quality.js';
import { PAD, shore } from './surprise.js';

const ball = (r, n = 20) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
const still = (g) => { const b = bake(g); b.traverse((o) => { o.castShadow = true; }); return b; };

const MAKE = {
  train({ half }) {
    const g = new THREE.Group(), wagons = [0, 1, 2].map(() => { const w = new THREE.Group(); w.visible = false; g.add(w); return w; }), lamps = [];
    import('../props/playroom.js').then((p) => { wagons[0].add(still(p.trainEngine())); wagons[1].add(still(p.trainCar('#F2B632'))); wagons[2].add(still(p.trainCar('#3FA68F'))); wagons.forEach((w) => w.children[0].scale.setScalar(0.62)); });
    const wood = paint('#B9794B', { rough: 0.7 }), red = paint('#D9503B', { rough: 0.5 }), cream = paint('#FFF1D6', { rough: 0.6 }), dark = paint('#1b1630', { rough: 1 }), steel = paint('#B9C2D6', { rough: 0.3, metal: 0.9 }), track = new THREE.Group();
    for (const z of [-2.2, 2.2]) track.add(mesh(box((half + 17) * 2, 0.24, 0.5, 0.1), steel, 0, 0.16, z)); for (let x = -half - 16; x <= half + 16; x += 3.2) track.add(mesh(box(1.3, 0.16, 6.6, 0.06), wood, x, 0.08, 0)); // rails and sleepers
    for (const s of [-1, 1]) { // a tunnel of building blocks at each end
      const x = s * (half + 18); for (const z of [-6.6, 6.6]) track.add(mesh(box(11, 13, 3.4, 0.4), z > 0 ? red : cream, x, 6.5, z)); track.add(mesh(box(11, 3.6, 16.6, 0.4), paint('#3FA68F', { rough: 0.5 }), x, 14.8, 0), mesh(box(1, 13, 10, 0.1), dark, x + s * 4, 6.5, 0), mesh(slab([[-6, 0], [6, 0], [0, 6]], 10, 0.2).rotateY(Math.PI / 2), red, x - 5, 16.6, 0));
      for (const z of [-11, 11]) { track.add(mesh(cyl(0.3, 0.4, 8, 10), cream, s * (half + 5), 4, z), mesh(box(0.5, 1, 6, 0.2), red, s * (half + 5), 6.4, z)); const l = mesh(ball(0.75, 12), new THREE.MeshBasicNodeMaterial(), s * (half + 5), 8.4, z); lamps.push(l); g.add(l); }
    }
    g.add(still(track)); const on = uniform(0); lamps.forEach((l, i) => { l.material.colorNode = mix(color('#4a1414'), color('#ff3b2a').mul(6), on.mul(step(0, sin(time.mul(11).add(i % 2 * Math.PI))))); });
    return { group: g, update(a, parts) { on.value = a === null ? 0 : 1; wagons.forEach((w, k) => { const x = a === null || a < 0 ? 99 : a * 32 - (half + 15) - k * 13; w.visible = Math.abs(x) < half + 17; w.position.set(x, 0.2, 0); w.rotation.y = 0; }); } };
  },
  toast({ half }, { side }) {
    const g = new THREE.Group(), crust = paint('#A8602C', { rough: 0.9 }), crumb = paint('#F2C98A', { rough: 0.95 }), butter = paint('#FFE27A', { rough: 0.2, coat: 1 });
    const outline = []; for (let i = 0; i <= 10; i++) { const u = i / 10 * Math.PI; outline.push([Math.cos(u) * 2.9 * (1 + 0.12 * Math.sin(u) ** 8 * 0), 1.4 + Math.sin(u) * 1.7]); } outline.push([-2.6, -2.8], [2.6, -2.8]);
    const slice = () => { const s = new THREE.Group(); s.add(mesh(slab(outline.map(([x, y]) => [x * 1.08, y * 1.08]), 0.7, 0.12).rotateX(-Math.PI / 2), crust, 0, 0, 0), mesh(slab(outline.map(([x, y]) => [x * 0.93, y * 0.93]), 0.2, 0.06).rotateX(-Math.PI / 2), crumb, 0, 0.72, 0), mesh(box(1.7, 0.4, 1.7, 0.15), butter, 0.2, 1.1, 0)); return still(s); };
    const slices = Array.from({ length: 5 }, () => { const s = slice(); s.visible = false; g.add(s); return s; }), toaster = new THREE.Group(); toaster.position.set(side * (half + 13), 0, 0); toaster.rotation.y = Math.PI / 2; g.add(toaster);
    import('../props/kitchen2.js').then((p) => { const t = still(p.toaster()); t.scale.setScalar(0.62); toaster.add(t); });
    return { group: g, update(a, parts, t) { const wake = a !== null && a < 2.6 ? 1 : 0; toaster.position.y = wake * Math.abs(Math.sin(t * 22)) * 0.4; toaster.rotation.z = wake * Math.sin(t * 40) * 0.03; slices.forEach((s, k) => { const p = parts.find((q) => q.k === k); s.visible = !!p; if (!p) return; s.position.set(p.lane, p.up + 0.05, p.along); const lie = p.u === 1; s.rotation.set(lie ? 0 : p.u * 12.566, k * 1.3, lie ? 0 : p.u * 6.283); const squash = lie ? Math.max(0, 1 - (a - k * 0.4 - 1.25) * 3) : 0, gone = Math.min(1, (9 - a) * 3); s.scale.set((1 + squash * 0.2) * gone, (1 - squash * 0.4) * gone, (1 + squash * 0.2) * gone); }); } };
  },
  snowball() {
    const g = new THREE.Group(), b = new THREE.Group(), snow = mesh(ball(4.4, Q.level ? 36 : 20), new ToyMaterial({ color: mix(color('#A9CBEA'), color('#FFFFFF'), grain(vec2(uv().x.mul(3), uv().y.mul(2))).r.mul(1.2)), rough: 0.7, coat: 0.25, glow: color('#8FB8E8').mul(0.08) })), stuck = new THREE.Group(), stick = paint('#7A4A2A'), orange = paint('#FF8A2A', { rough: 0.5 }), red = paint('#E2503B', { rough: 0.3, coat: 1 });
    [[orange, 0.05, 0.6, 3.2], [stick, 0.18, 0.22, 4], [stick, 0.16, 0.2, 3.4], [red, 0.5, 0.5, 1.6], [paint('#3FA66B'), 0.05, 1.5, 3]].forEach(([m, r1, r2, h], i) => { const o = mesh(cyl(r1, r2, h, 10), m), d = new THREE.Vector3(Math.sin(i * 2.4), Math.cos(i * 1.7), Math.cos(i * 2.9)).normalize(); o.position.copy(d).multiplyScalar(4.4 + h * 0.3); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); stuck.add(o); });
    snow.castShadow = true; b.add(snow, still(stuck)); b.position.y = 4.2; g.add(b); g.visible = false;
    return { free: g, update(a, parts, t, dust) { g.visible = a !== null && a >= 0; if (!g.visible) return; const p = parts[0], end = Math.min(1, (8 - a) * 2.5); g.position.set(p.at.x, p.at.y, p.at.z); g.rotation.y = p.at.heading; b.rotation.x = a * 3; b.scale.setScalar(Math.max(0.01, end)); if (a > 0.7) for (let i = 0; i < 2; i++) dust(p.at, 4, [2.4, 2.7, 3.2]); } };
  },
  dragon() {
    const g = new THREE.Group(), red = paint('#D8332A', { rough: 0.35, coat: 0.8 }), gold = paint('#F5B73A', { rough: 0.25, metal: 0.7, coat: 1 }), jade = paint('#1FA787', { rough: 0.35, coat: 0.8 }), white = paint('#FFFFFF', { rough: 0.2, coat: 1 }), dark = paint('#1B1424', { rough: 0.3 }), glow = paint('#FFB347', { glow: 1.2 });
    const head = new THREE.Group(), mane = [0, 1, 2, 3, 4, 5, 6]; head.add(mesh(box(4.2, 3.2, 4.4, 1.2), red, 0, 0, 0), mesh(box(3, 1.3, 3.4, 0.6), red, 2.6, -0.5, 0), mesh(box(2.6, 0.7, 3, 0.3), gold, 2.6, -1.7, 0), mesh(box(1, 0.6, 2.6, 0.2), glow, 3.4, -1.15, 0), ...mane.map((i) => { const u = (i / 6 - 0.5) * 3.6; return mesh(cyl(0.02, 0.8, 3, 6).rotateZ(1.25).rotateX(u), jade, -2.4, Math.cos(u) * 1.7, Math.sin(u) * 1.9); }));
    for (const s of [-1, 1]) { head.add(mesh(ball(0.85, 14), white, 1.5, 1.4, s * 1.4), mesh(ball(0.42, 10), dark, 2.15, 1.55, s * 1.5), mesh(cyl(0.05, 0.42, 3.4, 8), gold, -1.2, 2.6, s * 1.3), mesh(ball(0.34, 8), gold, 4, 0.2, s * 0.8), mesh(ball(1.1, 10), jade, -1.7, 0.2, s * 2.3), mesh(ball(0.8, 10), gold, -2, -1, s * 2.1)); for (let k = 0; k < 3; k++) head.add(mesh(box(0.35, 0.6, 0.35, 0.08), white, 2 + k * 0.7, -1.2, s * 1.4)); }
    const scales = paint('#C4281F', { rough: 0.3, coat: 1 }), belly = paint('#FFD37A', { rough: 0.35, coat: 0.6 });
    const body = (k) => { // short overlapping rings, thinner towards the tail, so it reads as one animal
      const b = new THREE.Group(), r = 1.95 * (k < 4 ? 0.86 + k * 0.035 : 1 - Math.max(0, k - 14) * 0.052);
      b.add(mesh(ball(r, 18).scale(0.86, 1, 1), k % 2 ? scales : red), mesh(ball(r * 0.9, 14).scale(0.8, 0.9, 0.86), belly, 0, -r * 0.24, 0), mesh(cyl(0.02, r * 0.3, r * 0.75, 4).rotateZ(0.5), gold, -0.2, r * 1.14, 0)); for (const s of [-1, 1]) b.add(mesh(cyl(r * 0.42, r * 0.42, 0.16, 8).rotateX(Math.PI / 2), gold, 0, r * 0.28, s * r * 0.93));
      if (k === 6 || k === 17) for (const s of [-1, 1]) { b.add(mesh(cyl(0.55, 0.4, 2, 10).rotateX(s * 0.5), red, 0.4, -1.5, s * 1.9)); for (const c of [-0.4, 0, 0.4]) b.add(mesh(cyl(0.02, 0.2, 0.9, 6).rotateZ(-1.2), gold, 1.1, -2.5, s * 2.4 + c)); }
      if (k === 29) b.add(mesh(ball(1, 10).scale(2.2, 0.7, 1.4), jade, -1.6, 0.2, 0));
      return still(b);
    };
    const parts_ = [still(head), ...Array.from({ length: 29 }, (_, k) => body(k + 1))]; parts_.forEach((p) => { p.visible = false; g.add(p); });
    return { group: g, update(a, parts) { parts_.forEach((m, k) => { const p = parts.find((q) => q.k === k), next = parts.find((q) => q.k === k - 1); m.visible = !!p; if (!p) return; m.position.set(p.lane, p.up + 2, p.along); const dx = next ? next.lane - p.lane : 1.75, dy = next ? next.up - p.up : Math.cos(p.lane * 0.15 + a * 0.5) * 2 * Math.sign(Math.sin(p.lane * 0.15 + a * 0.5)); m.rotation.z = Math.atan2(dy, dx); if (k) m.scale.x = Math.max(1, Math.hypot(dx, dy) / 1.75); }); } };
  },
  scan(_, p) {
    const g = new THREE.Group(), fly = new THREE.Group(), blue = color('#1f6bff'), red = color('#ff1f4b'), flip = smoothstep(-0.25, 0.25, sin(time.mul(7)));
    import('../props/neon2.js').then((m) => { const d = still(m.drone()); fly.add(d); }).catch(() => {});
    const beam = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }); beam.colorNode = mix(blue, red, flip).mul(uv().y.mul(0.5).add(0.08)).mul(grain(vec2(uv().x.mul(2), uv().y.mul(0.4).sub(time.mul(0.3)))).g.mul(0.8).add(0.5)).mul(0.9);
    const ground = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), r = length(uv().sub(0.5)).mul(2); ground.colorNode = mix(blue, red, flip).mul(smoothstep(1, 0.96, r).mul(0.5).add(smoothstep(0.06, 0.02, abs(r.sub(0.93))).mul(2.4)).add(smoothstep(0.05, 0.01, abs(positionLocal.x.mul(0.2).sub(sin(time.mul(3))))).mul(step(r, 0.95)).mul(1.4)));
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 4.6, 15, 28, 1, true), beam), disc = new THREE.Mesh(new THREE.CircleGeometry(4.6, 40).rotateX(-Math.PI / 2), ground); cone.position.y = 7.6; disc.position.y = 0.14; cone.renderOrder = disc.renderOrder = 3; fly.position.y = 15; g.add(fly, cone, disc); g.visible = false;
    return { free: g, update(a, parts, t) { g.visible = a !== null; if (!g.visible) return; const q = parts[0], up = a < 0 ? -a * 12 : a > 9 ? (a - 9) * 30 : 0; g.position.set(q.at.x, q.at.y, q.at.z); g.rotation.y = q.at.heading; fly.position.y = 15 + up + Math.sin(t * 4) * 0.3; fly.rotation.z = Math.cos(t * 1.25) * 0.25; cone.visible = disc.visible = a >= 0 && a < 9.4; } };
  },
  wave({ half }, { side }) {
    const g = new THREE.Group(), w = 58, deep = 46, all = new THREE.Group(), p = positionLocal, foam = grain(positionLocal.xz.mul(0.028).add(vec2(time.mul(-0.03), 0))).g, fine = grain(positionLocal.xz.mul(0.09)).r; // local +x is where it runs to
    const shape = (material) => Object.assign(material, { transparent: true, depthWrite: false });
    const thin = smoothstep(w / 2, w / 2 - 7, abs(p.z)).mul(smoothstep(-deep / 2, -deep / 2 + 16, p.x));
    const water = mesh(new THREE.PlaneGeometry(deep, w, 24, 24).rotateX(-Math.PI / 2), shape(new ToyMaterial({ color: mix(mix(color('#0A6F9C'), color('#22A9C4'), smoothstep(-deep / 2, deep / 2, p.x)), color('#DDF4F7'), smoothstep(0.6, 0.72, foam.mul(0.75).add(fine.mul(0.25)).add(smoothstep(deep / 2 - 8, deep / 2, p.x).mul(0.16)))), rough: 0.1, coat: 1, opacityNode: thin.mul(0.92) })));
    water.castShadow = false; water.renderOrder = 2;
    // The breaker: the outline of a curling wave, drawn along the beach and lower towards its ends.
    const line = [[-17, 0], [-12, 0.5], [-8, 1.3], [-5, 2.5], [-2.6, 3.8], [-0.8, 4.7], [0.9, 5], [2.4, 4.7], [3.4, 3.9], [3.7, 3.1], [3.3, 2.7], [2.5, 3.1], [1.5, 3.2], [0.6, 2.5], [0.3, 1.5], [0.8, 0.6], [2, 0]], n = 40, pos = [], index = [];
    for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, s = Math.max(0.02, (1 - u ** 4) * (0.92 + Math.sin(i * 0.9) * 0.08)); for (const [x, y] of line) pos.push(x * (0.4 + 0.6 * s) - (1 - s) * 5 + Math.sin(i * 0.5) * 0.7, y * s, u * w / 2); }
    for (let i = 0; i < n; i++) for (let k = 0; k < line.length - 1; k++) { const a = i * line.length + k, b = a + line.length; index.push(a, b, a + 1, b, b + 1, a + 1); }
    const curl = new THREE.BufferGeometry(); curl.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); curl.setIndex(index); curl.computeVertexNormals();
    const streaks = grain(vec2(p.z.mul(0.11), p.y.mul(0.05).sub(time.mul(0.12)))).g, lip = smoothstep(3.6, 4.9, p.y.add(streaks.mul(1.6).sub(0.8)));
    const breaker = mesh(curl, new ToyMaterial({ side: THREE.DoubleSide, color: mix(mix(color('#0A6F9C'), color('#35C4D2'), smoothstep(0, 4.4, p.y)), color('#F4FCFF'), lip.max(smoothstep(0.62, 0.74, streaks).mul(0.55))), rough: 0.08, coat: 1, glow: color('#1FA9BE').mul(smoothstep(1, 4.5, p.y).mul(0.16)) })); breaker.position.x = deep / 2 - 3;
    all.add(water, breaker); g.add(all); g.visible = false;
    return { group: g, update(a, parts, t, dust) {
      g.visible = a !== null && a > -0.4; if (!g.visible) return;
      const at = shore(Math.max(0, a), half), high = a < 2.2 ? 1 : Math.max(0.02, 1 - (a - 2.2) * 0.9); all.rotation.y = side > 0 ? Math.PI : 0; all.position.set(side * (at + deep / 2), 0.34, 0); breaker.scale.y = high * (1 + Math.sin(t * 5) * 0.05); breaker.visible = high > 0.03;
      if (a > 0.2 && a < 3) for (let i = 0; i < 3; i++) dust(g.localToWorld(new THREE.Vector3(side * at, 1.5 * high, (Math.random() - 0.5) * w * 0.9)), 1, [2.2, 2.5, 2.7]);
    } };
  },
};

/** Green arrows on the lane that is free, running forwards, from the warning on. */
function arrows(track, p, kind) {
  const g = new THREE.Group(), on = uniform(0), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), a = uv().x.sub(0.5).abs(), chevron = step(0.5, uv().y.mul(5).add(a.mul(1.5)).sub(time.mul(1.7)).fract()).mul(step(a, 0.44));
  m.colorNode = color('#3dff8a').mul(1.9); m.opacityNode = chevron.mul(on).mul(smoothstep(0, 0.15, uv().y)).mul(smoothstep(1, 0.85, uv().y)).mul(0.85);
  for (const from of [-50, -26]) { const at = track.get(p.i + from / track.gap), lane = -p.side * track.half * 0.5, o = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 17).rotateX(-Math.PI / 2).rotateY(Math.PI), m); o.position.set(at.x + at.tz * lane, track.surface(at, lane) + 0.12, at.z - at.tx * lane); o.rotation.y = at.heading; g.add(o); }
  if (kind === 'train') { const at = track.get(p.i - PAD.before), lane = -p.side * PAD.lane * track.half, pad = still(new THREE.Group().add(mesh(cyl(3.3, 3.6, 0.35, 28), paint('#1f6f4a', { rough: 0.4 }), 0, 0.17, 0), mesh(cyl(2.7, 2.7, 0.14, 28), paint('#3dff8a', { rough: 0.3, glow: 0.5 }), 0, 0.4, 0), mesh(cyl(1.4, 1.4, 0.16, 20), paint('#fff6e6', { rough: 0.4 }), 0, 0.44, 0))); pad.position.set(at.x + at.tz * lane, track.surface(at, lane), at.z - at.tx * lane); g.add(pad); }
  return { g, show: (now) => { on.value = now ? 1 : 0; m.visible = now; } };
}

export class SurpriseShow {
  constructor(surprise, parent, particles) {
    Object.assign(this, { surprise, particles });
    this.all = surprise.at.map((p) => { const m = MAKE[surprise.kind](surprise.track, p), o = m.group ?? m.free; if (m.group) { const s = surprise.spot(p, { lane: 0, along: 0, up: 0 }); o.position.set(s.x, s.y, s.z); o.rotation.y = s.heading; } const free = arrows(surprise.track, p, surprise.kind); parent.add(o, free.g); return { p, m, free }; });
  }
  #dust = (at, wide, c) => { if (Math.random() < Q.bits) this.particles.spawn(at.x + (Math.random() - 0.5) * wide * 2, at.y + 0.4, at.z + (Math.random() - 0.5) * wide * 2, { v: [(Math.random() - 0.5) * 6, 3 + Math.random() * 4, (Math.random() - 0.5) * 6], life: 0.7, size: 0.5, tint: c }); };
  update(t) {
    for (const { p, m, free } of this.all) {
      const a = this.surprise.age(p, t), parts = a === null ? [] : this.surprise.parts(p, Math.max(0, a));
      free.show(a !== null);
      if (m.free) for (const q of parts) q.at = this.surprise.spot(p, q);
      m.update(a, a !== null && a < 0 && m.group ? [] : parts, t, this.#dust);
    }
  }
}
