// Giant sunny beach props (set 2), made in code for a cheerful toy-car racing game.
import * as THREE from 'three/webgpu';
import {
  box,
  cyl,
  lathe,
  mesh,
  paint,
  slab,
  starOutline,
  wire,
} from '../shapes.js';

const PAL = {
  sand: '#F2D6A2',
  wetSand: '#D6B076',
  cream: '#FFF9EE',
  white: '#FFFFFF',
  coral: '#FF614B',
  watermelon: '#EE4568',
  flamingo: '#FF5C8E',
  flamingoSoft: '#FF94B6',
  aqua: '#2EC4CE',
  mint: '#6BE0BA',
  sunny: '#FFD143',
  orange: '#FF8A1E',
  orangePulp: '#FFAE34',
  navy: '#223663',
  ink: '#1E2538',
  wood: '#9A6036',
  darkWood: '#6E3E1F',
  mahogany: '#7E4422',
  coco: '#5A361E',
  cocoMeat: '#FAF4E8',
  palm: '#3C9E58',
  gold: '#F2B830',
  brass: '#DDA028',
  pearl: '#FFF8F0',
  purple: '#8A48D6',
  purpleDark: '#6A2FB5',
  lilac: '#EAB6F0',
  ice: '#D8F6FF',
  ruby: '#E62E4D',
  emerald: '#28B865',
  sapphire: '#2E7BFF',
  cherry: '#D91E36',
  fudge: '#4F2A18',
  waffle: '#E2B06E',
  waffleRim: '#C78D46',
};

const ball = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
const torus = (R, r, radSegs = 16, tubSegs = 28) => new THREE.TorusGeometry(R, r, radSegs, tubSegs);

