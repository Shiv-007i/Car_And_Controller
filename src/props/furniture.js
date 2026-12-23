import * as THREE from 'three/webgpu';
import { paint, mesh, box, cyl, lathe, wire, slab } from '../shapes.js';

const PALETTE = {
  honey: '#F6C66D',
  tangerine: '#E69B3A',
  coral: '#C85B48',
  periwinkle: '#7759A8',
  slate: '#263A40',
  cream: '#F7E7C6',
  sage: '#7FA07A',
  teal: '#3E7C82',
  brass: '#C9973F',
};

const BRASS_OPTS = { rough: 0.35, metal: 0.9 };

/** Closed end-cap for an exposed wire endpoint at `pos` pointing along `dir`. */
function capWireEnd(group, pos, dir, radius, material) {
  const cap = mesh(cyl(radius, radius, radius * 0.6, 8), material, ...pos);
  cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
  group.add(cap);
}

/** Generate a coiled spring tube along segment `a` -> `b`. */
function makeSpring(a, b, coilR, wireR, turns, material) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const axis = vb.clone().sub(va);
  const len = axis.length();
  const dir = axis.clone().normalize();
  const ref = Math.abs(dir.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  const u = new THREE.Vector3().crossVectors(dir, ref).normalize();
  const v = new THREE.Vector3().crossVectors(dir, u).normalize();

  const pts = [a];
  const samples = turns * 6;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const ang = t * turns * Math.PI * 2;
    const along = 0.06 * len + t * 0.88 * len;
    const p = va.clone().addScaledVector(dir, along)
      .addScaledVector(u, Math.cos(ang) * coilR)
      .addScaledVector(v, Math.sin(ang) * coilR);
    pts.push([p.x, p.y, p.z]);
  }
  pts.push(b);
  const group = new THREE.Group();
  group.add(mesh(wire(pts, wireR, samples, 6), material));
  const dirArr = [axis.x, axis.y, axis.z];
  capWireEnd(group, a, dirArr, wireR * 1.1, material);
  capWireEnd(group, b, dirArr, wireR * 1.1, material);
  return group;
}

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

