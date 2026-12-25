// A festive table in a dark, cosy room at night, dusted with powdered-sugar snow. Dawn turns it frosty blue.
import * as THREE from 'three/webgpu';
import { abs, attribute, cameraPosition, color, float, fract, length, max, min, mix, positionWorld, sin, smoothstep, step, time, uv, vec2 } from 'three/tsl';
import { bake, box, cyl, mesh, paint, wire } from '../shapes.js';
import { grain } from '../shader.js';
import { beams, dots, drift, floor, light } from './stage.js';

function snow([hw, hd], night) {
  const p = positionWorld.xz;
  const drifts = grain(p.mul(0.011)).r;
  const bare = grain(p.mul(0.0085).add(vec2(0.37, 0.61))).r;
  const fine = grain(p.mul(0.065)).g;
  const speck = grain(p.mul(0.28)).a;

  const baseSnow = mix(color(night ? '#B4CEF0' : '#9DC3EC'), color(night ? '#EFF5FF' : '#F8FBFF'), smoothstep(0.28, 0.74, drifts).mul(0.75).add(fine.mul(0.25)));

  // Woven cream-and-gold plaid on a deep red tablecloth showing through bare patches.
  const wx = abs(fract(p.x.div(16)).sub(0.5)).mul(16), wz = abs(fract(p.y.div(16)).sub(0.5)).mul(16);
  const stripe = max(smoothstep(0.7, 0.3, wx), smoothstep(0.7, 0.3, wz));
  const weave = smoothstep(0.42, 0.16, abs(fract(p.x.div(3.2)).sub(0.5))).add(smoothstep(0.42, 0.16, abs(fract(p.y.div(3.2)).sub(0.5)))).mul(0.22);
  const goldLine = max(smoothstep(0.35, 0.15, abs(wx.sub(2.2))), smoothstep(0.35, 0.15, abs(wz.sub(2.2)))).mul(0.45);
  let cloth = mix(color(night ? '#681422' : '#8A1C2C'), color(night ? '#E8D6BA' : '#FFF1D6'), stripe.mul(0.72).add(weave).clamp(0, 1));
  cloth = mix(cloth, color('#DFAD46'), goldLine);

  const patch = smoothstep(0.65, 0.71, bare);
  let k = mix(baseSnow, cloth, patch);

  // Embroidered hem around the edges of the table.
  const edge = min(float(hw).sub(abs(p.x)), float(hd).sub(abs(p.y)));
  const hem = step(edge, float(13.5)), along = p.x.add(p.y);
  const tooth = abs(fract(along.div(10)).sub(0.5)).mul(2);
  const stitch = smoothstep(0.85, 0.3, abs(edge.sub(float(4.2).add(tooth.mul(4.5)))));
  const piping = smoothstep(0.65, 0.25, abs(edge.sub(2.4))).max(smoothstep(0.65, 0.25, abs(edge.sub(10.8))));
  const motif = smoothstep(1.15, 0.55, length(vec2(abs(fract(along.div(10)).sub(0.5)).mul(10), edge.sub(6.5))));
  let border = mix(color(night ? '#59101C' : '#7A1727'), color(night ? '#F2DFC2' : '#FFF3DC'), stitch);
  border = mix(border, color('#E8B648'), max(piping, motif));
  k = mix(k, border, hem);

  // Sugar-crystal glitter twinkling as the camera moves.
  const phase = sin(cameraPosition.x.mul(0.9).add(cameraPosition.z.mul(0.7)).add(speck.mul(38))).mul(0.5).add(0.5);
  const glint = smoothstep(0.91, 0.99, speck).mul(smoothstep(0.58, 0.94, phase)).mul(hem.oneMinus()).mul(patch.oneMinus());
  const covered = max(patch, hem);
  return {
    color: k.add(color('#FFFFFF').mul(glint).mul(0.35)),
    rough: mix(float(0.84), float(0.95), covered),
    coat: covered.oneMinus().mul(0.22),
    glow: color(night ? '#FFEAD0' : '#FFFFFF').mul(glint).mul(night ? 1.3 : 1.7),
  };
}

