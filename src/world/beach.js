// A sunny sandy island ringed by turquoise sea; at night, the last minute of sunset turning dark.
import * as THREE from 'three/webgpu';
import { abs, cameraPosition, color, dot, float, length, max, min, mix, normalize, positionLocal, positionWorld, pow, sin, smoothstep, step, time, vec2, vec3 } from 'three/tsl';
import { bake, box, cyl, mesh, paint } from '../shapes.js';
import { ToyMaterial, grain } from '../shader.js';
import { dome, dots, drift, floor, light } from './stage.js';

function sand([hw, hd], night) {
  const p = positionWorld.xz;
  const gBroad = grain(p.mul(0.011)), gMid = grain(p.mul(0.055)), gFine = grain(p.mul(0.11));
  const edge = min(float(hw).sub(abs(p.x)), float(hd).sub(abs(p.y)));
  const shore = edge.add(gBroad.r.sub(0.5).mul(11)).add(gMid.r.sub(0.5).mul(4));
  const wet = smoothstep(24, 17, shore);

  // Fine wind ripples bent by grain
  const ripple = sin(p.x.mul(0.32).add(p.y.mul(0.24)).add(gMid.r.mul(4.5)).add(gBroad.r.mul(6))).mul(0.045).add(0.985);
  let k = mix(color(night ? '#8A5668' : '#E7BC78'), color(night ? '#A9727B' : '#F6DA9D'), gBroad.r);
  k = k.mul(ripple).mul(gFine.a.mul(0.07).add(0.96));
  k = mix(k, color(night ? '#593448' : '#B88956'), wet);

  // Tiny scattered shells and pebbles from grain().b
  const speck = smoothstep(0.16, 0.06, gFine.b);
  const speckCol = mix(color(night ? '#52383F' : '#B58B60'), color(night ? '#E2AFA9' : '#FFF4E6'), step(0.55, gFine.a));
  k = mix(k, speckCol, speck.mul(0.75));

  // Moving thin foam line washing along the wet edge
  const swash = sin(time.mul(1.1).add(gBroad.r.mul(3.5))).mul(2.4).add(3.8);
  const foam = smoothstep(1.3, 0.25, abs(shore.sub(swash))).mul(smoothstep(0, 1.2, shore));
  k = mix(k, color(night ? '#FFD5B8' : '#F4FCFA'), foam.mul(0.9));

  return { color: k, rough: mix(float(0.9), float(0.18), wet), coat: wet.mul(0.65) };
}

function sea([hw, hd], night) {
  const p = positionWorld.xz;
  const dist = length(max(abs(p).sub(vec2(hw, hd)), vec2(0, 0)));
  const g1 = grain(p.mul(0.008).add(vec2(time.mul(0.007), time.mul(-0.004))));
  const g2 = grain(p.mul(0.032).add(vec2(time.mul(-0.012), time.mul(0.009))));
  const gSpark = grain(p.mul(0.14).add(vec2(time.mul(0.04), time.mul(-0.03))));

  let k = mix(color(night ? '#327E8E' : '#5BE4D4'), color(night ? '#1F3F73' : '#1B9AC0'), smoothstep(4, 60, dist));
  k = mix(k, color(night ? '#171E4D' : '#134E94'), smoothstep(50, 230, dist));

  // Gentle moving bands of light across the water
  const wave = sin(p.y.mul(0.08).add(p.x.mul(0.035)).add(time.mul(1.1)).add(g1.r.mul(4.5))).mul(0.5).add(0.5);
  const bands = smoothstep(0.45, 0.9, wave).mul(g2.r.mul(0.55).add(0.45));
  k = k.add(color(night ? '#FF8A58' : '#9CF7EE').mul(bands.mul(night ? 0.16 : 0.2)));

  // Concentric foam rings circling the island
  const ring = smoothstep(0.72, 0.94, sin(dist.mul(0.32).add(time.mul(1.35)).add(g1.r.mul(3)).add(g2.r.mul(1.4)))).mul(smoothstep(32, 3, dist));
  const surf = smoothstep(5.5, 0.8, dist).mul(g2.r.mul(0.5).add(0.5));
  k = mix(k, color(night ? '#FFC7A8' : '#F2FCFA'), max(ring, surf).mul(0.88));

  // Sparkles toward the sun and a burning light path at sunset
  const viewDir = normalize(positionWorld.sub(cameraPosition));
  let glow;
  if (night) {
    const align = max(dot(normalize(vec3(viewDir.x, float(0), viewDir.z)), normalize(vec3(-0.08, 0, -1))), 0);
    const core = pow(align, 34).mul(smoothstep(0.2, 0.78, g2.r.mul(0.65).add(wave.mul(0.45))));
    const wide = pow(align, 9).mul(smoothstep(0.48, 0.88, gSpark.a.mul(0.55).add(g2.g.mul(0.45))));
    glow = color('#FFCA62').mul(core.mul(2.5)).add(color('#FF6A38').mul(wide.mul(1.2)));
  } else {
    const refl = max(dot(normalize(vec3(viewDir.x, viewDir.y.negate(), viewDir.z)), normalize(vec3(0.42, 0.84, -0.34))), 0);
    const glint = smoothstep(0.78, 0.97, gSpark.a.mul(0.6).add(g2.g.mul(0.45))).mul(pow(refl, 8).mul(2.6).add(0.1));
    glow = color('#FFF8DC').mul(glint.mul(1.5));
  }

  const m = new THREE.Mesh(new THREE.PlaneGeometry(3200, 3200).rotateX(-Math.PI / 2), new ToyMaterial({ color: k, rough: 0.14, coat: 0.8, glow }));
  m.position.y = -1.4;
  m.receiveShadow = true;
  return m;
}

