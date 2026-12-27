// Neon City. The street is a narrow canyon: dark wet stone, warm rooms behind the windows, few strong colours, and haze that eats the distance.
// Colours have jobs: amber is people (windows, shops, lamps), teal is the air and the glass, red-pink is only for signs.
import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, color, cross, dot, float, floor as down, fract, hash, instanceIndex, length, max, min, mix, normalGeometry, normalWorldGeometry, normalize, positionGeometry, positionWorld, pow, reflect, select, sin, smoothstep, step, time, uv, vec2, vec3 } from 'three/tsl';
import { hoverCar } from '../props/neon2.js';
import { Q } from '../quality.js';
import { ToyMaterial, grain, surroundings } from '../shader.js';
import { bake, box, cyl, mesh, paint } from '../shapes.js';
import { dome, floor, light, pool } from './stage.js';

const AMBER = '#ffa14a', TEAL = '#39d6c8', RED = '#ff1440', PALE = '#ffd9a6', TINTS = [AMBER, RED, TEAL, PALE, RED, AMBER], FLOOR = 6.4, SHOP = 11; // FLOOR: height of one storey, SHOP: of the ground floor
let FULL = true, G = 1.75; // set by dress, because the level can change while playing. G: how much everything glows. Strong computers get the rich city, weak ones a plain one; in both the cars stay the brightest thing
const rnd = (i, k = 0) => Math.abs(Math.sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5) % 1;
const whole = (n) => hash(down(n.add(0.5)).toUint()); // chance from whole numbers only, or it flickers

function sky() {
  const up = uv().y.sub(0.5).mul(2), round = uv().x, cloud = grain(vec2(round.mul(3), up.mul(1.2)).add(vec2(time.mul(0.002), 0))).r.mul(0.6).add(grain(vec2(round.mul(9), up.mul(3)).add(vec2(time.mul(0.004), 0))).g.mul(0.4));
  let c = mix(color('#7a4326'), color('#1d4048'), smoothstep(0, 0.13, up)); // the city lights its own smog from below: warm at the bottom, cold above
  c = mix(c, color('#0b1c26'), smoothstep(0.1, 0.42, up)); c = mix(c, color('#04080d'), smoothstep(0.35, 0.95, up));
  c = c.mul(cloud.mul(1.5).add(0.25));
  const beam = (x, speed) => color('#a8e6e0').mul(smoothstep(0.011, 0, abs(round.sub(x).sub(sin(time.mul(speed).add(x * 20)).mul(up).mul(0.09))))).mul(smoothstep(0.75, 0.05, up)).mul(0.22);
  return c.add(beam(0.2, 0.31)).add(beam(0.58, 0.23)).mul(0.9);
}

function ground() {
  const p = positionWorld.xz, cell = p.div(6.5), id = down(cell), q = fract(cell).sub(0.5).abs(), seam = smoothstep(0.47, 0.485, max(q.x, q.y)), r = whole(id.x.add(id.y.mul(131)).add(9000));
  const wet = smoothstep(0.36, 0.6, grain(p.mul(0.021)).r), eye = normalize(positionWorld.sub(cameraPosition)), graze = pow(max(eye.y.negate(), 0).oneMinus(), 4), ripple = grain(p.mul(0.21).add(time.mul(0.12))).rg.sub(0.5).mul(0.06);
  const mirror = surroundings(reflect(eye, normalize(vec3(ripple.x, 1, ripple.y))), mix(3.2, 1, wet)).mul(graze.mul(FULL ? 0.7 : 0.4).add(0.03)).mul(wet.mul(0.75).add(0.25));
  return { color: mix(color('#262b2e'), color('#383b3b'), r).mul(grain(p.mul(0.11)).g.mul(0.6).add(0.6)).mul(seam.mul(0.55).oneMinus()).mul(wet.mul(0.4).oneMinus()), rough: 0.5, coat: 0.3, glow: mirror };
}

/** Signs of a language nobody speaks: strokes across and down, picked by chance. q: 0 to 1 inside one sign, n: which one. */
const glyph = (q, n) => { let on = float(0); const bar = (v, at) => smoothstep(0.075, 0.045, abs(v.sub(at))), inside = step(0.1, q.x).mul(step(q.x, 0.9)).mul(step(0.1, q.y)).mul(step(q.y, 0.9)); [0.18, 0.5, 0.82].forEach((at, i) => { on = max(on, bar(q.y, at).mul(step(0.38, whole(n.mul(7).add(i + 1)))).mul(step(whole(n.mul(7).add(i + 21)).mul(0.4), q.x)), bar(q.x, at).mul(step(0.45, whole(n.mul(7).add(i + 41)))).mul(step(q.y, whole(n.mul(7).add(i + 61)).mul(0.5).add(0.5)))); }); return on.mul(inside); };

