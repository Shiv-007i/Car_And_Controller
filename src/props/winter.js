import * as THREE from 'three/webgpu';
import { paint, mesh, box, cyl, lathe, wire, slab, taper } from '../shapes.js';

const PALETTE = {
  gingerbread: '#B5713C',
  icing: '#FFF8EE',
  berry: '#C8324B',
  pine: '#2E6B57',
  gold: '#E0B04C',
  plum: '#5B3B66',
  ice: '#BFE3F2',
  cocoa: '#6A4332',
  liquorice: '#231D26',
  carrot: '#D96B2B',
  icyWhite: '#EBF6FC',
};

const GOLD_OPTS = { metal: 0.8, rough: 0.3 };

/** Closed rounded-corner rectangle outline centred at (0, 0). */
function roundedRectOutline(w, h, r, segs = 2) {
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.45, hh * 0.45);
  const pts = [];
  const corners = [
    [hw - cr, hh - cr, 0],
    [-hw + cr, hh - cr, Math.PI / 2],
    [-hw + cr, -hh + cr, Math.PI],
    [hw - cr, -hh + cr, Math.PI * 1.5],
  ];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= segs; i++) {
      const a = start + (i / segs) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * cr, cy + Math.sin(a) * cr]);
    }
  }
  return pts;
}

/** 2D 5-pointed star outline centred at (0, 0). */
function starOutline(outerR, innerR) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/** Closed hemisphere cap oriented along `dir` at `pos`. */
function capEnd(group, pos, dir, radius, material, sides = 20) {
  const pts = [];
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 2);
    pts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  const cap = mesh(lathe(pts, sides), material, ...pos);
  cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
  group.add(cap);
}

/**
 * Build a red-and-white spiral candy cane tube along `points` from alternating ring quads.
 * Smooth parallel-transport frames prevent twisting; quads alternate cleanly without z-fighting.
 */
function addSpiralCane(group, points, radius, rings, sides, whiteMat, redMat, twistPerRing = 1) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const centers = [];
  const tangents = [];
  const normals = [];
  const binormals = [];

  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    centers.push(curve.getPoint(t));
    tangents.push(curve.getTangent(t).normalize());
  }

  const ref = Math.abs(tangents[0].z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  const n0 = new THREE.Vector3().crossVectors(ref, tangents[0]).normalize();
  normals.push(n0);
  binormals.push(new THREE.Vector3().crossVectors(tangents[0], n0).normalize());

  for (let i = 1; i <= rings; i++) {
    const prevT = tangents[i - 1];
    const currT = tangents[i];
    const n = normals[i - 1].clone();
    const axis = new THREE.Vector3().crossVectors(prevT, currT);
    if (axis.lengthSq() > 1e-10) {
      axis.normalize();
      const angle = Math.acos(THREE.MathUtils.clamp(prevT.dot(currT), -1, 1));
      n.applyAxisAngle(axis, angle);
    }
    n.addScaledVector(currT, -n.dot(currT)).normalize();
    normals.push(n);
    binormals.push(new THREE.Vector3().crossVectors(currT, n).normalize());
  }

  const ringPos = [];
  const ringNorm = [];
  for (let i = 0; i <= rings; i++) {
    const rp = [];
    const rn = [];
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const dir = normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(binormals[i], Math.sin(a));
      rn.push(dir);
      rp.push(centers[i].clone().addScaledVector(dir, radius));
    }
    ringPos.push(rp);
    ringNorm.push(rn);
  }

  const whitePos = [];
  const whiteNorm = [];
  const redPos = [];
  const redNorm = [];
  const stripeSpan = Math.max(2, Math.floor(sides / 2));
  const halfSpan = Math.floor(stripeSpan / 2);

  const pushTri = (posArr, normArr, p0, p1, p2, n0v, n1v, n2v) => {
    posArr.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
    normArr.push(n0v.x, n0v.y, n0v.z, n1v.x, n1v.y, n1v.z, n2v.x, n2v.y, n2v.z);
  };

  for (let i = 0; i < rings; i++) {
    const twist = Math.round(i * twistPerRing);
    for (let j = 0; j < sides; j++) {
      const jn = (j + 1) % sides;
      const p00 = ringPos[i][j];
      const p01 = ringPos[i][jn];
      const p10 = ringPos[i + 1][j];
      const p11 = ringPos[i + 1][jn];
      const n00 = ringNorm[i][j];
      const n01 = ringNorm[i][jn];
      const n10 = ringNorm[i + 1][j];
      const n11 = ringNorm[i + 1][jn];

      const idx = (((j + twist) % stripeSpan) + stripeSpan) % stripeSpan;
      const isRed = idx >= halfSpan;
      const targetPos = isRed ? redPos : whitePos;
      const targetNorm = isRed ? redNorm : whiteNorm;

      pushTri(targetPos, targetNorm, p00, p11, p10, n00, n11, n10);
      pushTri(targetPos, targetNorm, p00, p01, p11, n00, n01, n11);
    }
  }

  for (const [pos, norm, mat] of [[whitePos, whiteNorm, whiteMat], [redPos, redNorm, redMat]]) {
    if (pos.length === 0) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    group.add(mesh(geo, mat));
  }

  return { start: centers[0], startDir: tangents[0].clone().negate(), end: centers[rings], endDir: tangents[rings] };
}

/** Add a festive sculpted ribbon bow at (0, 0, 0) within `maxH` height and `maxSpan` width. */
function makeBow(ribbonMat, accentMat, maxSpan = 10, maxH = 4.6) {
  const bow = new THREE.Group();
  const s = maxSpan / 10;
  const hs = maxH / 4.6;

  // Center knot
  bow.add(mesh(box(2.1 * s, 1.8 * hs, 2.0 * s, 0.4 * s), ribbonMat, 0, 0.9 * hs, 0));

  // Four asymmetrical sculpted ribbon loops
  const loopConfigs = [
    { sx: 1, zOff: 0.35 * s, ry: 0.24, rz: 0.08, hScale: 1.0 },
    { sx: -1, zOff: -0.35 * s, ry: 0.22, rz: -0.1, hScale: 0.96 },
    { sx: 1, zOff: -0.45 * s, ry: -0.32, rz: 0.04, hScale: 0.88 },
    { sx: -1, zOff: 0.45 * s, ry: -0.3, rz: -0.05, hScale: 0.92 },
  ];

  for (const cfg of loopConfigs) {
    const lh = 4.35 * hs * cfg.hScale;
    const pts = [
      [0.4 * cfg.sx * s, 0.7 * hs, 0],
      [2.6 * cfg.sx * s, 2.8 * hs * cfg.hScale, 0],
      [4.5 * cfg.sx * s, lh, 0],
      [4.7 * cfg.sx * s, 1.6 * hs, 0],
      [2.3 * cfg.sx * s, 0.45 * hs, 0],
      [0.4 * cfg.sx * s, 0.65 * hs, 0],
    ];
    const loop = mesh(wire(pts, 0.55 * Math.min(s, hs), 20, 8), ribbonMat, 0, 0, cfg.zOff);
    loop.rotation.y = cfg.ry;
    loop.rotation.z = cfg.rz;
    loop.scale.set(1, 1, 1.35);
    bow.add(loop);
  }

  // Gold center band wrap
  bow.add(mesh(box(2.25 * s, 1.9 * hs, 0.7 * s, 0.15 * s), accentMat, 0, 0.95 * hs, 0));

  return bow;
}

/** Add an icing teardrop/bead drip hanging downward from `y` at `(x, y, z)`. */
function addIcingDrip(group, x, y, z, dropLen, radius, mat) {
  const stem = mesh(cyl(radius * 0.72, radius * 0.62, dropLen, 10), mat, x, y - dropLen * 0.5, z);
  group.add(stem);
  const bulb = mesh(
    lathe([
      [0, -radius * 0.9], [radius * 0.85, -radius * 0.5], [radius, 0],
      [radius * 0.7, radius * 0.6], [0, radius * 0.75],
    ], 12),
    mat, x, y - dropLen, z
  );
  group.add(bulb);
}

/** Candy button disc with rounded rim. */
function makeCandyButton(radius, mat, sides = 20) {
  return mesh(
    lathe([
      [0, 0], [radius, 0], [radius, 0.25], [radius * 0.72, 0.52], [0, 0.6],
    ], sides),
    mat
  );
}

