// What shows speed around your own car: a ring of light on the road that fills up, and the tail lights drawn out into streaks.
import * as THREE from 'three/webgpu';
import { atan, color, float, fract, length, mix, positionLocal, sin, smoothstep, step, time, uniform, uv } from 'three/tsl';
import { grain } from './shader.js';

const PARTS = 34, OPEN = 0.13; // OPEN: the share of the circle left free, front right, so the ring reads as a gauge

export class Flair {
  #speed = uniform(0); #boost = uniform(0); #show = uniform(0); #brake = uniform(0);
  constructor(scene) {
    this.group = new THREE.Group();
    const flat = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, fog: false };
    const ring = new THREE.MeshBasicNodeMaterial(flat), p = positionLocal, r = length(p.xz), turn = fract(atan(p.x, p.z).div(Math.PI * 2).add(1.0 + OPEN)), at = turn.div(1 - OPEN), part = fract(at.mul(PARTS));
    const inside = smoothstep(3.02, 3.1, r).mul(smoothstep(4.02, 3.94, r)), cut = smoothstep(0.04, 0.09, part).mul(smoothstep(0.96, 0.91, part)).mul(step(at, 1)), full = step(at.mul(PARTS).floor().div(PARTS), this.#speed), halo = smoothstep(1.1, 0, r.sub(3.52).abs()).mul(step(at, 1));
    const tint = mix(mix(color('#7ff5d0'), color('#ffe45c'), smoothstep(0.35, 0.95, at)), mix(color('#ff4fa0'), color('#7fe3ff'), sin(at.mul(20).sub(time.mul(14))).mul(0.5).add(0.5)), this.#boost);
    ring.colorNode = tint; ring.opacityNode = inside.mul(cut).mul(full.mul(0.84).add(0.045)).add(halo.mul(full).mul(0.16)).mul(this.#show);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 4.8, 72, 1).rotateX(-Math.PI / 2), ring); this.ring.position.y = 0.1; this.ring.renderOrder = 2;
    const streak = new THREE.MeshBasicNodeMaterial({ ...flat, polygonOffset: false, side: THREE.DoubleSide }), along = uv().y, across = uv().x.sub(0.5).abs().mul(2);
    streak.colorNode = mix(color('#ff2a1a'), color('#ff9a4a'), smoothstep(0.75, 1, along)).mul(this.#brake.mul(1.4).add(1.3));
    streak.opacityNode = smoothstep(1, 0.1, across).mul(along.pow(1.6)).mul(grain(uv().mul(0.3).add(float(0).add(time.mul(1.7)))).g.mul(0.7).add(0.5)).mul(this.#speed.sub(0.42).max(0).mul(1.7).add(this.#brake.mul(0.25)).min(1)).mul(this.#show).mul(0.75);
    this.streaks = [-0.72, 0.72].map((x) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5).rotateY(Math.PI), streak); m.position.set(x, 0.62, -2.2); m.rotation.x = -0.05; m.renderOrder = 3; this.group.add(m); return m; });
    this.group.add(this.ring); scene.add(this.group);
  }
  /** root: the model of the car. share: of top speed, 0 to 1. Null hides everything. */
  update(root, { share = 0, boost = false, brake = false } = {}, dt = 0.016) {
    const k = 1 - Math.exp(-9 * dt); this.#show.value += ((root ? 1 : 0) - this.#show.value) * k; this.#speed.value += (Math.min(1, share) - this.#speed.value) * k; this.#boost.value += ((boost ? 1 : 0) - this.#boost.value) * k; this.#brake.value += ((brake ? 1 : 0) - this.#brake.value) * k;
    this.group.visible = this.#show.value > 0.01; if (!root) return;
    this.group.position.copy(root.position); this.group.quaternion.copy(root.quaternion);
    for (const s of this.streaks) s.scale.set(1, 1, 1.5 + this.#speed.value ** 2 * 11);
  }
}
