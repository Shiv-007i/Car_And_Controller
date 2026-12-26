// Giant rainy night-garden props made in code for a cheerful toy-car racing game.
import * as THREE from 'three/webgpu';
import { box, cyl, lathe, mesh, paint, slab, wire } from '../shapes.js';

const ball = (r, n = 16) => new THREE.SphereGeometry(r, n, Math.max(8, n >> 1));
const UP = new THREE.Vector3(0, 1, 0);

// Harmonious saturated garden-after-rain palette
const PAL = {
  snailSkin: '#f3c35c',
  snailBelly: '#fae09b',
  snailShell: '#e85834',
  snailStripe: '#f9d459',
  snailLip: '#f6a868',
  raindrop: '#bdeeff',
  cheeks: '#f46d75',
  ink: '#1e222a',
  white: '#fffdf7',

  woodPost: '#8a5432',
  woodDark: '#5d3620',
  creamWall: '#f5ebd3',
  sageTrim: '#3a8f7e',
  barnRed: '#d93f32',
  gold: '#eab338',
  blueBird: '#2b7de9',
  blueBirdDark: '#1b55ad',
  birdBelly: '#eef5ff',
  beak: '#f59e0b',

  bark: '#66432e',
  barkDark: '#4a2f1f',
  heartwood: '#d9a468',
  moss: '#489649',
  mossDeep: '#2e6b3d',
  leaf: '#47a34b',
  leafDeep: '#2b7241',
  doorWood: '#8c522c',
  iron: '#2b303a',
  brass: '#e6b235',
  windowGlow: '#ffd166',
  shutterGreen: '#3d8f66',
  capRed: '#df2c26',
  capCoral: '#ee5c3e',
  mushroomStem: '#f6ebd4',
  stone: '#7b8492',
  stoneDark: '#5b6370',

  frogGreen: '#40b848',
  frogDeep: '#247a36',
  frogBelly: '#d8f182',

  strawLight: '#f3c349',
  strawDark: '#d28f27',
  beeYellow: '#ffd026',
  beeWing: '#e5f4ff',

  barrowRed: '#df2924',
  barrowRim: '#b81d19',
  soil: '#3d271c',
  tire: '#242830',
  steel: '#aeb8c2',
  pumpkinOrange: '#f06d1a',
  pumpkinGold: '#f5a623',
  pumpkinCream: '#f6d899',

  petalPink: '#f36ba3',
  petalDeep: '#d43a7a',
  pollen: '#f7b731',
  violet: '#936ce0',
  wingNavy: '#1e2c5c',
  wingOrange: '#ff7b1c',
  wingAqua: '#2fd4be',
};

/** Smoothly taper a wire TubeGeometry along its curve length via ring centroids. */
function taperedWire(points, rFn, steps = 28, sides = 12, closed = false) {
  const geo = wire(points, 1.0, steps, sides, closed);
  ({ tubularSegments: steps, radialSegments: sides } = geo.parameters);
  const pos = geo.attributes.position;
  const stride = sides + 1;
  for (let i = 0; i <= steps; i++) {
    const r = rFn(i / steps);
    const base = i * stride;
    let cx = 0, cy = 0, cz = 0;
    for (let j = 0; j < sides; j++) {
      cx += pos.getX(base + j);
      cy += pos.getY(base + j);
      cz += pos.getZ(base + j);
    }
    cx /= sides; cy /= sides; cz /= sides;
    for (let j = 0; j <= sides; j++) {
      const idx = base + j;
      pos.setXYZ(
        idx,
        cx + (pos.getX(idx) - cx) * r,
        cy + (pos.getY(idx) - cy) * r,
        cz + (pos.getZ(idx) - cz) * r
      );
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** Add a rounded ellipsoid mesh at (x, y, z) with positive radii (rx, ry, rz). */
function addEgg(group, rx, ry, rz, mat, x = 0, y = 0, z = 0, n = 16) {
  const m = mesh(ball(1, n), mat, x, y, z);
  m.scale.set(rx, ry, rz);
  group.add(m);
  return m;
}

/** Add a friendly eye with dark pupil and glossy white catchlight facing +z in local space. */
function addEye(group, x, y, z, r, whiteMat, darkMat, rotY = 0, rotX = 0) {
  const eg = new THREE.Group();
  eg.position.set(x, y, z);
  eg.rotation.set(rotX, rotY, 0);
  eg.add(mesh(ball(r, 14), whiteMat));
  const pupil = addEgg(eg, r * 0.56, r * 0.62, r * 0.36, darkMat, 0, 0, r * 0.74, 12);
  pupil.position.z = r * 0.74;
  eg.add(mesh(ball(r * 0.22, 12), whiteMat, r * 0.24, r * 0.24, r * 0.98));
  group.add(eg);
  return eg;
}

/** Flip triangle winding on indexed or non-indexed BufferGeometry. */
function flipWinding(geo) {
  if (geo.index) {
    const idx = geo.index.array;
    for (let i = 0; i < idx.length; i += 3) {
      const tmp = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = tmp;
    }
  } else {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 3) {
      const ax = pos.getX(i + 1), ay = pos.getY(i + 1), az = pos.getZ(i + 1);
      pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
      pos.setXYZ(i + 2, ax, ay, az);
    }
  }
}

/** Build a folded glossy garden leaf arching along +z from origin. */
function makeLeaf(length, halfW, arch, fold, thick, mat) {
  const segs = 6;
  const g = new THREE.Group();
  const spine = (t) => arch * (t * 1.4 - t * t * 1.55);
  const outline = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    outline.push([length * t, spine(t) + (i === segs ? 0 : thick * 0.5)]);
  }
  for (let i = segs - 1; i >= 0; i--) {
    const t = i / segs;
    outline.push([length * t, spine(t) - thick * 0.5]);
  }
  for (const side of [-1, 1]) {
    const geo = slab(outline, halfW, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const ly = pos.getY(i);
      const lz = pos.getZ(i);
      const t = THREE.MathUtils.clamp(lx / length, 0, 1);
      const wScale = 0.85 * Math.sin(Math.pow(t, 0.75) * Math.PI) + 0.15 * (1 - t);
      const u = (lz / halfW) * wScale;
      pos.setXYZ(i, side * u * halfW, ly + fold * u, lx);
    }
    if (side > 0) flipWinding(geo);
    geo.computeVertexNormals();
    g.add(mesh(geo, mat));
  }
  return g;
}

/** Build a cupped flower petal pointing along +z from origin. */
function makePetal(length, halfW, thick, cup, mat) {
  const outline = [
    [-halfW * 0.3, 0],
    [-halfW * 0.88, length * 0.4],
    [-halfW, length * 0.76],
    [-halfW * 0.5, length * 0.96],
    [0, length],
    [halfW * 0.5, length * 0.96],
    [halfW, length * 0.76],
    [halfW * 0.88, length * 0.4],
    [halfW * 0.3, 0],
  ];
  const geo = slab(outline, thick, 0.08);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(y / length, 0, 1);
    const lift = cup * Math.sin(t * Math.PI * 0.85) + Math.abs(x / halfW) * cup * 0.25;
    pos.setXYZ(i, x, z + lift, y);
  }
  flipWinding(geo);
  geo.computeVertexNormals();
  return mesh(geo, mat);
}

/** Build a simple flower with petals and pollen dome centered at origin. */
function makeFlower(petalCount, petalLen, petalW, petalMat, centerMat, cup = 0.7) {
  const g = new THREE.Group();
  for (let i = 0; i < petalCount; i++) {
    const p = makePetal(petalLen, petalW, 0.28, cup, petalMat);
    p.rotation.y = (i / petalCount) * Math.PI * 2;
    p.position.y = (i % 2) * 0.14;
    g.add(p);
  }
  addEgg(g, petalLen * 0.36, petalLen * 0.24, petalLen * 0.36, centerMat, 0, 0.35, 0, 14);
  return g;
}

/** Build a spotted toadstool mushroom rooted at y = 0. */
function makeMushroom(capR, stemH, capMat, stemMat, spotMat) {
  const g = new THREE.Group();
  const srBot = capR * 0.38;
  const srTop = capR * 0.25;
  const stemPts = [
    [0, 0],
    [srBot, 0],
    [srBot * 1.08, stemH * 0.25],
    [srTop * 1.05, stemH * 0.68],
    [srTop, stemH],
    [0, stemH],
  ];
  g.add(mesh(lathe(stemPts, 14), stemMat));

  const capY = stemH * 0.9;
  const capH = capR * 0.85;
  const capPts = [
    [0, capY],
    [capR * 0.92, capY - 0.12],
    [capR, capY + capH * 0.12],
    [capR * 0.86, capY + capH * 0.48],
    [capR * 0.52, capY + capH * 0.84],
    [0, capY + capH],
  ];
  g.add(mesh(lathe(capPts, 16), capMat));

  const spotDirs = [
    [0.55, 0.72, 0.42],
    [-0.58, 0.68, 0.45],
    [0.05, 0.88, 0.47],
    [0.62, 0.66, -0.42],
    [-0.45, 0.74, -0.50],
  ];
  for (const [dx, dy, dz] of spotDirs) {
    const dir = new THREE.Vector3(dx, dy, dz).normalize();
    const s = mesh(ball(capR * 0.2, 12), spotMat);
    s.scale.set(1, 0.42, 1);
    s.quaternion.setFromUnitVectors(UP, dir);
    s.position.set(dir.x * capR * 0.86, capY + capH * 0.18 + dir.y * capH * 0.76, dir.z * capR * 0.86);
    g.add(s);
  }
  return g;
}