export function gingerHouse(seed = 0) {
  const g = new THREE.Group();
  const variant = Math.abs(Math.floor(seed)) % 3;

  const gingerMat = paint(PALETTE.gingerbread, { rough: 0.78 });
  const icingMat = paint(PALETTE.icing, { rough: 0.55 });
  const berryMat = paint(PALETTE.berry, { rough: 0.35, coat: 0.4 });
  const pineMat = paint(PALETTE.pine, { rough: 0.4, coat: 0.3 });
  const goldMat = paint(PALETTE.gold, GOLD_OPTS);
  const plumMat = paint(PALETTE.plum, { rough: 0.4, coat: 0.3 });
  const cocoaMat = paint(PALETTE.cocoa, { rough: 0.72 });
  const glowMat = paint('#FFC66B', { rough: 0.2, glow: 5 });

  // Snow icing foundation plinth resting on y = 0 (33 x 1.0 x 29)
  const plinth = mesh(slab(roundedRectOutline(33.0, 29.0, 1.8, 2), 1.0, 0), icingMat, 0, 1.0, 0);
  plinth.rotation.x = Math.PI / 2;
  g.add(plinth);

  // Main gingerbread house shell (27 wide, wall height 18, peak 34.4, 23 deep)
  const houseOutline = [
    [-13.5, 0.8], [13.5, 0.8], [13.5, 18.2], [0, 34.4], [-13.5, 18.2],
  ];
  const body = mesh(slab(houseOutline, 22.4, 0.25), gingerMat, 0, 0, -11.2);
  g.add(body);

  // Corner piped icing trim columns along all 4 wall corners
  for (const cx of [-13.55, 13.55]) {
    for (const cz of [-11.25, 11.25]) {
      g.add(mesh(cyl(0.68, 0.78, 17.6, 12), icingMat, cx, 9.6, cz));
    }
  }

  // Two thick gingerbread roof panels + snowy icing blanket overhanging to 34 wide x 30 deep
  const roofPitch = Math.atan2(16.2, 13.5);
  const slopeLen = 24.22; // outer snow corner reaches x = +-17.0, y ~ 16.1
  for (const side of [-1, 1]) {
    const roofGroup = new THREE.Group();
    roofGroup.position.set(0, 35.1, 0);
    roofGroup.rotation.z = -side * roofPitch;

    const x0 = side > 0 ? -0.4 : -slopeLen;
    const x1 = side > 0 ? slopeLen : 0.4;
    const sx0 = side > 0 ? -0.3 : -(slopeLen + 0.2);
    const sx1 = side > 0 ? slopeLen + 0.2 : 0.3;

    // Gingerbread shingle slab
    roofGroup.add(mesh(
      slab([[x0, -0.6], [x1, -0.6], [x1, 0.75], [x0, 0.75]], 29.2, 0.12),
      gingerMat,
      0, 0, -14.6
    ));

    // Thick icing snow layer sitting cleanly above gingerbread roof
    roofGroup.add(mesh(
      slab([[sx0, 0.78], [sx1, 0.78], [sx1, 1.95], [sx0, 1.95]], 29.6, 0.2),
      icingMat,
      0, 0, -14.8
    ));

    g.add(roofGroup);
  }

  // Icing roof ridge roll peaking cleanly at y = 38.0 (total depth 30.0)
  const ridge = mesh(cyl(1.15, 1.15, 28.4, 20), icingMat, 0, 36.85, 0);
  ridge.rotation.x = Math.PI / 2;
  g.add(ridge);
  for (const rz of [-14.2, 14.2]) {
    const cap = mesh(lathe([[0, -0.8], [1.15, 0], [0, 0.8]], 16), icingMat, 0, 36.85, rz);
    cap.rotation.x = Math.PI / 2;
    g.add(cap);
  }

  // Eave icing trim + hanging drips along both outer roof edges
  for (const side of [-1, 1]) {
    const ex = side * 15.6;
    const ey = 16.4;
    for (let i = 0; i < 6; i++) {
      const dz = -12.0 + i * 4.8 + (i % 2 === 0 ? 0.2 : -0.2);
      const len = 1.6 + ((i + variant) % 3) * 0.7;
      addIcingDrip(g, ex, ey, dz, len, 0.68, icingMat);
    }
    // Front & back gable icing drips descending from peak
    for (const endZ of [-14.5, 14.5]) {
      for (let k = 1; k <= 4; k++) {
        const t = k / 5;
        const gx = side * (t * 14.5);
        const gy = 35.4 - t * 17.4;
        addIcingDrip(g, gx, gy, endZ, 1.3 + ((k + variant) % 2) * 0.6, 0.52, icingMat);
      }
    }
  }

  // Gingerbread chimney with snow cap reaching y = 38.0
  const chimX = variant === 1 ? 8.2 : -8.2;
  const chimZ = variant === 2 ? -5.2 : 3.2;
  const chim = mesh(slab(roundedRectOutline(4.6, 4.6, 0.35, 1), 13.0, 0.1), cocoaMat, chimX, 36.4, chimZ);
  chim.rotation.x = Math.PI / 2;
  g.add(chim);
  // Snow rim cap on chimney top (y = 36.3..38.0)
  const chimCap = mesh(slab(roundedRectOutline(5.5, 5.5, 0.6, 2), 1.5, 0.1), icingMat, chimX, 37.9, chimZ);
  chimCap.rotation.x = Math.PI / 2;
  g.add(chimCap);

  // Front arched door (+z face at z = 11.45)
  const doorX = variant === 1 ? -2.2 : 0;
  const doorOutline = [
    [-2.5, 1.0], [2.5, 1.0], [2.5, 7.6], [1.8, 9.6], [0, 10.6], [-1.8, 9.6], [-2.5, 7.6],
  ];
  g.add(mesh(slab(doorOutline, 0.6, 0.08), cocoaMat, doorX, 0, 11.2));
  // Piping icing arch around door
  const archPts = [
    [doorX - 2.9, 1.2, 11.65],
    [doorX - 2.9, 7.6, 11.65],
    [doorX - 2.0, 9.9, 11.65],
    [doorX, 11.0, 11.65],
    [doorX + 2.0, 9.9, 11.65],
    [doorX + 2.9, 7.6, 11.65],
    [doorX + 2.9, 1.2, 11.65],
  ];
  g.add(mesh(wire(archPts, 0.45, 22, 8), icingMat));
  const knob = mesh(cyl(0.45, 0.45, 0.45, 12), goldMat, doorX + 1.5, 5.2, 11.95);
  knob.rotation.x = Math.PI / 2;
  g.add(knob);
  // Icing doorstep
  const step = mesh(slab(roundedRectOutline(6.8, 2.8, 0.4, 1), 0.7, 0.05), icingMat, doorX, 1.7, 12.6);
  step.rotation.x = Math.PI / 2;
  g.add(step);

  // Helper to add a glowing window with icing frame & cross mullions
  const addWindow = (wx, wy, wz, rotY, ww, wh, roundTop = false) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;
    const outline = roundTop
      ? [[-ww / 2, -wh / 2], [ww / 2, -wh / 2], [ww / 2, wh * 0.1], [ww * 0.35, wh * 0.42], [0, wh / 2], [-ww * 0.35, wh * 0.42], [-ww / 2, wh * 0.1]]
      : [[-ww / 2, -wh / 2], [ww / 2, -wh / 2], [ww / 2, wh / 2], [-ww / 2, wh / 2]];
    wg.add(mesh(slab(outline, 0.35, 0), glowMat, 0, 0, 0));
    // Icing crossbars offset +0.42 in front of wall so zero z-fighting
    wg.add(mesh(slab([[-ww / 2 - 0.3, -0.25], [ww / 2 + 0.3, -0.25], [ww / 2 + 0.3, 0.25], [-ww / 2 - 0.3, 0.25]], 0.2, 0), icingMat, 0, 0, 0.32));
    wg.add(mesh(slab([[-0.25, -wh / 2 - 0.2], [0.25, -wh / 2 - 0.2], [0.25, wh / 2 + 0.2], [-0.25, wh / 2 + 0.2]], 0.2, 0), icingMat, 0, 0, 0.32));
    // Icing windowsill
    wg.add(mesh(slab(roundedRectOutline(ww + 1.4, 0.75, 0.15, 1), 0.75, 0), icingMat, 0, -wh / 2 - 0.35, 0.1));
    g.add(wg);
  };

  // Front windows (+z)
  if (variant === 1) {
    addWindow(5.8, 7.6, 11.4, 0, 4.4, 5.2, true);
    addWindow(-8.8, 7.6, 11.4, 0, 3.8, 4.4, false);
  } else {
    addWindow(-7.6, 7.6, 11.4, 0, 4.2, 4.8, false);
    addWindow(7.6, 7.6, 11.4, 0, 4.2, 4.8, false);
  }
  // Attic gable window (+z) & back gable window (-z)
  addWindow(0, 23.8, 11.4, 0, 4.4, 4.8, true);
  addWindow(0, 23.2, -11.4, Math.PI, 4.4, 4.8, true);
  addWindow(0, 8.0, -11.4, Math.PI, 5.2, 5.0, false);

  // Side wall glowing windows (+x and -x)
  for (const sx of [-1, 1]) {
    addWindow(sx * 13.7, 9.2, -4.4, sx * Math.PI / 2, 4.4, 4.6, false);
    addWindow(sx * 13.7, 9.2, 4.4, sx * Math.PI / 2, 4.4, 4.6, false);
  }

  // Candy buttons along front gable & eaves
  const candyPalette = variant === 0
    ? [berryMat, pineMat, goldMat]
    : variant === 1
      ? [plumMat, goldMat, berryMat]
      : [berryMat, icingMat, pineMat];

  for (let i = 0; i < 7; i++) {
    const t = (i - 3) / 3.5;
    const bx = t * 11.5;
    const by = 35.8 - Math.abs(bx) * 1.2;
    const btn = makeCandyButton(0.95, candyPalette[i % candyPalette.length]);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(bx, by, 14.8);
    g.add(btn);
  }

  // Seed-dependent festive front details
  if (variant === 0 || variant === 2) {
    // Gumdrop & candy posts flanking the front corners
    for (const sx of [-1, 1]) {
      g.add(mesh(cyl(0.8, 1.0, 3.2, 16), icingMat, sx * 14.8, 2.5, 13.2));
      const gumdrop = makeCandyButton(1.25, variant === 0 ? berryMat : pineMat);
      gumdrop.scale.set(1, 2.4, 1);
      gumdrop.position.set(sx * 14.8, 4.0, 13.2);
      g.add(gumdrop);
    }
  }
  if (variant === 2) {
    // Festive pine & berry wreath above the front door
    const wreathPts = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      wreathPts.push([Math.cos(a) * 2.1, 14.6 + Math.sin(a) * 2.1, 11.8]);
    }
    g.add(mesh(wire(wreathPts, 0.55, 20, 8, true), pineMat));
    const bow = makeBow(berryMat, goldMat, 2.6, 1.4);
    bow.position.set(0, 12.2, 12.35);
    g.add(bow);
  } else if (variant === 1) {
    // Candy cane striped porch columns flanking door
    for (const sx of [-1, 1]) {
      addSpiralCane(
        g,
        [[doorX + sx * 3.8, 1.0, 12.6], [doorX + sx * 3.8, 10.6, 12.6]],
        0.7, 10, 20, icingMat, berryMat, 1
      );
      const cap = makeCandyButton(0.95, goldMat);
      cap.position.set(doorX + sx * 3.8, 10.6, 12.6);
      g.add(cap);
    }
  }

  return g;
}

