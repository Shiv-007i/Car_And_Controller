// A garden just after rain, with mossy clover, a glossy puddle under the bridge, layered hedges, and a lit shed.
import * as THREE from 'three/webgpu';
import { abs, color, dot, float, floor as down, fract, hash, length, max, mix, normalize, positionLocal, positionWorld, pow, sin, smoothstep, time, uv, vec2, vec3 } from 'three/tsl';
import { bake, box, cyl, mesh, paint, slab } from '../shapes.js';
import { grain } from '../shader.js';
import { createGrass } from '../nature/grass.js';
import { blow } from '../nature/wind.js';
import { beams, dome, dots, drift, floor, light } from './stage.js';

const PUDDLE_X = 0, PUDDLE_Z = -60, PUDDLE_RX = 85, PUDDLE_RZ = 42;
const inPuddle = (x, z) => ((x - PUDDLE_X) / PUDDLE_RX) ** 2 + ((z - PUDDLE_Z) / PUDDLE_RZ) ** 2 < 1.06;

function lawn(night) {
  const p = positionWorld.xz;
  const nBroad = grain(p.mul(0.011)), nMid = grain(p.mul(0.055)), nFine = grain(p.mul(0.24));

  // Moss and clover in three greens with wet dark soil patches and small pale petals.
  let col = mix(color(night ? '#153330' : '#2E6644'), color(night ? '#214B40' : '#4C8E4A'), smoothstep(0.28, 0.65, nBroad.r));
  col = mix(col, color(night ? '#31634E' : '#7CB354'), smoothstep(0.5, 0.78, nMid.r).mul(0.8));

  const soilMask = smoothstep(0.68, 0.84, nBroad.g.mul(0.75).add(nMid.r.mul(0.35)));
  col = mix(col, color(night ? '#19181A' : '#35271D'), soilMask);

  const petalCluster = smoothstep(0.38, 0.62, nBroad.r).mul(soilMask.oneMinus());
  const petalDot = smoothstep(0.18, 0.08, nMid.b).mul(petalCluster);
  col = mix(col, color(night ? '#A9C6C4' : '#FFF2D6'), petalDot.mul(0.88));
  col = col.mul(nFine.g.mul(0.28).add(0.84));

  // Long glossy puddle under the bridge with a soft wobbly outline and cell-hashed ring ripples.
  const wobble = nBroad.r.sub(0.5).mul(0.24).add(nMid.r.sub(0.5).mul(0.12)).add(sin(p.x.mul(0.035)).mul(0.05));
  const pDist = length(p.sub(vec2(PUDDLE_X, PUDDLE_Z)).div(vec2(PUDDLE_RX, PUDDLE_RZ))).add(wobble);
  const puddle = smoothstep(1.03, 0.85, pDist);
  const rim = smoothstep(1.16, 0.94, pDist);
  col = mix(col, col.mul(0.65), rim.mul(puddle.oneMinus()));

  const waterCol = mix(color(night ? '#0C252E' : '#16434D'), color(night ? '#12343F' : '#1D5762'), smoothstep(0.95, 0.3, pDist));
  const rc = p.div(16), cid = down(rc), cf = fract(rc);
  const seed = cid.x.mul(127.1).add(cid.y.mul(311.7));
  const h1 = hash(seed), h2 = hash(seed.add(43.7)), h3 = hash(seed.add(91.3));
  const life = fract(time.mul(0.55).add(h1)), rad = life.mul(0.42);
  const dRing = length(cf.sub(vec2(h2, h3).mul(0.5).add(0.25)));
  const ring = smoothstep(0.04, 0.0, abs(dRing.sub(rad))).add(smoothstep(0.025, 0.0, abs(dRing.sub(rad.mul(0.6)))).mul(0.45))
    .mul(life.oneMinus()).mul(smoothstep(0.0, 0.12, life)).mul(puddle);

  col = mix(col, waterCol, puddle).add(color(night ? '#78B8C8' : '#DAF8FF').mul(ring).mul(night ? 0.35 : 0.45));
  const baseRough = mix(float(0.84), float(0.42), soilMask).sub(rim.mul(0.25)).clamp(0.2, 0.92);
  return {
    color: col,
    rough: mix(baseRough, float(0.05), puddle).add(ring.mul(0.16)),
    coat: mix(soilMask.mul(0.22).max(rim.mul(0.35)), float(1), puddle),
  };
}

