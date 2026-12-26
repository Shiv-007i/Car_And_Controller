// Props and buildings of Edo Town, made in code for a toy-car racing game.
import * as THREE from 'three/webgpu';
import { box, cyl, lathe, mesh, paint, slab, taper, wire } from '../shapes.js';

const ball = (r, w = 14, h = 12) => new THREE.SphereGeometry(r, w, h);
const cube = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ring = (r, tube, seg = 16, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, 12, seg, arc);

function place(m, rx = 0, ry = 0, rz = 0) {
  if (m.isBufferGeometry) return m.rotateX(rx).rotateY(ry).rotateZ(rz);
  m.rotation.set(rx, ry, rz);
  return m;
}

/** Shared Japanese oiled-paper umbrella (wagasa), centred at its apex-shaft intersection (y = 0 at handle tip if upright). */
function makeWagasa(color, r = 2.45, canopyH = 0.72, shaftLen = 3.6) {
  const u = new THREE.Group();
  const paper = paint(color, { rough: 0.45, coat: 0.3, side: THREE.DoubleSide });
  const rimMat = paint('#fff4dc', { rough: 0.5, side: THREE.DoubleSide });
  const bamboo = paint('#c79a4b', { rough: 0.55 });
  const darkWood = paint('#3f2416', { rough: 0.5 });

  // Bamboo shaft and wrapped handle
  u.add(mesh(cyl(0.06, 0.075, shaftLen + 0.35, 12), bamboo, 0, (shaftLen + 0.35) / 2, 0));
  u.add(mesh(cyl(0.11, 0.1, 0.85, 12), darkWood, 0, 0.425, 0));
  u.add(mesh(cyl(0.14, 0.14, 0.22, 12), darkWood, 0, shaftLen - canopyH - 0.18, 0));

  // Conical-domed paper canopy near top of shaft
  const apexY = shaftLen;
  const canopy = lathe([[0.08, apexY], [r * 0.45, apexY - canopyH * 0.32], [r * 0.86, apexY - canopyH * 0.76], [r, apexY - canopyH]], 20);
  u.add(mesh(canopy, paper));

  // Pale outer rim accent band
  const rim = lathe([[r * 0.88, apexY - canopyH * 0.78], [r * 1.005, apexY - canopyH - 0.01]], 20);
  u.add(mesh(rim, rimMat));

  // Finial cap at apex
  u.add(mesh(cyl(0.06, 0.15, 0.28, 12), darkWood, 0, apexY + 0.12, 0));

  // 10 radiating bamboo ribs under canopy
  const ribLen = Math.hypot(r * 0.96, canopyH);
  const ribTilt = Math.atan2(canopyH, r * 0.96);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const rib = new THREE.Group();
    rib.add(place(mesh(cube(ribLen, 0.035, 0.035), bamboo, ribLen / 2, -ribLen * Math.sin(ribTilt) * 0.5, 0), 0, 0, -ribTilt));
    rib.position.set(0, apexY - 0.06, 0);
    rib.rotation.y = a;
    u.add(rib);
  }
  return u;
}

/** Shared glowing paper lantern (chochin), origin at bottom tassel tip. */
function makeChochin(color = '#e63329', r = 0.85, h = 1.85, glow = 1.6) {
  const g = new THREE.Group();
  const bodyMat = paint(color, { rough: 0.45, glow });
  const trimMat = paint('#221a18', { rough: 0.5 });
  const tasselMat = paint('#e8a730', { rough: 0.55 });

  g.add(mesh(cyl(0.07, 0.12, 0.45, 12), tasselMat, 0, 0.225, 0));
  g.add(mesh(cyl(r * 0.42, r * 0.42, 0.18, 14), trimMat, 0, 0.54, 0));
  const body = lathe([
    [r * 0.4, 0.6], [r * 0.82, 0.6 + h * 0.18], [r, 0.6 + h * 0.5],
    [r * 0.82, 0.6 + h * 0.82], [r * 0.4, 0.6 + h],
  ], 18);
  g.add(mesh(body, bodyMat));
  g.add(mesh(cyl(r * 0.44, r * 0.44, 0.18, 14), trimMat, 0, 0.6 + h + 0.08, 0));
  for (const t of [0.22, 0.5, 0.78]) {
    const rr = r * (t === 0.5 ? 1.01 : 0.86);
    g.add(place(mesh(ring(rr, 0.035, 16), trimMat, 0, 0.6 + h * t, 0), Math.PI / 2, 0, 0));
  }
  return g;
}

/** Shared three-colour dango skewer, origin at bottom of bamboo stick. */
function makeDango(scale = 1) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.04 * scale, 0.03 * scale, 1.5 * scale, 12), paint('#d4b170', { rough: 0.6 }), 0, 0.75 * scale, 0));
  const cols = ['#78bf52', '#fff4e6', '#ff8aa8'];
  for (let i = 0; i < 3; i++) {
    g.add(mesh(ball(0.22 * scale, 12, 12), paint(cols[i], { rough: 0.45, coat: 0.2 }), 0, (0.62 + i * 0.38) * scale, 0));
  }
  return g;
}

/** Helper to build a sloped tiled roof plane with tile ribs along its slope. */
function addRoofSlope(parent, width, slopeLen, thick, tiltX, cx, cy, cz, roofMat, ribMat, ribCount = 11) {
  const s = new THREE.Group();
  s.position.set(cx, cy, cz);
  s.rotation.x = tiltX;
  s.add(mesh(box(width, thick, slopeLen, 0.12), roofMat, 0, 0, 0));
  for (let i = 0; i < ribCount; i++) {
    const rx = -width * 0.46 + (i / (ribCount - 1)) * width * 0.92;
    s.add(mesh(cube(0.32, 0.22, slopeLen + 0.15), ribMat, rx, thick * 0.5 + 0.06, 0));
  }
  parent.add(s);
}

/**
 * Wooden Edo townhouse (machiya) with shop front, two storeys, tiled roof, glowing slatted windows, and noren curtains.
 * kind 0: folding fan shop, 1: sweets shop, 2: paper umbrella shop, 3: pottery shop.
 * Dimensions: 24.4 wide, 24.0 high, 16.6 deep.
 */