/** Build a glowing cottage window with frame, mullions, sill, and optional shutters. */
function makeWindow(w, h, frameMat, glassMat, shutterMat = null) {
  const g = new THREE.Group();
  g.add(mesh(box(w + 0.7, h + 0.7, 0.45, 0.14), frameMat, 0, 0, 0));
  g.add(mesh(box(w, h, 0.34, 0.1), glassMat, 0, 0, 0.14));
  // Cross mullions slightly proud of the glowing pane
  g.add(mesh(box(0.24, h + 0.1, 0.22, 0.05), frameMat, 0, 0, 0.3));
  g.add(mesh(box(w + 0.1, 0.24, 0.22, 0.05), frameMat, 0, 0, 0.3));
  // Sill
  g.add(mesh(box(w + 1.1, 0.45, 0.85, 0.12), frameMat, 0, -h * 0.5 - 0.35, 0.28));
  if (shutterMat) {
    for (const sx of [-1, 1]) {
      const sh = mesh(box(w * 0.42, h + 0.25, 0.28, 0.08), shutterMat, sx * (w * 0.5 + 0.72), 0, 0.22);
      sh.rotation.y = -sx * 0.28;
      g.add(sh);
    }
  }
  return g;
}

/** Build a plump striped honeybee facing +z. */
function makeBee(yellowMat, darkMat, wingMat, whiteMat) {
  const g = new THREE.Group();
  addEgg(g, 0.85, 0.85, 1.35, yellowMat, 0, 0, 0, 14);
  for (const bz of [-0.45, 0.25]) {
    const r = bz < 0 ? 0.82 : 0.87;
    const band = mesh(cyl(r, r, 0.34, 14), darkMat, 0, 0, bz);
    band.rotation.x = Math.PI / 2;
    g.add(band);
  }
  // Head & stinger
  addEgg(g, 0.58, 0.56, 0.55, darkMat, 0, 0.08, 1.32, 12);
  const stinger = mesh(cyl(0.04, 0.22, 0.55, 12), darkMat, 0, -0.05, -1.45);
  stinger.rotation.x = -Math.PI / 2;
  g.add(stinger);
  // Eyes & antennae
  for (const sx of [-1, 1]) {
    addEgg(g, 0.18, 0.22, 0.18, whiteMat, sx * 0.34, 0.24, 1.62, 12);
    addEgg(g, 0.1, 0.12, 0.1, darkMat, sx * 0.36, 0.24, 1.74, 12);
    g.add(mesh(wire([[sx * 0.2, 0.45, 1.5], [sx * 0.45, 0.9, 1.95]], 0.05, 6, 8), darkMat));
    // Rounded fluttering wings
    const wing = makePetal(1.35, 0.55, 0.1, 0.12, wingMat);
    wing.position.set(sx * 0.32, 0.68, 0.1);
    wing.rotation.order = 'YXZ';
    wing.rotation.set(-0.65, sx * 1.9, 0);
    g.add(wing);
  }
  return g;
}

// ============================================================================
// 1. snail() — 28.0 wide (x is length), 21.0 high, 11.0 deep
// ============================================================================
export function snail() {
  const g = new THREE.Group();
  const skinMat = paint(PAL.snailSkin, { rough: 0.22, coat: 0.85 });
  const bellyMat = paint(PAL.snailBelly, { rough: 0.28, coat: 0.7 });
  const shellMat = paint(PAL.snailShell, { rough: 0.22, coat: 0.82 });
  const stripeMat = paint(PAL.snailStripe, { rough: 0.26, coat: 0.75 });
  const lipMat = paint(PAL.snailLip, { rough: 0.3, coat: 0.65 });
  const cheekMat = paint(PAL.cheeks, { rough: 0.32, coat: 0.6 });
  const whiteMat = paint(PAL.white, { rough: 0.15, coat: 0.9 });
  const darkMat = paint(PAL.ink, { rough: 0.18, coat: 0.9 });
  const dropMat = paint(PAL.raindrop, { rough: 0.08, coat: 1.0 });

  // Flat-bottomed wavy sole resting cleanly on y = 0
  const soleOutline = [
    [-13.7, 0.0],
    [-10.5, -2.5],
    [-3.5, -4.4],
    [4.5, -3.7],
    [10.2, -3.4],
    [12.4, -1.7],
    [12.4, 1.7],
    [10.2, 3.4],
    [4.5, 3.7],
    [-3.5, 4.4],
    [-10.5, 2.5],
  ];
  const sole = mesh(slab(soleOutline, 1.0, 0.3), bellyMat, 0, 0.3, 0);
  sole.rotation.x = -Math.PI / 2;
  g.add(sole);

  // Muscular body curving up to friendly head
  const bodyPts = [
    [-13.0, 0.85, 0],
    [-8.5, 2.2, 0],
    [-2.5, 4.1, 0],
    [4.5, 4.4, 0.1],
    [7.8, 6.2, 0.3],
    [9.9, 7.6, 0.4],
  ];
  const bodyR = (t) => 0.75 + 2.75 * Math.sin(Math.pow(t, 0.75) * Math.PI * 0.88) + (t > 0.75 ? (t - 0.75) * 2.2 : 0);
  g.add(mesh(taperedWire(bodyPts, bodyR, 30, 14), skinMat));
  g.add(mesh(ball(0.75, 12), skinMat, -13.0, 0.85, 0));

  // Plump head & friendly smile facing +x / slightly +z
  const head = new THREE.Group();
  head.position.set(9.9, 7.7, 0.4);
  head.rotation.y = -0.35; // face mostly +x while angling warmly toward +z
  addEgg(head, 3.0, 3.0, 2.9, skinMat, 0, 0, 0, 16);

  // Rosy cheeks & curved smile on +x face (rotated so local +z points toward +x)
  const face = new THREE.Group();
  face.rotation.y = Math.PI / 2;
  head.add(face);
  addEgg(face, 0.72, 0.52, 0.42, cheekMat, -1.75, -0.45, 2.55, 12);
  addEgg(face, 0.72, 0.52, 0.42, cheekMat, 1.75, -0.45, 2.55, 12);
  const smilePts = [[-1.15, -0.5, 2.75], [-0.45, -1.02, 2.92], [0.45, -1.02, 2.92], [1.15, -0.5, 2.75]];
  face.add(mesh(wire(smilePts, 0.19, 12, 8), darkMat));

  // Two tall eye stalks + big friendly eyes
  for (const sx of [-1, 1]) {
    const stalkPts = [[sx * 1.15, 2.1, 0.8], [sx * 1.65, 5.2, 1.4], [sx * 1.9, 8.2, 1.55]];
    face.add(mesh(taperedWire(stalkPts, (t) => 0.48 - 0.14 * t, 14, 10), skinMat));
    addEye(face, sx * 1.9, 8.75, 1.6, 1.38, whiteMat, darkMat, sx * 0.1, -0.06);

    // Lower feeler tentacles reaching x = +14.0
    const feelerPts = [[sx * 0.9, -1.65, 2.25], [sx * 1.25, -2.55, 2.95], [sx * 1.5, -3.25, 3.55]];
    face.add(mesh(taperedWire(feelerPts, (t) => 0.4 - 0.1 * t, 10, 8), skinMat));
    face.add(mesh(ball(0.35, 12), skinMat, sx * 1.5, -3.25, 3.55));
  }
  g.add(head);

  // Big solid spiral shell dome & coiled whorl (peak y = 21.0, z in [-5.5, +5.5])
  const scx = -2.2, scy = 12.6;
  addEgg(g, 5.9, 5.8, 5.5, shellMat, scx, scy - 0.4, 0, 18);

  const spiralPts = [];
  const stripePts = [];
  const turns = 4.25 * Math.PI;
  const nPts = 36;
  for (let i = 0; i <= nPts; i++) {
    const t = i / nPts;
    const th = -0.38 + t * turns;
    const R = 5.4 * (1 - 0.88 * t);
    const x = scx + R * Math.cos(th);
    const y = scy + R * Math.sin(th);
    const z = 4.4 * Math.pow(t, 0.72);
    spiralPts.push([x, y, z]);
    const rTube = 4.2 * (1 - 0.86 * t);
    stripePts.push([x + Math.cos(th) * rTube * 0.84, y + Math.sin(th) * rTube * 0.84, z + rTube * 0.46]);
  }
  g.add(mesh(taperedWire(spiralPts, (t) => 4.2 * (1 - 0.86 * t), 40, 14), shellMat));
  g.add(mesh(taperedWire(stripePts, (t) => 0.68 * (1 - 0.78 * t), 36, 8), stripeMat));

  // Flared shell lip collar at the aperture
  const lipPts = [];
  const [ax, ay, az] = spiralPts[0];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    lipPts.push([ax + Math.cos(a) * 0.35, ay + Math.sin(a) * 4.25, az + Math.cos(a) * 4.25]);
  }
  g.add(mesh(wire(lipPts, 0.65, 20, 10, true), lipMat));

  // Apex button on +z side reaching z = 5.5
  addEgg(g, 0.9, 0.9, 0.8, stripeMat, spiralPts[nPts][0], spiralPts[nPts][1], 4.7, 12);

  // Sparkling post-rain water droplets resting on the shell
  addEgg(g, 0.62, 0.46, 0.62, dropMat, -1.8, 20.6, 0.4, 12);
  addEgg(g, 0.48, 0.38, 0.48, dropMat, -5.8, 17.8, 2.2, 12);
  addEgg(g, 0.42, 0.34, 0.42, dropMat, 1.8, 17.2, 2.6, 12);

  return g;
}