function sky(from, night) {
  const dir = normalize(positionLocal), sunDir = normalize(vec3(...from));
  const h = dir.y.clamp(0, 1);

  if (night) {
    const base = mix(color('#204F59'), mix(color('#11323F'), color('#081C28'), smoothstep(0.18, 0.72, h)), smoothstep(0.0, 0.25, h));
    const mDot = max(dot(dir, sunDir), 0);
    const crater = grain(dir.xz.mul(2.4).add(dir.y)).r.mul(0.16).add(0.88);
    const disc = smoothstep(0.992, 0.9945, mDot);
    const halo = color('#6EC0D6').mul(pow(mDot, 10).mul(0.42).add(pow(mDot, 55).mul(0.55)));
    return base.add(halo).add(color('#F2F7E8').mul(crater).mul(disc.mul(2.1)));
  }

  let col = mix(color('#DDF2DD'), mix(color('#B2E8D6'), color('#7BC7C9'), smoothstep(0.22, 0.78, h)), smoothstep(0.0, 0.28, h));
  const cloud = smoothstep(0.48, 0.78, grain(dir.xz.div(max(dir.y, 0.16)).mul(0.14)).r).mul(smoothstep(0.03, 0.22, h));
  col = mix(col, color('#F2FAF2'), cloud.mul(0.42));

  // Soft gold sun low behind trees + subtle rainbow arc opposite the sun.
  const sDot = max(dot(dir, sunDir), 0);
  col = col.add(color('#FFE4A0').mul(pow(sDot, 9).mul(0.5).add(pow(sDot, 64).mul(0.85)))).add(color('#FFF5CC').mul(smoothstep(0.9965, 0.9985, sDot).mul(1.8)));

  const mu = dot(dir, sunDir.negate());
  const bowBand = smoothstep(0.67, 0.73, mu).mul(smoothstep(0.81, 0.75, mu)).mul(smoothstep(0.02, 0.16, h));
  const tBow = mu.sub(0.68).div(0.11).clamp(0, 1);
  const bowCol = mix(mix(color('#FFB5A7'), color('#FFE79E'), smoothstep(0.0, 0.4, tBow)), mix(color('#9EEBD4'), color('#B7BAFF'), smoothstep(0.55, 1.0, tBow)), smoothstep(0.35, 0.75, tBow));
  return col.add(bowCol.mul(bowBand).mul(0.32));
}