function sky(night) {
  const dir = normalize(positionLocal), h = dir.y.clamp(0, 1);
  const cloudUV = dir.xz.div(h.add(0.18)).mul(0.28).add(vec2(time.mul(0.0025), time.mul(0.001)));
  const g1 = grain(cloudUV), g2 = grain(cloudUV.mul(2.1).add(vec2(0.37, 0.19)));
  const clouds = smoothstep(0.47, 0.73, g1.r.mul(0.7).add(g2.r.mul(0.3))).mul(smoothstep(0.03, 0.24, h));

  if (night) {
    const sunDir = normalize(vec3(-0.08, 0.012, -1));
    const sunDot = max(dot(dir, sunDir), 0);
    let k = mix(color('#FF7A3A'), color('#C83B78'), smoothstep(0.02, 0.22, h));
    k = mix(k, color('#482D7A'), smoothstep(0.18, 0.52, h));
    k = mix(k, color('#151742'), smoothstep(0.48, 0.92, h));
    k = k.add(color('#FF7838').mul(pow(sunDot, 4).mul(smoothstep(0.45, 0, h)).mul(0.45)));
    // Huge low sun half in the sea at -z
    const disc = smoothstep(0.9962, 0.9972, sunDot).mul(smoothstep(-0.012, 0.008, dir.y));
    const sunCol = mix(color('#FF4D2E'), color('#FFE078'), smoothstep(-0.01, 0.08, dir.y));
    k = k.add(sunCol.mul(disc.mul(2.6))).add(color('#FF783C').mul(pow(sunDot, 16).mul(0.65)));
    // First stars in the upper violet sky
    const gStar = grain(dir.xz.mul(2.6).add(vec2(dir.y.mul(2.1), float(0))));
    const stars = smoothstep(0.065, 0.012, gStar.b).mul(smoothstep(0.55, 0.9, gStar.a)).mul(smoothstep(0.24, 0.58, h)).mul(clouds.oneMinus());
    k = k.add(color('#FFF5E0').mul(stars.mul(2.2)));
    const cloudCol = mix(color('#3A235E'), color('#FF8A54'), pow(sunDot, 3).mul(0.85));
    return dome(mix(k, cloudCol, clouds.mul(0.75)));
  }

  const sunDot = max(dot(dir, normalize(vec3(0.42, 0.84, -0.34))), 0);
  let k = mix(color('#DAF5FF'), color('#67C4F4'), smoothstep(0, 0.3, h));
  k = mix(k, color('#2C8AE0'), smoothstep(0.28, 0.85, h));
  k = k.add(color('#FFFBE6').mul(smoothstep(0.996, 0.9985, sunDot).mul(2.2))).add(color('#FFF0C2').mul(pow(sunDot, 16).mul(0.4)));
  const cloudCol = mix(color('#E3F4FF'), color('#FFFDF6'), g2.r.mul(0.5).add(0.5));
  return dome(mix(k, cloudCol, clouds.mul(0.82)));
}