// ============================================================================
// 2. birdhouse() — 13.0 wide, 42.0 high, 12.6 deep
// ============================================================================
export function birdhouse() {
  const g = new THREE.Group();
  const postMat = paint(PAL.woodPost, { rough: 0.72 });
  const darkWoodMat = paint(PAL.woodDark, { rough: 0.76 });
  const wallMat = paint(PAL.creamWall, { rough: 0.42, coat: 0.38 });
  const trimMat = paint(PAL.sageTrim, { rough: 0.35, coat: 0.48 });
  const roofMat = paint(PAL.barnRed, { rough: 0.32, coat: 0.58 });
  const goldMat = paint(PAL.gold, { rough: 0.32, coat: 0.45 });
  const ironMat = paint(PAL.iron, { rough: 0.35, metal: 0.8 });
  const mossMat = paint(PAL.moss, { rough: 0.75 });
  const birdMat = paint(PAL.blueBird, { rough: 0.3, coat: 0.55 });
  const birdDarkMat = paint(PAL.blueBirdDark, { rough: 0.34, coat: 0.5 });
  const bellyMat = paint(PAL.birdBelly, { rough: 0.42 });
  const beakMat = paint(PAL.beak, { rough: 0.35, coat: 0.45 });
  const whiteMat = paint(PAL.white, { rough: 0.16, coat: 0.88 });
  const darkMat = paint(PAL.ink, { rough: 0.18, coat: 0.9 });

  // Mossy base mound at y = 0 + sturdy cedar post
  const moundPts = [[0, 0], [4.3, 0], [4.1, 0.65], [2.4, 1.45], [1.65, 1.75], [0, 1.75]];
  g.add(mesh(lathe(moundPts, 18), mossMat));
  g.add(mesh(cyl(1.35, 1.62, 21.4, 16), postMat, 0, 11.4, 0));
  g.add(mesh(cyl(1.58, 1.58, 0.8, 16), ironMat, 0, 21.2, 0));

  // Four diagonal support brackets under platform
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = mesh(box(0.75, 4.0, 0.75, 0.12), darkWoodMat, Math.cos(a) * 2.1, 20.6, Math.sin(a) * 2.1);
    strut.rotation.set(Math.sin(a) * 0.65, 0, -Math.cos(a) * 0.65);
    g.add(strut);
  }

  // Birdhouse floor platform & cabin walls (y = 22.1 to 31.2)
  g.add(mesh(box(10.6, 0.95, 10.6, 0.2), trimMat, 0, 22.55, 0));
  g.add(mesh(box(8.8, 8.2, 8.8, 0.22), wallMat, 0, 27.1, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(mesh(box(0.9, 8.3, 0.9, 0.16), trimMat, sx * 4.25, 27.1, sz * 4.25));
    }
  }

  // Front entrance hole (+z), golden rim ring, and wooden perch peg
  const hole = mesh(cyl(1.65, 1.65, 0.35, 20), darkMat, 0, 28.1, 4.35);
  hole.rotation.x = Math.PI / 2;
  g.add(hole);
  const rimPts = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    rimPts.push([Math.cos(a) * 1.85, 28.1 + Math.sin(a) * 1.85, 4.58]);
  }
  g.add(mesh(wire(rimPts, 0.34, 22, 10, true), goldMat));

  const perch = mesh(cyl(0.32, 0.36, 2.4, 12), postMat, 0, 25.4, 5.4);
  perch.rotation.x = Math.PI / 2;
  g.add(perch);
  g.add(mesh(ball(0.46, 12), goldMat, 0, 25.4, 6.55));

  // Decorative side shutters & tiny flower box on +/-x
  for (const sx of [-1, 1]) {
    const win = mesh(box(0.28, 2.6, 2.2, 0.08), darkMat, sx * 4.45, 27.3, 0);
    g.add(win);
    const frame = mesh(box(0.22, 3.1, 2.7, 0.08), trimMat, sx * 4.38, 27.3, 0);
    g.add(frame);
    g.add(mesh(box(0.55, 0.45, 2.9, 0.1), goldMat, sx * 4.55, 25.6, 0));
  }

  // Gable triangle walls (+z and -z) under pitched roof
  const gableOutline = [[-4.4, 0], [4.4, 0], [0, 5.2]];
  for (const sz of [-1, 1]) {
    g.add(mesh(slab(gableOutline, 0.45, 0.06), wallMat, 0, 31.1, sz > 0 ? 3.95 : -4.4));
  }

  // Pitched shingle roof (13.0 wide across eaves)
  const slopeAngle = Math.atan2(5.8, 6.5);
  for (const sx of [-1, 1]) {
    const slope = mesh(box(8.05, 0.72, 11.6, 0.16), roofMat, sx * 3.25, 34.15, 0);
    slope.rotation.z = -sx * slopeAngle;
    g.add(slope);
    // Raised shingle rows for silhouette & texture
    for (let k = 0; k < 3; k++) {
      const u = 0.22 + k * 0.28;
      const rx = sx * (6.2 * (1 - u));
      const ry = 31.7 + u * 5.2;
      const strip = mesh(box(1.9, 0.32, 11.35, 0.08), roofMat, rx, ry, 0);
      strip.rotation.z = -sx * slopeAngle;
      g.add(strip);
    }
  }
  const ridge = mesh(cyl(0.52, 0.52, 11.6, 14), trimMat, 0, 37.35, 0);
  ridge.rotation.x = Math.PI / 2;
  g.add(ridge);

  // Small chimney offset to back-left
  g.add(mesh(box(1.6, 3.2, 1.6, 0.15), darkWoodMat, -2.6, 36.4, -2.2));
  g.add(mesh(box(2.05, 0.48, 2.05, 0.12), trimMat, -2.6, 38.05, -2.2));

  // Cheerful blue bird perched on the roof ridge (top crest reaches y = 42.0)
  const bird = new THREE.Group();
  bird.position.set(0.75, 37.65, 1.45);
  bird.rotation.y = 0.28;
  // Tiny orange feet gripping the ridge
  for (const sx of [-1, 1]) {
    bird.add(mesh(cyl(0.11, 0.12, 0.85, 12), beakMat, sx * 0.42, 0.22, 0.1));
    bird.add(mesh(box(0.28, 0.18, 0.58, 0.06), beakMat, sx * 0.42, -0.1, 0.3));
  }
  // Plump body, belly & folded wings
  const body = addEgg(bird, 1.38, 1.25, 1.72, birdMat, 0, 1.38, -0.1, 16);
  body.rotation.x = -0.35;
  const belly = addEgg(bird, 1.05, 1.02, 1.12, bellyMat, 0, 1.2, 0.48, 14);
  belly.rotation.x = -0.35;
  for (const sx of [-1, 1]) {
    const w = addEgg(bird, 0.42, 0.85, 1.45, birdDarkMat, sx * 1.2, 1.45, -0.32, 12);
    w.rotation.set(-0.42, sx * -0.18, sx * 0.15);
  }
  // Fanned tail feathers
  const tail = mesh(box(1.15, 0.26, 2.1, 0.08), birdDarkMat, 0, 1.45, -2.05);
  tail.rotation.x = 0.52;
  bird.add(tail);
  // Head, crest (y = 42.0), beak & eyes
  addEgg(bird, 1.1, 1.08, 1.12, birdMat, 0, 2.68, 0.72, 16);
  const crest = addEgg(bird, 0.34, 0.85, 0.52, birdDarkMat, 0, 3.58, 0.42, 12);
  crest.rotation.x = -0.45;
  const beak = mesh(cyl(0.05, 0.38, 0.92, 12), beakMat, 0, 2.58, 1.98);
  beak.rotation.x = Math.PI / 2 + 0.1;
  bird.add(beak);
  for (const sx of [-1, 1]) {
    addEye(bird, sx * 0.72, 2.86, 1.38, 0.28, whiteMat, darkMat, sx * 0.48, 0);
  }
  g.add(bird);

  return g;
}

