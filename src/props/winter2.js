// Giant Christmas table and sugar-snow props, made in code.
import * as THREE from 'three/webgpu';
import { box, cyl, lathe, mesh, paint, roundedRectOutline, slab, starOutline, taper, wire } from '../shapes.js';

const ball = (r, n = 14) => new THREE.SphereGeometry(r, n, Math.max(6, n >> 1));
const torus = (R, r, segs = 12, sides = 24) => new THREE.TorusGeometry(R, r, segs, sides);

// Harmonious saturated Christmas & sugar-snow palette
const PAL = {
  red: '#d62828',
  darkRed: '#9e191e',
  berry: '#b8255f',
  green: '#1e7a3a',
  pineA: '#1c6333',
  pineB: '#25793e',
  pineC: '#2f8f48',
  blue: '#1f5ea8',
  ice: '#9cd8f4',
  iceGlow: '#e8f7ff',
  snow: '#f8fbff',
  cream: '#f5ebd6',
  gold: '#f0b832',
  brass: '#d99b26',
  walnut: '#59331d',
  cocoa: '#4a2514',
  cookie: '#c98842',
  chocolate: '#361c11',
  caramel: '#b8763e',
  reindeer: '#8f522d',
  hoof: '#332219',
  antler: '#d9b589',
  peach: '#f2c19b',
  charcoal: '#222831',
  slate: '#475973',
  orange: '#f27d16',
  pink: '#e85d92',
  yellow: '#f5c638',
  windowGlow: '#ffcf66',
};

/**
 * Build a wrapped gift box with non-coplanar crossing ribbons and a sculpted bow.
 * Foot sits at y = 0, centered on x = z = 0.
 */
function makePresent({ w, h, d, bodyColor, ribbonColor, hasLid = true, topBow = true, bowPos = null, bowScale = 1 }) {
  const g = new THREE.Group();
  const bodyMat = paint(bodyColor, { rough: 0.45, coat: 0.25 });
  const ribMat = paint(ribbonColor, { rough: 0.24, metal: 0.35, coat: 0.7 });

  const lidH = hasLid ? Math.min(2.1, h * 0.2) : 0;
  const bodyH = hasLid ? h - lidH * 0.35 : h;
  g.add(mesh(box(w, bodyH, d, 0.24), bodyMat, 0, bodyH * 0.5, 0));

  if (hasLid) {
    g.add(mesh(box(w + 0.55, lidH, d + 0.55, 0.18), bodyMat, 0, h - lidH * 0.5, 0));
  }

  const ribW = Math.max(1.1, Math.min(w, d) * 0.16);
  const wrapW = hasLid ? w + 0.68 : w + 0.18;
  const wrapD = hasLid ? d + 0.68 : d + 0.18;
  g.add(mesh(box(wrapW, h + 0.16, ribW, 0.06), ribMat, 0, h * 0.5, 0));
  g.add(mesh(box(ribW, h + 0.24, wrapD + 0.08, 0.06), ribMat, 0, h * 0.5, 0));

  if (topBow || bowPos) {
    const [bx, by, bz] = bowPos || [0, h + 0.12, 0];
    const s = bowScale;
    g.add(mesh(ball(0.62 * s, 12), ribMat, bx, by + 0.48 * s, bz));

    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const loopPts = [
        [0, 0.35 * s, 0],
        [Math.cos(a) * 1.15 * s, 1.65 * s, Math.sin(a) * 1.15 * s],
        [Math.cos(a) * 2.05 * s, 1.15 * s, Math.sin(a) * 2.05 * s],
        [Math.cos(a) * 1.35 * s, 0.18 * s, Math.sin(a) * 1.35 * s],
        [0, 0.22 * s, 0],
      ];
      g.add(mesh(wire(loopPts, 0.26 * s, 18, 12, false), ribMat, bx, by, bz));
    }

    for (const side of [-1, 1]) {
      const tailPts = [
        [0, 0.28 * s, 0],
        [side * 1.35 * s, 0.26 * s, 0.9 * s],
        [side * 2.4 * s, 0.1 * s, 1.75 * s],
      ];
      g.add(mesh(wire(tailPts, 0.22 * s, 12, 12, false), ribMat, bx, by, bz));
      g.add(mesh(ball(0.22 * s, 12), ribMat, bx + side * 2.4 * s, by + 0.1 * s, bz + 1.75 * s));
    }
  }
  return g;
}

/**
 * Build a miniature snow-dusted fir tree with foot at y = 0.
 */
function makeMiniTree(scale, treeColor) {
  const g = new THREE.Group();
  const trunkMat = paint(PAL.walnut, { rough: 0.78 });
  const leafMat = paint(treeColor, { rough: 0.65 });
  const snowMat = paint(PAL.snow, { rough: 0.8 });

  g.add(mesh(cyl(0.22 * scale, 0.32 * scale, 1.2 * scale, 12), trunkMat, 0, 0.6 * scale, 0));

  const tiers = [
    { y: 1.85, r: 1.65, h: 2.1 },
    { y: 3.15, r: 1.28, h: 1.85 },
    { y: 4.35, r: 0.88, h: 1.6 },
  ];
  for (const t of tiers) {
    g.add(mesh(cyl(0.08 * scale, t.r * scale, t.h * scale, 12), leafMat, 0, t.y * scale, 0));
    g.add(mesh(cyl(0.06 * scale, t.r * 0.72 * scale, t.h * 0.56 * scale, 12), snowMat, 0, (t.y + t.h * 0.24) * scale, 0));
  }
  return g;
}

/**
 * Build a festive penguin with webbed feet, scarf, and hat; foot at y = 0.
 */