/** All houses in one drawing. Behind every window is a room: where you look through the glass decides what you see, as in a real one. */
function houses(list) {
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), n = list.length, size = new Float32Array(n * 4), all = new THREE.InstancedMesh(geo, null, n), M = new THREE.Matrix4(), R = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  list.forEach(({ x, z, turn, w, h, d, seed }, i) => { size.set([w, h, d, seed], i * 4); all.setMatrixAt(i, M.compose(new THREE.Vector3(x, 0, z), R.setFromAxisAngle(UP, turn), new THREE.Vector3(w, h, d))); });
  geo.setAttribute('size', new THREE.InstancedBufferAttribute(size, 4));
  const s = attribute('size', 'vec4'), N = normalWorldGeometry, side = step(abs(N.y), 0.5), u = normalGeometry.z.mul(positionGeometry.x).mul(s.x).sub(normalGeometry.x.mul(positionGeometry.z).mul(s.z)), v = positionGeometry.y.mul(s.y), face = s.w.mul(4).add(normalGeometry.x.add(1)).add(normalGeometry.z.add(1).mul(3));
  const shop = step(v, SHOP), cw = mix(float(5.4), float(9), shop), ch = mix(float(FLOOR), float(SHOP), shop), y = mix(v.sub(SHOP), v, shop), cell = vec2(u.div(cw).add(40), y.div(ch).add(0.0001)), id = down(cell), q = fract(cell), any = (k) => whole(id.x.mul(3).add(id.y.mul(311)).add(face.mul(17)).add(shop.mul(5000)).add(k));
  // Into the room: a ray from the eye through the glass to the first wall, floor, ceiling or back.
  const eye = positionWorld.sub(cameraPosition).normalize(), across = cross(vec3(0, 1, 0), N), ray = vec3(dot(eye, across), eye.y, dot(eye, N).negate().max(0.02)), deep = mix(float(5), float(8), shop);
  const far = (d, at, wide) => select(d.greaterThan(0), wide.sub(at), at.negate()).div(select(abs(d).lessThan(1e-4), float(1e-4), d)), tx = far(ray.x, q.x.mul(cw), cw), ty = far(ray.y, q.y.mul(ch), ch), tz = deep.div(ray.z), t = min(tx, min(ty, tz)), hit = vec3(q.x.mul(cw).add(ray.x.mul(t)), q.y.mul(ch).add(ray.y.mul(t)), ray.z.mul(t)), depth = hit.z.div(deep), back = step(tz, min(tx, ty)), flat = step(ty, min(tx, tz));
  const warm = mix(mix(color('#ffb266'), color('#ffd9a0'), any(3)), color('#7fe0d8'), step(0.86, any(4))), wall = mix(warm, warm.mul(color('#c98a6a')), any(5));
  const things = step(0.42, hash(down(hit.x.mul(1.1).add(id.x.mul(9)).add(50)).add(id.y.mul(31)).add(700).toUint())).mul(step(hit.y, hash(down(hit.x.mul(1.1).add(id.x.mul(9)).add(50)).add(900).toUint()).mul(ch).mul(0.6).add(0.6))).mul(back), shelf = step(0.82, fract(hit.y.div(1.9))).mul(back).mul(shop);
  const lampAt = smoothstep(2.2, 0.3, length(vec2(hit.x.sub(cw.mul(0.5)), hit.z.sub(deep.mul(0.45))))).mul(flat).mul(step(0, ray.y)).mul(0.7);
  // Goods on the shelves of a shop: rows of small things in many colours, no two alike.
  const row = hit.y.div(1.7), beside = mix(hit.z.add(30), hit.x, back), item = vec2(down(beside.div(0.62).add(id.x.mul(31)).add(200)), down(row)), chance = (k) => whole(item.x.add(item.y.mul(57)).add(face.mul(5)).add(k)), goods = mix(mix(color('#d8452e'), color('#f2c14e'), step(0.35, chance(1))), mix(color('#2f9c95'), color('#f7ead2'), step(0.5, chance(2))), step(0.62, chance(3))), stocked = shop.mul(back.max(step(tx, min(ty, tz)))).mul(step(fract(row), chance(5).mul(0.45).add(0.4))).mul(step(0.12, fract(beside.div(0.62)))).mul(step(hit.y, 7.2)).mul(step(0.2, chance(6)));
  let room = mix(wall.mul(mix(float(1), float(0.4), shop)), mix(goods, warm, FULL ? 0.3 : 0.55).mul(0.55), stocked).mul(mix(float(0.62), float(0.3), depth)).mul(mix(float(1), float(0.62), flat.max(back.oneMinus()))).mul(things.mul(0.72).oneMinus()).mul(shelf.mul(0.5).oneMinus()).add(warm.mul(lampAt));
  const person = smoothstep(0.42, 0.34, length(vec2(q.x.mul(cw).sub(any(8).mul(cw)), q.y.mul(ch).sub(mix(float(3.1), float(4.6), shop))).mul(vec2(1.25, 1)))).max(step(abs(q.x.mul(cw).sub(any(8).mul(cw))), 0.62).mul(step(q.y.mul(ch), mix(float(2.7), float(4.1), shop)))).mul(step(0.8, any(9))); // somebody at the window
  const blind = step(fract(q.y.mul(11)), 0.62).mul(step(any(6).mul(1.5), q.y)).mul(step(0.62, any(7))).mul(shop.oneMinus()); room = room.mul(blind.mul(0.75).oneMinus()).mul(person.mul(0.86).oneMinus());
  const open = step(mix(float(FULL ? 0.76 : 0.84), float(0.3), shop), any(1)), low = mix(float(0.2), float(0.09), shop), high = mix(float(0.8), float(0.7), shop), bars = smoothstep(0.018, 0.012, abs(q.x.sub(0.5))).max(smoothstep(0.02, 0.013, abs(q.y.sub(0.6))).mul(shop.oneMinus())), pane = step(0.13, q.x).mul(step(q.x, 0.87)).mul(step(low, q.y)).mul(step(q.y, high)).mul(bars.oneMinus()).mul(side);
  const glass = surroundings(reflect(eye, N), float(1.5)).mul(0.3).add(color('#0c1c20').mul(0.4));
  // Stone, its seams, and the dirt the rain draws down from every sill.
  const kind = whole(s.w.mul(13).add(5)), stone = mix(mix(color('#2d3436'), color('#4a3a30'), step(0.45, kind)), mix(color('#253038'), color('#3d3f3c'), step(0.85, kind)), step(0.68, kind)), streak = grain(vec2(u.mul(0.06).add(s.w), v.mul(0.006))).g, rough_ = grain(vec2(u, v).mul(0.05).add(s.w.mul(0.37))).r;
  const joint = smoothstep(0.035, 0.02, min(q.y, q.y.oneMinus())).max(smoothstep(0.022, 0.012, min(q.x, q.x.oneMinus()))).mul(side), sill = smoothstep(0.03, 0.02, abs(q.y.sub(low.sub(0.035)))).mul(step(0.1, q.x)).mul(step(q.x, 0.9)).mul(side);
  const skin = stone.mul(streak.mul(0.9).add(0.35)).mul(rough_.mul(0.5).add(0.72)).mul(joint.mul(0.5).oneMinus()).mul(sill.mul(0.9).add(1));
  // Over every shop a lit board with writing; the street light climbs a little up the wall.
  const band = shop.mul(step(0.5, any(21))).mul(step(0.74, q.y)).mul(step(q.y, 0.95)).mul(step(0.05, q.x)).mul(step(q.x, 0.95)).mul(side), word = vec2(q.x.mul(5), q.y.sub(0.74).div(0.21)), tint = mix(mix(color(AMBER), color(RED), step(0.5, any(11))), color(TEAL), step(0.8, any(11))), ink = glyph(vec2(fract(word.x), word.y), down(word.x).add(any(12).mul(900))); // nothing here blinks: at racing speed that makes heads spin
  const board = mix(tint.mul(ink).mul(0.62 * G), mix(tint.mul(0.3 * G), color('#140a08'), ink), step(0.62, any(14)));
  const spill = color('#ff9a4d').mul(smoothstep(26, 2, v)).mul(0.16).add(color('#1f6a70').mul(smoothstep(10, 60, v)).mul(0.05));
  const lit = open.mul(pane), crown = smoothstep(0.55, 0.3, abs(s.y.sub(v).sub(1.2))).mul(side).mul(step(0.78, whole(s.w.mul(29).add(77)))), line = mix(color(TEAL), color(RED), step(0.6, whole(s.w.mul(31).add(3))));
  all.material = new ToyMaterial({ color: mix(skin, color('#05090b'), pane.max(band)), rough: mix(float(0.7), float(0.15), pane), coat: pane.mul(0.6), glow: mix(glass, room.mul(mix(float(0.34 * G), float(0.5 * G), shop)), lit.div(pane.max(0.001)).min(1)).mul(pane).add(board.mul(band)).add(skin.mul(spill).mul(4).mul(pane.oneMinus())).add(line.mul(crown).mul(0.8 * G)) });
  all.castShadow = all.receiveShadow = true; all.frustumCulled = false; return all;
}