/** Faceted 8-ribbed dome/cylinder geometry by pulling alternating radial columns inward. */
function ribbedBody(profile, sides = 16, ribScale = 0.84) {
  const geo = lathe(profile, sides);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.01) continue;
    const ang = Math.atan2(x, z);
    const step = Math.round(((ang < 0 ? ang + Math.PI * 2 : ang) / (Math.PI * 2)) * sides);
    if (step % 2 === 1) {
      pos.setX(i, x * ribScale);
      pos.setZ(i, z * ribScale);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function mug() {
  const g = new THREE.Group();
  const glazeMat = paint(PALETTE.teal, { rough: 0.25, coat: 0.6 });
  const footMat = paint(PALETTE.cream, { rough: 0.85 });
  const stripeMat = paint(PALETTE.cream, { rough: 0.25, coat: 0.6 });
  const coffeeMat = paint('#3B2216', { rough: 0.15, coat: 0.7 });

  // Unglazed recessed foot ring resting on y = 0
  const footProfile = [
    [0, 0.3], [10.2, 0.3], [10.6, 0], [12.1, 0],
    [12.5, 0.45], [12.5, 2.0], [0, 2.0],
  ];
  g.add(mesh(lathe(footProfile, 28), footMat));

  // Hollow ceramic body with thick rounded lip (outer radius 13, height 24)
  const bodyProfile = [
    [0, 1.6], [12.5, 1.6], [12.95, 2.6], [13.0, 4.0],
    [13.0, 22.8], [12.88, 23.45], [12.45, 23.88], [11.95, 24.0],
    [11.45, 23.85], [11.2, 23.3], [11.15, 20.0], [10.95, 4.5],
    [9.4, 3.0], [0, 2.8],
  ];
  g.add(mesh(lathe(bodyProfile, 28), glazeMat));

  // Cream glaze stripe raised 0.08 proud to avoid z-fighting
  const stripeProfile = [
    [12.88, 16.4], [13.08, 16.55], [13.08, 18.25], [12.88, 18.4], [12.88, 16.4],
  ];
  g.add(mesh(lathe(stripeProfile, 28), stripeMat));

  // Coffee surface disc at y = 20
  const coffee = mesh(cyl(11.22, 11.22, 0.4, 28), coffeeMat, 0, 19.8, 0);
  coffee.name = 'coffee';
  g.add(coffee);

  // Comfortable ear handle toward +x reaching x = 23 (tube radius 1.45 + curve x 21.55)
  const handlePts = [
    [12.0, 18.8, 0],
    [14.2, 19.4, 0],
    [19.2, 19.4, 0],
    [21.4, 16.4, 0],
    [21.55, 12.2, 0],
    [20.4, 7.6, 0],
    [16.8, 5.2, 0],
    [12.0, 5.6, 0],
  ];
  const handle = mesh(wire(handlePts, 1.45, 28, 12), glazeMat);
  handle.scale.set(1, 1, 1.15);
  g.add(handle);

  return g;
}

export function lamp() {
  const g = new THREE.Group();
  const coralMat = paint(PALETTE.coral, { rough: 0.35, coat: 0.4 });
  const creamMat = paint(PALETTE.cream, { rough: 0.5 });
  const brassMat = paint(PALETTE.brass, BRASS_OPTS);
  const slateMat = paint(PALETTE.slate, { rough: 0.65 });
  const bulbMat = paint('#FFD9A0', { rough: 0.2, glow: 6 });

  // Heavy round base centred on origin: radius 12, height 3
  g.add(mesh(cyl(11.95, 12.0, 0.35, 28), slateMat, 0, 0.175, 0));
  const baseProfile = [
    [0, 0.3], [12.0, 0.3], [12.0, 1.05], [11.3, 1.75],
    [9.4, 2.25], [8.8, 3.0], [0, 3.0],
  ];
  g.add(mesh(lathe(baseProfile, 28), coralMat));

  // Brass toggle switch on base
  g.add(mesh(cyl(1.4, 1.5, 0.4, 12), slateMat, -5.2, 2.45, 5.2));
  g.add(mesh(cyl(0.95, 1.05, 0.85, 12), brassMat, -5.2, 2.85, 5.2));

  // Base turret & lower joint J0 at (2, 7.5, 0)
  g.add(mesh(cyl(2.6, 3.2, 4.0, 16), brassMat, 2, 4.8, 0));
  const j0Pin = mesh(cyl(1.5, 1.5, 3.8, 14), brassMat, 2, 7.5, 0);
  j0Pin.rotation.x = Math.PI / 2;
  g.add(j0Pin);
  g.add(mesh(box(1.8, 2.6, 0.6, 0.15), brassMat, 2, 6.4, 1.45));
  g.add(mesh(box(1.8, 2.6, 0.6, 0.15), brassMat, 2, 6.4, -1.45));

  // Twin lower arm struts from J0 (2, 7.5) up to elbow J1 (16, 48)
  for (const sz of [-1.05, 1.05]) {
    g.add(mesh(wire([[2, 7.5, sz], [16, 48, sz]], 0.55, 8, 8), brassMat));
  }
  // Visible springs alongside lower arm
  g.add(makeSpring([3.6, 7.8, 1.8], [10.6, 28.0, 1.8], 0.72, 0.18, 8, brassMat));
  g.add(makeSpring([3.6, 7.8, -1.8], [10.6, 28.0, -1.8], 0.72, 0.18, 8, brassMat));

  // Elbow joint J1 at (16, 48, 0)
  const j1Drum = mesh(cyl(2.2, 2.2, 4.2, 16), brassMat, 16, 48, 0);
  j1Drum.rotation.x = Math.PI / 2;
  g.add(j1Drum);
  const j1Knob = mesh(cyl(1.35, 1.35, 0.9, 12), slateMat, 16, 48, 2.5);
  j1Knob.rotation.x = Math.PI / 2;
  g.add(j1Knob);

  // Upper arm from J1 (16, 48, 0) rising to wrist J2 (-28, 86.5, 0)
  g.add(mesh(wire([[16, 48, 0], [-28, 86.5, 0]], 0.75, 12, 10), brassMat));
  // Elbow tension spring
  g.add(makeSpring([14.2, 39.0, 0], [5.5, 57.5, 0], 0.75, 0.18, 8, brassMat));

  // Wrist joint J2 at (-28, 86.5, 0), top reaching ~88
  const j2Drum = mesh(cyl(1.75, 1.75, 3.2, 14), brassMat, -28, 86.5, 0);
  j2Drum.rotation.x = Math.PI / 2;
  g.add(j2Drum);
  g.add(mesh(wire([[-28, 86.5, 0], [-33.5, 81.2, 0]], 0.7, 6, 8), brassMat));

  // Bell shade tilted 30 deg so opening faces down & toward -x
  const head = new THREE.Group();
  head.position.set(-33.5, 81.2, 0);
  head.rotation.z = -Math.PI / 6;

  // Ventilated brass finial cap on shade top
  head.add(mesh(cyl(2.6, 3.0, 2.0, 18), brassMat, 0, 1.2, 0));
  head.add(mesh(cyl(1.4, 2.2, 1.4, 16), brassMat, 0, 2.6, 0));

  // Coral outer bell shade (closed wall shell)
  const outerShadeProfile = [
    [0, 0.4], [3.1, 0.4], [3.4, -0.4], [4.0, -3.5],
    [6.5, -8.5], [10.4, -14.2], [11.5, -16.4], [11.2, -16.8],
    [10.75, -16.5], [10.6, -15.6], [9.5, -14.0], [5.9, -8.5],
    [3.3, -3.5], [2.7, -0.8], [0, -0.8],
  ];
  head.add(mesh(lathe(outerShadeProfile, 24), coralMat));

  // Cream reflective interior liner inset cleanly inside shade wall
  const innerShadeProfile = [
    [0, -1.2], [2.6, -1.2], [3.2, -3.6], [5.8, -8.5],
    [9.4, -14.0], [10.52, -15.6], [10.2, -15.6], [9.1, -14.0],
    [5.5, -8.5], [2.9, -3.6], [2.3, -1.5], [0, -1.5],
  ];
  head.add(mesh(lathe(innerShadeProfile, 24), creamMat));

  // Socket & warm glowing bulb centred near (-40, 70, 0)
  head.add(mesh(cyl(1.8, 1.9, 3.2, 14), brassMat, 0, -7.2, 0));
  const bulbProfile = [
    [0, -8.4], [1.5, -8.6], [2.1, -9.8], [3.35, -11.8],
    [3.45, -13.2], [2.6, -14.6], [1.2, -15.3], [0, -15.45],
  ];
  const bulb = mesh(lathe(bulbProfile, 18), bulbMat, 0, 0, 0);
  bulb.name = 'bulb';
  head.add(bulb);
  g.add(head);

  // Power cable exiting base toward +z
  g.add(mesh(cyl(0.95, 1.1, 1.4, 10), slateMat, 0, 1.1, 11.4));
  const cablePts = [
    [0, 1.1, 11.0],
    [0, 0.7, 14.5],
    [2.6, 0.6, 19.5],
    [-1.8, 0.6, 25.0],
    [1.2, 0.6, 30.5],
  ];
  g.add(mesh(wire(cablePts, 0.6, 24, 8), slateMat));
  capWireEnd(g, [1.2, 0.6, 30.5], [3.0, 0, 5.5], 0.6, slateMat);

  return g;
}

/** Curved two-sided leaf blade with a V-shaped centre fold along its spine. */
function makeLeafGeometry(length, width, arch, fold) {
  const rows = 5;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= rows; i++) {
    const v = i / rows;
    const w = i === rows ? 0 : width * Math.sin(Math.pow(v, 0.72) * Math.PI);
    const z = length * v;
    const y = arch * (v * 1.45 - v * v * 1.65);
    const fy = y + fold * (1 - v * 0.45) * (w > 0 ? 1 : 0);

    if (i === rows) {
      positions.push(0, y, z);
    } else {
      positions.push(-w * 0.5, fy, z, 0, y, z, w * 0.5, fy, z);
    }
  }

  for (let i = 0; i < rows - 1; i++) {
    const a = i * 3;
    const b = (i + 1) * 3;
    indices.push(a, a + 1, b + 1, a, b + 1, b);
    indices.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
  }
  const lastRow = (rows - 1) * 3;
  const tip = rows * 3;
  indices.push(lastRow, lastRow + 1, tip, lastRow + 1, lastRow + 2, tip);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function plant() {
  const g = new THREE.Group();
  const potMat = paint(PALETTE.coral, { rough: 0.82 });
  const soilMat = paint('#3B2A22', { rough: 0.95 });
  const stemMat = paint('#5A7F58', { rough: 0.6 });
  const sageLeafMat = paint(PALETTE.sage, { rough: 0.5, side: THREE.DoubleSide });
  const deepLeafMat = paint('#4B7355', { rough: 0.48, side: THREE.DoubleSide });

  // Terracotta saucer resting on y = 0
  const saucerProfile = [
    [0, 0], [10.0, 0], [10.6, 0.3], [12.1, 2.5],
    [11.6, 2.75], [11.2, 2.4], [10.1, 0.8], [0, 0.8],
  ];
  g.add(mesh(lathe(saucerProfile, 24), potMat));

  // Terracotta pot (radius 12 at lip, height 20)
  const potProfile = [
    [0, 0.8], [8.1, 0.8], [11.0, 16.4], [11.9, 16.75],
    [12.0, 19.8], [11.7, 20.0], [10.8, 20.0], [10.6, 19.7],
    [10.5, 16.2], [0, 16.2],
  ];
  g.add(mesh(lathe(potProfile, 24), potMat));

  // Mounded potting soil
  const soilProfile = [
    [0, 18.6], [4.5, 18.4], [9.2, 17.8], [10.6, 17.3], [10.6, 16.2], [0, 16.2],
  ];
  g.add(mesh(lathe(soilProfile, 20), soilMat));

  // 16 arching stems with broad folded two-sided leaves across 3 tiers (height ~70, spread ~34)
  const leaves = [
    // Inner upright tier (4)
    { az: 0.4, rBase: 1.5, rMid: 4.5, yMid: 40, rEnd: 7.5, yEnd: 58, len: 16.5, wid: 8.8, pitch: -0.58, mat: sageLeafMat },
    { az: 2.0, rBase: 1.8, rMid: 5.0, yMid: 43, rEnd: 8.5, yEnd: 62, len: 15.5, wid: 8.4, pitch: -0.52, mat: sageLeafMat },
    { az: 3.6, rBase: 1.4, rMid: 4.2, yMid: 39, rEnd: 7.0, yEnd: 56, len: 16.0, wid: 8.6, pitch: -0.56, mat: deepLeafMat },
    { az: 5.1, rBase: 1.6, rMid: 4.8, yMid: 42, rEnd: 8.0, yEnd: 61, len: 15.0, wid: 8.2, pitch: -0.55, mat: sageLeafMat },
    // Middle lush tier (6)
    { az: 0.0, rBase: 2.5, rMid: 8.0, yMid: 32, rEnd: 13.5, yEnd: 46, len: 17.0, wid: 9.6, pitch: -0.25, mat: deepLeafMat },
    { az: 1.05, rBase: 2.8, rMid: 8.5, yMid: 34, rEnd: 14.5, yEnd: 49, len: 16.5, wid: 9.2, pitch: -0.32, mat: sageLeafMat },
    { az: 2.1, rBase: 2.4, rMid: 7.8, yMid: 31, rEnd: 13.0, yEnd: 45, len: 17.5, wid: 9.8, pitch: -0.22, mat: deepLeafMat },
    { az: 3.15, rBase: 2.6, rMid: 8.4, yMid: 33, rEnd: 14.0, yEnd: 47, len: 16.8, wid: 9.4, pitch: -0.28, mat: sageLeafMat },
    { az: 4.2, rBase: 2.7, rMid: 8.2, yMid: 32, rEnd: 13.8, yEnd: 46, len: 17.2, wid: 9.5, pitch: -0.26, mat: deepLeafMat },
    { az: 5.25, rBase: 2.5, rMid: 8.6, yMid: 34, rEnd: 14.8, yEnd: 48, len: 16.4, wid: 9.0, pitch: -0.30, mat: sageLeafMat },
    // Outer sweeping tier (6, spread up to ~33.5)
    { az: 0.52, rBase: 3.6, rMid: 10.5, yMid: 26, rEnd: 17.5, yEnd: 33, len: 16.5, wid: 9.8, pitch: 0.05, mat: deepLeafMat },
    { az: 1.57, rBase: 3.8, rMid: 11.0, yMid: 25, rEnd: 18.0, yEnd: 31, len: 16.0, wid: 9.6, pitch: 0.08, mat: sageLeafMat },
    { az: 2.62, rBase: 3.5, rMid: 10.2, yMid: 27, rEnd: 17.2, yEnd: 34, len: 16.8, wid: 10.0, pitch: 0.02, mat: deepLeafMat },
    { az: 3.67, rBase: 3.7, rMid: 10.8, yMid: 25, rEnd: 17.8, yEnd: 32, len: 16.2, wid: 9.5, pitch: 0.06, mat: deepLeafMat },
    { az: 4.71, rBase: 3.6, rMid: 10.4, yMid: 26, rEnd: 17.4, yEnd: 33, len: 16.6, wid: 9.7, pitch: 0.04, mat: sageLeafMat },
    { az: 5.76, rBase: 3.8, rMid: 11.2, yMid: 24, rEnd: 18.2, yEnd: 31, len: 15.8, wid: 9.4, pitch: 0.10, mat: deepLeafMat },
  ];

  for (const cfg of leaves) {
    const cx = Math.sin(cfg.az);
    const cz = Math.cos(cfg.az);
    const stemPts = [
      [cx * cfg.rBase, 17.0, cz * cfg.rBase],
      [cx * cfg.rMid, cfg.yMid, cz * cfg.rMid],
      [cx * cfg.rEnd, cfg.yEnd, cz * cfg.rEnd],
    ];
    g.add(mesh(wire(stemPts, 0.48, 8, 6), stemMat));
    capWireEnd(g, stemPts[2], [cx * (cfg.rEnd - cfg.rMid), cfg.yEnd - cfg.yMid, cz * (cfg.rEnd - cfg.rMid)], 0.48, stemMat);

    const leafGeo = makeLeafGeometry(cfg.len, cfg.wid, 3.2, 1.35);
    const leaf = mesh(leafGeo, cfg.mat, cx * cfg.rEnd, cfg.yEnd, cz * cfg.rEnd);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = cfg.az;
    leaf.rotation.x = cfg.pitch;
    g.add(leaf);
  }

  return g;
}

export function headphones() {
  const g = new THREE.Group();
  const shellMat = paint(PALETTE.slate, { rough: 0.45 });
  const cushionMat = paint('#344A52', { rough: 0.85 });
  const brassMat = paint(PALETTE.brass, BRASS_OPTS);
  const accentMat = paint(PALETTE.coral, { rough: 0.55 });
  const stitchMat = paint(PALETTE.cream, { rough: 0.7 });

  // Closed ear-cup housing lathe (local +y points outward from head)
  const cupProfile = [
    [0, 0], [8.85, 0], [9.0, 0.7], [8.9, 2.2],
    [7.4, 3.9], [5.0, 4.7], [0, 4.8],
  ];
  // Plush toroidal ear cushion lathe (local +y points inward toward head)
  const cushionProfile = [
    [4.4, 0], [8.75, 0], [8.9, 1.3], [8.3, 2.8],
    [6.6, 3.3], [4.9, 2.7], [4.3, 1.4], [4.4, 0],
  ];

  for (const side of [-1, 1]) {
    const cupGroup = new THREE.Group();
    cupGroup.position.set(0, 9, side * 19);

    const housing = mesh(lathe(cupProfile, 24), shellMat);
    housing.rotation.x = side * (Math.PI / 2);
    cupGroup.add(housing);

    // Brass outer trim ring raised 0.08 proud
    const trim = mesh(lathe([[5.1, 4.55], [5.5, 4.75], [5.1, 4.95], [4.8, 4.75], [5.1, 4.55]], 24), brassMat);
    trim.rotation.x = side * (Math.PI / 2);
    cupGroup.add(trim);

    // Inward-facing ear cushion and driver disc
    const cushion = mesh(lathe(cushionProfile, 24), cushionMat);
    cushion.rotation.x = -side * (Math.PI / 2);
    cupGroup.add(cushion);

    const driver = mesh(cyl(4.45, 4.45, 0.6, 16), accentMat, 0, 0, -side * 0.3);
    driver.rotation.x = Math.PI / 2;
    cupGroup.add(driver);

    // Stitching dashes around the cushion face
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const st = mesh(cyl(0.18, 0.18, 0.8, 5), stitchMat, Math.cos(a) * 6.8, Math.sin(a) * 6.8, -side * 3.32);
      st.rotation.z = a;
      cupGroup.add(st);
    }

    // Articulated U-yoke gripping cup at x = +-9.1, y = 9
    const yokePts = [
      [-9.1, 0, 0],
      [-9.6, 4.5, 0],
      [-7.2, 9.2, 0],
      [0, 10.6, 0],
      [7.2, 9.2, 0],
      [9.6, 4.5, 0],
      [9.1, 0, 0],
    ];
    cupGroup.add(mesh(wire(yokePts, 0.65, 18, 8), brassMat));
    for (const px of [-9.2, 9.2]) {
      const pin = mesh(cyl(1.0, 1.0, 0.8, 10), brassMat, px, 0, 0);
      pin.rotation.z = Math.PI / 2;
      cupGroup.add(pin);
    }

    // Slider stem & clamping block connecting yoke to headband
    cupGroup.add(mesh(cyl(0.9, 0.9, 5.2, 10), brassMat, 0, 12.8, 0));
    const slider = mesh(slab(roundedRectOutline(5.8, 3.8, 0.5, 1), 2.8, 0.15), shellMat, 0, 14.0, -1.4);
    cupGroup.add(slider);

    g.add(cupGroup);
  }

  // Arched headband core & wide coral top cushion peaking at y = 44
  const bandPts = [
    [0, 23.2, -19.0],
    [0, 31.5, -16.8],
    [0, 38.4, -11.2],
    [0, 42.1, -4.5],
    [0, 42.8, 0],
    [0, 42.1, 4.5],
    [0, 38.4, 11.2],
    [0, 31.5, 16.8],
    [0, 23.2, 19.0],
  ];
  const bandCore = mesh(wire(bandPts, 1.2, 24, 10), shellMat);
  bandCore.scale.set(2.2, 1, 1);
  g.add(bandCore);

  const padPts = [
    [0, 35.5, -14.2],
    [0, 40.5, -7.8],
    [0, 42.4, 0],
    [0, 40.5, 7.8],
    [0, 35.5, 14.2],
  ];
  const pad = mesh(wire(padPts, 1.6, 18, 10), accentMat);
  pad.scale.set(1.9, 1, 1);
  g.add(pad);
  for (const pz of [-14.2, 14.2]) {
    const endCap = mesh(cyl(1.6, 1.6, 1.2, 10), brassMat, 0, 35.5, pz);
    endCap.scale.set(1.9, 1, 1);
    endCap.rotation.x = pz < 0 ? 0.72 : -0.72;
    g.add(endCap);
  }

  // Dual stitching lines along padded headband edges
  for (const sx of [-2.1, 2.1]) {
    const stitchPts = padPts.map(([x, y, z]) => [sx, y + 1.15, z]);
    g.add(mesh(wire(stitchPts, 0.16, 16, 6), stitchMat));
  }

  // Audio cable curling away from +z cup with 3.5mm brass jack plug
  const cablePts = [
    [0, 1.6, 21.0],
    [3.8, 0.45, 24.5],
    [9.5, 0.45, 25.2],
    [13.0, 0.45, 20.5],
    [10.2, 0.45, 16.0],
    [14.2, 0.45, 13.5],
  ];
  g.add(mesh(cyl(0.65, 0.85, 1.8, 8), brassMat, 0, 1.4, 21.0));
  g.add(mesh(wire(cablePts, 0.42, 22, 8), shellMat));
  // Plug sleeve & brass tip
  const sleeve = mesh(cyl(0.7, 0.65, 2.4, 10), shellMat, 14.9, 0.45, 13.05);
  sleeve.rotation.z = Math.PI / 2;
  sleeve.rotation.y = 0.55;
  g.add(sleeve);
  const tip = mesh(cyl(0.28, 0.28, 1.8, 8), brassMat, 16.7, 0.45, 11.95);
  tip.rotation.z = Math.PI / 2;
  tip.rotation.y = 0.55;
  g.add(tip);

  return g;
}