function makePenguin({ scale, bodyColor, scarfColor, hatType, hatColor, hatTrim }) {
  const g = new THREE.Group();
  const darkMat = paint(bodyColor, { rough: 0.32, coat: 0.55 });
  const whiteMat = paint(PAL.snow, { rough: 0.65 });
  const beakMat = paint(PAL.orange, { rough: 0.35, coat: 0.4 });
  const eyeMat = paint(PAL.charcoal, { rough: 0.15, coat: 0.9 });
  const scarfMat = paint(scarfColor, { rough: 0.78 });
  const hatMat = paint(hatColor, { rough: 0.55, coat: hatType === 'tophat' ? 0.5 : 0.1 });
  const trimMat = paint(hatTrim, { rough: 0.45, coat: 0.25 });

  // Webbed orange feet at y = 0
  for (const sx of [-1, 1]) {
    const foot = mesh(taper(box(1.45 * scale, 0.52 * scale, 2.2 * scale, 0.18 * scale), 0.72, 0.88), beakMat, sx * 1.35 * scale, 0.26 * scale, 0.85 * scale);
    foot.rotation.y = sx * 0.18;
    g.add(foot);
  }

  // Plump pear-shaped body
  const bodyProfile = [
    [0, 0.35],
    [2.1, 0.45],
    [3.3, 2.1],
    [3.45, 4.4],
    [2.9, 6.8],
    [2.45, 8.6],
    [2.3, 10.1],
    [1.6, 11.1],
    [0, 11.45],
  ].map(([r, y]) => [r * scale, y * scale]);
  g.add(mesh(lathe(bodyProfile, 22), darkMat));

  // Crisp white belly & face bib
  const belly = mesh(ball(2.9 * scale, 16), whiteMat, 0, 4.4 * scale, 1.05 * scale);
  belly.scale.set(0.92, 1.32, 0.82);
  g.add(belly);

  const facePatch = mesh(ball(1.85 * scale, 14), whiteMat, 0, 9.4 * scale, 0.95 * scale);
  facePatch.scale.set(0.98, 0.92, 0.84);
  g.add(facePatch);

  // Flippers
  for (const sx of [-1, 1]) {
    const wing = mesh(taper(box(1.0 * scale, 4.5 * scale, 1.75 * scale, 0.34 * scale), 0.65, 0.75), darkMat, sx * 3.35 * scale, 5.55 * scale, 0.1 * scale);
    wing.rotation.z = sx * 0.28;
    wing.rotation.y = -sx * 0.15;
    g.add(wing);
  }

  // Beak & eyes facing +z
  const beak = mesh(cyl(0.08 * scale, 0.72 * scale, 1.85 * scale, 12), beakMat, 0, 9.15 * scale, 2.95 * scale);
  beak.rotation.x = Math.PI * 0.52;
  g.add(beak);

  for (const sx of [-1, 1]) {
    g.add(mesh(ball(0.32 * scale, 12), eyeMat, sx * 0.92 * scale, 9.95 * scale, 2.28 * scale));
    g.add(mesh(ball(0.11 * scale, 12), whiteMat, sx * 0.98 * scale, 10.05 * scale, 2.55 * scale));
  }

  // Cozy neck scarf & front tails
  const collar = mesh(torus(2.38 * scale, 0.54 * scale, 12, 20), scarfMat, 0, 7.8 * scale, 0.15 * scale);
  collar.rotation.x = Math.PI / 2;
  g.add(collar);

  const tailA = mesh(box(1.05 * scale, 2.8 * scale, 0.48 * scale, 0.16 * scale), scarfMat, -0.75 * scale, 6.2 * scale, 2.58 * scale);
  tailA.rotation.z = -0.14;
  g.add(tailA);

  const tailB = mesh(box(0.95 * scale, 2.2 * scale, 0.48 * scale, 0.16 * scale), trimMat, 0.65 * scale, 6.5 * scale, 2.66 * scale);
  tailB.rotation.z = 0.18;
  g.add(tailB);

  // Hat options resting cleanly on crown (y ~ 11.0 * scale)
  const crownY = 10.95 * scale;
  if (hatType === 'tophat') {
    g.add(mesh(cyl(2.65 * scale, 2.65 * scale, 0.34 * scale, 20), hatMat, 0, crownY + 0.15 * scale, 0));
    g.add(mesh(cyl(1.92 * scale, 1.85 * scale, 0.68 * scale, 20), trimMat, 0, crownY + 0.65 * scale, 0));
    g.add(mesh(cyl(2.08 * scale, 1.85 * scale, 2.75 * scale, 20), hatMat, 0, crownY + 2.35 * scale, 0));
  } else if (hatType === 'beanie') {
    const cuff = mesh(torus(1.95 * scale, 0.52 * scale, 12, 20), trimMat, 0, crownY + 0.25 * scale, 0);
    cuff.rotation.x = Math.PI / 2;
    g.add(cuff);
    const dome = mesh(ball(1.95 * scale, 16), hatMat, 0, crownY + 0.45 * scale, 0);
    dome.scale.set(1, 1.12, 1);
    g.add(dome);
    g.add(mesh(ball(0.78 * scale, 12), whiteMat, 0, crownY + 2.95 * scale, 0));
  } else {
    const cuff = mesh(torus(2.05 * scale, 0.55 * scale, 12, 20), whiteMat, 0, crownY + 0.25 * scale, 0);
    cuff.rotation.x = Math.PI / 2;
    g.add(cuff);
    const cone = mesh(cyl(0.25 * scale, 2.0 * scale, 3.2 * scale, 16), hatMat, 0, crownY + 1.95 * scale, -0.25 * scale);
    cone.rotation.x = -0.18;
    g.add(cone);
    g.add(mesh(ball(0.75 * scale, 12), whiteMat, 0, crownY + 3.65 * scale, -0.58 * scale));
  }
  return g;
}

