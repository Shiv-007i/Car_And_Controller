// Dust, sparks, skid marks and the camera's glass: glow, contact shadows, soft focus, speed blur.
import * as THREE from 'three/webgpu';
import { Fn, attribute, builtinAOContext, color, convertToTexture, dot, instancedDynamicBufferAttribute, length, mix, mrt, normalView, packNormalToRGB, pass, pow, renderOutput, sample, screenUV, smoothstep, uniform, unpackRGBToNormal, uv, vec2, vec3, vec4 } from 'three/tsl';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { Q } from './quality.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { ssao } from 'three/addons/tsl/display/SSAONode.js';

const POOL = 260;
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
    m.colorNode = look.rgb;
    m.opacityNode = look.a.mul(smoothstep(0.5, 0.12, length(uv().sub(0.5))));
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
  constructor(scene, count) {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    m.colorNode = color('#140d22');
    m.opacityNode = smoothstep(0.5, 0.12, length(uv().sub(0.5))).mul(0.62);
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

/** How the picture is finished. The low level only smooths edges and darkens the corners. */
export function buildLens(renderer, scene, camera) {
  const focus = uniform(12), rush = uniform(0), depth = uniform(85); // depth: how far behind the focus things are fully soft
  const vignette = smoothstep(1.05, 0.35, length(uv().sub(0.5).mul(vec2(1.05, 0.95)))).mul(0.38).add(0.62);
  const main = pass(scene, camera);
  main.options.samples = Q.samples;
  if (Q.ao) {
    const pre = pass(scene, camera, { type: THREE.UnsignedByteType });
    pre.transparent = false;
    pre.setMRT(mrt({ output: packNormalToRGB(normalView) }));
    const shade = ssao(pre.getTextureNode('depth'), sample((at) => unpackRGBToNormal(pre.getTextureNode().sample(at))), camera);
    shade.radius.value = 2.4;
    main.contextNode = builtinAOContext(shade.getTextureNode().sample(screenUV).r);
  }
  const sharp = main.getTextureNode('output');
  let picture = sharp;
  if (Q.bloom) {
    // Speed blur: smear the edges of the picture away from the middle, never the car.
    const n = Q.dof ? 7 : 5;
    picture = Fn(() => {
      const from = uv().sub(vec2(0.5, 0.45)), edge = smoothstep(0.18, 0.75, length(from)).mul(rush);
      const sum = vec3(0).toVar();
      for (let i = 0; i < n; i++) sum.addAssign(sharp.sample(uv().sub(from.mul(edge).mul(i * 0.112 / n))).rgb);
      return vec4(sum.div(n), 1);
    })();
  }
  if (Q.dof) picture = dof(convertToTexture(picture), main.getViewZNode(), focus, depth, 1.5);
  let lit = picture.rgb;
  let glow = null;
  if (Q.bloom) { glow = bloom(sharp, 0.32, 0.55, 1.15); if (!Q.dof) glow.setResolutionScale(0.25); lit = lit.add(glow.rgb); }
  // Grading, like film: a little more contrast and colour, cool shadows against warm light.
  const bright = dot(lit, vec3(0.2126, 0.7152, 0.0722)), rich = mix(vec3(bright), lit, 1.1).max(0), graded = pow(rich.div(0.2), vec3(1.1)).mul(0.2);
  const toned = graded.mul(mix(vec3(0.95, 0.98, 1.08), vec3(1.04, 1.0, 0.95), smoothstep(0.02, 0.7, bright)));
  const pipeline = new THREE.RenderPipeline(renderer, vec4(toned.mul(vignette), 1));
  if (!Q.samples) { pipeline.outputColorTransform = false; pipeline.outputNode = fxaa(renderOutput(vec4(toned.mul(vignette), 1))); }
  return { pipeline, focus, rush, depth, glow };
}