function addFireplace(g, Z, night, floorY) {
  const stone = paint(night ? '#7A656B' : '#9E8B90', { rough: 0.92 }), brick = paint(night ? '#5E242D' : '#7C323C', { rough: 0.88 });
  const soot = paint('#140B12', { rough: 1 }), wood = paint('#3B1E1A', { rough: 0.72 }), gold = paint('#D9A844', { rough: 0.35, metal: 0.85 });
  const pine = paint('#235A4A', { rough: 0.78 }), berry = paint('#C8324B', { rough: 0.4 }), cream = paint('#FFF1D6', { rough: 0.82 });
  const fz = -Z + 38;

  // Hearth, piers, firebox, mantel and chimney breast.
  g.add(mesh(box(260, 14 - floorY, 96, 2), stone, 0, (14 + floorY) / 2, fz));
  for (const s of [-1, 1]) g.add(mesh(box(54, 130, 74, 2), brick, s * 86, 79, fz));
  g.add(mesh(box(126, 132, 16, 1), soot, 0, 78, -Z + 12), mesh(box(226, 22, 78, 2), stone, 0, 136, fz));
  g.add(mesh(box(256, 14, 92, 2), wood, 0, 152, fz + 6), mesh(box(238, 6, 80, 1), gold, 0, 143, fz + 4));
  g.add(mesh(box(176, 230, 64, 2), paint(night ? '#482A44' : '#6E5470', { rough: 0.95 }), 0, 272, fz - 6));

  // Logs and glowing embers inside the firebox.
  const embers = paint('#FF5A1A', { rough: 0.4, glow: night ? 5 : 1.4 });
  g.add(mesh(box(88, 9, 34, 3), embers, 0, 18, fz - 2));
  for (const [lx, ly, lz, rz] of [[-12, 24, fz - 4, 0.14], [14, 25, fz + 2, -0.18], [0, 31, fz - 2, 0.04]]) {
    const log = mesh(cyl(6.5, 7, 68, 12), wood, lx, ly, lz);
    log.rotation.set(0, rz, Math.PI / 2);
    g.add(log);
  }

  // Wreath above the mantel.
  const wreathPts = [];
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; wreathPts.push([Math.cos(a) * 26, 230 + Math.sin(a) * 26, fz + 30]); }
  g.add(mesh(wire(wreathPts, 5.5, 32, 8, true), pine), mesh(box(16, 10, 6, 1.5), berry, 0, 204, fz + 34));

  // Pine garland draped in 4 arcs and 4 stockings hanging along the mantel.
  for (let s = 0; s < 4; s++) {
    const x0 = -116 + s * 58, x1 = x0 + 58;
    const pts = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [x0 + (x1 - x0) * t, 146 - Math.sin(t * Math.PI) * 18, fz + 48]; });
    g.add(mesh(wire(pts, 3.6, 18, 8), pine));
  }
  for (let i = 0; i <= 4; i++) g.add(mesh(box(11, 7, 4, 1.5), berry, -116 + i * 58, 146, fz + 50));

  for (let i = 0; i < 4; i++) {
    const sx = -76 + i * 50.6, mat = i % 2 ? pine : berry;
    g.add(mesh(box(13, 24, 6, 2), mat, sx, 129, fz + 50), mesh(box(18, 11, 6.5, 2.5), mat, sx + 4, 115, fz + 50), mesh(box(15, 7, 8, 1.5), cream, sx, 142, fz + 50));
  }
}