// Glass snow globe with tiny cottage and pine trees inside, wooden base with gold plate: 23 wide, 28 high, 23 deep.
export function snowGlobe() {
  const g = new THREE.Group();
  const woodMat = paint(PAL.walnut, { rough: 0.35, coat: 0.65 });
  const goldMat = paint(PAL.gold, { rough: 0.24, metal: 0.9 });
  const darkGoldMat = paint(PAL.brass, { rough: 0.42, metal: 0.85 });
  const snowMat = paint(PAL.snow, { rough: 0.82 });
  const wallMat = paint(PAL.cream, { rough: 0.68 });
  const roofMat = paint(PAL.red, { rough: 0.42, coat: 0.3 });
  const timberMat = paint(PAL.walnut, { rough: 0.72 });
  const glowMat = paint(PAL.windowGlow, { rough: 0.2, glow: 1.5 });
  const glassMat = paint(PAL.iceGlow, { rough: 0.06, coat: 1.0, glow: 0.25 });

  // Turned wooden pedestal (radius 11.5 -> 23 wide & deep, y = 0..7.2)
  const baseProfile = [
    [0, 0],
    [11.5, 0],
    [11.5, 0.9],
    [10.9, 1.45],
    [10.2, 1.9],
    [9.45, 3.1],
    [9.2, 4.7],
    [9.85, 5.85],
    [10.3, 6.45],
    [10.0, 7.2],
    [0, 7.2],
  ];
  g.add(mesh(lathe(baseProfile, 28), woodMat));

  // Gold collar ring around base rim
  const collar = mesh(torus(10.12, 0.26, 12, 28), goldMat, 0, 6.82, 0);
  collar.rotation.x = Math.PI / 2;
  g.add(collar);

  // Gold plaque on +z face of base
  g.add(mesh(box(7.6, 2.9, 0.7, 0.14), darkGoldMat, 0, 3.65, 9.35));
  g.add(mesh(box(6.7, 2.15, 0.32, 0.08), goldMat, 0, 3.65, 9.72));
  g.add(mesh(box(4.3, 0.22, 0.14, 0.04), darkGoldMat, 0, 3.92, 9.9));
  g.add(mesh(box(2.9, 0.18, 0.14, 0.04), darkGoldMat, 0, 3.38, 9.9));
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      g.add(mesh(ball(0.18, 12), darkGoldMat, sx * 2.95, 3.65 + sy * 0.75, 9.9));
    }
  }

  // Snow bed inside the globe
  const snowProfile = [
    [0, 7.0],
    [9.45, 7.0],
    [9.35, 7.55],
    [7.2, 8.15],
    [3.5, 8.4],
    [0, 8.4],
  ];
  g.add(mesh(lathe(snowProfile, 24), snowMat));

  // Tiny cottage facing +z inside the globe
  const cx = -1.25;
  const cz = -0.8;
  g.add(mesh(box(5.0, 3.7, 4.4, 0.14), wallMat, cx, 9.95, cz));
  g.add(mesh(box(5.18, 0.42, 4.58, 0.06), timberMat, cx, 8.45, cz));
  g.add(mesh(taper(box(5.0, 2.45, 4.4, 0.06), 0.04, 1.0), wallMat, cx, 13.0, cz));

  for (const sx of [-1, 1]) {
    const slope = mesh(box(3.45, 0.36, 4.95, 0.08), roofMat, cx + sx * 1.4, 12.95, cz);
    slope.rotation.z = -sx * 0.74;
    g.add(slope);

    const snowRoof = mesh(box(3.2, 0.32, 4.75, 0.12), snowMat, cx + sx * 1.54, 13.18, cz);
    snowRoof.rotation.z = -sx * 0.74;
    g.add(snowRoof);
  }
  g.add(mesh(box(0.75, 0.42, 4.85, 0.18), snowMat, cx, 14.32, cz));

  // Chimney with snow cap
  g.add(mesh(box(0.95, 2.4, 0.95, 0.08), roofMat, cx + 1.45, 14.1, cz - 0.9));
  g.add(mesh(box(1.16, 0.32, 1.16, 0.12), snowMat, cx + 1.45, 15.32, cz - 0.9));

  // Door & warm glowing windows
  g.add(mesh(box(1.1, 2.05, 0.25, 0.08), roofMat, cx + 0.95, 9.45, cz + 2.24));
  g.add(mesh(ball(0.12, 12), goldMat, cx + 1.32, 9.45, cz + 2.4));
  g.add(mesh(box(1.2, 1.15, 0.22, 0.06), glowMat, cx - 1.15, 10.15, cz + 2.22));
  g.add(mesh(box(1.1, 1.1, 0.22, 0.06), glowMat, cx - 0.1, 12.55, cz + 2.22));
  for (const sx of [-1, 1]) {
    g.add(mesh(box(0.22, 1.25, 1.35, 0.06), glowMat, cx + sx * 2.52, 10.15, cz));
  }

  // Miniature fir trees around the cottage
  const treeSpecs = [
    { x: 4.35, z: -1.8, s: 1.45, c: PAL.pineA },
    { x: 4.75, z: 2.35, s: 1.12, c: PAL.pineB },
    { x: -5.35, z: 1.75, s: 1.3, c: PAL.pineC },
    { x: -4.45, z: -4.1, s: 1.18, c: PAL.pineA },
  ];
  for (const ts of treeSpecs) {
    const t = makeMiniTree(ts.s, ts.c);
    t.position.set(ts.x, 7.95, ts.z);
    g.add(t);
  }

  // Tiny snowman in the front yard
  g.add(mesh(ball(0.95, 12), snowMat, 1.85, 8.85, 3.65));
  g.add(mesh(ball(0.68, 12), snowMat, 1.85, 10.05, 3.65));
  const scarf = mesh(torus(0.58, 0.14, 12, 16), roofMat, 1.85, 9.52, 3.65);
  scarf.rotation.x = Math.PI / 2;
  g.add(scarf);
  const carrot = mesh(cyl(0.03, 0.16, 0.55, 12), paint(PAL.orange, { rough: 0.4 }), 1.85, 10.08, 4.45);
  carrot.rotation.x = Math.PI / 2;
  g.add(carrot);
  g.add(mesh(cyl(0.45, 0.45, 0.65, 12), paint(PAL.charcoal, { rough: 0.4 }), 1.85, 10.95, 3.65));
  g.add(mesh(cyl(0.68, 0.68, 0.12, 12), paint(PAL.charcoal, { rough: 0.4 }), 1.85, 10.65, 3.65));

  // Glass globe representation: thin silhouette ring + base glass collar + curved specular highlights (no transparency)
  const globeCenterY = 17.05;
  const globeR = 10.68;
  g.add(mesh(torus(globeR, 0.27, 12, 32), glassMat, 0, globeCenterY, 0));

  const baseGlassRing = mesh(torus(9.9, 0.22, 12, 28), glassMat, 0, 7.22, 0);
  baseGlassRing.rotation.x = Math.PI / 2;
  g.add(baseGlassRing);

  // Two glossy curved highlight arcs hugging the front-left glass shell, anchored at the top/rim
  const arcA = [];
  for (let i = 0; i <= 10; i++) {
    const phi = 0.2 + (i / 10) * 1.15;
    const theta = -0.62;
    arcA.push([
      globeR * Math.sin(phi) * Math.sin(theta),
      globeCenterY + globeR * Math.cos(phi),
      globeR * Math.sin(phi) * Math.cos(theta),
    ]);
  }
  g.add(mesh(wire(arcA, 0.24, 18, 12, false), glassMat));
  g.add(mesh(ball(0.24, 12), glassMat, ...arcA[0]));
  g.add(mesh(ball(0.24, 12), glassMat, ...arcA[arcA.length - 1]));

  const arcB = [];
  for (let i = 0; i <= 6; i++) {
    const phi = 0.42 + (i / 6) * 0.48;
    const theta = -0.95;
    arcB.push([
      globeR * Math.sin(phi) * Math.sin(theta),
      globeCenterY + globeR * Math.cos(phi),
      globeR * Math.sin(phi) * Math.cos(theta),
    ]);
  }
  g.add(mesh(wire(arcB, 0.18, 12, 12, false), glassMat));
  g.add(mesh(ball(0.18, 12), glassMat, ...arcB[0]));
  g.add(mesh(ball(0.18, 12), glassMat, ...arcB[arcB.length - 1]));

  return g;
}

// Five wrapped presents with ribbons and bows: 32 wide, 26 high, 22 deep.
export function giftPile() {
  const g = new THREE.Group();

  // Box A (large crimson base, left): [-16.0, +0.2] in X, [-10.4, +3.2] in Z, [0, 10.8] in Y
  const boxA = makePresent({
    w: 15.2, h: 10.8, d: 12.0,
    bodyColor: PAL.red, ribbonColor: PAL.gold,
    hasLid: true, topBow: false, bowPos: [4.2, 10.88, 3.2], bowScale: 0.9,
  });
  boxA.position.set(-8.0, 0, -3.6);
  boxA.rotation.y = 0.12;
  g.add(boxA);

  // Box B (tall emerald base, right): [+1.7, +15.7] in X, [-10.3, +2.7] in Z, [0, 13.4] in Y
  const boxB = makePresent({
    w: 12.2, h: 13.4, d: 11.4,
    bodyColor: PAL.green, ribbonColor: PAL.red,
    hasLid: true, topBow: false, bowPos: [-3.4, 13.48, 3.2], bowScale: 0.88,
  });
  boxB.position.set(8.6, 0, -3.8);
  boxB.rotation.y = -0.15;
  g.add(boxB);

  // Box C (royal blue low present, front): [-6.0, +8.0] in X, [+3.4, +11.0] in Z, [0, 6.8] in Y
  const boxC = makePresent({
    w: 13.4, h: 6.8, d: 7.2,
    bodyColor: PAL.blue, ribbonColor: PAL.snow,
    hasLid: false, topBow: true, bowScale: 1.05,
  });
  boxC.position.set(1.0, 0, 7.2);
  boxC.rotation.y = 0.04;
  g.add(boxC);

  // Box D (warm cream-gold present stacked cleanly on Box A's back-left area, y = 10.8..21.2)
  const boxD = makePresent({
    w: 8.8, h: 7.8, d: 8.2,
    bodyColor: PAL.cream, ribbonColor: PAL.berry,
    hasLid: true, topBow: true, bowScale: 1.1,
  });
  boxD.position.set(-9.4, 10.8, -4.4);
  boxD.rotation.y = -0.22;
  g.add(boxD);

  // Box E (berry-magenta present stacked cleanly on Box B, reaching y = 26.0 with tall gold bow)
  const boxE = makePresent({
    w: 8.6, h: 10.4, d: 8.2,
    bodyColor: PAL.berry, ribbonColor: PAL.gold,
    hasLid: false, topBow: true, bowScale: 1.28,
  });
  boxE.position.set(8.5, 13.4, -3.9);
  boxE.rotation.y = 0.24;
  g.add(boxE);

  return g;
}

