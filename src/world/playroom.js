// A child's room: a big rug with a city on it. night: moon and lamps. Otherwise a sunny afternoon.
import * as THREE from 'three/webgpu';
import { abs, color, float, floor as down, fract, hash, length, max, min, mix, positionWorld, sin, smoothstep, step, uv, vec2 } from 'three/tsl';
import { bake, box, cyl, mesh, paint } from '../shapes.js';
import { ToyMaterial, grain } from '../shader.js';
import { beams, dome, dots, drift, floor, light, pool } from './stage.js';

function rug([hw, hd], night) {
  const p = positionWorld.xz, cell = p.div(62), id = down(cell), q = fract(cell).sub(0.5).abs();
  const square = smoothstep(0.41, 0.4, max(q.x, q.y).add(min(q.x, q.y).mul(0.06))); // printed city blocks with round corners
  const pick = hash(id.x.add(id.y.mul(57)).add(500));
  const [a, b, c, d] = night ? ['#4C4A8E', '#7A4F92', '#2F7480', '#A05A78'] : ['#6FB7A8', '#F0C36A', '#E88F6E', '#8FA6DA'];
  let k = mix(mix(color(a), color(b), step(0.35, pick)), mix(color(c), color(d), step(0.82, pick)), step(0.62, pick));
  k = mix(color(night ? '#3A3468' : '#F1E3C8'), k, square);
  const river = abs(p.y.sub(sin(p.x.mul(0.012)).mul(60)).add(20)).sub(17); // a river winds through town
  k = mix(k, color(night ? '#2F74A8' : '#69BDE0'), smoothstep(1, -1, river));
  k = mix(k, color(night ? '#8FC3EA' : '#FFFFFF'), smoothstep(1.2, 0.4, abs(river.add(4))).mul(0.5));
  const edge = min(float(hw).sub(abs(p.x)), float(hd).sub(abs(p.y))); // stripes along the hem
  k = mix(k, mix(color('#F2B632'), color(night ? '#C8503C' : '#D9503B'), step(0.5, fract(edge.div(7)))), step(edge, float(14)));
  const wool = grain(p.mul(0.09)).g.mul(0.5).add(grain(p.mul(0.35)).a.mul(0.35));
  return { color: k.mul(wool.add(0.62)), rough: 0.95 };
}

function room([hw, hd], night) {
  const g = new THREE.Group(), wall = paint(night ? '#5B4C86' : '#E9C9A8', { rough: 1 }), trim = paint(night ? '#5A5690' : '#FFF1D6', { rough: 0.7 }), wood = paint(night ? '#4A3550' : '#B9794B', { rough: 0.8 });
  const X = hw + 230, Z = hd + 190;
  g.add(mesh(box(X * 2, 10, Z * 2, 0.2), wood, 0, -7.2, 0));
  for (const s of [-1, 1]) {
    g.add(mesh(box(X * 2, 460, 10, 0.2), wall, 0, 220, s * Z), mesh(box(10, 460, Z * 2, 0.2), wall, s * X, 220, 0));
    g.add(mesh(box(X * 2, 26, 14, 1), trim, 0, 11, s * Z), mesh(box(14, 26, Z * 2, 1), trim, s * X, 11, 0));
    for (let i = -8; i <= 8; i++) g.add(mesh(box(16, 420, 1, 0.1), paint(night ? '#66568F' : '#F3D9BC', { rough: 1 }), i * 70, 240, s * (Z - 6)));
  }
  // The wooden frame around the rug keeps cars on it.
  for (const s of [-1, 1]) g.add(mesh(box(hw * 2 + 12, 9, 6, 1), paint('#C98B57'), 0, 4.5, s * (hd + 3)), mesh(box(6, 9, hd * 2 + 12, 1), paint('#C98B57'), s * (hw + 3), 4.5, 0));
  // Shelves, a bed and a toy chest, big and simple: they are always far away.
  const toys = ['#D9503B', '#2F9C95', '#F2B632', '#6C5BB0', '#9BD3B5'];
  for (let k = 0; k < 3; k++) { g.add(mesh(box(420, 7, 60, 1), trim, -X * 0.35, 90 + k * 80, -Z + 36)); for (let i = 0; i < 12; i++) g.add(mesh(i % 3 ? box(20, 26 + (i * 7) % 24, 30, 2) : cyl(13, 13, 28, 16), paint(toys[(i * 3 + k) % 5]), -X * 0.35 - 190 + i * 34, 108 + k * 80 + ((i * 7) % 24) / 2, -Z + 36)); }
  g.add(mesh(box(150, 70, 80, 4), paint('#6C5BB0'), X - 130, 30, -Z + 80), mesh(box(150, 30, 330, 10), paint(night ? '#8C9BD8' : '#F7E7C6'), X - 110, 80, 60), mesh(box(160, 60, 340, 4), wood, X - 110, 32, 60));
  const out = bake(g);
  out.traverse((o) => { o.castShadow = false; });
  return out;
}