/** Build a smoothly tapered tube along a 3D point list using parallel-transport frames. */
function makeTaperedTube(points, rStart, rEnd, steps = 20, sides = 12, radiusFn = null) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const positions = [];
  const indices = [];

  let prevNormal = null;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const center = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();

    if (!prevNormal) {
      const ref = Math.abs(tangent.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      prevNormal = new THREE.Vector3().crossVectors(ref, tangent).normalize();
    } else {
      prevNormal = prevNormal
        .clone()
        .sub(tangent.clone().multiplyScalar(prevNormal.dot(tangent)))
        .normalize();
    }
    const binormal = new THREE.Vector3().crossVectors(tangent, prevNormal).normalize();
    const r = radiusFn ? radiusFn(t) : rStart + (rEnd - rStart) * t;

    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const ca = Math.cos(a) * r;
      const sa = Math.sin(a) * r;
      positions.push(
        center.x + prevNormal.x * ca + binormal.x * sa,
        center.y + prevNormal.y * ca + binormal.y * sa,
        center.z + prevNormal.z * ca + binormal.z * sa
      );
    }
  }

  for (let i = 0; i < steps; i++) {
    const r0 = i * sides;
    const r1 = (i + 1) * sides;
    for (let k = 0; k < sides; k++) {
      const kn = (k + 1) % sides;
      indices.push(r0 + k, r0 + kn, r1 + kn, r0 + k, r1 + kn, r1 + k);
    }
  }

  // Cap both ends cleanly
  const p0 = curve.getPoint(0);
  const startCenter = positions.length / 3;
  positions.push(p0.x, p0.y, p0.z);
  for (let k = 0; k < sides; k++) {
    indices.push(startCenter, (k + 1) % sides, k);
  }

  const p1 = curve.getPoint(1);
  const endCenter = positions.length / 3;
  const lastRing = steps * sides;
  positions.push(p1.x, p1.y, p1.z);
  for (let k = 0; k < sides; k++) {
    indices.push(endCenter, lastRing + k, lastRing + ((k + 1) % sides));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Build an upright surfboard BufferGeometry along +Y (y in [0, length]). */
function makeVerticalSurfboardGeometry(length, width, thick, tailUp = false) {
  const stations = 18;
  const ringSegs = 16;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= stations; i++) {
    const u = i / stations;
    const v = tailUp ? 1 - u : u;
    const y = u * length;

    let hw;
    if (v <= 0.08) {
      hw = width * 0.34 * (0.2 + 0.8 * Math.sin((v / 0.08) * (Math.PI / 2)));
    } else if (v >= 0.86) {
      hw = width * 0.32 * Math.cos(((v - 0.86) / 0.14) * (Math.PI / 2));
    } else {
      const t = (v - 0.08) / 0.78;
      hw = width * (0.34 + 0.16 * Math.sin(Math.pow(t, 0.85) * Math.PI));
    }

    const pinch = Math.sin(Math.pow(u, 0.75) * Math.PI);
    const ht = thick * 0.5 * (0.26 + 0.74 * pinch);
    const rockerZ = Math.pow(Math.abs(u - 0.45) * 1.8, 2) * 0.35;

    for (let k = 0; k < ringSegs; k++) {
      const a = (k / ringSegs) * Math.PI * 2;
      positions.push(Math.cos(a) * hw, y, Math.sin(a) * ht + rockerZ);
    }
  }

  for (let i = 0; i < stations; i++) {
    const r0 = i * ringSegs;
    const r1 = (i + 1) * ringSegs;
    for (let k = 0; k < ringSegs; k++) {
      const kn = (k + 1) % ringSegs;
      indices.push(r0 + k, r1 + k, r1 + kn, r0 + k, r1 + kn, r0 + kn);
    }
  }

  const botCenter = positions.length / 3;
  positions.push(0, 0, 0.18);
  for (let k = 0; k < ringSegs; k++) {
    indices.push(botCenter, (k + 1) % ringSegs, k);
  }

  const topCenter = positions.length / 3;
  const last = stations * ringSegs;
  positions.push(0, length, 0.25);
  for (let k = 0; k < ringSegs; k++) {
    indices.push(topCenter, last + k, last + ((k + 1) % ringSegs));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Build a rowboat hull shell (outer, inner, or stripe) along X with flat stern at -halfLen and pointed bow at +halfLen. */
function makeHullShellGeometry(halfLen, maxHalfBeam, midH, bowH, sternH, inset = 0, yLift = 0) {
  const xSteps = 18;
  const sSteps = 12;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= xSteps; i++) {
    const u = i / xSteps; // 0 = stern (-X), 1 = bow (+X)
    const x = -halfLen + inset + u * (halfLen * 2 - inset * 2.2);

    let beamShare;
    if (u < 0.2) {
      beamShare = 0.62 + 0.38 * Math.sin((u / 0.2) * (Math.PI / 2));
    } else if (u > 0.55) {
      const t = (u - 0.55) / 0.45;
      beamShare = Math.cos(Math.pow(t, 1.15) * (Math.PI / 2));
    } else {
      beamShare = 1.0;
    }

    const halfBeam = Math.max(0.02, maxHalfBeam * beamShare - inset);
    const sheerY =
      midH +
      Math.pow(Math.max(0, 1 - u / 0.45), 1.8) * (sternH - midH) +
      Math.pow(Math.max(0, (u - 0.45) / 0.55), 1.8) * (bowH - midH);
    const keelY = yLift + Math.pow(Math.max(0, (u - 0.65) / 0.35), 2) * 1.1 + Math.pow(Math.max(0, 1 - u / 0.22), 2) * 0.45;

    for (let j = 0; j <= sSteps; j++) {
      const v = j / sSteps; // 0 = -Z gunwale, 0.5 = keel, 1 = +Z gunwale
      const ang = (v - 0.5) * Math.PI;
      const z = Math.sin(ang) * halfBeam;
      const wallCurve = 1 - Math.pow(Math.cos(ang), 1.45);
      const y = keelY + wallCurve * Math.max(0.2, sheerY - keelY);
      positions.push(x, y, z);
    }
  }

  const stride = sSteps + 1;
  for (let i = 0; i < xSteps; i++) {
    for (let j = 0; j < sSteps; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j + 1;
      const d = (i + 1) * stride + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  // Stern transom cap at i = 0
  const sternCenter = positions.length / 3;
  positions.push(-halfLen + inset, (midH + sternH) * 0.55, 0);
  for (let j = 0; j < sSteps; j++) {
    indices.push(sternCenter, j + 1, j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// 1. surfboards(): 22 wide, 36 high, 11 deep
export function surfboards() {
  const g = new THREE.Group();
  const sandMat = paint(PAL.sand, { rough: 0.92 });
  const wetMat = paint(PAL.wetSand, { rough: 0.88 });
  const whiteMat = paint(PAL.white, { rough: 0.22, coat: 0.72 });
  const navyMat = paint(PAL.navy, { rough: 0.28, coat: 0.5 });
  const coralMat = paint(PAL.coral, { rough: 0.2, coat: 0.78 });
  const aquaMat = paint(PAL.aqua, { rough: 0.2, coat: 0.78 });
  const sunnyMat = paint(PAL.sunny, { rough: 0.22, coat: 0.75 });
  const melonMat = paint(PAL.watermelon, { rough: 0.22, coat: 0.75 });

  // Sculpted sand mound base (resting flat at y = 0)
  const mound = mesh(
    lathe(
      [
        [0, 3.8],
        [3.6, 3.3],
        [6.8, 2.0],
        [9.4, 0.5],
        [10.2, 0],
        [0, 0],
      ],
      24
    ),
    sandMat
  );
  mound.scale.set(1.02, 1, 0.54);
  g.add(mound);

  const collar = mesh(
    lathe(
      [
        [0, 1.3],
        [8.4, 1.0],
        [10.6, 0],
        [0, 0],
      ],
      24
    ),
    wetMat
  );
  collar.scale.set(1.02, 1, 0.52);
  g.add(collar);

  // Center board (tallest, reaches y = 36, coral red with twin white stripes + sunny star)
  const bCenter = new THREE.Group();
  bCenter.position.set(0, 1.3, 0.1);
  bCenter.rotation.set(0.04, 0.08, -0.05);
  bCenter.add(mesh(makeVerticalSurfboardGeometry(34.8, 6.6, 1.15, false), coralMat));

  for (const sx of [-0.95, 0.95]) {
    const stripe = mesh(box(0.75, 25.0, 1.24, 0.12), whiteMat, sx, 16.5, 0.2);
    bCenter.add(stripe);
  }
  const starGeo = starOutline(1.55, 0.68, 5);
  const starFront = mesh(slab(starGeo, 1.36, 0.04), sunnyMat, 0, 22.8, -0.58);
  bCenter.add(starFront);
  g.add(bCenter);

  // Left board (aqua with sunny & white horizontal retro bands, reaches x = -11)
  const bLeft = new THREE.Group();
  bLeft.position.set(-3.4, 1.2, -0.5);
  bLeft.rotation.set(-0.05, 0.28, 0.25);
  bLeft.add(mesh(makeVerticalSurfboardGeometry(31.2, 6.2, 1.1, false), aquaMat));

  for (const [by, bw, bMat] of [
    [13.5, 5.95, whiteMat],
    [16.0, 6.1, sunnyMat],
    [18.5, 6.0, whiteMat],
  ]) {
    bLeft.add(mesh(box(bw, 1.7, 1.32, 0.15), bMat, 0, by, 0.05));
  }
  const leftDot = mesh(cyl(1.25, 1.25, 1.34, 16), melonMat, 0, 23.0, 0.1);
  leftDot.rotation.x = Math.PI / 2;
  bLeft.add(leftDot);
  g.add(bLeft);

  // Right board (sunny yellow, inverted tail-up with 3 navy thruster fins at top, reaches x = +11)
  const bRight = new THREE.Group();
  bRight.position.set(3.5, 1.2, 0.5);
  bRight.rotation.set(0.06, -0.24, -0.27);
  bRight.add(mesh(makeVerticalSurfboardGeometry(29.8, 6.0, 1.1, true), sunnyMat));

  // Watermelon & navy center racing stripe
  bRight.add(mesh(box(1.75, 22.5, 1.3, 0.14), melonMat, 0, 15.2, 0.06));
  bRight.add(mesh(box(0.55, 21.5, 1.38, 0.08), navyMat, 0, 15.2, 0.06));

  // Three thruster fins near the upper tail
  const finGeo = slab(
    [
      [0, -1.8],
      [0, 1.8],
      [2.1, 1.2],
      [1.7, -1.4],
    ],
    0.26,
    0.04
  );
  const midFin = mesh(finGeo, navyMat, 0.13, 25.4, 0.45);
  midFin.rotation.y = -Math.PI / 2;
  bRight.add(midFin);
  for (const sx of [-1, 1]) {
    const sFin = mesh(finGeo, navyMat, sx * 1.45 + 0.13, 23.6, 0.4);
    sFin.rotation.y = -Math.PI / 2 + sx * 0.22;
    bRight.add(sFin);
  }
  g.add(bRight);

  return g;
}

// 2. iceStand(): 26 wide, 32 high, 16 deep
export function iceStand() {
  const g = new THREE.Group();
  const woodMat = paint(PAL.wood, { rough: 0.72 });
  const creamMat = paint(PAL.cream, { rough: 0.5 });
  const whiteMat = paint(PAL.white, { rough: 0.35, coat: 0.35 });
  const aquaMat = paint(PAL.aqua, { rough: 0.42, coat: 0.25 });
  const coralMat = paint(PAL.coral, { rough: 0.42, coat: 0.25 });
  const sunnyMat = paint(PAL.sunny, { rough: 0.38, coat: 0.3 });
  const melonMat = paint(PAL.watermelon, { rough: 0.26, coat: 0.6 });
  const mintMat = paint(PAL.mint, { rough: 0.26, coat: 0.6 });
  const waffleMat = paint(PAL.waffle, { rough: 0.75 });
  const waffleRimMat = paint(PAL.waffleRim, { rough: 0.8 });
  const fudgeMat = paint(PAL.fudge, { rough: 0.18, coat: 0.85 });
  const cherryMat = paint(PAL.cherry, { rough: 0.16, coat: 0.9 });
  const metalMat = paint(PAL.brass, { rough: 0.26, metal: 0.85 });

  // Boardwalk deck base (y = 0..1.2)
  g.add(mesh(box(24.0, 1.2, 14.0, 0.22), woodMat, 0, 0.6, -0.4));

  // Lower counter cabinet (y = 1.2..9.4)
  g.add(mesh(box(21.6, 8.2, 11.4, 0.2), creamMat, 0, 5.3, -0.6));

  // Aqua vertical accent pilasters on front & sides (proud by 0.08)
  for (const px of [-9.4, -5.8, 5.8, 9.4]) {
    g.add(mesh(box(1.1, 7.6, 0.2, 0.08), aquaMat, px, 5.3, 5.14));
  }
  for (const sx of [-1, 1]) {
    for (const pz of [-4.5, -0.6, 3.3]) {
      g.add(mesh(box(0.2, 7.6, 1.2, 0.08), aquaMat, sx * 10.84, 5.3, pz));
    }
  }

  // Front menu & logo sign on counter apron
  g.add(mesh(box(9.6, 4.4, 0.28, 0.14), coralMat, 0, 5.4, 5.18));
  g.add(mesh(box(8.4, 3.3, 0.16, 0.1), whiteMat, 0, 5.4, 5.34));
  g.add(mesh(slab(starOutline(1.05, 0.45, 5), 0.16, 0), sunnyMat, -2.5, 5.4, 5.36));
  g.add(mesh(box(3.8, 0.55, 0.16, 0.06), aquaMat, 1.4, 6.0, 5.36));
  g.add(mesh(box(3.2, 0.55, 0.16, 0.06), melonMat, 1.1, 4.8, 5.36));

  // Countertop slab (y = 9.4..10.3)
  g.add(mesh(box(23.0, 0.9, 13.0, 0.2), whiteMat, 0, 9.85, -0.2));

  // Items on the counter (y = 10.3)
  // 1) Ice cream tub showcase on left
  g.add(mesh(box(6.4, 1.3, 3.2, 0.16), aquaMat, -6.2, 10.95, 3.4));
  for (const [ix, iMat] of [
    [-7.9, melonMat],
    [-6.2, mintMat],
    [-4.5, sunnyMat],
  ]) {
    g.add(mesh(ball(0.75, 14, 12), iMat, ix, 11.7, 3.4));
  }
  // 2) Stack of waffle cones on center-right
  g.add(mesh(cyl(0.95, 1.1, 0.4, 14), metalMat, 2.2, 10.5, 3.8));
  for (let c = 0; c < 3; c++) {
    g.add(mesh(cyl(0.78, 0.15, 2.1, 14), waffleMat, 2.2, 11.55 + c * 0.55, 3.8));
  }
  // 3) Pastel cash register on right
  g.add(mesh(box(3.4, 2.1, 2.8, 0.16), sunnyMat, 7.6, 11.35, 2.4));
  g.add(mesh(box(2.6, 1.2, 0.3, 0.06), whiteMat, 7.6, 12.8, 2.0));

  // Corner posts & back wall (y = 10.3..19.3)
  for (const px of [-10.0, 10.0]) {
    for (const pz of [-5.6, 4.3]) {
      g.add(mesh(box(1.15, 9.0, 1.15, 0.15), aquaMat, px, 14.8, pz));
    }
  }
  g.add(mesh(box(20.0, 9.0, 0.9, 0.15), creamMat, 0, 14.8, -5.7));
  // Interior flavour board on back wall
  g.add(mesh(box(11.0, 4.4, 0.25, 0.12), coralMat, 0, 15.6, -5.15));
  for (const [bx, bMat] of [
    [-3.2, melonMat],
    [0, mintMat],
    [3.2, sunnyMat],
  ]) {
    g.add(mesh(box(2.4, 2.8, 0.14, 0.08), bMat, bx, 15.6, -5.0));
  }

  // Roof slab & parapet trim (y = 19.3..21.5, z in [-8.0, +6.4])
  g.add(mesh(box(24.4, 1.5, 14.4, 0.28), whiteMat, 0, 20.05, -0.8));
  g.add(mesh(box(22.6, 0.85, 12.2, 0.2), coralMat, 0, 21.15, -0.6));

  // Striped front awning (13 ribs spanning x = -13..+13 = 26 wide, projecting to z = +8.0)
  const ribW = 2.0;
  for (let i = 0; i < 13; i++) {
    const rx = -12.0 + i * ribW;
    const mat = i % 2 === 0 ? coralMat : whiteMat;
    const slope = mesh(box(ribW - 0.04, 0.52, 4.2, 0.12), mat, rx, 18.2, 6.0);
    slope.rotation.x = 0.56;
    g.add(slope);

    const valance = mesh(box(ribW - 0.06, 1.35, 0.42, 0.14), mat, rx, 16.45, 7.78);
    g.add(valance);
  }
  for (const sx of [-1, 1]) {
    g.add(mesh(wire([[sx * 10.1, 15.2, 4.6], [sx * 10.1, 16.8, 7.5]], 0.24, 12, 12), metalMat));
  }

  // Giant Ice Cream Cone on the roof (y = 21.4..32.0)
  g.add(mesh(cyl(3.4, 4.1, 0.9, 22), sunnyMat, 0, 21.85, -0.4));

  const coneHolder = new THREE.Group();
  coneHolder.position.set(0, 21.8, -0.4);
  coneHolder.rotation.z = -0.09;

  // Giant waffle cone pointing down into pedestal
  coneHolder.add(mesh(cyl(2.9, 0.3, 4.5, 22), waffleMat, 0, 2.25, 0));
  for (const [ry, rr] of [
    [1.45, 1.16],
    [2.65, 1.84],
    [3.85, 2.54],
  ]) {
    coneHolder.add(mesh(cyl(rr + 0.08, rr + 0.04, 0.3, 22), waffleRimMat, 0, ry, 0));
  }

  // Two huge glossy scoops (mint bottom + watermelon top)
  const botScoop = mesh(ball(3.1, 22, 14), mintMat, 0, 4.9, 0);
  botScoop.scale.set(1.04, 0.88, 1.04);
  coneHolder.add(botScoop);

  const topScoop = mesh(ball(2.4, 22, 14), melonMat, 0.15, 6.9, 0.12);
  topScoop.scale.set(1.02, 0.9, 1.02);
  coneHolder.add(topScoop);

  // Glossy hot fudge cap + bright cherry reaching y = 32.0
  const fudgeCap = mesh(
    lathe(
      [
        [0, 1.15],
        [1.45, 0.92],
        [2.18, 0.2],
        [2.22, -0.22],
        [1.85, -0.12],
        [0, 0.35],
      ],
      20
    ),
    fudgeMat,
    0.15,
    7.35,
    0.12
  );
  coneHolder.add(fudgeCap);

  coneHolder.add(mesh(ball(0.72, 16, 12), cherryMat, 0.2, 8.85, 0.16));
  const stem = mesh(wire([[0.2, 9.4, 0.16], [0.45, 9.95, 0.28], [0.88, 10.22, 0.32]], 0.1, 12, 12), fudgeMat);
  coneHolder.add(stem);

  g.add(coneHolder);
  return g;
}

// 3. flamingo(): 26 wide, 25 high, 28 deep
export function flamingo() {
  const g = new THREE.Group();
  const pinkMat = paint(PAL.flamingo, { rough: 0.16, coat: 0.85 });
  const softPinkMat = paint(PAL.flamingoSoft, { rough: 0.2, coat: 0.78 });
  const whiteMat = paint(PAL.white, { rough: 0.18, coat: 0.82 });
  const inkMat = paint(PAL.ink, { rough: 0.2, coat: 0.75 });

  // Main glossy swim ring resting flat on y = 0 (outer diameter 26, height 9.2)
  const ring = mesh(torus(8.4, 4.6, 18, 30), pinkMat, 0, 4.6, -0.4);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);

  // Subtle inflatable tail feathers puff at -z
  for (const [tx, ty, tz, rx, ry, rz] of [
    [0, 8.2, -11.4, -0.55, 0, 0],
    [-1.7, 7.6, -11.0, -0.45, 0.25, 0.2],
    [1.7, 7.6, -11.0, -0.45, -0.25, -0.2],
  ]) {
    const feather = mesh(
      lathe(
        [
          [0, 0],
          [1.55, 0.8],
          [1.85, 2.2],
          [1.1, 3.8],
          [0.35, 4.6],
          [0, 4.8],
        ],
        16
      ),
      pinkMat,
      tx,
      ty,
      tz
    );
    feather.rotation.set(rx, ry, rz);
    g.add(feather);
  }

  // Two plump folded wings on the sides (within x = ±13)
  for (const sx of [-1, 1]) {
    const wing = mesh(ball(3.6, 18, 12), pinkMat, sx * 10.6, 7.8, -1.6);
    wing.scale.set(0.55, 0.78, 1.35);
    wing.rotation.set(-0.22, sx * 0.2, sx * -0.28);
    g.add(wing);

    const wingAccent = mesh(ball(2.5, 16, 12), softPinkMat, sx * 11.2, 8.0, -1.8);
    wingAccent.scale.set(0.45, 0.62, 1.15);
    wingAccent.rotation.set(-0.22, sx * 0.2, sx * -0.28);
    g.add(wingAccent);
  }

  // Graceful S-curved inflatable neck rising from front of ring
  const neckPts = [
    [0, 7.5, 8.2],
    [0, 12.2, 10.0],
    [0, 17.6, 8.7],
    [0, 22.1, 9.8],
  ];
  g.add(mesh(makeTaperedTube(neckPts, 2.55, 1.8, 22, 18), pinkMat));

  // Round head & playful crest reaching y = 25.0
  const head = mesh(ball(2.55, 18, 14), pinkMat, 0, 22.35, 10.0);
  head.scale.set(0.96, 0.98, 1.06);
  g.add(head);

  const crest = mesh(
    lathe(
      [
        [0, 0],
        [0.72, 0.3],
        [0.45, 1.05],
        [0, 1.35],
      ],
      14
    ),
    softPinkMat,
    0,
    23.8,
    9.2
  );
  crest.rotation.x = -0.45;
  g.add(crest);

  // Curved flamingo beak: white bridge + dark hooked tip
  const beakUpperPts = [
    [0, 22.2, 12.0],
    [0, 21.85, 13.5],
    [0, 20.6, 14.0],
  ];
  g.add(mesh(makeTaperedTube(beakUpperPts, 1.32, 0.88, 12, 14), whiteMat));

  const beakTipPts = [
    [0, 20.75, 13.98],
    [0, 19.3, 13.85],
    [0, 18.55, 13.35],
  ];
  g.add(mesh(makeTaperedTube(beakTipPts, 0.9, 0.36, 12, 14), inkMat));

  // Friendly eyes on both sides of head
  for (const sx of [-1, 1]) {
    const eye = mesh(ball(0.68, 14, 12), whiteMat, sx * 1.72, 22.8, 11.2);
    eye.scale.set(0.65, 1.05, 0.95);
    g.add(eye);
    const pupil = mesh(ball(0.38, 12, 12), inkMat, sx * 2.02, 22.8, 11.5);
    pupil.scale.set(0.65, 1.0, 0.95);
    g.add(pupil);
    g.add(mesh(ball(0.14, 12, 12), whiteMat, sx * 2.18, 23.02, 11.68));
  }

  // Inflation valve plug on back-right of ring
  const plug = mesh(cyl(0.55, 0.65, 0.45, 12), whiteMat, 7.6, 8.2, -8.4);
  plug.rotation.x = -0.5;
  plug.rotation.z = -0.5;
  g.add(plug);

  return g;
}

// 4. lifeguard(): 18 wide, 34 high, 15 deep
export function lifeguard() {
  const g = new THREE.Group();
  const woodMat = paint(PAL.wood, { rough: 0.78 });
  const darkWoodMat = paint(PAL.darkWood, { rough: 0.82 });
  const whiteMat = paint(PAL.white, { rough: 0.46 });
  const aquaMat = paint(PAL.aqua, { rough: 0.42, coat: 0.25 });
  const redMat = paint(PAL.coral, { rough: 0.32, coat: 0.45 });
  const sunnyMat = paint(PAL.sunny, { rough: 0.4 });
  const navyMat = paint(PAL.navy, { rough: 0.5 });

  // 4 wooden footpads resting on y = 0 + battered stilts up to deck (y = 14.0)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(mesh(box(1.8, 0.55, 1.8, 0.12), darkWoodMat, sx * 6.0, 0.275, sz * 5.2 - 0.3));
      g.add(
        mesh(
          makeTaperedTube(
            [
              [sx * 6.0, 0.3, sz * 5.2 - 0.3],
              [sx * 5.1, 14.1, sz * 4.3 - 0.3],
            ],
            0.62,
            0.55,
            12,
            12
          ),
          woodMat
        )
      );
    }
  }

  // Diagonal X-bracing between stilts (sides & back)
  for (const sx of [-1, 1]) {
    g.add(mesh(wire([[sx * 5.8, 2.2, -5.2], [sx * 5.2, 12.2, 3.8]], 0.28, 12, 12), darkWoodMat));
    g.add(mesh(wire([[sx * 5.8, 2.2, 4.5], [sx * 5.2, 12.2, -4.5]], 0.28, 12, 12), darkWoodMat));
  }
  g.add(mesh(wire([[-5.8, 2.2, -5.2], [5.2, 12.2, -4.5]], 0.28, 12, 12), darkWoodMat));
  g.add(mesh(wire([[5.8, 2.2, -5.2], [-5.2, 12.2, -4.5]], 0.28, 12, 12), darkWoodMat));

  // Raised wooden deck (y = 13.5..14.5)
  g.add(mesh(box(14.4, 1.0, 12.8, 0.2), woodMat, 0, 14.0, 0.1));

  // Safety railings around deck (leaving front-right gap for ladder)
  const postPositions = [
    [-6.6, -5.7],
    [-2.2, -5.7],
    [2.2, -5.7],
    [6.6, -5.7],
    [-6.6, -1.8],
    [-6.6, 2.1],
    [-6.6, 5.9],
    [6.6, -1.8],
    [6.6, 2.1],
    [6.6, 5.9],
    [-2.6, 5.9],
    [1.2, 5.9],
  ];
  for (const [px, pz] of postPositions) {
    g.add(mesh(box(0.55, 3.8, 0.55, 0.08), whiteMat, px, 16.4, pz));
  }
  for (const ry of [16.2, 18.1]) {
    g.add(mesh(box(13.6, 0.36, 0.42, 0.08), whiteMat, 0, ry, -5.7));
    g.add(mesh(box(0.42, 0.36, 12.0, 0.08), whiteMat, -6.6, ry, 0.1));
    g.add(mesh(box(0.42, 0.36, 12.0, 0.08), whiteMat, 6.6, ry, 0.1));
    g.add(mesh(box(8.2, 0.36, 0.42, 0.08), whiteMat, -2.7, ry, 5.9));
  }

  // Angled wooden ladder on front-right (foot at y = 0, z = +7.4)
  for (const lx of [2.2, 5.4]) {
    g.add(mesh(wire([[lx, 0.25, 7.2], [lx, 14.2, 5.7]], 0.32, 12, 12), woodMat));
    g.add(mesh(cyl(0.45, 0.5, 0.5, 12), darkWoodMat, lx, 0.25, 7.2));
  }
  for (let r = 0; r < 8; r++) {
    const t = (r + 0.6) / 8.2;
    const ry = 0.25 + t * 13.7;
    const rz = 7.2 - t * 1.48;
    const rung = mesh(cyl(0.24, 0.24, 3.2, 12), sunnyMat, 3.8, ry, rz);
    rung.rotation.z = Math.PI / 2;
    g.add(rung);
  }

  // Lifeguard cabin (y = 14.5..24.5)
  g.add(mesh(box(10.8, 4.4, 8.2, 0.18), whiteMat, 0, 16.7, -1.0));
  g.add(mesh(box(11.1, 1.1, 8.5, 0.14), aquaMat, 0, 15.1, -1.0));
  // Cabin corner posts & upper header
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(mesh(box(0.95, 5.8, 0.95, 0.12), whiteMat, sx * 4.9, 21.6, sz * 3.6 - 1.0));
    }
  }
  g.add(mesh(box(10.8, 1.2, 8.2, 0.16), whiteMat, 0, 24.0, -1.0));
  g.add(mesh(box(10.6, 4.8, 0.75, 0.12), whiteMat, 0, 21.3, -4.75));
  // Dark interior bench silhouette inside open observation window
  g.add(mesh(box(8.8, 0.8, 2.2, 0.1), navyMat, 0, 18.6, -2.8));

  // Propped-up striped window shutters on sides (reaching x = ±9.0 = 18 wide!) & front
  for (const sx of [-1, 1]) {
    const sideShutter = mesh(box(3.8, 0.35, 6.2, 0.1), aquaMat, sx * 7.1, 22.8, -1.0);
    sideShutter.rotation.z = sx * -0.42;
    g.add(sideShutter);
    g.add(mesh(wire([[sx * 5.2, 19.2, -3.2], [sx * 8.4, 22.1, -3.2]], 0.14, 12, 12), woodMat));
    g.add(mesh(wire([[sx * 5.2, 19.2, 1.2], [sx * 8.4, 22.1, 1.2]], 0.14, 12, 12), woodMat));
  }
  const frontShutter = mesh(box(8.4, 0.35, 3.6, 0.1), aquaMat, 0, 23.0, 4.7);
  frontShutter.rotation.x = 0.42;
  g.add(frontShutter);

  // Pitched coastal roof (y = 24.5..28.5)
  for (const sz of [-1, 1]) {
    const slope = mesh(box(14.0, 0.65, 6.4, 0.16), aquaMat, 0, 26.4, sz * 2.5 - 1.0);
    slope.rotation.x = sz * 0.48;
    g.add(slope);
  }
  const ridge = mesh(cyl(0.45, 0.45, 14.2, 14), whiteMat, 0, 27.8, -1.0);
  ridge.rotation.z = Math.PI / 2;
  g.add(ridge);

  // Bright red-and-white lifebuoy ring on front railing (+z)
  const buoyGroup = new THREE.Group();
  buoyGroup.position.set(-2.7, 16.5, 6.45);
  buoyGroup.add(mesh(torus(2.05, 0.66, 14, 24), redMat));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const band = mesh(cyl(0.74, 0.74, 0.85, 14), whiteMat, Math.cos(a) * 2.05, Math.sin(a) * 2.05, 0);
    band.rotation.z = a;
    buoyGroup.add(band);
  }
  g.add(buoyGroup);

  // Flagpole & waving lifeguard pennant reaching y = 34.0
  g.add(mesh(cyl(0.24, 0.3, 6.6, 12), whiteMat, -3.8, 30.3, -1.0));
  g.add(mesh(ball(0.4, 12, 12), sunnyMat, -3.8, 33.6, -1.0));
  const flagGeo = slab(
    [
      [0, 0],
      [4.6, -0.8],
      [0, -2.0],
    ],
    0.22,
    0.04
  );
  const flag = mesh(flagGeo, redMat, -3.6, 33.4, -1.1);
  flag.rotation.y = 0.25;
  g.add(flag);

  return g;
}

