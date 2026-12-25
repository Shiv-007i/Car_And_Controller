// A long kitchen counter against a tiled splashback wall, open to the room far below on +z and the ends.
import * as THREE from 'three/webgpu';
import { abs, color, float, floor as down, fract, hash, length, min, mix, positionWorld, smoothstep, step, uv, vec2 } from 'three/tsl';
import { bake, box, cyl, lathe, mesh, paint } from '../shapes.js';
import { ToyMaterial, grain } from '../shader.js';
import { beams, dots, drift, floor, light, pool } from './stage.js';

function terrazzo([hw, hd], night) {
  const p = positionWorld.xz;
  const g1 = grain(p.mul(0.06)), g2 = grain(p.mul(0.14).add(vec2(0.37, 0.71))), g3 = grain(p.mul(0.035).add(vec2(0.61, 0.19)));
  let k = mix(color(night ? '#8B8890' : '#E8DAC2'), color(night ? '#A09CA4' : '#FAF1E2'), g1.r);
  k = mix(k, mix(color(night ? '#9D5D3A' : '#BA6A37'), color(night ? '#BD744A' : '#D9864E'), g1.r), smoothstep(0.19, 0.14, g1.b)); // copper chips
  k = mix(k, mix(color(night ? '#4E7064' : '#6A8B66'), color(night ? '#638879' : '#8BA985'), g2.r), smoothstep(0.18, 0.13, g2.b)); // sage chips
  k = mix(k, color(night ? '#222838' : '#2C323B'), smoothstep(0.16, 0.11, g3.b)); // dark chips

  // Worn darker strip near the front (+z) edge and thin slab joints every 90 units.
  const wear = smoothstep(hd - 34, hd - 14, p.y.add(g1.r.sub(0.5).mul(10)));
  k = mix(k, k.mul(color(night ? '#6B748C' : '#D5C3AA')), wear.mul(0.55));
  const jx = abs(fract(p.x.div(90).add(0.5)).sub(0.5)), jz = abs(fract(p.y.div(90).add(0.5)).sub(0.5));
  const joint = smoothstep(0.55, 0.18, min(jx, jz).mul(90));
  k = mix(k, color(night ? '#4A536C' : '#B9A992'), joint.mul(0.85));
  return { color: k, rough: mix(float(0.3), float(0.46), wear), coat: 0.6 };
}

function splashback(night) {
  const w = float(22), h = float(11), px = positionWorld.x, py = positionWorld.y;
  const row = down(py.div(h)), shift = fract(row.mul(0.5)).mul(w);
  const col = down(px.add(shift).div(w)), tile = vec2(fract(px.add(shift).div(w)), fract(py.div(h)));
  const edge = min(min(tile.x, tile.x.oneMinus()).mul(w), min(tile.y, tile.y.oneMinus()).mul(h));
  const grout = smoothstep(0.75, 0.35, edge);
  const vary = hash(col.add(row.mul(73)).add(19));
  const glaze = grain(positionWorld.xy.mul(0.03)).r.mul(0.12).add(0.94);
  const tileCol = mix(color(night ? '#28525E' : '#4A838B'), color(night ? '#3C6E79' : '#6BA4AB'), vary).mul(glaze);
  return new ToyMaterial({
    color: mix(tileCol, color(night ? '#758298' : '#ECE4D6'), grout),
    rough: mix(float(0.16), float(0.85), grout),
    coat: mix(float(0.85), float(0), grout),
  });
}

function checkered(night) {
  const id = down(positionWorld.xz.div(68)), alt = step(0.5, fract(id.x.add(id.y).mul(0.5)));
  const tone = mix(color(night ? '#232B42' : '#4D615D'), color(night ? '#596580' : '#EFE2CC'), alt);
  return new ToyMaterial({ color: tone.mul(grain(positionWorld.xz.mul(0.015)).r.mul(0.16).add(0.9)), rough: 0.55, coat: 0.25 });
}