export function candyCane() {
  const g = new THREE.Group();
  const icingMat = paint(PALETTE.icing, { rough: 0.35, coat: 0.5 });
  const berryMat = paint(PALETTE.berry, { rough: 0.3, coat: 0.55 });

  // Round icing foot radius 3 resting on y = 0
  const footProfile = [
    [0, 0], [3.0, 0], [2.95, 0.55], [2.5, 1.1], [1.75, 1.55], [0, 1.8],
  ];
  g.add(mesh(lathe(footProfile, 24), icingMat));

  // Standing cane 30 tall, hook to +x reaching 9 (tube radius 1.5)
  const hookPts = [[0, 0.8, 0], [0, 12.0, 0], [0, 21.0, 0], [0, 24.75, 0]];
  const arcR = 3.75; // centerline x reaches 7.5 (+ 1.5 = 9.0), top y reaches 28.5 (+ 1.5 = 30.0)
  for (let i = 1; i <= 10; i++) {
    const a = Math.PI - (i / 10) * (Math.PI * 1.25);
    hookPts.push([arcR + Math.cos(a) * arcR, 24.75 + Math.sin(a) * arcR, 0]);
  }

  const ends = addSpiralCane(g, hookPts, 1.5, 38, 20, icingMat, berryMat, 1);
  capEnd(g, [ends.end.x, ends.end.y, ends.end.z], [ends.endDir.x, ends.endDir.y, ends.endDir.z], 1.5, icingMat, 20);

  return g;
}

export function caneArch() {
  const g = new THREE.Group();
  const icingMat = paint(PALETTE.icing, { rough: 0.35, coat: 0.5 });
  const berryMat = paint(PALETTE.berry, { rough: 0.3, coat: 0.55 });
  const goldMat = paint(PALETTE.gold, GOLD_OPTS);

  // Two candy canes meeting in a heart: outer 30 wide x 26 tall, opening 23 wide x 19 tall
  const tubeR = 1.75;
  const footProfile = [
    [0, 0], [2.0, 0], [1.95, 0.5], [1.75, 1.15], [0, 1.5],
  ];

  for (const side of [-1, 1]) {
    const foot = mesh(lathe(footProfile, 22), icingMat, side * 13.25, 0, 0);
    foot.scale.set(0.88, 1, 1.35);
    g.add(foot);

    const pts = [
      [side * 13.25, 0.8, 0],
      [side * 13.25, 9.5, 0],
      [side * 13.25, 18.0, 0],
      [side * 12.6, 21.4, 0],
      [side * 10.0, 23.8, 0],
      [side * 6.5, 24.25, 0],
      [side * 3.0, 22.8, 0],
      [side * 0.0, 20.85, 0],
    ];
    addSpiralCane(g, pts, tubeR, 34, 20, icingMat, berryMat, side);
  }

  // Festive bow at the top center cusp (0, 21.6, 0), top <= 26
  const bow = makeBow(berryMat, goldMat, 10.5, 4.3);
  bow.position.set(0, 21.6, 0);
  g.add(bow);

  // Ribbon tails tucked neatly against the front and back of the cusp (staying above y = 19)
  for (const sz of [-1, 1]) {
    const tailPts = [[0, 22.0, sz * 1.4], [sz * 0.9, 20.8, sz * 1.9], [sz * 1.4, 19.4, sz * 2.1]];
    const tail = mesh(wire(tailPts, 0.52, 8, 8), berryMat);
    g.add(tail);
    capEnd(g, tailPts[2], [sz * 0.5, -1.4, sz * 0.2], 0.52, berryMat, 8);
  }

  return g;
}

export function gift(color, w = 24, h = 14, d = 24) {
  const g = new THREE.Group();
  const boxMat = paint(color, { rough: 0.45, coat: 0.25 });
  const sameGold = String(color).toUpperCase() === PALETTE.gold;
  const ribbonMat = paint(sameGold ? PALETTE.berry : PALETTE.gold, sameGold ? { rough: 0.35, coat: 0.4 } : GOLD_OPTS);
  const accentMat = paint(PALETTE.icing, { rough: 0.4 });

  const lidH = Math.min(h * 0.32, 4.5);
  const baseH = h - lidH * 0.85;
  const lip = Math.min(0.6, w * 0.03, d * 0.03);
  const baseW = w - lip * 2;
  const baseD = d - lip * 2;

  // Gift body & overhanging lid
  g.add(mesh(box(baseW, baseH, baseD, 0.35), boxMat, 0, baseH / 2, 0));
  g.add(mesh(box(w, lidH, d, 0.35), boxMat, 0, h - lidH / 2, 0));

  // Crossed ribbons wrapping cleanly around base, lid lip, and top (offset >= 0.08 proud)
  const ribW = Math.min(3.6, w * 0.18, d * 0.18);
  const off = 0.1;

  // Ribbon along X (wraps around Z faces)
  g.add(mesh(box(w + off * 2, lidH + off, ribW, 0.08), ribbonMat, 0, h - lidH / 2, 0));
  g.add(mesh(box(baseW + off * 2, baseH, ribW, 0.08), ribbonMat, 0, baseH / 2, 0));
  // Ribbon along Z (wraps around X faces)
  g.add(mesh(box(ribW, lidH + off * 1.6, d + off * 2, 0.08), ribbonMat, 0, h - lidH / 2 + off * 0.3, 0));
  g.add(mesh(box(ribW, baseH, baseD + off * 2, 0.08), ribbonMat, 0, baseH / 2, 0));

  // Big bow standing at most 5 above h
  const bowH = Math.min(4.85, Math.max(2.6, h * 0.35));
  const bowSpan = Math.min(w * 0.62, d * 0.62, 14.0);
  const bow = makeBow(ribbonMat, accentMat, bowSpan, bowH);
  bow.position.set(0, h + off, 0);
  g.add(bow);

  // Two ribbon tails resting on the lid
  for (const side of [-1, 1]) {
    const tailPts = [
      [0, h + 0.45, 0],
      [side * bowSpan * 0.28, h + 0.32, side * bowSpan * 0.22],
      [side * bowSpan * 0.48, h + 0.18, side * bowSpan * 0.36],
    ];
    g.add(mesh(wire(tailPts, 0.45, 10, 6), ribbonMat));
  }

  return g;
}