export function shop(kind = 0) {
  const k = ((Math.round(kind) % 4) + 4) % 4;
  const g = new THREE.Group();

  const themes = [
    { wood: '#4a2b1c', plaster: '#f4e6ce', roof: '#3b4963', rib: '#2b364a', noren: '#284a85', accent: '#ff709c' },
    { wood: '#663822', plaster: '#fff0db', roof: '#384b52', rib: '#27353b', noren: '#d94560', accent: '#ffd059' },
    { wood: '#3d2419', plaster: '#ede0c4', roof: '#354159', rib: '#252e40', noren: '#267a6e', accent: '#e8523f' },
    { wood: '#453024', plaster: '#eadfcf', roof: '#3d4552', rib: '#2c323d', noren: '#d96326', accent: '#5aa88a' },
  ][k];

  const wood = paint(themes.wood, { rough: 0.65 });
  const trimWood = paint('#331d12', { rough: 0.6 });
  const plaster = paint(themes.plaster, { rough: 0.78 });
  const stone = paint('#7a7c85', { rough: 0.88 });
  const roofMat = paint(themes.roof, { rough: 0.55 });
  const ribMat = paint(themes.rib, { rough: 0.5 });
  const norenMat = paint(themes.noren, { rough: 0.75 });
  const cream = paint('#fff6e5', { rough: 0.6 });
  const shojiGlow = paint('#ffd588', { rough: 0.4, glow: 1.7 });
  const gold = paint('#e8b538', { rough: 0.3, metal: 0.8 });

  // Stone foundation & wooden shop bench
  g.add(mesh(box(23.0, 1.0, 14.8, 0.16), stone, 0, 0.5, -0.4));
  g.add(mesh(box(20.8, 1.1, 2.3, 0.14), wood, 0, 0.55, 6.95));

  // Ground floor main body (z from -7.3 to +5.5)
  g.add(mesh(box(21.4, 9.0, 12.8, 0.15), plaster, 0, 5.5, -0.9));

  // Ground floor timber corner & bay posts
  for (const x of [-10.55, -3.5, 3.5, 10.55]) {
    g.add(mesh(box(0.65, 9.0, 0.65, 0.1), wood, x, 5.5, 5.4));
    g.add(mesh(box(0.65, 9.0, 0.65, 0.1), wood, x, 5.5, -7.2));
  }
  g.add(mesh(box(21.8, 0.65, 13.2, 0.12), wood, 0, 9.8, -0.9));

  // Ground floor front glowing shoji & vertical koshi slats
  g.add(mesh(cube(19.6, 5.8, 0.2), shojiGlow, 0, 4.9, 5.5));
  g.add(mesh(cube(20.2, 0.5, 0.45), trimWood, 0, 2.0, 5.65));
  g.add(mesh(cube(20.2, 0.5, 0.45), trimWood, 0, 7.8, 5.65));
  for (let i = 0; i < 25; i++) {
    const sx = -9.6 + i * 0.8;
    if (Math.abs(sx) < 2.9) continue; // central shop doorway
    g.add(mesh(cube(0.22, 5.6, 0.26), trimWood, sx, 4.9, 5.68));
  }
  // Doorway frame
  g.add(mesh(cube(0.38, 6.2, 0.4), trimWood, -3.0, 4.9, 5.68));
  g.add(mesh(cube(0.38, 6.2, 0.4), trimWood, 3.0, 4.9, 5.68));

  // Side glowing slatted windows on ground floor
  for (const sx of [-10.72, 10.72]) {
    g.add(mesh(cube(0.18, 4.2, 5.6), shojiGlow, sx, 5.2, -0.9));
    for (let i = 0; i < 7; i++) {
      g.add(mesh(cube(0.28, 4.4, 0.2), trimWood, sx, 5.2, -3.3 + i * 0.8));
    }
  }

  // Hanging noren cloth curtains under front awning
  g.add(mesh(place(cyl(0.14, 0.14, 12.6, 12), 0, 0, Math.PI / 2), paint('#c4984d', { rough: 0.5 }), 0, 8.2, 7.3));
  for (let i = 0; i < 5; i++) {
    const nx = -4.8 + i * 2.4;
    g.add(mesh(cube(2.05, 2.5, 0.16), norenMat, nx, 6.95, 7.3));
    g.add(mesh(place(cyl(0.45, 0.45, 0.2, 14), Math.PI / 2, 0, 0), cream, nx, 7.05, 7.3));
  }

  // Lower tiled awning roof (hisashi) over shopfront
  addRoofSlope(g, 23.6, 4.2, 0.55, 0.42, 0, 9.75, 6.85, roofMat, ribMat, 13);

  // Second storey body (y = 10.0..17.8, z from -6.8 to +5.0)
  g.add(mesh(box(20.4, 7.8, 11.8, 0.15), plaster, 0, 13.9, -0.9));
  for (const x of [-10.05, -3.4, 3.4, 10.05]) {
    g.add(mesh(box(0.55, 7.8, 0.55, 0.1), wood, x, 13.9, 4.9));
  }
  g.add(mesh(box(20.8, 0.6, 12.2, 0.1), wood, 0, 17.6, -0.9));

  // Second storey glowing slatted windows (3 front bays + 2 side bays)
  for (const bx of [-6.4, 0, 6.4]) {
    g.add(mesh(cube(4.4, 3.6, 0.2), shojiGlow, bx, 14.3, 5.0));
    g.add(mesh(cube(4.7, 0.32, 0.38), trimWood, bx, 12.5, 5.12));
    g.add(mesh(cube(4.7, 0.32, 0.38), trimWood, bx, 16.1, 5.12));
    for (let i = 0; i < 6; i++) {
      g.add(mesh(cube(0.18, 3.5, 0.24), trimWood, bx - 1.85 + i * 0.74, 14.3, 5.15));
    }
  }
  for (const sx of [-10.22, 10.22]) {
    g.add(mesh(cube(0.18, 3.2, 4.6), shojiGlow, sx, 14.2, -0.9));
    for (let i = 0; i < 6; i++) {
      g.add(mesh(cube(0.26, 3.3, 0.18), trimWood, sx, 14.2, -2.9 + i * 0.8));
    }
  }

  // Second storey wooden balcony rail across front
  g.add(mesh(cube(19.8, 0.25, 1.3), wood, 0, 10.9, 5.55));
  g.add(mesh(cube(19.8, 0.25, 0.28), trimWood, 0, 12.15, 6.05));
  for (let i = 0; i < 11; i++) {
    g.add(mesh(cube(0.24, 1.25, 0.24), trimWood, -9.5 + i * 1.9, 11.5, 6.05));
  }

  // Main upper gable roof (y = 17.7..24.0)
  const gablePts = [[-5.9, 0], [5.9, 0], [0, 4.38]];
  const gableGeo = slab(gablePts, 20.6, 0.05);
  gableGeo.rotateY(Math.PI / 2);
  g.add(mesh(gableGeo, plaster, -10.3, 17.75, -0.9));

  addRoofSlope(g, 24.4, 9.4, 0.65, 0.639, 0, 20.2, 2.8, roofMat, ribMat, 14);
  addRoofSlope(g, 24.4, 9.4, 0.65, -0.639, 0, 20.2, -4.6, roofMat, ribMat, 14);

  // Ridge beam & end finials (y up to 24.0)
  g.add(mesh(box(24.4, 0.9, 1.15, 0.16), ribMat, 0, 22.95, -0.9));
  for (const rx of [-11.9, 11.9]) {
    g.add(mesh(box(0.85, 1.5, 1.45, 0.15), ribMat, rx, 23.25, -0.9));
    g.add(mesh(cyl(0.18, 0.42, 0.9, 12), gold, rx, 23.55, -0.9));
  }

  // Kind-specific hanging signboard & front wares
  const signPost = mesh(cube(0.32, 3.6, 0.32), trimWood, 9.2, 7.1, 7.3);
  g.add(signPost);

  if (k === 0) {
    // Kind 0: Folding Fan Shop
    const fanPts = [[0, 0]];
    for (let i = 0; i <= 10; i++) {
      const a = -1.05 + (i / 10) * 2.1;
      fanPts.push([Math.sin(a) * 2.0, Math.cos(a) * 2.0]);
    }
    g.add(mesh(slab(fanPts, 0.25, 0.04), paint(themes.accent, { rough: 0.4 }), 9.2, 5.2, 7.3));
    g.add(mesh(cyl(0.22, 0.22, 0.35, 12), gold, 9.2, 5.2, 7.42));

    const fanCols = ['#ff6f9c', '#ffb83d', '#49b6d6', '#8cd147'];
    for (let i = 0; i < 4; i++) {
      const fx = -7.6 + i * 5.05 + (i >= 2 ? 0.5 : -0.5);
      const stand = new THREE.Group();
      stand.add(mesh(cube(1.4, 0.22, 0.9), trimWood, 0, 0.11, 0));
      const fLeaf = slab(fanPts, 0.18, 0.02);
      fLeaf.scale(0.65, 0.65, 1);
      stand.add(place(mesh(fLeaf, paint(fanCols[i], { rough: 0.45 }), 0, 0.25, -0.09), -0.25, 0, 0));
      stand.add(mesh(cyl(0.14, 0.14, 0.28, 12), gold, 0, 0.28, 0.02));
      stand.position.set(fx, 1.1, 7.15);
      g.add(stand);
    }
  } else if (k === 1) {
    // Kind 1: Sweet & Dango Shop
    g.add(mesh(box(1.5, 2.8, 0.28, 0.08), wood, 9.2, 5.8, 7.3));
    const sd = makeDango(1.25);
    sd.position.set(9.2, 4.9, 7.55);
    g.add(sd);

    // Front display table with dango & mochi trays + warm lanterns
    g.add(mesh(box(5.6, 0.9, 1.6, 0.1), paint('#d6342a', { rough: 0.7 }), -6.6, 1.55, 7.15));
    g.add(mesh(cube(2.2, 0.14, 1.1), trimWood, -7.8, 2.07, 7.15));
    for (let i = 0; i < 3; i++) {
      const dg = makeDango(0.72);
      dg.rotation.set(Math.PI / 2 - 0.35, 0, 0.25 * (i - 1));
      dg.position.set(-8.4 + i * 0.6, 2.22, 6.55);
      g.add(dg);
    }
    const mochiCols = ['#fff4e6', '#ff8aa8', '#78bf52', '#ffd259'];
    g.add(mesh(cube(2.1, 0.14, 1.1), trimWood, -5.2, 2.07, 7.15));
    for (let i = 0; i < 4; i++) {
      g.add(mesh(ball(0.24, 12, 12), paint(mochiCols[i], { rough: 0.4 }), -5.85 + i * 0.44, 2.3, 7.15));
    }
    for (const lx of [-3.4, 3.4]) {
      const l = makeChochin('#ff4b3e', 0.62, 1.3, 1.6);
      l.position.set(lx, 6.2, 6.4);
      g.add(l);
    }
  } else if (k === 2) {
    // Kind 2: Paper Umbrella Shop
    g.add(mesh(place(cyl(1.15, 1.15, 0.22, 16), Math.PI / 2, 0, 0), paint(themes.accent, { rough: 0.45 }), 9.2, 5.7, 7.35));
    g.add(mesh(place(cyl(0.45, 0.45, 0.26, 14), Math.PI / 2, 0, 0), cream, 9.2, 5.7, 7.35));

    // Umbrella rack on front porch holding 3 colourful open wagasa
    g.add(mesh(cube(6.8, 0.22, 1.2), trimWood, -6.2, 1.21, 7.1));
    const umbCols = ['#e84a3c', '#f0b429', '#3c8fd6'];
    for (let i = 0; i < 3; i++) {
      const u = makeWagasa(umbCols[i], 1.45, 0.45, 2.6);
      u.position.set(-8.2 + i * 2.0, 1.3, 7.1);
      u.rotation.set(0.32, 0, (i - 1) * -0.22);
      g.add(u);
    }
  } else {
    // Kind 3: Pottery & Tea Jar Shop
    g.add(mesh(box(1.9, 2.4, 0.25, 0.08), wood, 9.2, 5.8, 7.3));
    const signPot = lathe([[0, 0], [0.42, 0], [0.65, 0.45], [0.52, 0.95], [0.3, 1.15], [0.38, 1.32], [0, 1.32]], 14);
    g.add(mesh(signPot, gold, 9.2, 5.15, 7.55));

    // Stepped pottery display shelf with glazed ceramic jars
    g.add(mesh(box(6.4, 1.1, 1.6, 0.1), trimWood, -6.2, 1.65, 7.1));
    g.add(mesh(box(6.0, 0.9, 0.85, 0.1), wood, -6.2, 2.55, 6.75));
    const potCols = ['#5aa88a', '#3462a8', '#c95d38', '#2a2b33', '#d9a43b', '#478b73'];
    for (let i = 0; i < 6; i++) {
      const px = -8.4 + (i % 3) * 2.2;
      const py = i < 3 ? 2.2 : 3.0;
      const pz = i < 3 ? 7.4 : 6.75;
      const jar = lathe([[0, 0], [0.36, 0], [0.58, 0.5], [0.48, 0.95], [0.28, 1.15], [0.34, 1.3], [0, 1.3]], 14);
      g.add(mesh(jar, paint(potCols[i], { rough: 0.25, coat: 0.9 }), px, py, pz));
    }
  }

  return g;
}