function addHangingUtensils(g, wallZ, night) {
  const railMat = paint(night ? '#7A8396' : '#B9C2CC', { metal: 0.85, rough: 0.35 });
  const copper = paint('#C8743F', { metal: 0.88, rough: 0.3 }), iron = paint('#2B3038', { rough: 0.6 });
  const wood = paint('#B97B45', { rough: 0.65 }), cream = paint('#EDE1CD', { rough: 0.4, coat: 0.4 });
  const railZ = wallZ + 6, railY = 108;
  const rod = mesh(cyl(1.4, 1.4, 750, 14), railMat, 0, railY, railZ);
  rod.rotation.z = Math.PI / 2;
  g.add(rod);
  for (let x = -360; x <= 360; x += 120) g.add(mesh(box(3.5, 5, 7, 0.5), railMat, x, railY, wallZ + 3));

  const items = [
    ['pan', -335, 16, copper], ['ladle', -290, 1, railMat], ['pan', -245, 13, iron], ['spoon', -202, 1, wood],
    ['pan', -160, 15, copper], ['ladle', 165, 1, railMat], ['pan', 210, 14, iron], ['spatula', 256, 1, cream],
    ['pan', 302, 17, copper], ['spoon', 346, 1, wood],
  ];
  for (const [kind, x, size, mat] of items) {
    g.add(mesh(cyl(0.65, 0.65, 5, 8), railMat, x, railY - 2, railZ));
    if (kind === 'pan') {
      g.add(mesh(box(2.2, 26, 1.2, 0.3), iron, x, railY - 17, railZ));
      const pan = mesh(cyl(size, size * 0.88, 5, 22), mat, x, railY - 29 - size, railZ + 1);
      pan.rotation.x = Math.PI / 2;
      const inner = mesh(cyl(size * 0.86, size * 0.86, 1.5, 20), iron, x, railY - 29 - size, railZ + 3);
      inner.rotation.x = Math.PI / 2;
      g.add(pan, inner);
    } else if (kind === 'ladle') {
      g.add(mesh(cyl(0.85, 0.95, 34, 10), mat, x, railY - 21, railZ));
      const cup = mesh(lathe([[0, 0], [3.6, 0.8], [5.4, 3.2], [5.6, 5.2], [4.8, 5.2], [2.8, 1.5], [0, 0.8]], 16), mat, x, railY - 40, railZ + 1.5);
      cup.rotation.x = 0.25;
      g.add(cup);
    } else {
      g.add(mesh(cyl(0.8, 0.9, 30, 10), mat, x, railY - 19, railZ));
      g.add(mesh(box(kind === 'spatula' ? 7 : 5.5, 11, 1.2, 0.6), mat, x, railY - 38, railZ));
    }
  }
}