// Toy nutcracker soldier with scepter and shako hat: 13 wide, 40 high, 11 deep.
export function nutcracker() {
  const g = new THREE.Group();
  const redMat = paint(PAL.red, { rough: 0.32, coat: 0.65 });
  const blackMat = paint(PAL.charcoal, { rough: 0.22, coat: 0.85 });
  const goldMat = paint(PAL.gold, { rough: 0.25, metal: 0.9 });
  const whiteMat = paint(PAL.snow, { rough: 0.65 });
  const creamMat = paint(PAL.cream, { rough: 0.62 });
  const skinMat = paint(PAL.peach, { rough: 0.45, coat: 0.35 });
  const cheekMat = paint(PAL.pink, { rough: 0.5, coat: 0.25 });
  const staffMat = paint(PAL.walnut, { rough: 0.45, coat: 0.4 });

  // Stepped wooden plinth (y = 0..2.4)
  g.add(mesh(cyl(6.2, 6.45, 1.35, 24), redMat, 0, 0.675, 0));
  g.add(mesh(cyl(5.85, 6.05, 0.48, 24), goldMat, 0, 1.59, 0));
  g.add(mesh(cyl(5.65, 5.75, 0.6, 24), redMat, 0, 2.13, 0));

  // Boots & white trousers (y = 2.4..14.6)
  for (const sx of [-1, 1]) {
    g.add(mesh(cyl(1.42, 1.52, 6.3, 16), blackMat, sx * 2.0, 5.55, 0));
    const toe = mesh(ball(1.48, 14), blackMat, sx * 2.0, 3.35, 0.95);
    toe.scale.set(0.95, 0.72, 1.32);
    g.add(toe);
    g.add(mesh(cyl(1.62, 1.52, 0.85, 16), goldMat, sx * 2.0, 8.65, 0));
    g.add(mesh(cyl(1.36, 1.36, 5.6, 16), creamMat, sx * 2.0, 11.8, 0));
  }

  // Coat skirt, belt & tapered scarlet torso (y = 14.0..24.6)
  g.add(mesh(taper(box(7.8, 3.2, 5.8, 0.24), 0.86, 0.86), redMat, 0, 15.6, 0));
  g.add(mesh(box(7.1, 1.25, 5.2, 0.14), blackMat, 0, 17.15, 0));
  g.add(mesh(box(1.95, 1.55, 0.46, 0.08), goldMat, 0, 17.15, 2.55));
  g.add(mesh(taper(box(7.0, 7.2, 5.0, 0.36), 1.15, 1.08), redMat, 0, 21.0, 0));

  // Gold chest frogs & buttons
  const chestRows = [
    { y: 19.3, z: 2.56, w: 4.4 },
    { y: 21.0, z: 2.64, w: 4.8 },
    { y: 22.7, z: 2.72, w: 5.2 },
  ];
  for (const row of chestRows) {
    g.add(mesh(box(row.w, 0.32, 0.3, 0.08), goldMat, 0, row.y, row.z));
    for (const sx of [-1, 1]) {
      g.add(mesh(ball(0.28, 12), goldMat, sx * (row.w * 0.5), row.y, row.z + 0.08));
    }
  }

  // Shoulder epaulets
  for (const sx of [-1, 1]) {
    g.add(mesh(box(2.25, 0.72, 2.65, 0.2), goldMat, sx * 4.55, 24.3, 0));
    for (let k = -1; k <= 1; k++) {
      g.add(mesh(cyl(0.18, 0.18, 0.92, 12), goldMat, sx * 5.48, 23.62, k * 0.65));
    }
  }

  // Arms, cuffs, gloved hands & golden scepter (total width = 13.0)
  for (const sx of [-1, 1]) {
    g.add(mesh(cyl(1.12, 1.28, 7.4, 14), redMat, sx * 4.85, 20.1, 0.2));
    g.add(mesh(cyl(1.34, 1.34, 0.9, 14), goldMat, sx * 4.85, 16.5, 0.2));
    g.add(mesh(ball(1.12, 14), whiteMat, sx * 4.85, 15.2, 0.38));
  }
  g.add(mesh(cyl(0.3, 0.3, 22.0, 12), staffMat, 5.55, 13.4, 1.0));
  g.add(mesh(cyl(0.55, 0.45, 0.85, 12), goldMat, 5.55, 2.8, 1.0));
  g.add(mesh(ball(0.95, 14), goldMat, 5.55, 24.95, 1.0));

  // White collar & wooden head (y = 24.5..32.4)
  g.add(mesh(cyl(2.65, 3.05, 0.9, 18), whiteMat, 0, 24.95, 0));
  g.add(mesh(cyl(2.85, 2.85, 6.8, 22), skinMat, 0, 28.65, 0));
  g.add(mesh(ball(2.85, 20), skinMat, 0, 31.8, 0));

  // Nutcracker jaw, teeth, beard, mustache, nose & eyes
  g.add(mesh(box(2.8, 2.05, 1.45, 0.14), skinMat, 0, 26.2, 2.42));
  g.add(mesh(box(2.1, 0.62, 0.38, 0.06), whiteMat, 0, 26.92, 3.02));
  g.add(mesh(taper(box(2.55, 3.2, 0.88, 0.22), 1.12, 1.0), whiteMat, 0, 23.85, 2.68));

  for (const sx of [-1, 1]) {
    const stachePts = [
      [0, 27.65, 3.12],
      [sx * 1.1, 27.78, 3.25],
      [sx * 2.15, 28.25, 3.05],
      [sx * 2.38, 28.68, 2.85],
    ];
    g.add(mesh(wire(stachePts, 0.36, 14, 12, false), whiteMat));
    g.add(mesh(ball(0.36, 12), whiteMat, ...stachePts[3]));

    const cheek = mesh(ball(0.62, 12), cheekMat, sx * 1.68, 28.15, 2.48);
    cheek.scale.set(1, 1, 0.55);
    g.add(cheek);

    g.add(mesh(ball(0.42, 12), blackMat, sx * 1.05, 29.55, 2.74));
    g.add(mesh(ball(0.14, 12), whiteMat, sx * 1.12, 29.66, 3.08));

    const brow = mesh(box(1.12, 0.34, 0.34, 0.1), whiteMat, sx * 1.1, 30.35, 2.78);
    brow.rotation.z = -sx * 0.22;
    g.add(brow);

    g.add(mesh(cyl(0.84, 0.84, 3.7, 14), whiteMat, sx * 2.95, 29.0, -0.35));
  }
  g.add(mesh(ball(0.65, 14), skinMat, 0, 28.35, 3.26));

  // Rear nutcracker lever
  g.add(mesh(box(1.1, 6.8, 1.25, 0.16), redMat, 0, 24.4, -2.9));

  // Tall shako hat & plume (y = 31.8..40.0)
  g.add(mesh(cyl(4.02, 3.16, 6.0, 24), blackMat, 0, 34.8, 0));
  g.add(mesh(cyl(3.26, 3.22, 0.65, 24), goldMat, 0, 32.12, 0));

  const visor = mesh(cyl(2.95, 3.2, 0.42, 18), blackMat, 0, 31.78, 1.85);
  visor.rotation.x = 0.28;
  g.add(visor);

  const emblem = mesh(slab(starOutline(1.22, 0.52, 5), 0.34, 0.06), goldMat, 0, 35.1, 3.45);
  emblem.rotation.x = -0.14;
  g.add(emblem);

  g.add(mesh(cyl(0.85, 1.05, 0.72, 14), goldMat, 0, 38.05, 0.8));
  const plumeProfile = [
    [0, 0],
    [0.75, 0.35],
    [0.88, 0.9],
    [0.52, 1.45],
    [0, 1.78],
  ];
  g.add(mesh(lathe(plumeProfile, 16), redMat, 0, 38.22, 0.8));

  return g;
}

