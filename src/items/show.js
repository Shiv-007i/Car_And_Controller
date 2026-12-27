// Draws item boxes, obstacles and everything that flies, and tells the rest of the page what to play and say.
import * as THREE from 'three/webgpu';
import { color, dot, mix, normalView, normalWorld, positionLocal, positionViewDirection, pow, sin, time, uniform } from 'three/tsl';
import { lod, fetchModels, model } from '../models.js';
import { Q } from '../quality.js';
import { box, cyl, mesh, paint } from '../shapes.js';
import { Crowd } from '../world/crowd.js';
import { Loose } from '../world/loose.js';
import { HANG, across, spot, themeOf } from './course.js';
import { SurpriseShow } from './surprise-show.js';
import { RULES } from './things.js';

const NAMES = ['prize', 'jam', 'marble', 'plane', 'skittle', 'mallet', 'stand', 'fizz', 'spring'], item = (n) => lod(`items/${n}`), look = (map) => { const t = themeOf(map); return { ...t, walkerName: lod(`walkers/${t.walker}`), rollerName: lod(`rollers/${t.roller}`) }; };
export const fetchThings = (map) => { const l = look(map); return fetchModels([...NAMES.map(item), l.walkerName, l.rollerName]); };

const M = new THREE.Matrix4(), S = new THREE.Vector3(), P = new THREE.Vector3(), R = new THREE.Quaternion(), E = new THREE.Euler();

function puddle(tint) {
  const n = 60, shape = new THREE.Shape();
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, r = 3.3 * (1 + 0.1 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5 + 2)); if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.07, bevelSegments: 4 }).rotateX(-Math.PI / 2);
  const m = mesh(g, paint(tint, { rough: 0.04, coat: 1 }));
  m.castShadow = false;
  return m;
}
/** A soap bubble round a car: clear in the middle, rainbow at the edge. */
function bubble() {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), show = uniform(1);
  const edge = pow(dot(normalView, positionViewDirection).abs().oneMinus(), 2.2), bands = sin(normalWorld.y.mul(7).add(normalWorld.x.mul(4)).add(time.mul(1.6)));
  m.colorNode = mix(color('#7fe3ff'), color('#ff8fd0'), bands.mul(0.5).add(0.5)).mul(edge.mul(1.5).add(0.05)).add(pow(normalWorld.y.max(0), 26).mul(0.7)).mul(show);
  m.positionNode = positionLocal.mul(sin(time.mul(5).add(positionLocal.y.mul(2))).mul(0.02).add(1));
  const b = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m);
  b.renderOrder = 4;
  return b;
}

const TOYS = ['#e2503b', '#ffc53d', '#2f9c95', '#1f6feb'], SIDE = 1.15; // SIDE: half the side of a toy block
function block(tint) { const g = new THREE.Group(), cream = paint('#fff1d6', { rough: 0.6 }); g.add(mesh(box(SIDE * 2, SIDE * 2, SIDE * 2, 0.22), paint(tint, { rough: 0.45, coat: 0.5 }), 0, SIDE, 0)); for (const s of [-1, 1]) g.add(mesh(cyl(0.62, 0.62, 0.08, 20).rotateX(Math.PI / 2), cream, 0, SIDE, s * (SIDE + 0.02)), mesh(cyl(0.62, 0.62, 0.08, 20).rotateZ(Math.PI / 2), cream, s * (SIDE + 0.02), SIDE, 0)); return g; }
function bumper() { const g = new THREE.Group(), white = paint('#fff6e6', { rough: 0.3, coat: 1 }), hot = paint('#ff4f6d', { rough: 0.25, coat: 1, glow: 0.35 }); g.add(mesh(cyl(1.75, 2, 0.5, 32), white, 0, 0.25, 0), mesh(cyl(1.25, 1.35, 1.3, 32), hot, 0, 1.1, 0), mesh(new THREE.TorusGeometry(1.5, 0.3, 14, 40).rotateX(Math.PI / 2), white, 0, 1.25, 0), mesh(cyl(1.15, 1.6, 0.5, 32), white, 0, 1.95, 0), mesh(cyl(0.7, 0.7, 0.16, 28), hot, 0, 2.25, 0)); return g; }