export function candle(height = 40) {
  const g = new THREE.Group();
  const brassMat = paint(PALETTE.gold, GOLD_OPTS);
  const waxMat = paint(PALETTE.icing, { rough: 0.48, coat: 0.25 });
  const wickMat = paint(PALETTE.cocoa, { rough: 0.9 });
  const flameMat = paint('#FFC46B', { rough: 0.15, glow: 8 });

  // Brass dish radius 9 resting on y = 0
  const dishProfile = [
    [0, 0], [7.2, 0], [7.6, 0.45], [8.95, 1.95], [9.0, 2.55],
    [8.55, 2.65], [8.2, 2.3], [7.1, 1.1], [0, 1.1],
  ];
  g.add(mesh(lathe(dishProfile, 26), brassMat));

  // Small brass finger ring tucked inside radius 9? Keep outer <= 9.0, or subtle rim lip
  const waxTop = Math.max(10, height - 6.6);
  const waxR = 6.0;

  // Thick candle body radius 6 with slight cupped top pool
  const candleProfile = [
    [0, 1.0], [waxR, 1.0], [waxR, waxTop - 1.2], [5.85, waxTop - 0.25],
    [5.35, waxTop], [4.65, waxTop - 0.15], [4.1, waxTop - 0.85], [0, waxTop - 0.95],
  ];
  g.add(mesh(lathe(candleProfile, 24), waxMat));

  // Melted wax puddle around base inside brass dish
  g.add(mesh(lathe([[0, 1.05], [7.3, 1.05], [6.9, 1.6], [6.1, 2.1], [0, 2.1]], 22), waxMat));

  // Organic wax drips running down the side of the candle
  const drips = [
    { az: 0.2, len: Math.min(13.5, waxTop * 0.42), r: 0.52 },
    { az: 1.15, len: Math.min(8.5, waxTop * 0.28), r: 0.42 },
    { az: 2.3, len: Math.min(16.0, waxTop * 0.48), r: 0.56 },
    { az: 3.45, len: Math.min(10.2, waxTop * 0.32), r: 0.46 },
    { az: 4.5, len: Math.min(14.5, waxTop * 0.44), r: 0.5 },
    { az: 5.4, len: Math.min(7.2, waxTop * 0.24), r: 0.4 },
  ];
  for (const d of drips) {
    const cx = Math.sin(d.az) * (waxR - 0.05);
    const cz = Math.cos(d.az) * (waxR - 0.05);
    addIcingDrip(g, cx, waxTop - 0.3, cz, d.len, d.r, waxMat);
  }

  // Slightly curved burnt wick
  const wickBase = waxTop - 0.95;
  const wickPts = [
    [0, wickBase, 0],
    [0.12, wickBase + 1.0, 0.08],
    [0.2, wickBase + 2.0, 0.12],
  ];
  g.add(mesh(wire(wickPts, 0.2, 6, 8), wickMat));

  // Teardrop flame (glow 8, #FFC46B) reaching exact `height`
  const flameBase = waxTop + 0.6;
  const flameH = height - flameBase;
  const flameProfile = [
    [0, 0],
    [0.85, flameH * 0.12],
    [1.35, flameH * 0.28],
    [1.15, flameH * 0.48],
    [0.65, flameH * 0.72],
    [0.22, flameH * 0.9],
    [0, flameH],
  ];
  const flame = mesh(lathe(flameProfile, 20), flameMat, 0.15, flameBase, 0.1);
  flame.rotation.z = -0.06;
  g.add(flame);

  return g;
}

export function bauble(color) {
  const g = new THREE.Group();
  const bodyMat = paint(color, { rough: 0.2, coat: 0.75 });
  const icingMat = paint(PALETTE.icing, { rough: 0.45 });
  const goldMat = paint(PALETTE.gold, GOLD_OPTS);

  // Sphere radius 3 resting on y = 0 (20 sides, 10 lat segments = 360 tris)
  const r = 3.0;
  const spherePts = [];
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI;
    spherePts.push([Math.max(0, Math.cos(a) * r), r + Math.sin(a) * r]);
  }
  g.add(mesh(lathe(spherePts, 20), bodyMat));

  // Wavy equatorial icing stripe offset proud by 0.1 (120 tris)
  const stripeSides = 20;
  const stripeGeo = lathe([[3.08, 2.55], [3.14, 2.75], [3.14, 3.25], [3.08, 3.45]], stripeSides);
  const pos = stripeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(x, z);
    pos.setY(i, pos.getY(i) + Math.sin(ang * 5) * 0.28);
  }
  stripeGeo.computeVertexNormals();
  g.add(mesh(stripeGeo, icingMat));

  // Gold fluted cap (120 tris)
  const capProfile = [
    [0, 5.65], [1.05, 5.65], [1.1, 6.25], [0.75, 6.45], [0, 6.5],
  ];
  g.add(mesh(lathe(capProfile, 20), goldMat));

  // Gold hanging ring on top (144 tris) -> total ~744 tris (< 900)
  const ringPts = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ringPts.push([Math.cos(a) * 0.55, 6.9 + Math.sin(a) * 0.55, 0]);
  }
  g.add(mesh(wire(ringPts, 0.14, 12, 6, true), goldMat));

  return g;
}

export function marshmallow() {
  const g = new THREE.Group();
  const mat = paint(PALETTE.icing, { rough: 0.78 });

  // 3.4 cylinder with soft pillowy edges (radius 1.7, height 3.4, 20 sides = 360 tris < 900)
  const profile = [
    [0, 0],
    [1.3, 0.03],
    [1.64, 0.24],
    [1.72, 0.68],
    [1.67, 1.7],
    [1.71, 2.72],
    [1.62, 3.16],
    [1.26, 3.37],
    [0, 3.4],
  ];
  const m = mesh(lathe(profile, 20), mat);
  m.scale.set(1.02, 1, 0.98);
  g.add(m);

  return g;
}

export function gingerMan() {
  const g = new THREE.Group();
  const cookieMat = paint(PALETTE.gingerbread, { rough: 0.78 });
  const icingMat = paint(PALETTE.icing, { rough: 0.5 });
  const berryMat = paint(PALETTE.berry, { rough: 0.35, coat: 0.35 });

  // Standing cookie: 12 wide, 16 tall, 2 deep (bevel 0.25 -> total z = 2.0, x in [-5.9, 5.9], y in [0, 16])
  const outline = [
    [-2.8, 0.25], [-0.9, 0.25], [-0.5, 3.4], [0, 3.8], [0.5, 3.4],
    [0.9, 0.25], [2.8, 0.25], [3.15, 1.2], [2.4, 5.8], [2.5, 8.2],
    [5.1, 8.1], [5.75, 9.2], [5.2, 10.5], [2.3, 10.6], [1.65, 11.4],
    [2.65, 12.6], [2.55, 14.3], [1.4, 15.55], [0, 15.75], [-1.4, 15.55],
    [-2.55, 14.3], [-2.65, 12.6], [-1.65, 11.4], [-2.3, 10.6], [-5.2, 10.5],
    [-5.75, 9.2], [-5.1, 8.1], [-2.5, 8.2], [-2.4, 5.8], [-3.15, 1.2],
  ];
  // ~440 tris
  g.add(mesh(slab(outline, 1.5, 0.25), cookieMat, 0, 0, -0.75));

  // Two icing eyes + two berry buttons (domed 20-sided lathes = 4 * 60 = 240 tris)
  const dotGeo = lathe([[0, 0], [0.52, 0], [0.46, 0.16], [0, 0.22]], 20);
  for (const sx of [-1, 1]) {
    const eye = mesh(dotGeo, icingMat, sx * 0.95, 13.7, 0.98);
    eye.rotation.x = Math.PI / 2;
    g.add(eye);
  }
  const btnGeo = lathe([[0, 0], [0.68, 0], [0.6, 0.2], [0, 0.28]], 20);
  for (const by of [8.7, 6.5]) {
    const btn = mesh(btnGeo, berryMat, 0, by, 0.98);
    btn.rotation.x = Math.PI / 2;
    g.add(btn);
  }

  // Icing smile & wrist cuffs (~80 tris -> total ~760 tris < 900)
  const smileOutline = [
    [-1.05, 0.35], [-0.5, -0.15], [0.5, -0.15], [1.05, 0.35],
    [0.8, 0.58], [0.38, 0.14], [-0.38, 0.14], [-0.8, 0.58],
  ];
  g.add(mesh(slab(smileOutline, 0.18, 0), icingMat, 0, 12.45, 0.95));

  const cuffGeo = slab([[-0.22, -1.0], [0.22, -1.0], [0.22, 1.0], [-0.22, 1.0]], 0.18, 0);
  for (const sx of [-1, 1]) {
    g.add(mesh(cuffGeo, icingMat, sx * 4.25, 9.35, 0.95));
  }

  return g;
}