// Red and gold sleigh with an overflowing sack of toys: 38 wide (x is its length), 23 high, 15 deep.
export function sleigh() {
  const g = new THREE.Group();
  const redMat = paint(PAL.red, { rough: 0.24, coat: 0.85 });
  const darkRedMat = paint(PAL.darkRed, { rough: 0.45, coat: 0.35 });
  const goldMat = paint(PAL.gold, { rough: 0.24, metal: 0.9 });
  const greenMat = paint(PAL.green, { rough: 0.62 });
  const sackMat = paint(PAL.berry, { rough: 0.72 });
  const woodMat = paint(PAL.walnut, { rough: 0.55 });
  const snowMat = paint(PAL.snow, { rough: 0.65 });
  const lanternGlow = paint(PAL.windowGlow, { rough: 0.18, glow: 1.5 });

  // Sweeping gold runners (x = -18.5..+18.6, y = 0..10.3, z = +/-5.4)
  for (const sz of [-1, 1]) {
    const rz = sz * 5.4;
    const runnerPts = [
      [-18.5, 4.1, rz],
      [-15.0, 0.42, rz],
      [0.0, 0.42, rz],
      [10.5, 0.42, rz],
      [16.3, 3.1, rz],
      [18.58, 7.2, rz],
      [16.8, 10.1, rz],
      [14.4, 8.6, rz],
      [15.4, 6.8, rz],
    ];
    g.add(mesh(wire(runnerPts, 0.42, 34, 12, false), goldMat));
    g.add(mesh(ball(0.46, 12), goldMat, -18.5, 4.1, rz));
    g.add(mesh(ball(0.48, 12), goldMat, 15.4, 6.8, rz));
  }

  // Runner cross-bars & vertical stanchions
  for (const cx of [-11.5, -1.5, 8.5]) {
    const cross = mesh(cyl(0.28, 0.28, 10.8, 12), goldMat, cx, 0.62, 0);
    cross.rotation.x = Math.PI / 2;
    g.add(cross);
    for (const sz of [-1, 1]) {
      g.add(mesh(cyl(0.32, 0.36, 4.0, 12), goldMat, cx, 2.5, sz * 5.4));
    }
  }

  // Mahogany floor deck
  g.add(mesh(box(26.5, 0.9, 12.4, 0.2), woodMat, -1.4, 4.45, 0));

  // Sculpted S-curved side panels using slab() along z
  const sideOutline = [
    [-14.8, 4.2],
    [11.8, 4.2],
    [14.2, 13.8],
    [11.5, 14.3],
    [7.2, 10.5],
    [1.8, 9.8],
    [-4.8, 11.2],
    [-11.5, 14.6],
    [-16.8, 17.2],
    [-15.2, 8.5],
  ];
  const topRimXY = [
    [11.5, 14.3],
    [14.2, 13.8],
    [11.5, 14.3],
    [7.2, 10.5],
    [1.8, 9.8],
    [-4.8, 11.2],
    [-11.5, 14.6],
    [-16.8, 17.2],
  ].slice(1);

  for (const sz of [-1, 1]) {
    const panelZ = sz > 0 ? 5.8 : -6.65;
    g.add(mesh(slab(sideOutline, 0.85, 0.14), redMat, 0, 0, panelZ));

    const rimPts = topRimXY.map(([x, y]) => [x, y + 0.08, sz * 6.22]);
    g.add(mesh(wire(rimPts, 0.38, 28, 12, false), goldMat));

    // Raised gold star emblem on outer panel
    const starZ = sz > 0 ? 6.8 : -7.12;
    g.add(mesh(slab(starOutline(1.75, 0.72, 5), 0.32, 0.06), goldMat, -5.8, 9.6, starZ));
  }

  // Front dashboard prow & rear high backrest
  const dash = mesh(box(2.2, 9.4, 12.0, 0.36), redMat, 12.3, 9.0, 0);
  dash.rotation.z = -0.26;
  g.add(dash);
  const frontRoll = mesh(cyl(0.65, 0.65, 13.7, 16), goldMat, 13.4, 13.65, 0);
  frontRoll.rotation.x = Math.PI / 2;
  g.add(frontRoll);

  const backPanel = mesh(box(1.5, 12.8, 12.0, 0.25), darkRedMat, -15.5, 10.7, 0);
  backPanel.rotation.z = 0.15;
  g.add(backPanel);
  const backRoll = mesh(cyl(0.6, 0.6, 13.6, 16), goldMat, -16.6, 17.1, 0);
  backRoll.rotation.x = Math.PI / 2;
  g.add(backRoll);

  // Brass sleigh lanterns on front corners (z = +/-6.85 -> max z = +/-7.5 -> 15 deep)
  for (const sz of [-1, 1]) {
    const lz = sz * 6.85;
    g.add(mesh(cyl(0.22, 0.22, 1.3, 12), goldMat, 12.4, 13.8, lz));
    g.add(mesh(ball(0.65, 12), lanternGlow, 12.4, 14.7, lz));
    g.add(mesh(cyl(0.12, 0.72, 0.65, 12), goldMat, 12.4, 15.45, lz));
  }

  // Velvet bench cushion
  g.add(mesh(box(5.4, 2.1, 11.4, 0.45), greenMat, 4.4, 7.6, 0));
  const bolster = mesh(cyl(1.05, 1.05, 11.2, 14), greenMat, 2.0, 9.2, 0);
  bolster.rotation.x = Math.PI / 2;
  g.add(bolster);

  // Overflowing sack of toys (y = 4.8..23.0)
  const sx = -7.8;
  const sackProfile = [
    [0, 0],
    [4.4, 0.4],
    [5.4, 3.2],
    [5.2, 6.8],
    [3.8, 10.2],
    [2.85, 11.6],
    [3.95, 13.4],
    [3.2, 13.7],
    [0, 12.4],
  ];
  g.add(mesh(lathe(sackProfile, 22), sackMat, sx, 4.85, 0));

  const rope = mesh(torus(3.05, 0.42, 12, 22), goldMat, sx, 16.45, 0);
  rope.rotation.x = Math.PI / 2;
  g.add(rope);

  // Toys peeking out of sack top
  const gift = makePresent({
    w: 3.8, h: 3.8, d: 3.8,
    bodyColor: PAL.green, ribbonColor: PAL.gold,
    hasLid: false, topBow: true, bowScale: 0.72,
  });
  gift.position.set(sx - 1.3, 17.5, 0.9);
  gift.rotation.set(0.16, 0.35, 0.22);
  g.add(gift);

  // Giant striped candy cane rising to exact height y = 23.0
  const canePts = [
    [sx + 1.4, 16.5, -0.7],
    [sx + 1.5, 20.6, -0.7],
    [sx + 2.0, 22.45, -0.7],
    [sx + 3.4, 22.55, -0.7],
    [sx + 4.1, 21.1, -0.7],
  ];
  g.add(mesh(wire(canePts, 0.48, 22, 12, false), snowMat));
  g.add(mesh(ball(0.48, 12), snowMat, ...canePts[4]));
  for (const ry of [18.5, 20.2, 21.9]) {
    g.add(mesh(ball(0.54, 12), redMat, sx + 1.48, ry, -0.7));
  }

  // Gold star wand peeking out front of sack
  g.add(mesh(cyl(0.2, 0.2, 4.2, 12), goldMat, sx + 0.2, 19.0, 2.0));
  g.add(mesh(slab(starOutline(1.25, 0.54, 5), 0.36, 0.06), goldMat, sx + 0.2, 21.2, 1.82));

  return g;
}