export function bookClosed(color, w = 36, h = 6, d = 50) {
  const g = new THREE.Group();
  const coverMat = paint(color, { rough: 0.55 });
  const pageMat = paint(PALETTE.cream, { rough: 0.82 });
  const lineMat = paint('#E2CEA8', { rough: 0.88 });
  const bandMat = paint(PALETTE.brass, BRASS_OPTS);

  const ct = Math.min(0.75, h * 0.14);
  const ov = Math.min(1.2, w * 0.035, d * 0.025);
  const spineR = h / 2;
  const boardW = w - spineR;
  const boardX = spineR / 2;

  // Bottom and top cover boards
  g.add(mesh(box(boardW, ct, d, 0.12), coverMat, boardX, ct / 2, 0));
  g.add(mesh(box(boardW, ct, d, 0.12), coverMat, boardX, h - ct / 2, 0));

  // Rounded spine at -x
  const spine = mesh(cyl(spineR, spineR, d, 16), coverMat, -w / 2 + spineR, spineR, 0);
  spine.rotation.x = Math.PI / 2;
  g.add(spine);

  // Spine title bands wrapping the -x arc without poking below y = 0
  const bandPts = [];
  for (let i = 0; i <= 8; i++) {
    const a = (Math.PI * 0.62) + (i / 8) * (Math.PI * 0.76);
    bandPts.push([Math.cos(a) * (spineR + 0.08), Math.sin(a) * (spineR + 0.08)]);
  }
  for (let i = 8; i >= 0; i--) {
    const a = (Math.PI * 0.62) + (i / 8) * (Math.PI * 0.76);
    bandPts.push([Math.cos(a) * (spineR - 0.15), Math.sin(a) * (spineR - 0.15)]);
  }
  const bandPositions = [
    [-d * 0.42, 0.9],
    [-d * 0.36, 0.6],
    [-d * 0.16, 4.2],
    [d * 0.36, 0.6],
    [d * 0.42, 0.9],
  ];
  for (const [bz, bw] of bandPositions) {
    g.add(mesh(slab(bandPts, bw, 0), bandMat, -w / 2 + spineR, spineR, bz - bw / 2));
  }

  // Page block & layered page ribs on three sides (+x, +z, -z)
  const pw = w - spineR - ov;
  const ph = h - 2 * ct + 0.12;
  const pd = d - 2 * ov;
  const pageX = (spineR - ov) / 2;
  g.add(mesh(box(pw, ph, pd, 0.04), pageMat, pageX, h / 2, 0));

  const ribCount = 5;
  const ribH = 0.22;
  const ribOutline = [
    [-pw / 2 - 0.06, -pd / 2 - 0.06],
    [pw / 2 + 0.06, -pd / 2 - 0.06],
    [pw / 2 + 0.06, pd / 2 + 0.06],
    [-pw / 2 - 0.06, pd / 2 + 0.06],
  ];
  for (let i = 1; i <= ribCount; i++) {
    const ry = ct + (i / (ribCount + 1)) * (h - 2 * ct);
    const rib = mesh(slab(ribOutline, ribH, 0), lineMat, pageX, ry + ribH / 2, 0);
    rib.rotation.x = Math.PI / 2;
    g.add(rib);
  }

  // Simple inlaid geometric emblem on front cover (+y), flush within 0.1 proud
  const emblemZ = -d * 0.06;
  const rOuter = Math.min(boardW, d) * 0.17;
  const rInner = rOuter * 0.62;
  const diamond = [
    [0, -rOuter], [rOuter * 0.72, 0], [0, rOuter], [-rOuter * 0.72, 0],
  ];
  const emblem = mesh(slab(diamond, 0.15, 0), bandMat, boardX, h + 0.05, emblemZ);
  emblem.rotation.x = Math.PI / 2;
  g.add(emblem);

  g.add(mesh(cyl(rInner * 0.55, rInner * 0.55, 0.17, 8), coverMat, boardX, h + 0.015, emblemZ));

  // Subtle brass corner accent bars (0.06 proud)
  const barW = boardW * 0.66;
  const barGeo = slab([[-barW / 2, -0.35], [barW / 2, -0.35], [barW / 2, 0.35], [-barW / 2, 0.35]], 0.15, 0);
  for (const bz of [-d * 0.38, d * 0.38]) {
    const bar = mesh(barGeo, bandMat, boardX, h + 0.06, bz);
    bar.rotation.x = Math.PI / 2;
    g.add(bar);
  }

  return g;
}

