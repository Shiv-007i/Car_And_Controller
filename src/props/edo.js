// Edo castle town architecture and garden props, made in code.
import * as THREE from 'three/webgpu';
import { box, cyl, lathe, mesh, paint, slab, taper, wire } from '../shapes.js';

const ball = (r, n = 14) => new THREE.SphereGeometry(r, n, Math.max(6, n >> 1));
const block = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const random = (seed) => {
  let s = Math.max(1, Math.floor(seed * 9973) % 2147483647);
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

// Harmonious saturated Edo palette
const PAL = {
  stoneA: '#6c7480',
  stoneB: '#5c6470',
  stoneC: '#7b8390',
  darkRockA: '#444a53',
  darkRockB: '#363b42',
  plaster: '#f4efe6',
  cream: '#f2e5cb',
  timber: '#342823',
  woodDeck: '#8c5733',
  red: '#d93424',
  darkRed: '#b42518',
  roof: '#1b4a52',
  roofLit: '#255d66',
  pagodaRoof: '#1d404b',
  gold: '#ebb234',
  ink: '#1f2329',
  mossA: '#4a8c42',
  mossB: '#3a7538',
  pineA: '#2d6833',
  pineB: '#3c7e3d',
  pineC: '#4d9344',
  bark: '#5c3b28',
};

/**
 * Compute roof surface position for a sweeping Japanese roof with concave slope and upturned corners.
 * nx, nz in [-1, 1], u in [0, 1] from eaves to ridge.
 */
function roofPoint(nx, nz, u, botW, botD, topW, topD, h, eaveThick, lift, flare) {
  const w = botW + (topW - botW) * u;
  const d = botD + (topD - botD) * u;
  const corner = Math.pow(Math.abs(nx) * Math.abs(nz), 1.4);
  const spread = 1 + flare * corner * (1 - u);
  const x = nx * (w * 0.5) * spread;
  const z = nz * (d * 0.5) * spread;
  const y = eaveThick + (h - eaveThick) * Math.pow(u, 1.45) + lift * corner * Math.pow(1 - u, 1.6);
  return [x, y, z];
}

/**
 * Build a sweeping Japanese hipped roof with concave slope, upturned corners, hip ribs, and optional gold corner caps.
 */
function makeSweptRoof({
  botW, botD, topW, topD, h,
  eaveThick = 0.48, lift = 1.6, flare = 0.08,
  roofColor = PAL.roof, ribColor = PAL.roofLit,
  segsX = 8, segsZ = 8, goldTips = true, ribCount = 0,
}) {
  const g = new THREE.Group();
  const geo = new THREE.BoxGeometry(1, 1, 1, segsX, 5, segsZ);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) * 2;
    const t = pos.getY(i) + 0.5;
    const nz = pos.getZ(i) * 2;
    const r = Math.max(Math.abs(nx), Math.abs(nz));

    if (t <= 0.001) {
      const [x, , z] = roofPoint(nx, nz, 0, botW, botD, topW, topD, h, eaveThick, lift, flare);
      const corner = Math.pow(Math.abs(nx) * Math.abs(nz), 1.4);
      const yRim = lift * corner;
      const yInner = r < 0.999 ? 0.68 * h * Math.pow(1 - r, 1.65) : 0;
      pos.setXYZ(i, x, yRim + yInner, z);
    } else {
      const u = Math.max(0, (t - 0.2) / 0.8);
      const [x, y, z] = roofPoint(nx, nz, u, botW, botD, topW, topD, h, eaveThick, lift, flare);
      pos.setXYZ(i, x, y, z);
    }
  }
  geo.computeVertexNormals();
  g.add(mesh(geo, paint(roofColor, { rough: 0.45, coat: 0.25 })));

  const ribMat = paint(ribColor, { rough: 0.42, coat: 0.25 });
  const goldMat = paint(PAL.gold, { rough: 0.28, metal: 0.85 });

  // Diagonal hip ridges hugging the swept corners
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pts = [];
      for (let k = 0; k <= 5; k++) {
        const u = k / 5;
        const [x, y, z] = roofPoint(sx, sz, u, botW, botD, topW, topD, h, eaveThick, lift, flare);
        pts.push([x, y + 0.14, z]);
      }
      g.add(mesh(wire(pts, 0.22, 5, 5), ribMat));
      if (goldTips) {
        const [tx, ty, tz] = pts[0];
        const tip = mesh(block(0.56, 0.48, 0.56), goldMat, tx, ty + 0.08, tz);
        tip.rotation.y = Math.atan2(sx, sz);
        g.add(tip);
      }
    }
  }

  // Optional tiled roof ribs along the front/back slopes for strong visual rhythm
  if (ribCount > 0) {
    for (const sz of [-1, 1]) {
      for (let k = 1; k < ribCount; k++) {
        const nx = -1 + (2 * k) / ribCount;
        const [x0, y0, z0] = roofPoint(nx, sz, 0.02, botW, botD, topW, topD, h, eaveThick, lift, flare);
        const [x1, y1, z1] = roofPoint(nx, sz, 0.98, botW, botD, topW, topD, h, eaveThick, lift, flare);
        const dx = x1 - x0;
        const dy = y1 - y0;
        const dz = z1 - z0;
        const len = Math.hypot(dx, dy, dz);
        const rib = mesh(block(0.18, 0.18, len), ribMat, (x0 + x1) * 0.5, (y0 + y1) * 0.5 + 0.06, (z0 + z1) * 0.5);
        rib.lookAt(x1, y1 + 0.06, z1);
        g.add(rib);
      }
    }
  }

  return g;
}

/** Build a centered extruded slab along z. */
function centeredSlab(outline, depth, bevel = 0) {
  const g = slab(outline, depth, bevel);
  g.translate(0, 0, -depth * 0.5);
  return g;
}

