// A shrine garden with a toy car in it: cherry trees at sunset, or maples under the moon.
// Trees, grass, wind, petals and houses are those of the 3D Engine, see src/nature.
import * as THREE from 'three/webgpu';
import { abs, atan, color, dot, float, length, mix, normalize, positionLocal, positionWorld, pow, sin, smoothstep, time, uv, vec2, vec3 } from 'three/tsl';
import { createBuildings } from '../nature/buildings.js';
import { createForest } from '../nature/forest.js';
import { createGrass } from '../nature/grass.js';
import { fallen, flying } from '../nature/petals.js';
import { blow } from '../nature/wind.js';
import { Q } from '../quality.js';
import { ToyMaterial, grain } from '../shader.js';
import { bake, box, mesh, paint } from '../shapes.js';
import { dome, dots, drift, floor, light, pool } from './stage.js';

const FROM = [-0.576, 0.416, 0.704]; // the sun the houses were baked for: low, from the front left
const PETALS = ['#f58fae', '#ffbccb', '#ffe3ea', '#e8708f'], LEAVES = ['#d8401c', '#f0a11e', '#b52a16', '#e8742a'];

/** Sky, clouds, a mountain with snow on it, and hills behind hills. */
function sky(night, clear) {
  const p = normalize(positionLocal), up = p.y, sun = normalize(vec3(...FROM)), near = dot(p, sun).max(0), a = atan(p.x, p.z), pole = vec2(p.x, p.z).div(up.max(0.05).add(0.22));
  const low = color(clear ? '#ffeadb' : night ? '#5a5f9a' : '#ffc98f'), mid = color(clear ? '#a5dcf7' : night ? '#2c3270' : '#f3a3a4'), top = color(clear ? '#3d8fe2' : night ? '#0f1238' : '#7a86cf');
  let c = mix(mix(low, mid, smoothstep(0, 0.22, up)), top, smoothstep(0.16, 0.75, up));
  const cloud = smoothstep(0.5, 0.78, grain(pole.mul(0.16).add(time.mul(0.0006))).r.mul(0.75).add(grain(pole.mul(0.5).add(time.mul(0.0011))).g.mul(0.3))).mul(smoothstep(0.03, 0.2, up));
  c = mix(c, mix(color(clear ? '#ffffff' : night ? '#6f78b8' : '#ffe2c4'), color('#ffffff'), pow(near, 5).mul(0.6)), cloud.mul(night ? 0.35 : 0.75));
  c = c.add(color(night ? '#cfd8ff' : '#ffb06a').mul(pow(near, 10).mul(night ? 0.22 : 0.45))).add(color(night ? '#f4f1ff' : '#fff0cf').mul(smoothstep(night ? 0.9982 : 0.9975, night ? 0.9988 : 0.9985, near).mul(night ? 2.2 : 6)));
  // The mountain stands opposite the sun, so the evening lights its snow.
  const off = abs(sin(a.sub(2.45).mul(0.5))).mul(2), ridge = grain(vec2(a.mul(2.1), 0.3)).g.sub(0.5).mul(0.012), peak = float(0.25).mul(pow(off.mul(-3.1).exp(), 0.82)).add(ridge).sub(0.012).min(0.226).max(0), slope = smoothstep(0.002, -0.002, up.sub(peak)), crown = smoothstep(0.135, 0.15, up.add(grain(vec2(a.mul(3.3), up.mul(0.6))).g.sub(0.5).mul(0.12))), shade = smoothstep(-0.05, 0.05, a.sub(2.45).add(grain(vec2(a.mul(2.6), up.mul(1.5))).g.sub(0.5).mul(0.2))).mul(0.3).add(0.7);
  c = mix(c, mix(color(clear ? '#7f9bd0' : night ? '#33386f' : '#9a86b8'), color(night ? '#a7afe0' : '#ffe9e4'), crown).mul(shade), slope.mul(smoothstep(0.95, 0.6, off)));
  for (const [k, high, tint] of [[1.1, 0.085, clear ? '#8fb7d8' : night ? '#2a3065' : '#c08aa4'], [2.3, 0.05, clear ? '#6fa392' : night ? '#1e2450' : '#9a6a86']]) c = mix(c, color(tint), smoothstep(0.003, -0.003, up.sub(grain(vec2(a.div(Math.PI * 2).mul(k * 2), k * 0.31)).r.sub(0.3).mul(high * 2.4).add(0.012))));
  return c;
}
/** From afar the ground has the colour of the grass on it, so nobody sees where the blades end. */
function earth(night) {
  const p = positionWorld.xz, a = grain(p.mul(0.006)).r, b = grain(p.mul(0.05)).g, moss = night ? ['#4a5a30', '#6f7440'] : ['#5a7430', '#8ea64a'];
  return { color: mix(mix(color(moss[0]), color(moss[1]), a), color(night ? '#5a4634' : '#a5875a'), smoothstep(0.62, 0.8, b.add(a.mul(0.15))).mul(0.5)), rough: 0.95 };
}
function water(x, z, rx, rz, night) {
  const p = positionWorld.xz, r1 = grain(p.mul(0.012).add(time.mul(0.012))).r, r2 = grain(p.mul(0.03).sub(time.mul(0.017))).g, wave = r1.add(r2).sub(1), edge = length(uv().sub(0.5)).mul(2);
  const m = new ToyMaterial({ color: mix(color(night ? '#16305a' : '#3b8a95'), color(night ? '#31528c' : '#8fd0c4'), smoothstep(0.55, 1, edge).add(wave.mul(0.35))), rough: 0.03, coat: 1 });
  m.normalNode = null;
  const w = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2).scale(rx, 1, rz), m), g = new THREE.Group();
  w.position.set(x, 0.1, z); w.receiveShadow = true; g.add(w);
  const n = Math.round((rx + rz) * 0.42), stone = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), paint('#a09ca6', { rough: 0.85 }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, s = 1.5 + (Math.sin(i * 7.3) + 1) * 0.6; stone.setMatrixAt(i, M.compose(new THREE.Vector3(x + Math.cos(a) * rx, 0.2, z + Math.sin(a) * rz), q.setFromEuler(new THREE.Euler(i, i * 2.1, 0)), new THREE.Vector3(s, s * 0.6, s * 1.1))); }
  stone.castShadow = stone.receiveShadow = true;
  g.add(bakeCrowd(stone)); return g;
}
/** Painted materials only work on baked shapes, so give the one stone its paint first. */
function bakeCrowd(crowd) { const one = bake(new THREE.Group().add(mesh(crowd.geometry, crowd.material))).children[0]; crowd.geometry = one.geometry; crowd.material = one.material; return crowd; }