export function puzzleCube() {
  const g = new THREE.Group();
  const bodyMat = paint(PALETTE.slate, { rough: 0.45 });
  const stickerMats = {
    top: paint(PALETTE.honey, { rough: 0.32 }),
    bottom: paint(PALETTE.cream, { rough: 0.32 }),
    front: paint(PALETTE.coral, { rough: 0.32 }),
    back: paint(PALETTE.periwinkle, { rough: 0.32 }),
    right: paint(PALETTE.tangerine, { rough: 0.32 }),
    left: paint(PALETTE.sage, { rough: 0.32 }),
  };

  // Chamfered square cubie & rounded square sticker outlines to stay crisp and well under 6k tris
  const cubieOutline = roundedRectOutline(4.46, 4.46, 0.35, 1);
  const cubieGeo = slab(cubieOutline, 4.46, 0.2);
  const stickerGeo = slab(roundedRectOutline(3.85, 3.85, 0.45, 2), 0.22, 0);

  const step = 5.0;
  const topLayer = new THREE.Group();
  topLayer.rotation.y = THREE.MathUtils.degToRad(24);
  g.add(topLayer);

  // Dark central core spindle visible in the gap when twisted
  g.add(mesh(cyl(2.6, 2.6, 10.5, 12), bodyMat, 0, 7.5, 0));

  for (let ix = -1; ix <= 1; ix++) {
    for (let iy = 0; iy <= 2; iy++) {
      for (let iz = -1; iz <= 1; iz++) {
        if (ix === 0 && iy === 1 && iz === 0) continue;
        const parent = iy === 2 ? topLayer : g;
        const cx = ix * step;
        const cy = 2.5 + iy * step;
        const cz = iz * step;

        parent.add(mesh(cubieGeo, bodyMat, cx, cy, cz - 2.23));

        // Outer stickers positioned so total cube outer extent is 15 x 15 x 15
        if (iy === 2) {
          const s = mesh(stickerGeo, stickerMats.top, cx, cy + 2.5, cz);
          s.rotation.x = Math.PI / 2;
          parent.add(s);
        }
        if (iy === 0) {
          const s = mesh(stickerGeo, stickerMats.bottom, cx, cy - 2.28, cz);
          s.rotation.x = Math.PI / 2;
          parent.add(s);
        }
        if (iz === 1) {
          parent.add(mesh(stickerGeo, stickerMats.front, cx, cy, cz + 2.28));
        }
        if (iz === -1) {
          parent.add(mesh(stickerGeo, stickerMats.back, cx, cy, cz - 2.5));
        }
        if (ix === 1) {
          const s = mesh(stickerGeo, stickerMats.right, cx + 2.28, cy, cz);
          s.rotation.y = Math.PI / 2;
          parent.add(s);
        }
        if (ix === -1) {
          const s = mesh(stickerGeo, stickerMats.left, cx - 2.5, cy, cz);
          s.rotation.y = Math.PI / 2;
          parent.add(s);
        }
      }
    }
  }

  return g;
}

