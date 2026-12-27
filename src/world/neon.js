// The air, the rain and the far city of Neon City. The streets are wet, so every sign shows twice.
import * as THREE from 'three/webgpu';
import { abs, attribute, color, float, floor as down, fract, hash, instanceIndex, length, max, mix, normalGeometry, positionGeometry, positionWorld, sin, smoothstep, step, time, uv, vec2, vec3, normalize, cameraPosition, reflect, pow } from 'three/tsl';
import { hoverCar } from '../props/neon2.js';
import { Q } from '../quality.js';
import { grain, surroundings } from '../shader.js';
import { bake, box, mesh, paint } from '../shapes.js';
import { dome, dots, floor, light, pool } from './stage.js';

const PINK = '#ff2d95', CYAN = '#00e5ff', AMBER = '#ffb000', VIOLET = '#9d5cff', GREEN = '#7cff5b';

function sky() {
  const up = uv().y.sub(0.5).mul(2), round = uv().x, cloud = grain(vec2(round.mul(3), up.mul(1.1)).add(vec2(time.mul(0.002), 0))).r.mul(0.65).add(grain(vec2(round.mul(8), up.mul(3)).add(vec2(time.mul(0.004), 0))).g.mul(0.35));
  let c = mix(color('#ff3d8b').mul(0.75), color('#5a1f8f').mul(0.8), smoothstep(0, 0.16, up)); // the city lights the clouds from below
  c = mix(c, color('#1b1250'), smoothstep(0.1, 0.4, up)); c = mix(c, color('#070618'), smoothstep(0.35, 0.95, up));
  c = c.mul(cloud.mul(1.35).add(0.3)).add(color('#ff4fa0').mul(smoothstep(0.55, 0.8, cloud)).mul(smoothstep(0.5, 0.05, up)).mul(0.35));
  const at = vec2(round.sub(0.62).mul(7.5), up.sub(0.36).mul(2.6)), r = length(at), lines = step(0.28, fract(at.y.mul(17).add(at.y.mul(at.y).mul(14)))); // a huge moon behind the towers, striped like an old screen
  c = c.add(mix(color('#ff2d95'), color('#ffd23f'), smoothstep(-0.42, 0.42, at.y)).mul(smoothstep(0.44, 0.43, r)).mul(mix(lines, float(1), smoothstep(0, 0.2, at.y))).mul(1.7)).add(color('#ff5da8').mul(smoothstep(0.95, 0.4, r)).mul(0.28));
  const beam = (x, tint, speed) => color(tint).mul(smoothstep(0.012, 0, abs(round.sub(x).sub(sin(time.mul(speed).add(x * 20)).mul(up).mul(0.09))))).mul(smoothstep(0.7, 0.02, up)).mul(0.5); // searchlights
  return c.add(beam(0.2, CYAN, 0.31)).add(beam(0.43, PINK, 0.23)).add(beam(0.83, CYAN, 0.27)).mul(1.1);
}

/** Wet concrete slabs with glowing seams here and there. */
function ground() {
  const p = positionWorld.xz, cell = p.div(12), id = down(cell), q = fract(cell).sub(0.5).abs(), seam = smoothstep(0.476, 0.488, max(q.x, q.y)), r = hash(id.x.add(id.y.mul(131)).add(9000));
  const wide = p.div(72), wq = fract(wide).sub(0.5).abs(), vein = smoothstep(0.4945, 0.4975, max(wq.x, wq.y)), run = fract(p.x.add(p.y).div(90).sub(time.mul(0.35))), tint = mix(color(PINK), color(CYAN), step(0.5, hash(down(wide.x).add(down(wide.y).mul(17)).add(300))));
  const wet = smoothstep(0.38, 0.62, grain(p.mul(0.013)).r), eye = normalize(positionWorld.sub(cameraPosition)), graze = pow(max(eye.y.negate(), 0).oneMinus(), 4), ripple = grain(p.mul(0.21).add(time.mul(0.12))).rg.sub(0.5).mul(0.07);
  const mirror = surroundings(reflect(eye, normalize(vec3(ripple.x, 1, ripple.y))), mix(3.4, 1.1, wet)).mul(graze.mul(0.75).add(0.05)).mul(wet.mul(0.7).add(0.3));
  return { color: mix(color('#20233f'), color('#2c2f55'), r).mul(grain(p.mul(0.11)).g.mul(0.5).add(0.7)).mul(seam.mul(0.6).oneMinus()).mul(wet.mul(0.35).oneMinus()), rough: 0.42, coat: 0.4, glow: tint.mul(vein).mul(pow(run, 3).mul(2.6).add(0.35)).add(mirror) };
}