/**
 * Wheeled Edo/Showa ramen food cart with red lantern, tiled roof, 3 stools, and steaming bowls.
 * Dimensions: 12.0 wide, 13.0 high, 7.2 deep.
 */
export function ramenCart() {
  const g = new THREE.Group();
  const wood = paint('#6e3f24', { rough: 0.6 });
  const darkWood = paint('#3b2114', { rough: 0.65 });
  const counterMat = paint('#e8be82', { rough: 0.45, coat: 0.2 });
  const roofMat = paint('#394659', { rough: 0.55 });
  const ribMat = paint('#283140', { rough: 0.5 });
  const red = paint('#d9342b', { rough: 0.7 });
  const cream = paint('#fff4e0', { rough: 0.55 });
  const iron = paint('#2c2d36', { rough: 0.45, metal: 0.75 });
  const brass = paint('#e0ac3a', { rough: 0.3, metal: 0.85 });

  // Two spoked wooden wheels touching y = 0 at x = +-3.9
  for (const wx of [-3.9, 3.9]) {
    const w = new THREE.Group();
    w.position.set(wx, 1.6, -0.7);
    w.add(place(mesh(ring(1.46, 0.14, 20), darkWood), 0, Math.PI / 2, 0));
    w.add(place(mesh(cyl(0.32, 0.32, 0.42, 12), iron), 0, 0, Math.PI / 2));
    for (let i = 0; i < 8; i++) {
      w.add(place(mesh(cube(0.14, 2.8, 0.14), wood), (i / 8) * Math.PI, 0, 0));
    }
    g.add(w);
  }
  g.add(mesh(place(cyl(0.14, 0.14, 8.2, 12), 0, 0, Math.PI / 2), iron, 0, 1.6, -0.7));

  // Support legs touching y = 0
  for (const lx of [-3.1, 3.1]) {
    for (const lz of [-2.3, 0.9]) {
      g.add(mesh(cube(0.32, 1.6, 0.32), darkWood, lx, 0.8, lz));
    }
  }

  // Cart cabinet body & overhanging front counter
  g.add(mesh(box(7.2, 2.5, 3.7, 0.14), wood, 0, 2.75, -0.7));
  g.add(mesh(box(8.6, 0.36, 4.7, 0.1), counterMat, 0, 4.18, -0.15));

  // Broth stove & chimney on left side
  g.add(mesh(cyl(0.75, 0.8, 0.9, 16), iron, -2.5, 4.7, -0.8));
  g.add(mesh(cyl(0.65, 0.65, 0.12, 14), paint('#e69d38', { rough: 0.4 }), -2.5, 5.12, -0.8));
  g.add(mesh(cyl(0.24, 0.28, 7.6, 12), iron, -3.25, 8.8, -1.7));

  // Corner roof posts
  for (const px of [-3.65, 3.65]) {
    for (const pz of [-2.3, 1.7]) {
      g.add(mesh(box(0.36, 5.9, 0.36, 0.08), darkWood, px, 7.25, pz));
    }
  }

  // Pitched gable roof (peaks at y = 13.0)
  addRoofSlope(g, 9.8, 3.7, 0.42, 0.52, 0, 11.1, 1.45, roofMat, ribMat, 9);
  addRoofSlope(g, 9.8, 3.7, 0.42, -0.52, 0, 11.1, -1.95, roofMat, ribMat, 9);
  g.add(mesh(box(10.0, 0.55, 0.72, 0.12), ribMat, 0, 12.25, -0.25));
  g.add(mesh(cyl(0.16, 0.35, 0.65, 12), brass, 0, 12.7, -0.25));

  // Front wooden ramen signboard & red noren curtains
  g.add(mesh(box(5.6, 1.05, 0.25, 0.08), cream, 0, 9.65, 1.8));
  g.add(mesh(cube(4.4, 0.18, 0.3), red, 0, 9.65, 1.8));
  for (let i = 0; i < 4; i++) {
    const nx = -2.55 + i * 1.7;
    g.add(mesh(cube(1.45, 1.7, 0.14), red, nx, 8.15, 1.82));
    g.add(mesh(place(cyl(0.32, 0.32, 0.18, 12), Math.PI / 2, 0, 0), cream, nx, 8.2, 1.82));
  }

  // Hanging red chochin lantern on right side (reaches x = +6.0)
  g.add(mesh(cube(1.8, 0.22, 0.22), darkWood, 4.4, 9.5, 1.55));
  g.add(mesh(cyl(0.04, 0.04, 0.55, 12), iron, 5.15, 9.15, 1.55));
  const lantern = makeChochin('#e8352a', 0.85, 1.8, 1.7);
  lantern.position.set(5.15, 6.45, 1.55);
  g.add(lantern);

  // Standing banner flag on left side (reaches x = -6.0)
  g.add(mesh(cyl(0.1, 0.12, 9.2, 12), darkWood, -4.6, 4.6, 1.4));
  g.add(mesh(cube(1.5, 0.12, 0.12), darkWood, -5.25, 9.05, 1.4));
  g.add(mesh(cube(1.35, 3.8, 0.1), red, -5.3, 7.1, 1.4));
  g.add(mesh(cube(0.6, 2.2, 0.14), cream, -5.3, 7.1, 1.4));

  // 3 round wooden stools in front (+z)
  for (const sx of [-2.3, 0, 2.3]) {
    const st = new THREE.Group();
    st.position.set(sx, 0, 2.85);
    st.add(mesh(cyl(0.84, 0.84, 0.26, 16), counterMat, 0, 2.15, 0));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      st.add(place(mesh(cyl(0.1, 0.12, 2.15, 12), darkWood, Math.cos(a) * 0.52, 1.07, Math.sin(a) * 0.52), Math.sin(a) * 0.1, 0, -Math.cos(a) * 0.1));
    }
    st.add(place(mesh(ring(0.54, 0.07, 14), darkWood, 0, 0.85, 0), Math.PI / 2, 0, 0));
    g.add(st);
  }

  // 3 steaming ramen bowls on the counter
  for (let i = 0; i < 3; i++) {
    const bx = -1.9 + i * 1.9;
    const bz = 1.05 + (i % 2) * 0.25;
    const bowl = new THREE.Group();
    bowl.position.set(bx, 4.36, bz);

    const bowlGeo = lathe([[0, 0], [0.34, 0], [0.4, 0.14], [0.76, 0.65], [0.72, 0.68], [0.35, 0.18], [0, 0.18]], 16);
    bowl.add(mesh(bowlGeo, i === 1 ? red : paint('#262833', { rough: 0.35, coat: 0.6 })));
    bowl.add(mesh(cyl(0.62, 0.5, 0.12, 14), paint('#e8a33a', { rough: 0.3 }), 0, 0.52, 0));
    bowl.add(mesh(ball(0.28, 12, 12).scale(1.4, 0.55, 1.2), paint('#ffe484', { rough: 0.55 }), 0, 0.58, 0));
    bowl.add(mesh(place(cyl(0.18, 0.18, 0.08, 12), 0.3, 0, 0), cream, 0.2, 0.68, 0.12));
    bowl.add(mesh(place(cyl(0.08, 0.08, 0.09, 12), 0.3, 0, 0), paint('#ff6e8a', { rough: 0.4 }), 0.2, 0.69, 0.12));
    // Chopsticks resting on rim
    bowl.add(place(mesh(cyl(0.025, 0.035, 1.45, 12), counterMat, 0.05, 0.72, 0.42), 0, 0.15, Math.PI / 2));
    bowl.add(place(mesh(cyl(0.025, 0.035, 1.45, 12), counterMat, 0.05, 0.72, 0.5), 0, 0.08, Math.PI / 2));
    // Rising stylized steam curl
    const steam = wire([[0, 0.85, 0], [0.18, 1.25, 0.08], [-0.16, 1.68, -0.06], [0.12, 2.15, 0.05]], 0.09, 16, 12);
    bowl.add(mesh(steam, paint('#ffffff', { rough: 0.5 })));
    g.add(bowl);
  }

  return g;
}