function triGeo(verts, indices) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function addPalm(parent, x, y, z, scale, lean, trunkMat, leafMat, cocoMat) {
  const palm = new THREE.Group();
  palm.position.set(x, y, z);
  palm.rotation.y = lean;
  let py = 0, pz = 0;
  for (let i = 0; i < 5; i++) {
    const h = 6.5 * scale, r0 = (2.2 - i * 0.28) * scale, r1 = (1.9 - i * 0.28) * scale;
    const seg = mesh(cyl(r1, r0, h, 7), trunkMat, 0, py + h / 2, pz);
    seg.rotation.x = 0.08 + i * 0.04;
    palm.add(seg);
    py += h * 0.92;
    pz += Math.sin(seg.rotation.x) * h * 0.92;
  }
  const frondGeo = triGeo([0, 0, 0, -3.2, 2.2, 9, 0, 3.4, 9, 3.2, 2.2, 9, 0, -4.5, 19], [0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]);
  for (let i = 0; i < 5; i++) {
    const frond = mesh(frondGeo, leafMat, 0, py, pz);
    frond.rotation.y = (i / 5) * Math.PI * 2 + 0.3;
    frond.scale.setScalar(scale);
    palm.add(frond);
  }
  palm.add(mesh(cyl(1.1 * scale, 1.1 * scale, 1.8 * scale, 6), cocoMat, 1 * scale, py - 1 * scale, pz));
  parent.add(palm);
}

function background([hw, hd], night) {
  const g = new THREE.Group();
  const sandMat = paint(night ? '#784E5D' : '#EAD098', { rough: 0.9, flat: true });
  const shoalMat = paint(night ? '#4C3B58' : '#C9B886', { rough: 0.9, flat: true });
  const grassMat = paint(night ? '#2E4C4A' : '#53A85A', { rough: 0.85, flat: true });
  const rockMat = paint(night ? '#4B3A4E' : '#8F7E72', { rough: 0.85, flat: true });
  const trunkMat = paint(night ? '#4B323A' : '#8E5C38', { rough: 0.85, flat: true });
  const leafMat = paint(night ? '#2A594A' : '#3DA35D', { rough: 0.65, flat: true, side: THREE.DoubleSide });
  const cocoMat = paint(night ? '#3B252C' : '#5B371F', { rough: 0.8 });

  // Three distant low-poly islands with palms
  const islands = [
    { x: -hw - 80, z: -hd - 190, r: 85, h: 24, palms: [[-18, -8, 1.1, 0.5], [14, 10, 0.95, 2.3], [2, -22, 0.85, 4.1]] },
    { x: hw + 190, z: -hd + 30, r: 72, h: 20, palms: [[-12, 6, 1.0, 1.2], [16, -8, 0.9, 3.6]] },
    { x: -hw - 200, z: hd - 20, r: 78, h: 22, palms: [[-8, 10, 1.05, 2.0], [18, -6, 0.85, 5.0], [0, -16, 0.95, 0.4]] },
  ];
  for (const isl of islands) {
    const k = new THREE.Group();
    k.position.set(isl.x, -1.4, isl.z);
    k.add(
      mesh(cyl(isl.r * 1.12, isl.r * 1.32, 2.2, 10), shoalMat, 0, 0.5, 0),
      mesh(cyl(isl.r * 0.84, isl.r * 1.05, 6.5, 9), sandMat, 0, 3.2, 0),
      mesh(cyl(isl.r * 0.4, isl.r * 0.78, isl.h, 8), grassMat, 0, 6.2 + isl.h / 2, 0),
      mesh(cyl(isl.r * 0.16, isl.r * 0.24, 9, 6), rockMat, isl.r * 0.68, 4.5, isl.r * 0.24),
      mesh(cyl(isl.r * 0.11, isl.r * 0.18, 7, 6), rockMat, -isl.r * 0.58, 3.5, -isl.r * 0.35),
    );
    for (const [px, pz, s, lean] of isl.palms) addPalm(k, px, 6 + isl.h * 0.9, pz, s, lean, trunkMat, leafMat, cocoMat);
    g.add(k);
  }

  // Red-and-white lighthouse standing on a rock far at the back (-z)
  const lh = new THREE.Group();
  lh.position.set(220, -1.4, -hd - 300);
  lh.add(
    mesh(cyl(36, 52, 18, 7), rockMat, 0, 9, 0),
    mesh(cyl(24, 34, 14, 7), rockMat, -18, 6, 10),
    mesh(cyl(20, 30, 12, 7), rockMat, 20, 5, -8),
  );
  const redMat = paint(night ? '#C93D52' : '#EE4B5A', { rough: 0.48, flat: true });
  const whiteMat = paint(night ? '#DFC6CC' : '#FFFDF5', { rough: 0.5, flat: true });
  const navyMat = paint(night ? '#1B2448' : '#22386B', { rough: 0.5 });
  const lampMat = paint('#FFE7A3', { rough: 0.2, glow: night ? 7 : 1.4 });
  const bands = [[18, 32, 13, 12, redMat], [32, 46, 12, 11, whiteMat], [46, 60, 11, 10, redMat], [60, 74, 10, 9, whiteMat], [74, 88, 9, 8, redMat]];
  for (const [y0, y1, r0, r1, mat] of bands) lh.add(mesh(cyl(r1, r0, y1 - y0, 14), mat, 0, (y0 + y1) / 2, 0));
  lh.add(
    mesh(cyl(11, 8.2, 4, 14), navyMat, 0, 90, 0),
    mesh(cyl(6.2, 6.2, 12, 14), lampMat, 0, 98, 0),
    mesh(cyl(8.6, 8.6, 1.6, 14), navyMat, 0, 104.5, 0),
    mesh(cyl(0.6, 7.6, 11, 14), redMat, 0, 110.5, 0),
  );
  g.add(lh);

  const out = bake(g);
  out.traverse((o) => { o.castShadow = false; });
  return out;
}