/** Copies of one thing. put: [[x, y, z, turn, [sx, sy, sz]], ...] */
function many(geometry, material, put, shadow = false) {
  const m = new THREE.InstancedMesh(geometry, material, Math.max(1, put.length)), M = new THREE.Matrix4(), R = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  put.forEach(([x, y, z, turn, s = [1, 1, 1]], i) => m.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), R.setFromAxisAngle(UP, turn), new THREE.Vector3(...s))));
  m.count = put.length; geometry.setAttribute('which', new THREE.InstancedBufferAttribute(Float32Array.from(put, (_, i) => i), 1)); m.castShadow = shadow; m.frustumCulled = false; return m;
}

/** What hangs on the houses: boxes that hum, balconies, pipes, awnings, and signs that stand out into the street. */
function onTheWalls(list) {
  const units = [], rails = [], pipes = [], covers = [], blades = [], screens = [], less = Q.level ? 1 : 2;
  list.forEach((o, i) => {
    const { x, z, turn, w, h, d, seed } = o, fx = Math.sin(turn), fz = Math.cos(turn), at = (side, y, out) => [x + fx * (d / 2 + out) + fz * side, y, z + fz * (d / 2 + out) - fx * side, turn], floors = Math.floor((Math.min(h, 60) - SHOP) / FLOOR);
    for (let k = 0; k < 7 / less; k++) units.push([...at((Math.floor(rnd(seed, k) * 5) - 2) * 5.4 + 2.7, SHOP + Math.floor(rnd(seed, k + 9) * floors) * FLOOR + 0.9, 0.7)]);
    for (let k = 0; k < 3 / less; k++) if (rnd(seed, k + 20) > 0.35) rails.push([...at((Math.floor(rnd(seed, k + 30) * 4) - 1.5) * 5.4, SHOP + Math.floor(rnd(seed, k + 40) * floors) * FLOOR + 0.9, 1.2)]);
    if (rnd(seed, 50) > 0.4) pipes.push([...at((rnd(seed, 51) - 0.5) * (w - 4), h / 2, 0.35), [1, h, 1]]);
    for (let k = -1; k <= 1; k++) if (rnd(seed, 60 + k) > 0.45) covers.push([...at(k * 9, 7.6, 1.5)]);
    if (rnd(seed, 70) > (FULL ? 0.56 : 0.7)) { const tall = 9 + rnd(seed, 71) * 13; blades.push([...at((rnd(seed, 72) - 0.5) * (w - 5), 13 + rnd(seed, 73) * 9 + tall / 2, 2.4), [1, tall, 1]]); }
    if (seed % 13 === 4 && h > 52) screens.push([...at(0, 34, 0.7)]);
  });
  const g = new THREE.Group(), steel = new ToyMaterial({ color: '#5a6566', rough: 0.5, metal: 0.4 }), dark = new ToyMaterial({ color: '#23292b', rough: 0.6 });
  g.add(many(new THREE.BoxGeometry(2.6, 1.8, 1.5), new ToyMaterial({ color: mix(color('#7d8580'), color('#23292b'), smoothstep(0.62, 0.58, length(positionGeometry.xy.sub(vec2(-0.35, 0)))).mul(step(0.7, normalGeometry.z)).mul(0.85)), rough: 0.6 }), units), many(new THREE.BoxGeometry(4.6, 0.3, 2.4), steel, rails, true), many(new THREE.CylinderGeometry(0.26, 0.26, 1, 7), dark, pipes));
  g.add(many(new THREE.BoxGeometry(4.6, 1.5, 0.12, 1, 1).translate(0, 0.9, 1.15), new ToyMaterial({ color: '#39454a', rough: 0.5, metal: 0.5, maskNode: step(0.42, fract(positionGeometry.x.mul(2.2))).max(step(1.45, positionGeometry.y)).greaterThan(0.5), side: THREE.DoubleSide }), rails.map((r) => [...r])));
  const which = attribute('which', 'float'), cloth = mix(mix(color('#8e2f2a'), color('#1f5d5a'), step(0.5, whole(which.add(3)))), color('#c88a45'), step(0.78, whole(which.add(9))));
  g.add(many(new THREE.BoxGeometry(8.2, 0.16, 3.6).rotateX(0.32), new ToyMaterial({ color: mix(cloth, color('#d9c9a8'), step(0.5, fract(positionGeometry.x.mul(0.62))).mul(0.7)), rough: 0.9, glow: color('#ffae63').mul(step(normalGeometry.y, -0.4)).mul(0.5) }), covers, true));
  // Blade signs: writing from top to bottom, read from both sides as you drive by.
  const kind = whole(which.mul(3).add(11)), tint = mix(mix(color(RED), color(AMBER), step(0.4, kind)), color(TEAL), step(0.76, kind)), sc = vec3(length(vec3(1, 0, 0)), 1, 1), tall = positionGeometry.y.add(0.5).mul(5), cellId = down(tall), wide = positionGeometry.z.div(3.2).add(0.5), sideFace = step(0.5, abs(normalGeometry.x)), rim = smoothstep(0.06, 0.03, min(wide, wide.oneMinus())).max(smoothstep(0.012, 0.006, min(positionGeometry.y.add(0.5), positionGeometry.y.sub(0.5).negate())));
  const ink = glyph(vec2(mix(wide.oneMinus(), wide, step(0, normalGeometry.x)), fract(tall)), cellId.add(which.mul(11)).add(20)), full = step(0.66, whole(which.mul(5).add(23)));
  g.add(many(new THREE.BoxGeometry(0.7, 1, 3.2), new ToyMaterial({ color: '#0d1112', rough: 0.4, coat: 0.5, glow: mix(tint.mul(ink).mul(0.85 * G), mix(tint.mul(0.42 * G), color('#0a0505'), ink), full).mul(sideFace).add(tint.mul(rim).mul(0.45 * G)) }), blades));
  // Great screens: a carp, an eye, a sun, and waves of sound.
  const p = positionGeometry.xy.div(vec2(8, 10.5)), pick = down(whole(which.mul(9).add(41)).mul(3.99)), scan = sin(positionGeometry.y.mul(14).add(time.mul(3))).mul(0.12).add(0.88), r = length(p.mul(vec2(1, 1.3)));
  const sun = mix(color(RED), color(AMBER), p.y.add(0.5)).mul(smoothstep(0.62, 0.6, r)).mul(step(0.3, fract(p.y.mul(7).sub(time.mul(0.25)))).max(step(0.05, p.y))), iris = smoothstep(0.44, 0.42, length(p.sub(vec2(sin(time.mul(0.7)).mul(0.2), 0)))), lid = step(abs(p.y), p.x.mul(p.x).oneMinus().mul(0.55)), eyeArt = mix(color('#ffe9cf').mul(0.7), mix(color(TEAL), color('#02090a'), smoothstep(0.2, 0.17, length(p.sub(vec2(sin(time.mul(0.7)).mul(0.2), 0))))), iris).mul(lid);
  const bend = sin(p.y.mul(2.6).add(time.mul(1.2))).mul(0.2), fish = smoothstep(0.02, 0, abs(p.x.sub(bend)).sub(smoothstep(-0.85, 0.35, p.y).mul(smoothstep(0.85, 0.4, p.y)).mul(0.34))), scales = step(0.45, grain(p.mul(0.35).add(vec2(0, time.mul(-0.02)))).r), carp = mix(color('#0a3a3e'), mix(color('#ffefe0'), color('#ff5a2a'), scales), fish), waves = color(TEAL).mul(step(abs(p.y), abs(sin(down(p.x.mul(9)).mul(2.1).add(time.mul(3)))).mul(sin(down(p.x.mul(9)).add(time)).mul(0.3).add(0.5))).mul(step(0.25, fract(p.x.mul(9)))));
  const art = select(pick.lessThan(0.5), carp, select(pick.lessThan(1.5), eyeArt, select(pick.lessThan(2.5), sun, waves))), frame = step(0.95, max(abs(p.x), abs(p.y)));
  g.add(many(new THREE.BoxGeometry(17, 22, 0.9), new ToyMaterial({ color: '#0b0f10', rough: 0.3, coat: 0.6, glow: mix(art.mul(0.5 * G).mul(scan).add(color('#0d2a2c').mul(0.4)), color('#101516'), frame).mul(step(0.5, normalGeometry.z)) }), screens));
  return { g, blades, screens };
}