/**
 * Five open oiled-paper umbrellas in five saturated colours on a wooden rack and resting on the ground.
 * Dimensions: 14.0 wide, 9.0 high, 7.4 deep.
 */
export function umbrellas() {
  const g = new THREE.Group();
  const wood = paint('#57331d', { rough: 0.65 });
  const darkWood = paint('#382012', { rough: 0.65 });

  // Wooden umbrella display stand at back-center
  const stand = new THREE.Group();
  stand.position.set(0, 0, -1.2);
  for (const sx of [-3.3, 3.3]) {
    stand.add(mesh(box(0.55, 0.45, 2.6, 0.08), darkWood, sx, 0.225, 0));
    stand.add(mesh(box(0.45, 4.9, 0.45, 0.08), wood, sx, 2.65, 0));
  }
  stand.add(mesh(box(7.4, 0.42, 0.5, 0.08), wood, 0, 2.2, 0));
  stand.add(mesh(box(7.4, 0.42, 0.5, 0.08), wood, 0, 4.85, 0));
  g.add(stand);

  // 3 stand umbrellas: Center Gold (reaching y = 9.0), Left Red, Right Teal
  const center = makeWagasa('#f2b229', 2.5, 0.75, 6.8);
  center.position.set(0, 2.2, -1.2);
  center.rotation.set(0.14, 0, 0);
  g.add(center);

  const leftStand = makeWagasa('#e64134', 2.35, 0.7, 4.9);
  leftStand.position.set(-1.35, 2.2, -1.2);
  leftStand.rotation.set(0.22, 0, 0.42);
  g.add(leftStand);

  const rightStand = makeWagasa('#2aa39a', 2.35, 0.7, 4.9);
  rightStand.position.set(1.35, 2.2, -1.2);
  rightStand.rotation.set(0.22, 0, -0.42);
  g.add(rightStand);

  // 2 umbrellas resting cleanly on the ground: both canopy rim and handle tip touch y = 0
  const rG = 2.45;
  const hG = 0.72;
  const lenG = 3.6;
  const tiltG = Math.atan2(lenG - hG, rG); // exact angle where rim and handle base share y = 0

  const leftGround = makeWagasa('#f27aa1', rG, hG, lenG);
  const lgWrap = new THREE.Group();
  leftGround.rotation.z = tiltG;
  lgWrap.add(leftGround);
  lgWrap.rotation.y = 0.35;
  lgWrap.position.set(-3.1, 0, 1.95);
  g.add(lgWrap);

  const rightGround = makeWagasa('#4b64c9', rG, hG, lenG);
  const rgWrap = new THREE.Group();
  rightGround.rotation.z = -tiltG;
  rgWrap.add(rightGround);
  rgWrap.rotation.y = -0.35;
  rgWrap.position.set(3.1, 0, 1.95);
  g.add(rgWrap);

  return g;
}