function makeBoat(hullHex, sailHex, scale, night) {
  const b = new THREE.Group();
  const hullMat = paint(hullHex, { rough: 0.4, coat: 0.4, flat: true });
  const deckMat = paint(night ? '#C9B4BA' : '#FFF6E4', { rough: 0.6, flat: true });
  const mastMat = paint(night ? '#593A40' : '#8A5A36', { rough: 0.7 });
  const sailMat = paint(sailHex, { rough: 0.55, side: THREE.DoubleSide });

  const hull = triGeo(
    [
      0, 2.4, -8.5, 0, -1.2, -7.2,
      -3.0, 1.8, -1.0, -1.6, -1.3, -1.0, 3.0, 1.8, -1.0, 1.6, -1.3, -1.0,
      -2.4, 2.0, 6.5, -1.4, -1.1, 6.5, 2.4, 2.0, 6.5, 1.4, -1.1, 6.5,
    ],
    [
      0, 1, 3, 0, 3, 2, 0, 4, 5, 0, 5, 1,
      2, 3, 7, 2, 7, 6, 4, 9, 5, 4, 8, 9,
      6, 7, 9, 6, 9, 8, 0, 2, 4, 2, 6, 8, 2, 8, 4,
    ],
  );
  const mainSail = triGeo([0, 3.4, -0.2, 0, 3.4, 7.2, 0.7, 8.6, 3.2, 0, 18.2, 0.3], [0, 1, 2, 1, 3, 2, 0, 2, 3]);
  const jibSail = triGeo([0, 3.6, -0.9, 0, 3.6, -7.2, 0.45, 8.0, -3.5, 0, 16.5, -0.8], [0, 2, 1, 1, 2, 3, 0, 3, 2]);
  b.add(mesh(hull, hullMat), mesh(box(2.6, 1.4, 4.2, 0.25), deckMat, 0, 2.4, 1.5), mesh(cyl(0.22, 0.28, 17, 6), mastMat, 0, 10.2, -0.5), mesh(mainSail, sailMat), mesh(jibSail, sailMat));

  const out = bake(b);
  out.scale.setScalar(scale);
  out.traverse((o) => { o.castShadow = false; });
  return out;
}

function seagulls() {
  const g = triGeo([-2.5, 0.4, 0.5, -1.1, 0.9, -0.2, 0, 0.1, -0.6, 0, 0.1, 0.6, 1.1, 0.9, -0.2, 2.5, 0.4, 0.5], [0, 1, 2, 0, 2, 3, 2, 1, 4, 2, 4, 3, 4, 5, 3]);
  const meshGulls = new THREE.InstancedMesh(g, new ToyMaterial({ color: '#FFFDF5', rough: 0.5, side: THREE.DoubleSide }), 9);
  meshGulls.castShadow = false;
  meshGulls.frustumCulled = false;
  return meshGulls;
}