/** Hundreds of towers all round, in one drawing. Their windows are painted by the graphics card. */
function skyline([hw, hd]) {
  const n = [90, 130, 190, 240][Q.level], geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), m = new THREE.MeshBasicNodeMaterial({ fog: false }), size = attribute('size', 'vec4'), sizes = [];
  const side = max(abs(normalGeometry.x), abs(normalGeometry.z)), across = mix(positionGeometry.x, positionGeometry.z, step(0.5, abs(normalGeometry.x))).add(0.5).mul(size.x), high = positionGeometry.y.mul(size.y), cell = vec2(across.div(5.5), high.div(6.5)), id = down(cell.add(0.001)), q = fract(cell), own = down(size.z.mul(977).add(0.5)).add(down(normalGeometry.x.mul(2).add(2.5)).mul(61)), any = (n) => hash(id.x.add(id.y.mul(37)).add(own.mul(3)).add(n).toUint()), on = step(0.6, any(70)); // whole numbers only, or the windows flicker
  const lit = mix(mix(color('#ffcf7a'), color(CYAN), step(0.6, hash(id.y.add(own).add(40).toUint()))), color(PINK), step(0.84, any(9000))), pane = step(0.2, q.x).mul(step(q.x, 0.8)).mul(step(0.25, q.y)).mul(step(q.y, 0.78));
  const crown = smoothstep(0.978, 0.985, positionGeometry.y).mul(step(0.45, fract(size.z.mul(7.3)))), stripe = smoothstep(0.47, 0.49, abs(across.div(size.x).sub(0.5))).mul(step(0.62, fract(size.z.mul(3.7)))), edge = mix(color(PINK), color(CYAN), step(0.5, fract(size.z.mul(19))));
  const air = mix(color('#5b2a86'), color('#2a1a5e'), smoothstep(0, 190, positionWorld.y)), body = mix(color('#0b0d22'), color('#191a3c'), positionGeometry.y);
  m.colorNode = mix(body.add(lit.mul(pane).mul(on).mul(side).mul(0.6)).add(edge.mul(crown.max(stripe)).mul(side).mul(1.5)), air, size.w.mul(smoothstep(230, -20, positionWorld.y).mul(0.55).add(0.32)));
  const all = new THREE.InstancedMesh(geo, m, n), M = new THREE.Matrix4(), r = (i, k) => Math.abs(Math.sin(i * 127.1 + k * 311.7) * 43758.5) % 1;
  for (let i = 0; i < n; i++) { const a = (i + r(i, 1) * 0.8) / n * Math.PI * 2, far = 40 + r(i, 2) ** 1.5 * 480, w = 30 + r(i, 3) * 44, h = 60 + r(i, 4) ** 2 * 190 + far * 0.24, k = Math.min((hw + far) / Math.abs(Math.sin(a) || 1e-6), (hd + far) / Math.abs(Math.cos(a) || 1e-6)); M.makeRotationY(0).scale(new THREE.Vector3(w, h, w)).setPosition(Math.sin(a) * k + Math.sign(Math.sin(a)) * w / 2, -6, Math.cos(a) * k + Math.sign(Math.cos(a)) * w / 2); all.setMatrixAt(i, M); sizes.push(w, h, r(i, 5), Math.min(1, far / 420)); }
  geo.setAttribute('size', new THREE.InstancedBufferAttribute(new Float32Array(sizes), 4)); all.frustumCulled = false;
  return all;
}

/** Rain that falls round the camera, wherever it is. */
function rain() {
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), r = (n) => hash(instanceIndex.add(n * 1000)), W = 90, H = 46;
  const wrap = (v, c, size) => fract(v.sub(c).div(size)).sub(0.5).mul(size).add(c); // always the same drops, always near
  m.positionNode = vec3(wrap(r(1).mul(W), cameraPosition.x, W), fract(r(2).sub(time.mul(r(4).mul(0.5).add(1.5)))).mul(H).sub(8).add(cameraPosition.y), wrap(r(3).mul(W), cameraPosition.z, W));
  m.scaleNode = vec2(0.045, r(5).mul(1.4).add(1.3)); m.colorNode = mix(color('#8fb7ff'), color('#ff9ad0'), r(6)).mul(0.75); m.opacityNode = smoothstep(0.5, 0, abs(uv().x.sub(0.5))).mul(smoothstep(0, 0.4, uv().y)).mul(smoothstep(1, 0.7, uv().y)).mul(smoothstep(7, 16, length(positionWorld.sub(cameraPosition)))).mul(0.34);
  const s = new THREE.Sprite(m); s.count = [260, 600, 1300, 2000][Q.level]; s.frustumCulled = false; s.renderOrder = 5; return s;
}

/** Lights of flying cars on their way across town, in lanes above the roofs. */
function traffic([hw]) {
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), r = (n) => hash(instanceIndex.add(n * 1000)), lane = down(r(1).mul(6)), way = step(3, lane).mul(2).sub(1), go = fract(r(2).add(time.mul(r(3).mul(0.012).add(0.022)))).sub(0.5).mul(way).mul(hw * 5);
  m.positionNode = mix(vec3(go, lane.mul(17).add(88), lane.mul(120).sub(300)), vec3(lane.mul(150).sub(380), lane.mul(14).add(104), go), step(0.5, r(4)));
  m.scaleNode = vec2(5.5, 1.1); m.colorNode = mix(color('#ff4a3d'), color('#dff4ff'), step(0.5, r(5))).mul(2.4); m.opacityNode = smoothstep(0.5, 0, length(uv().sub(0.5)));
  const s = new THREE.Sprite(m); s.count = [50, 80, 130, 160][Q.level]; s.frustumCulled = false; return s;
}

