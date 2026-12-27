// Light, air and little things every world needs. Written to be cheap: one real light, shadows kept
// until the car has moved on, everything else painted on or done by the graphics card.
import * as THREE from 'three/webgpu';
import { cameraPosition, color, cos, dot, exp, fog, fract, hash, instanceIndex, length, max, mix, normalize, positionWorld, pow, rangeFogFactor, sin, smoothstep, time, uniform, uv, vec3 } from 'three/tsl';
import { Q } from '../quality.js';
import { ROOM, ToyMaterial, grain } from '../shader.js';

/**
 * The sun or moon, the light from all around, the air, and what shiny things mirror.
 * from: direction towards the light. reach: half the width of the area that gets shadows.
 */
export function light(scene, { tint = '#FFD9B0', power = 5, from = [-0.5, 0.8, -0.6], sky = '#A9A2EA', ground = '#9A5A3A', soft = 1.5, air = '#C98A86', near = 170, far = 620, behind = air, mirror = {}, reach = 150, bounce = 0.3, haze = 0.55, mist = 0.28 }) {
  // Air: thicker far away and close to the ground, and lit where you look towards the sun.
  const ray = positionWorld.sub(cameraPosition), towards = max(dot(normalize(ray), ROOM.sun), 0), lit = mix(color(air), color(mirror.glow ?? tint), pow(towards, 5).mul(haze));
  const low = exp(max(positionWorld.y, 0).mul(-1 / 16)).mul(smoothstep(40, far * 0.75, length(ray))).mul(mist);
  scene.fogNode = fog(lit, max(rangeFogFactor(near, far), low));
  scene.background = new THREE.Color(behind);
  const dir = new THREE.Vector3(...from).normalize();
  ROOM.sky.value.set(mirror.sky ?? sky); ROOM.ground.value.set(mirror.ground ?? ground); ROOM.glow.value.set(mirror.glow ?? tint); ROOM.sun.value.copy(dir); ROOM.bounce.value = bounce;
  const sun = new THREE.DirectionalLight(tint, power), cam = sun.shadow.camera;
  sun.castShadow = !Q.least;
  Object.assign(cam, { left: -reach, right: reach, top: reach, bottom: -reach, near: 10, far: 900 });
  sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.14 * (4096 / Q.shadow) ** 0.7;
  sun.shadow.radius = Q.level >= 2 ? 2.2 : 1.4;
  scene.add(sun, sun.target, new THREE.HemisphereLight(sky, ground, soft));

  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize(), up = new THREE.Vector3().crossVectors(dir, right), at = new THREE.Vector3(), done = new THREE.Vector3(1e9, 0, 0);
  const texel = reach * 2 / Q.shadow;
  sun.shadow.autoUpdate = false;
  /** Keep the shadows around this spot. */
  sun.tint = tint;
  sun.follow = (x, z) => {
    if (!Q.live && Math.hypot(done.x - x, done.z - z) < reach * 0.22) return;
    done.set(x, 0, z);
    // Move in whole shadow pixels, or every edge would crawl.
    const a = Math.round(done.dot(right) / texel) * texel, b = Math.round(done.dot(up) / texel) * texel;
    at.copy(right).multiplyScalar(a).addScaledVector(up, b).addScaledVector(dir, done.dot(dir));
    sun.target.position.copy(at);
    sun.position.copy(at).addScaledVector(dir, 450);
    sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
    sun.shadow.needsUpdate = true;
  };
  return sun;
}

/** The top of the world: a slab the size of the map. paint: colour, rough, coat and so on, as for ToyMaterial. */
export function floor([hw, hd], paint, thick = 8, side = '#6B3A22') {
  const top = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, thick, hd * 2), [side, side, null, side, side, side].map((c) => (c ? new ToyMaterial({ color: c, rough: 0.8 }) : new ToyMaterial(paint))));
  top.position.y = -thick / 2;
  top.receiveShadow = true;
  return top;
}

