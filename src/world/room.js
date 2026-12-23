// The room around the desk: window, sunset, walls, light. All surfaces are shaders written here.
import * as THREE from 'three/webgpu';
import { Fn, abs, color, cos, float, floor, fract, hash, instanceIndex, length, max, min, mix, mx_fractal_noise_float, mx_noise_float, positionLocal, positionWorld, pow, sin, smoothstep, step, time, uv, vec2, vec3, vec4 } from 'three/tsl';
import { bake, box, cyl, mesh, paint } from './shapes.js';

export const DESK = { hw: 170, hd: 100 };
export const SUN = new THREE.Vector3(-120, 82, -200).normalize();

function deskWood() {
  const m = new THREE.MeshPhysicalNodeMaterial({ clearcoat: 0.25, clearcoatRoughness: 0.35 });
  const p = positionWorld.xz;
  const plank = floor(p.y.div(25));
  const shift = hash(plank.add(20)).mul(300);
  const long = vec3(p.x.mul(0.012).add(shift), p.y.mul(0.09), plank);
  const warp = mx_fractal_noise_float(long, 3).mul(7);
  const rings = sin(p.y.mul(0.55).add(warp)).mul(0.5).add(0.5);
  const fibre = mx_noise_float(vec3(p.x.mul(0.12).add(shift), p.y.mul(3.2), 1)).mul(0.5).add(0.5);
  const tone = hash(plank.add(7)).mul(0.22);
  let wood = mix(color('#8A4B2A'), color('#C98B57'), rings.mul(0.55).add(fibre.mul(0.3)).add(tone));
  const edge = abs(fract(p.y.div(25)).sub(0.5)).mul(25); // 12.5 on a seam
  wood = wood.mul(mix(float(1), float(0.35), smoothstep(12.28, 12.42, edge)));
  // Someone forgot a coaster.
  const ring = (cx, cy, r) => { const q = p.sub(vec2(cx, cy)); return smoothstep(0.9, 0.2, abs(length(q).sub(r).add(mx_noise_float(q.mul(0.25)).mul(0.5)))).mul(mx_noise_float(q.mul(0.12)).mul(0.6).add(0.6)); };
  wood = mix(wood, color('#4A2413'), max(ring(28, -8, 12.5), ring(38, -2, 12.5)).clamp(0, 1).mul(0.55));
  m.colorNode = wood;
  m.roughnessNode = fibre.mul(0.22).add(0.42);
  return m;
}

function sunsetSky() {
  const m = new THREE.MeshBasicNodeMaterial({ fog: false });
  const p = uv();
  const low = color('#FFD27A').mul(1.9), mid = color('#FF8F6B').mul(1.25), high = color('#7F7BC4');
  let sky = mix(mix(low, mid, smoothstep(0.1, 0.42, p.y)), high, smoothstep(0.38, 0.95, p.y));
  const drift = p.mul(vec2(7, 22)).add(vec2(time.mul(0.012), 0));
  const cloud = smoothstep(0.05, 0.5, mx_fractal_noise_float(vec3(drift, 3), 4)).mul(smoothstep(0.2, 0.5, p.y));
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
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.95 });
  m.colorNode = mix(color('#C85B48'), color('#E88A5C'), uv().y);
  m.emissiveNode = color('#FF7A3C').mul(0.16); // the sun glows through the cloth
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
  const back = bake(g);
  back.traverse((o) => { o.castShadow = false; });
  return back;
}