/** Builds one wind-filled carp streamer (koinobori) flying along +x from x = 0. */
function makeCarpStreamer(len, rad, bodyColor, bellyColor, stripeColor) {
  const c = new THREE.Group();
  const bodyMat = paint(bodyColor, { rough: 0.45, coat: 0.3 });
  const bellyMat = paint(bellyColor, { rough: 0.5 });
  const stripeMat = paint(stripeColor, { rough: 0.45 });
  const dark = paint('#1b1a22', { rough: 0.4 });
  const white = paint('#ffffff', { rough: 0.35 });

  // Open mouth hoop + dark inner throat
  c.add(place(mesh(ring(rad * 0.62, rad * 0.1, 18), stripeMat, 0, 0, 0), 0, Math.PI / 2, 0));
  c.add(place(mesh(cyl(rad * 0.56, rad * 0.56, 0.2, 16), dark, 0.1, 0, 0), 0, 0, -Math.PI / 2));

  // Tapered carp body rotated along +x with gentle S-curve wave
  const pts = [
    [rad * 0.62, 0], [rad * 0.94, len * 0.18], [rad, len * 0.34],
    [rad * 0.85, len * 0.56], [rad * 0.56, len * 0.78], [rad * 0.28, len * 0.94], [0, len],
  ];
  const bodyGeo = lathe(pts, 18);
  bodyGeo.rotateZ(-Math.PI / 2);
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const t = Math.max(0, Math.min(1, x / len));
    pos.setY(i, pos.getY(i) * 1.12 + Math.sin(t * Math.PI * 2.2) * rad * 0.22);
    pos.setZ(i, pos.getZ(i) * 0.72);
  }
  bodyGeo.computeVertexNormals();
  c.add(mesh(bodyGeo, bodyMat));

  // Eyes on both +z and -z flanks
  for (const s of [-1, 1]) {
    c.add(mesh(ball(rad * 0.26, 12, 12).scale(1, 1, 0.55), white, len * 0.14, rad * 0.26, s * rad * 0.54));
    c.add(mesh(ball(rad * 0.13, 12, 12).scale(1, 1, 0.6), dark, len * 0.15, rad * 0.26, s * rad * 0.65));
  }

  // Gill band & staggered raised scale arcs on both sides
  const gill = place(mesh(ring(rad * 0.72, rad * 0.08, 16, Math.PI * 0.75), stripeMat, len * 0.24, 0, 0), 0, Math.PI / 2, -Math.PI * 0.37);
  c.add(gill);

  for (let row = 0; row < 4; row++) {
    const t = 0.33 + row * 0.125;
    const x = len * t;
    const bodyR = rad * (1 - (t - 0.3) * 0.72);
    const waveY = Math.sin(t * Math.PI * 2.2) * rad * 0.22;
    const rowsY = row % 2 === 0 ? [-0.36, 0, 0.36] : [-0.18, 0.18];
    for (const ry of rowsY) {
      for (const s of [-1, 1]) {
        const sc = place(mesh(ring(rad * 0.22, rad * 0.06, 12, Math.PI), row % 2 ? bellyMat : stripeMat), 0, 0, -Math.PI / 2);
        sc.position.set(x, waveY + ry * bodyR, s * bodyR * 0.64);
        c.add(sc);
      }
    }
  }

  // Dorsal fin, side pectoral fins & forked tail fin
  const dorsal = slab([[0, 0], [len * 0.32, 0], [len * 0.24, rad * 0.65], [len * 0.05, rad * 0.45]], rad * 0.12, 0.02);
  c.add(mesh(dorsal, stripeMat, len * 0.34, rad * 0.88, -rad * 0.06));
  for (const s of [-1, 1]) {
    const pec = slab([[0, 0], [len * 0.16, -rad * 0.2], [len * 0.08, -rad * 0.62]], rad * 0.1, 0.02);
    c.add(place(mesh(pec, bellyMat, len * 0.25, -rad * 0.22, s * rad * 0.62), s * 0.45, 0, 0));
  }
  const tailPts = [[0, -rad * 0.2], [len * 0.19, -rad * 0.95], [len * 0.12, 0], [len * 0.19, rad * 0.95], [0, rad * 0.2]];
  c.add(mesh(slab(tailPts, rad * 0.14, 0.02), stripeMat, len * 0.94, Math.sin(Math.PI * 2.2) * rad * 0.22, -rad * 0.07));

  return c;
}

/**
 * Tall 46-unit pole with golden pinwheel finial and three carp streamers (big, medium, small) flying to +x.
 * Dimensions: 17.0 wide (pole at x = 0, streamers to +x), 46.0 high, 3.8 deep.
 */
export function carp(tint = '#ff5d5d') {
  const g = new THREE.Group();
  const stone = paint('#7b7d85', { rough: 0.9 });
  const poleMat = paint('#d9cbb0', { rough: 0.55 });
  const darkWood = paint('#472a1c', { rough: 0.6 });
  const gold = paint('#f0bd38', { rough: 0.25, metal: 0.85 });
  const cord = paint('#ece3d2', { rough: 0.7 });

  // Stone base & timber anchor posts
  g.add(mesh(cyl(1.15, 1.35, 1.8, 16), stone, 0, 0.9, 0));
  g.add(mesh(box(1.5, 4.2, 1.5, 0.12), darkWood, 0, 2.5, 0));
  g.add(mesh(cyl(0.28, 0.62, 42.8, 16), poleMat, 0, 23.2, 0));

  // Spinning yaguruma pinwheel & gold finial ball at y = 46.0
  g.add(mesh(cyl(0.45, 0.45, 0.35, 14), gold, 0, 44.3, 0));
  for (const s of [-1, 1]) {
    const wheel = new THREE.Group();
    wheel.position.set(0, 44.7, s * 0.45);
    wheel.add(mesh(ring(1.25, 0.08, 16), gold));
    for (let i = 0; i < 6; i++) {
      wheel.add(place(mesh(cube(0.1, 2.4, 0.08), gold), 0, 0, (i / 6) * Math.PI));
    }
    g.add(wheel);
  }
  g.add(mesh(ball(0.68, 16, 12), gold, 0, 45.32, 0));

  // Three carp streamers: Big (tint), Medium (cobalt), Small (jade)
  const specs = [
    { y: 39.2, len: 14.2, r: 1.65, c: tint, belly: '#fff2dc', stripe: '#ffd147' },
    { y: 31.6, len: 11.0, r: 1.25, c: '#2d7de6', belly: '#eef6ff', stripe: '#5ce0d8' },
    { y: 25.0, len: 8.2, r: 0.92, c: '#49b868', belly: '#f4ffe8', stripe: '#ffb838' },
  ];
  for (const sp of specs) {
    g.add(mesh(cyl(0.45, 0.45, 0.25, 14), gold, 0, sp.y, 0));
    g.add(place(mesh(cyl(0.05, 0.05, 1.45, 12), cord, 0.9, sp.y, 0), 0, 0, Math.PI / 2));
    const streamer = makeCarpStreamer(sp.len, sp.r, sp.c, sp.belly, sp.stripe);
    streamer.position.set(1.55, sp.y, 0);
    g.add(streamer);
  }

  return g;
}

/**
 * Big festival taiko drum mounted on a glossy red lacquer cradle stand with drumsticks.
 * Dimensions: 10.0 wide, 12.0 high, 8.6 deep.
 */