export function snowman() {
  const g = new THREE.Group();
  const snowMat = paint(PALETTE.icing, { rough: 0.78 });
  const berryMat = paint(PALETTE.berry, { rough: 0.55 });
  const plumMat = paint(PALETTE.plum, { rough: 0.6 });
  const stickMat = paint(PALETTE.cocoa, { rough: 0.88 });
  const carrotMat = paint(PALETTE.carrot, { rough: 0.52 });
  const goldMat = paint(PALETTE.gold, GOLD_OPTS);

  const addBall = (r, cy, squashY = 0.9) => {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const a = -Math.PI / 2 + (i / 12) * Math.PI;
      pts.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r * squashY]);
    }
    const ball = mesh(lathe(pts, 24), snowMat, 0, cy, 0);
    g.add(ball);
  };

  // Three stacked snowballs (bottom resting cleanly at y = 0)
  addBall(8.5, 7.6, 0.9);
  addBall(6.5, 19.0, 0.9);
  addBall(4.7, 27.6, 0.92);

  // Cozy berry scarf around neck + two dangling front ends
  const scarfPts = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    scarfPts.push([Math.cos(a) * 4.75, 23.6 + Math.sin(a * 2) * 0.2, Math.sin(a) * 4.75]);
  }
  g.add(mesh(wire(scarfPts, 1.15, 24, 10, true), berryMat));
  g.add(mesh(wire([[2.2, 23.4, 4.3], [2.8, 19.2, 6.2], [2.3, 15.2, 6.8]], 0.95, 10, 8), berryMat));
  capEnd(g, [2.3, 15.2, 6.8], [-0.5, -4, 0.6], 0.95, berryMat, 10);
  g.add(mesh(wire([[-0.6, 23.2, 4.6], [-0.2, 20.5, 6.2], [0.4, 17.6, 6.7]], 0.85, 8, 8), berryMat));
  capEnd(g, [0.4, 17.6, 6.7], [0.6, -2.9, 0.5], 0.85, berryMat, 10);

  // Carrot nose pointing +z
  const nose = mesh(cyl(0.12, 0.92, 4.2, 20), carrotMat, 0, 27.7, 6.2);
  nose.rotation.x = Math.PI / 2 - 0.08;
  g.add(nose);

  // Coal eyes, smile, and torso buttons
  const coalGeo = lathe([[0, -0.45], [0.48, 0], [0, 0.45]], 20);
  for (const sx of [-1, 1]) {
    g.add(mesh(coalGeo, stickMat, sx * 1.65, 28.9, 4.25));
  }
  for (let i = -2; i <= 2; i++) {
    const mx = i * 0.72;
    const my = 26.2 + i * i * 0.14;
    const dot = mesh(coalGeo, stickMat, mx, my, 4.45 - i * i * 0.08);
    dot.scale.setScalar(0.65);
    g.add(dot);
  }
  for (const by of [20.6, 17.6, 11.4]) {
    const bz = by > 14 ? 6.25 - Math.abs(by - 19) * 0.2 : 7.8;
    const btn = mesh(coalGeo, stickMat, 0, by, bz);
    btn.scale.setScalar(1.15);
    g.add(btn);
  }

  // Stick arms reaching +-11 (22 wide total)
  for (const side of [-1, 1]) {
    const armPts = [
      [side * 5.2, 20.2, 0],
      [side * 8.2, 22.0 + side * 0.3, 0.6],
      [side * 10.7, 23.6 + side * 0.4, 1.0],
    ];
    g.add(mesh(wire(armPts, 0.42, 10, 8), stickMat));
    capEnd(g, armPts[2], [side * 2.5, 1.6, 0.4], 0.42, stickMat, 8);
    // Twig fork
    const twigPts = [
      [side * 8.9, 22.4 + side * 0.3, 0.7],
      [side * 9.8, 24.4 + side * 0.4, 0.4],
    ];
    g.add(mesh(wire(twigPts, 0.26, 6, 6), stickMat));
    capEnd(g, twigPts[1], [side * 0.9, 2.0, -0.3], 0.26, stickMat, 8);
  }

  // Top hat tilted slightly for charm, reaching y = 36
  const hat = new THREE.Group();
  hat.position.set(0, 31.1, 0);
  hat.rotation.z = -0.07;
  hat.rotation.x = 0.04;
  hat.add(mesh(cyl(6.2, 6.2, 0.65, 24), plumMat, 0, 0.3, 0));
  hat.add(mesh(cyl(4.2, 3.85, 4.4, 24), plumMat, 0, 2.6, 0));
  hat.add(mesh(cyl(3.96, 3.92, 0.95, 24), berryMat, 0, 1.15, 0));
  hat.add(mesh(box(1.1, 1.1, 0.25, 0.05), goldMat, 0, 1.15, 3.92));
  g.add(hat);

  return g;
}

export function pine(size = 1) {
  const g = new THREE.Group();
  const trunkMat = paint(PALETTE.cocoa, { rough: 0.85 });
  const pineMat = paint(PALETTE.pine, { rough: 0.68 });
  const snowMat = paint(PALETTE.icing, { rough: 0.72 });
  const lightMat = paint('#FFD27A', { rough: 0.2, glow: 4 });
  const goldMat = paint(PALETTE.gold, GOLD_OPTS);

  // Trunk with root flare resting on y = 0
  const trunkProfile = [
    [0, 0], [4.2, 0], [3.6, 1.2], [2.4, 3.5], [2.0, 9.5], [0, 9.5],
  ];
  g.add(mesh(lathe(trunkProfile, 20), trunkMat));

  // Four snowy foliage layers (height up to 34.8, outer radius 14)
  const tiers = [
    { y0: 6.5, h: 11.2, r: 14.0, snowFrac: 0.54 },
    { y0: 13.6, h: 10.2, r: 11.2, snowFrac: 0.56 },
    { y0: 20.2, h: 9.2, r: 8.4, snowFrac: 0.58 },
    { y0: 25.8, h: 9.2, r: 5.5, snowFrac: 0.62 },
  ];

  const bulbGeo = lathe([[0, -0.52], [0.46, -0.15], [0.44, 0.22], [0, 0.5]], 12);
  const sockGeo = cyl(0.24, 0.3, 0.35, 10);

  tiers.forEach((t, ti) => {
    // Pine green cone tier with scalloped underside
    const greenProfile = [
      [0, t.y0 + 1.2],
      [t.r * 0.75, t.y0 + 0.5],
      [t.r, t.y0],
      [0, t.y0 + t.h],
    ];
    g.add(mesh(lathe(greenProfile, 22), pineMat));

    // Thick scalloped snow cap draped cleanly OVER the outer top of the tier
    const fBase = 1 - t.snowFrac;
    const syBase = t.y0 + t.h * fBase;
    const srGreen = t.r * (1 - fBase);
    const srBase = srGreen + 0.45;
    const srMid = t.r * 0.28 + 0.45;
    const snowGeo = lathe([
      [srGreen - 0.35, syBase - 0.35],
      [srBase, syBase],
      [srMid, t.y0 + t.h * 0.72],
      [0, t.y0 + t.h + 0.4],
    ], 22);
    const pos = snowGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      if (r > srBase * 0.78) {
        pos.setY(i, pos.getY(i) + Math.sin(Math.atan2(x, z) * 6 + ti) * 0.5);
      }
    }
    snowGeo.computeVertexNormals();
    g.add(mesh(snowGeo, snowMat));

    // Small glowing lights (glow 4, #FFD27A) around the pine skirt
    const lightCount = 4 - Math.floor(ti / 2);
    for (let li = 0; li < lightCount; li++) {
      const az = (li / lightCount) * Math.PI * 2 + ti * 0.9;
      const lr = t.r * 0.88;
      const ly = t.y0 + t.h * 0.14;
      const lx = Math.sin(az) * lr;
      const lz = Math.cos(az) * lr;
      g.add(mesh(sockGeo, goldMat, lx, ly + 0.25, lz));
      g.add(mesh(bulbGeo, lightMat, lx, ly - 0.15, lz));
    }
  });

  // Top gold star reaching y = 40
  g.add(mesh(cyl(0.45, 0.7, 1.4, 12), goldMat, 0, 35.1, 0));
  const star = mesh(slab(starOutline(2.65, 1.15), 0.7, 0.12), goldMat, 0, 37.3, -0.35);
  g.add(star);

  g.scale.setScalar(size);
  return g;
}

