// The room around the desk: window, sunset, walls, light. All surfaces are shaders written here.
import * as THREE from 'three/webgpu';
import { abs, color, float, floor, fract, hash, instanceIndex, length, max, mix, positionLocal, positionWorld, pow, sin, smoothstep, time, uv, vec2, vec3 } from 'three/tsl';
import { DESK } from '../maps/desk.js';
import { ToyMaterial, grain } from '../shader.js';
import { bake, box, cyl, lathe, mesh, paint } from '../shapes.js';
import { beams, dots, drift, light } from './stage.js';

const SUN = [-120, 82, -200];

function deskWood() {
  const p = positionWorld.xz, plank = floor(p.y.div(25)), shift = hash(plank.add(20)).mul(7);
  const long = grain(vec2(p.x.mul(0.0022).add(shift), p.y.mul(0.016).add(shift)));
  const rings = sin(p.y.mul(0.55).add(long.r.mul(13))).mul(0.5).add(0.5);
  const fibre = grain(vec2(p.x.mul(0.006).add(shift), p.y.mul(0.19))).g;
  let wood = mix(color('#8A4B2A'), color('#C98B57'), rings.mul(0.5).add(fibre.mul(0.36)).add(hash(plank.add(7)).mul(0.22)));
  const edge = abs(fract(p.y.div(25)).sub(0.5)).mul(25); // 12.5 on a seam
  wood = wood.mul(mix(float(1), float(0.35), smoothstep(12.28, 12.42, edge)));
  // Someone forgot a coaster.
  const ring = (cx, cy, r) => smoothstep(0.9, 0.2, abs(length(p.sub(vec2(cx, cy))).sub(r).add(fibre.sub(0.5)))).mul(long.g.add(0.25));
  wood = mix(wood, color('#4A2413'), max(ring(28, -8, 12.5), ring(38, -2, 12.5)).clamp(0, 1).mul(0.55));
  return new ToyMaterial({ color: wood, rough: fibre.mul(0.2).add(0.42), coat: 0.3 });
}

function sunsetSky() {
  const m = new THREE.MeshBasicNodeMaterial({ fog: false });
  const p = uv();
  const low = color('#FFD27A').mul(1.9), mid = color('#FF8F6B').mul(1.25), high = color('#7F7BC4');
  let sky = mix(mix(low, mid, smoothstep(0.1, 0.42, p.y)), high, smoothstep(0.38, 0.95, p.y));
  const streak = p.mul(vec2(7, 22)).add(vec2(time.mul(0.012), 0));
  const cloud = smoothstep(0.48, 0.78, grain(streak.mul(0.09)).r).mul(smoothstep(0.2, 0.5, p.y));
  sky = mix(sky, mix(color('#FFC59A').mul(1.7), color('#C98BB5'), smoothstep(0.35, 0.8, p.y)), cloud.mul(0.75));
  const sun = length(p.sub(vec2(0.235, 0.47)).mul(vec2(2.6, 1)));
  sky = sky.add(color('#FFE2A8').mul(smoothstep(0.055, 0.045, sun).mul(9).add(pow(max(float(0), float(1).sub(sun.mul(1.7))), float(5)).mul(1.6))));
  m.colorNode = sky;
  return m;
}

function hills(scene) {
  // Three paper-cut layers of a small seaside town at dusk.
  const layers = [['#C9788F', -380, 34, 0], ['#8E5C8E', -340, 22, 5], ['#553F73', -300, 10, 11]];
  for (const [tint, z, base, seed] of layers) {
    const rand = (i) => Math.abs(Math.sin(i * 127.1 + seed * 311.7) * 43758.5) % 1;
    const shape = new THREE.Shape([new THREE.Vector2(-600, -120)]);
    for (let i = 0, x = -600; x < 600; i++) {
      const y = base + Math.sin(x * 0.011 + seed) * 16 + Math.sin(x * 0.027 + seed * 2) * 7;
      const w = 14 + rand(i) * 20;
      if (seed && rand(i + 50) > 0.45) { // a house with a pitched roof
        const h = 8 + rand(i + 9) * 16;
        shape.lineTo(x, y); shape.lineTo(x, y + h); shape.lineTo(x + w / 2, y + h + 7); shape.lineTo(x + w, y + h); shape.lineTo(x + w, y);
      } else shape.lineTo(x, y);
      x += w;
    }
    shape.lineTo(600, -120);
    const m = new THREE.MeshBasicNodeMaterial({ fog: false });
    m.colorNode = mix(color(tint), color('#FFB27A'), smoothstep(80, -30, positionWorld.y).mul(0.55));
    const hill = new THREE.Mesh(new THREE.ShapeGeometry(shape), m);
    hill.position.set(0, 0, z);
    scene.add(hill);
    if (seed) { // lit windows
      const dots = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.6, 2.2), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color('#FFD37A').multiplyScalar(1.8), fog: false }), 70);
      for (let i = 0; i < 70; i++) {
        const x = -420 + rand(i + 200) * 840;
        dots.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, base + Math.sin(x * 0.011 + seed) * 16 + Math.sin(x * 0.027 + seed * 2) * 7 - 2 - rand(i) * 8, z + 0.5));
      }
      scene.add(dots);
    }
  }
}