/** Over the street: cables, strings of paper lanterns, and bridges from house to house. */
function overhead(track) {
  const g = new THREE.Group(), black = paint('#0c1012', { rough: 0.6 }), lanterns = [], cables = [], stone = [];
  const half = track.half + 9;
  for (let i = 24, n = 0; i < track.count - 10; i += 30 + (n * 17 % 23), n++) {
    const p = track.get(i), y0 = track.surface(p) + 19 + (n * 7 % 5) * 2.4, skew = ((n * 13 % 7) - 3) * 2.6;
    const point = (u) => new THREE.Vector3(p.x + p.tz * u * half + p.tx * skew * u, y0 - (1 - u * u) * (3 + n % 3), p.z - p.tx * u * half + p.tz * skew * u);
    cables.push(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-1, -0.5, 0, 0.5, 1].map(point)), 14, 0.11, 4), black));
    if (n % 3 === 0) for (let k = -4; k <= 4; k++) { const q = point(k / 5); lanterns.push([q.x, q.y - 1.3, q.z, p.heading]); }
    if (n % 7 === 3) { const b = new THREE.Group(); b.add(mesh(box(half * 2 + 8, 6.4, 8, 0.3), paint('#2b3234', { rough: 0.7 }), 0, 0, 0), ...[-1, 1].flatMap((s) => [mesh(box(half * 2 + 6, 2.4, 0.3, 0.05), paint('#ffc27a', { glow: 0.22 * G }), 0, 0.5, s * 4), ...Array.from({ length: 11 }, (_, k) => mesh(box(0.5, 2.8, 0.5, 0.05), black, (k - 5) * 3.4, 0.5, s * 4.1)), mesh(box(half * 2 + 6, 0.3, 0.3, 0.05), paint(RED, { glow: 0.35 }), 0, -3.1, s * 3.9)])); b.position.set(p.x, y0 + 13, p.z); b.rotation.y = p.heading; stone.push(b); }
  }
  g.add(...cables, ...stone); const out = bake(g); out.traverse((o) => { o.castShadow = false; });
  const all = new THREE.Group(); all.add(out, many(new THREE.SphereGeometry(0.95, 12, 8).scale(1, 1.25, 1), new ToyMaterial({ color: '#c4532a', rough: 0.8, glow: mix(color('#ff6a2a'), color('#ffd08a'), smoothstep(0.9, 0, abs(positionGeometry.y))).mul(0.6 * G) }), lanterns)); return all;
}

