// Dust, sparks, skid marks and the camera's glass: glow, contact shadows, soft focus, speed blur.
import * as THREE from 'three/webgpu';
import { Fn, atan, attribute, builtinAOContext, color, convertToTexture, float, dot, getViewPosition, instancedDynamicBufferAttribute, hash, instanceIndex, interleavedGradientNoise, length, max, mix, mrt, normalView, normalize, packNormalToRGB, pass, pow, renderOutput, sample, screenCoordinate, screenUV, smoothstep, textureSize, time, uniform, unpackRGBToNormal, uv, vec2, vec3, vec4 } from 'three/tsl';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { Q } from './quality.js';
import { ROOM, grain } from './shader.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { godrays } from 'three/addons/tsl/display/GodraysNode.js';
import { ssao } from 'three/addons/tsl/display/SSAONode.js';

const POOL = 700;
/** How bright the air is: 1 in the sun, less by night. */
export const AIR = uniform(new THREE.Vector3(1, 1, 1));
export class Particles {
  constructor(scene) {
    this.p = Array.from({ length: POOL }, () => ({ life: 0 }));
    this.next = 0;
    this.where = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4), 4); // xyz, size
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4), 4); // rgb, alpha
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
    const where = instancedDynamicBufferAttribute(this.where, 'vec4'), look = instancedDynamicBufferAttribute(this.look, 'vec4');
    m.positionNode = where.xyz;
    m.scaleNode = where.w;
    // Smoke and dust take the light of the place, sparks shine by themselves.
    m.colorNode = look.rgb.mul(mix(AIR, 1, smoothstep(1.05, 1.4, max(max(look.r, look.g), look.b))));
    // Smoke is torn and uneven, never a round ball. Sparks stay round.
    const r = length(uv().sub(0.5)), at = uv().mul(0.3).add(vec2(hash(instanceIndex), hash(instanceIndex.add(77)))), torn = grain(at).r.mul(0.65).add(grain(at.mul(2.7)).g.mul(0.35)).sub(0.5), spark = smoothstep(1.05, 1.4, max(max(look.r, look.g), look.b));
    m.opacityNode = look.a.mul(mix(smoothstep(0.5, 0.05, r.add(torn.mul(0.62))).mul(torn.mul(1.5).add(1.05)).clamp(0, 1), smoothstep(0.5, 0.12, r), spark));
    this.sprite = new THREE.Sprite(m);
    this.sprite.count = POOL;
    this.sprite.frustumCulled = false;
    scene.add(this.sprite);
  }
  spawn(x, y, z, { v = [0, 0, 0], life = 0.6, size = 0.6, grow = 2, tint = [0.9, 0.7, 0.5], alpha = 0.4, fall = 0 }) {
    Object.assign(this.p[this.next++ % POOL], { x, y, z, vx: v[0], vy: v[1], vz: v[2], life, full: life, size, grow, tint, alpha, fall });
  }
  update(dt) {
    const w = this.where.array, l = this.look.array;
    this.p.forEach((p, i) => {
      if (p.life > 0) {
        p.life -= dt; p.vy -= p.fall * dt;
        const drag = Math.exp(-1.8 * dt);
        p.vx *= drag; p.vz *= drag;
        p.x += p.vx * dt; p.y = Math.max(p.y + p.vy * dt, p.fall ? 0.1 : -999); p.z += p.vz * dt;
      }
      const t = Math.max(0, p.life / (p.full || 1));
      w.set(t > 0 ? [p.x, p.y, p.z, p.size * (1 + p.grow * (1 - t))] : [0, -999, 0, 0], i * 4);
      l.set(t > 0 ? [...p.tint, p.alpha * t] : [0, 0, 0, 0], i * 4);
    });
    this.where.needsUpdate = this.look.needsUpdate = true;
  }
}