/** A white garden wall with a tiled top, where the cars stop. */
function wall([hw, hd], night) {
  const g = new THREE.Group(), plaster = paint(night ? '#b9b4c6' : '#f3e6d0', { rough: 0.95 }), foot = paint('#7f7b86', { rough: 0.9 }), tile = paint(night ? '#2f3655' : '#4a5570', { rough: 0.45, coat: 0.3 });
  const side = (x, z, w, d) => { const long = Math.max(w, d), across = w > d; g.add(mesh(box(w, 9, d, 0.2), plaster, x, 5.5, z), mesh(box(w + 0.8, 2.4, d + 0.8, 0.3), foot, x, 1.2, z), mesh(box(w + (across ? 0 : 3.4), 1.1, d + (across ? 3.4 : 0), 0.4), tile, x, 10.4, z), mesh(box(w + (across ? 0 : 0.6), 1, d + (across ? 0.6 : 0), 0.4), tile, x, 11.3, z));
    for (let k = -long / 2 + 2; k < long / 2; k += 4) g.add(mesh(box(across ? 1.1 : 3.9, 0.7, across ? 3.9 : 1.1, 0.3), tile, x + (across ? k : 0), 11, z + (across ? 0 : k))); };
  for (const s of [-1, 1]) { side(s * (hw + 2.5), 0, 3, hd * 2 + 8); side(0, s * (hd + 2.5), hw * 2 + 2, 3); }
  return bake(g);
}