/** Add a decorative triangular chidori-hafu gable with gold trim. */
function makeChidoriGable(w, h, depth, roofColor = PAL.roof) {
  const g = new THREE.Group();
  const plasterMat = paint(PAL.plaster, { rough: 0.55 });
  const roofMat = paint(roofColor, { rough: 0.45, coat: 0.25 });
  const goldMat = paint(PAL.gold, { rough: 0.28, metal: 0.85 });

  g.add(mesh(centeredSlab([[-w * 0.46, 0], [w * 0.46, 0], [0, h]], depth), plasterMat, 0, 0, -depth * 0.5));

  const slopeLen = Math.hypot(w * 0.56, h + 0.25);
  const angle = Math.atan2(h + 0.25, w * 0.56);
  for (const s of [-1, 1]) {
    const wing = mesh(block(slopeLen, 0.36, depth + 0.7), roofMat, s * w * 0.28, h * 0.5 + 0.18, -depth * 0.5 + 0.18);
    wing.rotation.z = -s * angle;
    g.add(wing);

    const trim = mesh(block(slopeLen * 0.96, 0.22, 0.24), goldMat, s * w * 0.27, h * 0.5 + 0.02, 0.35);
    trim.rotation.z = -s * angle;
    g.add(trim);
  }
  // Gold crest medallion & pendant at gable peak
  g.add(mesh(cyl(0.45, 0.45, 0.3, 12), goldMat, 0, h + 0.1, 0.35).rotateX(Math.PI / 2));
  g.add(mesh(box(0.45, 0.9, 0.24, 0.08), goldMat, 0, h - 0.55, 0.32));
  return g;
}

/** Add a bowed cusped kara-hafu gable with gold trim. */
function makeKaraGable(w, h, depth, roofColor = PAL.roof) {
  const g = new THREE.Group();
  const plasterMat = paint(PAL.plaster, { rough: 0.55 });
  const roofMat = paint(roofColor, { rough: 0.45, coat: 0.25 });
  const goldMat = paint(PAL.gold, { rough: 0.28, metal: 0.85 });

  const innerPts = [];
  const outerPts = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = (t - 0.5) * w;
    const arch = Math.pow(Math.sin(t * Math.PI), 1.35) * h;
    innerPts.push([x * 0.92, arch * 0.92]);
    outerPts.push([x, arch]);
  }
  const innerOutline = [...innerPts, [w * 0.46, 0], [-w * 0.46, 0]];
  g.add(mesh(centeredSlab(innerOutline, depth), plasterMat, 0, 0, -depth * 0.5));

  const shellPts = [...outerPts];
  for (let i = steps; i >= 0; i--) {
    const [ox, oy] = outerPts[i];
    shellPts.push([ox * 0.94, Math.max(0, oy - 0.48)]);
  }
  g.add(mesh(centeredSlab(shellPts, depth + 0.7), roofMat, 0, 0.1, -depth * 0.5 + 0.15));

  const wirePts = outerPts.map(([ox, oy]) => [ox * 0.98, oy - 0.05, 0.36]);
  g.add(mesh(wire(wirePts, 0.16, 16, 6), goldMat));
  g.add(mesh(box(0.5, 0.8, 0.25, 0.08), goldMat, 0, h - 0.45, 0.36));
  return g;
}

/** Add a golden shachihoko (tiger-headed carp) ornament facing dirX (-1 or +1). */
function makeShachihoko(dirX = 1, scale = 1) {
  const g = new THREE.Group();
  const goldMat = paint(PAL.gold, { rough: 0.25, metal: 0.88 });

  // Segmented curving carp body
  const spine = [
    [0.55, 0.55, 0.65],
    [0.1, 0.45, 0.56],
    [-0.35, 0.85, 0.48],
    [-0.52, 1.55, 0.4],
    [-0.32, 2.35, 0.32],
    [-0.02, 3.0, 0.24],
  ];
  for (const [x, y, r] of spine) {
    g.add(mesh(ball(r, 12), goldMat, x, y, 0));
  }
  // Dorsal spines
  for (let i = 1; i < 5; i++) {
    const [x, y] = spine[i];
    const fin = mesh(box(0.5, 0.26, 0.14, 0.04), goldMat, x - 0.38, y + 0.1, 0);
    fin.rotation.z = 0.4;
    g.add(fin);
  }
  // Head snout & ear fins
  g.add(mesh(box(0.7, 0.62, 0.72, 0.14), goldMat, 0.95, 0.48, 0));
  for (const sz of [-1, 1]) {
    const crest = mesh(box(0.32, 0.55, 0.14, 0.05), goldMat, 0.68, 0.98, sz * 0.32);
    crest.rotation.z = 0.45;
    g.add(crest);
  }
  // Broad upturned split tail fin
  for (const sz of [-1, 1]) {
    const lobe = mesh(box(0.95, 1.05, 0.18, 0.05), goldMat, 0.15, 3.45, sz * 0.22);
    lobe.rotation.set(sz * 0.28, 0, -0.35);
    g.add(lobe);
  }
  g.scale.set(dirX * scale, scale, scale);
  return g;
}

/** Add visible courses of stone blocks and corner quoins onto a tapered/curved stone base. */
function addStoneCourses(g, { botW, botD, topW, topD, h, curvePow = 1.65, rows = 6, seed = 1, skipXGap = 0 }) {
  const rng = random(seed);
  const mats = [
    paint(PAL.stoneA, { rough: 0.88 }),
    paint(PAL.stoneB, { rough: 0.9 }),
    paint(PAL.stoneC, { rough: 0.86 }),
  ];

  const evalSize = (t) => {
    const s = 1 - Math.pow(1 - t, curvePow);
    return [botW + (topW - botW) * s, botD + (topD - botD) * s];
  };

  const rowH = h / rows;
  for (let row = 0; row < rows; row++) {
    const t = (row + 0.5) / rows;
    const y = t * h;
    const [w, d] = evalSize(t);
    const [wNext] = evalSize(Math.min(1, (row + 1) / rows));
    const [wPrev] = evalSize(Math.max(0, row / rows));
    const slopeTilt = Math.atan2((wPrev - wNext) * 0.5, rowH);

    // Front & back faces
    const colsX = Math.max(2, Math.round(w / 6.2));
    const stepX = (w - 2.2) / colsX;
    for (const sz of [-1, 1]) {
      for (let c = 0; c < colsX; c++) {
        const x = -w * 0.5 + 1.1 + (c + 0.5 + (row % 2 ? 0.14 : -0.14)) * stepX;
        if (skipXGap > 0 && Math.abs(x) < skipXGap) continue;
        const bw = stepX * (0.78 + rng() * 0.16);
        const bh = rowH * (0.76 + rng() * 0.14);
        const bd = 0.65 + rng() * 0.4;
        const m = mesh(block(bw, bh, bd), mats[(row + c) % 3], x, y, sz * (d * 0.5 - 0.12));
        m.rotation.x = -sz * slopeTilt * 0.85;
        g.add(m);
      }
    }

    // Left & right faces
    const colsZ = Math.max(2, Math.round(d / 6.2));
    const stepZ = (d - 2.2) / colsZ;
    for (const sx of [-1, 1]) {
      for (let c = 0; c < colsZ; c++) {
        const z = -d * 0.5 + 1.1 + (c + 0.5 + (row % 2 ? -0.14 : 0.14)) * stepZ;
        const bd = stepZ * (0.78 + rng() * 0.16);
        const bh = rowH * (0.76 + rng() * 0.14);
        const bw = 0.65 + rng() * 0.4;
        const m = mesh(block(bw, bh, bd), mats[(row + c + 1) % 3], sx * (w * 0.5 - 0.12), y, z);
        m.rotation.z = sx * slopeTilt * 0.85;
        g.add(m);
      }
    }

    // Alternating long/short corner quoins
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const longX = row % 2 === 0;
        const qw = longX ? 2.5 : 1.5;
        const qd = longX ? 1.5 : 2.5;
        const qm = mesh(
          block(qw, rowH * 0.88, qd),
          mats[row % 3],
          sx * (w * 0.5 - qw * 0.36),
          y,
          sz * (d * 0.5 - qd * 0.36),
        );
        qm.rotation.set(-sz * slopeTilt * 0.7, 0, sx * slopeTilt * 0.7);
        g.add(qm);
      }
    }
  }
}