// ============================================================================
// 3. fairyDoor() — 27.0 wide, 28.0 high, 21.6 deep
// ============================================================================
export function fairyDoor() {
  const g = new THREE.Group();
  const barkMat = paint(PAL.bark, { rough: 0.82 });
  const barkDarkMat = paint(PAL.barkDark, { rough: 0.86 });
  const heartMat = paint(PAL.heartwood, { rough: 0.72 });
  const mossMat = paint(PAL.moss, { rough: 0.75 });
  const leafMat = paint(PAL.leaf, { rough: 0.35, coat: 0.6 });
  const doorMat = paint(PAL.doorWood, { rough: 0.65 });
  const ironMat = paint(PAL.iron, { rough: 0.38, metal: 0.85 });
  const brassMat = paint(PAL.brass, { rough: 0.24, metal: 0.9 });
  const glowMat = paint(PAL.windowGlow, { rough: 0.2, glow: 2.4 });
  const shutterMat = paint(PAL.shutterGreen, { rough: 0.45, coat: 0.3 });
  const stoneMat = paint(PAL.stone, { rough: 0.78 });
  const stoneDarkMat = paint(PAL.stoneDark, { rough: 0.82 });
  const capMat = paint(PAL.capCoral, { rough: 0.24, coat: 0.75 });
  const stemMat = paint(PAL.mushroomStem, { rough: 0.58 });
  const spotMat = paint(PAL.white, { rough: 0.35, coat: 0.45 });

  // Mossy turf collar grounded cleanly at y = 0
  const basePts = [[0, 0], [10.8, 0], [10.3, 0.55], [7.8, 1.15], [0, 1.15]];
  g.add(mesh(lathe(basePts, 24), mossMat));

  // Main gnarled tree stump trunk (y = 0 to 22.0)
  const trunkPts = [
    [0, 0.3],
    [8.9, 0.3],
    [8.0, 3.2],
    [7.2, 8.0],
    [6.6, 13.5],
    [6.8, 18.6],
    [7.2, 21.8],
    [6.3, 22.2],
    [0, 22.2],
  ];
  g.add(mesh(lathe(trunkPts, 22), barkMat));
  g.add(mesh(cyl(6.2, 6.2, 0.36, 20), heartMat, 0, 22.18, 0));

  // 7 sprawling roots curving into the ground at y = 0
  const rootAngles = [0.48, 1.28, 2.15, 2.95, 3.85, 4.75, 5.65];
  for (let i = 0; i < rootAngles.length; i++) {
    const a = rootAngles[i];
    const reach = 10.6 + (i % 2) * 1.4;
    const pts = [
      [Math.cos(a) * 6.4, 7.6, Math.sin(a) * 6.4],
      [Math.cos(a + 0.08) * 8.4, 3.4, Math.sin(a + 0.08) * 8.4],
      [Math.cos(a) * reach, 0.72, Math.sin(a) * reach],
    ];
    g.add(mesh(taperedWire(pts, (t) => 1.75 - 1.12 * t, 14, 10), i % 2 === 0 ? barkMat : barkDarkMat));
    g.add(mesh(ball(0.65, 12), barkMat, Math.cos(a) * reach, 0.65, Math.sin(a) * reach));
  }

  // Vertical bark ridges for rich silhouette
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.85;
    if (Math.sin(a) > 0.65) continue; // keep front door area clear
    const pts = [
      [Math.cos(a) * 7.2, 3.5, Math.sin(a) * 7.2],
      [Math.cos(a + 0.06) * 6.75, 12.0, Math.sin(a + 0.06) * 6.75],
      [Math.cos(a) * 7.05, 21.4, Math.sin(a) * 7.05],
    ];
    g.add(mesh(taperedWire(pts, (t) => 0.85 - 0.18 * t, 12, 8), barkDarkMat));
  }

  // Lush moss cushions & sprouting twig on top of the stump
  addEgg(g, 3.6, 1.35, 3.2, mossMat, -2.5, 22.4, 1.8, 14);
  addEgg(g, 2.8, 1.15, 2.6, mossMat, 2.2, 22.35, 2.4, 14);
  addEgg(g, 3.0, 1.25, 2.8, mossMat, -0.5, 22.4, -2.6, 14);
  g.add(mesh(taperedWire([[-3.2, 22.2, 1.2], [-4.4, 24.4, 1.5], [-5.5, 26.2, 1.8]], (t) => 0.48 - 0.25 * t, 10, 8), barkMat));
  for (const [lx, ly, lz, ry] of [[-4.8, 25.0, 1.6, -1.2], [-5.4, 26.0, 1.8, 0.9]]) {
    const lf = makeLeaf(3.2, 1.1, 0.7, 0.35, 0.2, leafMat);
    lf.position.set(lx, ly, lz);
    lf.rotation.set(-0.3, ry, 0);
    g.add(lf);
  }

  // Stone doorstep resting on y = 0 + round wooden fairy door (+z)
  const step = mesh(cyl(3.8, 4.1, 0.95, 16), stoneMat, 0, 0.48, 7.6);
  step.scale.set(1.1, 1, 0.75);
  g.add(step);

  const doorDisc = mesh(cyl(3.75, 3.75, 0.9, 22), doorMat, 0, 5.1, 7.25);
  doorDisc.rotation.x = Math.PI / 2;
  g.add(doorDisc);

  // Stone frame arch around the round door
  const archPts = [];
  for (let i = 0; i <= 16; i++) {
    const a = -0.35 + (i / 16) * (Math.PI + 0.7);
    archPts.push([Math.cos(a) * 4.1, 5.1 + Math.sin(a) * 4.1, 7.38]);
  }
  g.add(mesh(wire(archPts, 0.58, 22, 10), stoneDarkMat));

  // Door planks, iron strap hinges, brass handle & tiny glowing porthole
  for (const px of [-1.8, 0, 1.8]) {
    g.add(mesh(box(0.18, 6.2 - Math.abs(px) * 0.7, 0.2, 0.04), barkDarkMat, px, 5.1, 7.7));
  }
  g.add(mesh(box(2.8, 0.42, 0.24, 0.06), ironMat, -1.65, 6.4, 7.74));
  g.add(mesh(box(2.8, 0.42, 0.24, 0.06), ironMat, -1.65, 3.8, 7.74));
  g.add(mesh(ball(0.42, 12), brassMat, 2.2, 4.9, 7.95));
  const porthole = mesh(cyl(0.85, 0.85, 0.25, 16), glowMat, 0, 6.8, 7.74);
  porthole.rotation.x = Math.PI / 2;
  g.add(porthole);

  // Hanging glowing porch lantern beside the door
  g.add(mesh(wire([[4.5, 9.2, 6.4], [5.4, 9.4, 7.8], [5.4, 8.6, 8.1]], 0.14, 10, 8), ironMat));
  g.add(mesh(cyl(0.62, 0.52, 1.05, 12), glowMat, 5.4, 7.9, 8.1));
  g.add(mesh(cyl(0.12, 0.85, 0.5, 12), ironMat, 5.4, 8.62, 8.1));
  g.add(mesh(cyl(0.58, 0.45, 0.24, 12), ironMat, 5.4, 7.3, 8.1));

  // Glowing cottage windows: upper front dormer, 2 sides, 1 rear
  const frontWin = makeWindow(2.5, 2.6, barkDarkMat, glowMat, shutterMat);
  frontWin.position.set(0, 14.6, 6.55);
  g.add(frontWin);

  for (const sx of [-1, 1]) {
    const sw = makeWindow(2.4, 2.5, barkDarkMat, glowMat, shutterMat);
    sw.position.set(sx * 6.3, 10.6, 2.3);
    sw.rotation.y = sx * 1.18;
    g.add(sw);
  }
  const backWin = makeWindow(2.4, 2.4, barkDarkMat, glowMat);
  backWin.position.set(0, 11.4, -6.55);
  backWin.rotation.y = Math.PI;
  g.add(backWin);

  // Curved cobblestone chimney rising to exact height y = 28.0
  g.add(mesh(cyl(1.4, 1.75, 5.4, 14), stoneDarkMat, 4.6, 24.1, -2.1));
  g.add(mesh(cyl(1.85, 1.55, 1.0, 14), stoneMat, 4.6, 27.1, -2.1));
  g.add(mesh(cyl(1.15, 1.15, 0.6, 14), barkDarkMat, 4.6, 27.7, -2.1));

  // Side toadstool clusters pushing outer width to [-13.5, +13.5] = 27.0 wide
  const m1 = makeMushroom(2.75, 4.8, capMat, stemMat, spotMat);
  m1.position.set(-10.75, 0, 2.2);
  g.add(m1);
  const m2 = makeMushroom(1.8, 3.0, capMat, stemMat, spotMat);
  m2.position.set(-9.6, 0, 4.6);
  g.add(m2);
  const m3 = makeMushroom(2.55, 4.2, capMat, stemMat, spotMat);
  m3.position.set(10.95, 0, 1.8);
  g.add(m3);

  return g;
}