// Standing toy reindeer with red nose and scarf: 12 wide, 32 high, 25 deep.
export function reindeer() {
  const g = new THREE.Group();
  const furMat = paint(PAL.reindeer, { rough: 0.46, coat: 0.32 });
  const creamMat = paint(PAL.cream, { rough: 0.6 });
  const hoofMat = paint(PAL.hoof, { rough: 0.25, coat: 0.75 });
  const noseMat = paint(PAL.red, { rough: 0.12, coat: 1.0, glow: 0.35 });
  const scarfMat = paint(PAL.red, { rough: 0.74 });
  const scarfStripeMat = paint(PAL.cream, { rough: 0.74 });
  const goldMat = paint(PAL.gold, { rough: 0.24, metal: 0.9 });
  const antlerMat = paint(PAL.antler, { rough: 0.48, coat: 0.25 });
  const eyeMat = paint(PAL.charcoal, { rough: 0.15, coat: 0.9 });

  const zOff = -1.2;

  // Four sturdy toy legs with dark hooves at y = 0
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const lx = sx * 2.45;
      const lz = sz * 5.4 + zOff;
      g.add(mesh(cyl(0.92, 1.15, 1.8, 14), hoofMat, lx, 0.9, lz));
      g.add(mesh(cyl(1.18, 0.88, 9.2, 14), furMat, lx, 6.2, lz));
    }
  }

  // Barrel torso oriented along z (lathe rotated around x)
  const torsoProfile = [
    [0, -8.5],
    [2.7, -7.8],
    [4.05, -5.2],
    [4.2, 0.0],
    [4.05, 5.2],
    [2.9, 7.6],
    [0, 8.4],
  ];
  const torso = mesh(lathe(torsoProfile, 22), furMat, 0, 13.4, zOff);
  torso.rotation.x = Math.PI / 2;
  g.add(torso);

  // Cream chest tuft & fluffy tail
  const chest = mesh(ball(3.15, 14), creamMat, 0, 13.3, 6.4 + zOff);
  chest.scale.set(0.88, 1.12, 0.76);
  g.add(chest);

  const tail = mesh(cyl(0.32, 1.08, 3.1, 12), furMat, 0, 16.0, -9.2 + zOff);
  tail.rotation.x = -0.68;
  g.add(tail);
  g.add(mesh(ball(0.82, 12), creamMat, 0, 17.25, -10.4 + zOff));

  // Festive collar harness with golden jingle bells
  g.add(mesh(torus(4.24, 0.34, 12, 24), scarfMat, 0, 13.4, 3.2 + zOff));
  for (const [bx, by] of [[0, 8.95], [-3.1, 10.1], [3.1, 10.1]]) {
    g.add(mesh(ball(0.64, 12), goldMat, bx, by, 3.2 + zOff));
  }

  // Angled neck & cozy red-and-cream scarf
  const neck = mesh(cyl(2.15, 2.95, 6.8, 16), furMat, 0, 18.2, 6.2 + zOff);
  neck.rotation.x = 0.24;
  g.add(neck);

  const scarfLower = mesh(torus(2.75, 0.65, 12, 22), scarfMat, 0, 17.15, 6.2 + zOff);
  scarfLower.rotation.x = Math.PI / 2 + 0.14;
  g.add(scarfLower);

  const scarfUpper = mesh(torus(2.6, 0.52, 12, 22), scarfStripeMat, 0, 18.1, 6.25 + zOff);
  scarfUpper.rotation.x = Math.PI / 2 + 0.14;
  g.add(scarfUpper);

  const scarfTailA = mesh(box(1.65, 4.6, 0.62, 0.2), scarfMat, -0.95, 14.3, 8.2 + zOff);
  scarfTailA.rotation.set(-0.22, 0, -0.14);
  g.add(scarfTailA);

  const scarfTailB = mesh(box(1.45, 3.6, 0.62, 0.2), scarfStripeMat, 0.85, 14.9, 8.4 + zOff);
  scarfTailB.rotation.set(-0.24, 0, 0.16);
  g.add(scarfTailB);

  // Head, snout, shiny red nose, eyes & ears (front nose reaches z ~ +12.5)
  g.add(mesh(ball(3.05, 18), furMat, 0, 22.15, 7.2 + zOff));

  const snout = mesh(cyl(1.42, 2.35, 4.6, 16), furMat, 0, 21.3, 10.0 + zOff);
  snout.rotation.x = Math.PI / 2 + 0.08;
  g.add(snout);

  g.add(mesh(ball(1.16, 16), noseMat, 0, 21.45, 12.55 + zOff));

  for (const sx of [-1, 1]) {
    g.add(mesh(ball(0.46, 12), eyeMat, sx * 1.82, 23.0, 9.15 + zOff));
    g.add(mesh(ball(0.16, 12), creamMat, sx * 1.92, 23.15, 9.52 + zOff));

    const ear = mesh(taper(box(2.7, 1.25, 0.68, 0.28), 0.28, 0.6), furMat, sx * 3.45, 23.75, 6.25 + zOff);
    ear.rotation.z = sx * 0.28;
    ear.rotation.y = -sx * 0.25;
    g.add(ear);
  }

  // Symmetrical branching antlers (width = 12, height = 32)
  for (const sx of [-1, 1]) {
    const mainBeam = [
      [sx * 1.35, 24.4, 6.4 + zOff],
      [sx * 2.95, 26.8, 5.8 + zOff],
      [sx * 4.65, 29.2, 5.2 + zOff],
      [sx * 5.68, 31.65, 4.8 + zOff],
    ];
    g.add(mesh(wire(mainBeam, 0.34, 16, 12, false), antlerMat));
    g.add(mesh(ball(0.35, 12), antlerMat, ...mainBeam[3]));

    const tineA = [
      [sx * 2.65, 26.4, 5.9 + zOff],
      [sx * 3.1, 28.4, 7.6 + zOff],
      [sx * 2.8, 29.8, 8.6 + zOff],
    ];
    g.add(mesh(wire(tineA, 0.24, 12, 12, false), antlerMat));
    g.add(mesh(ball(0.25, 12), antlerMat, ...tineA[2]));

    const tineB = [
      [sx * 4.15, 28.4, 5.4 + zOff],
      [sx * 5.5, 29.8, 6.8 + zOff],
      [sx * 5.75, 31.1, 7.2 + zOff],
    ];
    g.add(mesh(wire(tineB, 0.22, 12, 12, false), antlerMat));
    g.add(mesh(ball(0.24, 12), antlerMat, ...tineB[2]));
  }

  return g;
}