function room([hw, hd], night, lamps) {
  const g = new THREE.Group();
  const X = hw + 440, Z = hd + 12, frontZ = hd + 680;
  const wallCol = night ? '#2E375B' : '#F1DFC4', cabCol = night ? '#485470' : '#EDE1CD';
  const wall = paint(wallCol, { rough: 0.95 }), trim = paint(night ? '#596588' : '#FFF4E0', { rough: 0.65 });
  const cab = paint(cabCol, { rough: 0.5, coat: 0.2 }), panel = paint(night ? '#3D4864' : '#E0D1BA', { rough: 0.55 });
  const knob = paint('#C8743F', { metal: 0.85, rough: 0.3 }), wood = paint(night ? '#523A2E' : '#B97B45', { rough: 0.72 });

  // Counter extension to the wall and solid under-counter cabinetry down to y = -170.
  g.add(mesh(box(hw * 2, 12, 12, 0.2), paint(night ? '#6C758E' : '#DFD2BC', { rough: 0.35 }), 0, -6.05, -hd - 6));
  g.add(mesh(box(hw * 2 + 12, 4, 3, 0.5), paint(night ? '#5B647C' : '#DDD0BA', { rough: 0.35 }), 0, 1.8, -Z + 1.5));
  g.add(mesh(box(hw * 2 - 12, 158, hd * 2 + 4, 0.5), cab, 0, -91, -8));

  // Checkered floor 170 below, enclosing far walls, and a big kitchen island + fridge beyond +z.
  const floorPlane = mesh(new THREE.PlaneGeometry(X * 2, frontZ + Z + 40), checkered(night), 0, -170, (frontZ - Z) / 2);
  floorPlane.rotation.x = -Math.PI / 2;
  g.add(floorPlane);
  g.add(mesh(box(X * 2, 650, 10, 0.2), wall, 0, 155, frontZ), mesh(box(10, 650, frontZ + Z + 40, 0.2), wall, -X, 155, (frontZ - Z) / 2), mesh(box(10, 650, frontZ + Z + 40, 0.2), wall, X, 155, (frontZ - Z) / 2));

  // Splashback tiles up to y = 150, cut cleanly around the central window opening [-135, 135] x [132, 308].
  const tileMat = splashback(night), tileZ = -Z + 1.1;
  g.add(mesh(new THREE.PlaneGeometry(X * 2, 132), tileMat, 0, 66, tileZ));
  g.add(mesh(new THREE.PlaneGeometry(X - 135, 18), tileMat, -(X + 135) / 2, 141, tileZ), mesh(new THREE.PlaneGeometry(X - 135, 18), tileMat, (X + 135) / 2, 141, tileZ));
  // Upper wall around the window and ceiling above.
  g.add(mesh(box(X - 135, 330, 10, 0.2), wall, -(X + 135) / 2, 315, -Z - 4), mesh(box(X - 135, 330, 10, 0.2), wall, (X + 135) / 2, 315, -Z - 4));
  g.add(mesh(box(280, 175, 10, 0.2), wall, 0, 395, -Z - 4), mesh(box(X * 2, 12, frontZ + Z + 40, 0.2), wall, 0, 480, (frontZ - Z) / 2));

  // Window frame, sill and crossbars over the middle.
  g.add(mesh(box(292, 8, 18, 1), trim, 0, 131, -Z + 1), mesh(box(286, 10, 16, 1), trim, 0, 311, -Z));
  for (const s of [-1, 1]) g.add(mesh(box(12, 184, 16, 1), trim, s * 141, 221, -Z));
  g.add(mesh(box(6, 176, 8, 0.5), trim, 0, 220, -Z - 4), mesh(box(270, 6, 8, 0.5), trim, 0, 220, -Z - 4));

  // Wall cupboards left and right of the window with shaker doors and small round knobs.
  for (const side of [-1, 1]) {
    const cx = side * 290;
    g.add(mesh(box(292, 176, 36, 1.5), cab, cx, 240, -Z + 18), mesh(box(298, 12, 42, 1), trim, cx, 332, -Z + 20));
    if (night) g.add(mesh(box(276, 3, 4, 0.5), paint('#FFD890', { glow: 4.5 }), cx, 150.5, -Z + 12));
    for (let i = 0; i < 4; i++) {
      const dx = cx - 108 + i * 72;
      g.add(mesh(box(67, 166, 3, 0.8), cab, dx, 240, -Z + 37), mesh(box(51, 146, 2, 0.4), panel, dx, 240, -Z + 38.2));
      const k = mesh(cyl(2.6, 2.2, 4, 14), knob, dx + (i % 2 ? -22 : 22), 174, -Z + 40);
      k.rotation.x = Math.PI / 2;
      g.add(k);
    }
  }
  addHangingUtensils(g, -Z, night);

  // Big kitchen island, sage fridge, and three pendant lamps beyond +z.
  g.add(mesh(box(310, 142, 126, 2), cab, -120, -99, 430), mesh(box(330, 14, 144, 2), wood, -120, -22, 430));
  for (const s of [-90, 0, 90]) g.add(mesh(cyl(18, 16, 8, 16), wood, -120 + s, -75, 525), mesh(cyl(3.5, 4.5, 92, 10), paint('#2B3038'), -120 + s, -123, 525));

  const fridge = new THREE.Group();
  fridge.position.set(345, -170, 495);
  fridge.rotation.y = -0.35;
  const fridgeBody = paint(night ? '#4F6C62' : '#7FA07A', { rough: 0.35, coat: 0.55 }), steel = paint('#B9C2CC', { metal: 0.88, rough: 0.3 });
  fridge.add(mesh(box(134, 326, 114, 8), fridgeBody, 0, 163, 0));
  fridge.add(mesh(box(126, 104, 8, 4), fridgeBody, 0, 266, -59), mesh(box(126, 206, 8, 4), fridgeBody, 0, 108, -59));
  fridge.add(mesh(box(6, 56, 6, 1.5), steel, -42, 255, -65), mesh(box(6, 84, 6, 1.5), steel, -42, 145, -65));
  g.add(fridge);

  const shade = paint('#C8743F', { metal: 0.78, rough: 0.32 }), cord = paint('#242934', { rough: 0.8 });
  for (const lx of [-210, 0, 210]) {
    g.add(mesh(cyl(1.4, 1.4, 240, 8), cord, lx, 360, 390));
    g.add(mesh(lathe([[0, 26], [10, 26], [24, 14], [38, 0], [34, 0], [20, 12], [0, 22]], 20), shade, lx, 220, 390));
    if (!night) g.add(mesh(cyl(7, 7, 9, 12), trim, lx, 222, 390));
  }

  const out = bake(g, lamps);
  out.traverse((o) => { o.castShadow = false; });
  return out;
}