export function pencilCup() {
  const g = new THREE.Group();
  const cupMat = paint(PALETTE.sage, { rough: 0.58, flat: true });
  const brassMat = paint(PALETTE.brass, BRASS_OPTS);
  const woodMat = paint(PALETTE.cream, { rough: 0.78 });
  const slateMat = paint(PALETTE.slate, { rough: 0.5 });
  const honeyMat = paint(PALETTE.honey, { rough: 0.55 });
  const coralMat = paint(PALETTE.coral, { rough: 0.45 });
  const tealMat = paint(PALETTE.teal, { rough: 0.45 });
  const rulerTickMat = paint(PALETTE.slate, { rough: 0.6 });

  // Faceted 10-sided cup (radius 9, height 22)
  const cupProfile = [
    [0, 0], [7.8, 0], [9.0, 22.0], [8.1, 22.0], [7.0, 1.6], [0, 1.6],
  ];
  g.add(mesh(lathe(cupProfile, 10), cupMat));

  // Brass collar band near rim raised 0.08 proud
  const rimBand = [
    [8.88, 19.8], [9.02, 19.8], [9.06, 20.8], [8.9, 20.8], [8.88, 19.8],
  ];
  g.add(mesh(lathe(rimBand, 10), brassMat));

  // Helper to orient a tool standing in the cup
  const placeTool = (toolGroup, x, z, tiltX, tiltZ) => {
    toolGroup.position.set(x, 1.7, z);
    toolGroup.rotation.set(tiltX, 0, tiltZ);
    g.add(toolGroup);
  };

  // 6 upright leaning pencils
  const pencilConfigs = [
    { color: PALETTE.honey, len: 36, x: -3.5, z: -2.2, tx: -0.14, tz: 0.16, tipUp: true },
    { color: PALETTE.coral, len: 40, x: 2.2, z: -3.6, tx: -0.16, tz: -0.12, tipUp: true },
    { color: PALETTE.teal, len: 35, x: 4.0, z: 1.5, tx: 0.10, tz: -0.18, tipUp: true },
    { color: PALETTE.periwinkle, len: 38, x: -1.8, z: 3.8, tx: 0.16, tz: 0.10, tipUp: true },
    { color: PALETTE.tangerine, len: 34, x: 0.5, z: -1.0, tx: -0.12, tz: 0.14, tipUp: false },
    { color: PALETTE.slate, len: 39, x: -3.8, z: 1.4, tx: 0.14, tz: 0.16, tipUp: true },
  ];

  for (const cfg of pencilConfigs) {
    const p = new THREE.Group();
    const shaftMat = paint(cfg.color, { rough: 0.45, flat: true });
    const shaftLen = cfg.len - 3.2;
    p.add(mesh(cyl(0.65, 0.65, shaftLen, 6), shaftMat, 0, shaftLen / 2 + 1.0, 0));
    p.add(mesh(cyl(0.68, 0.68, 1.2, 8), brassMat, 0, 1.2, 0));
    p.add(mesh(cyl(0.64, 0.64, 1.0, 8), coralMat, 0, 0.5, 0));
    p.add(mesh(cyl(0.18, 0.65, 2.2, 6), woodMat, 0, shaftLen + 2.1, 0));
    p.add(mesh(cyl(0.01, 0.18, 0.7, 6), slateMat, 0, shaftLen + 3.55, 0));
    if (!cfg.tipUp) {
      p.rotation.x = Math.PI;
      p.position.y = cfg.len;
    }
    const wrapper = new THREE.Group();
    wrapper.add(p);
    placeTool(wrapper, cfg.x, cfg.z, cfg.tx, cfg.tz);
  }

  // Paint brush reaching ~46
  const brush = new THREE.Group();
  brush.add(mesh(cyl(0.45, 0.75, 36, 10), paint(PALETTE.tangerine, { rough: 0.4 }), 0, 18, 0));
  brush.add(mesh(cyl(0.82, 0.55, 3.2, 10), brassMat, 0, 37.5, 0));
  const bristleProfile = [
    [0, 39.0], [0.78, 39.0], [0.95, 41.2], [0.55, 43.2], [0, 44.5],
  ];
  brush.add(mesh(lathe(bristleProfile, 10), slateMat));
  placeTool(brush, 1.2, 2.6, 0.12, -0.08);

  // Ruler reaching total height ~48
  const ruler = new THREE.Group();
  const rulerBody = slab([[-1.9, 0], [1.9, 0], [1.9, 46.5], [-1.9, 46.5]], 0.45, 0.04);
  ruler.add(mesh(rulerBody, honeyMat, 0, 0, -0.22));
  const tickGeo = slab([[-0.5, -0.14], [0.5, -0.14], [0.5, 0.14], [-0.5, 0.14]], 0.12, 0);
  for (let ty = 24; ty <= 44.5; ty += 2.5) {
    ruler.add(mesh(tickGeo, rulerTickMat, -1.35, ty, 0.2));
  }
  placeTool(ruler, -1.0, -3.2, -0.12, 0.05);

  // Scissors (blades inside cup, finger loops rising to ~38)
  const scissors = new THREE.Group();
  const bladeOutline = [[-0.65, 0], [0.65, 0], [0.45, 16], [0, 22], [-0.65, 16]];
  const bladeGeo = slab(bladeOutline, 0.25, 0);
  const b1 = mesh(bladeGeo, brassMat, -0.2, 0, -0.14);
  b1.rotation.z = -0.08;
  scissors.add(b1);
  const b2 = mesh(bladeGeo, brassMat, 0.2, 0, 0.14);
  b2.rotation.z = 0.08;
  b2.rotation.y = Math.PI;
  scissors.add(b2);
  const pivot = mesh(cyl(0.45, 0.45, 0.65, 8), slateMat, 0, 17.5, 0);
  pivot.rotation.x = Math.PI / 2;
  scissors.add(pivot);

  for (const side of [-1, 1]) {
    const stem = mesh(wire([[side * 0.4, 17.5, 0], [side * 2.5, 25.5, 0]], 0.42, 6, 6), tealMat);
    scissors.add(stem);
    const loopPts = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      loopPts.push([side * 2.5 + Math.cos(a) * 1.65, 29.8 + Math.sin(a) * 4.4, 0]);
    }
    scissors.add(mesh(wire(loopPts, 0.46, 20, 8, true), tealMat));
  }
  placeTool(scissors, 3.0, -0.8, -0.06, -0.14);

  return g;
}