// ============================================================================
// 4. frog() — 19.0 wide, 16.0 high, 14.8 deep
// ============================================================================
export function frog() {
  const g = new THREE.Group();
  const greenMat = paint(PAL.frogGreen, { rough: 0.18, coat: 0.88 });
  const deepMat = paint(PAL.frogDeep, { rough: 0.24, coat: 0.72 });
  const bellyMat = paint(PAL.frogBelly, { rough: 0.28, coat: 0.58 });
  const cheekMat = paint(PAL.cheeks, { rough: 0.3, coat: 0.55 });
  const whiteMat = paint(PAL.white, { rough: 0.14, coat: 0.92 });
  const darkMat = paint(PAL.ink, { rough: 0.16, coat: 0.95 });

  // Plump sitting torso & cream belly resting near ground
  const torso = addEgg(g, 5.7, 5.2, 5.8, greenMat, 0, 5.35, -0.7, 20);
  torso.rotation.x = 0.22;
  const belly = addEgg(g, 4.4, 4.2, 4.1, bellyMat, 0, 4.7, 1.45, 16);
  belly.rotation.x = 0.22;

  // Darker green rain-glossy spots along the frog's back
  for (const [sx, sy, sz, sr] of [[0, 8.8, -4.4, 1.1], [-2.5, 7.6, -4.8, 0.85], [2.4, 7.4, -4.7, 0.9], [-1.8, 5.4, -5.8, 0.8], [2.1, 5.2, -5.7, 0.78]]) {
    const spot = addEgg(g, sr, sr * 0.85, 0.45, deepMat, sx, sy, sz, 12);
    spot.rotation.x = -0.35;
  }

  // Wide smiling head
  addEgg(g, 5.5, 3.15, 4.75, greenMat, 0, 9.75, 2.25, 20);
  addEgg(g, 1.05, 0.72, 0.65, cheekMat, -4.45, 8.9, 4.45, 12);
  addEgg(g, 1.05, 0.72, 0.65, cheekMat, 4.45, 8.9, 4.45, 12);

  // Wide friendly smile curve
  const smilePts = [
    [-4.3, 9.1, 4.6],
    [-2.4, 8.45, 6.2],
    [0, 8.2, 6.75],
    [2.4, 8.45, 6.2],
    [4.3, 9.1, 4.6],
  ];
  g.add(mesh(wire(smilePts, 0.22, 18, 8), deepMat));
  // Tiny raised nostrils
  addEgg(g, 0.28, 0.24, 0.28, deepMat, -1.0, 10.7, 6.1, 12);
  addEgg(g, 0.28, 0.24, 0.28, deepMat, 1.0, 10.7, 6.1, 12);

  // Big bulging frog eyes reaching top y = 16.0
  for (const sx of [-1, 1]) {
    addEgg(g, 2.55, 2.55, 2.45, greenMat, sx * 2.85, 13.45, 3.15, 18);
    addEgg(g, 2.05, 2.05, 1.85, whiteMat, sx * 2.85, 13.45, 3.85, 16);
    addEgg(g, 1.15, 0.85, 0.72, darkMat, sx * 2.88, 13.45, 5.18, 14);
    addEgg(g, 0.42, 0.42, 0.35, whiteMat, sx * 2.88 + 0.45, 13.9, 5.55, 12);
  }

  // Folded hind legs & splayed webbed feet reaching x = +/-9.5, resting at y = 0
  const footOutline = [
    [-1.3, 0.6],
    [1.3, 0.6],
    [2.6, -3.2],
    [1.3, -2.9],
    [0.0, -4.0],
    [-1.3, -2.9],
    [-2.6, -3.2],
  ];
  for (const sx of [-1, 1]) {
    const thigh = addEgg(g, 2.8, 2.3, 3.8, greenMat, sx * 5.3, 3.3, -1.1, 16);
    thigh.rotation.set(0.25, sx * 0.42, sx * -0.18);

    const calfPts = [[sx * 6.0, 2.8, 1.6], [sx * 7.0, 1.4, -2.5], [sx * 6.3, 0.65, 1.2]];
    g.add(mesh(taperedWire(calfPts, (t) => 1.35 - 0.45 * t, 14, 10), greenMat));

    // Webbed foot flat on y = 0 pointing forward-outward
    const footPivot = new THREE.Group();
    footPivot.position.set(sx * 6.3, 0, 1.4);
    footPivot.rotation.y = sx * 0.48;
    const foot = mesh(slab(footOutline, 0.56, 0.14), deepMat, 0, 0.14, 0);
    foot.rotation.x = -Math.PI / 2;
    footPivot.add(foot);
    for (let t = -1; t <= 1; t++) {
      const a = t * 0.34;
      addEgg(footPivot, 0.55, 0.42, 0.55, greenMat, Math.sin(a) * 3.6, 0.42, Math.cos(a) * 3.6, 12);
    }
    g.add(footPivot);

    // Sturdy front arms & 3-toed hands flat on y = 0 at front +z
    const armPts = [[sx * 4.2, 5.8, 2.2], [sx * 4.6, 3.2, 4.6], [sx * 3.7, 0.65, 6.2]];
    g.add(mesh(taperedWire(armPts, (t) => 1.15 - 0.25 * t, 14, 10), greenMat));
    addEgg(g, 1.35, 0.55, 1.15, deepMat, sx * 3.7, 0.55, 6.45, 12);
    for (let t = -1; t <= 1; t++) {
      const a = sx * 0.18 + t * 0.42;
      const tx = sx * 3.7 + Math.sin(a) * 1.65;
      const tz = 6.45 + Math.cos(a) * 1.65;
      g.add(mesh(wire([[sx * 3.7, 0.5, 6.45], [tx, 0.38, tz]], 0.34, 6, 8), greenMat));
      addEgg(g, 0.44, 0.38, 0.44, greenMat, tx, 0.38, tz, 12);
    }
  }

  return g;
}

// ============================================================================
// 5. beehive() — 15.0 wide, 22.0 high, 13.6 deep
// ============================================================================
export function beehive() {
  const g = new THREE.Group();
  const woodMat = paint(PAL.woodPost, { rough: 0.74 });
  const woodDarkMat = paint(PAL.woodDark, { rough: 0.78 });
  const strawLightMat = paint(PAL.strawLight, { rough: 0.84 });
  const strawDarkMat = paint(PAL.strawDark, { rough: 0.86 });
  const beeYellowMat = paint(PAL.beeYellow, { rough: 0.32, coat: 0.45 });
  const beeDarkMat = paint(PAL.ink, { rough: 0.28, coat: 0.5 });
  const wingMat = paint(PAL.beeWing, { rough: 0.14, coat: 0.85 });
  const whiteMat = paint(PAL.white, { rough: 0.18, coat: 0.85 });
  const wireMat = paint(PAL.steel, { rough: 0.3, metal: 0.8 });

  // Four splayed wooden stand legs resting flat on y = 0 + cross braces
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const tx = Math.cos(a) * 4.4, tz = Math.sin(a) * 4.4;
    const bx = Math.cos(a) * 5.6, bz = Math.sin(a) * 5.6;
    g.add(mesh(wire([[bx, 0.3, bz], [tx, 5.7, tz]], 0.52, 8, 10), woodDarkMat));
    g.add(mesh(cyl(0.68, 0.74, 0.6, 12), woodDarkMat, bx, 0.3, bz));
  }
  g.add(mesh(box(8.4, 0.55, 0.55, 0.1), woodMat, 0, 2.5, 0));
  g.add(mesh(box(0.55, 0.55, 8.4, 0.1), woodMat, 0, 2.5, 0));

  // Round stand table & front landing ledge (+z)
  g.add(mesh(cyl(6.0, 6.2, 0.95, 22), woodMat, 0, 5.95, 0));
  g.add(mesh(box(4.6, 0.72, 2.6, 0.16), woodDarkMat, 0, 6.0, 5.8));

  // Solid straw inner core so there are no gaps between rings
  const corePts = [
    [0, 6.4],
    [4.9, 6.4],
    [5.0, 9.5],
    [4.55, 13.0],
    [3.3, 16.5],
    [1.6, 18.6],
    [0, 19.3],
  ];
  g.add(mesh(lathe(corePts, 20), strawDarkMat));

  // 9 stacked striped straw coils forming the classic skep silhouette
  const ringRadii = [5.1, 5.25, 5.15, 4.85, 4.4, 3.78, 3.0, 2.08, 1.15];
  for (let i = 0; i < ringRadii.length; i++) {
    const r = ringRadii[i];
    const ry = 7.05 + i * 1.42;
    const pts = [];
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      pts.push([Math.cos(a) * r, ry, Math.sin(a) * r]);
    }
    g.add(mesh(wire(pts, 0.78, 26, 10, true), i % 2 === 0 ? strawLightMat : strawDarkMat));
  }
  addEgg(g, 1.0, 0.75, 1.0, strawLightMat, 0, 19.65, 0, 12);

  // Dark arched entrance hole on +z with wooden threshold arch
  const hole = mesh(cyl(1.3, 1.3, 1.1, 16), beeDarkMat, 0, 7.6, 4.85);
  hole.rotation.x = Math.PI / 2;
  g.add(hole);
  const archPts = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    archPts.push([Math.cos(a) * 1.55, 7.5 + Math.sin(a) * 1.65, 5.38]);
  }
  g.add(mesh(wire(archPts, 0.32, 14, 8), woodDarkMat));

  // Five lively bees attached by thin curved wires (spanning x in [-7.5, +7.5], top y = 22.0)
  const beeSpecs = [
    { base: [-4.6, 12.2, 1.2], mid: [-5.8, 13.8, 2.0], tip: [-6.65, 15.2, 2.4], yaw: 0.9, pitch: -0.2 },
    { base: [-3.8, 8.2, 3.2], mid: [-5.4, 9.4, 4.5], tip: [-6.4, 10.6, 5.2], yaw: 0.55, pitch: -0.1 },
    { base: [4.6, 11.4, 1.5], mid: [5.9, 13.0, 2.4], tip: [6.65, 14.3, 2.9], yaw: -0.85, pitch: -0.18 },
    { base: [3.2, 15.4, -1.8], mid: [4.8, 17.6, -2.5], tip: [5.6, 19.2, -2.8], yaw: -0.45, pitch: -0.25 },
    { base: [1.0, 18.6, 0.8], mid: [1.7, 19.8, 1.9], tip: [2.1, 20.5, 2.7], yaw: 0.2, pitch: -0.22 },
  ];
  for (const spec of beeSpecs) {
    g.add(mesh(wire([spec.base, spec.mid, spec.tip], 0.09, 12, 8), wireMat));
    const bee = makeBee(beeYellowMat, beeDarkMat, wingMat, whiteMat);
    bee.position.set(...spec.tip);
    bee.rotation.set(spec.pitch, spec.yaw, 0);
    g.add(bee);
  }

  return g;
}