/** A dome all around, always out of reach. colorNode gets uv: x round the horizon, y from 0 at the bottom to 1 overhead. */
export function dome(colorNode, radius = 1100) {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, fog: false, depthWrite: false });
  m.colorNode = colorNode;
  const d = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), m);
  d.renderOrder = -1;
  d.frustumCulled = false;
  return d;
}

/**
 * Many tiny drifting lights or flakes, moved by the graphics card.
 * area: [width, height, depth]. rise: units a second, minus for falling. sway: how far they wander.
 */
export function drift(count, { area = [300, 46, 190], low = 2, tint = '#FFD9A0', bright = 1.6, size = [0.1, 0.32], rise = 0, sway = 5, twinkle = 0.35, solid = false }) {
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: solid ? THREE.NormalBlending : THREE.AdditiveBlending });
  const r = (n) => hash(instanceIndex.add(n * 1000)), t = time.mul(0.25).add(r(4).mul(60));
  const y = rise ? fract(r(2).add(time.mul(rise / area[1]).mul(r(6).mul(0.5).add(0.75)))).mul(area[1]) : r(2).mul(area[1]).add(sin(t.mul(0.7)).mul(sway * 0.6));
  m.positionNode = vec3(r(1).sub(0.5).mul(area[0]).add(sin(t).mul(sway)), y.add(low), r(3).sub(0.5).mul(area[2]).add(cos(t.mul(0.8)).mul(sway)));
  m.scaleNode = r(5).mul(size[1] - size[0]).add(size[0]);
  m.colorNode = color(tint).mul(bright);
  m.opacityNode = smoothstep(0.5, 0.1, length(uv().sub(0.5))).mul(sin(t.mul(2.2)).mul(twinkle).add(1 - twinkle));
  const s = new THREE.Sprite(m);
  s.count = Math.max(1, Math.round(count * Q.bits));
  s.frustumCulled = false;
  return s;
}

/** Bright dots in one drawing: fairy lights, windows, stars, lanterns far away. points: [x, y, z, colour]. */
export function dots(points, radius = 0.6, bright = 5) {
  const m = new THREE.MeshBasicNodeMaterial({ fog: false }), d = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(radius, 1), m, points.length), c = new THREE.Color();
  points.forEach(([x, y, z, tint], i) => { d.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, z)); d.setColorAt(i, c.set(tint).multiplyScalar(Q.bloom ? bright : Math.min(bright, 1.3))); });
  d.frustumCulled = false;
  return d;
}

/** A soft pool of light lying on the ground, in place of a real lamp. */
export function pool(x, z, radius, tint, strength = 0.7, y = 0.09) {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.colorNode = color(tint).mul(smoothstep(0.5, 0, length(uv().sub(0.5))).pow(2)).mul(strength);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2).rotateX(-Math.PI / 2), m);
  p.position.set(x, y, z);
  p.renderOrder = 1;
  return p;
}

/** Slanted sheets of lit dust, following the light. places: [[x, z, width], ...], where each beam touches the ground. */
export function beams(places, from, { tint = '#FFB066', strength = 0.085, length: long = 190 } = {}) {
  const g = new THREE.Group(), dir = new THREE.Vector3(...from).normalize();
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
  const soft = smoothstep(0, 0.3, uv().x).mul(smoothstep(1, 0.7, uv().x)).mul(smoothstep(0, 0.3, uv().y)).mul(smoothstep(1, 0.6, uv().y));
  m.colorNode = color(tint).mul(soft).mul(grain(uv().mul(0.6).add(time.mul(0.006))).r.mul(0.9).add(0.5)).mul(strength);
  const side = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
  for (const [x, z, w] of places) {
    const low = new THREE.Vector3(x, 1, z), high = low.clone().addScaledVector(dir, long), s = side.clone().multiplyScalar(w / 2), b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute([low.clone().sub(s), low.clone().add(s), high.clone().add(s), high.clone().sub(s)].flatMap((p) => p.toArray()), 3));
    b.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    b.setIndex([0, 1, 2, 0, 2, 3]);
    g.add(new THREE.Mesh(b, m));
  }
  return g;
}