// Giant mug of hot cocoa with marshmallows, candy cane and cookie on a saucer: 21 wide, 20 high, 21 deep.
export function cocoa() {
  const g = new THREE.Group();
  const saucerMat = paint(PAL.cream, { rough: 0.22, coat: 0.85 });
  const mugMat = paint(PAL.red, { rough: 0.2, coat: 0.9 });
  const trimMat = paint(PAL.gold, { rough: 0.25, metal: 0.85 });
  const cocoaMat = paint(PAL.cocoa, { rough: 0.14, coat: 0.95 });
  const whipMat = paint(PAL.snow, { rough: 0.65 });
  const mallowMat = paint(PAL.snow, { rough: 0.78 });
  const mallowPinkMat = paint('#ffd1dc', { rough: 0.78 });
  const cookieMat = paint(PAL.cookie, { rough: 0.78 });
  const chipMat = paint(PAL.chocolate, { rough: 0.35, coat: 0.4 });

  // Saucer resting at y = 0 (diameter 21.0)
  const saucerProfile = [
    [0, 0],
    [7.2, 0],
    [8.8, 0.45],
    [10.25, 1.1],
    [10.5, 1.4],
    [10.1, 1.45],
    [8.5, 0.9],
    [0, 0.85],
  ];
  g.add(mesh(lathe(saucerProfile, 28), saucerMat));

  const saucerRim = mesh(torus(10.35, 0.16, 12, 28), mugMat, 0, 1.4, 0);
  saucerRim.rotation.x = Math.PI / 2;
  g.add(saucerRim);

  // Festive red ceramic mug
  const mx = -2.0;
  const mz = -0.35;
  const mugProfile = [
    [0, 0.85],
    [5.85, 0.85],
    [6.25, 1.6],
    [6.35, 15.8],
    [6.58, 16.7],
    [6.25, 17.25],
    [5.85, 16.7],
    [5.75, 15.4],
    [0, 15.4],
  ];
  g.add(mesh(lathe(mugProfile, 26), mugMat, mx, 0, mz));

  // Decorative cream-and-gold mug band & front star
  g.add(mesh(cyl(6.44, 6.44, 2.25, 26), saucerMat, mx, 8.8, mz));
  const bandTop = mesh(torus(6.44, 0.14, 12, 26), trimMat, mx, 9.95, mz);
  bandTop.rotation.x = Math.PI / 2;
  g.add(bandTop);
  const bandBot = mesh(torus(6.44, 0.14, 12, 26), trimMat, mx, 7.65, mz);
  bandBot.rotation.x = Math.PI / 2;
  g.add(bandBot);
  g.add(mesh(slab(starOutline(1.25, 0.55, 5), 0.35, 0.06), trimMat, mx, 8.8, mz + 6.32));

  // Chunky C-shaped mug handle on the -x side
  const handlePts = [
    [mx - 5.9, 13.5, mz],
    [mx - 7.9, 13.7, mz],
    [mx - 8.4, 9.2, mz],
    [mx - 7.8, 4.7, mz],
    [mx - 5.9, 4.9, mz],
  ];
  g.add(mesh(wire(handlePts, 0.78, 22, 12, false), mugMat));

  // Hot cocoa surface, whipped-cream swirl, marshmallows & candy cane
  g.add(mesh(cyl(5.82, 5.82, 0.4, 24), cocoaMat, mx, 15.55, mz));

  const whipProfile = [
    [0, 0],
    [3.15, 0.15],
    [2.75, 0.9],
    [2.1, 1.55],
    [1.45, 2.2],
    [0.72, 2.85],
    [0, 3.35],
  ];
  g.add(mesh(lathe(whipProfile, 20), whipMat, mx - 0.5, 15.65, mz - 0.3));

  const mallows = [
    { x: mx + 2.4, y: 16.05, z: mz + 1.6, ry: 0.4, rx: 0.2, mat: mallowMat },
    { x: mx + 0.6, y: 16.15, z: mz + 3.2, ry: -0.3, rx: -0.15, mat: mallowPinkMat },
    { x: mx - 2.6, y: 16.1, z: mz + 2.5, ry: 0.7, rx: 0.18, mat: mallowMat },
    { x: mx + 3.1, y: 16.0, z: mz - 1.5, ry: 0.2, rx: -0.22, mat: mallowPinkMat },
    { x: mx - 1.8, y: 16.1, z: mz - 3.0, ry: -0.6, rx: 0.12, mat: mallowMat },
  ];
  for (const m of mallows) {
    const ml = mesh(cyl(0.95, 0.95, 1.45, 14), m.mat, m.x, m.y, m.z);
    ml.rotation.set(m.rx, m.ry, 0.14);
    g.add(ml);
  }

  // Candy cane rising from cocoa to y = 20.0
  const canePts = [
    [mx + 1.5, 15.2, mz - 1.1],
    [mx + 2.0, 18.2, mz - 1.1],
    [mx + 2.6, 19.52, mz - 1.1],
    [mx + 3.7, 19.55, mz - 1.1],
    [mx + 4.25, 18.35, mz - 1.1],
  ];
  g.add(mesh(wire(canePts, 0.44, 20, 12, false), whipMat));
  g.add(mesh(ball(0.44, 12), whipMat, ...canePts[4]));
  for (const [rx, ry] of [[mx + 1.65, 16.7], [mx + 1.88, 17.85], [mx + 2.35, 19.25]]) {
    g.add(mesh(ball(0.49, 12), mugMat, rx, ry, mz - 1.1));
  }

  // Giant chocolate-chip cookie leaning against the mug on the saucer
  const cookieGroup = new THREE.Group();
  cookieGroup.add(mesh(cyl(3.45, 3.6, 1.05, 22), cookieMat, 0, 0, 0));
  const chips = [
    [0, 0.52, 0],
    [1.6, 0.5, 1.1],
    [-1.5, 0.5, 1.3],
    [1.4, 0.5, -1.4],
    [-1.7, 0.5, -1.0],
    [0.1, 0.52, 2.2],
    [0.2, 0.52, -2.1],
  ];
  for (const [cx, cy, cz] of chips) {
    const chip = mesh(ball(0.46, 12), chipMat, cx, cy, cz);
    chip.scale.set(1, 0.62, 1);
    cookieGroup.add(chip);
  }
  cookieGroup.position.set(6.1, 4.15, 2.65);
  cookieGroup.rotation.set(1.05, -0.35, 0.36);
  g.add(cookieGroup);

  return g;
}