// 5. cocktail(): 17 wide, 22 high, 13 deep
export function cocktail() {
  const g = new THREE.Group();
  const cocoMat = paint(PAL.coco, { rough: 0.88 });
  const meatMat = paint(PAL.cocoMeat, { rough: 0.45 });
  const drinkMat = paint(PAL.coral, { rough: 0.12, coat: 0.88 });
  const iceMat = paint(PAL.ice, { rough: 0.1, coat: 0.92 });
  const orangeRindMat = paint(PAL.orange, { rough: 0.42, coat: 0.3 });
  const orangePulpMat = paint(PAL.orangePulp, { rough: 0.22, coat: 0.65 });
  const whiteMat = paint(PAL.white, { rough: 0.32, coat: 0.5 });
  const strawRedMat = paint(PAL.watermelon, { rough: 0.26, coat: 0.6 });
  const sunnyMat = paint(PAL.sunny, { rough: 0.45 });
  const aquaMat = paint(PAL.aqua, { rough: 0.45 });
  const leafMat = paint(PAL.palm, { rough: 0.52 });
  const woodMat = paint(PAL.wood, { rough: 0.7 });

  // Two flat tropical leaves under the coconut base at y = 0
  const leafOutline = [
    [0, 0],
    [2.6, 2.2],
    [6.6, 1.8],
    [7.4, 0],
    [6.4, -1.9],
    [2.4, -2.1],
  ];
  for (const [rotY, lx] of [
    [-0.45, 0.2],
    [2.7, -0.2],
  ]) {
    const lf = mesh(slab(leafOutline, 0.38, 0.08), leafMat, lx, 0.44, 0);
    lf.rotation.x = Math.PI / 2;
    lf.rotation.z = rotY;
    g.add(lf);
  }

  // Hollow sculpted coconut shell (y = 0..11.4, max radius 5.8)
  const cocoProfile = [
    [0, 0],
    [3.1, 0],
    [4.4, 1.2],
    [5.5, 3.6],
    [5.85, 6.2],
    [5.45, 9.0],
    [4.95, 11.4],
    [4.2, 11.4],
    [4.2, 9.8],
    [0, 9.8],
  ];
  g.add(mesh(lathe(cocoProfile, 26), cocoMat));

  // Coconut meat inner rim & ridges (+0.08 proud)
  g.add(mesh(lathe([[4.16, 10.1], [4.75, 10.1], [4.85, 11.46], [4.16, 11.46]], 24), meatMat));
  for (const [cy, cr] of [
    [4.2, 5.6],
    [7.8, 5.65],
  ]) {
    g.add(mesh(cyl(cr + 0.08, cr + 0.06, 0.32, 24), cocoMat, 0, cy, 0));
  }

  // Glossy tropical punch surface + 2 tilted ice cubes
  g.add(mesh(cyl(4.22, 4.22, 0.5, 24), drinkMat, 0, 10.15, 0));
  const ice1 = mesh(box(1.9, 1.7, 1.9, 0.25), iceMat, -1.3, 10.55, 1.1);
  ice1.rotation.set(0.25, 0.4, -0.18);
  g.add(ice1);
  const ice2 = mesh(box(1.75, 1.6, 1.75, 0.22), iceMat, 1.2, 10.5, -1.2);
  ice2.rotation.set(-0.2, -0.5, 0.28);
  g.add(ice2);

  // Orange slice perched on the left rim (reaching x = -8.5)
  const orangeGroup = new THREE.Group();
  orangeGroup.position.set(-5.0, 11.4, 0.8);
  orangeGroup.rotation.set(0.18, 0.15, 0.22);

  const halfDisc = (r) => {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return pts;
  };
  orangeGroup.add(mesh(slab(halfDisc(3.55), 0.72, 0.08), orangeRindMat, 0, 0, -0.36));
  orangeGroup.add(mesh(slab(halfDisc(3.1), 0.84, 0.04), whiteMat, 0, 0.02, -0.42));

  // 4 juicy orange wedge segments proud on both faces
  for (let w = 0; w < 4; w++) {
    const a0 = 0.16 + w * 0.73;
    const a1 = a0 + 0.56;
    const wedge = [
      [Math.cos(a0) * 0.45, Math.sin(a0) * 0.45],
      [Math.cos(a0) * 2.75, Math.sin(a0) * 2.75],
      [Math.cos((a0 + a1) * 0.5) * 2.82, Math.sin((a0 + a1) * 0.5) * 2.82],
      [Math.cos(a1) * 2.75, Math.sin(a1) * 2.75],
      [Math.cos(a1) * 0.45, Math.sin(a1) * 0.45],
    ];
    orangeGroup.add(mesh(slab(wedge, 0.98, 0.03), orangePulpMat, 0, 0.02, -0.49));
  }
  g.add(orangeGroup);

  // Striped bendy drinking straw
  const strawSegs = [
    [[0.6, 10.1, 1.5], [0.9, 12.2, 1.7], strawRedMat],
    [[0.9, 12.15, 1.7], [1.2, 14.3, 1.9], whiteMat],
    [[1.2, 14.25, 1.9], [1.5, 16.4, 2.1], strawRedMat],
    [[1.5, 16.35, 2.1], [2.2, 17.6, 2.6], whiteMat],
    [[2.15, 17.55, 2.55], [3.6, 18.6, 3.6], strawRedMat],
    [[3.55, 18.55, 3.55], [4.9, 19.4, 4.5], whiteMat],
  ];
  for (const [p0, p1, mat] of strawSegs) {
    g.add(mesh(wire([p0, p1], 0.46, 12, 12), mat));
  }

  // Cocktail paper parasol reaching x = +8.5 and y = 22.0
  const parasol = new THREE.Group();
  parasol.position.set(0.8, 10.0, -0.6);
  parasol.rotation.set(-0.08, 0.12, -0.28);

  parasol.add(mesh(cyl(0.18, 0.2, 12.6, 12), woodMat, 0, 6.3, 0));

  // 8-panel alternating yellow & aqua conical parasol canopy (radius 4.35)
  const panels = 8;
  const canopyY = 12.2;
  const canopyR = 4.35;
  const canopyDrop = 2.0;
  for (let i = 0; i < panels; i++) {
    const a0 = (i / panels) * Math.PI * 2;
    const a1 = ((i + 1) / panels) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    const pos = [
      0, canopyY, 0,
      Math.cos(a0) * canopyR, canopyY - canopyDrop, Math.sin(a0) * canopyR,
      Math.cos(am) * (canopyR * 1.03), canopyY - canopyDrop * 0.96, Math.sin(am) * (canopyR * 1.03),
      Math.cos(a1) * canopyR, canopyY - canopyDrop, Math.sin(a1) * canopyR,
    ];
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    pGeo.setIndex([0, 2, 1, 0, 3, 2]);
    pGeo.computeVertexNormals();
    const pMat = paint(i % 2 === 0 ? PAL.sunny : PAL.aqua, { rough: 0.45, side: THREE.DoubleSide });
    parasol.add(mesh(pGeo, pMat));

    parasol.add(
      mesh(
        wire(
          [
            [0, canopyY - 1.4, 0],
            [Math.cos(a0) * (canopyR * 0.95), canopyY - canopyDrop, Math.sin(a0) * (canopyR * 0.95)],
          ],
            0.08,
            12,
            12
          ),
          woodMat
        )
      );
  }
  parasol.add(mesh(ball(0.4, 12, 12), sunnyMat, 0, canopyY + 0.15, 0));
  g.add(parasol);

  return g;
}