/** Add timber-framed white plaster storey with dark grilled lattice windows. */
function addCastleStorey(g, y0, w, h, d, winColsX = 5, winColsZ = 4) {
  const plasterMat = paint(PAL.plaster, { rough: 0.55 });
  const timberMat = paint(PAL.timber, { rough: 0.65 });
  const inkMat = paint(PAL.ink, { rough: 0.75 });
  const goldMat = paint(PAL.gold, { rough: 0.3, metal: 0.85 });

  g.add(mesh(block(w, h, d), plasterMat, 0, y0 + h * 0.5, 0));

  // Corner posts & horizontal lintels
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(mesh(block(0.55, h, 0.55), timberMat, sx * (w * 0.5 - 0.15), y0 + h * 0.5, sz * (d * 0.5 - 0.15)));
    }
  }
  for (const ry of [0.22, 0.82]) {
    g.add(mesh(block(w + 0.3, 0.32, d + 0.3), timberMat, 0, y0 + h * ry, 0));
  }

  // Grilled windows on front/back and sides
  const addRow = (count, span, isZFace) => {
    const winW = Math.min(2.2, (span - 3) / Math.max(1, count * 1.45));
    const winH = h * 0.44;
    const wy = y0 + h * 0.52;
    for (const side of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) * 0.5) * ((span - 3.6) / Math.max(1, count - 0.5));
        const px = isZFace ? offset : side * (w * 0.5 + 0.04);
        const pz = isZFace ? side * (d * 0.5 + 0.04) : offset;
        const pane = mesh(
          block(isZFace ? winW : 0.22, winH, isZFace ? 0.22 : winW),
          inkMat,
          px, wy, pz,
        );
        const frame = mesh(
          block(isZFace ? winW + 0.36 : 0.18, winH + 0.32, isZFace ? 0.18 : winW + 0.36),
          timberMat,
          px - (isZFace ? 0 : side * 0.04), wy, pz - (isZFace ? side * 0.04 : 0),
        );
        g.add(frame, pane);
        // Vertical lattice bar
        g.add(mesh(
          block(isZFace ? 0.14 : 0.28, winH, isZFace ? 0.28 : 0.14),
          goldMat,
          px, wy, pz,
        ));
      }
    }
  };

  addRow(winColsX, w, true);
  addRow(winColsZ, d, false);
}

/**
 * Japanese castle keep (tenshu) on a curved grey stone base with four white storeys,
 * sweeping dark teal tiled roofs, gables, gold trim, and two golden fish on the ridge.
 * Real size: ~60 wide (x), ~78 high (y), ~55 deep (z).
 */