export function nutcracker() {
  const g = new THREE.Group();
  const berryMat = paint(PALETTE.berry, { rough: 0.42, coat: 0.2 });
  const plumMat = paint(PALETTE.plum, { rough: 0.5 });
  const goldMat = paint(PALETTE.gold, GOLD_OPTS);
  const icingMat = paint(PALETTE.icing, { rough: 0.65 });
  const woodMat = paint(PALETTE.gingerbread, { rough: 0.65 });
  const cocoaMat = paint(PALETTE.cocoa, { rough: 0.7 });

  // Stepped pedestal base (15.6 wide x 3.2 tall x 13.8 deep)
  g.add(mesh(box(15.6, 1.4, 13.8, 0.35), plumMat, 0, 0.7, 0));
  g.add(mesh(box(14.0, 1.0, 12.2, 0.25), goldMat, 0, 1.9, 0));
  g.add(mesh(box(12.6, 1.0, 10.8, 0.25), plumMat, 0, 2.7, 0));

  // Boots & legs (y = 3.2..15.2)
  for (const sx of [-1, 1]) {
    g.add(mesh(cyl(2.05, 2.25, 6.2, 20), cocoaMat, sx * 2.7, 6.2, 0));
    g.add(mesh(box(4.2, 2.4, 6.0, 0.6), cocoaMat, sx * 2.7, 4.4, 0.9));
    g.add(mesh(cyl(2.2, 2.15, 0.9, 20), goldMat, sx * 2.7, 9.2, 0));
    g.add(mesh(cyl(1.85, 1.95, 5.8, 20), icingMat, sx * 2.7, 12.4, 0));
  }

  // Uniform tunic (y = 15..27.5)
  g.add(mesh(box(11.4, 12.2, 8.8, 0.9), berryMat, 0, 21.1, 0));
  // Coattails behind
  g.add(mesh(box(10.6, 5.4, 1.4, 0.35), berryMat, 0, 14.5, -3.7));
  // Gold belt & buckle
  g.add(mesh(box(11.75, 1.5, 9.15, 0.2), cocoaMat, 0, 17.5, 0));
  g.add(mesh(box(2.8, 2.1, 0.45, 0.15), goldMat, 0, 17.5, 4.65));
  // Gold chest frogs across +z
  for (const fy of [24.6, 22.4, 20.2]) {
    g.add(mesh(box(6.4, 0.55, 0.35, 0.12), goldMat, 0, fy, 4.45));
    for (const bx of [-3.2, 3.2]) {
      const btn = makeCandyButton(0.45, goldMat, 12);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(bx, fy, 4.55);
      g.add(btn);
    }
  }

  // Shoulder epaulets & arms reaching +-8 (16 wide total)
  for (const sx of [-1, 1]) {
    g.add(mesh(cyl(2.1, 1.6, 1.4, 20), goldMat, sx * 6.0, 26.8, 0));
    g.add(mesh(cyl(1.55, 1.45, 9.6, 20), berryMat, sx * 6.4, 21.6, 0));
    g.add(mesh(cyl(1.65, 1.65, 1.0, 20), goldMat, sx * 6.4, 16.8, 0));
    g.add(mesh(lathe([[0, -1.3], [1.45, 0], [0, 1.3]], 20), icingMat, sx * 6.4, 15.6, 0));
  }

  // Head & sculpted beard/mustache/jaw (y = 27.2..35.2)
  g.add(mesh(cyl(4.5, 4.6, 8.0, 22), woodMat, 0, 31.2, 0));
  // Recessed dark mouth & teeth
  g.add(mesh(box(4.6, 1.8, 1.0, 0.15), cocoaMat, 0, 28.9, 4.2));
  g.add(mesh(box(4.0, 0.7, 0.6, 0.1), icingMat, 0, 29.3, 4.5));
  // Fluffy white beard draping onto chest + handlebar mustache
  const beardOutline = [
    [-2.8, 0], [-1.8, -5.8], [0, -6.8], [1.8, -5.8], [2.8, 0],
  ];
  g.add(mesh(slab(beardOutline, 1.5, 0.25), icingMat, 0, 28.3, 4.0));
  const stachePts = [
    [-3.8, 29.8, 4.8], [-2.0, 30.4, 5.1], [0, 30.0, 5.2], [2.0, 30.4, 5.1], [3.8, 29.8, 4.8],
  ];
  g.add(mesh(wire(stachePts, 0.62, 16, 8), icingMat));
  capEnd(g, stachePts[0], [-1.8, -0.6, -0.3], 0.62, icingMat, 10);
  capEnd(g, stachePts[4], [1.8, -0.6, -0.3], 0.62, icingMat, 10);

  // Nose, rosy cheeks, eyes & bushy eyebrows
  const nose = mesh(cyl(0.45, 0.85, 2.0, 20), woodMat, 0, 31.5, 4.9);
  nose.rotation.x = Math.PI / 2;
  g.add(nose);
  for (const sx of [-1, 1]) {
    g.add(mesh(lathe([[0, -0.45], [0.85, 0], [0, 0.45]], 14), berryMat, sx * 2.5, 30.9, 4.15));
    g.add(mesh(lathe([[0, -0.4], [0.55, 0], [0, 0.4]], 14), cocoaMat, sx * 1.6, 32.6, 4.35));
    const brow = mesh(box(1.9, 0.65, 0.7, 0.2), icingMat, sx * 1.6, 33.6, 4.45);
    brow.rotation.z = -sx * 0.14;
    g.add(brow);
  }

  // Tall shako hat reaching y = 46 (crown + gold visor + front emblem + plume)
  const hatGeo = taper(cyl(4.9, 4.9, 9.6, 24), 1.15, 1.15);
  g.add(mesh(hatGeo, plumMat, 0, 39.8, 0));
  g.add(mesh(cyl(5.2, 5.2, 1.0, 24), goldMat, 0, 35.3, 0));
  // Front visor peak (+z within z <= 7)
  g.add(mesh(cyl(5.4, 5.6, 0.6, 22), cocoaMat, 0, 34.9, 1.2));
  // Gold front medallion & top plume reaching y = 46.0
  const badge = makeCandyButton(1.4, goldMat, 20);
  badge.rotation.x = Math.PI / 2;
  badge.position.set(0, 40.2, 5.2);
  g.add(badge);
  g.add(mesh(lathe([[0, 0], [1.2, 0.4], [1.35, 1.1], [0.8, 1.65], [0, 1.8]], 20), goldMat, 0, 44.2, 0));

  return g;
}