function addTree(g, X, Z, night, floorY) {
  const tx = X - 125, tz = -Z + 125;
  const pine = paint('#1F5444', { rough: 0.72 }), snowCap = paint('#DCE9FA', { rough: 0.8 }), trunk = paint('#3E2219', { rough: 0.88 });
  const baubles = ['#FF4B5C', '#FFD24A', '#5CE8FF', '#56E39F', '#FF7AD9'].map((c) => paint(c, { rough: 0.18, coat: 0.85, glow: night ? 2.6 : 0.15 }));
  const star = paint('#FFD65A', { rough: 0.25, metal: 0.7, glow: night ? 4.5 : 0.6 });

  g.add(mesh(cyl(11, 15, 65, 14), trunk, tx, floorY + 32.5, tz));
  const tiers = [[-105, 95, 105], [-35, 85, 88], [30, 78, 72], [90, 72, 56], [146, 66, 40], [198, 66, 26]];
  tiers.forEach(([y0, h, r], ti) => {
    g.add(mesh(cyl(2, r, h, 18), pine, tx, y0 + h / 2, tz));
    g.add(mesh(cyl(1.5, r * 0.56, h * 0.42, 18), snowCap, tx, y0 + h * 0.79, tz));
    const n = 7 - ti;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ti * 0.85, br = r * 0.82;
      g.add(mesh(new THREE.SphereGeometry(4.2, 12, 8), baubles[(i + ti * 2) % baubles.length], tx + Math.cos(a) * br, y0 + h * 0.18, tz + Math.sin(a) * br));
    }
  });
  g.add(mesh(new THREE.OctahedronGeometry(11, 0), star, tx, 276, tz));
}

function addArmchair(g, X, Z, night, floorY) {
  const chair = new THREE.Group();
  const velvet = paint(night ? '#6A233A' : '#85314D', { rough: 0.88 }), wood = paint('#381E19', { rough: 0.7 }), throwMat = paint('#E8D6BA', { rough: 0.9 });
  chair.add(mesh(box(106, 44, 96, 8), velvet, 0, 38, 0), mesh(box(86, 22, 82, 7), velvet, 0, 68, 6));
  chair.add(mesh(box(106, 175, 28, 8), velvet, 0, 145, -36));
  for (const s of [-1, 1]) {
    chair.add(mesh(box(24, 58, 94, 8), velvet, s * 44, 72, 2), mesh(box(22, 92, 34, 7), velvet, s * 44, 172, -22));
    for (const sz of [-1, 1]) chair.add(mesh(cyl(5, 3.5, 22, 10), wood, s * 40, 11, sz * 36));
  }
  chair.add(mesh(box(28, 34, 56, 4), throwMat, 46, 82, 10));
  chair.position.set(-X + 150, floorY, -Z + 135);
  chair.rotation.y = 0.68;
  g.add(chair);
}