export function drum() {
  const g = new THREE.Group();
  const red = paint('#d42a22', { rough: 0.3, coat: 0.78 });
  const drumWood = paint('#7d3c1e', { rough: 0.35, coat: 0.65 });
  const hide = paint('#f7ead2', { rough: 0.65 });
  const gold = paint('#e8b538', { rough: 0.28, metal: 0.85 });
  const dark = paint('#241a18', { rough: 0.5 });
  const birch = paint('#edd5a3', { rough: 0.5 });

  // Red sled base runners & crossbars
  for (const sx of [-4.25, 4.25]) {
    g.add(mesh(box(0.85, 0.8, 8.4, 0.16), red, sx, 0.4, 0));
    for (const sz of [-4.15, 4.15]) {
      g.add(mesh(box(0.92, 1.1, 0.7, 0.14), red, sx, 0.55, sz));
    }
    // Cradle uprights angled inward to hold the barrel
    g.add(place(mesh(box(0.75, 6.2, 0.9, 0.14), red, sx, 3.5, 1.65), -0.32, 0, 0));
    g.add(place(mesh(box(0.75, 6.2, 0.9, 0.14), red, sx, 3.5, -1.65), 0.32, 0, 0));
    g.add(mesh(box(0.85, 0.9, 2.2, 0.14), red, sx, 5.9, 0));
  }
  g.add(mesh(box(9.2, 0.7, 1.1, 0.12), red, 0, 1.5, 2.5));
  g.add(mesh(box(9.2, 0.7, 1.1, 0.12), red, 0, 1.5, -2.5));
  g.add(mesh(box(8.8, 0.6, 0.7, 0.12), red, 0, 2.6, 0));

  // Bulging taiko barrel centered at y = 7.55 (top reaches y = 12.0)
  const barrelPts = [
    [3.82, -3.3], [4.18, -2.2], [4.4, -1.1], [4.45, 0],
    [4.4, 1.1], [4.18, 2.2], [3.82, 3.3],
  ];
  const barrelGeo = lathe(barrelPts, 24);
  barrelGeo.rotateX(Math.PI / 2);
  g.add(mesh(barrelGeo, drumWood, 0, 7.55, 0));

  // Drumheads, brass tack rings & side handles
  for (const s of [-1, 1]) {
    g.add(place(mesh(cyl(3.78, 3.78, 0.14, 24), hide, 0, 7.55, s * 3.32), Math.PI / 2, 0, 0));
    g.add(mesh(ring(3.8, 0.14, 24), dark, 0, 7.55, s * 3.24));
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      g.add(mesh(ball(0.17, 12, 12), gold, Math.cos(a) * 3.92, 7.55 + Math.sin(a) * 3.92, s * 3.16));
    }
    // Side iron ring handles (kan)
    g.add(place(mesh(ring(0.45, 0.1, 14), gold, s * 4.5, 7.55, 0), 0, Math.PI / 2, 0));
  }

  // Front mitsudomoe / sun emblem on +z drumhead
  g.add(place(mesh(cyl(1.4, 1.4, 0.08, 20), red, 0, 7.55, 3.4), Math.PI / 2, 0, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    g.add(place(mesh(cyl(0.48, 0.48, 0.1, 14), gold, Math.cos(a) * 0.72, 7.55 + Math.sin(a) * 0.72, 3.42), Math.PI / 2, 0, 0));
  }

  // Pair of wooden bachi drumsticks resting on right stand runner
  for (let i = 0; i < 2; i++) {
    g.add(place(mesh(cyl(0.14, 0.14, 3.8, 12), birch, 4.82, 1.15 + i * 0.35, 0.4), Math.PI / 2 - 0.15, 0, 0));
  }

  return g;
}

/**
 * Stack of nine straw-wrapped sake barrels (komodaru) with coloured labels in a 4-3-2 pyramid.
 * Dimensions: 14.0 wide, 13.0 high, 5.0 deep.
 */
export function sake() {
  const g = new THREE.Group();
  const wood = paint('#57331e', { rough: 0.65 });
  const darkWood = paint('#361e11', { rough: 0.65 });
  const straw = paint('#dfbe74', { rough: 0.78 });
  const rope = paint('#5d803e', { rough: 0.75 });
  const lidWood = paint('#ebd19b', { rough: 0.55 });
  const cream = paint('#fff6e5', { rough: 0.55 });
  const sealRed = paint('#d9342b', { rough: 0.4 });

  // Timber base display rack (y = 0..0.75)
  g.add(mesh(box(14.0, 0.75, 5.0, 0.14), wood, 0, 0.375, 0));
  for (const sx of [-6.65, 6.65]) {
    g.add(mesh(box(0.55, 2.2, 4.4, 0.1), darkWood, sx, 1.45, 0));
  }

  const labelCols = [
    '#d93829', '#2a5ca8', '#28855c', '#e89c24',
    '#783fa3', '#1f2636', '#d95329',
    '#2a7a8c', '#c9345f',
  ];

  const barrelPts = [[0, 0], [1.46, 0], [1.62, 1.0], [1.66, 2.02], [1.62, 3.05], [1.46, 4.05], [0, 4.05]];
  const barrelGeo = lathe(barrelPts, 18);

  const rows = [
    { y: 0.75, xs: [-5.04, -1.68, 1.68, 5.04] },
    { y: 4.8, xs: [-3.36, 0, 3.36] },
    { y: 8.85, xs: [-1.68, 1.68] },
  ];

  let idx = 0;
  for (const row of rows) {
    for (const bx of row.xs) {
      const b = new THREE.Group();
      b.position.set(bx, row.y, 0);

      b.add(mesh(barrelGeo, straw));
      b.add(mesh(cyl(1.32, 1.32, 0.1, 16), lidWood, 0, 4.06, 0));
      b.add(mesh(cyl(0.45, 0.45, 0.14, 12), sealRed, 0, 4.09, 0));

      // Green braided rope bindings
      for (const ry of [0.65, 1.15, 2.9, 3.4]) {
        b.add(place(mesh(ring(1.57, 0.08, 16), rope, 0, ry, 0), Math.PI / 2, 0, 0));
      }

      // Coloured wraparound front label & geometric crest
      const lCol = paint(labelCols[idx % labelCols.length], { rough: 0.5 });
      b.add(mesh(cyl(1.69, 1.69, 1.55, 18), lCol, 0, 2.02, 0.04));
      b.add(mesh(box(1.65, 1.2, 0.25, 0.06), cream, 0, 2.02, 1.62));
      b.add(mesh(place(cyl(0.44, 0.44, 0.28, 12), Math.PI / 2, 0, 0), lCol, 0, 2.02, 1.64));

      g.add(b);
      idx++;
    }
  }

  return g;
}

/**
 * Standing Edo street lantern (andon) with wooden frame, stone plinth, and glowing paper body.
 * Dimensions: 4.0 wide, 12.0 high, 4.0 deep.
 */
