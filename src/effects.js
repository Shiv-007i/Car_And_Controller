// Dust, sparks, skid marks and the camera's glass: glow, contact shadows, soft focus, speed blur.
import * as THREE from 'three/webgpu';
import { Fn, Loop, builtinAOContext, attribute, clamp, color, convertToTexture, float, instancedDynamicBufferAttribute, length, max, mix, mrt, normalView, packNormalToRGB, pass, sample, screenUV, smoothstep, uniform, unpackRGBToNormal, uv, vec2, vec3, vec4 } from 'three/tsl';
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
      this.mesh.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3((x + a.x) / 2, Math.max(y, a.y) + 0.05, (z + a.z) / 2), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(dx, dz)), new THREE.Vector3(1, 1, d + 0.02)));
      this.born.array[i] = this.now.value;
      this.mesh.instanceMatrix.needsUpdate = this.born.needsUpdate = true;
    }
    this.last[side] = { x, y, z };
  }
  lift() { this.last = [null, null]; }
}

export function buildLens(renderer, scene, camera) {
  const focus = uniform(12), rush = uniform(0);
  const pre = pass(scene, camera, { type: THREE.UnsignedByteType });
  pre.transparent = false;
  pre.setMRT(mrt({ output: packNormalToRGB(normalView) }));
  const normal = sample((at) => unpackRGBToNormal(pre.getTextureNode().sample(at)));
  const shade = ssao(pre.getTextureNode('depth'), normal, camera);
  shade.radius.value = 2.4;

  const main = pass(scene, camera);
  main.contextNode = builtinAOContext(shade.getTextureNode().sample(screenUV).r);
  main.options.samples = 4;
  const sharp = main.getTextureNode('output');
  // Speed blur: smear the edges of the picture away from the middle, never the car.
  const streaked = Fn(() => {
    const from = uv().sub(vec2(0.5, 0.45)), edge = smoothstep(0.18, 0.75, length(from)).mul(rush);
    const sum = vec3(0).toVar();
    for (let i = 0; i < 7; i++) sum.addAssign(sharp.sample(uv().sub(from.mul(edge).mul(i * 0.016))).rgb);
    return vec4(sum.div(7), 1);
  })();
  const soft = dof(convertToTexture(streaked), main.getViewZNode(), focus, 85, 1.5);
  const glow = bloom(sharp, 0.32, 0.55, 1.15);
  const lit = soft.rgb.add(glow.rgb);
  const vignette = smoothstep(1.05, 0.35, length(uv().sub(0.5).mul(vec2(1.05, 0.95)))).mul(0.38).add(0.62);
  const pipeline = new THREE.RenderPipeline(renderer, vec4(lit.mul(vignette), 1));
  return { pipeline, focus, rush };
}