function windowPane([hw, hd], night) {
  const m = new THREE.MeshBasicNodeMaterial({ fog: false }), p = uv();
  const bars = max(smoothstep(0.012, 0.008, abs(p.x.sub(0.5))), smoothstep(0.012, 0.008, abs(p.y.sub(0.5)))).max(step(0.47, max(abs(p.x.sub(0.5)), abs(p.y.sub(0.5)))));
  const cloud = smoothstep(0.45, 0.75, grain(p.mul(vec2(0.5, 0.9))).r);
  const moon = length(p.sub(vec2(0.7, 0.72)).mul(vec2(1.5, 1)));
  const night_ = mix(color('#1C2A66'), color('#5C6FC0'), p.y.oneMinus()).add(smoothstep(0.985, 1, grain(p.mul(1.3)).a).mul(1.4)).add(color('#FFF3D0').mul(smoothstep(0.085, 0.078, moon).mul(4).add(smoothstep(0.4, 0.05, moon).mul(0.35))));
  const day = mix(color('#BFE6FF'), color('#5FB0EC'), p.y).mul(1.7).add(cloud.mul(0.9));
  m.colorNode = mix(night ? night_ : day, color(night ? '#7C78B8' : '#FFF6E4'), bars);
  const w = new THREE.Mesh(new THREE.PlaneGeometry(330, 250), m);
  w.position.set(150, 230, -hd - 183);
  return w;
}

export function dress({ scene, map, track, night }) {
  const from = night ? [0.35, 0.75, -0.6] : [0.45, 0.8, -0.5], [hw, hd] = map.size;
  const sun = light(scene, night
    ? { tint: '#D9D6FF', power: 4.6, from, sky: '#A79BE6', ground: '#A0606A', soft: 2.5, air: '#5A4A86', near: 260, far: 1100, mirror: { sky: '#6E7BE0', ground: '#5A3550', glow: '#FFB46A' } }
    : { tint: '#FFE3B4', power: 5.6, from, sky: '#BFD4FF', ground: '#C08A5C', soft: 1.7, air: '#E7CDB4', near: 320, far: 1300, mirror: { sky: '#CFE2FF', ground: '#A87850', glow: '#FFF0C8' } });
  scene.add(floor(map.size, rug(map.size, night)), room(map.size, night), windowPane(map.size, night));

  const lamps = [];
  const glow = (x, y, z, tint, power, reach) => { lamps.push({ x, y, z, color: tint, power, reach }); if (night) scene.add(pool(x, z, reach * 0.9, tint, power * 0.16)); };
  for (const [name, , x, z, turn = 0] of map.placed(track)) {
    if (name.endsWith('rocketLamp')) glow(x, 34, z, '#FFB46A', night ? 2.6 : 0.4, 100);
    if (name.endsWith('streetLamp')) glow(x + Math.cos(turn) * 6, 20, z - Math.sin(turn) * 6, '#FFD08A', night ? 1.8 : 0, 46);
  }
  if (night) {
    const string = [], tints = ['#FF7A5C', '#FFD04A', '#5CE0B0', '#7FB2FF', '#FF8FD0'];
    for (let i = 0; i < 90; i++) { const t = i / 90 * 6; string.push([(i / 89 - 0.5) * hw * 2.6, 190 - Math.abs(Math.sin(t * Math.PI)) * 34, -hd - 150, tints[i % 5]]); }
    for (let i = 0; i < 70; i++) string.push([Math.sin(i * 91.7) * hw * 1.6, 150 + Math.abs(Math.sin(i * 37.3)) * 260, (i % 2 ? 1 : -1) * (hd + 180), '#B8FFC8']); // stars that glow in the dark
    scene.add(dots(string, 2.2, 3), drift(260, { area: [hw * 2, 60, hd * 2], tint: '#BFD0FF', bright: 1.1 }));
  } else scene.add(beams([[-60, -60, 90], [90, 20, 60], [220, -100, 80], [-230, 60, 70]], from, { tint: '#FFE2A8', strength: 0.06, length: 380 }), drift(300, { area: [hw * 2, 60, hd * 2], tint: '#FFE9C0' }));
  return {
    sun, lamps,
    road: night
      ? { wet: 0.8, base: '#77718F', shoulder: '#9A92B4', line: '#FFE08A', curbs: ['#FFF1D6', '#FF7A3C'], side: '#C98B57', glow: 0.5, rails: ['#FFB23C', '#FFF1D6'], railGlow: 0.35 }
      : { wet: 0.4, base: '#6B6F8E', shoulder: '#8B90B0', line: '#FFF6DC', curbs: ['#FFF6DC', '#E2503B'], side: '#D9A066', rails: ['#E2503B', '#FFF6DC'] },
  };
}