const MARKS = 1400;
export class Skids {
  constructor(scene) {
    const g = new THREE.PlaneGeometry(0.42, 1).rotateX(-Math.PI / 2);
    this.born = new THREE.InstancedBufferAttribute(new Float32Array(MARKS).fill(-99), 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('born', this.born);
    this.now = uniform(0);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.colorNode = color('#2A1712');
    m.opacityNode = smoothstep(16, 5, this.now.sub(attribute('born', 'float'))).mul(smoothstep(0.5, 0.3, uv().x.sub(0.5).abs())).mul(0.42);
    this.mesh = new THREE.InstancedMesh(g, m, MARKS);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    this.next = 0;
    this.last = [null, null];
  }
  lay(side, x, y, z) {
    const a = this.last[side];
    if (!a) { this.last[side] = { x, y, z }; return; }
    const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz);
    if (d < 0.5) return;
    if (d < 4 && Math.abs(y - a.y) < 0.6) {
      const i = this.next++ % MARKS;
      this.mesh.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3((x + a.x) / 2, Math.max(y, a.y) + 0.1, (z + a.z) / 2), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(dx, dz)), new THREE.Vector3(1, 1, d + 0.02)));
      this.born.array[i] = this.now.value;
      this.mesh.instanceMatrix.needsUpdate = this.born.needsUpdate = true;
    }
    this.last[side] = { x, y, z };
  }
  lift() { this.last = [null, null]; }
}

/** Soft dark patches under the cars, for when real moving shadows are too much. */
export class Blobs {
  constructor(scene, count, dark = 0.62) {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    m.colorNode = color('#140d22');
    m.opacityNode = smoothstep(0.5, 0.12, length(uv().sub(0.5))).mul(dark);
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.6, 6).rotateX(-Math.PI / 2), m, count);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }
  update(cars) {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < this.mesh.count; i++) {
      const c = cars[i];
      if (c) M.compose(new THREE.Vector3(c.x, c.y + 0.13, c.z), q.setFromEuler(e.set(c.pitch, c.heading, c.roll, 'YXZ')), new THREE.Vector3(1, 1, 1)); else M.makeScale(0, 0, 0);
      this.mesh.setMatrixAt(i, M);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const RAYS = { density: 0.35 };
/** What the headlights throw on the road at night. */
export class Headlights {
  constructor(scene, count) {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const far = uv().y.oneMinus(), wide = far.mul(0.33).add(0.07), lamp = (x) => smoothstep(1, 0, uv().x.sub(0.5).add(x).abs().div(wide)).pow(1.6);
    m.colorNode = color('#ffe0a8').mul(lamp(0.07).add(lamp(-0.07))).mul(smoothstep(0, 0.08, far)).mul(pow(far.oneMinus(), 1.7)).mul(0.62);
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(13, 25).rotateX(-Math.PI / 2).translate(0, 0, 14.6), m, count);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }
  update(cars) {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < this.mesh.count; i++) { const c = cars[i]; if (c) M.compose(new THREE.Vector3(c.x, c.y + 0.16, c.z), q.setFromEuler(e.set(c.pitch, c.heading, c.roll, 'YXZ')), new THREE.Vector3(1, 1, 1)); else M.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, M); }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** How the picture is finished. The low level only smooths edges and darkens the corners. */