export function castle(size = 1) {
  const g = new THREE.Group();
  const stoneMat = paint(PAL.stoneB, { rough: 0.9 });
  const timberMat = paint(PAL.timber, { rough: 0.65 });
  const redMat = paint(PAL.red, { rough: 0.32, coat: 0.65 });
  const roofMat = paint(PAL.roof, { rough: 0.45, coat: 0.25 });
  const goldMat = paint(PAL.gold, { rough: 0.28, metal: 0.85 });

  // 1. Curved grey stone base (ishigaki), y = 0..18
  const baseH = 18;
  const baseBotW = 50, baseBotD = 46;
  const baseTopW = 40, baseTopD = 36;
  const baseGeo = new THREE.BoxGeometry(1, 1, 1, 6, 6, 6);
  const bPos = baseGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const t = bPos.getY(i) + 0.5;
    const s = 1 - Math.pow(1 - t, 1.65);
    const w = baseBotW + (baseTopW - baseBotW) * s;
    const d = baseBotD + (baseTopD - baseBotD) * s;
    bPos.setXYZ(i, bPos.getX(i) * w, t * baseH, bPos.getZ(i) * d);
  }
  baseGeo.computeVertexNormals();
  g.add(mesh(baseGeo, stoneMat));
  addStoneCourses(g, { botW: baseBotW, botD: baseBotD, topW: baseTopW, topD: baseTopD, h: baseH, rows: 6, seed: 7 });

  // Stone rim coping at y = 18
  g.add(mesh(box(41.2, 1.0, 37.2, 0.2), paint(PAL.stoneC, { rough: 0.85 }), 0, 18.0, 0));

  // 2. Four white storeys that get smaller + sweeping dark teal roofs
  // Storey 1: y = 18..29
  addCastleStorey(g, 18.2, 37, 10.8, 33, 6, 5);
  const r1 = makeSweptRoof({
    botW: 54.5, botD: 49.5, topW: 31, topD: 27, h: 7.5, lift: 2.3, flare: 0.095, ribCount: 11,
  });
  r1.position.y = 27.5;
  g.add(r1);
  // Front & back gables on Roof 1
  const kara1 = makeKaraGable(16, 4.8, 7.6);
  kara1.position.set(0, 28.2, 24.1);
  g.add(kara1);
  for (const sz of [-1, 1]) {
    const chidori1 = makeChidoriGable(14, 4.8, 7.0);
    chidori1.position.set(0, 30.6, sz * 20.6);
    if (sz < 0) chidori1.rotation.y = Math.PI;
    g.add(chidori1);
  }

  // Storey 2: y = 34..43.5
  addCastleStorey(g, 33.8, 30, 9.5, 26, 5, 4);
  const r2 = makeSweptRoof({
    botW: 45, botD: 40, topW: 24, topD: 20, h: 6.5, lift: 2.0, flare: 0.09, ribCount: 9,
  });
  r2.position.y = 41.8;
  g.add(r2);
  for (const sx of [-1, 1]) {
    const chidori2 = makeChidoriGable(12, 4.4, 6.5);
    chidori2.position.set(sx * 18.2, 44.5, 0);
    chidori2.rotation.y = sx * Math.PI * 0.5;
    g.add(chidori2);
  }

  // Storey 3: y = 47..56
  addCastleStorey(g, 47.0, 23, 8.8, 19, 4, 3);
  const r3 = makeSweptRoof({
    botW: 35, botD: 30, topW: 17, topD: 13.5, h: 5.8, lift: 1.8, flare: 0.085, ribCount: 7,
  });
  r3.position.y = 54.4;
  g.add(r3);
  for (const sz of [-1, 1]) {
    const chidori3 = makeChidoriGable(9.5, 3.8, 5.5);
    chidori3.position.set(0, 56.6, sz * 12.0);
    if (sz < 0) chidori3.rotation.y = Math.PI;
    g.add(chidori3);
  }

  // Storey 4 (top watchtower with wrap-around red/timber balcony): y = 59..68
  addCastleStorey(g, 58.8, 16, 8.4, 12.5, 3, 2);
  // Balcony deck & railing around storey 4
  g.add(mesh(box(19.6, 0.7, 16.0, 0.12), timberMat, 0, 59.3, 0));
  for (const sz of [-1, 1]) {
    g.add(mesh(block(19.4, 0.22, 0.22), redMat, 0, 61.1, sz * 7.8));
    g.add(mesh(block(19.4, 0.18, 0.18), timberMat, 0, 60.4, sz * 7.8));
    for (let i = -3; i <= 3; i++) {
      g.add(mesh(block(0.24, 1.5, 0.24), redMat, i * 3.1, 60.35, sz * 7.8));
    }
  }
  for (const sx of [-1, 1]) {
    g.add(mesh(block(0.22, 0.22, 15.8), redMat, sx * 9.6, 61.1, 0));
    g.add(mesh(block(0.18, 0.18, 15.8), timberMat, sx * 9.6, 60.4, 0));
    for (let i = -2; i <= 2; i++) {
      g.add(mesh(block(0.24, 1.5, 0.24), redMat, sx * 9.6, 60.35, i * 3.7));
    }
  }

  // Top roof (y = 66..73.4) + main ridge + two golden shachihoko (up to ~78 high)
  const r4 = makeSweptRoof({
    botW: 26, botD: 21.5, topW: 11.5, topD: 2.2, h: 7.4, lift: 1.9, flare: 0.09, ribCount: 6,
  });
  r4.position.y = 66.0;
  g.add(r4);

  // Main ridge beam (omune) & gold trim end caps
  g.add(mesh(box(12.2, 1.15, 1.55, 0.18), roofMat, 0, 73.6, 0));
  g.add(mesh(box(12.5, 0.35, 1.7, 0.1), goldMat, 0, 73.1, 0));
  for (const sx of [-1, 1]) {
    g.add(mesh(box(0.55, 1.5, 2.0, 0.12), goldMat, sx * 6.0, 73.85, 0));
    const fish = makeShachihoko(sx, 1.08);
    fish.position.set(sx * 4.5, 74.1, 0);
    g.add(fish);
  }

  g.scale.setScalar(size);
  return g;
}

/**
 * Five-storey Japanese pagoda with red posts and railings, cream walls,
 * dark roofs with upturned corners, and a tall golden spire with nine rings.
 * Real size: ~30 wide (x), ~74 high (y), ~30 deep (z).
 */
