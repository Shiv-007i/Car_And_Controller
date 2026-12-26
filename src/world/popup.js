// The light and the paper of Pop-Up Land: flat colours, dots like a printed comic, and scenery standing in rows behind each other.
import * as THREE from 'three/webgpu';
import { atan, color, float, floor as down, fract, length, mix, normalize, positionLocal, positionWorld, sin, smoothstep, step, time, vec2 } from 'three/tsl';
import { cloud, hill, mountain, sun as sunny } from '../props/toonland.js';
import { INK } from '../props/cutout.js';
import { bake, box, mesh, paint } from '../shapes.js';
import { Q } from '../quality.js';
import { dome, floor, light } from './stage.js';

/** Printed dots in a slanted grid. p: where, size: one cell, full: 0 to 1, how big they are. */
const dotted = (p, size, full) => { const a = vec2(p.x.add(p.y), p.x.sub(p.y)).div(size * 1.414), c = fract(a).sub(0.5); return smoothstep(0.03, -0.03, length(c).sub(float(full).mul(0.62))); };

function sky() {
  const p = normalize(positionLocal), up = p.y, turn = atan(p.x, p.z), rays = step(0, sin(turn.mul(22).add(time.mul(0.05))));
  let c = mix(color('#ffe9a8'), color('#7fdcf7'), smoothstep(0.0, 0.26, up));
  c = mix(c, color('#2f9fe8'), smoothstep(0.22, 0.85, up));
  c = c.mul(rays.mul(smoothstep(0.75, 0.1, up)).mul(0.07).add(1));
  const at = vec2(turn.mul(60), up.mul(75)); // dots that thin out towards the horizon
  return mix(c, color('#1f86d6'), dotted(at, 2.2, smoothstep(0.18, 0.9, up).mul(0.75)).mul(0.5));
}
function ground() {
  const p = positionWorld.xz, wave = sin(p.x.mul(0.021)).add(sin(p.y.mul(0.027).add(1.3))).add(sin(p.x.add(p.y).mul(0.013))), patch = smoothstep(0.32, 0.36, wave), deep = smoothstep(-1.02, -1.06, wave);
  let c = mix(color('#5fbf3d'), color('#86d44c'), patch);
  c = mix(c, color('#3fa53b'), deep);
  c = mix(c, color('#49ad33'), dotted(p, 7, 0.36).mul(patch.oneMinus()).mul(0.55));
  const cell = down(p.div(23)), r = fract(sin(cell.x.mul(12.98).add(cell.y.mul(78.2))).mul(43758.5)), q = fract(p.div(23)).sub(0.5), a = atan(q.x, q.y); // here and there a flat daisy
  const petals = step(length(q), sin(a.mul(5)).abs().mul(0.035).add(0.05)).mul(step(0.72, r)), heart = step(length(q), 0.026).mul(step(0.72, r));
  c = mix(mix(c, mix(color('#ffffff'), color('#ff8fc7'), step(0.86, r)), petals), color('#ffd23f'), heart);
  return { color: c, rough: 1 };
}
/** Painted boards all round. */
function fence([hw, hd]) {
  const g = new THREE.Group(), tints = ['#ff5d5d', '#ffd23f', '#4cc9f0', '#ff8fc7', '#3ddc97', '#8b5cf6'], ink = paint(INK, { rough: 1 });
  const side = (x, z, long, turn) => { const n = Math.round(long / 13); for (let i = 0; i < n; i++) { const b = new THREE.Group(), h = 9.5 + (i % 3) * 0.9; b.add(mesh(box(12.4, h + 0.7, 1.1, 0.4), ink, 0, h / 2, 0), mesh(box(11.6, h, 1.4, 0.35), paint(tints[i % 6], { rough: 1, glow: 0.12 }), 0, h / 2, 0)); const at = (i - (n - 1) / 2) * long / n; b.position.set(x + Math.cos(turn) * at, 0, z - Math.sin(turn) * at); b.rotation.y = turn; g.add(b); } };
  for (const s of [-1, 1]) { side(s * (hw + 2.2), 0, hd * 2 + 6, Math.PI / 2); side(0, s * (hd + 2.2), hw * 2 + 6, 0); }
  return bake(g);
}

export async function dress({ scene, map }) {
  const [hw, hd] = map.size;
  const sun = light(scene, { tint: '#fff3d6', power: 3.3, from: [-0.5, 0.78, 0.42], sky: '#cfeeff', ground: '#c9e39a', soft: 1.9, air: '#c9eefb', near: 420, far: 1900, behind: '#bfeafb', reach: 180, bounce: 0.42, mirror: { sky: '#9fe3fa', ground: '#8fce6a', glow: '#fff6dc' } });
  const outside = new THREE.Mesh(new THREE.CircleGeometry(1500, 48).rotateX(-Math.PI / 2), new (floor([1, 1], ground()).material[2].constructor)(ground()));
  outside.position.y = -0.3;
  scene.add(floor(map.size, ground(), 8, '#3b9a45'), outside, dome(sky(), 1600), fence(map.size));

  // Rows of scenery round the garden, each further and paler, like the slides of a toy theatre.
  const rows = new THREE.Group(), put = (o, a, far, y = 0, size = 1) => { o.position.set(Math.sin(a) * (hw + far) * 1.02, y, Math.cos(a) * (hd + far) * 1.16); o.rotation.y = Math.atan2(-o.position.x, -o.position.z); o.scale.setScalar(size); rows.add(o); };
  for (let i = 0; i < 16; i++) put(hill(190 + (i % 3) * 30, 40 + (i % 4) * 9, i % 2 ? '#57b846' : '#6fcf55', i % 2 ? '#3f9a3a' : '#4fae42'), i / 16 * Math.PI * 2, 120 + (i % 2) * 34, -4);
  for (let i = 0; i < 12; i++) put(hill(260, 74 + (i % 3) * 16, i % 2 ? '#5cc6b8' : '#7ad6c2', i % 2 ? '#43a89c' : '#5bbcaa'), (i + 0.4) / 12 * Math.PI * 2, 300, -6);
  for (let i = 0; i < 10; i++) put(mountain(230 + (i % 3) * 40, 150 + (i % 4) * 26, ['#8b7bf0', '#7a9cf5', '#a78bfa'][i % 3]), (i + 0.2) / 10 * Math.PI * 2, 520, -8);
  for (let i = 0; i < [8, 12, 18, 22][Q.level]; i++) put(cloud(1.5 + (i % 4) * 0.55), i * 2.39996, 230 + (i % 5) * 70, 120 + (i * 37 % 100), 1);
  put(sunny(), Math.atan2(-0.5, 0.42), 780, 250, 1.9);
  const out = bake(rows); out.traverse((o) => { o.castShadow = o.receiveShadow = false; });
  scene.add(out);

  return {
    sun, lamps: [],
    road: { wet: 0.22, base: '#4a4078', shoulder: '#ffe9b8', line: '#fff8e4', curbs: ['#fff4dc', '#ff5d8f'], side: '#ff9f1c', post: '#3a4de0', rails: ['#ff5d5d', '#fff4dc'], ink: INK, glow: 0.05, railGlow: 0.05, rough: 0.9 },
  };
}