export function polaroid(seed = 0) {
  const g = new THREE.Group();
  const frameMat = paint(PALETTE.cream, { rough: 0.55 });
  const pegMat = paint(PALETTE.tangerine, { rough: 0.72 });

  const tilt = THREE.MathUtils.degToRad(12);
  const card = new THREE.Group();
  // Bottom edge rests at y = 0, tilted slightly back toward -z (world height ~24)
  card.position.set(0, 0, 2.2);
  card.rotation.x = -tilt;

  const w = 20;
  const h = 24.5;
  // Backing plate
  card.add(mesh(slab(roundedRectOutline(w, h, 0.25, 1), 0.55, 0), frameMat, 0, h / 2, -0.55));

  // Raised cream frame border creating a 17 x 17 window (bottom chin = 5.8)
  const borderDepth = 0.62;
  const rect = (rw, rh) => slab([[-rw / 2, -rh / 2], [rw / 2, -rh / 2], [rw / 2, rh / 2], [-rw / 2, rh / 2]], borderDepth, 0);
  card.add(mesh(rect(20, 1.7), frameMat, 0, h - 0.85, 0));
  card.add(mesh(rect(20, 5.8), frameMat, 0, 2.9, 0));
  card.add(mesh(rect(1.5, 17.0), frameMat, -9.25, 14.3, 0));
  card.add(mesh(rect(1.5, 17.0), frameMat, 9.25, 14.3, 0));

  // Photo window spans x: [-8.5, 8.5], y: [5.8, 22.8]
  const variant = Math.abs(Math.floor(seed)) % 3;
  const addLayer = (outline, color, layerIdx, cx = 0, cy = 14.3) => {
    const depth = 0.06 + layerIdx * 0.06;
    card.add(mesh(slab(outline, depth, 0), paint(color, { rough: 0.45, flat: true }), cx, cy, 0));
  };

  if (variant === 0) {
    // Seaside sunset (5 flat shapes)
    addLayer([[-8.5, -8.5], [8.5, -8.5], [8.5, 8.5], [-8.5, 8.5]], PALETTE.tangerine, 0);
    addLayer([[-8.5, 1.5], [8.5, 1.5], [8.5, 8.5], [-8.5, 8.5]], PALETTE.coral, 1);
    const sun = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      sun.push([Math.cos(a) * 2.5, Math.sin(a) * 2.5]);
    }
    addLayer(sun, PALETTE.honey, 2, -1.8, 15.6);
    addLayer([[-8.5, -8.5], [8.5, -8.5], [8.5, -1.2], [-8.5, -1.2]], PALETTE.teal, 3);
    addLayer([[-8.5, -8.5], [8.5, -8.5], [8.5, -5.8], [-2.0, -7.2]], PALETTE.honey, 4);
  } else if (variant === 1) {
    // Mountain sunset (5 flat shapes)
    addLayer([[-8.5, -8.5], [8.5, -8.5], [8.5, 8.5], [-8.5, 8.5]], PALETTE.honey, 0);
    const sun = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      sun.push([Math.cos(a) * 2.8, Math.sin(a) * 2.8]);
    }
    addLayer(sun, PALETTE.coral, 1, 2.2, 16.5);
    addLayer([[-8.5, -8.5], [8.5, -8.5], [8.5, 0.5], [4.2, 3.8], [0.5, 1.0], [-4.5, 4.6], [-8.5, 1.2]], PALETTE.periwinkle, 2);
    addLayer([[-8.5, -8.5], [8.5, -8.5], [8.5, -2.5], [3.0, 1.8], [-1.5, -1.8], [-6.0, 0.8], [-8.5, -2.0]], PALETTE.slate, 3);
    addLayer([[-8.5, -8.5], [8.5, -8.5], [8.5, -5.5], [0, -4.6], [-8.5, -5.8]], PALETTE.sage, 4);
  } else {
    // City sunset (5 flat shapes)
    addLayer([[-8.5, -8.5], [8.5, -8.5], [8.5, 8.5], [-8.5, 8.5]], PALETTE.coral, 0);
    const sun = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      sun.push([Math.cos(a) * 3.0, Math.sin(a) * 3.0]);
    }
    addLayer(sun, PALETTE.honey, 1, 0, 15.8);
    addLayer([
      [-8.5, -8.5], [8.5, -8.5], [8.5, 0.5], [5.8, 0.5], [5.8, 3.6], [3.2, 3.6],
      [3.2, -0.5], [1.4, -0.5], [1.4, 5.2], [-1.4, 5.2], [-1.4, 1.2], [-4.0, 1.2],
      [-4.0, 3.2], [-6.4, 3.2], [-6.4, 0.2], [-8.5, 0.2],
    ], PALETTE.periwinkle, 2);
    addLayer([
      [-8.5, -8.5], [8.5, -8.5], [8.5, -1.8], [6.6, -1.8], [6.6, 1.4], [4.2, 1.4],
      [4.2, -2.4], [2.2, -2.4], [2.2, 2.6], [-0.4, 2.6], [-0.4, -1.2], [-3.2, -1.2],
      [-3.2, 2.0], [-5.8, 2.0], [-5.8, -1.0], [-8.5, -1.0],
    ], PALETTE.slate, 3);
    addLayer([[-8.5, -8.5], [8.5, -8.5], [8.5, -5.2], [-8.5, -5.2]], PALETTE.teal, 4);
  }

  g.add(card);

  // Small wooden peg propping up the back
  const peg = mesh(cyl(0.95, 1.25, 12.0, 10), pegMat, 0, 5.5, -2.6);
  peg.rotation.x = THREE.MathUtils.degToRad(26);
  g.add(peg);
  g.add(mesh(cyl(1.4, 1.5, 0.6, 10), pegMat, 0, 0.3, -5.2));

  return g;
}