// ============================================================================
// 6. wheelbarrow() — 19.0 wide, 17.0 high, 36.0 deep
// ============================================================================
export function wheelbarrow() {
  const g = new THREE.Group();
  const redMat = paint(PAL.barrowRed, { rough: 0.2, coat: 0.82 });
  const rimMat = paint(PAL.barrowRim, { rough: 0.26, coat: 0.72 });
  const steelMat = paint(PAL.steel, { rough: 0.26, metal: 0.85 });
  const tireMat = paint(PAL.tire, { rough: 0.78 });
  const soilMat = paint(PAL.soil, { rough: 0.9 });
  const pumpOrangeMat = paint(PAL.pumpkinOrange, { rough: 0.34, coat: 0.45 });
  const pumpGoldMat = paint(PAL.pumpkinGold, { rough: 0.34, coat: 0.45 });
  const pumpCreamMat = paint(PAL.pumpkinCream, { rough: 0.38, coat: 0.4 });
  const leafMat = paint(PAL.leaf, { rough: 0.32, coat: 0.65 });
  const pinkMat = paint(PAL.petalPink, { rough: 0.34, coat: 0.5 });
  const violetMat = paint(PAL.violet, { rough: 0.34, coat: 0.5 });
  const yellowMat = paint(PAL.beeYellow, { rough: 0.36, coat: 0.45 });
  const whiteMat = paint(PAL.white, { rough: 0.3, coat: 0.5 });
  const centerMat = paint(PAL.pollen, { rough: 0.65 });

  // Front wheel resting on y = 0 and reaching z = +18.0
  const wz = 14.2, wy = 3.8;
  const tirePts = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    tirePts.push([0, wy + Math.sin(a) * 3.05, wz + Math.cos(a) * 3.05]);
  }
  g.add(mesh(wire(tirePts, 0.75, 28, 12, true), tireMat));
  const hubRim = mesh(cyl(2.45, 2.45, 0.9, 20), yellowMat, 0, wy, wz);
  hubRim.rotation.z = Math.PI / 2;
  g.add(hubRim);
  const axle = mesh(cyl(0.45, 0.45, 6.2, 12), steelMat, 0, wy, wz);
  axle.rotation.z = Math.PI / 2;
  g.add(axle);

  // Chassis rails, front bumper, rear handles (ending at z = -18.0), and support legs (y = 0)
  for (const sx of [-1, 1]) {
    const railPts = [
      [sx * 2.55, wy, wz],
      [sx * 4.8, 5.2, 5.5],
      [sx * 6.3, 8.6, -7.8],
      [sx * 6.7, 10.2, -16.8],
    ];
    g.add(mesh(wire(railPts, 0.42, 22, 10), steelMat));

    // Chunky rubber grip ending at z = -18.0
    const grip = mesh(cyl(0.68, 0.68, 3.6, 14), tireMat, sx * 6.7, 10.2, -15.5);
    grip.rotation.x = Math.PI / 2;
    g.add(grip);
    g.add(mesh(ball(0.7, 12), tireMat, sx * 6.7, 10.2, -17.3));

    // Rear support leg touching y = 0
    const legPts = [[sx * 4.8, 5.4, -4.8], [sx * 5.6, 2.5, -6.2], [sx * 5.5, 0.32, -6.1], [sx * 5.1, 0.32, -4.2]];
    g.add(mesh(wire(legPts, 0.36, 16, 10), steelMat));
    g.add(mesh(cyl(0.62, 0.72, 0.64, 12), tireMat, sx * 5.5, 0.32, -6.1));
  }
  g.add(mesh(wire([[-5.5, 2.1, -6.1], [5.5, 2.1, -6.1]], 0.28, 8, 8), steelMat));

  // Tapered glossy red tray pan + rolled rim reaching x = +/-9.5 (19.0 wide)
  const panGeo = new THREE.BoxGeometry(1, 1, 1, 10, 4, 10);
  const pPos = panGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const nx = pPos.getX(i) * 2;
    const t = pPos.getY(i) + 0.5;
    const nz = pPos.getZ(i) * 2;
    const halfW = 5.4 + 3.7 * t;
    const zMin = -6.6 - 1.6 * t;
    const zMax = 6.2 + 5.8 * t;
    const z = (zMin + zMax) * 0.5 + nz * (zMax - zMin) * 0.5;
    const y = 4.95 + 5.85 * t + (nz > 0 ? 0.55 * nz * t : 0);
    pPos.setXYZ(i, nx * halfW, y, z);
  }
  panGeo.computeVertexNormals();
  g.add(mesh(panGeo, redMat));

  const rimPts = [
    [-9.1, 10.8, -8.2],
    [9.1, 10.8, -8.2],
    [9.1, 11.35, 12.0],
    [-9.1, 11.35, 12.0],
  ];
  g.add(mesh(wire(rimPts, 0.4, 24, 10, true), rimMat));

  // Dark soil mound inside the tray
  addEgg(g, 8.2, 1.85, 8.4, soilMat, 0, 10.3, 1.4, 18);

  // Ribbed pumpkins nestled in the soil
  const addPumpkin = (px, py, pz, r, h, pMat) => {
    const pGeo = new THREE.SphereGeometry(1, 20, 12);
    const pp = pGeo.attributes.position;
    for (let i = 0; i < pp.count; i++) {
      const vx = pp.getX(i), vy = pp.getY(i), vz = pp.getZ(i);
      const ang = Math.atan2(vz, vx);
      const rib = 1 + 0.11 * Math.cos(ang * 9);
      const flatTop = 1 - 0.14 * Math.pow(vy, 2);
      pp.setXYZ(i, vx * r * rib * flatTop, vy * h, vz * r * rib * flatTop);
    }
    pGeo.computeVertexNormals();
    g.add(mesh(pGeo, pMat, px, py, pz));
    const stemPts = [[px, py + h * 0.72, pz], [px + 0.25, py + h + 0.65, pz - 0.1], [px + 0.65, py + h + 1.05, pz + 0.2]];
    g.add(mesh(taperedWire(stemPts, (t) => 0.46 - 0.22 * t, 8, 8), leafMat));
  };

  addPumpkin(-1.9, 12.85, 1.6, 3.65, 2.75, pumpOrangeMat); // stem reaches y = 16.65
  addPumpkin(3.3, 12.5, 3.2, 2.85, 2.2, pumpGoldMat);
  addPumpkin(2.5, 12.1, -2.5, 2.35, 1.85, pumpCreamMat);

  // Cheerful flowers & glossy leaves tucked around pumpkins (top flower at y = 17.0)
  const flowerSpecs = [
    { pos: [-5.1, 15.0, -2.1], rot: [-0.3, 0.2, 0.35], mat: pinkMat, r: 2.35, stemBase: [-4.2, 11.2, -1.6] },
    { pos: [0.4, 15.45, -4.4], rot: [-0.4, 0, -0.1], mat: violetMat, r: 2.45, stemBase: [0.2, 11.2, -3.5] },
    { pos: [5.4, 14.8, -0.4], rot: [0.1, 0, -0.42], mat: whiteMat, r: 2.2, stemBase: [4.2, 11.2, -0.2] },
    { pos: [-4.8, 14.5, 4.9], rot: [0.45, 0, 0.35], mat: yellowMat, r: 2.15, stemBase: [-3.8, 11.2, 3.8] },
  ];
  for (const f of flowerSpecs) {
    g.add(mesh(wire([f.stemBase, f.pos], 0.28, 8, 8), leafMat));
    const fl = makeFlower(7, f.r, f.r * 0.44, f.mat, centerMat, 0.45);
    fl.position.set(...f.pos);
    fl.rotation.set(...f.rot);
    g.add(fl);
  }
  for (const [lx, ly, lz, ry, rx] of [[-5.6, 11.6, 1.8, -1.5, 0.22], [5.8, 11.7, 1.5, 1.4, 0.22], [0.2, 11.9, 6.8, 0.0, 0.28]]) {
    const lf = makeLeaf(4.6, 1.65, 1.0, 0.45, 0.26, leafMat);
    lf.position.set(lx, ly, lz);
    lf.rotation.set(rx, ry, 0);
    g.add(lf);
  }

  return g;
}