/** Cones of lit rain under the street lamps: bright at the lamp, gone before they reach the ground. */
function cones(spots) {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }), eye = positionWorld.sub(cameraPosition).normalize(), rim = pow(abs(dot(normalWorldGeometry, eye)), 1.6);
  m.colorNode = color('#ffb469').mul(pow(uv().y, 1.7)).mul(rim).mul(grain(vec2(uv().x.mul(3), uv().y.mul(0.5).add(time.mul(0.5)))).g.mul(0.7).add(0.5)).mul(0.2).mul(smoothstep(4, 14, length(positionWorld.sub(cameraPosition))));
  const c = many(new THREE.CylinderGeometry(0.7, 6.2, 15, 20, 1, true).translate(0, 7.5, 0), m, spots); c.renderOrder = 3; return c;
}
/** Steam from the drains, torn and slow, lit by what is near. */
function steam(spots) {
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false }), each = 9, r = (n) => hash(instanceIndex.add(n * 1000)), life = fract(time.mul(0.13).add(r(1))), P = new Float32Array(spots.length * each * 3);
  spots.forEach(([x, y, z], i) => { for (let k = 0; k < each; k++) P.set([x, y, z], (i * each + k) * 3); });
  const at = new THREE.InstancedBufferAttribute(P, 3), where = Fn(() => attribute('spot', 'vec3'))();
  m.positionNode = where.add(vec3(sin(time.mul(0.6).add(r(2).mul(6)).add(life.mul(4))).mul(life).mul(3.2), life.mul(15).add(0.4), sin(time.mul(0.5).add(r(3).mul(6))).mul(life).mul(3.2)));
  m.scaleNode = life.mul(11).add(2.4); m.colorNode = mix(color('#ffb27a'), color('#5fa6a4'), smoothstep(0.1, 0.8, life)).mul(0.62);
  const q = uv().sub(0.5), torn = grain(q.mul(0.34).add(r(4)).add(time.mul(0.012))).r; m.opacityNode = smoothstep(0.5, 0.08, length(q)).mul(smoothstep(0.32, 0.72, torn)).mul(smoothstep(0, 0.12, life)).mul(smoothstep(1, 0.35, life)).mul(0.17).mul(smoothstep(5, 18, length(positionWorld.sub(cameraPosition))));
  const s = new THREE.Sprite(m); s.geometry = s.geometry.clone(); s.geometry.setAttribute('spot', at); s.count = spots.length * each; s.frustumCulled = false; s.renderOrder = 4; return s;
}