export function pagoda() {
  const g = new THREE.Group();
  const stoneMat = paint(PAL.stoneA, { rough: 0.88 });
  const redMat = paint(PAL.red, { rough: 0.3, coat: 0.7 });
  const darkRedMat = paint(PAL.darkRed, { rough: 0.38, coat: 0.5 });
  const creamMat = paint(PAL.cream, { rough: 0.55 });
  const inkMat = paint(PAL.ink, { rough: 0.75 });
  const goldMat = paint(PAL.gold, { rough: 0.28, metal: 0.88 });

  // Stone podium & front stairs, y = 0..4.5
  g.add(mesh(box(22, 2.2, 22, 0.25), stoneMat, 0, 1.1, 0));
  g.add(mesh(box(19, 2.3, 19, 0.22), paint(PAL.stoneC, { rough: 0.85 }), 0, 3.35, 0));
  for (let i = 0; i < 5; i++) {
    const stepW = 6.4;
    const stepH = 0.9;
    g.add(mesh(box(stepW, stepH, 1.1, 0.08), stoneMat, 0, i * stepH + stepH * 0.5, 11.4 - i * 0.7));
  }

  // Five storeys stacked from y = 4.5 to y = 52.5
  const storeys = [
    { y0: 4.5, wallW: 13.4, wallH: 7.4, roofW: 27.6, roofTop: 13.5, roofH: 5.8, lift: 2.0 },
    { y0: 15.8, wallW: 11.8, wallH: 6.4, roofW: 24.4, roofTop: 11.8, roofH: 5.4, lift: 1.85 },
    { y0: 25.4, wallW: 10.4, wallH: 5.8, roofW: 21.6, roofTop: 10.2, roofH: 5.0, lift: 1.7 },
    { y0: 34.2, wallW: 9.0, wallH: 5.3, roofW: 18.8, roofTop: 8.6, roofH: 4.6, lift: 1.55 },
    { y0: 42.2, wallW: 7.8, wallH: 5.0, roofW: 16.4, roofTop: 2.6, roofH: 6.2, lift: 1.6 },
  ];

  for (let idx = 0; idx < storeys.length; idx++) {
    const st = storeys[idx];
    const { y0, wallW, wallH, roofW, roofTop, roofH, lift } = st;
    const railW = wallW + 2.6;

    // Veranda deck & red perimeter railing
    g.add(mesh(block(railW + 0.5, 0.55, railW + 0.5), darkRedMat, 0, y0 + 0.27, 0));
    const railR = railW * 0.5;
    for (const side of [-1, 1]) {
      // Skip front gap on ground floor stairs
      const skipCenter = idx === 0 && side === 1;
      if (skipCenter) {
        for (const sx of [-1, 1]) {
          g.add(mesh(block(railW * 0.28, 0.22, 0.22), redMat, sx * (railR - railW * 0.14), y0 + 1.65, railR));
          g.add(mesh(block(railW * 0.28, 0.16, 0.16), darkRedMat, sx * (railR - railW * 0.14), y0 + 1.05, railR));
        }
      } else {
        g.add(mesh(block(railW, 0.22, 0.22), redMat, 0, y0 + 1.65, side * railR));
        g.add(mesh(block(railW, 0.16, 0.16), darkRedMat, 0, y0 + 1.05, side * railR));
      }
      g.add(mesh(block(0.22, 0.22, railW), redMat, side * railR, y0 + 1.65, 0));
      g.add(mesh(block(0.16, 0.16, railW), darkRedMat, side * railR, y0 + 1.05, 0));
    }
    for (const sx of [-1, 0, 1]) {
      for (const sz of [-1, 0, 1]) {
        if (sx === 0 && sz === 0) continue;
        if (idx === 0 && sz === 1 && sx === 0) continue;
        const post = mesh(block(0.28, 1.35, 0.28), redMat, sx * railR, y0 + 1.15, sz * railR);
        g.add(post);
        if (sx !== 0 && sz !== 0) {
          g.add(mesh(ball(0.2, 12), goldMat, sx * railR, y0 + 1.9, sz * railR));
        }
      }
    }

    // Cream plaster walls
    g.add(mesh(block(wallW, wallH, wallW), creamMat, 0, y0 + wallH * 0.5, 0));

    // Red structural pillars (4 corners + 2 bay dividers per face) & dark central panels
    const half = wallW * 0.5;
    for (const sx of [-1, -0.34, 0.34, 1]) {
      for (const sz of [-1, 1]) {
        g.add(mesh(cyl(0.26, 0.28, wallH, 12), redMat, sx * half, y0 + wallH * 0.5, sz * half));
      }
    }
    for (const sz of [-0.34, 0.34]) {
      for (const sx of [-1, 1]) {
        g.add(mesh(cyl(0.26, 0.28, wallH, 12), redMat, sx * half, y0 + wallH * 0.5, sz * half));
      }
    }
    // Red upper tie beam & bracket cornice
    g.add(mesh(block(wallW + 0.8, 0.48, wallW + 0.8), redMat, 0, y0 + wallH - 0.5, 0));
    g.add(mesh(block(wallW + 1.6, 0.5, wallW + 1.6), darkRedMat, 0, y0 + wallH - 0.05, 0));

    // Dark doors/lattice panels centered on each face
    const doorW = wallW * 0.26;
    const doorH = wallH * 0.62;
    for (const s of [-1, 1]) {
      g.add(mesh(block(doorW, doorH, 0.22), inkMat, 0, y0 + doorH * 0.5 + 0.4, s * (half + 0.03)));
      g.add(mesh(block(0.22, doorH, doorW), inkMat, s * (half + 0.03), y0 + doorH * 0.5 + 0.4, 0));
    }

    // Sweeping dark roof with upturned corners
    const roof = makeSweptRoof({
      botW: roofW,
      botD: roofW,
      topW: roofTop,
      topD: roofTop,
      h: roofH,
      lift,
      flare: 0.095,
      roofColor: PAL.pagodaRoof,
      ribColor: PAL.roofLit,
      segsX: idx === 0 ? 8 : 6,
      segsZ: idx === 0 ? 8 : 6,
      goldTips: true,
      ribCount: 0,
    });
    roof.position.y = y0 + wallH - 0.3;
    g.add(roof);
  }

  // Tall golden spire (sōrin) from y = 52.8 to y = 74.0
  const spireBaseY = 52.8;
  g.add(mesh(box(3.0, 1.3, 3.0, 0.16), goldMat, 0, spireBaseY + 0.4, 0));
  g.add(mesh(lathe([
    [0, 0], [1.45, 0.2], [1.5, 0.7], [1.1, 1.2], [0.65, 1.5], [0.95, 1.85], [0.45, 2.1], [0, 2.2],
  ], 18), goldMat, 0, spireBaseY + 1.0, 0));

  const mastH = 19.5;
  g.add(mesh(cyl(0.24, 0.42, mastH, 14), goldMat, 0, spireBaseY + 1.2 + mastH * 0.5, 0));

  // Nine golden rings (kurin)
  for (let i = 0; i < 9; i++) {
    const ry = spireBaseY + 4.2 + i * 1.18;
    const ringR = 1.05 - i * 0.045;
    const ring = mesh(new THREE.TorusGeometry(ringR, 0.17, 8, 18), goldMat, 0, ry, 0);
    ring.rotation.x = Math.PI * 0.5;
    g.add(ring);
  }

  // Upper flame ornaments (suien) & jewel finial (hōju) reaching y = 74.0
  const flameY = spireBaseY + 16.5;
  for (let k = 0; k < 4; k++) {
    const fin = mesh(box(1.5, 2.4, 0.14, 0.06), goldMat, 0, flameY, 0);
    fin.rotation.y = (k * Math.PI) / 4;
    g.add(fin);
  }
  g.add(mesh(lathe([
    [0, 0], [0.55, 0.15], [0.82, 0.65], [0.7, 1.2], [0.32, 1.75], [0.06, 2.15], [0, 2.25],
  ], 16), goldMat, 0, 71.75, 0));

  return g;
}

/**
 * Two-storey Japanese castle gatehouse that a road runs through along z.
 * Clear opening: 25 wide (x in [-12.5, +12.5]) and 16 high (y in [0, 16]).
 * Real size: ~40.5 wide (x), ~34 high (y), ~14 deep (z).
 */