// 6. boat(): 36 wide, 11 high, 15 deep
export function boat() {
  const g = new THREE.Group();
  const sandMat = paint(PAL.sand, { rough: 0.92 });
  const hullMat = paint(PAL.aqua, { rough: 0.28, coat: 0.65, side: THREE.DoubleSide });
  const stripeMat = paint(PAL.coral, { rough: 0.26, coat: 0.65, side: THREE.DoubleSide });
  const innerMat = paint(PAL.cream, { rough: 0.55, side: THREE.DoubleSide });
  const woodMat = paint(PAL.wood, { rough: 0.68 });
  const oarBladeMat = paint(PAL.coral, { rough: 0.32, coat: 0.5 });
  const whiteMat = paint(PAL.white, { rough: 0.4 });
  const brassMat = paint(PAL.brass, { rough: 0.25, metal: 0.88 });

  // Small sand cradle beneath keel so curved bottom sits solidly at y = 0
  const cradle = mesh(
    lathe(
      [
        [0, 1.3],
        [4.8, 1.0],
        [9.2, 0.3],
        [10.2, 0],
        [0, 0],
      ],
      24
    ),
    sandMat
  );
  cradle.scale.set(1.55, 1, 0.52);
  g.add(cradle);

  // Outer hull (36 long: x in [-18, +18], beam 13.6: z in [-6.8, +6.8], mid height 6.5, bow 8.5)
  g.add(mesh(makeHullShellGeometry(18.0, 6.8, 6.5, 8.5, 7.2, 0, 0.3), hullMat));
  // Inner hull shell cleanly inset by 0.45 so no overlapping faces
  g.add(mesh(makeHullShellGeometry(18.0, 6.8, 6.5, 8.5, 7.2, 0.45, 0.72), innerMat));

  // Painted coral racing stripe along outer hull sheer (proud by 0.08)
  for (const sz of [-1, 1]) {
    const stripePts = [];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const x = -17.6 + u * 35.2;
      let beamShare = 1.0;
      if (u < 0.2) beamShare = 0.62 + 0.38 * Math.sin((u / 0.2) * (Math.PI / 2));
      else if (u > 0.55) beamShare = Math.cos(Math.pow((u - 0.55) / 0.45, 1.15) * (Math.PI / 2));
      const z = sz * (Math.max(0.15, 6.8 * beamShare * 0.94) + 0.08);
      const sheerY =
        6.5 +
        Math.pow(Math.max(0, 1 - u / 0.45), 1.8) * 0.7 +
        Math.pow(Math.max(0, (u - 0.45) / 0.55), 1.8) * 2.0;
      stripePts.push([x, sheerY - 1.1, z]);
    }
    g.add(mesh(wire(stripePts, 0.36, 22, 12), stripeMat));
  }

  // Varnished wood gunwale rail wrapping the rim
  const railPts = [];
  for (let side = 0; side < 2; side++) {
    const sz = side === 0 ? 1 : -1;
    for (let i = 0; i <= 14; i++) {
      const u = side === 0 ? i / 14 : 1 - i / 14;
      const x = -17.8 + u * 35.6;
      let beamShare = 1.0;
      if (u < 0.2) beamShare = 0.62 + 0.38 * Math.sin((u / 0.2) * (Math.PI / 2));
      else if (u > 0.55) beamShare = Math.cos(Math.pow((u - 0.55) / 0.45, 1.15) * (Math.PI / 2));
      const z = sz * Math.max(0.05, 6.65 * beamShare);
      const sheerY =
        6.5 +
        Math.pow(Math.max(0, 1 - u / 0.45), 1.8) * 0.7 +
        Math.pow(Math.max(0, (u - 0.45) / 0.55), 1.8) * 2.0;
      railPts.push([x, sheerY, z]);
    }
  }
  g.add(mesh(wire(railPts, 0.42, 44, 12, true), woodMat));

  // Wooden floorboards & 3 crossbench thwarts
  for (const fz of [-1.4, 0, 1.4]) {
    g.add(mesh(box(19.0, 0.32, 1.1, 0.08), woodMat, -1.0, 1.25, fz));
  }
  for (const [bx, bzSpan] of [
    [-9.2, 11.8],
    [-0.8, 12.6],
    [7.6, 10.6],
  ]) {
    g.add(mesh(box(2.8, 0.48, bzSpan, 0.1), woodMat, bx, 4.75, 0));
  }

  // Two brass oarlocks & colourful wooden oars (reaching y = 11.0, z = ±7.5)
  for (const sz of [-1, 1]) {
    g.add(mesh(cyl(0.28, 0.32, 0.85, 12), brassMat, 0.5, 6.95, sz * 6.65));

    const oar = new THREE.Group();
    oar.position.set(0.5, 7.2, sz * 6.6);
    oar.rotation.set(sz * 0.08, sz * 0.06, -0.24);

    // Shaft extending from handle inside boat out toward stern
    const shaft = mesh(cyl(0.26, 0.28, 22.0, 12), woodMat, -2.0, 0, 0);
    shaft.rotation.z = Math.PI / 2;
    oar.add(shaft);

    // Rubber grip collar + striped oar blade reaching up to y ~ 10.9
    const grip = mesh(cyl(0.36, 0.36, 2.4, 12), whiteMat, 7.8, 0, 0);
    grip.rotation.z = Math.PI / 2;
    oar.add(grip);

    oar.add(mesh(box(5.6, 1.8, 0.28, 0.12), oarBladeMat, -12.4, 0, 0));
    oar.add(mesh(box(0.85, 1.88, 0.34, 0.06), whiteMat, -10.3, 0, 0));

    g.add(oar);
  }

  // Bow brass ring & coiled mooring rope on bow deck
  const bowRing = mesh(torus(0.55, 0.14, 12, 16), brassMat, 17.85, 7.4, 0);
  bowRing.rotation.y = Math.PI / 2;
  g.add(bowRing);
  const rope = mesh(torus(1.4, 0.28, 12, 20), sandMat, 12.2, 5.2, 0);
  rope.rotation.x = Math.PI / 2;
  g.add(rope);

  return g;
}

