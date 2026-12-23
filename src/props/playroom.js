import * as THREE from 'three/webgpu';
import { paint, mesh, box, cyl, lathe, wire, slab, taper } from '../shapes.js';

const PALETTE = {
  wood: '#C98B57',
  woodDark: '#A86D3D',
  red: '#D9503B',
  teal: '#2F9C95',
  sunflower: '#F2B632',
  violet: '#6C5BB0',
  mint: '#9BD3B5',
  cream: '#FFF1D6',
  ink: '#232845',
  brass: '#D4A24A',
  green: '#2E7D4F',
  glow: '#FFD9A0',
};

const WOOD_OPTS = { rough: 0.72 };
const PAINT_OPTS = { rough: 0.42, coat: 0.35 };
const PLUSH_OPTS = { rough: 0.88 };
const BRASS_OPTS = { rough: 0.32, metal: 0.88 };
const GLOW_OPTS = { rough: 0.2, glow: 5 };

const BLOCK_COLORS = [
  PALETTE.red,
  PALETTE.teal,
  PALETTE.sunflower,
  PALETTE.violet,
  PALETTE.mint,
  PALETTE.ink,
];

function hashInt(n) {
  let x = (Math.floor(n) ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

function circlePts(r, sides = 20) {
  const pts = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

function starPts(rOut, rIn, points = 5) {
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const a = Math.PI / 2 + (i / (points * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? rOut : rIn;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

function archOutline(w, h, rInner, segs = 12) {
  const hw = w / 2;
  const hh = h / 2;
  const pts = [[-hw, -hh], [-rInner, -hh], [-rInner, 0]];
  for (let i = 1; i < segs; i++) {
    const a = Math.PI - (i / segs) * Math.PI;
    pts.push([Math.cos(a) * rInner, Math.sin(a) * rInner]);
  }
  pts.push([rInner, 0], [rInner, -hh], [hw, -hh], [hw, 0]);
  for (let i = 1; i < segs; i++) {
    const a = (i / segs) * Math.PI;
    pts.push([Math.cos(a) * hw, Math.sin(a) * hw]);
  }
  pts.push([-hw, 0]);
  return pts;
}

function makeBlockMotif(shapeIdx, mat) {
  const kind = shapeIdx % 4;
  if (kind === 0) {
    return mesh(slab(starPts(3.6, 1.55, 5), 0.16, 0.02), mat);
  }
  if (kind === 1) {
    const g = new THREE.Group();
    g.add(mesh(slab(circlePts(3.2, 20), 0.12, 0.02), mat));
    g.add(mesh(slab(circlePts(1.5, 20), 0.22, 0.02), mat));
    return g;
  }
  if (kind === 2) {
    return mesh(slab(archOutline(6.2, 6.2, 1.55, 10), 0.16, 0.02), mat, 0, -0.4, 0);
  }
  const tri = [[-3.3, -2.5], [3.3, -2.5], [0, 3.3]];
  return mesh(slab(tri, 0.16, 0.02), mat);
}

/** Stacked alphabet-style wooden blocks, each 14x14x14, total height 14 * floors. */
export function blockTower(floors = 4, seed = 0) {
  const g = new THREE.Group();
  const count = Math.max(0, Math.floor(floors));
  if (count === 0) return g;

  const woodMat = paint(PALETTE.wood, WOOD_OPTS);
  const creamMat = paint(PALETTE.cream, PAINT_OPTS);
  const colorMats = BLOCK_COLORS.map((c) => paint(c, PAINT_OPTS));

  const panelGeo = slab([[-5.3, -5.3], [5.3, -5.3], [5.3, 5.3], [-5.3, 5.3]], 0.12, 0);
  const cubeGeo = box(13.56, 14.0, 13.56, 0.35);

  const topKind = hashInt(seed + 17) % 3;

  for (let f = 0; f < count; f++) {
    const h = hashInt(seed * 31 + f * 97 + 11);
    const twist = (((h % 9) - 4) * 0.022);
    const ox = ((((h >> 4) % 5) - 2) * 0.16);
    const oz = ((((h >> 8) % 5) - 2) * 0.16);

    const floorGroup = new THREE.Group();
    floorGroup.position.set(ox, f * 14, oz);
    floorGroup.rotation.y = twist;

    const isTop = f === count - 1;
    if (isTop && topKind === 1) {
      // Half-cylinder block spanning width 14, depth 14, height 14
      const pts = [];
      for (let i = 0; i <= 20; i++) {
        const a = (i / 20) * Math.PI;
        pts.push([Math.cos(a) * 6.75, 0.25 + Math.sin(a) * 13.5]);
      }
      floorGroup.add(mesh(slab(pts, 13.5, 0.25), woodMat, 0, 0, -6.75));
      const archInlay = [];
      for (let i = 0; i <= 18; i++) {
        const a = (i / 18) * Math.PI;
        archInlay.push([Math.cos(a) * 4.8, 1.4 + Math.sin(a) * 9.8]);
      }
      const cMat = colorMats[h % colorMats.length];
      floorGroup.add(mesh(slab(archInlay, 0.1, 0), cMat, 0, 0, 7.0));
      const back = mesh(slab(archInlay, 0.1, 0), cMat, 0, 0, -7.1);
      floorGroup.add(back);
    } else if (isTop && topKind === 2) {
      // Roof wedge block spanning width 14, depth 14, height 14
      const wedge = [[-6.75, 0.25], [6.75, 0.25], [0, 13.75]];
      floorGroup.add(mesh(slab(wedge, 13.5, 0.25), woodMat, 0, 0, -6.75));
      const cMat = colorMats[h % colorMats.length];
      const triInlay = [[-4.4, 1.6], [4.4, 1.6], [0, 10.6]];
      floorGroup.add(mesh(slab(triInlay, 0.1, 0), cMat, 0, 0, 7.0));
      floorGroup.add(mesh(slab(triInlay, 0.1, 0), cMat, 0, 0, -7.1));
      const roofSlope = mesh(box(9.8, 0.25, 13.8, 0.06), cMat, 0, 7.2, 0);
      for (const sx of [-1, 1]) {
        const panel = roofSlope.clone();
        panel.position.set(sx * 3.42, 7.1, 0);
        panel.rotation.z = sx * -1.107;
        floorGroup.add(panel);
      }
    } else {
      // Standard 14x14x14 alphabet-style block with raised shapes on all 4 sides
      floorGroup.add(mesh(cubeGeo, woodMat, 0, 7.0, 0));
      const baseColorIdx = h % colorMats.length;
      for (let side = 0; side < 4; side++) {
        const face = new THREE.Group();
        face.position.set(0, 7.0, 0);
        face.rotation.y = (side * Math.PI) / 2;

        const panelMat = colorMats[(baseColorIdx + side) % colorMats.length];
        face.add(mesh(panelGeo, panelMat, 0, 0, 6.78));

        const shapeIdx = (hashInt(seed + f * 19 + side * 7) % 4);
        const motif = makeBlockMotif(shapeIdx, creamMat);
        motif.position.z = 6.9;
        face.add(motif);

        floorGroup.add(face);
      }
    }

    g.add(floorGroup);
  }

  return g;
}

/** Wooden arch block to drive under along z: 34 wide, 24 tall, 10 deep, opening 24x17. */
export function archBlock() {
  const g = new THREE.Group();
  const woodMat = paint(PALETTE.wood, WOOD_OPTS);
  const redMat = paint(PALETTE.red, PAINT_OPTS);
  const tealMat = paint(PALETTE.teal, PAINT_OPTS);
  const sunMat = paint(PALETTE.sunflower, PAINT_OPTS);

  // Outer 34 x 24 x 10 with opening 24 wide x 17 tall (bevel 0.25)
  const b = 0.25;
  const rOpen = 12.0 + b;
  const archSpringY = 5.0;
  const pts = [
    [-17.0 + b, b],
    [-rOpen, b],
    [-rOpen, archSpringY],
  ];
  for (let i = 1; i < 20; i++) {
    const a = Math.PI - (i / 20) * Math.PI;
    pts.push([Math.cos(a) * rOpen, archSpringY + Math.sin(a) * rOpen]);
  }
  pts.push(
    [rOpen, archSpringY],
    [rOpen, b],
    [17.0 - b, b],
    [17.0 - b, 24.0 - b],
    [-17.0 + b, 24.0 - b]
  );
  g.add(mesh(slab(pts, 10.0 - 2 * b, b), woodMat, 0, 0, -(10.0 - 2 * b) / 2));

  // Painted pillar plinths (0.08 proud on outer sides, keeping 24 opening clear)
  for (const sx of [-1, 1]) {
    g.add(mesh(box(5.12, 1.4, 10.16, 0.12), tealMat, sx * 14.56, 0.7, 0));
  }

  // Painted arch ring trim on front (+z) and back (-z) faces
  const bandPts = [];
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI - (i / 20) * Math.PI;
    bandPts.push([Math.cos(a) * 14.6, archSpringY + Math.sin(a) * 14.6]);
  }
  for (let i = 20; i >= 0; i--) {
    const a = Math.PI - (i / 20) * Math.PI;
    bandPts.push([Math.cos(a) * 12.9, archSpringY + Math.sin(a) * 12.9]);
  }
  const bandGeo = slab(bandPts, 0.14, 0.02);
  g.add(mesh(bandGeo, redMat, 0, 0, 5.0));
  g.add(mesh(bandGeo, redMat, 0, 0, -5.14));

  // Central keystone detail on top center of arch
  const keyGeo = taper(box(3.4, 3.6, 10.22, 0.18), 1.28, 1.0);
  g.add(mesh(keyGeo, sunMat, 0, 21.8, 0));

  return g;
}

/** Toy steam engine along x: 26 long, 13 wide, 17 tall, with wheels, cab, funnel and brass bell. */
export function trainEngine() {
  const g = new THREE.Group();
  const woodMat = paint(PALETTE.wood, WOOD_OPTS);
  const redMat = paint(PALETTE.red, PAINT_OPTS);
  const tealMat = paint(PALETTE.teal, PAINT_OPTS);
  const inkMat = paint(PALETTE.ink, PAINT_OPTS);
  const creamMat = paint(PALETTE.cream, PAINT_OPTS);
  const brassMat = paint(PALETTE.brass, BRASS_OPTS);

  // Main chassis frame (x: -12.4 .. +11.8)
  g.add(mesh(box(24.2, 2.2, 10.4, 0.25), redMat, -0.3, 3.6, 0));

  // Front buffer beam & tapered cowcatcher (reaching x = +13.0)
  g.add(mesh(box(1.1, 2.1, 11.4, 0.18), inkMat, 11.85, 3.45, 0));
  const catcher = taper(box(1.6, 2.2, 9.8, 0.15), 0.35, 0.45, -0.45);
  catcher.rotation.z = -0.15;
  g.add(mesh(catcher, redMat, 12.15, 1.85, 0));

  // Front buffers and rear magnetic coupling peg (reaching x = -13.0)
  for (const sz of [-3.4, 3.4]) {
    const buf = mesh(cyl(0.65, 0.55, 0.9, 20), brassMat, 12.55, 3.5, sz);
    buf.rotation.z = Math.PI / 2;
    g.add(buf);
  }
  const rearPeg = mesh(cyl(0.7, 0.7, 1.2, 20), brassMat, -12.4, 3.5, 0);
  rearPeg.rotation.z = Math.PI / 2;
  g.add(rearPeg);
  const rearDisc = mesh(cyl(1.15, 1.15, 0.4, 20), inkMat, -12.8, 3.5, 0);
  rearDisc.rotation.z = Math.PI / 2;
  g.add(rearDisc);

  // 4 chunky wheels resting on y = 0 (2 large rear drive wheels, 2 front wheels)
  const makeWheel = (r, xPos, hubMat) => {
    const wg = new THREE.Group();
    wg.position.set(xPos, r, 0);
    // Axle
    const axle = mesh(cyl(0.65, 0.65, 11.4, 20), inkMat);
    axle.rotation.x = Math.PI / 2;
    wg.add(axle);

    for (const sz of [-1, 1]) {
      const wheel = mesh(cyl(r, r, 1.5, 22), inkMat, 0, 0, sz * 5.3);
      wheel.rotation.x = Math.PI / 2;
      wg.add(wheel);

      const rim = mesh(cyl(r * 0.78, r * 0.78, 1.64, 22), redMat, 0, 0, sz * 5.3);
      rim.rotation.x = Math.PI / 2;
      wg.add(rim);

      const hub = mesh(cyl(r * 0.34, r * 0.34, 0.4, 20), hubMat, 0, 0, sz * 6.2);
      hub.rotation.x = Math.PI / 2;
      wg.add(hub);
    }
    return wg;
  };

  g.add(makeWheel(3.1, -6.4, brassMat));
  g.add(makeWheel(2.3, 4.8, brassMat));

  // Side coupling rods linking front and rear wheels
  for (const sz of [-1, 1]) {
    const rod = mesh(box(11.6, 0.65, 0.35, 0.1), brassMat, -0.8, 2.7, sz * 6.28);
    rod.rotation.z = -0.07;
    g.add(rod);
  }

  // Boiler barrel (x: -2.2 .. +9.8, centered at y = 8.4)
  const boiler = mesh(cyl(4.2, 4.2, 12.0, 24), tealMat, 3.8, 8.4, 0);
  boiler.rotation.z = Math.PI / 2;
  g.add(boiler);

  // Brass boiler bands proud by 0.08
  for (const bx of [-0.5, 3.8, 7.6]) {
    const band = mesh(cyl(4.28, 4.28, 0.55, 24), brassMat, bx, 8.4, 0);
    band.rotation.z = Math.PI / 2;
    g.add(band);
  }

  // Front smokebox & rounded door
  const smokebox = mesh(cyl(4.26, 4.26, 2.2, 24), inkMat, 9.6, 8.4, 0);
  smokebox.rotation.z = Math.PI / 2;
  g.add(smokebox);
  const doorProfile = [[0, 0], [3.6, 0], [3.2, 0.65], [1.6, 1.05], [0, 1.15]];
  const door = mesh(lathe(doorProfile, 22), inkMat, 10.6, 8.4, 0);
  door.rotation.z = -Math.PI / 2;
  g.add(door);
  const noseKnob = mesh(cyl(0.85, 0.85, 0.6, 20), brassMat, 11.7, 8.4, 0);
  noseKnob.rotation.z = Math.PI / 2;
  g.add(noseKnob);

  // Flared wooden/ink funnel reaching y = 17.0
  const funnelProfile = [
    [0, 12.0], [1.35, 12.0], [1.15, 14.5], [1.85, 16.4],
    [1.95, 16.85], [1.5, 17.0], [1.1, 16.7], [1.0, 15.6], [0, 15.6],
  ];
  g.add(mesh(lathe(funnelProfile, 22), inkMat, 8.2, 0, 0));
  const funnelRim = mesh(cyl(1.98, 1.9, 0.45, 22), brassMat, 8.2, 16.55, 0);
  g.add(funnelRim);

  // Steam dome
  const domeProfile = [[0, 12.0], [1.8, 12.0], [1.65, 13.5], [1.1, 14.4], [0, 14.65]];
  g.add(mesh(lathe(domeProfile, 20), brassMat, 4.4, 0, 0));

  // Brass bell in arched yoke on top of boiler
  const yokePts = [[-1.1, 12.2, 0], [-1.0, 14.8, 0], [0, 15.4, 0], [1.0, 14.8, 0], [1.1, 12.2, 0]];
  g.add(mesh(wire(yokePts, 0.28, 16, 8), inkMat, 1.2, 0, 0));
  const bellProfile = [
    [0, 13.1], [0.95, 13.1], [0.92, 13.45], [0.65, 14.1],
    [0.55, 14.75], [0.25, 15.05], [0, 15.1],
  ];
  g.add(mesh(lathe(bellProfile, 20), brassMat, 1.2, 0, 0));

  // Cab at rear (x: -11.4 .. -2.0, y: 4.6 .. 16.8)
  g.add(mesh(box(9.4, 5.0, 10.6, 0.2), woodMat, -6.7, 7.1, 0));
  // Cab corner pillars & arched window side frames
  for (const cx of [-10.8, -2.6]) {
    for (const cz of [-4.7, 4.7]) {
      g.add(mesh(box(1.2, 6.2, 1.2, 0.15), woodMat, cx, 12.2, cz));
    }
  }
  // Cab rear & front upper walls
  g.add(mesh(box(1.2, 5.8, 10.4, 0.15), redMat, -10.8, 12.1, 0));
  g.add(mesh(box(1.2, 5.8, 10.4, 0.15), redMat, -2.6, 12.1, 0));
  // Cab arched roof peaking at y = 16.8
  const roofPts = [[-5.9, 0], [5.9, 0], [5.8, 0.7], [3.0, 1.55], [0, 1.8], [-3.0, 1.55], [-5.8, 0.7]];
  const roof = mesh(slab(roofPts, 10.6, 0.15), redMat, -6.7, 14.85, -5.3);
  roof.rotation.y = Math.PI / 2;
  roof.position.set(-12.0, 14.85, 0);
  g.add(roof);

  // Cream window frames on cab sides
  for (const sz of [-1, 1]) {
    g.add(mesh(box(5.8, 0.5, 0.5, 0.08), creamMat, -6.7, 9.75, sz * 5.08));
  }

  return g;
}

/** Matching open train wagon along x: 20 long, 12 wide, 11 tall, loaded with small blocks. */
export function trainCar(color = PALETTE.teal) {
  const g = new THREE.Group();
  const bodyMat = paint(color, PAINT_OPTS);
  const woodMat = paint(PALETTE.wood, WOOD_OPTS);
  const inkMat = paint(PALETTE.ink, PAINT_OPTS);
  const brassMat = paint(PALETTE.brass, BRASS_OPTS);

  // Chassis bed (x: -9.2 .. +9.2)
  g.add(mesh(box(18.4, 2.0, 9.8, 0.22), woodMat, 0, 3.4, 0));

  // Front & rear coupling pegs reaching x = +-10.0
  for (const sx of [-1, 1]) {
    const peg = mesh(cyl(0.65, 0.65, 1.0, 20), brassMat, sx * 9.5, 3.4, 0);
    peg.rotation.z = Math.PI / 2;
    g.add(peg);
    const cap = mesh(cyl(1.05, 1.05, 0.36, 20), inkMat, sx * 9.82, 3.4, 0);
    cap.rotation.z = Math.PI / 2;
    g.add(cap);
  }

  // 4 matching wooden wheels resting on y = 0 (total width 11.9)
  for (const wx of [-5.2, 5.2]) {
    const axle = mesh(cyl(0.6, 0.6, 10.6, 20), inkMat, wx, 2.3, 0);
    axle.rotation.x = Math.PI / 2;
    g.add(axle);

    for (const sz of [-1, 1]) {
      const wheel = mesh(cyl(2.3, 2.3, 1.4, 22), inkMat, wx, 2.3, sz * 4.95);
      wheel.rotation.x = Math.PI / 2;
      g.add(wheel);

      const rim = mesh(cyl(1.75, 1.75, 1.54, 22), bodyMat, wx, 2.3, sz * 4.95);
      rim.rotation.x = Math.PI / 2;
      g.add(rim);

      const hub = mesh(cyl(0.75, 0.75, 0.35, 20), brassMat, wx, 2.3, sz * 5.78);
      hub.rotation.x = Math.PI / 2;
      g.add(hub);
    }
  }

  // Open wagon walls (y: 4.3 .. 8.8, outer z: +-5.4)
  g.add(mesh(box(17.6, 0.6, 10.4, 0.12), woodMat, 0, 4.5, 0));
  for (const sz of [-1, 1]) {
    g.add(mesh(box(17.8, 4.2, 1.0, 0.15), bodyMat, 0, 6.6, sz * 4.9));
    // Wood top rail lip
    g.add(mesh(box(18.0, 0.65, 1.18, 0.12), woodMat, 0, 8.75, sz * 4.9));
  }
  for (const sx of [-1, 1]) {
    g.add(mesh(box(1.0, 4.2, 9.6, 0.15), bodyMat, sx * 8.4, 6.6, 0));
    g.add(mesh(box(1.18, 0.65, 10.9, 0.12), woodMat, sx * 8.4, 8.75, 0));
  }

  // Side vertical slat ribs proud by 0.08
  for (const sx of [-5.2, 0, 5.2]) {
    for (const sz of [-1, 1]) {
      g.add(mesh(box(0.8, 3.8, 0.2, 0.04), woodMat, sx, 6.5, sz * 5.42));
    }
  }

  // Cargo of small toy blocks nestled inside (peaking at y = 11.0)
  const cargoPalette = [PALETTE.sunflower, PALETTE.red, PALETTE.violet, PALETTE.mint, PALETTE.cream]
    .filter((c) => c !== color);
  const cargoMat = (i) => paint(cargoPalette[i % cargoPalette.length], PAINT_OPTS);

  const b1 = mesh(box(4.6, 4.2, 4.6, 0.25), cargoMat(0), -4.2, 6.8, -0.6);
  b1.rotation.y = 0.22;
  g.add(b1);

  const b2 = mesh(box(4.4, 4.0, 4.4, 0.25), cargoMat(1), 1.4, 6.7, 0.8);
  b2.rotation.y = -0.18;
  g.add(b2);

  const b3 = mesh(cyl(2.1, 2.1, 5.2, 20), cargoMat(2), 5.4, 6.9, -0.8);
  b3.rotation.z = Math.PI / 2;
  b3.rotation.y = 0.35;
  g.add(b3);

  const b4 = mesh(box(3.6, 2.8, 3.6, 0.22), cargoMat(3), -2.2, 9.6, 0.4);
  b4.rotation.y = -0.35;
  g.add(b4);

  const wedgePts = [[-2.0, 0], [2.0, 0], [0, 3.2]];
  const b5 = mesh(slab(wedgePts, 3.6, 0.14), cargoMat(0), 2.8, 7.8, -1.8);
  b5.rotation.y = 0.25;
  g.add(b5);

  return g;
}

/** Sitting teddy bear: 40 wide, 52 tall, 38 deep, stitched belly, one bent ear, bow tie. */
export function teddy() {
  const g = new THREE.Group();
  const furMat = paint(PALETTE.wood, PLUSH_OPTS);
  const bellyMat = paint(PALETTE.cream, PLUSH_OPTS);
  const stitchMat = paint(PALETTE.ink, { rough: 0.7 });
  const bowMat = paint(PALETTE.red, PAINT_OPTS);
  const noseMat = paint(PALETTE.ink, { rough: 0.35, coat: 0.4 });

  // Torso sitting on y = 0 up to y = 29.5
  const torsoProfile = [
    [0, 0], [11.0, 0], [13.8, 4.0], [14.6, 10.5], [13.2, 18.0],
    [10.8, 25.5], [7.8, 29.5], [0, 30.0],
  ];
  g.add(mesh(lathe(torsoProfile, 24), furMat, 0, 0, -2.0));

  // Cream stitched belly patch (chunky raised dome on front)
  const patch = mesh(cyl(8.4, 8.6, 2.6, 24), bellyMat, 0, 14.0, 11.4);
  patch.rotation.x = Math.PI / 2 - 0.14;
  patch.scale.set(0.95, 1, 1.15);
  g.add(patch);

  // Stitched cross-marks around the belly patch
  const stitchGeo = box(0.42, 1.35, 0.35, 0.06);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const sx = Math.cos(a) * 7.2;
    const sy = 14.0 + Math.sin(a) * 8.6;
    const sz = 12.68 - Math.sin(a) * 0.18;
    const st = mesh(stitchGeo, stitchMat, sx, sy, sz);
    st.rotation.z = a + Math.PI / 2;
    st.rotation.x = -0.14;
    g.add(st);
  }

  // Round tail at rear (reaching z = -19.0)
  const tailProfile = [[0, 0], [2.4, 0.2], [3.4, 1.8], [2.8, 3.6], [1.2, 4.4], [0, 4.5]];
  const tail = mesh(lathe(tailProfile, 20), furMat, 0, 5.2, -14.5);
  tail.rotation.x = -Math.PI / 2;
  g.add(tail);

  // Two chunky sitting legs reaching forward to z = +19.0, resting on y = 0
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(sx * 9.8, 4.6, 3.8);
    leg.rotation.y = sx * 0.28;

    const thigh = mesh(cyl(4.4, 5.2, 13.4, 22), furMat, 0, 0, 6.4);
    thigh.rotation.x = Math.PI / 2;
    leg.add(thigh);

    // Rounded foot paw resting on y = 0
    const paw = mesh(cyl(4.8, 4.8, 4.2, 22), furMat, 0, 0.2, 13.2);
    paw.rotation.x = Math.PI / 2;
    paw.scale.set(0.95, 1, 1.02);
    leg.add(paw);

    // Cream sole pad & three toe beans on front of paw
    const sole = mesh(cyl(3.2, 3.2, 0.35, 20), bellyMat, 0, -0.4, 15.3);
    sole.rotation.x = Math.PI / 2;
    leg.add(sole);
    for (const tx of [-1.7, 0, 1.7]) {
      const toe = mesh(cyl(0.82, 0.82, 0.35, 20), bellyMat, tx, 2.2 + (tx === 0 ? 0.3 : 0), 15.3);
      toe.rotation.x = Math.PI / 2;
      leg.add(toe);
    }

    g.add(leg);
  }

  // Two chubby arms reaching outer width x = +-20.0
  for (const sx of [-1, 1]) {
    const armPts = [
      [sx * 10.2, 24.5, -1.5],
      [sx * 14.8, 20.5, 1.0],
      [sx * 16.0, 15.2 + (sx > 0 ? 1.2 : 0), 4.5],
    ];
    g.add(mesh(wire(armPts, 3.85, 16, 12), furMat));
    const hand = mesh(lathe([[0, -3.6], [2.8, -2.8], [3.95, 0], [3.4, 2.4], [1.6, 3.5], [0, 3.7]], 20),
      furMat, sx * 16.05, 15.1 + (sx > 0 ? 1.2 : 0), 4.55);
    g.add(hand);
  }

  // Big plush head (centered at y = 37.5, slightly tilted for charm)
  const head = new THREE.Group();
  head.position.set(0, 37.5, -0.5);
  head.rotation.z = 0.05;

  const headProfile = [
    [0, -10.2], [6.5, -9.2], [10.8, -4.5], [11.6, 0],
    [10.8, 5.2], [7.2, 9.4], [0, 10.8],
  ];
  head.add(mesh(lathe(headProfile, 24), furMat));

  // Cream muzzle snout
  const muzzleProfile = [[0, 0], [4.8, 0.2], [4.4, 2.4], [2.8, 4.0], [0, 4.4]];
  const muzzle = mesh(lathe(muzzleProfile, 20), bellyMat, 0, -2.4, 9.2);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.scale.set(1.18, 1, 0.92);
  head.add(muzzle);

  // Dark nose & stitched mouth
  const nose = mesh(cyl(1.45, 1.15, 1.1, 20), noseMat, 0, -1.1, 13.4);
  nose.rotation.x = Math.PI / 2;
  nose.scale.set(1.3, 1, 0.85);
  head.add(nose);
  head.add(mesh(box(0.35, 1.6, 0.3, 0.06), stitchMat, 0, -2.6, 13.55));
  head.add(mesh(wire([[-1.4, -3.2, 13.35], [0, -3.65, 13.55], [1.4, -3.2, 13.35]], 0.2, 10, 6), stitchMat));

  // Glossy ink button eyes with tiny cream glint
  for (const sx of [-1, 1]) {
    const eye = mesh(cyl(1.25, 1.25, 0.9, 20), noseMat, sx * 4.2, 2.2, 10.6);
    eye.rotation.x = Math.PI / 2;
    eye.rotation.y = sx * 0.28;
    head.add(eye);
  }

  // Ears reaching y = 52.0 (left ear upright, right ear bent forward & outward)
  for (const sx of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(sx * 7.8, 9.4, -0.4);
    if (sx < 0) {
      // Slightly bent ear
      ear.rotation.x = 0.52;
      ear.rotation.z = 0.38;
    } else {
      ear.rotation.z = -0.25;
    }
    const earOuter = mesh(cyl(4.2, 4.2, 2.2, 22), furMat, 0, 0.9, 0);
    earOuter.rotation.x = Math.PI / 2;
    ear.add(earOuter);

    const earInner = mesh(cyl(2.45, 2.45, 0.35, 20), bellyMat, 0, 0.9, 1.05);
    earInner.rotation.x = Math.PI / 2;
    ear.add(earInner);
    head.add(ear);
  }

  g.add(head);

  // Bow tie under the chin
  const bow = new THREE.Group();
  bow.position.set(0, 27.2, 9.4);
  bow.rotation.x = -0.15;
  const wingPts = [[0, -0.9], [4.2, -2.3], [4.6, 0], [4.2, 2.3], [0, 0.9]];
  const wingGeo = slab(wingPts, 1.2, 0.16);
  bow.add(mesh(wingGeo, bowMat, 0.4, 0, -0.6));
  const leftWing = mesh(wingGeo, bowMat, -0.4, 0, 0.6);
  leftWing.rotation.y = Math.PI;
  bow.add(leftWing);
  bow.add(mesh(box(1.9, 2.0, 1.7, 0.35), bowMat, 0, 0, 0));
  g.add(bow);

  return g;
}

/** Friendly long-necked wooden dinosaur along x: 46 long, 40 tall, 14 deep. */
export function dino() {
  const g = new THREE.Group();
  const woodMat = paint(PALETTE.wood, WOOD_OPTS);
  const tealMat = paint(PALETTE.teal, PAINT_OPTS);
  const sunMat = paint(PALETTE.sunflower, PAINT_OPTS);
  const creamMat = paint(PALETTE.cream, PAINT_OPTS);
  const inkMat = paint(PALETTE.ink, PAINT_OPTS);

  // Continuous wooden silhouette: sweeping tail (-23) -> rounded back -> long neck -> snout (+23, top y=40)
  const b = 0.55;
  const bodyPts = [
    [-22.45, 9.2],
    [-16.0, 8.2],
    [-10.0, 7.6],
    [4.0, 7.6],
    [9.5, 9.0],
    [13.8, 16.5],
    [15.6, 26.5],
    [16.2, 33.8],
    [18.8, 35.2],
    [22.45, 34.4],
    [22.45, 37.8],
    [19.2, 39.45],
    [15.2, 39.45],
    [12.2, 36.8],
    [10.2, 26.5],
    [7.2, 19.8],
    [-1.5, 21.8],
    [-9.5, 19.4],
    [-15.5, 14.2],
    [-22.45, 11.4],
  ];
  g.add(mesh(slab(bodyPts, 8.2, b), woodMat, 0, 0, -4.1));

  // Four chunky wooden legs resting on y = 0, outer depth z = +-7.0
  for (const lx of [-6.8, 4.6]) {
    for (const sz of [-1, 1]) {
      const leg = mesh(cyl(2.2, 2.55, 9.4, 20), woodMat, lx, 4.7, sz * 4.45);
      g.add(leg);
      const foot = mesh(cyl(2.45, 2.65, 1.5, 20), tealMat, lx, 0.75, sz * 4.45);
      g.add(foot);
      const peg = mesh(cyl(1.15, 1.15, 0.4, 20), sunMat, lx, 7.8, sz * 6.85);
      peg.rotation.x = Math.PI / 2;
      g.add(peg);
    }
  }

  // Friendly dorsal plates along neck and back
  const plates = [
    [-7.2, 20.6, 0.25, 2.0],
    [-2.5, 21.9, 0.05, 2.3],
    [2.5, 21.5, -0.2, 2.1],
    [7.5, 20.6, -0.75, 1.8],
    [10.3, 25.8, -1.15, 1.6],
    [11.8, 31.4, -1.3, 1.4],
  ];
  for (let i = 0; i < plates.length; i++) {
    const [px, py, rot, sc] = plates[i];
    const platePts = [[-1.3 * sc, 0], [0, 2.0 * sc], [1.3 * sc, 0]];
    const plate = mesh(slab(platePts, 2.6, 0.2), i % 2 === 0 ? tealMat : sunMat, px, py, -1.3);
    plate.rotation.z = rot;
    g.add(plate);
  }

  // Side spots & friendly eyes on both +z and -z sides
  for (const sz of [-1, 1]) {
    g.add(mesh(cyl(2.1, 2.1, 0.2, 20), tealMat, -2.5, 15.2, sz * 4.68).rotateX(Math.PI / 2));
    g.add(mesh(cyl(1.3, 1.3, 0.2, 20), sunMat, 1.2, 13.5, sz * 4.68).rotateX(Math.PI / 2));

    const eyeWhite = mesh(cyl(1.15, 1.15, 0.22, 20), creamMat, 17.2, 36.6, sz * 4.68);
    eyeWhite.rotation.x = Math.PI / 2;
    g.add(eyeWhite);
    const pupil = mesh(cyl(0.62, 0.62, 0.22, 20), inkMat, 17.4, 36.6, sz * 4.78);
    pupil.rotation.x = Math.PI / 2;
    g.add(pupil);
  }

  return g;
}

/** Rocket night light: base radius 11, 58 tall, 3 fins, glowing round windows. */
export function rocketLamp() {
  const g = new THREE.Group();
  const bodyMat = paint(PALETTE.cream, PAINT_OPTS);
  const redMat = paint(PALETTE.red, PAINT_OPTS);
  const inkMat = paint(PALETTE.ink, PAINT_OPTS);
  const brassMat = paint(PALETTE.brass, BRASS_OPTS);
  const glowMat = paint(PALETTE.glow, GLOW_OPTS);

  // Heavy circular base resting on y = 0 (radius 11)
  const baseProfile = [
    [0, 0], [11.0, 0], [11.0, 1.3], [10.3, 2.2],
    [8.2, 2.9], [7.2, 3.6], [0, 3.6],
  ];
  g.add(mesh(lathe(baseProfile, 28), inkMat));

  // Toggle button on front of base
  g.add(mesh(cyl(1.0, 1.15, 1.0, 20), redMat, 0, 2.9, 8.6));

  // Thruster nozzle pedestal connecting base to fuselage
  const nozzleProfile = [
    [0, 3.4], [5.8, 3.4], [4.9, 5.8], [3.6, 8.2], [4.8, 10.0], [0, 10.0],
  ];
  g.add(mesh(lathe(nozzleProfile, 24), inkMat));

  // Cream lower/mid fuselage (y: 9.5 .. 42.5)
  const bodyProfile = [
    [0, 9.5], [5.2, 9.5], [7.2, 14.5], [8.3, 22.0],
    [8.2, 30.0], [7.1, 37.5], [5.8, 42.5], [0, 42.5],
  ];
  g.add(mesh(lathe(bodyProfile, 28), bodyMat));

  // Red nose cone peaking at y = 58.0
  const noseProfile = [
    [0, 42.2], [5.92, 42.2], [4.6, 47.5], [2.8, 52.5],
    [1.1, 56.2], [0.3, 57.6], [0, 58.0],
  ];
  g.add(mesh(lathe(noseProfile, 28), redMat));

  // Raised collar rings (0.08 proud)
  g.add(mesh(lathe([[5.72, 41.6], [6.05, 41.9], [6.05, 42.8], [5.72, 43.0]], 26), brassMat));
  g.add(mesh(lathe([[5.1, 9.3], [5.5, 9.6], [5.5, 10.6], [5.1, 10.9]], 26), redMat));

  // Three swept fins reaching radius 11 and resting solidly on the base
  const finPts = [
    [4.4, 3.2],
    [10.75, 2.5],
    [10.75, 7.0],
    [8.4, 15.0],
    [6.6, 20.5],
    [4.4, 20.5],
  ];
  const finGeo = slab(finPts, 1.3, 0.22);
  for (let i = 0; i < 3; i++) {
    const holder = new THREE.Group();
    holder.rotation.y = (i * Math.PI * 2) / 3;
    holder.add(mesh(finGeo, redMat, 0, 0, -0.65));
    g.add(holder);
  }

  // Three glowing round porthole windows facing +z and angled sides
  const windowConfigs = [
    { az: 0, y: 29.5, rOut: 2.85, rGlass: 1.95 },
    { az: (Math.PI * 2) / 3, y: 25.0, rOut: 2.45, rGlass: 1.65 },
    { az: (-Math.PI * 2) / 3, y: 25.0, rOut: 2.45, rGlass: 1.65 },
  ];
  for (const w of windowConfigs) {
    const win = new THREE.Group();
    win.rotation.y = w.az;
    const hullR = w.y > 27 ? 8.15 : 8.28;
    const frame = mesh(cyl(w.rOut, w.rOut * 1.08, 1.1, 24), brassMat, 0, w.y, hullR - 0.1);
    frame.rotation.x = Math.PI / 2;
    win.add(frame);

    const glass = mesh(cyl(w.rGlass, w.rGlass, 1.26, 24), glowMat, 0, w.y, hullR - 0.08);
    glass.rotation.x = Math.PI / 2;
    win.add(glass);

    g.add(win);
  }

  return g;
}

/** Five coloured rings on a wooden post: radius 13 at bottom, 34 tall. */
export function ringStack() {
  const g = new THREE.Group();
  const woodMat = paint(PALETTE.wood, WOOD_OPTS);

  // Rounded wooden base radius 13
  const baseProfile = [
    [0, 0], [11.2, 0], [12.7, 0.8], [13.0, 2.1],
    [12.4, 3.3], [10.6, 4.1], [0, 4.1],
  ];
  g.add(mesh(lathe(baseProfile, 28), woodMat));

  // Tapered wooden post rising to y = 34.0 with finial cap
  const postProfile = [
    [0, 3.8], [3.2, 3.8], [2.4, 29.5], [2.95, 31.2],
    [2.85, 32.8], [1.7, 33.8], [0, 34.0],
  ];
  g.add(mesh(lathe(postProfile, 24), woodMat));

  // Five coloured rings stacked from bottom (y=4.1) to y=29.1
  const ringConfigs = [
    { color: PALETTE.red, rOut: 12.6, rIn: 3.3, ox: 0.15, oz: -0.1 },
    { color: PALETTE.sunflower, rOut: 11.0, rIn: 3.1, ox: -0.2, oz: 0.15 },
    { color: PALETTE.teal, rOut: 9.4, rIn: 2.9, ox: 0.1, oz: 0.2 },
    { color: PALETTE.violet, rOut: 7.9, rIn: 2.75, ox: -0.12, oz: -0.15 },
    { color: PALETTE.mint, rOut: 6.4, rIn: 2.6, ox: 0.08, oz: 0.05 },
  ];

  const ringH = 5.0;
  for (let i = 0; i < ringConfigs.length; i++) {
    const cfg = ringConfigs[i];
    const rMid = (cfg.rOut + cfg.rIn) / 2;
    const hw = (cfg.rOut - cfg.rIn) / 2;
    const hh = ringH / 2;
    const profile = [
      [rMid - hw * 0.7, -hh],
      [rMid + hw * 0.7, -hh],
      [cfg.rOut, -hh * 0.45],
      [cfg.rOut, hh * 0.45],
      [rMid + hw * 0.7, hh],
      [rMid - hw * 0.7, hh],
      [cfg.rIn, hh * 0.45],
      [cfg.rIn, -hh * 0.45],
      [rMid - hw * 0.7, -hh],
    ];
    const ringMat = paint(cfg.color, PAINT_OPTS);
    g.add(mesh(lathe(profile, 26), ringMat, cfg.ox, 4.1 + hh + i * ringH, cfg.oz));
  }

  return g;
}

/** Wooden bowling pin: 2.6 wide, 8 tall, red neck stripes. Knock-over (<900 tris). */
export function bowlingPin() {
  const g = new THREE.Group();
  const creamMat = paint(PALETTE.cream, PAINT_OPTS);
  const redMat = paint(PALETTE.red, PAINT_OPTS);

  // 10-segment lathe * 20 sides = 400 tris
  const pinProfile = [
    [0, 0],
    [0.82, 0],
    [1.18, 1.3],
    [1.3, 2.5],
    [1.12, 3.8],
    [0.64, 5.0],
    [0.58, 5.9],
    [0.78, 6.7],
    [0.72, 7.5],
    [0.4, 7.9],
    [0, 8.0],
  ];
  g.add(mesh(lathe(pinProfile, 20), creamMat));

  // Two red neck stripes proud by >= 0.06 (2 * 80 = 160 tris -> total 560 tris)
  g.add(mesh(cyl(0.68, 0.7, 0.34, 20), redMat, 0, 5.18, 0));
  g.add(mesh(cyl(0.67, 0.65, 0.34, 20), redMat, 0, 5.75, 0));

  return g;
}

/** Two-tone toy ball with a raised stripe: 5 diameter. Knock-over (<900 tris). */
export function toyBall(color = PALETTE.red) {
  const g = new THREE.Group();
  const primaryMat = paint(color, PAINT_OPTS);
  const secondaryColor = color.toUpperCase() === PALETTE.cream ? PALETTE.teal : PALETTE.cream;
  const secondaryMat = paint(secondaryColor, PAINT_OPTS);
  const stripeColor = color.toUpperCase() === PALETTE.sunflower ? PALETTE.violet : PALETTE.sunflower;
  const stripeMat = paint(stripeColor, PAINT_OPTS);

  const r = 2.5;
  const ball = new THREE.Group();
  ball.position.set(0, 2.5, 0);
  ball.rotation.z = 0.32;

  const hemiPts = (sign) => {
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * (Math.PI / 2);
      pts.push([Math.cos(a) * r, sign * Math.sin(a) * r]);
    }
    return sign > 0 ? pts : pts.reverse();
  };

  // Two hemispheres (2 * 240 = 480 tris) + raised stripe (120 tris) = 600 tris total
  ball.add(mesh(lathe(hemiPts(-1), 20), primaryMat));
  ball.add(mesh(lathe(hemiPts(1), 20), secondaryMat));

  const stripeProfile = [
    [r - 0.04, -0.34],
    [2.56, -0.26],
    [2.56, 0.26],
    [r - 0.04, 0.34],
  ];
  ball.add(mesh(lathe(stripeProfile, 20), stripeMat));

  g.add(ball);
  return g;
}

/** Wooden toy tree on a round foot: radius 6, 20 tall, kind 0 cone, 1 ball, 2 stacked discs. */
export function toyTree(kind = 0) {
  const g = new THREE.Group();
  const woodMat = paint(PALETTE.wood, WOOD_OPTS);
  const tealMat = paint(PALETTE.teal, PAINT_OPTS);
  const mintMat = paint(PALETTE.mint, PAINT_OPTS);
  const sunMat = paint(PALETTE.sunflower, PAINT_OPTS);

  // Round wooden foot
  const footProfile = [
    [0, 0], [4.6, 0], [4.6, 0.9], [4.1, 1.5], [1.6, 1.8], [0, 1.8],
  ];
  g.add(mesh(lathe(footProfile, 24), woodMat));

  const variant = Math.abs(Math.floor(kind)) % 3;

  if (variant === 0) {
    // Trunk + single turned pine cone (radius 6, top y = 20)
    g.add(mesh(cyl(1.15, 1.45, 5.2, 20), woodMat, 0, 4.1, 0));
    const coneProfile = [
      [0, 5.8], [5.8, 5.8], [6.0, 6.2], [5.5, 7.6],
      [3.2, 13.8], [1.1, 19.2], [0.45, 19.85], [0, 20.0],
    ];
    g.add(mesh(lathe(coneProfile, 24), tealMat));
    g.add(mesh(cyl(1.5, 1.5, 0.45, 20), sunMat, 0, 5.65, 0));
  } else if (variant === 1) {
    // Trunk + round lollipop crown (radius 6, top y = 20)
    g.add(mesh(cyl(1.15, 1.45, 7.8, 20), woodMat, 0, 5.4, 0));
    const ballProfile = [];
    for (let i = 0; i <= 12; i++) {
      const a = -Math.PI / 2 + (i / 12) * Math.PI;
      ballProfile.push([Math.max(0, Math.cos(a) * 5.9), 14.0 + Math.sin(a) * 6.0]);
    }
    g.add(mesh(lathe(ballProfile, 24), mintMat));
    g.add(mesh(lathe([[5.82, 13.5], [6.0, 13.7], [6.0, 14.3], [5.82, 14.5]], 24), tealMat));
  } else {
    // Trunk + 3 stacked wooden discs (radius 6 at bottom, top y = 20)
    g.add(mesh(cyl(1.1, 1.4, 17.6, 20), woodMat, 0, 10.4, 0));
    const discs = [
      { r: 6.0, y: 6.0, h: 3.4, mat: tealMat },
      { r: 4.5, y: 10.8, h: 3.2, mat: mintMat },
      { r: 3.0, y: 15.2, h: 3.0, mat: sunMat },
    ];
    for (const d of discs) {
      const p = [
        [0, -d.h / 2], [d.r * 0.88, -d.h / 2], [d.r, -d.h * 0.15],
        [d.r, d.h * 0.25], [d.r * 0.82, d.h / 2], [0, d.h / 2],
      ];
      g.add(mesh(lathe(p, 24), d.mat, 0, d.y, 0));
    }
    g.add(mesh(lathe([[0, 16.5], [1.6, 16.5], [1.3, 18.4], [0.6, 19.7], [0, 20.0]], 20), tealMat));
  }

  return g;
}

/** Curved toy street lamp post: 24 tall, foot radius 2, arm reaching 7 toward +x, glowing head. */
export function streetLamp() {
  const g = new THREE.Group();
  const postMat = paint(PALETTE.ink, PAINT_OPTS);
  const brassMat = paint(PALETTE.brass, BRASS_OPTS);
  const glowMat = paint(PALETTE.glow, GLOW_OPTS);

  // Turned foot radius 2 resting on y = 0
  const footProfile = [
    [0, 0], [2.0, 0], [2.0, 0.7], [1.55, 1.3],
    [1.1, 2.3], [0.75, 3.2], [0, 3.2],
  ];
  g.add(mesh(lathe(footProfile, 24), postMat));

  // Curved swan-neck post peaking at y = 24.0 and reaching x = 5.6 (head outer x = 7.0)
  const postPts = [
    [0, 3.0, 0],
    [0, 11.0, 0],
    [0, 18.5, 0],
    [0.5, 21.8, 0],
    [2.0, 23.45, 0],
    [4.0, 23.5, 0],
    [5.4, 22.3, 0],
    [5.6, 20.8, 0],
  ];
  g.add(mesh(wire(postPts, 0.48, 28, 12), postMat));

  // Decorative collar ring midway up post
  g.add(mesh(cyl(0.85, 0.95, 0.7, 20), brassMat, 0, 12.0, 0));

  // Lamp head centered at x = 5.6 (hood radius 1.4 -> outer edge at x = 7.0)
  const hoodProfile = [
    [0, 21.2], [0.65, 21.2], [0.9, 20.5], [1.4, 19.6],
    [1.3, 19.4], [0.65, 20.1], [0, 20.1],
  ];
  g.add(mesh(lathe(hoodProfile, 22), postMat, 5.6, 0, 0));
  g.add(mesh(cyl(0.7, 0.75, 0.55, 20), brassMat, 5.6, 21.0, 0));

  // Warm glowing bulb (glow 5, #FFD9A0)
  const bulbProfile = [
    [0, 20.1], [0.62, 20.0], [0.95, 19.1], [0.85, 18.3], [0.4, 17.9], [0, 17.8],
  ];
  g.add(mesh(lathe(bulbProfile, 20), glowMat, 5.6, 0, 0));

  return g;
}

/** Wooden xylophone along x: 60 long, 26 deep at -x narrowing to 14 at +x, 8 bars top at y=2.6, 2 mallets. */
export function xylophone() {
  const g = new THREE.Group();
  const woodMat = paint(PALETTE.wood, WOOD_OPTS);
  const creamMat = paint(PALETTE.cream, { rough: 0.85 });
  const brassMat = paint(PALETTE.brass, BRASS_OPTS);
  const malletHeadMat = paint(PALETTE.red, PAINT_OPTS);

  // Feet resting on y = 0 (at x = +-26)
  for (const [fx, fz] of [[-26.5, -10.8], [-26.5, 10.8], [26.5, -5.2], [26.5, 5.2]]) {
    g.add(mesh(cyl(1.15, 1.35, 0.65, 20), woodMat, fx, 0.325, fz));
  }

  // Tapered trapezoid wooden frame (main bars section x: -25.4..+30, plus stepped -x mallet tray)
  const frameOuter = [
    [-25.4, -12.54],
    [30.0, -7.0],
    [30.0, 7.0],
    [-25.4, 12.54],
    [-25.4, 9.5],
    [27.2, 4.4],
    [27.2, -4.4],
    [-25.4, -9.5],
  ];
  const frame = mesh(slab(frameOuter, 1.35, 0), woodMat, 0, 0.6, 0);
  frame.rotation.x = -Math.PI / 2;
  g.add(frame);

  // Stepped wooden tray at low (-x) end (top at y = 1.36 so resting mallets stay <= y = 2.60)
  const trayPts = [
    [-30.0, -13.0],
    [-25.4, -12.54],
    [-25.4, 12.54],
    [-30.0, 13.0],
  ];
  const tray = mesh(slab(trayPts, 0.76, 0), woodMat, 0, 0.6, 0);
  tray.rotation.x = -Math.PI / 2;
  g.add(tray);

  // Inner rail ledges supporting the bars (running along tapered sides)
  const railAngle = Math.atan2(6, 60);
  for (const sz of [-1, 1]) {
    const rail = mesh(box(54.0, 0.35, 1.6, 0.08), creamMat, 1.8, 1.98, sz * 8.32);
    rail.rotation.y = sz * railAngle;
    g.add(rail);
  }

  // Eight coloured bars with top surface at exact y = 2.60
  const barColors = [
    PALETTE.red,
    PALETTE.sunflower,
    PALETTE.mint,
    PALETTE.teal,
    PALETTE.violet,
    PALETTE.red,
    PALETTE.sunflower,
    PALETTE.teal,
  ];
  const barH = 0.54;
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const bx = -22.2 + t * 45.2;
    const halfDepthAtX = 13.0 - ((bx + 30.0) / 60.0) * 6.0;
    const barLen = (halfDepthAtX - 1.4) * 2;
    const barW = 4.8 - t * 0.65;

    const barMat = paint(barColors[i], PAINT_OPTS);
    const bar = mesh(box(barW, barH, barLen, 0.14), barMat, bx, 2.6 - barH / 2, 0);
    g.add(bar);

    // Two small brass mounting pins proud by 0.06
    const pinZ = barLen * 0.34;
    for (const sz of [-1, 1]) {
      g.add(mesh(cyl(0.28, 0.28, 0.16, 20), brassMat, bx, 2.6, sz * pinZ));
    }
  }

  // Two mallets resting neatly side-by-side on the -x wooden tray (ball top at y = 2.60)
  const addMallet = (x, z, rotY) => {
    const m = new THREE.Group();
    m.position.set(x, 1.36, z);
    m.rotation.y = rotY;
    const shaft = mesh(cyl(0.24, 0.24, 13.6, 20), woodMat, 0, 0.43, 0);
    shaft.rotation.x = Math.PI / 2 - 0.028;
    m.add(shaft);
    const ballProfile = [];
    for (let i = 0; i <= 8; i++) {
      const a = -Math.PI / 2 + (i / 8) * Math.PI;
      ballProfile.push([Math.max(0, Math.cos(a) * 0.62), Math.sin(a) * 0.62]);
    }
    m.add(mesh(lathe(ballProfile, 20), malletHeadMat, 0, 0.62, 6.8));
    g.add(m);
  };

  addMallet(-28.4, -1.6, 0.04);
  addMallet(-26.5, 1.8, -0.05);

  return g;
}

/** Highway sign gantry spanning road along z: 26 wide between posts, 20 tall, green signs + warning lamps. */
export function gantry() {
  const g = new THREE.Group();
  const inkMat = paint(PALETTE.ink, PAINT_OPTS);
  const creamMat = paint(PALETTE.cream, PAINT_OPTS);
  const greenMat = paint(PALETTE.green, PAINT_OPTS);
  const lampMat = paint(PALETTE.glow, GLOW_OPTS);
  const brassMat = paint(PALETTE.brass, BRASS_OPTS);

  // Two side posts with 26.0 clear width between inner faces (x = -13..+13)
  const postR = 1.1;
  const postX = 13.0 + postR;
  for (const sx of [-1, 1]) {
    // Plinth foot resting on y = 0 (inner face at x = +-13.0)
    g.add(mesh(box(2.8, 1.6, 4.2, 0.2), inkMat, sx * 14.4, 0.8, 0));
    // Vertical column up to top crossbeam
    g.add(mesh(cyl(postR, postR, 16.0, 22), inkMat, sx * postX, 9.6, 0));
    // Decorative collar rings
    for (const cy of [2.0, 9.5, 14.2]) {
      g.add(mesh(cyl(postR + 0.18, postR + 0.18, 0.45, 22), brassMat, sx * postX, cy, 0));
    }
  }

  // Overhead truss crossbeam spanning across both posts (y: 14.0 .. 17.6, depth 1.4)
  g.add(mesh(box(30.8, 0.9, 1.4, 0.16), inkMat, 0, 14.45, 0));
  g.add(mesh(box(30.8, 0.9, 1.4, 0.16), inkMat, 0, 17.15, 0));
  for (let ix = -11.5; ix <= 11.5; ix += 4.6) {
    g.add(mesh(box(0.65, 2.4, 1.1, 0.08), inkMat, ix, 15.8, 0));
  }

  // Two green highway sign boards mounted back-to-back on +z and -z of crossbeam
  const arrowStraight = [
    [-0.55, -2.0], [0.55, -2.0], [0.55, 0.4],
    [1.6, 0.4], [0, 2.2], [-1.6, 0.4], [-0.55, 0.4],
  ];
  const arrowRight = [
    [-0.55, -2.0], [0.55, -2.0], [0.55, 0.1],
    [1.65, 1.1], [2.15, 0.4], [2.4, 2.2], [0.6, 1.95], [1.1, 1.45],
    [0.0, 0.45], [-0.55, 0.45],
  ];

  const signPositions = [-5.8, 5.8];
  for (let i = 0; i < signPositions.length; i++) {
    const sx = signPositions[i];
    const sign = new THREE.Group();
    sign.position.set(sx, 14.5, 0);

    // Central mounting brackets joining sign panels to truss
    for (const bx of [-3.2, 3.2]) {
      sign.add(mesh(box(0.8, 3.2, 1.8, 0.08), inkMat, bx, 0, 0));
    }

    const arrowPts = i === 0 ? arrowStraight : arrowRight;
    const arrowGeo = slab(arrowPts, 0.14, 0.02);
    for (const sz of [-1, 1]) {
      const panel = new THREE.Group();
      panel.position.z = sz * 0.92;
      if (sz < 0) panel.rotation.y = Math.PI;

      panel.add(mesh(box(10.2, 5.8, 0.45, 0.12), greenMat, 0, 0, 0));
      panel.add(mesh(box(9.6, 0.35, 0.16, 0.04), creamMat, 0, 2.55, 0.28));
      panel.add(mesh(box(9.6, 0.35, 0.16, 0.04), creamMat, 0, -2.55, 0.28));
      panel.add(mesh(box(0.35, 5.2, 0.16, 0.04), creamMat, -4.65, 0, 0.28));
      panel.add(mesh(box(0.35, 5.2, 0.16, 0.04), creamMat, 4.65, 0, 0.28));
      panel.add(mesh(arrowGeo, creamMat, 0, 0, 0.22));

      sign.add(panel);
    }

    g.add(sign);
  }

  // Two glowing warning lamps on top reaching y = 20.0
  for (const lx of [-11.5, 11.5]) {
    g.add(mesh(cyl(0.95, 1.15, 0.9, 20), inkMat, lx, 18.0, 0));
    const domeProfile = [];
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * (Math.PI / 2);
      domeProfile.push([Math.max(0, Math.cos(a) * 0.9), 18.4 + Math.sin(a) * 1.6]);
    }
    g.add(mesh(lathe(domeProfile, 20), lampMat, lx, 0, 0));
  }

  return g;
}