function windowPane([, hd], night) {
  const m = new THREE.MeshBasicNodeMaterial({ fog: false }), p = uv();
  const clouds = smoothstep(0.42, 0.78, grain(p.mul(vec2(0.55, 0.85))).r);
  const sky = mix(color(night ? '#151F4D' : '#FFE0B2'), color(night ? '#3D57A0' : '#6CB8EE'), night ? p.y.oneMinus() : smoothstep(0, 0.85, p.y));
  const moon = length(p.sub(vec2(0.68, 0.68)).mul(vec2(1.52, 1)));
  const nightSky = sky.add(clouds.mul(0.22)).add(smoothstep(0.985, 1, grain(p.mul(1.5)).a).mul(1.3))
    .add(color('#FFF2CC').mul(smoothstep(0.09, 0.08, moon).mul(3.8).add(smoothstep(0.45, 0.06, moon).mul(0.45))));
  const sunGlow = smoothstep(0.75, 0, length(p.sub(vec2(0.88, 0.32)).mul(vec2(1.52, 1))));
  const daySky = sky.mul(1.3).add(clouds.mul(0.75)).add(color('#FFE7BA').mul(sunGlow.mul(0.45)));
  m.colorNode = night ? nightSky : daySky;
  const w = new THREE.Mesh(new THREE.PlaneGeometry(274, 180), m);
  w.position.set(0, 220, -hd - 20);
  return w;
}

export function dress({ scene, map, track, solids, night }) {
  const [hw, hd] = map.size;
  const from = night ? [-0.15, 0.72, -0.68] : [0.85, 0.36, -0.38];
  const sun = light(scene, night
    ? { tint: '#D2DCFF', power: 3.0, from, sky: '#7A84B4', ground: '#7A5038', soft: 1.35, air: '#2A2C48', near: 300, far: 1450, reach: 260, mirror: { sky: '#6E88E0', ground: '#342B48', glow: '#FFE5B4' } }
    : { tint: '#FFD08C', power: 4.3, from, sky: '#B8DCFF', ground: '#B98456', soft: 1.25, air: '#F2DBC4', near: 360, far: 1650, reach: 280, mirror: { sky: '#D6ECFF', ground: '#B07B52', glow: '#FFF0C2' } });

  // Solid back counter ledge and wall at z = -hd - 12 so cars only fall off the front and ends.
  solids?.box(0, -hd - 6, hw * 2, 12, 0);
  solids?.box(0, -hd - 15, hw * 2 + 24, 6, 150);

  const lamps = [], roomLamps = [];
  for (const [model, , x, z, turn = 0, , y = 0] of map.placed(track)) {
    if (model === 'kitchen.stove') {
      const fx = x - Math.sin(turn) * 2, fz = z - Math.cos(turn) * 2;
      const stoveLamp = { x: fx, y: y + 9, z: fz, color: '#5AA8FF', power: night ? 2.8 : 0.6, reach: night ? 72 : 42 };
      lamps.push(stoveLamp); roomLamps.push(stoveLamp);
      if (night) scene.add(pool(fx, fz, 52, '#5AA8FF', 0.28));
    }
  }
  if (night) {
    for (const lx of [-345, -230, 230, 345]) {
      const strip = { x: lx, y: 148, z: -hd + 2, color: '#FFB966', power: 2.2, reach: 210 };
      lamps.push(strip); roomLamps.push(strip);
      scene.add(pool(lx, -hd + 34, 96, '#FFA94E', 0.62));
    }
  }

  scene.add(
    floor(map.size, terrazzo(map.size, night), 12, night ? '#3F2C26' : '#B58152'),
    room(map.size, night, roomLamps),
    windowPane(map.size, night),
  );

  if (night) {
    scene.add(
      dots([[-210, 224, 390, '#FFD480'], [0, 224, 390, '#FFD480'], [210, 224, 390, '#FFD480']], 8.5, 5.5),
      drift(180, { area: [hw * 2, 70, hd * 2], low: 3, tint: '#BFD4FF', bright: 0.75, size: [0.08, 0.24], sway: 4 }),
    );
  } else {
    scene.add(
      beams([[250, -40, 85], [120, 40, 75], [-40, -30, 90], [-190, 30, 80]], from, { tint: '#FFE4A8', strength: 0.065, length: 420 }),
      drift(220, { area: [hw * 2, 72, hd * 2], low: 2, tint: '#FFF5E4', bright: 1.25, size: [0.14, 0.38], rise: 3.5, sway: 7, twinkle: 0.25 }),
    );
  }

  return {
    sun, lamps,
    road: night
      ? { wet: 0.85, base: '#6B6670', shoulder: '#8E8894', line: '#FFE08A', curbs: ['#FFEBD0', '#FF6B42'], side: '#8F5A36', post: '#333C52', rails: ['#FFB347', '#FFEBD0'], ink: '#121622', glow: 0.45, railGlow: 0.35, rough: 0.68 }
      : { wet: 0.55, base: '#747A8E', shoulder: '#9AA0B2', line: '#FFF4DC', curbs: ['#FFF4DC', '#D9472F'], side: '#B97B45', post: '#4C5562', rails: ['#D9472F', '#FFF4DC'], ink: '#1B2028', glow: 0, railGlow: 0, rough: 0.72 },
  };
}