// ============================================================================
// 7. butterfly() — 25.0 wide, 29.0 high, 20.4 deep
// ============================================================================
export function butterfly() {
  const g = new THREE.Group();
  const stemMat = paint(PAL.leaf, { rough: 0.42, coat: 0.45 });
  const deepLeafMat = paint(PAL.leafDeep, { rough: 0.36, coat: 0.58 });
  const petalMat = paint(PAL.petalPink, { rough: 0.28, coat: 0.58 });
  const petalDeepMat = paint(PAL.petalDeep, { rough: 0.32, coat: 0.52 });
  const pollenMat = paint(PAL.pollen, { rough: 0.62 });
  const navyMat = paint(PAL.wingNavy, { rough: 0.34, coat: 0.5 });
  const orangeMat = paint(PAL.wingOrange, { rough: 0.28, coat: 0.6 });
  const aquaMat = paint(PAL.wingAqua, { rough: 0.26, coat: 0.65 });
  const whiteMat = paint(PAL.white, { rough: 0.22, coat: 0.65 });
  const bodyMat = paint(PAL.ink, { rough: 0.48, coat: 0.3 });

  // Root collar on y = 0 + gracefully arched flower stem
  g.add(mesh(cyl(1.6, 2.2, 1.4, 16), deepLeafMat, 0, 0.7, 0));
  const stemPts = [[0, 0.6, 0], [-1.0, 6.2, -0.5], [-0.4, 11.8, 0.1], [0, 16.5, 0.8]];
  g.add(mesh(taperedWire(stemPts, (t) => 1.15 - 0.2 * t, 22, 12), stemMat));

  // Two large glossy rain-wet leaves along lower stem
  const lf1 = makeLeaf(10.8, 3.1, 2.2, 0.9, 0.38, stemMat);
  lf1.position.set(-0.9, 4.6, -0.35);
  lf1.rotation.set(-0.35, -1.35, 0);
  g.add(lf1);
  const lf2 = makeLeaf(9.4, 2.7, 1.9, 0.8, 0.34, deepLeafMat);
  lf2.position.set(-0.5, 9.2, -0.1);
  lf2.rotation.set(-0.4, 1.38, 0);
  g.add(lf2);

  // Giant pink flower head tilted slightly toward +z
  const head = new THREE.Group();
  head.position.set(0, 16.6, 0.8);
  head.rotation.x = 0.36;
  const calyxPts = [[0, -1.6], [1.4, -1.6], [3.4, -0.7], [4.5, 0.3], [0, 0.3]];
  head.add(mesh(lathe(calyxPts, 16), deepLeafMat));

  const nPetals = 10;
  for (let i = 0; i < nPetals; i++) {
    const p = makePetal(8.8, 3.2, 0.38, 0.95, i % 2 === 0 ? petalMat : petalDeepMat);
    p.rotation.y = (i / nPetals) * Math.PI * 2;
    p.position.y = (i % 2) * 0.22;
    head.add(p);
  }
  addEgg(head, 3.5, 1.75, 3.5, pollenMat, 0, 0.85, 0, 18);
  g.add(head);

  // Giant butterfly perched on the flower center
  const bf = new THREE.Group();
  bf.position.set(0, 18.4, 0.8);
  bf.rotation.x = -0.22;

  // Segmented thorax, abdomen, head, eyes, and clubbed antennae
  addEgg(bf, 0.95, 0.95, 1.75, bodyMat, 0, 0.85, 0.2, 14);
  addEgg(bf, 0.72, 0.72, 3.2, bodyMat, 0, 0.6, -3.5, 14);
  addEgg(bf, 0.85, 0.82, 0.85, bodyMat, 0, 1.15, 2.25, 14);
  for (const sx of [-1, 1]) {
    addEgg(bf, 0.38, 0.42, 0.38, orangeMat, sx * 0.62, 1.25, 2.58, 12);
    const antPts = [[sx * 0.3, 1.65, 2.55], [sx * 1.4, 3.4, 4.1], [sx * 2.1, 4.6, 5.2]];
    bf.add(mesh(wire(antPts, 0.11, 12, 8), bodyMat));
    addEgg(bf, 0.26, 0.22, 0.36, bodyMat, sx * 2.1, 4.6, 5.2, 12);
    // Tucked legs gripping flower
    bf.add(mesh(wire([[sx * 0.6, 0.45, 0.8], [sx * 1.4, -0.35, 1.3]], 0.12, 6, 8), bodyMat));
    bf.add(mesh(wire([[sx * 0.65, 0.4, -0.4], [sx * 1.5, -0.45, -0.2]], 0.12, 6, 8), bodyMat));
  }

  // Sculpted layered forewings & hindwings spanning x = +/-12.5, y = 29.0
  const foreOutline = [
    [0, 0],
    [4.5, 4.2],
    [11.4, 6.2],
    [14.9, 3.8],
    [14.2, -0.2],
    [9.4, -2.5],
    [3.2, -1.8],
  ];
  const forePatchOutline = [
    [2.6, 1.2],
    [7.2, 4.0],
    [12.0, 3.2],
    [11.4, 0.4],
    [7.0, -1.2],
    [2.8, -0.6],
  ];
  const hindOutline = [
    [0, -1.6],
    [5.8, -1.5],
    [9.2, -4.4],
    [7.4, -8.4],
    [3.0, -8.8],
    [0.6, -5.2],
  ];
  const hindPatchOutline = [
    [1.6, -2.5],
    [5.5, -2.8],
    [6.9, -5.2],
    [5.2, -7.2],
    [2.2, -6.2],
  ];

  for (const sx of [-1, 1]) {
    const wg = new THREE.Group();
    wg.position.set(sx * 0.55, 1.05, 0.25);
    wg.rotation.z = sx * 0.64;

    // Forewing slab + raised orange & cream spots on both faces
    const fg = new THREE.Group();
    const fSlab = mesh(slab(foreOutline, 0.34, 0.1), navyMat, 0, 0, -0.17);
    if (sx < 0) fg.rotation.y = Math.PI;
    fg.add(fSlab);

    for (const faceZ of [-0.26, 0.26]) {
      const patch = mesh(slab(forePatchOutline, 0.12, 0.04), orangeMat, 0, 0, faceZ - 0.06);
      fg.add(patch);
      for (const [dx, dy, dr] of [[12.8, 3.4, 0.62], [13.2, 1.3, 0.56], [11.8, -0.5, 0.5]]) {
        const dot = mesh(cyl(dr, dr, 0.14, 12), whiteMat, dx, dy, faceZ);
        dot.rotation.x = Math.PI / 2;
        fg.add(dot);
      }
      const eyeSpot = mesh(cyl(1.15, 1.15, 0.14, 14), aquaMat, 9.2, 2.2, faceZ + (faceZ > 0 ? 0.06 : -0.06));
      eyeSpot.rotation.x = Math.PI / 2;
      fg.add(eyeSpot);
    }

    // Hindwing slab + aqua & cream accents
    const hSlab = mesh(slab(hindOutline, 0.3, 0.08), navyMat, 0, 0, -0.15);
    fg.add(hSlab);
    for (const faceZ of [-0.24, 0.24]) {
      fg.add(mesh(slab(hindPatchOutline, 0.12, 0.04), aquaMat, 0, 0, faceZ - 0.06));
      const hDot = mesh(cyl(0.62, 0.62, 0.14, 12), whiteMat, 6.2, -5.8, faceZ + (faceZ > 0 ? 0.06 : -0.06));
      hDot.rotation.x = Math.PI / 2;
      fg.add(hDot);
    }

    // Rotate wings upright into dihedral butterfly pose (local +y -> +z forward)
    const wingTilt = new THREE.Group();
    wingTilt.rotation.x = Math.PI / 2;
    wingTilt.add(fg);
    wg.add(wingTilt);
    bf.add(wg);
  }
  g.add(bf);

  return g;
}