export function sugarTrain() {
  const g = new THREE.Group();
  const liquoriceMat = paint(PALETTE.liquorice, { rough: 0.25, coat: 0.6 });
  const biscuitMat = paint(PALETTE.gingerbread, { rough: 0.72 });
  const waferMat = paint(PALETTE.gold, { rough: 0.62 });
  const cocoaMat = paint(PALETTE.cocoa, { rough: 0.55 });
  const icingMat = paint(PALETTE.icing, { rough: 0.5 });
  const berryMat = paint(PALETTE.berry, { rough: 0.35, coat: 0.4 });
  const glowMat = paint('#FFC66B', { rough: 0.2, glow: 4 });

  // Cocoa chocolate chassis bar running along x (-11.2 to +11.2)
  g.add(mesh(box(22.0, 1.6, 7.6, 0.25), cocoaMat, 0, 3.0, 0));

  // Candy cowcatcher at front (+x up to x = +12.0)
  const cow = mesh(taper(box(2.6, 2.2, 8.2, 0.2), 0.5, 0.65, -0.5), berryMat, 10.7, 1.7, 0);
  g.add(cow);
  for (const cz of [-2.4, 0, 2.4]) {
    g.add(mesh(box(2.4, 0.45, 0.7, 0.1), icingMat, 10.8, 1.7, cz));
  }
  // Rear bumper block (-x reaching x = -12.0)
  g.add(mesh(box(1.4, 1.5, 8.4, 0.25), berryMat, -11.3, 2.6, 0));

  // Liquorice wheels resting on y = 0 (2 pairs big drive wheels, 1 pair pilot wheels)
  const addWheelPair = (wx, r, hubColorMat) => {
    const tireGeo = lathe([
      [r * 0.42, -0.65], [r, -0.65], [r, 0.65], [r * 0.42, 0.65], [r * 0.42, -0.65],
    ], 22);
    for (const sz of [-1, 1]) {
      const w = mesh(tireGeo, liquoriceMat, wx, r, sz * 4.4);
      w.rotation.x = Math.PI / 2;
      g.add(w);
      const hub = mesh(cyl(r * 0.48, r * 0.48, 0.9, 20), hubColorMat, wx, r, sz * 4.45);
      hub.rotation.x = Math.PI / 2;
      g.add(hub);
    }
    // Axle
    const axle = mesh(cyl(0.55, 0.55, 8.8, 12), cocoaMat, wx, r, 0);
    axle.rotation.x = Math.PI / 2;
    g.add(axle);
  };

  addWheelPair(-6.2, 2.6, icingMat);
  addWheelPair(-0.2, 2.6, icingMat);
  addWheelPair(6.5, 1.85, berryMat);

  // Connecting candy rod along both sides (outer z <= 5.4, width <= 10.8)
  for (const sz of [-1, 1]) {
    g.add(mesh(box(7.8, 0.6, 0.35, 0.1), berryMat, -3.2, 2.6, sz * 5.15));
  }

  // Biscuit boiler body along x (x = -1.6 to +9.8, radius 3.85)
  const boiler = mesh(cyl(3.85, 3.85, 11.4, 24), biscuitMat, 4.1, 7.2, 0);
  boiler.rotation.z = Math.PI / 2;
  g.add(boiler);

  // Frosted icing boiler bands (raised 0.12 proud)
  for (const bx of [-0.6, 3.6, 7.8]) {
    const band = mesh(cyl(3.98, 3.98, 0.65, 24), icingMat, bx, 7.2, 0);
    band.rotation.z = Math.PI / 2;
    g.add(band);
  }

  // Dark cocoa front boiler face & glowing headlamp at +x
  const noseFace = mesh(cyl(3.6, 3.85, 0.7, 24), cocoaMat, 9.9, 7.2, 0);
  noseFace.rotation.z = Math.PI / 2;
  g.add(noseFace);
  const lamp = mesh(cyl(0.95, 0.95, 0.9, 20), glowMat, 10.35, 8.2, 0);
  lamp.rotation.z = Math.PI / 2;
  g.add(lamp);

  // Smokestack & marshmallow puff reaching y = 15.0
  g.add(mesh(lathe([[0, 0], [1.1, 0], [1.55, 3.5], [1.3, 4.0], [0, 4.0]], 20), cocoaMat, 6.8, 10.4, 0));
  const puff = mesh(lathe([[0, 0], [1.4, 0.3], [1.55, 1.0], [0.95, 1.55], [0, 1.7]], 20), icingMat, 6.8, 13.3, 0);
  g.add(puff);
  // Candy steam dome
  g.add(mesh(lathe([[0, 0], [1.35, 0], [1.2, 1.1], [0, 1.6]], 20), berryMat, 2.2, 10.6, 0));

  // Wafer cab (x = -10.8 to -1.4, y = 3.8 to 14.2, z in [-4.5, 4.5])
  g.add(mesh(box(9.4, 9.8, 9.0, 0.35), waferMat, -6.1, 8.7, 0));
  // Raised criss-cross wafer ribs on cab sides (using slim slabs)
  const hRibGeo = slab([[-4.4, -0.22], [4.4, -0.22], [4.4, 0.22], [-4.4, 0.22]], 0.22, 0);
  const vRibGeo = slab([[-0.22, -4.4], [0.22, -4.4], [0.22, 4.4], [-0.22, 4.4]], 0.22, 0);
  for (const sz of [-1, 1]) {
    for (const ry of [5.4, 7.6, 9.8, 12.0]) {
      g.add(mesh(hRibGeo, biscuitMat, -6.1, ry, sz * 4.52 - (sz < 0 ? 0.22 : 0)));
    }
    for (const rx of [-9.4, -7.2, -5.0, -2.8]) {
      g.add(mesh(vRibGeo, biscuitMat, rx, 8.7, sz * 4.52 - (sz < 0 ? 0.22 : 0)));
    }
    // Cocoa window panel on each side
    g.add(mesh(box(3.4, 3.2, 0.35, 0.15), cocoaMat, -6.1, 10.8, sz * 4.56));
  }
  // Icing roof on cab peaking near y = 14.8
  g.add(mesh(box(10.6, 1.3, 10.2, 0.45), icingMat, -6.1, 14.1, 0));

  return g;
}

export function snowGlobe() {
  const g = new THREE.Group();
  const baseMat = paint(PALETTE.cocoa, { rough: 0.48, coat: 0.2 });
  const goldMat = paint(PALETTE.gold, GOLD_OPTS);
  const glassMat = paint(PALETTE.icyWhite, { rough: 0.05, coat: 1 });
  const snowMat = paint(PALETTE.icing, { rough: 0.72 });
  const gingerMat = paint(PALETTE.gingerbread, { rough: 0.76 });
  const pineMat = paint(PALETTE.pine, { rough: 0.65 });
  const berryMat = paint(PALETTE.berry, { rough: 0.4 });
  const glowMat = paint('#FFC66B', { rough: 0.2, glow: 5 });

  // Turned pedestal base: radius 15 and 9 tall (y = 0..9)
  const baseProfile = [
    [0, 0], [15.0, 0], [15.0, 1.6], [14.2, 2.5], [12.9, 4.2],
    [12.3, 6.2], [12.9, 7.6], [12.6, 9.0], [10.4, 9.0], [5.1, 7.8], [0, 7.8],
  ];
  g.add(mesh(lathe(baseProfile, 28), baseMat));

  // Gold decorative trim ring around base (raised 0.12 proud)
  const trimProfile = [
    [12.35, 6.3], [12.65, 6.5], [12.65, 7.1], [12.35, 7.3], [12.35, 6.3],
  ];
  g.add(mesh(lathe(trimProfile, 28), goldMat));

  // Glass-look icy-white sphere: radius 14 centered at y = 22 -> total height 36
  const sphereR = 14.0;
  const sphereY = 22.0;
  const spherePts = [];
  for (let i = 0; i <= 18; i++) {
    const a = -Math.PI / 2 + (i / 18) * Math.PI;
    spherePts.push([Math.max(0, Math.cos(a) * sphereR), sphereY + Math.sin(a) * sphereR]);
  }
  g.add(mesh(lathe(spherePts, 28), glassMat));

  // Helper to place relief miniature props cleanly onto the outside front (+z) of the sphere
  const placeOnGlobe = (obj, lon, lat, sink = 0.5) => {
    const r = sphereR - sink;
    const nx = Math.cos(lat) * Math.sin(lon);
    const ny = Math.sin(lat);
    const nz = Math.cos(lat) * Math.cos(lon);
    obj.position.set(nx * r, sphereY + ny * r, nz * r);
    obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, ny, nz));
    g.add(obj);
  };

  // Raised snowy hill mound on the front face
  const hill = mesh(lathe([[0, 0], [5.6, 0], [4.6, 0.75], [2.2, 1.35], [0, 1.55]], 22), snowMat);
  placeOnGlobe(hill, 0.02, -0.08, 0.85);

  // Tiny gingerbread house raised on the front-left of the globe (stays within base radius 15)
  const miniHouse = new THREE.Group();
  const mhWalls = mesh(slab([[-1.4, 0], [1.4, 0], [1.4, 1.6], [0, 3.0], [-1.4, 1.6]], 1.4, 0.05), gingerMat, 0, 0, -0.7);
  miniHouse.add(mhWalls);
  miniHouse.add(mesh(box(0.5, 0.9, 0.5, 0.05), baseMat, -0.75, 2.7, 0.1));
  for (const s of [-1, 1]) {
    const rPanel = mesh(box(2.3, 0.28, 1.8, 0.06), snowMat, s * 0.82, 2.2, 0);
    rPanel.rotation.z = -s * 0.78;
    miniHouse.add(rPanel);
  }
  miniHouse.add(mesh(box(0.65, 0.9, 0.2, 0.04), berryMat, 0, 0.5, 0.75));
  miniHouse.add(mesh(box(0.65, 0.65, 0.2, 0.04), glowMat, 0, 1.75, 0.75));
  miniHouse.rotation.y = 0.28;
  placeOnGlobe(miniHouse, -0.18, 0.02, 0.45);

  // Tiny snowy pine tree raised on the front-right of the globe (relief height ~1.5)
  const miniTree = new THREE.Group();
  miniTree.add(mesh(cyl(0.28, 0.36, 0.6, 10), baseMat, 0, 0.25, 0));
  for (let i = 0; i < 3; i++) {
    const ty = 0.35 + i * 0.35;
    const tr = 1.25 - i * 0.28;
    miniTree.add(mesh(lathe([[0, ty], [tr, ty], [0, ty + 0.65]], 16), pineMat));
    miniTree.add(mesh(lathe([[tr * 0.6, ty + 0.25], [tr * 0.72, ty + 0.3], [0, ty + 0.7]], 16), snowMat));
  }
  miniTree.add(mesh(lathe([[0, 1.65], [0.28, 1.8], [0, 1.98]], 10), goldMat));
  placeOnGlobe(miniTree, 0.2, 0.01, 0.45);

  return g;
}