export function gatehouse() {
  const g = new THREE.Group();
  const stoneMat = paint(PAL.stoneB, { rough: 0.9 });
  const timberMat = paint(PAL.timber, { rough: 0.65 });
  const darkRedMat = paint(PAL.darkRed, { rough: 0.35, coat: 0.55 });
  const roofMat = paint(PAL.roof, { rough: 0.45, coat: 0.25 });
  const goldMat = paint(PAL.gold, { rough: 0.28, metal: 0.85 });

  // 1. Left & right stone piers leaving 25.0 clear width (inner face at x = ±12.8)
  const pierW = 6.8;
  const pierH = 16.0;
  const pierD = 11.2;
  const pierX = 12.8 + pierW * 0.5; // 16.2 (outer edges at ±19.6)

  for (const sx of [-1, 1]) {
    const pier = new THREE.Group();
    const pGeo = taper(block(pierW, pierH, pierD), 0.9, 0.88);
    pier.add(mesh(pGeo, stoneMat, 0, pierH * 0.5, 0));
    addStoneCourses(pier, {
      botW: pierW, botD: pierD, topW: pierW * 0.9, topD: pierD * 0.88,
      h: pierH, curvePow: 1.0, rows: 5, seed: sx > 0 ? 11 : 17,
    });
    pier.position.x = sx * pierX;
    g.add(pier);

    // Heavy timber gateway pillars & folded-back gate leaves (keeping |x| < 12.5 clear)
    g.add(mesh(box(0.85, pierH, 0.85, 0.12), timberMat, sx * 12.95, pierH * 0.5, 4.6));
    g.add(mesh(box(0.85, pierH, 0.85, 0.12), timberMat, sx * 12.95, pierH * 0.5, -4.6));
    // Open heavy wooden gate doors tucked cleanly against inner pier wall
    g.add(mesh(box(0.45, 13.5, 7.6, 0.08), darkRedMat, sx * 12.75, 6.75, 0));
    for (let r = 0; r < 3; r++) {
      g.add(mesh(block(0.55, 0.4, 7.6), timberMat, sx * 12.75, 2.4 + r * 4.4, 0));
      for (let c = -1; c <= 1; c++) {
        g.add(mesh(ball(0.2, 10), goldMat, sx * 12.48, 2.4 + r * 4.4, c * 2.2));
      }
    }
  }

  // 2. Heavy lintel bridge deck at y = 16.0..18.2 (strictly >= 16.0 above road)
  g.add(mesh(box(39.4, 2.2, 11.4, 0.18), timberMat, 0, 17.1, 0));
  for (const sz of [-1, 1]) {
    g.add(mesh(box(39.6, 0.45, 0.45, 0.08), goldMat, 0, 16.5, sz * 5.6));
  }
  for (let i = -5; i <= 5; i++) {
    g.add(mesh(block(0.65, 0.7, 12.2), timberMat, i * 3.4, 17.9, 0));
  }

  // 3. Upper watchtower storey (y = 18.2..25.6)
  addCastleStorey(g, 18.2, 35.6, 7.4, 9.6, 7, 2);

  // 4. Sweeping dark teal roof (y = 24.8..32.0) + ridge + gold shachihoko (up to ~34 high)
  const roof = makeSweptRoof({
    botW: 41.2, botD: 14.2, topW: 28.0, topD: 2.0, h: 7.2, lift: 1.6, flare: 0.06, ribCount: 11,
  });
  roof.position.y = 24.8;
  g.add(roof);

  // Center kara-hafu crest on front & back
  for (const sz of [-1, 1]) {
    const gable = makeKaraGable(12.5, 3.8, 5.2);
    gable.position.set(0, 25.4, sz * 6.8);
    if (sz < 0) gable.rotation.y = Math.PI;
    g.add(gable);
  }

  // Ridge beam & gold ridge ornaments
  g.add(mesh(box(28.6, 1.0, 1.4, 0.16), roofMat, 0, 32.1, 0));
  g.add(mesh(box(28.9, 0.3, 1.55, 0.08), goldMat, 0, 31.65, 0));
  for (const sx of [-1, 1]) {
    g.add(mesh(box(0.5, 1.4, 1.8, 0.1), goldMat, sx * 14.1, 32.3, 0));
    const fish = makeShachihoko(sx, 0.62);
    fish.position.set(sx * 12.4, 32.4, 0);
    g.add(fish);
  }

  return g;
}

/**
 * Red taiko drum bridge standing beside the road as decoration,
 * with curved deck, support piers, railings, and golden giboshi caps.
 * Real size: 44 long (x), 13 high (y), 9 wide (z).
 */