// ============================================================================
// 8. toadHouse() — 24.0 wide, 30.0 high, 24.0 deep
// ============================================================================
export function toadHouse() {
  const g = new THREE.Group();
  const capMat = paint(PAL.capRed, { rough: 0.18, coat: 0.88 });
  const stemMat = paint(PAL.mushroomStem, { rough: 0.62 });
  const gillMat = paint(PAL.creamWall, { rough: 0.68 });
  const spotMat = paint(PAL.white, { rough: 0.3, coat: 0.55 });
  const doorMat = paint(PAL.doorWood, { rough: 0.66 });
  const darkWoodMat = paint(PAL.woodDark, { rough: 0.72 });
  const shutterMat = paint(PAL.shutterGreen, { rough: 0.42, coat: 0.35 });
  const glowMat = paint(PAL.windowGlow, { rough: 0.2, glow: 2.5 });
  const mossMat = paint(PAL.moss, { rough: 0.76 });
  const stoneMat = paint(PAL.stone, { rough: 0.8 });
  const ironMat = paint(PAL.iron, { rough: 0.35, metal: 0.85 });
  const brassMat = paint(PAL.brass, { rough: 0.24, metal: 0.9 });

  // Mossy turf collar at y = 0 + stepping stones leading to front door
  const collarPts = [[0, 0], [9.6, 0], [9.1, 0.55], [7.2, 1.05], [0, 1.05]];
  g.add(mesh(lathe(collarPts, 24), mossMat));
  for (const [sx, sz, sr] of [[0, 8.2, 2.6], [-1.3, 10.2, 1.3], [1.4, 10.6, 1.15]]) {
    const st = mesh(cyl(sr, sr * 1.08, 0.62, 14), stoneMat, sx, 0.31, sz);
    st.scale.set(1.15, 1, 0.78);
    g.add(st);
  }

  // Plump cream mushroom stalk cottage walls (y = 0.4 to 18.2)
  const stalkPts = [
    [0, 0.4],
    [8.2, 0.4],
    [7.8, 3.6],
    [7.25, 8.8],
    [7.35, 13.6],
    [7.85, 17.6],
    [0, 17.6],
  ];
  g.add(mesh(lathe(stalkPts, 24), stemMat));

  // Radial mushroom gills underneath the overhanging cap
  g.add(mesh(cyl(11.3, 7.6, 0.95, 24), gillMat, 0, 17.2, 0));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rib = mesh(box(0.28, 0.65, 4.1, 0.06), stemMat, Math.sin(a) * 9.3, 16.95, Math.cos(a) * 9.3);
    rib.rotation.y = a;
    g.add(rib);
  }

  // Giant glossy red mushroom cap (24.0 wide, peak y = 30.0)
  const capPts = [
    [0, 17.2],
    [11.4, 16.8],
    [12.0, 17.65],
    [11.65, 20.1],
    [10.1, 23.2],
    [7.3, 26.4],
    [4.0, 28.8],
    [1.6, 29.85],
    [0, 30.0],
  ];
  g.add(mesh(lathe(capPts, 28), capMat));

  // Raised cream toadstool spots hugging the exact red dome surface
  const capRadiusAt = (y) => {
    for (let i = 2; i < capPts.length - 1; i++) {
      const [r0, y0] = capPts[i];
      const [r1, y1] = capPts[i + 1];
      if (y >= y0 && y <= y1) {
        const u = (y - y0) / (y1 - y0);
        return r0 + (r1 - r0) * u;
      }
    }
    return 0;
  };
  const spotSpecs = [
    [0.3, 29.2, 1.35],
    [2.3, 27.5, 1.55],
    [-0.9, 27.2, 1.6],
    [0.8, 23.0, 1.85],
    [2.4, 22.8, 1.75],
    [-1.4, 22.6, 1.7],
    [-2.5, 22.8, 1.8],
    [-1.6, 26.6, 1.55],
    [0.15, 19.7, 1.6],
    [3.0, 19.8, 1.5],
    [1.1, 19.6, 1.45],
    [2.05, 19.6, 1.45],
  ];
  for (const [ang, sy, sr] of spotSpecs) {
    const cr = capRadiusAt(sy) + 0.04;
    const sx = Math.cos(ang) * cr;
    const sz = Math.sin(ang) * cr;
    const dir = new THREE.Vector3(sx, sy - 17.4, sz).normalize();
    const sp = mesh(ball(sr, 12), spotMat, sx, sy, sz);
    sp.scale.set(1, 0.36, 1);
    sp.quaternion.setFromUnitVectors(UP, dir);
    g.add(sp);
  }

  // Arched wooden front door (+z) with stone arch, planks, brass knob & glowing porthole
  const doorOutline = [
    [-2.1, 0],
    [2.1, 0],
    [2.1, 4.8],
    [1.65, 6.2],
    [0.7, 7.0],
    [0, 7.2],
    [-0.7, 7.0],
    [-1.65, 6.2],
    [-2.1, 4.8],
  ];
  g.add(mesh(slab(doorOutline, 0.85, 0.1), doorMat, 0, 0.75, 7.0));
  const archPts = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    archPts.push([Math.cos(a) * 2.45, 5.5 + Math.sin(a) * 2.65, 7.52]);
  }
  g.add(mesh(wire(archPts, 0.44, 16, 10), stoneMat));
  g.add(mesh(box(0.55, 4.9, 0.7, 0.1), stoneMat, -2.4, 3.2, 7.42));
  g.add(mesh(box(0.55, 4.9, 0.7, 0.1), stoneMat, 2.4, 3.2, 7.42));
  for (const px of [-1.05, 0, 1.05]) {
    g.add(mesh(box(0.16, 6.1 - Math.abs(px) * 0.4, 0.2, 0.04), darkWoodMat, px, 4.0, 7.88));
  }
  g.add(mesh(box(1.8, 0.34, 0.24, 0.06), ironMat, -1.15, 5.2, 7.92));
  g.add(mesh(box(1.8, 0.34, 0.24, 0.06), ironMat, -1.15, 2.4, 7.92));
  g.add(mesh(ball(0.36, 12), brassMat, 1.35, 3.9, 8.1));
  const doorGlow = mesh(cyl(0.62, 0.62, 0.24, 14), glowMat, 0, 6.0, 7.9);
  doorGlow.rotation.x = Math.PI / 2;
  g.add(doorGlow);

  // Glowing cottage windows around stalk & dormer window in the red cap
  for (const sx of [-1, 1]) {
    const win = makeWindow(2.3, 2.5, darkWoodMat, glowMat, shutterMat);
    win.position.set(sx * 5.65, 11.4, 4.75);
    win.rotation.y = sx * 0.85;
    g.add(win);
  }
  const backWin = makeWindow(2.4, 2.5, darkWoodMat, glowMat, shutterMat);
  backWin.position.set(0, 11.4, -7.25);
  backWin.rotation.y = Math.PI;
  g.add(backWin);

  // Cute dormer window with mini red mushroom hood peeking out of cap (+z)
  const dormerWin = makeWindow(2.1, 2.1, darkWoodMat, glowMat);
  dormerWin.position.set(0, 21.8, 10.95);
  g.add(dormerWin);
  g.add(mesh(box(2.8, 2.6, 2.4, 0.14), stemMat, 0, 21.8, 9.75));
  g.add(mesh(lathe([[0, 0], [2.05, -0.2], [2.15, 0.2], [1.4, 1.1], [0, 1.45]], 14), capMat, 0, 23.2, 9.75));

  // Cozy chimney on left-back slope + two tiny baby mushrooms near base
  g.add(mesh(cyl(1.1, 1.35, 4.5, 14), stoneMat, -5.2, 26.2, -3.5));
  g.add(mesh(cyl(1.45, 1.25, 0.65, 14), darkWoodMat, -5.2, 28.5, -3.5));

  const baby1 = makeMushroom(1.45, 2.6, capMat, stemMat, spotMat);
  baby1.position.set(-7.6, 0, 5.4);
  g.add(baby1);
  const baby2 = makeMushroom(1.15, 2.0, capMat, stemMat, spotMat);
  baby2.position.set(7.4, 0, 5.2);
  g.add(baby2);

  return g;
}