export function cocoa() {
  const g = new THREE.Group();
  const mugMat = paint(PALETTE.berry, { rough: 0.25, coat: 0.6 });
  const icingMat = paint(PALETTE.icing, { rough: 0.45, coat: 0.3 });
  const cocoaMat = paint(PALETTE.cocoa, { rough: 0.14, coat: 0.7 });
  const marshmallowMat = paint(PALETTE.icing, { rough: 0.78 });
  const cinnamonMat = paint(PALETTE.gingerbread, { rough: 0.75 });

  // Foot ring resting on y = 0 + mug body (radius 12, height 20)
  const footProfile = [
    [0, 0.25], [9.4, 0.25], [9.8, 0], [11.1, 0], [11.5, 0.45], [11.5, 1.8], [0, 1.8],
  ];
  g.add(mesh(lathe(footProfile, 26), icingMat));

  const bodyProfile = [
    [0, 1.4], [11.5, 1.4], [11.95, 2.4], [12.0, 3.8],
    [12.0, 18.8], [11.88, 19.45], [11.45, 19.88], [10.95, 20.0],
    [10.45, 19.85], [10.2, 19.3], [10.15, 16.5], [10.0, 4.2], [8.6, 2.8], [0, 2.6],
  ];
  g.add(mesh(lathe(bodyProfile, 26), mugMat));

  // Decorative icing band raised 0.08 proud
  const bandProfile = [
    [11.88, 13.8], [12.08, 13.95], [12.08, 15.5], [11.88, 15.65], [11.88, 13.8],
  ];
  g.add(mesh(lathe(bandProfile, 26), icingMat));

  // Handle toward -x
  const handlePts = [
    [-11.0, 15.6, 0],
    [-13.4, 16.2, 0],
    [-17.8, 16.0, 0],
    [-19.5, 13.2, 0],
    [-19.4, 9.5, 0],
    [-17.6, 5.8, 0],
    [-14.4, 4.2, 0],
    [-11.0, 4.6, 0],
  ];
  const handle = mesh(wire(handlePts, 1.35, 24, 12), mugMat);
  handle.scale.set(1, 1, 1.15);
  g.add(handle);

  // Hot cocoa surface inside mug
  g.add(mesh(cyl(10.22, 10.22, 0.45, 26), cocoaMat, 0, 17.2, 0));

  // Bobbing mini soft marshmallows in the cocoa
  const mProfile = [
    [0, 0], [1.15, 0.03], [1.48, 0.25], [1.54, 0.7],
    [1.5, 1.5], [1.44, 2.1], [1.1, 2.38], [0, 2.4],
  ];
  const mGeo = lathe(mProfile, 20);
  const mConfigs = [
    { x: -3.2, y: 16.4, z: 2.2, rx: 0.22, rz: -0.18 },
    { x: 1.5, y: 16.5, z: 3.4, rx: -0.15, rz: 0.25 },
    { x: 3.8, y: 16.3, z: -1.8, rx: 0.12, rz: 0.3 },
    { x: -1.2, y: 16.6, z: -3.2, rx: -0.25, rz: -0.12 },
    { x: -4.8, y: 16.2, z: -1.5, rx: 0.18, rz: -0.22 },
  ];
  for (const mc of mConfigs) {
    const mm = mesh(mGeo, marshmallowMat, mc.x, mc.y, mc.z);
    mm.rotation.set(mc.rx, 0, mc.rz);
    g.add(mm);
  }

  // Curled cinnamon stick leaning from cocoa up to total height 27
  const scrollPts = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const a = t * Math.PI * 2.55;
    const r = 0.25 + t * 0.78;
    scrollPts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  for (let i = 18; i >= 0; i--) {
    const t = i / 18;
    const a = t * Math.PI * 2.55;
    const r = 0.12 + t * 0.65;
    scrollPts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const stick = new THREE.Group();
  stick.position.set(2.4, 16.2, -0.4);
  stick.rotation.z = -0.44;
  stick.rotation.x = 0.14;
  const stickMesh = mesh(slab(scrollPts, 12.1, 0), cinnamonMat, 0, 0, 0);
  stickMesh.rotation.x = -Math.PI / 2;
  stick.add(stickMesh);
  g.add(stick);

  return g;
}

export function pretzel() {
  const g = new THREE.Group();
  const doughMat = paint(PALETTE.gingerbread, { rough: 0.35, coat: 0.45 });
  const saltMat = paint(PALETTE.icing, { rough: 0.3, coat: 0.4, flat: true });

  // Continuous twisted pretzel rope lying flat (20 x 3 x 16)
  const r = 1.15;
  const pts = [
    [-4.8, 1.35, -3.2],
    [-2.0, 1.15, 0.2],
    [3.2, 1.15, 5.4],
    [7.2, 1.15, 6.4],
    [8.75, 1.15, 2.5],
    [8.7, 1.15, -2.7],
    [5.2, 1.15, -6.75],
    [0.0, 1.15, -5.0],
    [-5.2, 1.15, -6.75],
    [-8.7, 1.15, -2.7],
    [-8.75, 1.15, 2.5],
    [-7.2, 1.15, 6.4],
    [-3.2, 1.15, 5.4],
    [0.0, 1.85, 0.6],
    [4.8, 1.35, -3.2],
  ];
  g.add(mesh(wire(pts, r, 60, 20), doughMat));
  capEnd(g, pts[0], [-2.8, -0.2, -3.4], r, doughMat, 20);
  capEnd(g, pts[pts.length - 1], [2.8, -0.2, -3.4], r, doughMat, 20);

  // Coarse white salt crystals embedded on top surface
  const saltGeo = cyl(0.28, 0.32, 0.32, 4);
  const saltSpots = [
    [0, 2.9, 0.6], [-5.2, 2.25, -6.5], [5.2, 2.25, -6.5],
    [-8.6, 2.25, -2.4], [8.6, 2.25, -2.4], [-8.4, 2.25, 2.5], [8.4, 2.25, 2.5],
    [-5.8, 2.25, 5.8], [5.8, 2.25, 5.8], [-2.8, 2.25, 4.6], [2.8, 2.25, 4.6],
    [-1.4, 2.25, -5.2], [1.6, 2.25, -5.3], [-4.1, 2.4, -2.9], [4.1, 2.4, -2.9],
  ];
  saltSpots.forEach(([sx, sy, sz], i) => {
    const s = mesh(saltGeo, saltMat, sx, sy, sz);
    s.rotation.set(0.2 * (i % 3), i * 0.7, 0.15 * ((i + 1) % 3));
    g.add(s);
  });

  return g;
}

export function icicleFringe(length = 60) {
  const g = new THREE.Group();
  const iceMat = paint(PALETTE.ice, { rough: 0.1, coat: 0.85 });
  const snowMat = paint(PALETTE.icing, { rough: 0.72 });

  // Top snowy cornice bar running along x from y = 0 down to y = -1.2
  const bar = mesh(slab(roundedRectOutline(length, 2.4, 0.7, 2), 1.0, 0.12), snowMat, 0, -0.12, 0);
  bar.rotation.x = Math.PI / 2;
  g.add(bar);

  // Hanging row of icicles from y = -0.4 down to at most y = -9.0
  const count = Math.max(4, Math.round(length / 2.65));
  const step = (length - 2.0) / Math.max(1, count - 1);

  for (let i = 0; i < count; i++) {
    const ix = -length / 2 + 1.0 + i * step;
    const iz = ((i % 3) - 1) * 0.35;
    // Varied lengths between 3.6 and 8.8 (always >= -9.0)
    const pattern = [8.7, 4.8, 7.1, 3.8, 8.9, 5.6, 6.4, 4.2];
    const drop = pattern[i % pattern.length];
    const r = 0.55 + (drop / 9.0) * 0.55;

    const icicleProfile = [
      [0, -drop],
      [r * 0.25, -drop * 0.65],
      [r * 0.58, -drop * 0.35],
      [r * 0.88, -1.2],
      [r, -0.4],
      [0, -0.4],
    ];
    g.add(mesh(lathe(icicleProfile, 20), iceMat, ix, 0, iz));
  }

  return g;
}