export function bridgeArch() {
  const g = new THREE.Group();
  const stoneMat = paint(PAL.stoneA, { rough: 0.88 });
  const redMat = paint(PAL.red, { rough: 0.28, coat: 0.72 });
  const darkRedMat = paint(PAL.darkRed, { rough: 0.36, coat: 0.5 });
  const woodMat = paint(PAL.woodDeck, { rough: 0.65 });
  const timberMat = paint(PAL.timber, { rough: 0.68 });
  const goldMat = paint(PAL.gold, { rough: 0.25, metal: 0.88 });

  const archY = (x) => {
    const u = Math.min(1, Math.abs(x) / 19.6);
    return 1.5 + 8.1 * Math.cos(u * Math.PI * 0.5);
  };

  // Stone abutments at both ends (x = ±22 outer edges, z = ±4.5 outer edges)
  for (const sx of [-1, 1]) {
    g.add(mesh(box(2.8, 1.7, 9.0, 0.18), stoneMat, sx * 20.6, 0.85, 0));
    g.add(mesh(box(1.5, 0.85, 8.6, 0.12), paint(PAL.stoneC, { rough: 0.86 }), sx * 21.25, 0.425, 0));
  }

  // Timber support bents under the arch grounded at y = 0
  for (const px of [-12.5, -5.2, 5.2, 12.5]) {
    const py = archY(px);
    for (const sz of [-1, 1]) {
      g.add(mesh(cyl(0.36, 0.42, py, 12), timberMat, px, py * 0.5, sz * 3.1));
    }
    g.add(mesh(box(0.55, 0.55, 7.2, 0.08), timberMat, px, py - 0.5, 0));
    if (py > 4.5) {
      g.add(mesh(box(0.4, 0.4, 6.8, 0.08), timberMat, px, py * 0.48, 0));
    }
  }

  // Curved deck planks & cleats (x = -19.5..+19.5)
  const plankCount = 26;
  for (let i = 0; i < plankCount; i++) {
    const x0 = -19.2 + (i / plankCount) * 38.4;
    const x1 = -19.2 + ((i + 1) / plankCount) * 38.4;
    const xc = (x0 + x1) * 0.5;
    const y0 = archY(x0);
    const y1 = archY(x1);
    const yc = (y0 + y1) * 0.5;
    const slope = Math.atan2(y1 - y0, x1 - x0);
    const len = Math.hypot(x1 - x0, y1 - y0) + 0.14;

    const plank = mesh(block(len, 0.55, 8.0), i % 2 ? woodMat : paint('#7c4b2b', { rough: 0.68 }), xc, yc - 0.25, 0);
    plank.rotation.z = slope;
    g.add(plank);

    // Small anti-slip step cleat
    const cleat = mesh(block(0.24, 0.16, 7.6), darkRedMat, xc, yc + 0.07, 0);
    cleat.rotation.z = slope;
    g.add(cleat);
  }

  // Curved red side arch girders & curved railings on z = ±4.15
  const railPtsTop = [];
  const railPtsMid = [];
  const girderPts = [];
  for (let i = 0; i <= 20; i++) {
    const x = -19.6 + (i / 20) * 39.2;
    const y = archY(x);
    girderPts.push([x, y - 0.35, 0]);
    railPtsMid.push([x, y + 1.35, 0]);
    railPtsTop.push([x, y + 2.55, 0]);
  }

  for (const sz of [-1, 1]) {
    const zPos = sz * 4.15;
    const gPipe = mesh(wire(girderPts.map(([x, y]) => [x, y, sz * 4.2]), 0.34, 24, 8), redMat);
    const mPipe = mesh(wire(railPtsMid.map(([x, y]) => [x, y, zPos]), 0.16, 24, 8), darkRedMat);
    const tPipe = mesh(wire(railPtsTop.map(([x, y]) => [x, y, zPos]), 0.22, 24, 8), redMat);
    g.add(gPipe, mPipe, tPipe);

    // Vertical railing posts + golden giboshi caps (center posts reach y = 13.0)
    const postCount = 9;
    for (let i = 0; i < postCount; i++) {
      const x = -19.2 + (i / (postCount - 1)) * 38.4;
      const y = archY(x);
      const isMain = i === 0 || i === 4 || i === 8;
      const postH = isMain ? 2.8 : 2.6;
      const postW = isMain ? 0.46 : 0.34;
      g.add(mesh(box(postW, postH, postW, 0.06), redMat, x, y + postH * 0.5 - 0.1, zPos));

      // Golden giboshi cap (height 0.7 on main posts -> 9.6 + 2.7 + 0.7 = 13.0)
      const capScale = isMain ? 1.0 : 0.72;
      const cap = mesh(lathe([
        [0, 0], [0.28, 0.06], [0.22, 0.22], [0.34, 0.4], [0.24, 0.56], [0.06, 0.68], [0, 0.7],
      ], 14), goldMat, x, y + postH - 0.1, zPos);
      cap.scale.setScalar(capScale);
      g.add(cap);
    }
  }

  return g;
}

/**
 * White castle wall with grey stone base, loopholes, and dark teal tiled roof along x.
 * Real size: length wide (x, default 40), 9 high (y), 3 deep (z).
 */
export function wall(length = 40) {
  const g = new THREE.Group();
  const stoneMat = paint(PAL.stoneB, { rough: 0.9 });
  const stoneMats = [
    paint(PAL.stoneA, { rough: 0.88 }),
    paint(PAL.stoneB, { rough: 0.9 }),
    paint(PAL.stoneC, { rough: 0.86 }),
  ];
  const plasterMat = paint(PAL.plaster, { rough: 0.55 });
  const timberMat = paint(PAL.timber, { rough: 0.65 });
  const inkMat = paint(PAL.ink, { rough: 0.75 });
  const roofMat = paint(PAL.roof, { rough: 0.45, coat: 0.25 });
  const ribMat = paint(PAL.roofLit, { rough: 0.42, coat: 0.25 });
  const goldMat = paint(PAL.gold, { rough: 0.28, metal: 0.85 });

  // 1. Stone base (y = 0..2.8, depth 2.9 at foot)
  const baseH = 2.8;
  g.add(mesh(taper(block(length, baseH, 2.9), 1.0, 2.2 / 2.9), stoneMat, 0, baseH * 0.5, 0));

  const rng = random(Math.round(length) + 31);
  const cols = Math.max(4, Math.round(length / 3.4));
  const stepX = (length - 0.8) / cols;
  for (let row = 0; row < 2; row++) {
    const y = 0.72 + row * 1.32;
    const zOff = row === 0 ? 1.24 : 1.08;
    for (const sz of [-1, 1]) {
      for (let c = 0; c < cols; c++) {
        const x = -length * 0.5 + 0.4 + (c + 0.5 + (row % 2 ? 0.12 : -0.12)) * stepX;
        const bw = stepX * (0.8 + rng() * 0.15);
        const bh = 1.05 + rng() * 0.2;
        g.add(mesh(block(bw, bh, 0.45), stoneMats[(row + c) % 3], x, y, sz * zOff));
      }
    }
  }

  // 2. White plaster wall (y = 2.8..6.8) with timber framing & loopholes
  const wallH = 4.0;
  g.add(mesh(box(length - 0.2, wallH, 1.7, 0.12), plasterMat, 0, 2.8 + wallH * 0.5, 0));
  g.add(mesh(block(length, 0.34, 1.96), timberMat, 0, 2.95, 0));
  g.add(mesh(block(length, 0.34, 1.98), timberMat, 0, 6.68, 0));

  const postCount = Math.max(3, Math.round(length / 5.5) + 1);
  for (let i = 0; i < postCount; i++) {
    const px = -length * 0.48 + (i / (postCount - 1)) * (length * 0.96);
    g.add(mesh(block(0.36, wallH, 1.88), timberMat, px, 2.8 + wallH * 0.5, 0));
  }

  const holeCount = Math.max(2, Math.round(length / 4.2));
  for (let i = 0; i < holeCount; i++) {
    const hx = -length * 0.44 + ((i + 0.5) / holeCount) * (length * 0.88);
    for (const sz of [-1, 1]) {
      g.add(mesh(block(0.55, 0.9, 0.18), inkMat, hx, 5.1, sz * 0.84));
      g.add(mesh(block(0.72, 1.08, 0.12), timberMat, hx, 5.1, sz * 0.81));
    }
  }

  // 3. Concave dark teal tiled roof top (y = 6.75..9.0, 3.0 deep)
  const roofProfile = [
    [-1.5, 0], [1.5, 0], [1.5, 0.25], [0.75, 0.82], [0, 1.78], [-0.75, 0.82], [-1.5, 0.25],
  ];
  const roofGeo = centeredSlab(roofProfile, length);
  roofGeo.rotateY(Math.PI * 0.5);
  g.add(mesh(roofGeo, roofMat, 0, 6.75, 0));

  // Ridge beam, end caps, and tiled ribs
  g.add(mesh(box(length + 0.15, 0.48, 0.52, 0.08), ribMat, 0, 8.68, 0));
  for (const sx of [-1, 1]) {
    g.add(mesh(box(0.36, 0.72, 0.76, 0.08), goldMat, sx * (length * 0.5 - 0.1), 8.64, 0));
  }
  const ribSpan = Math.max(4, Math.round(length / 2.2));
  for (let i = 0; i <= ribSpan; i++) {
    const rx = -length * 0.48 + (i / ribSpan) * (length * 0.96);
    for (const sz of [-1, 1]) {
      const rib = mesh(block(0.16, 0.18, 1.62), ribMat, rx, 7.65, sz * 0.76);
      rib.rotation.x = sz * 0.74;
      g.add(rib);
    }
  }

  return g;
}