export function dress({ scene, map, track }) {
  const [hw, hd] = map.size;
  const sun = light(scene, { tint: '#b9a6ff', power: 2.7, from: [0.42, 0.78, -0.46], sky: '#7a5cff', ground: '#ff3d9a', soft: 1.95, air: '#3a1a66', near: 150, far: 1050, behind: '#0a0720', bounce: 0.5, haze: 0.8, mist: 0.34, mirror: { sky: '#5a3bd6', ground: '#3a1440', glow: '#ff5fb0' }, reach: 160 });
  const outside = new THREE.Mesh(new THREE.CircleGeometry(1500, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: '#140d30' })); outside.position.y = -6;
  scene.add(floor(map.size, ground(), 8, '#14162c'), outside, dome(sky(), 1700), skyline(map.size), rain(), traffic(map.size));

  // A wall of light bars round the town.
  const wall = new THREE.Group(), dark = paint('#1b1e3d', { rough: 0.5 }), bars = [PINK, CYAN].map((c) => paint(c, { glow: 1.3 }));
  for (const s of [-1, 1]) for (const [x, z, long, turn] of [[s * (hw + 3), 0, hd * 2 + 12, 0], [0, s * (hd + 3), hw * 2, Math.PI / 2]]) { const g = new THREE.Group(); g.add(mesh(box(6, 9, long, 0.4), dark, 0, 4.5, 0), ...[3.4, 6.4].map((y, k) => mesh(box(6.3, 0.35, long, 0.1), bars[k], 0, y, 0))); g.position.set(x, 0, z); g.rotation.y = turn; wall.add(g); }
  scene.add(bake(wall));

  const lamps = [], glow = (x, y, z, tint, power, reach, wide = 0.8) => { lamps.push({ x, y, z, color: tint, power, reach }); if (Q.level) scene.add(pool(x, z, reach * wide, tint, power * 0.2)); }, SIGN = [PINK, CYAN, AMBER, VIOLET, GREEN, PINK];
  let n = 0;
  for (const [name, args, x, z, turn = 0] of map.placed(track)) {
    if (name === 'neon2.lamp') glow(x, 15, z, n++ % 2 ? '#7fd8ff' : '#ffb3dc', 1.7, 34);
    if (name === 'neon2.sign') glow(x, 11, z, SIGN[args[0]], 1.5, 26);
    if (name === 'neon.shops') glow(x + Math.sin(turn) * 11, 8, z + Math.cos(turn) * 11, [AMBER, PINK, CYAN][args[0]], 1.8, 34);
    if (name === 'neon.billboard') glow(x + Math.sin(turn) * 9, 18, z + Math.cos(turn) * 9, [PINK, AMBER, CYAN, VIOLET][args[0]], 2.2, 46);
    if (name === 'neon.gate') glow(x, 13, z, CYAN, 1.8, 34);
    if (name === 'neon.holoCat') glow(x, 16, z, CYAN, 2.6, 60);
  }
  // Red lamps on the far roofs, blinking or not, and taxis gliding over the road.
  scene.add(dots(Array.from({ length: 46 }, (_, i) => { const a = i / 46 * 6.283; return [Math.sin(a) * (hw + 90 + (i * 53 % 160)), 120 + (i * 37 % 130), Math.cos(a) * (hd + 90 + (i * 71 % 160)), i % 3 ? '#ff3b3b' : CYAN]; }), 1.3, 5));
  const taxis = Array.from({ length: Q.level ? 7 : 3 }, (_, i) => { const t = bake(hoverCar([PINK, AMBER, CYAN, VIOLET][i % 4])); t.scale.setScalar(1.15); scene.add(t); return { t, at: i / 7 * track.count, speed: (26 + i * 3) * (i % 2 ? 1 : -1), y: 30 + (i % 3) * 9, lane: (i % 2 ? 1 : -1) * 7 }; });
  const tick = (cars, dt, now) => { for (const o of taxis) { o.at = (o.at + o.speed * dt / track.gap + track.count) % track.count; const i = Math.floor(o.at), k = o.at - i, p = track.get(i), q = track.get(i + 1), x = p.x + (q.x - p.x) * k + p.tz * o.lane, z = p.z + (q.z - p.z) * k - p.tx * o.lane; o.t.position.set(x, o.y + p.y + Math.sin(now * 1.3 + o.y) * 0.8, z); const want = p.heading + (o.speed < 0 ? Math.PI : 0); o.turn = o.turn === undefined ? want : o.turn + Math.atan2(Math.sin(want - o.turn), Math.cos(want - o.turn)) * Math.min(1, dt * 2.5); o.t.rotation.y = o.turn; } };
  return {
    sun, lamps, tick,
    road: { wet: 1.35, base: '#454a78', shoulder: '#5a5e94', line: '#9ff3ff', curbs: ['#ff2d95', '#22264a'], side: '#2a2f55', post: '#3a4070', rails: ['#e01e80', '#1b2a66'], ink: '#0d1026', glow: 0.75, railGlow: 0.3, rough: 0.55 },
  };
}