// 7. octopus(): 28 wide, 19 high, 28 deep
export function octopus() {
  const g = new THREE.Group();
  const bodyMat = paint(PAL.purple, { rough: 0.28, coat: 0.6 });
  const spotMat = paint(PAL.purpleDark, { rough: 0.35, coat: 0.4 });
  const cupMat = paint(PAL.lilac, { rough: 0.32, coat: 0.55 });
  const whiteMat = paint(PAL.white, { rough: 0.2, coat: 0.78 });
  const inkMat = paint(PAL.ink, { rough: 0.2, coat: 0.78 });
  const blushMat = paint(PAL.flamingoSoft, { rough: 0.42 });

  // Plump bulbous octopus head/mantle (y = 3.2..19.0)
  const headProfile = [
    [0, 3.2],
    [4.8, 3.6],
    [5.6, 5.8],
    [6.6, 10.6],
    [6.5, 13.8],
    [5.1, 16.8],
    [2.6, 18.6],
    [0, 19.0],
  ];
  const head = mesh(lathe(headProfile, 26), bodyMat);
  head.scale.set(1.02, 1, 0.98);
  g.add(head);

  // Cute darker-purple head spots (slightly proud of mantle surface)
  for (const [sx, sy, sz, sr] of [
    [-2.8, 15.8, 2.8, 1.05],
    [3.4, 14.8, 2.2, 0.9],
    [0.6, 16.9, -2.9, 1.15],
    [-3.6, 13.2, -3.5, 0.95],
    [3.8, 12.6, -3.6, 0.85],
  ]) {
    const spot = mesh(ball(sr, 12, 12), spotMat, sx, sy, sz);
    spot.scale.set(1, 0.75, 1);
    g.add(spot);
  }

  // Friendly eyes, rosy cheeks & cheerful smile on +z face
  for (const sx of [-1, 1]) {
    const eye = mesh(ball(1.5, 16, 12), whiteMat, sx * 2.4, 10.6, 5.65);
    eye.scale.set(0.92, 1.12, 0.6);
    g.add(eye);
    const pupil = mesh(ball(0.84, 14, 12), inkMat, sx * 2.35, 10.55, 6.22);
    pupil.scale.set(0.92, 1.05, 0.6);
    g.add(pupil);
    g.add(mesh(ball(0.28, 12, 12), whiteMat, sx * 2.05, 11.0, 6.62));

    const cheek = mesh(ball(0.85, 12, 12), blushMat, sx * 3.85, 8.6, 5.0);
    cheek.scale.set(1.1, 0.75, 0.55);
    cheek.rotation.y = sx * 0.4;
    g.add(cheek);
  }
  const smilePts = [
    [-1.65, 8.35, 5.95],
    [-0.85, 7.75, 6.22],
    [0, 7.58, 6.28],
    [0.85, 7.75, 6.22],
    [1.65, 8.35, 5.95],
  ];
  g.add(mesh(wire(smilePts, 0.24, 14, 12), inkMat));

  // Eight curled tentacles resting cleanly at y = 0, reaching radius 14.0 (28 wide)
  const cupGeo = cyl(0.46, 0.54, 0.34, 12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const sway = (i % 2 === 0 ? 1 : -1) * 0.14;
    const lift = i % 2 === 0 ? 5.6 : 4.2;

    const pt = (r, y, angOffset = 0) => [
      Math.cos(a + angOffset) * r,
      y,
      Math.sin(a + angOffset) * r,
    ];

    const armPts = [
      pt(4.1, 4.6, 0),
      pt(6.6, 2.06, sway * 0.3),
      pt(9.8, 1.78, sway * 0.7),
      pt(12.2, 1.65, sway * 0.9),
      pt(13.45, lift, sway),
      pt(12.2, lift + 1.2, sway * 0.9),
    ];

    const radiusFn = (t) => 1.85 * Math.pow(1 - t, 0.7) + 0.46;
    g.add(mesh(makeTaperedTube(armPts, 2.2, 0.48, 18, 12, radiusFn), bodyMat));

    // Three suction cups along the upturned outer curl of each tentacle
    const curve = new THREE.CatmullRomCurve3(armPts.map((p) => new THREE.Vector3(...p)));
    for (const ct of [0.64, 0.77, 0.9]) {
      const p = curve.getPoint(ct);
      const rArm = radiusFn(ct);
      const dir = new THREE.Vector3(Math.cos(a + sway), -0.25, Math.sin(a + sway)).normalize();
      const cup = mesh(
        cupGeo,
        cupMat,
        p.x + dir.x * rArm * 0.75,
        Math.max(0.45, p.y + dir.y * rArm * 0.75),
        p.z + dir.z * rArm * 0.75
      );
      cup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      g.add(cup);
    }
  }

  return g;
}