function sunShafts() {
  // Slanted sheets of lit dust, following the real sun direction.
  const g = new THREE.Group();
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
  const soft = smoothstep(0, 0.3, uv().x).mul(smoothstep(1, 0.7, uv().x)).mul(smoothstep(0, 0.35, uv().y)).mul(smoothstep(1, 0.8, uv().y));
  const dust = mx_noise_float(vec3(positionWorld.xy.mul(0.03), time.mul(0.06))).mul(0.4).add(0.7);
  m.colorNode = color('#FFB066').mul(soft).mul(dust).mul(0.085);
  const flat = new THREE.Vector3(SUN.x, 0, SUN.z).normalize();
  for (const [x, w] of [[-150, 60], [-105, 40], [-10, 70], [30, 44], [120, 64], [165, 40]]) {
    const geo = new THREE.BufferGeometry();
    const far = 190, side = new THREE.Vector3(flat.z, 0, -flat.x).multiplyScalar(-w / 2);
    const start = new THREE.Vector3(x, 0, -124), end = start.clone().addScaledVector(flat, -far);
    const drop = far * (SUN.y / Math.hypot(SUN.x, SUN.z));
    const v = [end.clone().sub(side).setY(2), end.clone().add(side).setY(2), start.clone().add(side).setY(2 + drop), start.clone().sub(side).setY(2 + drop)];
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v.flatMap((p) => p.toArray()), 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    g.add(new THREE.Mesh(geo, m));
  }
  return g;
}

function motes() {
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const r = (n) => hash(instanceIndex.add(n * 1000));
  const t = time.mul(0.25).add(r(4).mul(60));
  m.positionNode = vec3(r(1).sub(0.5).mul(300).add(sin(t).mul(5)), r(2).mul(46).add(2).add(sin(t.mul(0.7)).mul(3)), r(3).sub(0.5).mul(190).add(cos(t.mul(0.8)).mul(5)));
  m.scaleNode = r(5).mul(0.22).add(0.1);
  m.colorNode = color('#FFD9A0').mul(1.6);
  m.opacityNode = smoothstep(0.5, 0.1, length(uv().sub(0.5))).mul(sin(t.mul(2.2)).mul(0.35).add(0.5));
  const s = new THREE.Sprite(m);
  s.count = 420;
  s.frustumCulled = false;
  return s;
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

export function buildRoom(scene, renderer) {
  scene.fog = new THREE.Fog('#C98A86', 170, 620);
  scene.background = new THREE.Color('#5B4A78');

  const top = new THREE.Mesh(new THREE.BoxGeometry(DESK.hw * 2, 7, DESK.hd * 2, 1, 1, 1), deskWood());
  top.position.y = -3.5;
  top.receiveShadow = top.castShadow = true;
  const legs = new THREE.Group();
  legs.add(mesh(box(DESK.hw * 2 - 10, 14, DESK.hd * 2 - 10, 1), paint('#6B3A22', { rough: 0.8 }), 0, -14, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) legs.add(mesh(cyl(6, 4, 145, 10), paint('#6B3A22', { rough: 0.8 }), x * 150, -92, z * 82));
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(1500, 620), sunsetSky());
  sky.position.set(0, 170, -430);
  scene.add(top, bake(legs), sky, windowWall(), curtain(-190, 0.12), curtain(190, -0.12), backOfRoom(), sunShafts(), motes());
  hills(scene);

  const sun = new THREE.DirectionalLight('#FFB26B', 7.5);
  sun.position.copy(SUN).multiplyScalar(380);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -215, right: 215, top: 110, bottom: -110, near: 60, far: 640 });
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.12;
  sun.shadow.radius = 2.2;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#A9A2EA', '#9A5A3A', 1.5));

  // What shiny things reflect: a dark room with one bright window.
  const env = new THREE.Scene();
  env.background = new THREE.Color('#4B4266');
  const glow = (c, k, w, h, x, y, z) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); env.add(p); };
  glow('#FFB877', 7, 9, 4, -1, 3, -6); glow('#FFE0B0', 3, 1.2, 7, 4, 2, -5); glow('#8E86D8', 1.6, 12, 12, 0, 9, 2); glow('#B5673C', 0.9, 14, 14, 0, -5, 0);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, 0.03).texture;
  scene.environmentIntensity = 0.55;
  return { sun };
}