/** Towers behind the first row of houses: dark shapes in the haze with a few lights, never brighter than the street. */
function skyline([hw, hd]) {
  const n = [70, 100, 150, 180][Q.level], geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), m = new THREE.MeshBasicNodeMaterial({ fog: false }), size = attribute('size', 'vec4'), sizes = [], own = down(size.z.mul(977).add(0.5)), high = positionGeometry.y.mul(size.y), across = mix(positionGeometry.x, positionGeometry.z, step(0.5, abs(normalGeometry.x))).add(0.5).mul(size.x), id = down(vec2(across.div(6), high.div(7)).add(0.001)), q = fract(vec2(across.div(6), high.div(7)));
  const lit = mix(color('#ffb060'), color('#7fd8d0'), step(0.8, whole(id.y.add(own)))).mul(step(0.8, whole(id.x.add(id.y.mul(37)).add(own.mul(3))))).mul(step(0.25, q.x)).mul(step(q.x, 0.75)).mul(step(0.3, q.y)).mul(step(q.y, 0.7)).mul(step(abs(normalGeometry.y), 0.5));
  m.colorNode = mix(color('#0a1418').add(lit.mul(0.2)), mix(color('#5b3a26'), color('#173640'), smoothstep(0, 130, positionWorld.y)).mul(0.62), size.w.mul(0.5).add(smoothstep(200, 0, positionWorld.y).mul(0.4)));
  const all = new THREE.InstancedMesh(geo, m, n), M = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const a = (i + rnd(i, 1) * 0.8) / n * Math.PI * 2, far = 30 + rnd(i, 2) ** 1.4 * 460, w = 32 + rnd(i, 3) * 46, h = 90 + rnd(i, 4) ** 2 * 200 + far * 0.25, k = Math.min((hw + far) / Math.abs(Math.sin(a) || 1e-6), (hd + far) / Math.abs(Math.cos(a) || 1e-6)); M.makeScale(w, h, w).setPosition(Math.sin(a) * k + Math.sign(Math.sin(a)) * w / 2, -6, Math.cos(a) * k + Math.sign(Math.cos(a)) * w / 2); all.setMatrixAt(i, M); sizes.push(w, h, rnd(i, 5), Math.min(1, far / 400)); }
  geo.setAttribute('size', new THREE.InstancedBufferAttribute(new Float32Array(sizes), 4)); all.frustumCulled = false; return all;
}