export class Show {
  #thrown = new Map(); #bubbles = new Map(); #group = new THREE.Group(); #strike = { at: -9, n: 0 };
  constructor(things, world, particles) {
    Object.assign(this, { things, world, particles });
    const l = look(world.map), { track } = things;
    world.scene.add(this.#group);
    this.boxes = new Crowd(model(item('prize')), Math.max(1, things.boxes.length));
    this.#group.add(this.boxes);
    this.hazards = things.hazards.map((h) => {
      if (h.kind === 'puddle') { const m = puddle(l.puddle), p = spot(track, h.i, h.lane, 0.03); m.position.set(p.x, p.y, p.z); m.rotation.y = h.phase; this.#group.add(m); return { h, m: null }; }
      if (h.kind === 'bumper') { const m = bumper(), p = spot(track, h.i, h.lane); m.position.set(p.x, p.y, p.z); this.#group.add(m); return { h, m: null, bumper: m }; }
      const m = new THREE.Group(), body = model({ walker: l.walkerName, roller: l.rollerName, mallet: item('mallet') }[h.kind]);
      m.add(body);
      if (h.kind === 'mallet') this.#frame(track, h);
      this.#group.add(m);
      return { h, m, body, roll: 0, last: null };
    });
    this.surprise = things.surprise && new SurpriseShow(things.surprise, this.#group, particles);
    // Bowling pins, ten in a triangle, there to be hit.
    this.pins = new Loose(this.#group, world.solids);
    const spots = things.pins.flatMap(({ i, lane }) => { const p = spot(track, i, lane), out = []; for (let row = 0; row < 4; row++) for (let k = 0; k <= row; k++) { const side = (k - row / 2) * 1.75, on = row * 1.55, q = track.get(i); out.push([p.x + q.tz * side + q.tx * on, p.z - q.tx * side + q.tz * on, 0]); } return out; });
    if (spots.length) this.pins.add(model(item('skittle')), spots, 0.75, 2.1, 0.45, { together: 10 });
    // Walls of toy blocks: four, three, two and one. Drive through, or round.
    things.stacks.forEach(({ i, lane }, n) => { const q = track.get(i), wall = []; for (let row = 0; row < 4; row++) for (let k = 0; k < 4 - row; k++) { const p = spot(track, i, lane + (k - (3 - row) / 2) * SIDE * 2.06); wall.push([p.x, p.z, q.heading, row * SIDE * 2]); } this.pins.add(block(TOYS[n % TOYS.length]), wall, SIDE, SIDE, 0.55, { box: true, together: 10 }); });
  }
  #frame(track, h) {
    const p = track.get(h.i), wide = track.half + 2.6;
    for (const s of [1, -1]) { const q = spot(track, h.i, s * wide), leg = model(item('stand')); leg.position.set(q.x, q.y, q.z); leg.rotation.y = p.heading + (s < 0 ? Math.PI : 0); this.#group.add(leg); }
    const beam = mesh(new THREE.CylinderGeometry(0.36, 0.36, wide * 2 - 1, 16).rotateZ(Math.PI / 2), paint('#1f6feb', { rough: 0.3, coat: 1 })), m = spot(track, h.i, 0, HANG);
    beam.position.set(m.x, m.y, m.z); beam.rotation.y = p.heading;
    this.#group.add(beam);
  }

  /** ground: heights for the shadowless; hear(what, power): a sound. t: seconds since the start. */
  update(dt, t, cars, onStrike, onKnock) {
    const { things, particles } = this, { track } = things;
    things.boxes.forEach((b, n) => {
      const back = Math.min(1, Math.max(0, (t - b.goneAt - RULES.boxBack) / 0.35)), p = spot(track, b.i, b.lane, 2.1 + Math.sin(t * 2.2 + n) * 0.22);
      this.boxes.place(n, M.compose(P.set(p.x, p.y, p.z), R.setFromEuler(E.set(0.3 * Math.sin(t * 0.9 + n), t * 1.3 + n * 0.7, 0.25 * Math.cos(t * 0.8 + n))), S.setScalar(back * 0.86)));
    });
    this.surprise?.update(t);
    for (const o of this.hazards) {
      if (o.bumper) { const age = t - (o.h.hitAt ?? -9), k = age < 0.6 ? Math.sin(age * 30) * Math.exp(-age * 7) * 0.3 : 0; o.bumper.scale.set(1 + k, 1 - k * 0.7, 1 + k); }
      if (!o.m) continue;
      const { h, m, body } = o, a = across(h, track.half, t), p = spot(track, h.i, h.kind === 'mallet' ? 0 : a.lane, h.kind === 'mallet' ? HANG : h.kind === 'roller' ? 2 : 0);
      m.position.set(p.x, p.y, p.z); m.rotation.y = p.heading;
      if (h.kind === 'mallet') body.rotation.z = a.tilt;
      else if (h.kind === 'roller') body.rotation.z = -a.lane / 2;
      else { // a wind-up toy waddles, and turns round at the edge
        const want = a.way > 0 ? Math.PI / 2 : -Math.PI / 2;
        o.turn = o.turn === undefined ? want : o.turn + (want - o.turn) * (1 - Math.exp(-7 * dt));
        const step = Math.abs(a.speed) > 0.3 ? 1 : 0;
        body.rotation.set(0, o.turn, Math.sin(t * 13) * 0.09 * step); body.position.y = Math.abs(Math.sin(t * 13)) * 0.16 * step;
      }
    }
    this.pins.update(cars, dt, (it, power) => onKnock(power), (it) => { if (it.radius === SIDE) return; if (t - this.#strike.at > 1.6) this.#strike = { at: t, n: 0 }; if (++this.#strike.n === 8) onStrike(); });
    // what was thrown
    for (const [n, o] of this.#thrown) if (!things.thrown.has(n)) { this.#group.remove(o); this.#thrown.delete(n); }
    for (const [n, o] of things.thrown) {
      if (!o.now) continue;
      let m = this.#thrown.get(n);
      if (!m) { m = model(item(o.kind)); m.rotation.order = 'YXZ'; m.userData.born = t; this.#thrown.set(n, m); this.#group.add(m); }
      const p = o.now;
      if (o.kind === 'plane') { const to = P.set(p.x, p.y, p.z), dx = to.x - m.position.x, dz = to.z - m.position.z, dy = to.y - m.position.y; m.scale.setScalar(1.25); if (Math.hypot(dx, dz) > 0.05) m.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), Math.sin(t * 5) * 0.25); if (Math.random() < 0.5) particles.spawn(p.x, p.y, p.z, { life: 0.5, size: 0.3, grow: 1, tint: [1, 1, 1], alpha: 0.35 }); }
      if (o.kind === 'marble') m.rotation.set(p.roll, p.heading, 0);
      if (o.kind === 'jam') { m.rotation.y = n; m.scale.setScalar(Math.min(1, 0.3 + (t - m.userData.born) * 4)); }
      m.position.set(p.x, p.y + (o.kind === 'jam' ? 0.03 : 0), p.z);
    }
    // bubbles and fizz
    for (const r of things.field.racers) {
      const on = t < (r.bubbleUntil ?? 0) && r.model.root.visible && r.seen.x !== undefined;
      let b = this.#bubbles.get(r);
      if (on && !b) { b = bubble(); this.#bubbles.set(r, b); this.#group.add(b); }
      if (b) { b.visible = on; if (on) { const k = Math.min(1, (r.bubbleUntil - t) * 6, 0.4 + (RULES.bubble - (r.bubbleUntil - t)) * 5), blink = r.bubbleUntil - t < 1.2 && Math.sin(t * 26) > 0.4 ? 0.92 : 1; b.position.set(r.seen.x, r.seen.y + 1.1, r.seen.z); b.scale.set(2.5 * k * blink, 2.2 * k * blink, 3.1 * k * blink); b.rotation.y = r.seen.heading; } }
      if (t < (r.fizzUntil ?? 0) && r.seen.x !== undefined) for (let i = 0; i < 2; i++) { const s = Math.sin(r.seen.heading), c = Math.cos(r.seen.heading), a = Math.random() * 6.28; particles.spawn(r.seen.x - s * 2.6, r.seen.y + 0.9, r.seen.z - c * 2.6, { v: [Math.cos(a) * 3 - s * 9, 1 + Math.random() * 4, Math.sin(a) * 3 - c * 9], life: 0.6, size: 0.55, grow: 2.2, tint: i ? [1.5, 1.35, 1.1] : [1.6, 0.35, 0.25], alpha: 0.55 }); }
    }
  }
  /** Something happened to a car: paper, stars, jam or soap everywhere. */
  burst(r, type) {
    if (r.seen.x === undefined) return;
    const tints = { hit: [[4, 2.6, 0.5], [3, 0.6, 0.9], [0.5, 2.4, 3.4]], got: [[4, 2.8, 0.7], [3.4, 1, 0.6]], pop: [[1.4, 2.6, 3.4], [3, 1.6, 2.6]], splash: [[1.3, 0.05, 0.12]], wet: [[1.6, 1.8, 2.2]], dodge: [[2, 2, 2]], boing: [[4, 1, 1.6], [3, 3, 3]] }[type];
    if (!tints) return;
    const n = Math.round((type === 'got' ? 14 : 24) * Q.bits);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 4 + Math.random() * 8; this.particles.spawn(r.seen.x, r.seen.y + 1.2, r.seen.z, { v: [Math.cos(a) * s + (r.seen.vx ?? 0) * 0.4, 3 + Math.random() * 7, Math.sin(a) * s + (r.seen.vz ?? 0) * 0.4], life: 0.5 + Math.random() * 0.4, size: type === 'splash' || type === 'wet' ? 0.5 : 0.3, grow: 0.2, tint: tints[i % tints.length], alpha: 1, fall: 24 }); }
  }
  dispose() {
    this.pins.dispose();
    this.#group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
    this.#group.removeFromParent();
  }
}