export function dress({ scene, map, track, night }) {
  const [hw, hd] = map.size;
  const from = night ? [-0.08, 0.16, -0.98] : [0.42, 0.84, -0.34];
  const sun = light(scene, night
    ? { tint: '#FF7D48', power: 4.6, from, sky: '#8E63C8', ground: '#73364C', soft: 1.55, air: '#88466E', near: 380, far: 1700, mirror: { sky: '#9A6AE0', ground: '#5E2B48', glow: '#FF8A3D' } }
    : { tint: '#FFF0D2', power: 5.8, from, sky: '#9EDBFF', ground: '#E6BC82', soft: 1.8, air: '#D4EEFA', near: 380, far: 1700, mirror: { sky: '#BAE6FF', ground: '#D4AC74', glow: '#FFF6DB' } });

  scene.add(floor(map.size, sand(map.size, night), 8, night ? '#584440' : '#B99262'), sea(map.size, night), sky(night), background(map.size, night));

  // Four sailing boats bobbing on the sea around the island
  const boatDefs = [
    [-hw - 24, -hd - 20, 0.6, 1.45, night ? '#D95D4C' : '#FF6B4A', night ? '#FFD4BE' : '#FFFDF5'],
    [hw + 64, -hd - 95, -0.8, 1.6, night ? '#359CA8' : '#2EC4B6', night ? '#FFE0C4' : '#FFF6DC'],
    [hw + 104, 145, 2.2, 1.4, night ? '#E0AA46' : '#FFD04A', night ? '#FFD4BE' : '#FFFDF5'],
    [-hw - 74, 115, 1.1, 1.5, night ? '#C94466' : '#EE4B6A', night ? '#FFE0C4' : '#FFF6DC'],
  ];
  const boatsGroup = new THREE.Group();
  const boats = boatDefs.map(([x, z, rot, s, hCol, sCol], i) => {
    const b = makeBoat(hCol, sCol, s, night);
    b.position.set(x, -1.4, z);
    b.rotation.y = rot;
    boatsGroup.add(b);
    return { b, rot, phase: i * 1.7 };
  });
  scene.add(boatsGroup);

  // Baked lamp light entries for any glowing props on the map
  const lamps = [];
  for (const [model, , x, z, , , y = 0] of (track ? map.placed(track) : map.props)) {
    if (model.endsWith('lighthouse')) lamps.push({ x, y: y + 108, z, color: '#FFE7B0', power: night ? 3.2 : 0.4, reach: 160 });
  }

  let gulls = null;
  if (night) {
    const lanternPts = [], tints = ['#FFB85C', '#FF8F4A', '#FFE082'];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2, rx = Math.cos(a), rz = Math.sin(a);
      const t = 1 / Math.max(Math.abs(rx) / (hw - 4), Math.abs(rz) / (hd - 4));
      lanternPts.push([rx * t, 2.2 + (i % 3) * 0.5, rz * t, tints[i % 3]]);
    }
    scene.add(dots(lanternPts, 0.85, 5.5), drift(260, { area: [hw * 1.9, 58, hd * 1.9], low: 1.5, tint: '#FFA244', bright: 2.8, size: [0.14, 0.44], rise: 5.2, sway: 8, twinkle: 0.45 }));
  } else {
    gulls = seagulls();
    scene.add(gulls, drift(240, { area: [hw * 1.9, 50, hd * 1.9], tint: '#FFF2C8', bright: 1.4, size: [0.12, 0.36], sway: 7 }));
  }

  let elapsed = 0;
  const dummy = new THREE.Object3D();
  function tick(cars, dt = 0.016, now) {
    elapsed = now ?? (elapsed + dt);
    for (const { b, rot, phase } of boats) {
      b.position.y = -1.4 + Math.sin(elapsed * 1.3 + phase) * 0.42;
      b.rotation.set(Math.cos(elapsed * 0.9 + phase) * 0.04, rot, Math.sin(elapsed * 1.1 + phase) * 0.06);
    }
    if (gulls) {
      for (let i = 0; i < 9; i++) {
        const ang = elapsed * (0.22 + (i % 3) * 0.04) + i * 0.72, r = 150 + (i % 4) * 42;
        dummy.position.set(Math.cos(ang) * r + (i % 2 ? 40 : -40), 54 + (i % 3) * 12 + Math.sin(elapsed * 1.8 + i) * 2.5, Math.sin(ang) * r * 0.75);
        dummy.rotation.set(0.08, -ang, 0.22);
        dummy.scale.setScalar(1.3 + (i % 3) * 0.2);
        dummy.updateMatrix();
        gulls.setMatrixAt(i, dummy.matrix);
      }
      gulls.instanceMatrix.needsUpdate = true;
    }
  }

  tick(null, 0, 0);

  return {
    sun, lamps, tick,
    road: night
      ? { base: '#232B52', shoulder: '#3A467A', line: '#FFD97A', curbs: ['#FF6F47', '#FFE9B8'], side: '#7C4B56', post: '#693E4A', rails: ['#FFAE42', '#FFE9B8'], ink: '#141833', glow: 0.42, railGlow: 0.35, rough: 0.58 }
      : { base: '#324A6D', shoulder: '#4D6E96', line: '#FFF6DC', curbs: ['#FF6B4A', '#FFFDF5'], side: '#D49A64', post: '#B57B4C', rails: ['#2EC4B6', '#FFFDF5'], ink: '#1D2B44', glow: 0, railGlow: 0, rough: 0.62 },
  };
}