function windowWall() {
  const g = new THREE.Group();
  const wall = paint('#6E6592', { rough: 0.95 }), frame = paint('#F4E3C8', { rough: 0.6 });
  const Z = -132, L = -205, R = 205, LOW = 9, HIGH = 210;
  g.add(mesh(box(400, 460, 12, 0.5), wall, L - 200, 60, Z), mesh(box(400, 460, 12, 0.5), wall, R + 200, 60, Z));
  g.add(mesh(box(R - L, 169, 12, 0.5), wall, 0, LOW - 84.5, Z), mesh(box(R - L, 90, 12, 0.5), wall, 0, HIGH + 45, Z));
  g.add(mesh(box(R - L + 24, 4, 34, 1.2), frame, 0, LOW + 1, Z + 11)); // sill
  for (const x of [L, -68, 68, R]) g.add(mesh(box(7, HIGH - LOW, 9, 0.8), frame, x, (LOW + HIGH) / 2, Z));
  for (const y of [LOW + 5, 62, 136, HIGH]) g.add(mesh(box(R - L, 5, 7, 0.8), frame, 0, y, Z));
  return bake(g);
}

function curtain(x, turn) {
  const geo = new THREE.PlaneGeometry(70, 235, 70, 24);
  const m = new ToyMaterial({ side: THREE.DoubleSide, rough: 0.95, color: mix(color('#C85B48'), color('#E88A5C'), uv().y), glow: color('#FF7A3C').mul(0.16) }); // the sun glows through the cloth
  const loose = float(1).sub(uv().y);
  const wave = sin(positionLocal.x.mul(0.62).add(sin(time.mul(0.7).add(uv().y.mul(3))).mul(loose).mul(1.2))).mul(4).add(sin(time.mul(0.55).add(positionLocal.x.mul(0.05))).mul(loose).mul(7));
  m.positionNode = positionLocal.add(vec3(0, 0, wave));
  const c = new THREE.Mesh(geo, m);
  c.position.set(x, 112, -112);
  c.rotation.y = turn;
  c.castShadow = false; // a stiff shadow would give the moving cloth away
  return c;
}

function backOfRoom() {
  // Seen only when driving away from the window, and always out of focus: shelves full of books.
  const g = new THREE.Group();
  const wall = paint('#5B4A78', { rough: 1 }), shelf = paint('#8B5636', { rough: 0.8 });
  g.add(mesh(box(1000, 500, 10, 0.5), wall, 0, 60, 330));
  for (const s of [-1, 1]) g.add(mesh(box(10, 500, 480, 0.5), wall, s * 400, 60, 100));
  g.add(mesh(box(1000, 4, 600, 0.5), paint('#4A3350', { rough: 1 }), 0, -162, 90));
  for (let y = -70; y <= 170; y += 60) g.add(mesh(box(560, 5, 46, 0.8), shelf, 0, y, 300));
  for (const x of [-280, -93, 93, 280]) g.add(mesh(box(6, 340, 46, 0.8), shelf, x, 30, 300));
  const tints = ['#C85B48', '#E69B3A', '#7FA07A', '#3E7C82', '#F7E7C6', '#7759A8', '#D98E73'];
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = -67; y < 170; y += 60) for (let x = -270; x < 270;) {
    const w = 5 + rand() * 9, h = 28 + rand() * 20;
    if (rand() > 0.13 && Math.abs(Math.abs(x + w / 2) - 93) > w) g.add(mesh(box(w, h, 32, 0.6), paint(tints[(rand() * 7) | 0], { rough: 0.85 }), x + w / 2, y + h / 2, 296));
    x += w + 0.6;
  }
  // The side walls belong to somebody who loves racing: framed posters, a shelf of cups, and fairy lights from corner to corner.
  const frame = paint('#F4E3C8', { rough: 0.6 }), sheets = ['#E2503B', '#3E7C82', '#F2B632', '#7759A8', '#E88A5C'], gold = paint('#E9B44C', { rough: 0.25, metal: 0.9 }), cream = paint('#FFF1D6', { rough: 0.9 }), dark = paint('#2A2244', { rough: 0.9 });
  for (const s of [-1, 1]) {
    [-70, 0, 74, 146].forEach((z, i) => {
      const p = new THREE.Group(), w = 46 + (i % 2) * 12, h = 62 - (i % 2) * 16, bg = paint(sheets[(i + (s > 0 ? 2 : 0)) % 5], { rough: 0.9 });
      p.add(mesh(box(w + 6, h + 6, 2, 0.4), frame), mesh(box(w, h, 2.4, 0.2), bg));
      if (i % 2) { for (let k = 0; k < 24; k++) if ((k + (k / 6 | 0)) % 2) p.add(mesh(box(w / 7, h / 5, 0.4, 0.05), k % 3 ? cream : dark, (k % 6 - 2.5) * w / 7, ((k / 6 | 0) - 1.5) * h / 5, 1.4)); } // a chequered flag
      else p.add(mesh(cyl(13, 13, 0.6, 28), cream, 0, 9, 1.4), mesh(box(30, 6, 0.6, 2), dark, 0, -8, 1.8), mesh(box(16, 6, 0.6, 2.6), dark, 1, -3, 1.8), mesh(cyl(3.4, 3.4, 1, 16), gold, -8, -11, 2), mesh(cyl(3.4, 3.4, 1, 16), gold, 9, -11, 2), mesh(box(w - 10, 2, 0.6, 0.4), cream, 0, -22, 1.4)); // a little racing car before the sun
      p.children.forEach((m) => { if (m.geometry.type === 'CylinderGeometry') m.rotation.x = Math.PI / 2; });
      p.position.set(s * 393, 92 + (i % 3) * 9, z); p.rotation.y = -s * Math.PI / 2; g.add(p);
    });
    g.add(mesh(box(26, 4, 250, 0.8), shelf, s * 381, 44, 40));
    for (let i = 0; i < 11; i++) g.add(i % 3 === 0 ? mesh(lathe([[0, 0], [6, 0], [6, 2], [1.6, 4], [1.6, 9], [7, 14], [8, 24], [7, 24], [0, 13]], 18), gold, s * 381, 46, -72 + i * 22) : mesh(box(12, 18 + i * 7 % 13, 12, 1), paint(tints[i % 7], { rough: 0.6 }), s * 381, 55 + (i * 7 % 13) / 2, -72 + i * 22));
  }
  const back = bake(g);
  back.traverse((o) => { o.castShadow = false; });
  const bulbs = [], hues = ['#FFD37A', '#FF9A6B', '#FFE9B0', '#FF7A9C'];
  for (const s of [-1, 1]) for (let i = 0; i < 46; i++) { const t = i / 45; bulbs.push([s * 388, 172 - Math.abs(Math.sin(t * Math.PI * 4)) * 16, -120 + t * 440, hues[i % 4]]); }
  for (let i = 0; i < 80; i++) { const t = i / 79; bulbs.push([-390 + t * 780, 214 - Math.abs(Math.sin(t * Math.PI * 6)) * 18, 322, hues[i % 4]]); }
  const out = new THREE.Group(); out.add(back, dots(bulbs, 1.5, 4));
  return out;
}