// 8. treasure(): 20 wide, 16 high, 14 deep
export function treasure() {
  const g = new THREE.Group();
  const woodMat = paint(PAL.mahogany, { rough: 0.68 });
  const darkWoodMat = paint(PAL.darkWood, { rough: 0.75 });
  const goldMat = paint(PAL.gold, { rough: 0.22, metal: 0.9 });
  const brassMat = paint(PAL.brass, { rough: 0.26, metal: 0.86 });
  const pearlMat = paint(PAL.pearl, { rough: 0.12, coat: 0.92 });
  const rubyMat = paint(PAL.ruby, { rough: 0.12, coat: 0.9, glow: 0.25 });
  const emeraldMat = paint(PAL.emerald, { rough: 0.12, coat: 0.9, glow: 0.25 });
  const sapphireMat = paint(PAL.sapphire, { rough: 0.12, coat: 0.9, glow: 0.25 });
  const inkMat = paint(PAL.ink, { rough: 0.4 });

  // Lower hollow treasure chest box (x in [-9.4, +9.4], y = 0..7.8, z in [-2.5, +6.6])
  // 4 corner brass feet at y = 0..0.55
  for (const fx of [-8.4, 8.4]) {
    for (const fz of [-1.7, 5.8]) {
      g.add(mesh(box(1.8, 0.55, 1.6, 0.12), brassMat, fx, 0.275, fz));
    }
  }

  // Chest floor & 4 solid wooden walls around open interior
  g.add(mesh(box(18.6, 5.2, 9.0, 0.18), woodMat, 0, 3.0, 2.05));
  g.add(mesh(box(16.4, 2.2, 1.1, 0.14), woodMat, 0, 6.7, -1.9)); // back wall
  g.add(mesh(box(16.4, 2.2, 1.1, 0.14), woodMat, 0, 6.7, 6.0));  // front wall
  for (const sx of [-1, 1]) {
    g.add(mesh(box(1.1, 2.2, 8.96, 0.14), woodMat, sx * 8.75, 6.7, 2.05));
  }
  // Dark wooden interior lining
  g.add(mesh(box(16.4, 0.5, 6.8, 0.08), darkWoodMat, 0, 5.45, 2.05));

  // Decorative gold bands & rivets on lower box
  for (const bx of [-8.8, -3.2, 3.2, 8.8]) {
    g.add(mesh(box(0.85, 7.3, 9.24, 0.1), goldMat, bx, 4.15, 2.05));
  }
  g.add(mesh(box(18.9, 0.72, 9.26, 0.1), goldMat, 0, 7.45, 2.05));

  // Ornate front lock plate & keyhole at z = +6.6..+7.0
  g.add(mesh(box(2.8, 2.7, 0.45, 0.12), goldMat, 0, 6.1, 6.72));
  const keyhole = mesh(cyl(0.35, 0.35, 0.18, 12), inkMat, 0, 6.25, 6.91);
  keyhole.rotation.x = Math.PI / 2;
  g.add(keyhole);

  // Side brass carry rings reaching x = ±10.0 (20 wide)
  for (const sx of [-1, 1]) {
    g.add(mesh(box(0.45, 1.3, 1.3, 0.1), brassMat, sx * 9.4, 4.8, 2.05));
    const ring = mesh(torus(0.95, 0.24, 12, 18), brassMat, sx * 9.75, 4.2, 2.05);
    ring.rotation.y = Math.PI / 2;
    ring.rotation.x = sx * 0.15;
    g.add(ring);
  }

  // Overflowing gold mound + stacked gold coins + gems + spilling pearls
  const mound = mesh(
    lathe(
      [
        [0, 2.1],
        [3.6, 1.85],
        [6.4, 0.95],
        [7.7, 0],
        [0, 0],
      ],
      22
    ),
    goldMat,
    0,
    5.6,
    2.1
  );
  mound.scale.set(1.02, 1, 0.44);
  g.add(mound);

  // Chunky gold coins stacked deterministically
  const coinGeo = cyl(0.82, 0.82, 0.24, 14);
  const coinCoords = [
    [-5.2, 6.8, 1.8, 0.2, 0.1],
    [-4.8, 7.05, 2.1, -0.15, 0.2],
    [-3.4, 7.3, 1.5, 0.3, -0.2],
    [-2.2, 7.65, 2.4, -0.2, 0.15],
    [-1.1, 7.8, 1.8, 0.1, -0.25],
    [0.1, 7.95, 2.2, -0.25, 0.1],
    [1.4, 7.7, 1.6, 0.22, 0.2],
    [2.6, 7.5, 2.6, -0.1, -0.3],
    [3.8, 7.2, 1.9, 0.35, 0.15],
    [5.1, 6.9, 2.2, -0.28, -0.12],
    [-0.5, 8.2, 2.0, 0.4, 0.1],
    [0.8, 8.15, 2.5, -0.3, 0.25],
    [-2.8, 7.45, 3.1, 0.25, -0.18],
    [2.1, 7.45, 3.3, -0.22, 0.22],
    [-4.2, 7.1, 3.0, 0.18, 0.3],
    [4.4, 7.0, 3.1, -0.15, -0.25],
  ];
  for (const [cx, cy, cz, rx, rz] of coinCoords) {
    const coin = mesh(coinGeo, goldMat, cx, cy, cz);
    coin.rotation.set(rx, 0, rz);
    g.add(coin);
  }

  // Faceted colourful gems + golden goblet peeking out
  for (const [gx, gy, gz, gMat] of [
    [-3.2, 7.7, 2.3, rubyMat],
    [1.6, 8.1, 2.0, emeraldMat],
    [-0.6, 7.9, 3.4, sapphireMat],
    [4.6, 7.3, 2.5, rubyMat],
  ]) {
    const gem = mesh(lathe([[0, -0.5], [0.68, 0], [0.42, 0.45], [0, 0.48]], 12), gMat, gx, gy, gz);
    gem.rotation.set(0.3, gx, -0.2);
    g.add(gem);
  }
  const goblet = mesh(
    lathe(
      [
        [0, 0],
        [0.65, 0],
        [0.2, 0.25],
        [0.2, 0.9],
        [0.85, 1.3],
        [0.95, 2.1],
        [0, 2.1],
      ],
      14
    ),
    goldMat,
    -5.4,
    7.2,
    2.4
  );
  goblet.rotation.set(0.35, 0.2, -1.1);
  g.add(goblet);

  // Shimmering strand of glossy pearls draping over the front-right rim (z <= 6.9)
  const pearlPts = [
    [2.6, 7.7, 2.8],
    [3.5, 7.85, 3.8],
    [4.3, 8.0, 4.9],
    [4.9, 8.05, 5.9],
    [5.2, 7.6, 6.65],
    [5.3, 6.75, 6.82],
    [5.1, 5.9, 6.78],
    [4.5, 5.4, 6.74],
    [3.7, 5.55, 6.72],
    [3.1, 6.25, 6.75],
    [2.8, 7.2, 6.68],
    [2.9, 7.85, 5.8],
    [3.1, 7.8, 4.8],
  ];
  for (const [px, py, pz] of pearlPts) {
    g.add(mesh(ball(0.42, 12, 12), pearlMat, px, py, pz));
  }

  // Hinged arched barrel lid swung open at back hinge (y = 7.8, z = -2.5), reaching y = 16.0
  const lidGroup = new THREE.Group();
  lidGroup.position.set(0, 7.8, -2.5);
  lidGroup.rotation.x = -1.18;

  // Arched lid outline in YZ plane extruded along X (then rotated to span X)
  const lidDepth = 8.85;
  const archR = lidDepth * 0.5;
  const archPts = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    archPts.push([archR - Math.cos(a) * archR, Math.sin(a) * 4.15]);
  }
  const lidBody = mesh(slab(archPts, 18.6, 0.14), woodMat, 9.3, 0, 0);
  lidBody.rotation.y = -Math.PI / 2;
  lidGroup.add(lidBody);
  lidGroup.add(mesh(box(16.8, 0.32, 7.6, 0.08), darkWoodMat, 0, -0.08, lidDepth * 0.5));

  // Curved gold rim & 4 arched gold straps on lid
  for (const sx of [-8.8, -3.2, 3.2, 8.8]) {
    const strapPts = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI;
      strapPts.push([sx, Math.sin(a) * 4.22 + 0.1, archR - Math.cos(a) * (archR + 0.08)]);
    }
    lidGroup.add(mesh(wire(strapPts, 0.36, 16, 12), goldMat));
  }
  lidGroup.add(mesh(box(18.9, 0.55, 0.65, 0.1), goldMat, 0, 0.25, lidDepth - 0.15));

  g.add(lidGroup);

  // Back gold hinge barrels connecting box & lid
  for (const hx of [-5.2, 5.2]) {
    const hinge = mesh(cyl(0.42, 0.42, 2.2, 12), goldMat, hx, 7.8, -2.5);
    hinge.rotation.z = Math.PI / 2;
    g.add(hinge);
  }

  return g;
}