/**
 * Dark mossy garden rock island with a tiny bent Japanese pine tree.
 * Real size: ~16 wide (x) * size, ~15 high (y) * size, ~13.5 deep (z) * size.
 */
export function islandRock(size = 1) {
  const g = new THREE.Group();
  const rng = random(42);
  const mossMats = [paint(PAL.mossA, { rough: 0.9 }), paint(PAL.mossB, { rough: 0.92 })];
  const barkMat = paint(PAL.bark, { rough: 0.85 });
  const pineMats = [
    paint(PAL.pineA, { rough: 0.78 }),
    paint(PAL.pineB, { rough: 0.76 }),
    paint(PAL.pineC, { rough: 0.74 }),
  ];

  // Helper for craggy dark rocks with flat grounded foot at y = 0
  const rockLump = (r, x, y, z, sx, sy, sz, color) => {
    const m = new THREE.IcosahedronGeometry(r, 2);
    const p = m.attributes.position;
    const bumps = Array.from({ length: 7 }, () => [rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1]);
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      const k = 1 - bumps.reduce(
        (a, b) => Math.max(a, (v.x * b[0] + v.y * b[1] + v.z * b[2]) / r / Math.hypot(...b) - 0.7),
        0,
      ) * 0.85;
      const py = Math.max(v.y * k * sy, -y);
      p.setXYZ(i, v.x * k * sx, py, v.z * k * sz);
    }
    m.computeVertexNormals();
    g.add(mesh(m, paint(color, { rough: 0.92 }), x, y, z));
  };

  // Multi-crag dark rock island spanning ~16 wide, ~13 deep
  rockLump(4.4, -0.3, 2.5, 0.0, 1.22, 0.82, 1.12, PAL.darkRockA);
  rockLump(3.0, 4.4, 1.6, 0.8, 1.08, 0.72, 1.02, PAL.darkRockB);
  rockLump(3.2, -4.5, 1.8, -0.5, 1.1, 0.76, 1.0, PAL.darkRockB);
  rockLump(2.5, 1.4, 3.8, -0.7, 0.95, 0.88, 0.92, PAL.darkRockA);

  // Moss cushions nestled on top shelves
  const mossPad = (rx, ry, rz, x, y, z, idx) => {
    const m = ball(1, 12);
    m.scale(rx, ry, rz);
    g.add(mesh(m, mossMats[idx % 2], x, y, z));
  };
  mossPad(3.4, 0.85, 3.0, -0.5, 5.0, 0.2, 0);
  mossPad(2.0, 0.65, 1.9, 4.3, 3.1, 0.8, 1);
  mossPad(2.1, 0.68, 1.9, -4.4, 3.4, -0.4, 0);

  // Tiny bent pine rooted inside the upper rock
  const trunkPts = [
    [-0.5, 4.2, -0.2],
    [-0.9, 6.2, 0.2],
    [0.4, 8.2, 0.6],
    [2.1, 9.8, 0.4],
    [3.6, 11.4, 0.1],
    [2.8, 13.0, -0.1],
  ];
  g.add(mesh(wire(trunkPts, 0.42, 18, 8), barkMat));
  // Tapered base flare
  g.add(mesh(cyl(0.45, 0.72, 2.2, 12), barkMat, -0.65, 4.9, -0.05));

  // Spreading bent branches
  const br1 = [[0.4, 8.2, 0.6], [-1.5, 8.8, 1.2], [-3.2, 9.2, 1.3]];
  const br2 = [[2.1, 9.8, 0.4], [3.8, 9.9, 1.5], [5.2, 10.2, 1.8]];
  const br3 = [[2.4, 10.8, 0.2], [1.2, 11.4, -1.3], [-0.3, 11.8, -1.9]];
  for (const pts of [br1, br2, br3]) {
    g.add(mesh(wire(pts, 0.22, 10, 6), barkMat));
  }

  // Cloud-pruned pine foliage pads (tamamono)
  const cloudPad = (x, y, z, w, h, d, cIdx) => {
    const pad = new THREE.Group();
    const s1 = ball(1, 12);
    s1.scale(w, h, d);
    const s2 = ball(1, 12);
    s2.scale(w * 0.72, h * 0.85, d * 0.72);
    pad.add(
      mesh(s1, pineMats[cIdx % 3], 0, 0, 0),
      mesh(s2, pineMats[(cIdx + 1) % 3], w * 0.35, h * 0.35, d * 0.15),
    );
    pad.position.set(x, y, z);
    g.add(pad);
  };

  cloudPad(-3.4, 9.5, 1.3, 2.4, 0.9, 2.0, 0);
  cloudPad(5.2, 10.5, 1.8, 2.3, 0.88, 1.9, 1);
  cloudPad(-0.3, 12.1, -1.9, 2.1, 0.85, 1.8, 2);
  cloudPad(2.8, 13.6, -0.1, 2.9, 1.15, 2.4, 1);
  cloudPad(1.2, 12.7, 0.6, 1.9, 0.85, 1.7, 2);

  if (size !== 1) g.scale.setScalar(size);
  return g;
}