export function steam(x, y, z) {
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
  const life = fract(time.mul(0.16).add(hash(instanceIndex)));
  const sway = sin(time.mul(0.8).add(life.mul(6)).add(hash(instanceIndex.add(9)).mul(6)));
  m.positionNode = vec3(sway.mul(life).mul(4).add(hash(instanceIndex.add(3)).sub(0.5).mul(9)), life.mul(30), hash(instanceIndex.add(5)).sub(0.5).mul(9));
  m.scaleNode = life.mul(12).add(5);
  m.colorNode = color('#FFE3C4');
  m.opacityNode = smoothstep(0.5, 0, length(uv().sub(0.5))).mul(smoothstep(0, 0.2, life)).mul(smoothstep(1, 0.4, life)).mul(0.13);
  const s = new THREE.Sprite(m);
  s.count = 14;
  s.position.set(x, y, z);
  s.frustumCulled = false;
  return s;
}

export function buildRoom(scene) {
  const sun = light(scene, { tint: '#FFB26B', power: 7.5, from: SUN, sky: '#A9A2EA', ground: '#9A5A3A', soft: 1.7, air: '#C98A86', near: 300, far: 1900, mist: 0.2, behind: '#5B4A78', reach: 175, mirror: { sky: '#8E86D8', ground: '#7A4630', glow: '#FFB877' } });

  const top = new THREE.Mesh(new THREE.BoxGeometry(DESK.hw * 2, 7, DESK.hd * 2, 1, 1, 1), deskWood());
  top.position.y = -3.5;
  top.receiveShadow = top.castShadow = true;
  const legs = new THREE.Group();
  legs.add(mesh(box(DESK.hw * 2 - 10, 14, DESK.hd * 2 - 10, 1), paint('#6B3A22', { rough: 0.8 }), 0, -14, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) legs.add(mesh(cyl(6, 4, 145, 10), paint('#6B3A22', { rough: 0.8 }), x * (DESK.hw - 20), -92, z * (DESK.hd - 18)));
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(1500, 620), sunsetSky());
  sky.position.set(0, 170, -430);
  // The room was built around a smaller desk, so it grows with it.
  const room = new THREE.Group();
  room.scale.setScalar(DESK.hw / 170);
  room.add(sky, windowWall(), curtain(-190, 0.12), curtain(190, -0.12), backOfRoom());
  hills(room);
  scene.add(top, bake(legs), room, beams([[-210, 35, 80], [-105, 90, 60], [20, 20, 90], [105, 70, 60], [230, 0, 80]], SUN), drift(420, { area: [540, 46, 330], sway: 5 }));

  return sun;
}