function room([hw, hd], night) {
  const g = new THREE.Group(), X = hw + 220, Z = hd + 185, floorY = -150;
  const wall = paint(night ? '#361E40' : '#5E4B72', { rough: 0.96 }), wainscot = paint(night ? '#1C3933' : '#325D52', { rough: 0.9 });
  const trim = paint('#3B1E1A', { rough: 0.75 }), clothEdge = paint(night ? '#5C101D' : '#7A1727', { rough: 0.9 });
  const gold = paint('#D4A040', { rough: 0.4, metal: 0.8 }), brass = paint('#E0B04C', { rough: 0.35, metal: 0.85 });

  // Room floor, walnut table frame, scalloped tablecloth valance and legs.
  g.add(mesh(box(X * 2 + 20, 10, Z * 2 + 20, 0.5), paint(night ? '#221326' : '#3A233A', { rough: 0.9 }), 0, floorY - 5, 0));
  g.add(mesh(box(hw * 2 - 14, 18, hd * 2 - 14, 1), trim, 0, -19, 0));
  g.add(mesh(box(hw * 2 - 1, 14, hd * 2 - 1, 0.5), clothEdge, 0, -17, 0), mesh(box(hw * 2 + 0.2, 2.2, hd * 2 + 0.2, 0.2), gold, 0, -23.5, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(cyl(14, 10, -floorY - 10, 14), trim, sx * (hw - 36), (floorY - 10) / 2, sz * (hd - 36)));

  // Four walls with pine wainscoting and vertical paneling.
  const wallH = 540, wallY = floorY + wallH / 2;
  for (const s of [-1, 1]) {
    g.add(mesh(box(X * 2, wallH, 10, 0.2), wall, 0, wallY, s * Z), mesh(box(10, wallH, Z * 2, 0.2), wall, s * X, wallY, 0));
    g.add(mesh(box(X * 2, 190, 14, 0.4), wainscot, 0, floorY + 95, s * Z), mesh(box(14, 190, Z * 2, 0.4), wainscot, s * X, floorY + 95, 0));
    g.add(mesh(box(X * 2, 10, 18, 0.6), trim, 0, 42, s * Z), mesh(box(18, 10, Z * 2, 0.6), trim, s * X, 42, 0));
    for (let i = -5; i <= 5; i++) g.add(mesh(box(14, wallH - 30, 2, 0.1), paint(night ? '#41264D' : '#6C5682', { rough: 1 }), i * 95, wallY, s * (Z - 6)));
  }

  // Window frame, sill and curtains on the left (-x) wall.
  const wz = -20, wy = 140;
  g.add(mesh(box(18, 10, 286, 1), trim, -X + 14, 30, wz), mesh(box(10, 224, 14, 1), trim, -X + 10, wy, wz - 135), mesh(box(10, 224, 14, 1), trim, -X + 10, wy, wz + 135), mesh(box(10, 14, 284, 1), trim, -X + 10, 247, wz));
  for (const cz of [wz - 154, wz + 154]) g.add(mesh(box(18, 280, 46, 5), clothEdge, -X + 14, wy - 10, cz));

  addFireplace(g, Z, night, floorY);
  addTree(g, X, Z, night, floorY);
  addArmchair(g, X, Z, night, floorY);

  // Tall poles at the table edges carrying the strings of fairy lights.
  for (const [px, pz, h] of poleSpecs(hw, hd)) {
    g.add(mesh(cyl(1.4, 1.8, h + 22, 10), trim, px, (h - 22) / 2, pz), mesh(new THREE.SphereGeometry(2.8, 12, 8), brass, px, h + 1, pz));
  }

  const out = bake(g);
  out.traverse((o) => { o.castShadow = false; });
  return out;
}

function poleSpecs(hw, hd) {
  return [
    [-hw - 7, -hd * 0.55, 86], [hw + 7, -hd * 0.55, 86],
    [-hw - 7, hd * 0.55, 86], [hw + 7, hd * 0.55, 86],
    [0, -hd - 7, 92], [0, hd + 7, 92],
  ];
}

function fire([, hd], night) {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
  const p = uv();
  const arch = float(1).sub(abs(p.x.sub(0.5)).mul(2).pow(1.6)).mul(smoothstep(1, 0.14, p.y)).mul(smoothstep(0, 0.1, p.y));
  const n1 = grain(vec2(p.x.mul(1.8), p.y.mul(1.2).sub(time.mul(0.85)))).r;
  const n2 = grain(vec2(p.x.mul(3.4).add(0.3), p.y.mul(2.1).sub(time.mul(1.35)))).g;
  const heat = arch.mul(n1.mul(0.7).add(n2.mul(0.45)).add(0.35)).sub(p.y.mul(0.34));
  const body = smoothstep(0.16, 0.42, heat), core = smoothstep(0.46, 0.72, heat);
  m.colorNode = mix(color('#FF4512').mul(night ? 1.9 : 1.0), color('#FFE07A').mul(night ? 3.2 : 1.6), core).mul(body);

  // Two crossed flame planes merged into one mesh for volume from any angle.
  const pos = [], uvs = [], idx = [], w = 52, h = 104;
  for (let k = 0; k < 2; k++) {
    const a = k * 0.65 - 0.325, cx = Math.cos(a) * w, cz = Math.sin(a) * w, b = k * 4;
    pos.push(-cx, -h / 2, -cz, cx, -h / 2, cz, cx, h / 2, cz, -cx, h / 2, -cz);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  const f = new THREE.Mesh(g, m);
  f.position.set(0, 74, -hd - 149);
  f.renderOrder = 2;
  return f;
}

function windowPane([hw, hd], night) {
  const m = new THREE.MeshBasicNodeMaterial({ fog: false }), p = uv();
  const bars = max(smoothstep(0.016, 0.01, abs(p.x.sub(0.5))), smoothstep(0.016, 0.01, abs(p.y.sub(0.5)))).max(step(0.47, max(abs(p.x.sub(0.5)), abs(p.y.sub(0.5)))));
  const f1 = smoothstep(0.955, 0.992, grain(vec2(p.x.mul(1.9).add(sin(time.mul(0.55).add(p.y.mul(4))).mul(0.05)), p.y.mul(1.4).add(time.mul(0.22)))).a);
  const f2 = smoothstep(0.968, 0.996, grain(vec2(p.x.mul(3.2).sub(time.mul(0.03)), p.y.mul(2.5).add(time.mul(0.14)))).a);
  const snowfall = f1.mul(0.9).add(f2.mul(0.6)).clamp(0, 1);
  const horizon = smoothstep(0.15, 0.13, p.y.sub(sin(p.x.mul(22)).mul(0.025).add(sin(p.x.mul(51)).mul(0.015))));
  const moon = length(p.sub(vec2(0.72, 0.74)).mul(vec2(1.3, 1)));
  const nightSky = mix(color('#101B46'), color('#2F4684'), p.y.oneMinus()).add(color('#EBF4FF').mul(smoothstep(0.08, 0.072, moon).mul(3.2).add(smoothstep(0.35, 0.05, moon).mul(0.3))));
  const dawnSky = mix(color('#FFD8C2'), color('#84B6E8'), smoothstep(0.05, 0.85, p.y)).mul(1.35).add(grain(p.mul(vec2(0.6, 1.1))).r.mul(0.25));
  let view = mix(night ? nightSky : dawnSky, color(night ? '#0A1328' : '#2B4A58'), horizon);
  view = mix(view, color('#FFFFFF').mul(night ? 1.6 : 1.3), snowfall.mul(0.85));
  m.colorNode = mix(view, color(night ? '#4E3958' : '#D8C8CE'), bars);
  const w = new THREE.Mesh(new THREE.PlaneGeometry(260, 210), m);
  w.position.set(-hw - 210, 140, -20);
  w.rotation.y = Math.PI / 2;
  return w;
}

function lightPools(list) {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.colorNode = attribute('tint', 'vec3').mul(smoothstep(0.5, 0, length(uv().sub(0.5))).pow(2));
  const pos = [], uvs = [], tints = [], idx = [], c = new THREE.Color();
  list.forEach(([x, z, r, hex, strength], i) => {
    c.set(hex).multiplyScalar(strength);
    const b = i * 4;
    pos.push(x - r, 0.09, z - r, x + r, 0.09, z - r, x + r, 0.09, z + r, x - r, 0.09, z + r);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (let k = 0; k < 4; k++) tints.push(c.r, c.g, c.b);
    idx.push(b, b + 3, b + 2, b, b + 2, b + 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('tint', new THREE.Float32BufferAttribute(tints, 3));
  g.setIndex(idx);
  const meshOut = new THREE.Mesh(g, m);
  meshOut.renderOrder = 1;
  return meshOut;
}

function fairyLights([hw, hd], night) {
  const poles = poleSpecs(hw, hd), Z = hd + 185, X = hw + 220;
  const pts = [], tints = night ? ['#FFD27A', '#FF7A88', '#74F0C4', '#8FD4FF', '#FFB45E'] : ['#E6CFA8', '#C86A74', '#6DA892', '#8AB0CC'];
  const link = (a, b, count, sag) => {
    for (let i = 1; i < count; i++) {
      const t = i / count;
      pts.push([a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t - Math.sin(t * Math.PI) * sag, a[1] + (b[1] - a[1]) * t, tints[pts.length % tints.length]]);
    }
  };
  for (const [i, j, n, s] of [[0, 1, 28, 22], [2, 3, 28, 22], [0, 2, 18, 16], [1, 3, 18, 16], [0, 4, 16, 14], [4, 1, 16, 14], [2, 5, 16, 14], [5, 3, 16, 14]]) link(poles[i], poles[j], n, s);

  // Mantel garland lights.
  for (let s = 0; s < 4; s++) {
    const x0 = -116 + s * 58, x1 = x0 + 58;
    for (let i = 0; i < 7; i++) {
      const t = (i + 0.5) / 7;
      pts.push([x0 + (x1 - x0) * t, 145 - Math.sin(t * Math.PI) * 18, -Z + 88, tints[(s * 7 + i) % tints.length]]);
    }
  }
  if (night) {
    const tx = X - 125, tz = -Z + 125;
    for (let i = 0; i < 36; i++) {
      const t = i / 36, a = i * 1.45, y = -80 + t * 320, r = 96 * (1 - t * 0.78);
      pts.push([tx + Math.cos(a) * r, y, tz + Math.sin(a) * r, tints[i % tints.length]]);
    }
  }
  return dots(pts, 1.15, night ? 4.2 : 0.7);
}

export function dress({ scene, map, track, night }) {
  const from = night ? [-0.52, 0.74, -0.42] : [-0.65, 0.58, -0.48], [hw, hd] = map.size;
  const sun = light(scene, night
    ? { tint: '#B8CCFF', power: 3.1, from, sky: '#606BBF', ground: '#7D3B4D', soft: 1.5, air: '#261C38', near: 340, far: 1350, behind: '#1B132B', mirror: { sky: '#6878C8', ground: '#6A2E3E', glow: '#FF9E54' } }
    : { tint: '#DCEBFF', power: 5.2, from, sky: '#9EC5F2', ground: '#8C6274', soft: 1.7, air: '#B6CCE8', near: 360, far: 1450, behind: '#9CB8DE', mirror: { sky: '#CBE3FF', ground: '#855A6C', glow: '#FFE4CC' } });

  scene.add(
    floor(map.size, snow(map.size, night), 10, night ? '#5C101D' : '#7C1828'),
    room(map.size, night),
    fire(map.size, night),
    windowPane(map.size, night),
    fairyLights(map.size, night),
  );

  const lamps = [{ x: 0, y: 72, z: -hd - 145, color: '#FF7D3A', power: night ? 3.5 : 0.7, reach: 460 }];
  const pools = [[0, -hd + 10, 140, '#FF8038', night ? 0.24 : 0.04]];
  for (const [name, args, x, z, turn = 0, , y = 0] of map.placed(track)) {
    if (name === 'winter.candle') {
      const h = args[0] ?? 40;
      lamps.push({ x, y: y + h + 4, z, color: '#FFB462', power: night ? 2.2 : 0.4, reach: 70 });
      if (night) pools.push([x, z, 56, '#FFB462', 0.26]);
    } else if (name === 'winter.gingerHouse') {
      const c = Math.cos(turn), s = Math.sin(turn);
      for (const side of [-1, 1]) {
        const wx = x + side * 17 * c, wz = z - side * 17 * s;
        lamps.push({ x: wx, y: y + 10, z: wz, color: '#FFBF6B', power: night ? 1.5 : 0.3, reach: 34 });
        if (night) pools.push([wx, wz, 28, '#FFBF6B', 0.2]);
      }
    }
  }
  scene.add(lightPools(pools));

  if (night) {
    scene.add(drift(280, { area: [hw * 2, 70, hd * 2], low: 1, rise: -9, solid: true, tint: '#FFFFFF', bright: 1, size: [0.22, 0.5], sway: 7, twinkle: 0.2 }));
  } else {
    scene.add(
      beams([[-hw * 0.4, -20, 120], [-hw * 0.2, 60, 100], [0, -70, 110]], from, { tint: '#E6F2FF', strength: 0.06, length: 360 }),
      drift(220, { area: [hw * 2, 70, hd * 2], low: 1, rise: -7, solid: true, tint: '#FFFFFF', bright: 1, size: [0.18, 0.42], sway: 6, twinkle: 0.25 }),
    );
  }

  return {
    sun, lamps,
    road: night
      ? { wet: 0.9, base: '#8593B4', shoulder: '#A7B4D0', line: '#FFF6E4', curbs: ['#FFF6E4', '#D63248'], side: '#EAF2FF', post: '#E0B04C', rails: ['#D63248', '#FFF6E4'], ink: '#241830', glow: 0.32, railGlow: 0.22, rough: 0.55, bank: true }
      : { wet: 0.7, base: '#8FA2C0', shoulder: '#B0C0D8', line: '#FFF6E4', curbs: ['#FFF6E4', '#D63248'], side: '#EAF2FF', post: '#E0B04C', rails: ['#D63248', '#FFF6E4'], ink: '#241830', glow: 0, railGlow: 0, rough: 0.55, bank: true },
  };
}
