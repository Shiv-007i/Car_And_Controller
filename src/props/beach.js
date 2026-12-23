import * as THREE from 'three/webgpu';
import { paint, mesh, cyl, lathe, wire, slab, taper } from '../shapes.js';

const PALETTE = {
  sand: '#F2D6A2',
  wetSand: '#C9A36B',
  seaFoam: '#EAF7F2',
  coral: '#FF7A5C',
  aqua: '#37B7C3',
  sunny: '#FFD04A',
  watermelon: '#EE4B6A',
  white: '#FFFDF5',
  palm: '#3F9A5B',
  navy: '#22386B',
  wood: '#8A5A36',
  darkWood: '#6E472B',
  waffle: '#E2B06E',
  waffleRim: '#C88F4A',
  lampGlow: '#FFE7B0',
};

/** Closed rounded-corner rectangle outline centred at (0, 0). */
function roundedRectOutline(w, h, r, segs = 2) {
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.48, hh * 0.48);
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

/** 2D star outline centred at (0, 0). */
function starOutline(outerR, innerR, points = 5) {
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/** Closed end-cap for an exposed wire endpoint at `pos` pointing along `dir`. */
function capWireEnd(group, pos, dir, radius, material) {
  const cap = mesh(cyl(radius, radius, radius * 0.5, 8), material, ...pos);
  cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
  group.add(cap);
}

/** Build a single spherical 60-degree beach-ball wedge with slight panel puff. */
function makeBallPanel(radius, latMin, latMax, lonSegs = 4, latSegs = 6) {
  const positions = [];
  const indices = [];
  const stride = lonSegs + 1;

  for (let j = 0; j <= latSegs; j++) {
    const v = j / latSegs;
    const lat = latMin + v * (latMax - latMin);
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    for (let i = 0; i <= lonSegs; i++) {
      const u = i / lonSegs;
      const theta = u * (Math.PI / 3);
      const seam = Math.sin(u * Math.PI) * 0.014;
      const r = radius * (0.986 + seam);
      positions.push(
        r * cosLat * Math.sin(theta),
        r * sinLat,
        r * cosLat * Math.cos(theta)
      );
    }
  }

  for (let j = 0; j < latSegs; j++) {
    for (let i = 0; i < lonSegs; i++) {
      const a = j * stride + i;
      const b = a + 1;
      const c = (j + 1) * stride + i + 1;
      const d = (j + 1) * stride + i;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Shared low-poly 6-panel beach ball builder (under 900 triangles). */
function makeBeachBall(radius) {
  const g = new THREE.Group();
  const panelColors = [
    PALETTE.coral,
    PALETTE.sunny,
    PALETTE.aqua,
    PALETTE.watermelon,
    PALETTE.palm,
    PALETTE.navy,
  ];
  const whiteMat = paint(PALETTE.white, { rough: 0.25, coat: 0.7 });
  const ball = new THREE.Group();
  ball.position.set(0, radius, 0);
  ball.rotation.set(-0.22, 0.35, 0.28);

  const latMax = THREE.MathUtils.degToRad(66);
  const panelGeo = makeBallPanel(radius, -latMax, latMax, 4, 6);
  for (let i = 0; i < 6; i++) {
    const p = mesh(panelGeo, paint(panelColors[i], { rough: 0.25, coat: 0.7 }));
    p.rotation.y = (i / 6) * Math.PI * 2;
    ball.add(p);
  }

  // White polar caps proud by >= 0.05 over the panel boundary
  const capOffset = 0.06;
  const capPts = [];
  const capSteps = 3;
  const startLat = THREE.MathUtils.degToRad(64);
  for (let i = 0; i <= capSteps; i++) {
    const lat = startLat + (i / capSteps) * (Math.PI / 2 - startLat);
    capPts.push([Math.max(0, Math.cos(lat) * (radius + capOffset)), Math.sin(lat) * (radius + capOffset)]);
  }
  const capGeo = lathe([[0, Math.sin(startLat) * (radius * 0.9)], ...capPts], 24);
  ball.add(mesh(capGeo, whiteMat));
  const botCap = mesh(capGeo, whiteMat);
  botCap.rotation.x = Math.PI;
  ball.add(botCap);

  // Subtle inflation plug on one panel
  const plug = mesh(cyl(radius * 0.07, radius * 0.08, radius * 0.04, 10), whiteMat, 0, 0, radius + 0.05);
  plug.rotation.x = Math.PI / 2;
  ball.add(plug);

  g.add(ball);
  return g;
}

/** 5-armed organic starfish BufferGeometry (resting on y = 0, ~270 tris). */
function makeStarfishGeometry(outerR, innerR, height) {
  const segs = 30;
  const radialRings = 4;
  const positions = [];
  const indices = [];

  // Arm angular offsets for slight organic asymmetry
  const armWiggles = [0, 0.06, -0.05, 0.04, -0.06];
  const armScale = [1.0, 0.97, 1.01, 0.98, 0.99];

  // Center apex (index 0)
  positions.push(0, height, 0);

  for (let rIdx = 1; rIdx <= radialRings; rIdx++) {
    const t = rIdx / radialRings;
    for (let i = 0; i < segs; i++) {
      const angBase = (i / segs) * Math.PI * 2;
      const armIdx = Math.floor((i / segs) * 5) % 5;
      const ang = angBase + armWiggles[armIdx] * t * 0.6;
      const starWave = Math.pow((Math.cos(angBase * 5) + 1) * 0.5, 1.5);
      const rEdge = (innerR + (outerR - innerR) * starWave) * armScale[armIdx];
      const r = rEdge * t;
      const yProfile = Math.cos(t * Math.PI * 0.5);
      const ridgeBoost = starWave * 0.28 * (1 - t) * t * 4;
      const y = rIdx === radialRings ? 0 : Math.max(0.08, height * (0.18 + 0.82 * yProfile) + ridgeBoost);
      positions.push(Math.sin(ang) * r, y, Math.cos(ang) * r);
    }
  }

  // Bottom center (last vertex)
  const bottomCenter = positions.length / 3;
  positions.push(0, 0, 0);

  // Ring 0 -> 1 triangles (top apex fan)
  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs;
    indices.push(0, 1 + i, 1 + next);
  }
  // Outer radial rings
  for (let rIdx = 1; rIdx < radialRings; rIdx++) {
    const r0 = 1 + (rIdx - 1) * segs;
    const r1 = 1 + rIdx * segs;
    for (let i = 0; i < segs; i++) {
      const next = (i + 1) % segs;
      indices.push(r0 + i, r1 + i, r1 + next, r0 + i, r1 + next, r0 + next);
    }
  }
  // Bottom disc closure
  const outerRingStart = 1 + (radialRings - 1) * segs;
  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs;
    indices.push(bottomCenter, outerRingStart + next, outerRingStart + i);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Curved, folded, notched palm frond blade (DoubleSide, radius ~34 from trunk). */
function makePalmFrondGeometry(length = 30, maxWidth = 8.8) {
  const rows = 9;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= rows; i++) {
    const v = i / rows;
    const env = Math.sin(Math.pow(v, 0.65) * Math.PI);
    const notch = i > 0 && i < rows ? (i % 2 === 1 ? 1.0 : 0.72) : 0;
    const w = maxWidth * env * notch;
    const z = length * v;
    const y = 15.0 * v - 33.0 * v * v;
    const droopEdge = y - 1.35 * (0.4 + 0.6 * v) * (w > 0 ? 1 : 0);

    if (i === rows || i === 0) {
      positions.push(0, y, z);
    } else {
      positions.push(-w * 0.5, droopEdge, z, 0, y, z, w * 0.5, droopEdge, z);
    }
  }

  // Row 0 is a single vertex (index 0), rows 1..rows-1 have 3 verts each, last row has 1 vertex
  const rowStart = (r) => (r === 0 ? 0 : 1 + (r - 1) * 3);
  const tipIdx = 1 + (rows - 1) * 3;

  // Base fan from 0 to row 1
  indices.push(0, 1, 2, 0, 2, 3);
  for (let r = 1; r < rows - 1; r++) {
    const a = rowStart(r);
    const b = rowStart(r + 1);
    indices.push(a, b, b + 1, a, b + 1, a + 1);
    indices.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
  }
  const last = rowStart(rows - 1);
  indices.push(last, tipIdx, last + 1, last + 1, tipIdx, last + 2);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Parametric surfboard mesh along x: 66 long, 17 wide, 2.2 tall with subtle rocker. */
function makeSurfboardGeometry() {
  const stations = 20;
  const ringSegs = 12;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= stations; i++) {
    const u = i / stations;
    const x = -33 + 66 * u;
    // Squash-ish tail at -x, rounded pointed nose at +x, widest (8.5) near mid
    let hw;
    if (u <= 0.06) {
      hw = 4.6 * Math.sin((u / 0.06) * (Math.PI / 2));
    } else if (u >= 0.9) {
      hw = 4.5 * Math.cos(((u - 0.9) / 0.1) * (Math.PI / 2));
    } else {
      const t = (u - 0.06) / 0.84;
      hw = 4.6 + 3.9 * Math.sin(Math.pow(t, 0.85) * Math.PI);
    }

    // Subtle tail and nose rocker so belly & tail fins both meet y = 0
    const tailRocker = Math.pow(Math.max(0, 1 - u / 0.36), 2) * 1.15;
    const noseRocker = Math.pow(Math.max(0, (u - 0.58) / 0.42), 2) * 1.25;
    const endPinch = Math.sin(Math.pow(u, 0.7) * Math.PI);
    const hBot = 0.72 * (0.28 + 0.72 * endPinch);
    const hTop = 0.85 * (0.28 + 0.72 * endPinch);
    const yMid = hBot + tailRocker + noseRocker;

    for (let k = 0; k < ringSegs; k++) {
      const ang = (k / ringSegs) * Math.PI * 2;
      const sinA = Math.sin(ang);
      const y = yMid + (sinA >= 0 ? hTop : hBot) * sinA;
      const z = hw * Math.cos(ang);
      positions.push(x, y, z);
    }
  }

  for (let i = 0; i < stations; i++) {
    const r0 = i * ringSegs;
    const r1 = (i + 1) * ringSegs;
    for (let k = 0; k < ringSegs; k++) {
      const kNext = (k + 1) % ringSegs;
      indices.push(r0 + k, r1 + k, r1 + kNext, r0 + k, r1 + kNext, r0 + kNext);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Spiral conch shell BufferGeometry (~4 wide, ~3 tall, lying along x). */
function makeConchGeometry() {
  const steps = 24;
  const ringSegs = 10;
  const positions = [];
  const indices = [];

  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const theta = t * Math.PI * 4.6;
    const tubeR = 0.08 + 1.38 * Math.pow(t, 1.45);
    const orbitR = 0.05 + 0.35 * Math.pow(t, 1.3);
    const cx = -1.9 + t * 2.95;
    const cy = 1.45 + Math.sin(theta) * orbitR;
    const cz = Math.cos(theta) * orbitR;

    for (let k = 0; k < ringSegs; k++) {
      const a = (k / ringSegs) * Math.PI * 2;
      const ridge = 1 + 0.1 * Math.cos(a * 5);
      positions.push(
        cx + Math.cos(a) * tubeR * 0.55,
        cy + Math.sin(a) * tubeR * ridge,
        cz + Math.cos(a) * tubeR * ridge * 0.85
      );
    }
  }

  for (let s = 0; s < steps; s++) {
    const r0 = s * ringSegs;
    const r1 = (s + 1) * ringSegs;
    for (let k = 0; k < ringSegs; k++) {
      const kn = (k + 1) % ringSegs;
      indices.push(r0 + k, r0 + kn, r1 + kn, r0 + k, r1 + kn, r1 + k);
    }
  }

  // Cap both ends cleanly
  const tipCenter = positions.length / 3;
  positions.push(-2.0, 1.45, 0);
  for (let k = 0; k < ringSegs; k++) {
    indices.push(tipCenter, (k + 1) % ringSegs, k);
  }
  const mouthCenter = positions.length / 3;
  const lastRing = steps * ringSegs;
  positions.push(0.95, 1.45, 0);
  for (let k = 0; k < ringSegs; k++) {
    indices.push(mouthCenter, lastRing + k, lastRing + ((k + 1) % ringSegs));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Fluted scallop shell BufferGeometry (~4 wide, ~3 tall). */
function makeScallopGeometry() {
  const radSegs = 18;
  const ringSegs = 5;
  const positions = [];
  const indices = [];

  for (let rIdx = 0; rIdx <= ringSegs; rIdx++) {
    const v = rIdx / ringSegs;
    const r = 0.25 + 3.15 * v;
    for (let i = 0; i <= radSegs; i++) {
      const u = i / radSegs;
      const ang = (u - 0.5) * Math.PI * 0.78;
      const flute = Math.cos(u * 9 * Math.PI) * 0.14 * v;
      const x = Math.sin(ang) * r * 0.66;
      const y = Math.cos(ang) * r * 0.78 + Math.sin(v * Math.PI) * 0.22;
      const z = Math.sin(v * Math.PI) * 0.55 + flute;
      positions.push(x, y, z);
    }
  }

  const stride = radSegs + 1;
  for (let rIdx = 0; rIdx < ringSegs; rIdx++) {
    for (let i = 0; i < radSegs; i++) {
      const a = rIdx * stride + i;
      const b = a + 1;
      const c = (rIdx + 1) * stride + i + 1;
      const d = (rIdx + 1) * stride + i;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function sandcastle() {
  const g = new THREE.Group();
  const sandMat = paint(PALETTE.sand, { rough: 0.9 });
  const wetMat = paint(PALETTE.wetSand, { rough: 0.85 });
  const shellMat = paint(PALETTE.white, { rough: 0.45 });
  const poleMat = paint(PALETTE.wood, { rough: 0.7 });
  const flagColors = [PALETTE.coral, PALETTE.aqua, PALETTE.sunny, PALETTE.watermelon];

  // Four round corner towers (70 wide outer x = ±35, 50 deep outer z = ±25)
  const towerPositions = [
    [-27.5, 17.5, 0],
    [27.5, 17.5, 1.0],
    [27.5, -17.5, 0],
    [-27.5, -17.5, 0.4],
  ];
  const towerProfile = [
    [0, 0], [7.5, 0], [7.5, 2.0], [6.8, 3.8],
    [6.6, 15.0], [6.1, 27.6], [6.8, 28.6], [6.8, 30.8], [0, 30.8],
  ];
  const towerGeo = lathe(towerProfile, 22);
  const merlonGeo = slab(roundedRectOutline(2.4, 2.6, 0.25, 1), 1.4, 0.15);

  towerPositions.forEach(([tx, tz, extraH], idx) => {
    const t = new THREE.Group();
    t.position.set(tx, 0, tz);
    t.add(mesh(towerGeo, sandMat));

    // Wet sand collar band around lower tower (outer radius + 0.08)
    t.add(mesh(cyl(7.15, 7.6, 1.6, 22), wetMat, 0, 0.8, 0));

    // 6 crenellation blocks around tower turret rim
    for (let m = 0; m < 6; m++) {
      const a = (m / 6) * Math.PI * 2;
      const merlon = mesh(merlonGeo, sandMat, Math.sin(a) * 5.85, 31.8, Math.cos(a) * 5.85);
      merlon.rotation.y = a;
      merlon.translateZ(-0.7);
      t.add(merlon);
    }

    // Cone roof
    const roofH = 10.6 + extraH;
    t.add(mesh(cyl(0.35, 7.1, roofH, 22), sandMat, 0, 30.6 + roofH / 2, 0));

    // Flagpole & fluttering paper pennant reaching max height 48
    const poleTop = 48.0 - (idx === 1 ? 0 : 0.8);
    const poleBase = 30.6 + roofH - 1.2;
    const poleLen = poleTop - poleBase;
    t.add(mesh(cyl(0.18, 0.24, poleLen, 8), poleMat, 0, poleBase + poleLen / 2, 0));

    const flagGeo = slab([[0, 0], [5.8, -1.1], [0, -2.5]], 0.16, 0);
    const flag = mesh(flagGeo, paint(flagColors[idx], { rough: 0.5 }), 0.1, poleTop - 0.3, -0.08);
    flag.rotation.y = (idx % 2 === 0 ? 0.25 : -0.35);
    t.add(flag);

    g.add(t);
  });

  // Front & back arched gatehouse walls along z = ±17.5 (opening 22 wide x 16 tall completely clear!)
  const gateOutline = [
    [-23.5, 0.25], [-11.45, 0.25], [-11.45, 16.25],
  ];
  const archSteps = 10;
  for (let i = 1; i < archSteps; i++) {
    const a = Math.PI - (i / archSteps) * Math.PI;
    gateOutline.push([Math.cos(a) * 11.45, 16.25 + Math.sin(a) * 5.4]);
  }
  gateOutline.push(
    [11.45, 16.25], [11.45, 0.25], [23.5, 0.25],
    [23.5, 24.5], [-23.5, 24.5]
  );
  const gateWallGeo = slab(gateOutline, 7.6, 0.25);

  const wallMerlonGeo = slab(roundedRectOutline(3.4, 3.0, 0.25, 1), 2.8, 0.2);
  const shellDecoOutline = [
    [0, 0], [-1.3, 1.5], [-0.9, 2.2], [0, 2.45], [0.9, 2.2], [1.3, 1.5],
  ];
  const shellDecoGeo = slab(shellDecoOutline, 0.65, 0.1);

  for (const side of [-1, 1]) {
    const gw = mesh(gateWallGeo, sandMat, 0, 0, side * 17.5 - 3.8);
    g.add(gw);

    // Wet sand pier skirts outside the 22-wide lane (x <= -11.5 or x >= +11.5)
    for (const sx of [-1, 1]) {
      g.add(mesh(slab([[-6.0, 0.2], [6.0, 0.2], [5.4, 2.0], [-5.4, 2.0]], 8.4, 0.2), wetMat, sx * 17.4, 0, side * 17.5 - 4.2));
    }

    // Crenellations along gatehouse top (y = 24.5..27.5)
    for (const mx of [-17.5, -11.2, -5.0, 0, 5.0, 11.2, 17.5]) {
      g.add(mesh(wallMerlonGeo, sandMat, mx, 25.8, side * 17.5 - 1.4));
    }

    // Shell decorations on piers & keystone (proud of wall face, zero z-fighting)
    const faceZ = side * 21.45;
    for (const sx of [-16.2, 16.2]) {
      const sh = mesh(shellDecoGeo, shellMat, sx, 11.5, faceZ);
      if (side < 0) sh.rotation.y = Math.PI;
      g.add(sh);
    }
    const keyShell = mesh(shellDecoGeo, shellMat, 0, 22.0, faceZ);
    keyShell.scale.set(1.25, 1.25, 1);
    if (side < 0) keyShell.rotation.y = Math.PI;
    g.add(keyShell);
  }

  // Side crenellated curtain walls connecting front & back towers (x = ±27.5)
  const sideWallGeo = slab([[-13.5, 0.25], [13.5, 0.25], [13.5, 20.5], [-13.5, 20.5]], 5.6, 0.25);
  for (const sx of [-1, 1]) {
    const sw = mesh(sideWallGeo, sandMat, sx * 27.5 - 2.8, 0, 0);
    sw.rotation.y = Math.PI / 2;
    g.add(sw);

    for (const mz of [-8.0, -2.7, 2.7, 8.0]) {
      const sm = mesh(wallMerlonGeo, sandMat, sx * 27.5, 21.8, mz);
      sm.rotation.y = Math.PI / 2;
      sm.translateZ(-1.4);
      g.add(sm);
    }

    // Shell medallion on outer side wall
    const sideShell = mesh(shellDecoGeo, shellMat, sx * 30.55, 10.5, 0);
    sideShell.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(sideShell);
  }

  return g;
}

export function bucket(color) {
  const g = new THREE.Group();
  const bodyMat = paint(color ?? PALETTE.aqua, { rough: 0.35, coat: 0.4 });
  const rimMat = paint(PALETTE.sunny, { rough: 0.4 });
  const handleMat = paint(PALETTE.white, { rough: 0.4 });

  // Hollow tapered bucket body (radius 12 at top, 21 tall)
  const profile = [
    [0, 0], [8.7, 0], [8.9, 0.9], [11.2, 18.0],
    [11.95, 18.3], [12.0, 19.3], [11.0, 19.3], [10.7, 18.2],
    [8.2, 1.4], [0, 1.4],
  ];
  g.add(mesh(lathe(profile, 24), bodyMat));

  // Decorative molded hoop ribs (proud by 0.08)
  for (const [ry, rr] of [[6.2, 9.72], [12.4, 10.55]]) {
    g.add(mesh(lathe([[rr - 0.1, ry - 0.35], [rr + 0.08, ry], [rr - 0.1, ry + 0.35]], 24), bodyMat));
  }

  // 8 castle-tower rim merlons rising cleanly to y = 21.0
  const merlonGeo = slab(roundedRectOutline(4.1, 2.2, 0.3, 1), 1.05, 0.12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const m = mesh(merlonGeo, bodyMat, Math.sin(a) * 11.45, 19.8, Math.cos(a) * 11.45);
    m.rotation.y = a;
    m.translateZ(-0.52);
    g.add(m);
  }

  // Side handle pivot bosses at (±11.6, 17.6, 0)
  for (const sx of [-1, 1]) {
    const lug = mesh(cyl(1.1, 1.3, 1.1, 12), rimMat, sx * 11.55, 17.6, 0);
    lug.rotation.z = Math.PI / 2;
    g.add(lug);
  }

  // Draped white carry handle resting along +z face (outer radius <= 12.2)
  const handlePts = [
    [-11.8, 17.6, 0.1],
    [-11.4, 13.8, 5.0],
    [-7.3, 10.2, 9.8],
    [0, 9.0, 11.4],
    [7.3, 10.2, 9.8],
    [11.4, 13.8, 5.0],
    [11.8, 17.6, 0.1],
  ];
  g.add(mesh(wire(handlePts, 0.48, 28, 10), handleMat));

  // Soft palm-grip sleeve in center of handle
  const grip = mesh(cyl(0.72, 0.72, 5.8, 12), rimMat, 0, 9.05, 11.35);
  grip.rotation.z = Math.PI / 2;
  g.add(grip);

  return g;
}

export function spade() {
  const g = new THREE.Group();
  const bladeMat = paint(PALETTE.coral, { rough: 0.35, coat: 0.3 });
  const gripMat = paint(PALETTE.sunny, { rough: 0.4, coat: 0.3 });
  const collarMat = paint(PALETTE.white, { rough: 0.4 });

  // Shovel blade lying flat at -x: x from -26 to -6, 14 wide (z = -7..+7), 3.5 tall
  const bladeOutline = [
    [-26.0, 0],
    [-24.2, 3.8],
    [-19.5, 6.6],
    [-7.2, 6.9],
    [-6.0, 5.2],
    [-6.0, -5.2],
    [-7.2, -6.9],
    [-19.5, -6.6],
    [-24.2, -3.8],
  ];
  const basePlate = mesh(slab(bladeOutline, 0.75, 0.12), bladeMat, 0, 0.87, 0);
  basePlate.rotation.x = Math.PI / 2;
  g.add(basePlate);

  // Raised scoop rim wall around back & sides of blade (y = 0.8..3.45)
  const rimPts = [
    [-25.3, 1.5, 0],
    [-23.6, 1.75, 3.6],
    [-19.0, 2.25, 6.3],
    [-7.2, 2.75, 6.35],
    [-6.5, 2.75, 0],
    [-7.2, 2.75, -6.35],
    [-19.0, 2.25, -6.3],
    [-23.6, 1.75, -3.6],
    [-25.3, 1.5, 0],
  ];
  const rim = mesh(wire(rimPts, 0.68, 32, 10, true), bladeMat);
  rim.scale.set(1, 1.05, 1);
  g.add(rim);

  // Central strengthening ridge along blade
  const spine = mesh(cyl(0.65, 0.95, 14.5, 12), bladeMat, -13.5, 1.45, 0);
  spine.rotation.z = Math.PI / 2;
  g.add(spine);

  // Neck collar & shaft along +x
  const neckCollar = mesh(cyl(1.45, 1.45, 2.2, 14), collarMat, -5.5, 1.75, 0);
  neckCollar.rotation.z = Math.PI / 2;
  g.add(neckCollar);
  const shaft = mesh(cyl(1.1, 1.15, 20.5, 14), bladeMat, 4.5, 1.75, 0);
  shaft.rotation.z = Math.PI / 2;
  g.add(shaft);

  // D-shaped grip at +x reaching x = +26, height 3.5 (y = 0..3.5)
  const gripCollar = mesh(cyl(1.45, 1.45, 1.8, 14), collarMat, 14.4, 1.75, 0);
  gripCollar.rotation.z = Math.PI / 2;
  g.add(gripCollar);

  const dPts = [
    [14.8, 1.75, 0],
    [16.2, 1.75, 3.8],
    [19.5, 1.75, 5.4],
    [24.3, 1.75, 4.8],
    [24.75, 1.75, 0],
    [24.3, 1.75, -4.8],
    [19.5, 1.75, -5.4],
    [16.2, 1.75, -3.8],
    [14.8, 1.75, 0],
  ];
  const dLoop = mesh(wire(dPts, 1.15, 28, 12, true), gripMat);
  g.add(dLoop);

  // Thick palm handle bar reaching y = 0..3.5 and x = +26.0
  const palmBar = mesh(cyl(1.75, 1.75, 9.2, 14), gripMat, 24.25, 1.75, 0);
  palmBar.rotation.x = Math.PI / 2;
  g.add(palmBar);

  return g;
}

export function beachBall() {
  return makeBeachBall(9);
}

export function smallBall() {
  return makeBeachBall(2.6);
}

export function umbrella() {
  const g = new THREE.Group();
  const woodMat = paint(PALETTE.wood, { rough: 0.72 });
  const runnerMat = paint(PALETTE.white, { rough: 0.45 });
  const sandMat = paint(PALETTE.sand, { rough: 0.92 });
  const matA = paint(PALETTE.coral, { rough: 0.55, side: THREE.DoubleSide });
  const matB = paint(PALETTE.white, { rough: 0.55, side: THREE.DoubleSide });

  // Small mound of sand at the foot (resting on y = 0)
  const mound = mesh(lathe([
    [0, 3.6], [3.2, 3.2], [6.2, 1.8], [8.5, 0.3], [8.8, 0], [0, 0],
  ], 22), sandMat);
  mound.scale.set(1.06, 1, 0.94);
  g.add(mound);

  // Slightly tilted pole + canopy assembly (height 72, canopy radius 38)
  const tilted = new THREE.Group();
  tilted.position.set(0, 1.2, 0);
  tilted.rotation.z = -0.095;
  tilted.rotation.x = 0.04;

  // Wooden pole radius 1.4
  tilted.add(mesh(cyl(1.4, 1.4, 69.0, 20), woodMat, 0, 34.5, 0));

  // Sliding runner collar & wooden stop pin
  tilted.add(mesh(cyl(2.1, 2.25, 4.2, 20), runnerMat, 0, 52.0, 0));
  const stopPin = mesh(cyl(0.35, 0.35, 3.8, 8), woodMat, 0, 50.8, 0);
  stopPin.rotation.z = Math.PI / 2;
  tilted.add(stopPin);

  // 10-panel canopy (radius 38) in two alternating colours + scalloped valance
  const segs = 10;
  const subLon = 3;
  const radSteps = 5;
  const canopyTopY = 69.0;

  for (let p = 0; p < segs; p++) {
    const mat = p % 2 === 0 ? matA : matB;
    const positions = [];
    const indices = [];
    const a0 = (p / segs) * Math.PI * 2;
    const a1 = ((p + 1) / segs) * Math.PI * 2;

    for (let rIdx = 0; rIdx <= radSteps; rIdx++) {
      const t = rIdx / radSteps;
      const isFlap = rIdx === radSteps;
      const r = isFlap ? 38.0 : 1.0 + 37.0 * (rIdx / (radSteps - 1));
      const domeDrop = isFlap ? 14.5 : Math.pow(rIdx / (radSteps - 1), 1.55) * 11.4;
      for (let i = 0; i <= subLon; i++) {
        const u = i / subLon;
        const ang = a0 + u * (a1 - a0);
        const puff = Math.sin(u * Math.PI) * 1.15 * Math.sin((isFlap ? 1 : rIdx / (radSteps - 1)) * Math.PI * 0.8);
        const flapDip = isFlap ? Math.sin(u * Math.PI) * 1.3 : 0;
        positions.push(
          Math.sin(ang) * r,
          canopyTopY - domeDrop + puff - flapDip,
          Math.cos(ang) * r
        );
      }
    }

    const stride = subLon + 1;
    for (let rIdx = 0; rIdx < radSteps; rIdx++) {
      for (let i = 0; i < subLon; i++) {
        const a = rIdx * stride + i;
        const b = a + 1;
        const c = (rIdx + 1) * stride + i + 1;
        const d = (rIdx + 1) * stride + i;
        indices.push(a, b, c, a, c, d);
      }
    }
    const panelGeo = new THREE.BufferGeometry();
    panelGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    panelGeo.setIndex(indices);
    panelGeo.computeVertexNormals();
    tilted.add(mesh(panelGeo, mat));

    // Wooden rib underneath each seam
    const ribPts = [
      [Math.sin(a0) * 1.8, 53.0, Math.cos(a0) * 1.8],
      [Math.sin(a0) * 19.5, 63.0, Math.cos(a0) * 19.5],
      [Math.sin(a0) * 37.6, 57.6, Math.cos(a0) * 37.6],
    ];
    tilted.add(mesh(wire(ribPts, 0.34, 8, 6), woodMat));
  }

  // Wooden finial cap at peak reaching y ~ 72
  tilted.add(mesh(cyl(2.4, 3.2, 1.4, 20), runnerMat, 0, 69.3, 0));
  tilted.add(mesh(cyl(0.4, 1.35, 2.2, 16), woodMat, 0, 70.6, 0));

  g.add(tilted);
  return g;
}

export function flipFlop(color) {
  const g = new THREE.Group();
  const mainMat = paint(color ?? PALETTE.aqua, { rough: 0.55 });
  const stripeMat = paint(PALETTE.white, { rough: 0.5 });
  const treadMat = paint(PALETTE.navy, { rough: 0.7 });
  const strapMat = paint(PALETTE.coral, { rough: 0.38, coat: 0.4 });

  // Contoured foot sole outline: 32 long along x (-16..+16), 13 wide along z (-6.2..+6.8)
  const soleOutline = [
    [-16.0, 0.2],
    [-14.5, 4.3],
    [-9.0, 5.4],
    [0.0, 5.6],
    [7.5, 6.7],
    [13.8, 5.4],
    [16.0, 0.8],
    [14.2, -4.5],
    [7.5, -6.1],
    [0.0, -4.9],
    [-9.0, -5.1],
    [-14.5, -3.9],
  ];

  // Layered chunky foam sole (0..1.66) with non-overlapping horizontal planes & offset sides
  const botSole = mesh(slab(soleOutline, 0.52, 0.08), treadMat, 0, 0.6, 0);
  botSole.rotation.x = Math.PI / 2;
  g.add(botSole);

  const midStripe = mesh(slab(soleOutline, 0.5, 0.06), stripeMat, 0, 1.05, 0);
  midStripe.rotation.x = Math.PI / 2;
  midStripe.scale.set(0.99, 0.985, 1);
  g.add(midStripe);

  const topDeck = mesh(slab(soleOutline, 0.62, 0.1), mainMat, 0, 1.56, 0);
  topDeck.rotation.x = Math.PI / 2;
  g.add(topDeck);

  // Raised heel emblem pad (+0.06 proud above 1.66, zero z-fighting)
  const padGeo = slab(roundedRectOutline(7.5, 4.8, 2.0, 2), 0.16, 0);
  const heelPad = mesh(padGeo, stripeMat, -8.5, 1.72, 0.1);
  heelPad.rotation.x = Math.PI / 2;
  g.add(heelPad);

  // Y-shaped strap arching to y = 5.0
  const junction = [9.2, 4.35, 0.35];
  const toePost = [
    [10.8, 1.3, 0.5],
    [10.3, 3.1, 0.45],
    junction,
  ];
  const leftArm = [
    junction,
    [4.2, 4.25, 3.4],
    [-0.5, 2.9, 5.1],
    [-2.5, 1.3, 5.45],
  ];
  const rightArm = [
    junction,
    [4.5, 4.2, -2.9],
    [-0.2, 2.8, -4.5],
    [-2.2, 1.3, -4.85],
  ];

  for (const pts of [toePost, leftArm, rightArm]) {
    g.add(mesh(wire(pts, 0.65, 16, 10), strapMat));
  }

  // Junction plug & side anchor bosses
  g.add(mesh(cyl(0.95, 0.95, 0.45, 14), stripeMat, junction[0], 4.85, junction[2]));
  g.add(mesh(cyl(0.85, 0.95, 0.45, 12), stripeMat, -2.5, 1.75, 5.45));
  g.add(mesh(cyl(0.85, 0.95, 0.45, 12), stripeMat, -2.2, 1.75, -4.85));

  return g;
}

export function starfish(color) {
  const g = new THREE.Group();
  const bodyMat = paint(color ?? PALETTE.coral, { rough: 0.72 });
  const bumpMat = paint(PALETTE.sunny, { rough: 0.6 });

  // 9 across (outer radius 4.5), 1.6 tall
  g.add(mesh(makeStarfishGeometry(4.5, 1.75, 1.6), bodyMat));

  // Small bumpy ridge nodules along the 5 arms (270 + 10*24 = ~510 tris total < 900)
  const bumpGeo = cyl(0.16, 0.24, 0.22, 6);
  for (let arm = 0; arm < 5; arm++) {
    const a = (arm / 5) * Math.PI * 2;
    for (const [r, y] of [[1.4, 1.25], [2.5, 0.88]]) {
      g.add(mesh(bumpGeo, bumpMat, Math.sin(a) * r, y, Math.cos(a) * r));
    }
  }

  return g;
}

export function shell(seed = 0) {
  const g = new THREE.Group();
  const variant = Math.abs(Math.floor(seed)) % 2;

  if (variant === 0) {
    // Scallop shell (~4 wide, ~3 tall, < 900 tris)
    const shellMat = paint(PALETTE.white, { rough: 0.4, coat: 0.4, side: THREE.DoubleSide });
    const accentMat = paint(PALETTE.coral, { rough: 0.5 });

    const fan = mesh(makeScallopGeometry(), shellMat, 0, 0.35, -0.2);
    fan.rotation.x = 0.2;
    g.add(fan);

    // Chunky hinge ears resting cleanly on y = 0
    const earGeo = slab(roundedRectOutline(2.4, 0.7, 0.25, 1), 0.75, 0);
    g.add(mesh(earGeo, accentMat, 0, 0.35, -0.5));
  } else {
    // Spiral conch shell (~4 wide, ~3 tall, < 900 tris)
    const shellMat = paint(PALETTE.sunny, { rough: 0.42, coat: 0.35 });
    const lipMat = paint(PALETTE.coral, { rough: 0.45 });

    g.add(mesh(makeConchGeometry(), shellMat));
    // Flared inner mouth lip ring at +x
    const lip = mesh(cyl(1.42, 1.2, 0.5, 14), lipMat, 0.9, 1.45, 0);
    lip.rotation.z = Math.PI / 2;
    g.add(lip);
  }

  return g;
}

export function crab() {
  const g = new THREE.Group();
  const shellMat = paint(PALETTE.coral, { rough: 0.38, coat: 0.4 });
  const bellyMat = paint(PALETTE.white, { rough: 0.55 });
  const eyeMat = paint(PALETTE.white, { rough: 0.25, coat: 0.6 });
  const inkMat = paint(PALETTE.navy, { rough: 0.3 });
  const blushMat = paint(PALETTE.watermelon, { rough: 0.5 });

  // Chunky wide carapace (shell) + lighter underbelly
  const domePts = [];
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI * 0.45 + (i / 10) * Math.PI * 0.95;
    domePts.push([Math.max(0, Math.cos(a) * 4.0), Math.sin(a) * 2.1]);
  }
  const carapace = mesh(lathe([[0, -1.8], ...domePts], 22), shellMat, 0, 3.1, 0);
  carapace.scale.set(1.12, 1, 0.88);
  g.add(carapace);

  const belly = mesh(cyl(3.8, 3.2, 1.1, 20), bellyMat, 0, 1.85, 0);
  belly.scale.set(1.06, 1, 0.84);
  g.add(belly);

  // 6 jointed walking legs touching y = 0 (3 per side, z within ±4.5)
  for (const sx of [-1, 1]) {
    for (const [zBase, zKnee, zFoot] of [[-1.6, -2.8, -3.5], [0, -0.3, -0.5], [1.6, 2.3, 2.8]]) {
      const pts = [
        [sx * 3.4, 2.2, zBase],
        [sx * 4.8, 2.9, zKnee],
        [sx * 5.3, 0.2, zFoot],
      ];
      g.add(mesh(wire(pts, 0.38, 10, 8), shellMat));
      capWireEnd(g, pts[2], [0, -1, 0], 0.36, shellMat);
    }
  }

  // 2 big asymmetrical claws reaching outer x = ±7.0 (14 wide)
  const clawConfigs = [
    { sx: -1, lift: 0.2, open: 0.35 },
    { sx: 1, lift: -0.15, open: 0.2 },
  ];
  const palmGeo = lathe([
    [0, -1.4], [1.1, -1.0], [1.45, 0], [1.1, 1.1], [0.4, 1.6], [0, 1.7],
  ], 18);

  for (const cfg of clawConfigs) {
    const s = cfg.sx;
    const armPts = [
      [s * 3.5, 2.7, 1.8],
      [s * 5.1, 4.1 + cfg.lift, 2.8],
      [s * 5.6, 5.2 + cfg.lift, 3.0],
    ];
    g.add(mesh(wire(armPts, 0.44, 10, 8), shellMat));

    const clawHead = new THREE.Group();
    clawHead.position.set(s * 5.7, 5.6 + cfg.lift, 3.0);
    clawHead.rotation.z = s * -0.35;

    const palm = mesh(palmGeo, shellMat);
    palm.scale.set(0.95, 1, 0.78);
    clawHead.add(palm);

    // Upper & lower pincer jaws
    const upperJaw = mesh(cyl(0.15, 0.65, 1.9, 12), shellMat, -s * 0.35, 1.65, 0.15);
    upperJaw.rotation.z = s * 0.45;
    clawHead.add(upperJaw);

    const lowerJaw = mesh(cyl(0.12, 0.48, 1.5, 12), shellMat, -s * 0.65, 0.85, 0.15);
    lowerJaw.rotation.z = s * (0.9 + cfg.open);
    clawHead.add(lowerJaw);

    g.add(clawHead);
  }

  // Eyes on stalks reaching y = 8.0
  const eyeConfigs = [
    { sx: -1, h: 7.1, pupilX: 0.18, pupilY: -0.05 },
    { sx: 1, h: 7.25, pupilX: -0.22, pupilY: 0.08 },
  ];
  const eyeBallGeo = lathe(
    Array.from({ length: 11 }, (_, i) => {
      const a = -Math.PI / 2 + (i / 10) * Math.PI;
      return [Math.max(0, Math.cos(a) * 0.75), Math.sin(a) * 0.75];
    }),
    16
  );

  for (const ec of eyeConfigs) {
    const stalkPts = [
      [ec.sx * 1.2, 4.7, 1.7],
      [ec.sx * 1.55, 6.0, 2.1],
      [ec.sx * 1.65, ec.h, 2.25],
    ];
    g.add(mesh(wire(stalkPts, 0.28, 8, 8), shellMat));
    g.add(mesh(eyeBallGeo, eyeMat, ec.sx * 1.65, ec.h, 2.25));
    const pupil = mesh(cyl(0.32, 0.32, 0.18, 12), inkMat, ec.sx * 1.65 + ec.pupilX, ec.h + ec.pupilY, 2.94);
    pupil.rotation.x = Math.PI / 2;
    g.add(pupil);
  }

  // Funny wide grin + tooth + rosy cheeks on +z face
  const smilePts = [
    [-1.6, 3.25, 3.15],
    [-0.8, 2.75, 3.55],
    [0, 2.6, 3.65],
    [0.8, 2.75, 3.55],
    [1.6, 3.25, 3.15],
  ];
  g.add(mesh(wire(smilePts, 0.18, 14, 8), inkMat));
  g.add(mesh(slab([[-0.25, 0], [0.25, 0], [0.15, -0.45], [-0.15, -0.45]], 0.18, 0), eyeMat, -0.45, 2.85, 3.56));

  for (const cx of [-2.2, 2.2]) {
    const cheek = mesh(cyl(0.45, 0.45, 0.16, 12), blushMat, cx, 3.2, 3.18);
    cheek.rotation.x = Math.PI / 2;
    cheek.rotation.y = cx * 0.22;
    g.add(cheek);
  }

  return g;
}

export function palm() {
  const g = new THREE.Group();
  const trunkMat = paint(PALETTE.wood, { rough: 0.85 });
  const ringMat = paint(PALETTE.darkWood, { rough: 0.88 });
  const cocoMat = paint('#5A371E', { rough: 0.78 });
  const leafMat = paint(PALETTE.palm, { rough: 0.55, side: THREE.DoubleSide });
  const stemMat = paint('#4BA868', { rough: 0.6 });

  // Curved trunk built from 15 overlapping tapered rings (r ~ 3.5, up to crown at y = 73)
  const segCount = 15;
  let px = 0;
  let py = 0;
  let pz = 0;
  let tiltZ = -0.13;
  let tiltX = 0.04;

  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const segH = 5.15;
    const rBot = i === 0 ? 4.4 : 3.25 - t * 0.65;
    const rTop = 3.75 - t * 0.7;
    const curTiltZ = tiltZ + Math.sin(t * Math.PI * 1.15) * 0.15;
    const curTiltX = tiltX + Math.sin(t * Math.PI) * 0.05;

    const ringGroup = new THREE.Group();
    ringGroup.position.set(px, py, pz);
    ringGroup.rotation.set(curTiltX, 0, curTiltZ);

    ringGroup.add(mesh(cyl(rTop, rBot, segH, 20), i % 2 === 0 ? trunkMat : ringMat, 0, segH / 2, 0));
    g.add(ringGroup);

    const stepVec = new THREE.Vector3(0, segH - 0.18, 0).applyEuler(ringGroup.rotation);
    px += stepVec.x;
    py += stepVec.y;
    pz += stepVec.z;
  }

  // Crown hub & two coconuts nestled underneath
  const crown = new THREE.Group();
  crown.position.set(px, py - 0.8, pz);

  const cocoGeo = lathe(
    Array.from({ length: 11 }, (_, i) => {
      const a = -Math.PI / 2 + (i / 10) * Math.PI;
      return [Math.max(0, Math.cos(a) * 2.55), Math.sin(a) * 2.95];
    }),
    20
  );
  crown.add(mesh(cocoGeo, cocoMat, -2.1, -1.6, 2.2));
  crown.add(mesh(cocoGeo, cocoMat, 2.4, -2.1, -1.2));

  // Seven big drooping palm leaves reaching radius ~34 and peak height ~80
  const frondGeo = makePalmFrondGeometry(30.0, 8.8);
  const leafCount = 7;
  for (let i = 0; i < leafCount; i++) {
    const az = (i / leafCount) * Math.PI * 2 + (i % 2) * 0.14;
    const pitch = -0.42 - (i % 3) * 0.04;
    const holder = new THREE.Group();
    holder.rotation.y = az;
    holder.rotation.x = pitch;

    const spinePts = [
      [0, 0, 0],
      [0, 1.8, 10.0],
      [0, -3.3, 20.0],
      [0, -17.6, 30.0],
    ];
    holder.add(mesh(wire(spinePts, 0.42, 12, 6), stemMat));

    const blade = mesh(frondGeo, leafMat, 0, 0.1, 0.5);
    holder.add(blade);
    crown.add(holder);
  }

  g.add(crown);
  return g;
}

export function surfboard(color) {
  const g = new THREE.Group();
  const boardMat = paint(color ?? PALETTE.aqua, { rough: 0.22, coat: 0.75 });
  const stripeMat = paint(PALETTE.white, { rough: 0.25, coat: 0.7 });
  const pinMat = paint(PALETTE.sunny, { rough: 0.25, coat: 0.7 });
  const finMat = paint(PALETTE.navy, { rough: 0.35, coat: 0.4 });

  // 66 long along x, 17 wide, 2.2 tall
  g.add(mesh(makeSurfboardGeometry(), boardMat));

  // Racing stripe along deck center (+0.06 proud above top surface)
  const stripePts = [];
  for (let i = 1; i <= 18; i++) {
    const u = i / 19;
    const x = -33 + 66 * u;
    const tailRocker = Math.pow(Math.max(0, 1 - u / 0.36), 2) * 1.15;
    const noseRocker = Math.pow(Math.max(0, (u - 0.58) / 0.42), 2) * 1.25;
    const endPinch = Math.sin(Math.pow(u, 0.7) * Math.PI);
    const hBot = 0.72 * (0.28 + 0.72 * endPinch);
    const hTop = 0.85 * (0.28 + 0.72 * endPinch);
    const yDeck = hBot + tailRocker + noseRocker + hTop;
    stripePts.push([x, yDeck + 0.06, 0]);
  }
  const mainStripe = mesh(wire(stripePts, 0.78, 22, 8), stripeMat);
  mainStripe.scale.set(1, 0.14, 1.85);
  g.add(mainStripe);

  const pinStripe = mesh(wire(stripePts.map(([x, y, z]) => [x, y + 0.06, z]), 0.3, 22, 6), pinMat);
  pinStripe.scale.set(1, 0.14, 1.2);
  g.add(pinStripe);

  // Three thruster fins under the tail reaching down to y = 0
  const finOutline = [
    [-2.5, 0], [2.4, 0], [1.2, -1.35], [-2.2, -1.35],
  ];
  const finGeo = slab(finOutline, 0.32, 0.04);

  const centerFin = mesh(finGeo, finMat, -25.8, 1.35, -0.16);
  g.add(centerFin);

  for (const sz of [-1, 1]) {
    const sideFin = mesh(finGeo, finMat, -23.0, 1.28, sz * 3.6 - 0.16);
    sideFin.rotation.x = sz * 0.12;
    g.add(sideFin);
  }

  // Leash plug near tail deck
  g.add(mesh(cyl(0.55, 0.55, 0.16, 12), finMat, -28.0, 1.88, 0));

  return g;
}

export function coolBox() {
  const g = new THREE.Group();
  const bodyMat = paint(PALETTE.aqua, { rough: 0.38, coat: 0.3 });
  const lidMat = paint(PALETTE.white, { rough: 0.32, coat: 0.4 });
  const accentMat = paint(PALETTE.sunny, { rough: 0.4 });
  const wheelMat = paint(PALETTE.navy, { rough: 0.6 });

  // Two chunky wheels on -x end (radius 2.6, resting on y = 0)
  const wheelGeo = cyl(2.6, 2.6, 1.8, 20);
  const hubGeo = cyl(1.15, 1.15, 1.95, 16);
  for (const sz of [-1, 1]) {
    const w = mesh(wheelGeo, wheelMat, -11.4, 2.6, sz * 9.0);
    w.rotation.x = Math.PI / 2;
    g.add(w);
    const hub = mesh(hubGeo, lidMat, -11.4, 2.6, sz * 9.0);
    hub.rotation.x = Math.PI / 2;
    g.add(hub);
  }
  // Axle bar & two front support feet at +x (resting on y = 0)
  const axle = mesh(cyl(0.55, 0.55, 18.0, 10), wheelMat, -11.4, 2.6, 0);
  axle.rotation.x = Math.PI / 2;
  g.add(axle);

  const footGeo = cyl(1.3, 1.5, 1.6, 12);
  for (const sz of [-1, 1]) {
    g.add(mesh(footGeo, wheelMat, 11.0, 0.8, sz * 7.2));
  }

  // Tapered main cooler body (30 x 20 x 20 outer limit)
  const bodyGeo = taper(slab(roundedRectOutline(27.0, 18.0, 1.5, 2), 14.0, 0.3), 1.03, 1.03);
  bodyGeo.rotateX(-Math.PI / 2);
  g.add(mesh(bodyGeo, bodyMat, 0, 1.5, 0));

  // Molded side grip handles
  for (const sx of [-1, 1]) {
    const sideGrip = mesh(slab(roundedRectOutline(5.4, 1.3, 0.3, 1), 1.1, 0.1), lidMat, sx * 13.8, 12.2, 0);
    sideGrip.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(sideGrip);
  }

  // Chunky overlapping white lid (y = 15.2..18.5)
  const lidGeo = slab(roundedRectOutline(29.0, 19.4, 1.6, 2), 3.0, 0.28);
  lidGeo.rotateX(-Math.PI / 2);
  g.add(mesh(lidGeo, lidMat, 0, 15.2, 0));

  // Front latch clasp on +z
  const latch = mesh(slab(roundedRectOutline(3.6, 2.8, 0.4, 1), 0.7, 0.1), accentMat, 0, 14.8, 9.3);
  g.add(latch);

  // Arched carry handle rising to y = 20.0
  const handlePts = [
    [-14.3, 16.4, 0],
    [-14.1, 19.3, 0],
    [-8.0, 19.45, 0],
    [0, 19.45, 0],
    [8.0, 19.45, 0],
    [14.1, 19.3, 0],
    [14.3, 16.4, 0],
  ];
  g.add(mesh(wire(handlePts, 0.55, 20, 10), accentMat));

  // Stickers as flat shapes on +z front and -z back (protruding cleanly beyond 9.45 half-depth)
  const starGeo = slab(starOutline(2.4, 1.05, 5), 0.22, 0);
  g.add(mesh(starGeo, accentMat, -6.8, 9.2, 9.52));

  const sliceGeo = slab([[-2.2, -1.2], [2.2, -1.2], [0, 2.3]], 0.22, 0);
  const melonSticker = mesh(sliceGeo, paint(PALETTE.watermelon, { rough: 0.4 }), 6.8, 8.6, 9.52);
  melonSticker.rotation.z = -0.22;
  g.add(melonSticker);

  const diamondGeo = slab([[0, 2.2], [1.7, 0], [0, -2.2], [-1.7, 0]], 0.22, 0);
  const backDiamond = mesh(diamondGeo, paint(PALETTE.palm, { rough: 0.4 }), 0.2, 7.6, -9.52);
  backDiamond.rotation.y = Math.PI;
  g.add(backDiamond);

  const backStar = mesh(starGeo, paint(PALETTE.coral, { rough: 0.4 }), -7.5, 10.2, -9.52);
  backStar.rotation.y = Math.PI;
  g.add(backStar);

  return g;
}

export function iceCream() {
  const g = new THREE.Group();
  const coneMat = paint(PALETTE.waffle, { rough: 0.78 });
  const ribMat = paint(PALETTE.waffleRim, { rough: 0.82 });
  const scoopMat = paint(PALETTE.watermelon, { rough: 0.3, coat: 0.55 });
  const puddleMat = paint(PALETTE.watermelon, { rough: 0.16, coat: 0.85 });
  const creamMat = paint(PALETTE.white, { rough: 0.3, coat: 0.55 });

  // Tilted waffle cone at -x (tip near -11, mouth near +3, length ~15)
  const coneGroup = new THREE.Group();
  coneGroup.position.set(-10.8, 0.25, 0);
  coneGroup.rotation.z = -1.29;

  const coneProfile = [
    [0, 0], [0.22, 0], [3.7, 14.4], [3.7, 14.9], [3.15, 14.9], [0, 1.5],
  ];
  coneGroup.add(mesh(lathe(coneProfile, 22), coneMat));

  // Molded waffle bands (+0.08 proud)
  for (const [cy, cr] of [[4.5, 1.32], [8.0, 2.18], [11.5, 3.04]]) {
    coneGroup.add(mesh(cyl(cr + 0.08, cr + 0.04, 0.55, 22), ribMat, 0, cy, 0));
  }
  g.add(coneGroup);

  // Melting scoop nestled in cone mouth (+x), top reaching y = 9.0
  const scoopGeo = lathe(
    Array.from({ length: 13 }, (_, i) => {
      const a = -Math.PI / 2 + (i / 12) * Math.PI;
      return [Math.max(0, Math.cos(a) * 4.35), Math.sin(a) * 4.25];
    }),
    22
  );
  const scoop = mesh(scoopGeo, scoopMat, 4.4, 4.75, 0);
  scoop.scale.set(1.06, 1, 1.02);
  g.add(scoop);

  // Chunky ice-cream skirt & small white cream swirl dollop
  const skirt = mesh(cyl(4.4, 4.65, 1.15, 22), scoopMat, 3.6, 4.4, 0);
  skirt.rotation.z = -1.28;
  g.add(skirt);
  g.add(mesh(lathe([[0, 0], [1.4, 0.2], [1.2, 1.2], [0.4, 1.8], [0, 2.0]], 16), creamMat, 5.2, 6.9, 0.6));

  // Glossy melting puddle resting flat on y = 0 (extending to x = +11)
  const puddleOutline = [
    [-0.5, -2.5], [2.5, -4.6], [6.8, -4.2], [10.4, -1.8],
    [11.0, 1.2], [9.2, 4.2], [4.6, 4.8], [0.6, 3.6], [-1.2, 0.8],
  ];
  const puddle = mesh(slab(puddleOutline, 0.36, 0.14), puddleMat, 0, 0.5, 0);
  puddle.rotation.x = Math.PI / 2;
  g.add(puddle);

  // Thick drip streams connecting scoop into the puddle (ending >= 0.55 so bottom stays >= 0)
  for (const dripPts of [
    [[4.6, 3.2, 3.6], [5.4, 1.6, 4.1], [6.0, 0.55, 3.8]],
    [[6.8, 3.0, -2.6], [7.6, 1.5, -3.1], [8.2, 0.55, -2.8]],
  ]) {
    g.add(mesh(wire(dripPts, 0.52, 10, 8), puddleMat));
  }

  return g;
}

export function lighthouse() {
  const g = new THREE.Group();
  const redMat = paint(PALETTE.watermelon, { rough: 0.45 });
  const whiteMat = paint(PALETTE.white, { rough: 0.5 });
  const navyMat = paint(PALETTE.navy, { rough: 0.45 });
  const woodMat = paint(PALETTE.wood, { rough: 0.65 });
  const lampMat = paint(PALETTE.lampGlow, { rough: 0.2, glow: 6 });

  // Tapered 6-band tower shaft (y = 0..98, base radius 16 -> top radius 9.8)
  const bands = [
    { y0: 0, y1: 12, r0: 16.0, r1: 15.1, mat: redMat },
    { y0: 12, y1: 30, r0: 15.1, r1: 13.9, mat: whiteMat },
    { y0: 30, y1: 48, r0: 13.9, r1: 12.8, mat: redMat },
    { y0: 48, y1: 66, r0: 12.8, r1: 11.7, mat: whiteMat },
    { y0: 66, y1: 84, r0: 11.7, r1: 10.6, mat: redMat },
    { y0: 84, y1: 98, r0: 10.6, r1: 9.8, mat: whiteMat },
  ];
  for (const b of bands) {
    g.add(mesh(cyl(b.r1, b.r0, b.y1 - b.y0, 24), b.mat, 0, (b.y0 + b.y1) / 2, 0));
  }

  // Arched front door & stone step at +z base
  const step = mesh(slab(roundedRectOutline(7.8, 3.8, 0.4, 1), 1.4, 0.15), navyMat, 0, 1.55, 16.6);
  step.rotation.x = Math.PI / 2;
  g.add(step);

  const doorFrame = mesh(slab(roundedRectOutline(5.8, 10.8, 2.2, 2), 2.4, 0.2), whiteMat, 0, 6.6, 14.6);
  g.add(doorFrame);
  g.add(mesh(slab(roundedRectOutline(4.0, 9.0, 1.6, 2), 0.4, 0), woodMat, 0, 6.4, 17.0));

  // Two dark porthole windows on upper bands
  for (const [wy, wz] of [[39, 13.35], [75, 11.15]]) {
    const rim = mesh(cyl(2.1, 2.1, 0.9, 16), navyMat, 0, wy, wz);
    rim.rotation.x = Math.PI / 2;
    g.add(rim);
    const glass = mesh(cyl(1.45, 1.45, 1.05, 16), lampMat, 0, wy, wz + 0.06);
    glass.rotation.x = Math.PI / 2;
    g.add(glass);
  }

  // Flared balcony deck (y = 97.5..101.0)
  const deckProfile = [
    [0, 97.5], [9.8, 97.5], [13.2, 99.6], [13.4, 101.0], [0, 101.0],
  ];
  g.add(mesh(lathe(deckProfile, 24), navyMat));

  // Balcony railing (12 stanchion posts + mid & top rail rings)
  const postGeo = cyl(0.32, 0.36, 4.8, 8);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.add(mesh(postGeo, whiteMat, Math.sin(a) * 12.5, 103.3, Math.cos(a) * 12.5));
  }
  for (const ry of [103.3, 105.6]) {
    const ringPts = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return [Math.sin(a) * 12.5, ry, Math.cos(a) * 12.5];
    });
    g.add(mesh(wire(ringPts, 0.36, 28, 8, true), whiteMat));
  }

  // Glowing lamp room (glow 6, #FFE7B0) with 8 navy mullions proud by 0.12
  g.add(mesh(cyl(8.3, 8.3, 14.5, 24), lampMat, 0, 108.2, 0));
  g.add(mesh(cyl(8.8, 8.8, 1.4, 24), navyMat, 0, 101.6, 0));
  g.add(mesh(cyl(8.9, 8.9, 1.4, 24), navyMat, 0, 115.0, 0));
  const mullionGeo = cyl(0.34, 0.34, 13.6, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.add(mesh(mullionGeo, navyMat, Math.sin(a) * 8.42, 108.2, Math.cos(a) * 8.42));
  }

  // Red dome roof & spire finial reaching y = 130
  const roofProfile = [
    [0, 115.4], [10.4, 115.4], [10.1, 116.5], [8.2, 119.5],
    [4.4, 122.8], [1.4, 124.4], [0, 124.6],
  ];
  g.add(mesh(lathe(roofProfile, 24), redMat));
  g.add(mesh(cyl(1.3, 1.3, 1.4, 16), navyMat, 0, 125.0, 0));
  g.add(mesh(cyl(0.16, 0.45, 4.4, 10), navyMat, 0, 127.8, 0));

  return g;
}

export function sunglasses() {
  const g = new THREE.Group();
  const frameMat = paint(PALETTE.coral, { rough: 0.2, coat: 0.8 });
  const accentMat = paint(PALETTE.white, { rough: 0.35, coat: 0.5 });
  const armMat = paint(PALETTE.navy, { rough: 0.25, coat: 0.7 });

  // Double gate standing upright along z: 54 wide (x = -27..+27), 22 tall (y = 0..22)
  // Each opening 21 wide x 18 tall, completely open along z!
  const frame = new THREE.Group();
  frame.position.set(0, 0, 2.0);

  const ringLoop = (cx, mirrorSign) => {
    // Inner opening spans [cx - 10.5, cx + 10.5] x [2.0, 20.0] with tube r = 1.0
    const hw = 11.5;
    const yBot = 1.0;
    const yTop = 21.0;
    const pts = [
      [cx - hw + 2.4, yBot, 0],
      [cx + hw - 2.4, yBot, 0],
      [cx + hw, yBot + 2.4, 0],
      [cx + hw, yTop - 2.0, 0],
      [cx + hw - 2.0, yTop, 0],
      [cx - hw + 2.0, yTop, 0],
      [cx - hw, yTop - 2.0, 0],
      [cx - hw, yBot + 2.4, 0],
    ];
    if (mirrorSign < 0) pts.reverse();
    const ring = mesh(wire(pts, 1.0, 44, 12, true), frameMat);
    ring.scale.set(1, 1, 0.75);
    return ring;
  };

  frame.add(ringLoop(-14.5, -1));
  frame.add(ringLoop(14.5, 1));

  // Nose bridge connecting left (-4..0) and right (0..+4) frame rings above the car height
  const bridgePts = [
    [-3.4, 19.6, 0],
    [-1.4, 20.4, 0.15],
    [1.4, 20.4, 0.15],
    [3.4, 19.6, 0],
  ];
  const bridge = mesh(wire(bridgePts, 1.05, 12, 10), frameMat);
  bridge.scale.set(1, 0.85, 0.75);
  frame.add(bridge);

  // Subtle brow wings & white corner rivets on upper outer corners
  const rivetGeo = cyl(0.45, 0.45, 0.25, 12);
  for (const sx of [-1, 1]) {
    const wing = mesh(slab([[-1.5, -1.0], [1.5, -1.0], [1.7, 1.0], [-1.3, 1.0]], 1.4, 0.15), frameMat, sx * 25.0, 20.8, -0.7);
    frame.add(wing);
    const rivet = mesh(rivetGeo, accentMat, sx * 25.3, 20.9, 0.85);
    rivet.rotation.x = Math.PI / 2;
    frame.add(rivet);
  }

  // Arms folded back behind the top brow (y = 19.8..21.2, z = -1..-4.2) so gates stay 100% clear
  const leftArmPts = [
    [-26.0, 20.8, -0.6],
    [-25.6, 20.8, -2.5],
    [-16.0, 20.6, -2.6],
    [-4.0, 20.2, -2.6],
    [6.0, 19.7, -2.6],
  ];
  const rightArmPts = [
    [26.0, 20.8, -0.6],
    [25.6, 20.8, -4.1],
    [16.0, 20.6, -4.2],
    [4.0, 20.2, -4.2],
    [-6.0, 19.7, -4.2],
  ];
  for (const armPts of [leftArmPts, rightArmPts]) {
    const hinge = mesh(cyl(0.65, 0.65, 1.6, 10), accentMat, armPts[0][0] * 0.98, 20.8, -0.8);
    frame.add(hinge);
    const temple = mesh(wire(armPts, 0.72, 20, 10), armMat);
    temple.scale.set(1, 1.25, 0.7);
    frame.add(temple);
    capWireEnd(frame, armPts[armPts.length - 1], [armPts[0][0] < 0 ? 1 : -1, 0, 0], 0.72, armMat);
  }

  g.add(frame);
  return g;
}