function surroundings([hw, hd], night) {
  const g = new THREE.Group();
  const wood = paint(night ? '#3B2926' : '#7C5134', { rough: 0.72 });
  const plank = paint(night ? '#46322B' : '#966542', { rough: 0.76 });
  const turf = paint(night ? '#122626' : '#264D3B', { rough: 0.92 });
  const bark = paint(night ? '#221C20' : '#4A3528', { rough: 0.85 });
  const roof = paint(night ? '#1D2732' : '#3E5159', { rough: 0.48, coat: 0.4 });
  const stone = paint(night ? '#2A2F36' : '#5E6266', { rough: 0.85 });
  const pane = paint(night ? '#FFD87D' : '#FFE6A2', { rough: 0.2, glow: night ? 4.5 : 2.0 });
  const greens = (night ? ['#122F33', '#193C3B', '#214944', '#0F262B'] : ['#25584B', '#2F6B54', '#3B7E5E', '#1E4A43']).map((c) => paint(c, { rough: 0.82 }));

  // Outer ground apron under the yard and low wooden frame around the playable floor.
  g.add(mesh(box((hw + 460) * 2, 10, (hd + 460) * 2, 0.2), turf, 0, -7.5, 0));
  for (const s of [-1, 1]) {
    g.add(mesh(box(hw * 2 + 12, 9, 6, 1), wood, 0, 4.5, s * (hd + 3)));
    g.add(mesh(box(6, 9, hd * 2 + 12, 1), wood, s * (hw + 3), 4.5, 0));
    for (const sx of [-1, 1]) g.add(mesh(box(9, 11, 9, 1), wood, sx * (hw + 3), 5.5, s * (hd + 3)));
  }

  // Wooden shed with a warm lit window set back beyond the north-east hedge opening.
  const shed = new THREE.Group();
  shed.position.set(105, -2.5, -hd - 115);
  shed.rotation.y = -0.35;
  shed.add(mesh(box(86, 8, 76, 1), stone, 0, 4, 0), mesh(box(78, 42, 68, 1.5), plank, 0, 29, 0));
  shed.add(mesh(slab([[-39, 49], [39, 49], [0, 67]], 67, 0), plank, 0, 0, -33.5));
  for (const sx of [-1, 1]) {
    const slope = mesh(box(52, 4, 78, 0.8), roof, sx * 21, 56, 0);
    slope.rotation.z = -sx * 0.52;
    shed.add(slope, mesh(box(4, 42, 4, 0.5), wood, sx * 38, 29, 33), mesh(box(4, 42, 4, 0.5), wood, sx * 38, 29, -33));
  }
  shed.add(mesh(box(6, 6, 78, 1), roof, 0, 67, 0), mesh(box(10, 22, 10, 0.6), stone, -22, 66, -12));
  shed.add(mesh(box(18, 30, 2.5, 0.5), wood, 16, 23, 34), mesh(box(24, 20, 2.5, 0.5), wood, -15, 31, 34), mesh(box(20, 16, 1.4, 0.2), pane, -15, 31, 34.8));
  shed.add(mesh(box(22, 2, 3, 0.2), wood, -15, 31, 34.6), mesh(box(2, 18, 3, 0.2), wood, -15, 31, 34.6));
  shed.add(mesh(box(13, 11, 2.2, 0.4), wood, 0, 54, 34), mesh(box(9.5, 7.5, 1.4, 0.2), pane, 0, 54, 34.7));
  g.add(shed);

  // Rings of big rounded hedges and distant tree crowns in layered blue-greens.
  const puffGeo = new THREE.IcosahedronGeometry(1, 1);
  let seed = 1337;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const addPuff = (x, y, z, rx, ry, rz, mat) => {
    const p = mesh(puffGeo, mat, x, y, z);
    p.scale.set(rx, ry, rz);
    p.rotation.y = rand() * 6.28;
    g.add(p);
  };

  /** The rings are round but the garden is not: what would stand in one of its corners moves out. */
  const beyond = (x, z, gap) => { const k = Math.max(1, Math.min((hw + gap) / Math.abs(x), (hd + gap) / Math.abs(z))); return [x * k, z * k]; };
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const [x, z] = beyond(ca * (hw + 48 + rand() * 14), sa * (hd + 45 + rand() * 14), 45);
    if (z < -hd - 20 && Math.abs(x - 105) < 72) continue; // keep view to the shed open
    const h = 24 + rand() * 16, w = 48 + rand() * 22, d = 30 + rand() * 14, mat = greens[i % 4];
    const mound = mesh(box(w, h, d, minSize(w, h, d, 11)), mat, x, h / 2 - 2.5, z);
    mound.rotation.y = Math.atan2(x, z);
    g.add(mound);
    addPuff(x + (rand() - 0.5) * 14, h * 0.72, z + (rand() - 0.5) * 14, w * 0.42, h * 0.58, d * 0.55, greens[(i + 1) % 4]);
  }

  for (let ring = 0; ring < 2; ring++) {
    const count = ring ? 34 : 30;
    for (let i = 0; i < count; i++) {
      const a = ((i + ring * 0.5) / count) * Math.PI * 2 + (rand() - 0.5) * 0.08;
      const rx = hw + 115 + ring * 95 + rand() * 45, rz = hd + 105 + ring * 90 + rand() * 40;
      const [x, z] = beyond(Math.cos(a) * rx, Math.sin(a) * rz, 95 + ring * 60);
      if (ring === 0 && z < -hd - 30 && Math.abs(x - 105) < 88) continue;
      const trunkH = 38 + rand() * 28 + ring * 18, crownR = 34 + rand() * 22 + ring * 12;
      g.add(mesh(cyl(4.5, 7, trunkH, 7), bark, x, trunkH / 2 - 2.5, z));
      addPuff(x, trunkH + crownR * 0.25, z, crownR * 1.25, crownR * 0.72, crownR * 1.15, greens[(i + ring) % 4]);
      addPuff(x + (rand() - 0.5) * crownR * 0.7, trunkH + crownR * 0.55, z + (rand() - 0.5) * crownR * 0.7, crownR * 0.9, crownR * 0.58, crownR * 0.85, greens[(i + 2) % 4]);
    }
  }

  const out = bake(g);
  out.traverse((o) => { o.castShadow = false; });
  return out;
}

const minSize = (w, h, d, r) => Math.min(r, w / 2.2, h / 2.2, d / 2.2);

function collectLamps(placed) {
  const lamps = [];
  const pushAt = (x, y, z, turn, lx, ly, lz, tint, power, reach) => {
    const c = Math.cos(turn), s = Math.sin(turn);
    lamps.push({ x: x + lx * c + lz * s, y: y + ly, z: z - lx * s + lz * c, color: tint, power, reach });
  };
  for (const [name, args, x, z, turn = 0, , y = 0] of placed) {
    if (name.endsWith('mushroom')) {
      const size = args[0] ?? 1;
      lamps.push({ x, y: y + 13 * size, z, color: '#4EE8C8', power: 1.5 * size, reach: Math.max(24, 38 * size) });
    } else if (name.endsWith('gnome')) {
      pushAt(x, y, z, turn, 6.4, 11.6, 5.7, '#FFD27A', 2.6, 62);
    } else if (name.endsWith('leafArch')) {
      for (const sx of [-1, 1]) pushAt(x, y, z, turn, sx * 12.9, 14.3, 2.3, '#FFD27A', 2.4, 58);
    }
  }
  return lamps;
}