export function paperLantern(tint = '#ffcf7a') {
  const g = new THREE.Group();
  const stone = paint('#7a7c85', { rough: 0.9 });
  const wood = paint('#422719', { rough: 0.6 });
  const paper = paint(tint, { rough: 0.45, glow: 2.1 });
  const bronze = paint('#b58938', { rough: 0.35, metal: 0.8 });

  // Stone & wood base
  g.add(mesh(box(3.4, 0.8, 3.4, 0.14), stone, 0, 0.4, 0));
  g.add(mesh(box(2.7, 0.6, 2.7, 0.12), wood, 0, 1.1, 0));

  // Central post & 4 angled base braces
  g.add(mesh(box(0.85, 4.1, 0.85, 0.1), wood, 0, 3.4, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    g.add(place(mesh(cube(0.32, 2.2, 0.32), wood, Math.cos(a) * 0.72, 2.25, Math.sin(a) * 0.72), Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45));
  }
  g.add(mesh(box(3.0, 0.38, 3.0, 0.1), wood, 0, 5.55, 0));

  // Glowing paper core (y = 5.75..10.15)
  g.add(mesh(box(2.1, 4.35, 2.1, 0.12), paper, 0, 7.95, 0));

  // Wooden lattice cage around all 4 sides
  for (const cx of [-1.14, 1.14]) {
    for (const cz of [-1.14, 1.14]) {
      g.add(mesh(cube(0.24, 4.5, 0.24), wood, cx, 7.95, cz));
    }
  }
  for (const ry of [6.8, 7.95, 9.1, 10.12]) {
    g.add(mesh(cube(2.54, 0.18, 2.54), wood, 0, ry, 0));
  }
  for (const s of [-1.16, 1.16]) {
    for (const o of [-0.4, 0.4]) {
      g.add(mesh(cube(0.14, 4.4, 0.14), wood, o, 7.95, s));
      g.add(mesh(cube(0.14, 4.4, 0.14), wood, s, 7.95, o));
    }
  }

  // Hipped wooden roof hood & bronze finial (peaks at y = 12.0)
  const roof = taper(box(4.0, 1.2, 4.0, 0.1), 0.18, 0.18);
  g.add(mesh(roof, wood, 0, 10.75, 0));
  g.add(mesh(lathe([[0, 0], [0.42, 0], [0.22, 0.32], [0.34, 0.5], [0.16, 0.7], [0, 0.85]], 14), bronze, 0, 11.15, 0));

  return g;
}

/**
 * Low red tea-house table with tall 12-high crimson parasol, side stools, teapot, cups, and dango sticks.
 * Dimensions: 12.0 wide, 12.0 high, 12.0 deep.
 */
export function teaTable() {
  const g = new THREE.Group();
  const wood = paint('#4a2b1c', { rough: 0.6 });
  const redCloth = paint('#d93329', { rough: 0.75 });
  const gold = paint('#e8b538', { rough: 0.35, metal: 0.75 });
  const stone = paint('#7a7c85', { rough: 0.88 });
  const iron = paint('#2a2c34', { rough: 0.38, metal: 0.75 });
  const cream = paint('#fff4e0', { rough: 0.5 });
  const matcha = paint('#72b846', { rough: 0.35 });
  const slate = paint('#364d6e', { rough: 0.4, coat: 0.4 });

  // Low bench table with draped red cloth (y = 0..1.72, front at +z)
  for (const lx of [-3.1, 3.1]) {
    for (const lz of [-1.0, 2.5]) {
      g.add(mesh(cube(0.35, 1.5, 0.35), wood, lx, 0.75, lz));
    }
  }
  g.add(mesh(box(7.4, 0.28, 4.4, 0.08), wood, 0, 1.52, 0.75));
  g.add(mesh(box(7.6, 0.9, 4.6, 0.1), redCloth, 0, 1.28, 0.75));
  g.add(mesh(cube(7.66, 0.12, 4.66), gold, 0, 0.92, 0.75));

  // Two small side stools
  for (const sx of [-4.6, 4.6]) {
    g.add(mesh(box(1.5, 0.9, 1.5, 0.12), wood, sx, 0.45, 0.75));
    g.add(mesh(box(1.35, 0.25, 1.35, 0.1), redCloth, sx, 0.98, 0.75));
  }

  // Tall 12-high crimson & cream nodate parasol behind table
  g.add(mesh(cyl(0.8, 0.95, 1.3, 14), stone, 0, 0.65, -1.6));
  const para = makeWagasa('#df3429', 6.0, 2.0, 11.1);
  para.position.set(0, 0.6, -1.6);
  g.add(para);

  // Lacquered serving tray, teapot, 2 matcha teacups & plate of dango sticks on tabletop (y = 1.73)
  g.add(mesh(box(3.1, 0.14, 2.1, 0.04), wood, -1.35, 1.8, 0.85));

  // Cast-iron teapot with curved spout and top handle
  const potGeo = lathe([[0, 0], [0.46, 0], [0.68, 0.35], [0.58, 0.72], [0.36, 0.88], [0, 0.9]], 16);
  g.add(mesh(potGeo, iron, -1.65, 1.87, 0.75));
  g.add(mesh(ball(0.12, 12, 12), iron, -1.65, 2.82, 0.75));
  g.add(mesh(wire([[-1.12, 2.25, 0.75], [-0.85, 2.42, 0.75], [-0.72, 2.66, 0.75]], 0.09, 12, 12), iron));
  g.add(mesh(wire([[-2.2, 2.45, 0.75], [-1.95, 3.2, 0.75], [-1.35, 3.2, 0.75], [-1.1, 2.45, 0.75]], 0.06, 16, 12), iron));

  // Two matcha teacups
  for (const cz of [0.35, 1.35]) {
    const cup = lathe([[0, 0], [0.22, 0], [0.3, 0.42], [0.26, 0.44], [0.19, 0.08], [0, 0.08]], 14);
    g.add(mesh(cup, cream, -0.35, 1.87, cz));
    g.add(mesh(cyl(0.24, 0.2, 0.08, 12), matcha, -0.35, 2.21, cz));
  }

  // Plate with 3 sanshoku dango sticks
  g.add(mesh(box(2.3, 0.14, 1.6, 0.05), slate, 1.75, 1.8, 0.85));
  for (let i = 0; i < 3; i++) {
    const d = makeDango(0.95);
    d.rotation.set(Math.PI / 2 - 0.1, 0, (i - 1) * 0.22);
    d.position.set(1.18 + i * 0.56, 1.98, 0.2);
    g.add(d);
  }

  return g;
}

/**
 * Seated white Inari fox statue with a red cloth scarf on a carved stone block.
 * Dimensions: 4.6 wide, 11.0 high, 5.8 deep.
 */
export function fox() {
  const g = new THREE.Group();
  const stone = paint('#888a94', { rough: 0.9 });
  const darkStone = paint('#72747d', { rough: 0.9 });
  const white = paint('#f7f4ed', { rough: 0.38, coat: 0.35 });
  const red = paint('#df2f26', { rough: 0.72 });
  const pink = paint('#f07380', { rough: 0.55 });
  const ink = paint('#1f1e26', { rough: 0.4 });

  // Stone pedestal block (y = 0..4.2)
  g.add(mesh(box(4.6, 0.9, 5.4, 0.14), darkStone, 0, 0.45, 0));
  g.add(mesh(box(3.6, 2.6, 4.4, 0.12), stone, 0, 2.2, 0));
  g.add(mesh(box(4.2, 0.7, 5.0, 0.14), darkStone, 0, 3.85, 0));

  // Fox haunches, chest & folded hind paws
  g.add(mesh(ball(1.38, 16, 12).scale(1.0, 0.92, 1.15), white, 0, 5.45, -0.35));
  const torso = taper(cyl(0.88, 1.22, 3.0, 16), 0.78, 0.85, 0.25);
  g.add(place(mesh(torso, white, 0, 6.65, 0.15), 0.22, 0, 0));

  for (const s of [-1, 1]) {
    // Hind haunch + tucked hind paw
    g.add(mesh(ball(0.75, 14, 12).scale(0.85, 1.0, 1.15), white, s * 0.95, 5.05, -0.35));
    g.add(mesh(ball(0.45, 12, 12).scale(0.9, 0.55, 1.4), white, s * 1.0, 4.42, 0.35));
    // Straight front legs & front paws grounded at y = 4.2
    g.add(mesh(cyl(0.28, 0.34, 2.8, 14), white, s * 0.65, 5.65, 1.05));
    g.add(mesh(ball(0.4, 12, 12).scale(0.9, 0.6, 1.35), white, s * 0.65, 4.4, 1.28));
  }

  // Head, cheek ruffs, snout, eyes & tall pointed ears (top reaches y = 11.0)
  g.add(mesh(ball(1.04, 16, 12).scale(0.96, 0.92, 1.02), white, 0, 8.75, 0.72));
  for (const s of [-1, 1]) {
    g.add(mesh(ball(0.5, 12, 12).scale(1.1, 0.8, 0.85), white, s * 0.75, 8.45, 0.6));
    g.add(mesh(ball(0.14, 12, 12).scale(0.9, 0.65, 0.6), ink, s * 0.44, 8.92, 1.56));
    // Tall pointed ears reaching y = 11.0
    const ear = mesh(cyl(0.04, 0.42, 1.85, 12), white, s * 0.58, 10.12, 0.58);
    ear.rotation.set(0.1, 0, -s * 0.14);
    g.add(ear);
    const inner = mesh(cyl(0.02, 0.24, 1.3, 12), pink, s * 0.58, 10.0, 0.75);
    inner.rotation.set(0.12, 0, -s * 0.14);
    g.add(inner);
  }
  const snout = place(mesh(cyl(0.24, 0.54, 1.45, 14), white, 0, 8.48, 1.68), Math.PI / 2 + 0.08, 0, 0);
  g.add(snout);
  g.add(mesh(ball(0.18, 12, 12), ink, 0, 8.42, 2.38));

  // Big fluffy upright tail curving up behind
  const tailPts = [[0, 4.7, -1.2], [0, 6.0, -2.2], [0, 7.8, -2.45], [0, 9.4, -1.95]];
  g.add(mesh(wire(tailPts, 0.62, 18, 12), white));
  g.add(mesh(ball(0.75, 14, 12).scale(0.9, 1.35, 0.9), white, 0, 9.1, -2.05));

  // Red cloth scarf collar, triangular front bib & trailing ribbons
  g.add(place(mesh(ring(0.88, 0.26, 18), red, 0, 7.75, 0.62), Math.PI / 2 + 0.18, 0, 0));
  const bib = slab([[-0.85, 0], [0.85, 0], [0, -1.7]], 0.22, 0.04);
  g.add(place(mesh(bib, red, 0, 7.65, 1.35), -0.18, 0, 0));
  g.add(place(mesh(cube(0.35, 1.3, 0.14), red, 0.75, 7.1, 0.1), 0.35, 0, 0.25));

  return g;
}

/**
 * Giant open folding fan standing upright with gold ribs and a sculpted 3D wave pattern.
 * Dimensions: 26.0 wide, 15.0 high, 4.0 deep.
 */
export function fan(tint = '#ff8fc7') {
  const g = new THREE.Group();
  const darkWood = paint('#361d14', { rough: 0.45, coat: 0.6 });
  const gold = paint('#ebba3a', { rough: 0.25, metal: 0.85 });
  const paper = paint(tint, { rough: 0.5 });
  const deepBlue = paint('#225c9e', { rough: 0.45, coat: 0.25 });
  const teal = paint('#3ea5c9', { rough: 0.45, coat: 0.25 });
  const foam = paint('#fff8ed', { rough: 0.45 });

  // Grounded lacquered pedestal stand & cradle arms
  g.add(mesh(box(9.4, 1.15, 4.0, 0.16), darkWood, 0, 0.575, 0));
  for (const sx of [-3.4, 3.4]) {
    g.add(place(mesh(box(0.7, 2.5, 1.3, 0.1), darkWood, sx, 1.85, 0), 0, 0, sx > 0 ? -0.45 : 0.45));
  }

  // Pivot center at y = 1.25 (outer radius 13.75 => top y = 15.0, width at +-68 deg = 25.5 + guard tips = 26.0)
  const py = 1.25;
  const maxAngle = 1.18; // ~67.6 deg
  const outerR = 13.65;
  const innerR = 5.4;

  // Gold pivot pin
  g.add(place(mesh(cyl(0.45, 0.45, 1.2, 14), gold, 0, py, 0), Math.PI / 2, 0, 0));

  // Two bold outer guard sticks & 15 inner gold ribs
  for (const s of [-1, 1]) {
    const guard = new THREE.Group();
    guard.position.set(0, py, 0);
    guard.rotation.z = -s * maxAngle;
    guard.add(mesh(box(0.58, 13.8, 0.72, 0.08), gold, 0, 6.9, 0));
    g.add(guard);
  }
  for (let i = 0; i < 15; i++) {
    const a = -1.04 + (i / 14) * 2.08;
    const rib = new THREE.Group();
    rib.position.set(0, py, 0);
    rib.rotation.z = -a;
    rib.add(mesh(cube(0.18, 13.3, 0.4), gold, 0, 6.65, 0));
    g.add(rib);
  }

  // Main curved paper leaf (slab extruded in z, centered at z = 0)
  const leafPts = [];
  for (let i = 0; i <= 24; i++) {
    const a = -maxAngle + (i / 24) * maxAngle * 2;
    leafPts.push([Math.sin(a) * outerR, Math.cos(a) * outerR]);
  }
  for (let i = 24; i >= 0; i--) {
    const a = -maxAngle + (i / 24) * maxAngle * 2;
    leafPts.push([Math.sin(a) * innerR, Math.cos(a) * innerR]);
  }
  g.add(mesh(slab(leafPts, 0.34, 0.03), paper, 0, py, -0.17));

  // Sculpted 3D wave pattern & golden sun on both front (+z) and back (-z) faces
  const waveBandPts = [];
  for (let i = 0; i <= 20; i++) {
    const a = -1.12 + (i / 20) * 2.24;
    const crest = 8.4 + Math.sin(i * 1.1) * 1.35 + (i > 11 && i < 17 ? 1.4 : 0);
    waveBandPts.push([Math.sin(a) * crest, Math.cos(a) * crest]);
  }
  for (let i = 20; i >= 0; i--) {
    const a = -1.12 + (i / 20) * 2.24;
    waveBandPts.push([Math.sin(a) * (innerR + 0.15), Math.cos(a) * (innerR + 0.15)]);
  }

  const seigaihaR = [1.8, 1.3, 0.8];
  for (const s of [-1, 1]) {
    const zOff = s * 0.25;
    // Lower ocean wave band
    g.add(mesh(slab(waveBandPts, 0.12, 0.01), deepBlue, 0, py, s > 0 ? 0.16 : -0.28));

    // Concentric seigaiha semicircular wave arcs across the fan belly
    for (let k = 0; k < 5; k++) {
      const a = -0.82 + k * 0.41;
      const cx = Math.sin(a) * 6.5;
      const cy = py + Math.cos(a) * 6.5;
      for (let j = 0; j < 3; j++) {
        const arc = mesh(ring(seigaihaR[j], 0.14, 16, Math.PI), j === 1 ? foam : teal, cx, cy, zOff);
        arc.rotation.z = -a;
        g.add(arc);
      }
    }

    // Curling white foam crests & spray droplets
    for (const [fx, fy, fr, rot] of [[-4.8, 10.6, 1.25, 0.5], [1.4, 11.4, 1.55, 0.2], [5.8, 9.8, 1.15, -0.35]]) {
      g.add(place(mesh(ring(fr, 0.22, 16, Math.PI * 1.25), foam, fx, fy, zOff + s * 0.06), 0, 0, rot));
      g.add(mesh(ball(0.28, 12, 12), foam, fx + fr * 0.9, fy + fr * 0.45, zOff + s * 0.08));
    }

    // Golden sun disc in upper sky area
    g.add(place(mesh(cyl(1.45, 1.45, 0.12, 20), gold, -4.6, 12.1, zOff), Math.PI / 2, 0, 0));
  }

  return g;
}