// Evergreen fir branch arch with baubles, bow and golden bells beside the road: 32 wide, 30 high, 5 deep.
export function wreathArch() {
  const g = new THREE.Group();
  const baseMat = paint(PAL.red, { rough: 0.42, coat: 0.4 });
  const goldMat = paint(PAL.gold, { rough: 0.24, metal: 0.9 });
  const bowMat = paint(PAL.red, { rough: 0.35, coat: 0.55 });
  const barkMat = paint(PAL.walnut, { rough: 0.78 });
  const snowMat = paint(PAL.snow, { rough: 0.82 });
  const pineMats = [
    paint(PAL.pineA, { rough: 0.68 }),
    paint(PAL.pineB, { rough: 0.68 }),
    paint(PAL.pineC, { rough: 0.68 }),
  ];
  const baubleMats = [
    paint(PAL.red, { rough: 0.14, coat: 0.95 }),
    paint(PAL.gold, { rough: 0.18, metal: 0.9 }),
    paint(PAL.ice, { rough: 0.16, coat: 0.92 }),
  ];

  // Planter bases grounding both arch legs at y = 0 (depth = 4.9 <= 5)
  for (const sx of [-1, 1]) {
    g.add(mesh(box(4.6, 2.1, 4.6, 0.22), baseMat, sx * 13.6, 1.05, 0));
    g.add(mesh(box(4.9, 0.52, 4.9, 0.1), goldMat, sx * 13.6, 2.1, 0));
  }

  // Arch centerline points: two legs up to y = 14.2, then semicircular crown R = 13.6
  const legH = 12.0;
  const R = 13.6;
  const crownBaseY = 14.2;
  const spinePts = [];
  for (let i = 0; i <= 4; i++) spinePts.push([-R, 2.2 + (i / 4) * legH, 0]);
  for (let i = 1; i < 16; i++) {
    const a = Math.PI - (i / 16) * Math.PI;
    spinePts.push([Math.cos(a) * R, crownBaseY + Math.sin(a) * R, 0]);
  }
  for (let i = 0; i <= 4; i++) spinePts.push([R, crownBaseY - (i / 4) * legH, 0]);

  g.add(mesh(wire(spinePts, 0.72, 32, 12, false), barkMat));

  // Lush evergreen bough cones along the arch (kept within width 32, height 30, depth 5)
  const boughCount = 24;
  for (let i = 0; i <= boughCount; i++) {
    const u = i / boughCount;
    let cx, cy, nx, ny;
    const totalLen = legH * 2 + Math.PI * R;
    const dist = u * totalLen;
    if (dist < legH) {
      cx = -R; cy = 2.4 + dist; nx = -1; ny = 0;
    } else if (dist > legH + Math.PI * R) {
      cx = R; cy = crownBaseY - (dist - legH - Math.PI * R); nx = 1; ny = 0;
    } else {
      const a = Math.PI - ((dist - legH) / (Math.PI * R)) * Math.PI;
      cx = Math.cos(a) * R;
      cy = crownBaseY + Math.sin(a) * R;
      nx = Math.cos(a);
      ny = Math.sin(a);
    }

    const mat = pineMats[i % 3];
    const outerCone = mesh(cyl(0.18, 1.85, 2.75, 12), mat, cx + nx * 1.05, cy + ny * 1.05, 0);
    outerCone.rotation.z = Math.atan2(ny, nx) - Math.PI / 2;
    g.add(outerCone);

    const sideSign = i % 2 === 0 ? 1 : -1;
    const sideCone = mesh(cyl(0.16, 1.55, 2.25, 12), pineMats[(i + 1) % 3], cx, cy, sideSign * 1.25);
    sideCone.rotation.x = sideSign * 0.85;
    g.add(sideCone);

    if (ny > 0.45 && i % 2 === 0) {
      const snowCap = mesh(cyl(0.14, 1.2, 1.1, 12), snowMat, cx + nx * 1.65, cy + ny * 1.65, 0);
      snowCap.rotation.z = Math.atan2(ny, nx) - Math.PI / 2;
      g.add(snowCap);
    }
  }

  // Spiraling gold ribbon & glossy baubles along the arch (z within [-2.5, +2.5])
  const ribbonPts = [];
  for (let i = 0; i <= 36; i++) {
    const u = i / 36;
    const totalLen = legH * 2 + Math.PI * R;
    const dist = u * totalLen;
    let cx, cy, nx, ny;
    if (dist < legH) {
      cx = -R; cy = 2.4 + dist; nx = -1; ny = 0;
    } else if (dist > legH + Math.PI * R) {
      cx = R; cy = crownBaseY - (dist - legH - Math.PI * R); nx = 1; ny = 0;
    } else {
      const a = Math.PI - ((dist - legH) / (Math.PI * R)) * Math.PI;
      cx = Math.cos(a) * R;
      cy = crownBaseY + Math.sin(a) * R;
      nx = Math.cos(a);
      ny = Math.sin(a);
    }
    const twist = u * Math.PI * 10;
    ribbonPts.push([
      cx + nx * Math.cos(twist) * 1.65,
      cy + ny * Math.cos(twist) * 1.65,
      Math.sin(twist) * 1.65,
    ]);
  }
  g.add(mesh(wire(ribbonPts, 0.24, 36, 12, false), goldMat));

  for (let i = 1; i <= 11; i++) {
    const u = i / 12;
    const totalLen = legH * 2 + Math.PI * R;
    const dist = u * totalLen;
    let cx, cy;
    if (dist < legH) {
      cx = -R; cy = 2.4 + dist;
    } else if (dist > legH + Math.PI * R) {
      cx = R; cy = crownBaseY - (dist - legH - Math.PI * R);
    } else {
      const a = Math.PI - ((dist - legH) / (Math.PI * R)) * Math.PI;
      cx = Math.cos(a) * R;
      cy = crownBaseY + Math.sin(a) * R;
    }
    const bMat = baubleMats[i % 3];
    for (const sz of [-1, 1]) {
      g.add(mesh(ball(0.85, 14), bMat, cx, cy, sz * 1.6));
      g.add(mesh(cyl(0.24, 0.24, 0.3, 12), goldMat, cx, cy + 0.9, sz * 1.6));
    }
  }

  // Crown red bow (z within [-2.4, +2.4])
  g.add(mesh(box(2.1, 1.85, 4.4, 0.35), bowMat, 0, 27.6, 0));
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const loopPts = [
        [0, 27.6, sz * 1.85],
        [sx * 2.4, 29.1, sz * 2.1],
        [sx * 3.8, 27.8, sz * 2.05],
        [sx * 2.5, 26.5, sz * 1.95],
        [0, 27.3, sz * 1.85],
      ];
      g.add(mesh(wire(loopPts, 0.4, 16, 12, false), bowMat));

      const tailPts = [
        [sx * 0.45, 26.9, sz * 1.85],
        [sx * 1.75, 24.8, sz * 1.95],
        [sx * 2.45, 22.8, sz * 1.85],
      ];
      g.add(mesh(wire(tailPts, 0.36, 12, 12, false), bowMat));
      g.add(mesh(ball(0.36, 12), bowMat, ...tailPts[2]));
    }
  }

  // Two golden bells hanging cleanly below the crown
  const bellProfile = [
    [1.62, 0],
    [1.45, 0.42],
    [1.05, 1.2],
    [0.92, 2.1],
    [0.65, 2.65],
    [0, 2.75],
  ];
  for (const sx of [-1, 1]) {
    g.add(mesh(cyl(0.16, 0.16, 2.4, 12), goldMat, sx * 1.95, 25.4, 0));
    const bell = mesh(lathe(bellProfile, 18), goldMat, sx * 1.95, 21.8, 0);
    bell.rotation.z = -sx * 0.16;
    g.add(bell);
    g.add(mesh(ball(0.45, 12), bowMat, sx * 1.75, 21.7, 0));
  }

  return g;
}

// Three penguins with hats on an ice floe: 24 wide, 19 high, 18 deep.
export function penguinFamily() {
  const g = new THREE.Group();
  const iceMat = paint(PAL.ice, { rough: 0.24, coat: 0.72 });
  const snowMat = paint(PAL.snow, { rough: 0.78 });

  // Sculpted ice floe base resting at y = 0 (24 wide, 18 deep, y = 0..2.45)
  const floeOutline = [
    [-11.8, 0.4],
    [-10.6, 4.9],
    [-6.2, 8.1],
    [0.2, 8.8],
    [7.1, 7.8],
    [11.3, 4.1],
    [11.8, -0.8],
    [9.6, -5.8],
    [4.4, -8.5],
    [-2.5, -8.8],
    [-8.6, -6.8],
    [-11.4, -3.5],
  ];
  const iceBase = mesh(slab(floeOutline, 1.45, 0.2), iceMat, 0, 0.2, 0);
  iceBase.rotation.x = -Math.PI / 2;
  g.add(iceBase);

  const snowOutline = floeOutline.map(([x, y]) => [x * 0.91, y * 0.91]);
  const snowCap = mesh(slab(snowOutline, 0.42, 0.16), snowMat, 0, 1.85, 0);
  snowCap.rotation.x = -Math.PI / 2;
  g.add(snowCap);

  // Small perimeter ice blocks fused into the floe edge
  const chunkA = mesh(box(3.4, 1.3, 2.8, 0.22), iceMat, -9.2, 0.65, 4.8);
  chunkA.rotation.y = 0.45;
  g.add(chunkA);
  const chunkB = mesh(box(3.0, 1.1, 2.6, 0.22), iceMat, 9.4, 0.55, -3.8);
  chunkB.rotation.y = -0.35;
  g.add(chunkB);

  // Papa penguin (top hat reaching y = 19.0)
  const papa = makePenguin({
    scale: 1.12,
    bodyColor: PAL.charcoal,
    scarfColor: PAL.red,
    hatType: 'tophat',
    hatColor: PAL.charcoal,
    hatTrim: PAL.red,
  });
  papa.position.set(-4.1, 2.38, -1.1);
  papa.rotation.y = 0.18;
  g.add(papa);

  // Mama penguin (pink knitted beanie)
  const mama = makePenguin({
    scale: 0.95,
    bodyColor: PAL.charcoal,
    scarfColor: PAL.ice,
    hatType: 'beanie',
    hatColor: PAL.pink,
    hatTrim: PAL.cream,
  });
  mama.position.set(4.5, 2.38, -0.7);
  mama.rotation.y = -0.22;
  g.add(mama);

  // Baby penguin (cheerful green Santa cap)
  const baby = makePenguin({
    scale: 0.62,
    bodyColor: PAL.slate,
    scarfColor: PAL.yellow,
    hatType: 'santa',
    hatColor: PAL.green,
    hatTrim: PAL.red,
  });
  baby.position.set(0.55, 2.38, 3.1);
  baby.rotation.y = -0.05;
  g.add(baby);

  return g;
}