export async function dress({ scene, map, track, clear, night }) {
  const [hw, hd] = map.size, all = map.placed(track), of = (name) => all.filter(([m]) => m === `asset.${name}`), fresh = map.theme === 'castle', ponds = (map.ponds ?? [night ? [96, -34, 26, 22] : [22, -30, 48, 25]]).map((p) => p.map((v) => v * map.scale));
  const sun = light(scene, night
    ? { tint: '#c9d3ff', power: 2.6, from: FROM, sky: '#646694', ground: '#8a5a3c', soft: 1.3, air: '#3a4078', near: 240, far: 1150, behind: '#1b1f4a', reach: 170, mirror: { sky: '#5b64a8', ground: '#3a2a28', glow: '#e6ebff' } }
    : fresh ? { tint: '#fff1d4', power: 4.9, from: FROM, sky: '#b9dcf7', ground: '#a3a070', soft: 1.75, air: '#cfe6f2', near: 300, far: 1500, behind: '#bfe0f4', reach: 180, mirror: { sky: '#a8d4f2', ground: '#7f9a62', glow: '#fff3d8' } }
    : { tint: '#ffb873', power: 5.4, from: FROM, sky: '#a9a4dc', ground: '#a8794c', soft: 1.45, air: '#f0b9a4', near: 260, far: 1250, behind: '#f3a3a4', reach: 180, mirror: { sky: '#c3a9d6', ground: '#8a6a48', glow: '#ffbe7d' } });
  const wet = (x, z, more = 1) => ponds.some((pond) => ((x - pond[0]) / (pond[2] * more)) ** 2 + ((z - pond[1]) / (pond[3] * more)) ** 2 < 1);
  const halls = [...of('shrine_01'), ...of('house_01')], court = (x, z) => halls.some(([, , hx, hz, turn, s]) => { const c = Math.cos(turn), n = Math.sin(turn), dx = x - hx, dz = z - hz; return Math.abs(dx * c - dz * n) < s.w * 0.56 && Math.abs(dx * n + dz * c) < s.d * 0.62; });
  const free = (x, z) => (clear(x, z, 1.4) && !wet(x, z, 1.03) && !court(x, z) ? (clear(x, z, 5) ? 1 : 0.55) * (0.78 + 0.3 * Math.sin(x * 0.05) * Math.cos(z * 0.043)) : 0);

  const outside = new THREE.Mesh(new THREE.CircleGeometry(1300, 48).rotateX(-Math.PI / 2), new ToyMaterial(earth(night)));
  outside.position.y = -0.25;
  scene.add(floor(map.size, earth(night)), outside, dome(sky(night, fresh), 1500), wall(map.size, night), ...ponds.map((pond) => water(...pond, night)));
  if (fresh) { const isle = bake(new THREE.Group().add(mesh(new THREE.CylinderGeometry(65, 70, 3, 48), paint('#8d8a92', { rough: 0.95 }), 0, 0.2, 0), mesh(new THREE.CylinderGeometry(63, 64, 0.8, 48), paint('#7fa548', { rough: 1 }), 0, 1.7, 0))); scene.add(isle); }

  // trees inside the wall, and woods all round it
  const woods = new Map(), plant = (kind, x, z, size, turn) => { if (!woods.has(kind)) woods.set(kind, []); woods.get(kind).push({ x, z, y: 0, size, turn }); };
  for (const [, [kind, size], x, z, turn] of of('tree')) if (!wet(x, z, 1.04)) plant(kind, x, z, size, turn);
  const kinds = night ? ['maple_red', 'maple_red', 'ginkgo_gold', 'pine_black'] : ['sakura_pink', 'sakura_pink', 'sakura_white', 'pine_black'], rows = [260, 420, 620, 800][Q.level];
  for (let i = 0; i < rows; i++) { const a = i * 2.39996, r = 1 + (i / rows) ** 0.8 * 1.5, x = Math.cos(a) * (hw + 42) * r, z = Math.sin(a) * (hd + 42) * r * 1.12; if (Math.abs(x) > hw + 24 || Math.abs(z) > hd + 24) { const kind = kinds[(i * 7 + (i >> 3)) % 4]; plant(kind, x + Math.sin(i * 5.1) * 8, z + Math.cos(i * 3.7) * 8, (kind === 'maple_red' ? 7.6 : kind === 'ginkgo_gold' ? 5.2 : 6.2) * (0.85 + (Math.sin(i * 9.1) + 1) * 0.2), i); } }
  const things = await Promise.all([...[...woods].map(([kind, places]) => createForest(kind, places)), createGrass(map.size, free, fresh ? { colours: ['#3f7a24', '#93cf4f', '#d9e07a'] } : night ? { height: 0.9, colours: ['#33421f', '#93974a', '#d09a4c'] } : { colours: ['#3a5a1e', '#9dbb4a', '#dcc070'] })]);

  // what the wind carries, and what already lies under the trees
  const tints = night ? LEAVES : PETALS, spots = [];
  for (const [, , x, z] of of('tree')) for (let k = 0; k < [18, 45, 90, 90][Q.level]; k++) { const a = k * 2.4 + x, r = Math.sqrt((k + 0.5) / 90) * 40, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!wet(px, pz) && Math.abs(px) < hw && Math.abs(pz) < hd && !track.at.some((p) => p.y > 0.3 && Math.hypot(p.x - px, p.z - pz) < track.edge + 1)) spots.push([px, clear(px, pz, 0.5) ? 0.16 : 0.24, pz]); }
  const leaf = night ? 0.8 : 0.62;
  scene.add(flying(night ? 420 : 900, tints, { size: leaf }), fallen(spots, tints, leaf * 0.95));

  // houses, gates and lanterns
  const lit = night ? { soft: [0.22, 0.27, 0.55], lamps: 7 } : {}, stand = ([, [size], x, z, turn]) => ({ x, z, y: 0, turn, size }), posts = of('lantern_01').flatMap(([, [size, out], x, z, turn]) => [-1, 1].map((s) => ({ x: x + Math.cos(turn) * s * out, z: z - Math.sin(turn) * s * out, y: 0, turn, size })));
  scene.add(...await Promise.all([['shrine_01', of('shrine_01').map(stand)], ['house_01', of('house_01').map(stand)], ['torii_01', of('torii_01').map(stand)], ['lantern_01', posts]].map(([name, places]) => createBuildings(name, places, lit))));

  const lamps = night ? [...posts.map((p) => ({ x: p.x, y: 9, z: p.z, color: '#ffb45e', power: 2.2, reach: 46 })), ...halls.map(([, , x, z]) => ({ x, y: 16, z, color: '#ffb45e', power: 2.6, reach: 70 }))] : [];
  if (night) {
    for (const p of posts) scene.add(pool(p.x, p.z, 36, '#ff9a3c', 0.95));
    for (const [, , x, z, turn, s] of halls) scene.add(pool(x + Math.sin(turn) * s.d * 0.62, z + Math.cos(turn) * s.d * 0.62, 58, '#ff9a3c', 0.9));
    scene.add(dots(Array.from({ length: 150 }, (_, i) => { const a = i * 2.39996, up = 0.18 + ((i * 0.618) % 1) * 0.8, r = 1380, flat = Math.sqrt(1 - up * up); return [Math.cos(a) * r * flat, up * r, Math.sin(a) * r * flat, ['#fff6e0', '#d6e0ff', '#ffe2c4'][i % 3]]; }), 1.5, 3.4), drift(170, { area: [hw * 1.9, 30, hd * 1.9], low: 2, tint: '#ffd27a', bright: 2, size: [0.18, 0.42], sway: 8, twinkle: 0.5 }));
  } else scene.add(drift(200, { area: [hw * 1.9, 60, hd * 1.9], low: 2, tint: '#ffe0b0', bright: 1.7, size: [0.12, 0.3], rise: -2.5, sway: 4, twinkle: 0.5 }));
  for (const t of things) scene.add(t.group);

  return {
    sun, lamps,
    look(camera, seconds, car) { blow(seconds); for (const t of things) t.update(camera, car); },
    road: night
      ? { wet: 0.9, base: '#7a6f70', shoulder: '#9a8f8c', line: '#ffe3a6', curbs: ['#fff1d8', '#c23a22'], side: '#a82f1e', post: '#d9a441', rails: ['#c23a22', '#fff1d8'], ink: '#191624', glow: 0.4, railGlow: 0.28, rough: 0.66 }
      : { wet: 0.6, base: '#9a8f92', shoulder: '#bfb2ac', line: '#fff6e4', curbs: ['#fff6e4', '#cf3f27'], side: '#b8341f', post: '#d9a441', rails: ['#cf3f27', '#fff6e4'], ink: '#2a2030', glow: 0, railGlow: 0, rough: 0.74 },
  };
}