function lampPools(lamps) {
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const addSet = (list, tint, strength) => {
    if (!list.length) return;
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.colorNode = color(tint).mul(smoothstep(0.5, 0, length(uv().sub(0.5))).pow(2)).mul(strength);
    const im = new THREE.InstancedMesh(geo, m, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    list.forEach((l, i) => {
      const r = l.reach * 0.85;
      im.setMatrixAt(i, M.compose(new THREE.Vector3(l.x, 0.09, l.z), q, s.set(r, 1, r)));
    });
    im.renderOrder = 1;
    im.frustumCulled = false;
    g.add(im);
  };
  addSet(lamps.filter((l) => l.color === '#4EE8C8'), '#4EE8C8', 0.24);
  addSet(lamps.filter((l) => l.color !== '#4EE8C8'), '#FFD27A', 0.34);
  return g;
}

export async function dress({ scene, map, track, clear, night }) {
  const [hw, hd] = map.size;
  const from = night ? [-0.28, 0.32, -0.90] : [-0.24, 0.28, -0.93];
  const sun = light(scene, night
    ? { tint: '#9ED4E6', power: 2.8, from, sky: '#2E6B7A', ground: '#1A3530', soft: 1.5, air: '#183D47', near: 210, far: 920, behind: '#13333D', reach: 170, mirror: { sky: '#2B6878', ground: '#142D2A', glow: '#D8F2FF' } }
    : { tint: '#FFE5A8', power: 4.8, from, sky: '#C2EFE0', ground: '#5D7A58', soft: 1.8, air: '#CCEADB', near: 240, far: 1050, behind: '#BFEAD9', reach: 180, mirror: { sky: '#BBEAD8', ground: '#4D6A4E', glow: '#FFE7A3' } });

  const free = (x, z) => !inPuddle(x, z) && clear(x, z, 2);
  scene.add(
    floor(map.size, lawn(night)),
    dome(sky(from, night)),
    surroundings(map.size, night),
  );

  const grass = await createGrass(map.size, (x, z) => (free(x, z) ? (clear(x, z, 7) ? 1 : 0.6) * (0.8 + 0.3 * Math.sin(x * 0.06) * Math.cos(z * 0.05)) : 0), night ? { size: 4.4, colours: ['#16352e', '#4f9470', '#7fb58a'] } : { size: 4.4, colours: ['#2c6a44', '#86c957', '#cfe07a'] });
  scene.add(grass.group);
  const lamps = night ? collectLamps(map.placed(track)) : [];
  if (night) {
    const stars = [], starTints = ['#DFF6FF', '#B8FFE8', '#FFF0C8'];
    for (let i = 0; i < 110; i++) {
      const a = i * 2.39996, r = 680 + (i % 7) * 40, y = 180 + Math.abs(Math.sin(i * 19.7)) * 460;
      stars.push([Math.cos(a) * r, y, Math.sin(a) * r, starTints[i % 3]]);
    }
    scene.add(
      dots(stars, 0.85, 4.5),
      drift(280, { area: [hw * 1.9, 36, hd * 1.9], low: 2.5, tint: '#C8FF64', bright: 2.4, size: [0.22, 0.52], rise: 0, sway: 9, twinkle: 0.48 }),
      lampPools(lamps),
    );
  } else {
    scene.add(
      beams([[-120, -40, 85], [40, -90, 95], [170, 20, 80], [-210, 90, 75]], from, { tint: '#FFE7A8', strength: 0.05, length: 340 }),
      drift(240, { area: [hw * 1.9, 55, hd * 1.9], low: 2, tint: '#FFF6D0', bright: 2.0, size: [0.14, 0.32], rise: -3.5, sway: 2.5, twinkle: 0.7 }),
    );
  }

  return {
    sun, lamps,
    look(camera, seconds, car) { blow(seconds); grass.update(camera, car); },
    road: night
      ? { wet: 0.9, base: '#7B8C8E', shoulder: '#9DB0B0', line: '#FFE69E', curbs: ['#FFF0C8', '#FF784E'], side: '#4E372C', post: '#D9A84E', rails: ['#FF8F4C', '#FFF0C8'], ink: '#131E22', glow: 0.42, railGlow: 0.3, rough: 0.74 }
      : { wet: 0.7, base: '#9E988C', shoulder: '#C5BEB0', line: '#FFF7DF', curbs: ['#FFF7DF', '#D96045'], side: '#8C5D3C', post: '#D49E48', rails: ['#D96045', '#FFF7DF'], ink: '#242B28', glow: 0, railGlow: 0, rough: 0.78 },
  };
}