/** Project a 2D slab onto a curved spherical shell patch of radius `rBase`..`rBase + thickness`. */
function sphericalContinent(outline, rBase, thickness, lonOffset, latOffset, material) {
  const geo = slab(outline, thickness, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    const lz = pos.getZ(i);
    const lon = lonOffset + lx / rBase;
    const lat = THREE.MathUtils.clamp(latOffset + ly / rBase, -1.35, 1.35);
    const r = rBase + lz;
    pos.setXYZ(
      i,
      r * Math.cos(lat) * Math.sin(lon),
      r * Math.sin(lat),
      r * Math.cos(lat) * Math.cos(lon)
    );
  }
  geo.computeVertexNormals();
  return mesh(geo, material);
}

export function globe() {
  const g = new THREE.Group();
  const woodMat = paint('#B87333', { rough: 0.68 });
  const brassMat = paint(PALETTE.brass, BRASS_OPTS);
  const oceanMat = paint(PALETTE.teal, { rough: 0.35, coat: 0.3 });
  const landMat = paint(PALETTE.sage, { rough: 0.68 });

  // Turned wooden foot (y = 0..5.4)
  const footProfile = [
    [0, 0], [8.5, 0], [8.5, 1.2], [7.2, 2.2],
    [3.8, 3.0], [2.4, 4.4], [3.2, 5.4], [0, 5.4],
  ];
  g.add(mesh(lathe(footProfile, 24), woodMat));

  // Brass pedestal neck joining arc at y = 7.4
  g.add(mesh(cyl(1.1, 1.6, 2.4, 14), brassMat, 0, 6.4, 0));

  // Tilted sphere assembly centred at (0, 20.4, 0)
  const sphereCenterY = 20.4;
  const tilt = THREE.MathUtils.degToRad(23.5);
  const oceanR = 11.82;

  const ball = new THREE.Group();
  ball.position.set(0, sphereCenterY, 0);
  ball.rotation.z = -tilt;

  const oceanPts = [];
  for (let i = 0; i <= 16; i++) {
    const a = -Math.PI / 2 + (i / 16) * Math.PI;
    oceanPts.push([Math.max(0, Math.cos(a) * oceanR), Math.sin(a) * oceanR]);
  }
  ball.add(mesh(lathe(oceanPts, 28), oceanMat));

  // Raised simplified continents conformed onto the ocean sphere
  const continents = [
    // North America
    { lon: -0.75, lat: 0.55, pts: [[-3.2, 2.2], [-1.0, 3.4], [2.8, 2.5], [1.8, -0.5], [-0.4, -2.2], [-2.5, -0.6]] },
    // South America
    { lon: -0.35, lat: -0.35, pts: [[-1.5, 2.6], [1.6, 2.0], [2.2, -0.4], [0.2, -3.4], [-1.2, -1.5]] },
    // Eurasia
    { lon: 1.35, lat: 0.62, pts: [[-4.5, 1.2], [-1.0, 2.8], [4.5, 2.2], [5.2, -0.6], [1.5, -1.4], [-3.2, -0.8]] },
    // Africa
    { lon: 0.95, lat: -0.05, pts: [[-2.4, 2.2], [1.8, 2.4], [2.8, 0.2], [1.0, -3.2], [-1.4, -1.8], [-2.6, 0.4]] },
    // Australia
    { lon: 2.35, lat: -0.45, pts: [[-2.2, 1.2], [1.4, 1.6], [2.4, -0.6], [0.4, -1.8], [-2.0, -0.8]] },
  ];
  for (const c of continents) {
    ball.add(sphericalContinent(c.pts, oceanR - 0.14, 0.34, c.lon, c.lat, landMat));
  }
  g.add(ball);

  // Brass meridian C-arc from pedestal (bottom) around -x to tilted north pole (top)
  const arcR = 12.65;
  const arcPts = [];
  const aStart = -Math.PI / 2;
  const aEnd = -Math.PI * 1.5 - tilt;
  for (let i = 0; i <= 22; i++) {
    const a = aStart + (i / 22) * (aEnd - aStart);
    arcPts.push([Math.cos(a) * arcR, sphereCenterY + Math.sin(a) * arcR, 0]);
  }
  g.add(mesh(wire(arcPts, 0.45, 28, 8), brassMat));

  // Brass cradle collar at bottom of arc and top finial reaching y = 34
  g.add(mesh(cyl(1.15, 1.35, 1.6, 12), brassMat, 0, 7.6, 0));
  for (const s of [-1, 1]) {
    const px = -Math.sin(-tilt) * (s * 12.2);
    const py = sphereCenterY + Math.cos(-tilt) * (s * 12.2);
    const pin = mesh(cyl(0.42, 0.42, 1.4, 8), brassMat, px, py, 0);
    pin.rotation.z = -tilt;
    g.add(pin);
  }
  const topPole = arcPts[arcPts.length - 1];
  const topFinial = mesh(cyl(0.25, 0.85, 2.2, 10), brassMat, topPole[0] + 0.35, topPole[1] + 0.85, 0);
  topFinial.rotation.z = -tilt;
  g.add(topFinial);

  return g;
}

