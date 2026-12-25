// Petals or leaves in the air round the camera, and lying on the ground. After runtime/petals.js of the 3D Engine.
import * as THREE from 'three/webgpu';
import { abs, attribute, cameraPosition, cos, mix, mod, positionGeometry, sin, smoothstep, uniform, varying, vec2, vec3 } from 'three/tsl';
import { Q } from '../quality.js';
import { ToyMaterial } from '../shader.js';
import { along, gust, seconds } from './wind.js';

const many = (count, fill, colours) => {
  const base = new THREE.PlaneGeometry(1, 0.72, 2, 1), p = base.attributes.position, g = new THREE.InstancedBufferGeometry();
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.5); // folded like a boat
  g.setIndex(base.index); g.setAttribute('position', p); g.setAttribute('normal', base.attributes.normal);
  const seed = new Float32Array(count * 4), tint = new Float32Array(count * 3), c = new THREE.Color();
  for (let i = 0; i < count; i++) { seed.set(fill(i), i * 4); c.set(colours[i % colours.length]).toArray(tint, i * 3); }
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3)); g.instanceCount = count;
  return g;
};
const turn = (v, a) => vec2(v.x.mul(cos(a)).sub(v.y.mul(sin(a))), v.x.mul(sin(a)).add(v.y.mul(cos(a))));

export function flying(count, colours, { size = 0.62, room = [150, 46, 150] } = {}) {
  const n = Math.round(count * Q.bits), g = many(n, () => [Math.random(), Math.random(), Math.random(), Math.random()], colours), s = attribute('seed', 'vec4'), R = uniform(new THREE.Vector3(...room));
  const t = seconds.mul(s.w.mul(0.5).add(0.75)).add(s.w.mul(60)), wander = vec2(sin(t.mul(1.3).add(s.x.mul(9))), cos(t.mul(1.1).add(s.z.mul(9)))).mul(3), drift = along(t.mul(9)).add(wander);
  const corner = cameraPosition.sub(R.mul(vec3(0.5, 0, 0.5))).mul(vec3(1, 0, 1)), p = corner.add(mod(s.xyz.mul(R).add(vec3(drift.x, t.mul(-3.3), drift.y)).sub(corner), R)), a = t.mul(2.6).add(s.y.mul(6));
  const q = positionGeometry.mul(size).mul(s.x.mul(0.6).add(0.7)).mul(smoothstep(9, 28, p.distance(cameraPosition))), yz = turn(q.yz, a), xz = turn(vec2(q.x, yz.y), t.mul(1.9)), blow = along(gust(p.xz).mul(5));
  const m = new THREE.Mesh(g, new ToyMaterial({ rough: 0.8, side: THREE.DoubleSide, color: attribute('tint', 'vec3').mul(varying(mix(0.7, 1.05, abs(sin(a))))), positionNode: p.add(vec3(xz.x.add(blow.x), yz.x, xz.y.add(blow.y))) }));
  m.frustumCulled = false;
  return m;
}
/** Fallen ones. spots: [x, y, z]. */
export function fallen(spots, colours, size = 0.5) {
  const g = many(spots.length, (i) => [...spots[i], Math.random()], colours), s = attribute('seed', 'vec4'), xz = turn(positionGeometry.xy.mul(size).mul(s.w.mul(0.7).add(0.7)), s.w.mul(40));
  const stir = sin(seconds.mul(5).add(s.w.mul(90))).mul(gust(s.xz)).mul(0.12);
  const m = new THREE.Mesh(g, new ToyMaterial({ rough: 0.85, side: THREE.DoubleSide, color: attribute('tint', 'vec3'), positionNode: vec3(s.x.add(xz.x), s.y.add(positionGeometry.z.mul(size * 0.6)).add(stir.max(0)), s.z.add(xz.y)) }));
  m.frustumCulled = false; m.receiveShadow = true;
  return m;
}