/** Rain that falls round the camera, wherever it is. */
function rain() {
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), r = (n) => hash(instanceIndex.add(n * 1000)), W = 90, H = 46, wrap = (v, c, size) => fract(v.sub(c).div(size)).sub(0.5).mul(size).add(c); // always the same drops, always near
  m.positionNode = vec3(wrap(r(1).mul(W), cameraPosition.x, W), fract(r(2).sub(time.mul(r(4).mul(0.5).add(1.5)))).mul(H).sub(8).add(cameraPosition.y), wrap(r(3).mul(W), cameraPosition.z, W));
  m.scaleNode = vec2(0.04, r(5).mul(1.4).add(1.3)); m.colorNode = mix(color('#9fd0d0'), color('#ffc890'), r(6)).mul(0.7); m.opacityNode = smoothstep(0.5, 0, abs(uv().x.sub(0.5))).mul(smoothstep(0, 0.4, uv().y)).mul(smoothstep(1, 0.7, uv().y)).mul(smoothstep(7, 16, length(positionWorld.sub(cameraPosition)))).mul(0.32);
  const s = new THREE.Sprite(m); s.count = [120, 260, 480, 700][Q.level]; s.frustumCulled = false; s.renderOrder = 5; return s;
}

export function dress({ scene, map, track }) {
  FULL = Q.level >= 2; G = FULL ? 1.75 : 1;
  const [hw, hd] = map.size;
  const sun = light(scene, { tint: '#d3d6e2', power: 1.9, from: [0.42, 0.86, -0.3], sky: '#4b8088', ground: '#8a5230', soft: 2.1, air: '#152a34', near: 45, far: 460, behind: '#060c10', bounce: 0.42, haze: 0.4, mist: 0.42, mirror: { sky: '#2a5a62', ground: '#4a2c1a', glow: '#ffb070' }, reach: 160 });
  const outside = new THREE.Mesh(new THREE.CircleGeometry(1500, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: '#0a1416' })); outside.position.y = -6;
  const placed = map.placed(track), list = placed.filter(([name]) => name === 'asset.house').map(([, [h, seed], x, z, turn, shape]) => ({ x, z, turn, w: shape.w, d: shape.d, h, seed })), walls = onTheWalls(list);
  scene.add(floor(map.size, ground(), 8, '#14191a'), outside, dome(sky(), 1700), skyline(map.size), houses(list), walls.g, overhead(track), rain());
  const edge = new THREE.Group(), dark = paint('#1a2022', { rough: 0.6 }); for (const s of [-1, 1]) edge.add(mesh(box(6, 9, hd * 2 + 12, 0.4), dark, s * (hw + 3), 4.5, 0), mesh(box(hw * 2, 9, 6, 0.4), dark, 0, 4.5, s * (hd + 3))); scene.add(bake(edge));

  const lamps = [], glow = (x, y, z, tint, power, reach, wide = 0.8) => { lamps.push({ x, y, z, color: tint, power, reach }); if (Q.level) scene.add(pool(x, z, reach * wide, tint, power * (FULL ? 0.2 : 0.1))); }, cone = [];
  for (const [name, args, x, z, turn = 0] of placed) {
    if (name === 'neon2.lamp') { glow(x, 15, z, AMBER, 2, 32); cone.push([x, 0.2, z, 0]); }
    if (name === 'neon2.vending') glow(x, 5, z, args[0] === 1 ? RED : TEAL, 1.3, 17);
    if (name === 'neon2.noodleCart') glow(x, 8, z, PALE, 1.8, 24);
    if (name === 'neon2.arcade') glow(x, 7, z, TEAL, 1.2, 18);
    if (name === 'neon.gate') glow(x, 13, z, RED, 1.5, 32);
  }
  for (const [i, [x, y, z]] of walls.blades.entries()) if (Q.level && i % 3 === 0) scene.add(pool(x, z, 13, TINTS[i % 6], FULL ? 0.18 : 0.08));
  const vents = []; for (let i = 14, n = 0; i < track.count; i += 58, n++) { const p = track.get(i), s = (n % 2 ? 1 : -1) * (track.half + 4.5); vents.push([p.x + p.tz * s, track.surface(p) > 1 ? 0 : 0.2, p.z - p.tx * s]); }
  scene.add(cones(cone), steam(vents));

  const taxis = Array.from({ length: Q.level ? 6 : 2 }, (_, i) => { const t = bake(hoverCar([AMBER, TEAL, RED][i % 3])); t.scale.setScalar(1.1); scene.add(t); return { t, at: i / 6 * track.count, speed: (24 + i * 3) * (i % 2 ? 1 : -1), y: 36 + (i % 3) * 8, lane: (i % 2 ? 1 : -1) * 5 }; });
  const tick = (cars, dt, now) => { for (const o of taxis) { o.at = (o.at + o.speed * dt / track.gap + track.count) % track.count; const i = Math.floor(o.at), k = o.at - i, p = track.get(i), q = track.get(i + 1), x = p.x + (q.x - p.x) * k + p.tz * o.lane, z = p.z + (q.z - p.z) * k - p.tx * o.lane; o.t.position.set(x, o.y + p.y + Math.sin(now * 1.3 + o.y) * 0.8, z); const want = p.heading + (o.speed < 0 ? Math.PI : 0); o.turn = o.turn === undefined ? want : o.turn + Math.atan2(Math.sin(want - o.turn), Math.cos(want - o.turn)) * Math.min(1, dt * 2.5); o.t.rotation.y = o.turn; } };
  return {
    sun, lamps, tick,
    road: { walls: 19.3, wet: FULL ? 1.35 : 1.1, base: FULL ? '#4e4a4e' : '#575256', shoulder: '#6b6664', line: '#ffd9a0', curbs: ['#b98a5a', '#4a5356'], side: '#2c3335', post: '#454e50', rails: ['#33393c', '#6b5a4c'], ink: '#0d1112', glow: 0.3, railGlow: 0, rough: 0.7 },
  };
}