export function cactus() {
  const g = new THREE.Group();
  const potMat = paint(PALETTE.honey, { rough: 0.55, flat: true });
  const soilMat = paint('#3B2A22', { rough: 0.95 });
  const cactusMat = paint(PALETTE.sage, { rough: 0.72, flat: true });
  const flowerMat = paint(PALETTE.coral, { rough: 0.5, flat: true });
  const stamenMat = paint(PALETTE.honey, { rough: 0.5 });

  // Honey pot (radius 7, height 9)
  const potProfile = [
    [0, 0], [4.8, 0], [6.4, 7.2], [6.95, 7.45],
    [6.95, 9.0], [6.1, 9.0], [5.8, 7.2], [0, 7.2],
  ];
  g.add(mesh(lathe(potProfile, 12), potMat));

  // Soil mound inside pot
  g.add(mesh(lathe([[0, 8.3], [4.0, 8.1], [6.0, 7.7], [6.0, 7.2], [0, 7.2]], 12), soilMat));

  // Faceted 8-ribbed cactus trunk (y = 7.6..23.5)
  const trunkProfile = [
    [0, 7.6], [2.4, 7.6], [2.85, 11.5], [2.95, 16.5],
    [2.75, 21.2], [2.2, 22.8], [1.2, 23.45], [0, 23.6],
  ];
  g.add(mesh(ribbedBody(trunkProfile, 16, 0.84), cactusMat));

  // One curved arm extending toward +x (stays inside radius 7)
  const armPts = [
    [1.6, 13.4, 0],
    [4.1, 13.8, 0],
    [4.95, 15.8, 0],
    [4.95, 19.6, 0],
  ];
  g.add(mesh(wire(armPts, 1.48, 12, 10), cactusMat));
  const armCapProfile = [
    [0, 0], [1.48, 0], [1.3, 0.8], [0.7, 1.3], [0, 1.45],
  ];
  g.add(mesh(ribbedBody(armCapProfile, 10, 0.86), cactusMat, 4.95, 19.6, 0));

  // Coral cactus flower on top reaching y = 26.0
  const flower = new THREE.Group();
  flower.position.set(0, 23.3, 0);
  const petalOutline = [[0, 0], [0.75, 1.1], [0.45, 2.5], [0, 2.95], [-0.45, 2.5], [-0.75, 1.1]];
  const petalGeo = slab(petalOutline, 0.22, 0);
  for (let i = 0; i < 6; i++) {
    const holder = new THREE.Group();
    holder.rotation.y = (i / 6) * Math.PI * 2;
    const petal = mesh(petalGeo, flowerMat, 0, 0, 0.35);
    petal.rotation.x = 0.42;
    holder.add(petal);
    flower.add(holder);
  }
  flower.add(mesh(cyl(0.55, 0.4, 0.9, 8), stamenMat, 0, 0.55, 0));
  g.add(flower);

  return g;
}