export function buildLens(renderer, scene, camera, { sun, map } = {}) {
  const [colour, hard] = map?.tone === 'agx' ? [1.46, 1.2] : [1.14, 1.16]; // AgX is true to its hues but pale, so it gets more of both
  const focus = uniform(12), rush = uniform(0), depth = uniform(85), rays = uniform(0.5); // depth: how far behind the focus things are fully soft
  const vignette = smoothstep(1.05, 0.35, length(uv().sub(0.5).mul(vec2(1.05, 0.95)))).mul(0.38).add(0.62);
  const main = pass(scene, camera);
  main.options.samples = Q.samples;
  const passes = [main];
  let shafts = null;
  if (Q.ao) {
    const pre = pass(scene, camera, { type: THREE.UnsignedByteType });
    passes.push(pre);
    pre.transparent = false;
    pre.setMRT(mrt({ output: packNormalToRGB(normalView) }));
    const shade = ssao(pre.getTextureNode('depth'), sample((at) => unpackRGBToNormal(pre.getTextureNode().sample(at))), camera);
    shade.radius.value = 2.4;
    main.contextNode = builtinAOContext(shade.getTextureNode().sample(screenUV).r);
    if (Q.rays && sun) { // sunlight hanging in the air, cut up by whatever stands in its way
      shafts = godrays(pre.getTextureNode('depth'), camera, sun);
      shafts.raymarchSteps.value = Q.rays; shafts.density.value = RAYS.density; shafts.maxDensity.value = 0.6; shafts.distanceAttenuation.value = 1;
    }
  }
  const sharp = main.getTextureNode('output');
  let picture = sharp;
  if (Q.bloom) {
    // Speed blur: smear the edges of the picture away from the middle, never the car.
    const n = Q.rays ? 16 : Q.dof ? 11 : 8; // too few steps show as grain
    picture = Fn(() => {
      const from = uv().sub(vec2(0.5, 0.45)), edge = smoothstep(0.18, 0.75, length(from)).mul(rush);
      const sum = vec3(0).toVar(), start = interleavedGradientNoise(screenCoordinate.xy); // each pixel starts a little later, so the steps do not show
      for (let i = 0; i < n; i++) sum.addAssign(sharp.sample(uv().sub(from.mul(edge).mul(start.add(i).mul(0.085 / n)))).rgb);
      return vec4(sum.div(n), 1);
    })();
  }
  if (Q.dof) picture = dof(convertToTexture(picture), main.getViewZNode(), focus, depth, 1.5);
  let lit = picture.rgb;
  if (!Q.dof) { // crisp again after drawing fewer pixels than the screen has
    const px = vec2(1).div(vec2(textureSize(sharp))), at = (x, y) => sharp.sample(uv().add(px.mul(vec2(x, y)))).rgb, round = at(1, 0).add(at(-1, 0)).add(at(0, 1)).add(at(0, -1)).mul(0.25);
    lit = lit.add(sharp.rgb.sub(round).clamp(-0.1, 0.1).mul(0.28)).max(0);
  }
  { // Speed lines, only at the rim of the picture, only when it is really fast.
    const from = uv().sub(vec2(0.5, 0.45)), far = length(from), turn = atan(from.y, from.x), ray = grain(vec2(turn.mul(1.9), time.mul(0.9).add(turn.mul(3)))).a, dash = grain(vec2(turn.mul(1.9), far.mul(0.22).sub(time.mul(0.75)))).g;
    lit = lit.add(vec3(0.85, 0.93, 1).mul(smoothstep(0.8, 0.98, ray).mul(smoothstep(0.42, 0.72, dash)).mul(smoothstep(0.34, 0.72, far)).mul(smoothstep(0.35, 1, rush)).mul(0.18)));
  }
  let glow = null;
  if (Q.bloom) { glow = bloom(sharp, 0.32, 0.55, 1.15); if (!Q.dof) glow.setResolutionScale(0.25); lit = lit.add(glow.rgb); }
  if (shafts) {
    const t = shafts.getTextureNode(), step = vec2(1).div(vec2(textureSize(t))), sum = float(0).toVar(); // smooths the grain away
    lit = lit.add(Fn(() => { for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) sum.addAssign(t.sample(uv().add(step.mul(vec2(x, y).mul(1.6)))).r); 
      // Dust shines most when you look towards the light. Away from it the air stays clear, or every night would turn grey.
      const eye = getViewPosition(uv(), float(0.5), uniform(camera.projectionMatrixInverse)), to = normalize(uniform(camera.matrixWorld).mul(vec4(eye, 0)).xyz), towards = max(dot(to, ROOM.sun), 0);
      return color(sun.tint).mul(sum.div(9)).mul(pow(towards, 5).mul(1.2).add(pow(towards, 40)).add(0.05)).mul(rays); })());
  }
  // Grading, like film: a little more contrast and colour, cool shadows against warm light.
  const bright = dot(lit, vec3(0.2126, 0.7152, 0.0722)), rich = mix(vec3(bright), lit, colour).max(0), graded = pow(rich.div(0.2), vec3(hard)).mul(0.2);
  const toned = graded.mul(mix(vec3(0.95, 0.98, 1.08), vec3(1.04, 1.0, 0.95), smoothstep(0.02, 0.7, bright)));
  const pipeline = new THREE.RenderPipeline(renderer, vec4(toned.mul(vignette), 1));
  if (!Q.samples) { pipeline.outputColorTransform = false; pipeline.outputNode = fxaa(renderOutput(vec4(toned.mul(vignette), 1))); }
  return { pipeline, focus, rush, depth, glow, rays, ready: async () => { for (const p of passes) await p.compileAsync(renderer); } };
}
