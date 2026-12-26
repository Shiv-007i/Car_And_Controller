// Giant child's playroom props: classic wooden, tin, and plastic toys, made in code.
import * as THREE from 'three/webgpu';
import { box, cyl, lathe, mesh, paint, slab, starOutline, taper, wire } from '../shapes.js';

const ball = (r, n = 14) => new THREE.SphereGeometry(r, n, Math.max(12, n >> 1));
const block = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ring = (r, tube, rSeg = 12, tSeg = 24) => new THREE.TorusGeometry(r, tube, rSeg, tSeg);

// Cheerful saturated playroom palette
const PAL = {
  tinRed: '#e3372c',
  cobalt: '#2362d1',
  sky: '#3ea7e6',
  sunYellow: '#f6c428',
  tangerine: '#f27420',
  mint: '#2ab573',
  teal: '#22b3d0',
  berry: '#9b42cc',
  magenta: '#e6489a',
  coral: '#f05d6c',
  cream: '#f8f1df',
  birch: '#e4be8b',
  warmWood: '#b87b44',
  darkWood: '#6b4428',
  tinSilver: '#b8c4d0',
  chrome: '#dce4ec',
  brass: '#ebb434',
  charcoal: '#2b303a',
  windowGlow: '#ffd06b',
  cyanGlow: '#52f0ff',
};

const MAT = {
  lacquerRed: () => paint(PAL.tinRed, { rough: 0.3, coat: 0.7 }),
  lacquerBlue: () => paint(PAL.cobalt, { rough: 0.3, coat: 0.7 }),
  lacquerYellow: () => paint(PAL.sunYellow, { rough: 0.32, coat: 0.65 }),
  lacquerGreen: () => paint(PAL.mint, { rough: 0.32, coat: 0.65 }),
  lacquerOrange: () => paint(PAL.tangerine, { rough: 0.32, coat: 0.65 }),
  lacquerBerry: () => paint(PAL.berry, { rough: 0.32, coat: 0.65 }),
  creamPaint: () => paint(PAL.cream, { rough: 0.55, coat: 0.25 }),
  birchWood: () => paint(PAL.birch, { rough: 0.68 }),
  warmWood: () => paint(PAL.warmWood, { rough: 0.65 }),
  darkWood: () => paint(PAL.darkWood, { rough: 0.62 }),
  tinMetal: () => paint(PAL.tinSilver, { rough: 0.28, metal: 0.85 }),
  chrome: () => paint(PAL.chrome, { rough: 0.16, metal: 0.92 }),
  brass: () => paint(PAL.brass, { rough: 0.22, metal: 0.88 }),
  rubber: () => paint(PAL.charcoal, { rough: 0.82 }),
  warmGlow: () => paint(PAL.windowGlow, { rough: 0.28, coat: 0.4, glow: 1.5 }),
  cyanGlow: () => paint(PAL.cyanGlow, { rough: 0.22, coat: 0.5, glow: 1.3 }),
};

/** Place a 5-point star plaque centered at (x, y, z) facing +z by default. */
function makeStar(outerR, innerR, depth, mat, x = 0, y = 0, z = 0) {
  const m = mesh(slab(starOutline(outerR, innerR, 5), depth, Math.min(0.08, depth * 0.25)), mat, x, y, z);
  return m;
}

/** Build a toy claw hand pointing forward (+z) with two opposing chrome pincer jaws. */
function makeClaw(side, chromeMat, cuffMat) {
  const g = new THREE.Group();
  const cuff = mesh(cyl(1.15, 1.15, 1.0, 16), cuffMat, 0, 0, 0);
  cuff.rotation.x = Math.PI / 2;
  g.add(cuff);
  g.add(mesh(box(2.4, 1.0, 0.9, 0.2), chromeMat, 0, 0, 0.7));

  for (const s of [-1, 1]) {
    const base = mesh(box(0.55, 0.75, 1.25, 0.15), chromeMat, s * 0.92, 0, 1.45);
    base.rotation.y = -s * 0.24;
    g.add(base);

    const tip = mesh(box(0.48, 0.68, 1.05, 0.15), chromeMat, s * 0.68, 0, 2.35);
    tip.rotation.y = s * 0.42;
    g.add(tip);
  }
  g.scale.x = side;
  return g;
}

/** Build a recessed glowing window with sash crossbars, proud of wall surface along +z. */
function makeWindow(w, h, frameMat, glowMat, sashMat, shutterMat = null) {
  const g = new THREE.Group();
  g.add(mesh(box(w + 0.7, h + 0.7, 0.36, 0.1), frameMat, 0, 0, 0));
  g.add(mesh(block(w, h, 0.22), glowMat, 0, 0, 0.14));
  g.add(mesh(block(w + 0.1, 0.26, 0.16), sashMat, 0, 0, 0.26));
  g.add(mesh(block(0.26, h + 0.1, 0.16), sashMat, 0, 0, 0.26));
  g.add(mesh(box(w + 1.1, 0.45, 0.65, 0.12), frameMat, 0, -h / 2 - 0.3, 0.18));
  if (shutterMat) {
    for (const sx of [-1, 1]) {
      g.add(mesh(box(1.15, h + 0.4, 0.26, 0.08), shutterMat, sx * (w / 2 + 1.05), 0, 0.08));
    }
  }
  return g;
}

/** Build a tiny dollhouse wooden dining/desk chair facing +z. */
function makeChair(seatMat, frameMat) {
  const g = new THREE.Group();
  for (const sx of [-0.75, 0.75]) {
    for (const sz of [-0.75, 0.75]) {
      g.add(mesh(cyl(0.16, 0.14, 1.8, 12), frameMat, sx, 0.9, sz));
    }
  }
  g.add(mesh(box(2.0, 0.36, 2.0, 0.12), seatMat, 0, 1.9, 0));
  for (const sx of [-0.78, 0.78]) {
    g.add(mesh(cyl(0.15, 0.15, 2.2, 12), frameMat, sx, 3.1, -0.8));
  }
  g.add(mesh(box(1.9, 0.95, 0.3, 0.1), seatMat, 0, 3.65, -0.82));
  return g;
}

/** Build a single rainbow stacking cup (inverted, rim at y = 0, flat top at y = h). */
function makeStackCup(rBot, rTop, h, mainMat, accentMat) {
  const g = new THREE.Group();
  const profile = [
    [0, h - 0.35],
    [rTop - 0.45, h - 0.35],
    [rTop - 0.35, h],
    [rTop, h],
    [rTop + 0.12, h - 0.45],
    [rBot * 0.88, h * 0.56],
    [rBot * 0.91, h * 0.52],
    [rBot * 0.93, h * 0.3],
    [rBot * 0.96, h * 0.26],
    [rBot - 0.08, 0.45],
    [rBot, 0.22],
    [rBot - 0.2, 0],
    [rBot - 0.45, 0],
    [rBot - 0.42, 0.5],
  ];
  g.add(mesh(lathe(profile, 24), mainMat));

  // Decorative concentric ridge on the top cap
  const topRing = mesh(ring(rTop * 0.62, 0.16, 12, 20), accentMat, 0, h + 0.06, 0);
  topRing.rotation.x = Math.PI / 2;
  g.add(topRing);

  // Small pouring-lip grip tabs on front and back rim (+z / -z)
  for (const sz of [-1, 1]) {
    g.add(mesh(box(2.2, 0.68, 0.95, 0.22), mainMat, 0, 0.34, sz * (rBot + 0.18)));
  }

  // Front raised star emblem tilted slightly to hug the tapered cup wall
  const star = makeStar(1.25, 0.56, 0.36, accentMat, 0, h * 0.52, rBot * 0.9 + 0.05);
  star.rotation.x = -0.11;
  g.add(star);
  return g;
}

/** Build a toy wooden giraffe spot disc protruding cleanly from a body surface. */
function makeSpot(r, thick, mat, x, y, z, rotY = 0) {
  const m = mesh(cyl(r, r, thick, 14), mat, x, y, z);
  m.rotation.z = Math.PI / 2;
  m.rotation.y = rotY;
  return m;
}

/**
 * Standing tin robot with dials, claws, and wind-up key in the back.
 * Real dimensions: 18.0 wide, 32.0 high, 11.2 deep.
 */
export function robotToy() {
  const g = new THREE.Group();
  const redTin = paint(PAL.tinRed, { rough: 0.26, metal: 0.35, coat: 0.72 });
  const blueTin = paint(PAL.cobalt, { rough: 0.26, metal: 0.38, coat: 0.7 });
  const silver = MAT.tinMetal();
  const chrome = MAT.chrome();
  const brass = MAT.brass();
  const cream = MAT.creamPaint();
  const rubber = MAT.rubber();
  const glow = MAT.cyanGlow();
  const yellow = MAT.lacquerYellow();
  const orange = MAT.lacquerOrange();
  const green = MAT.lacquerGreen();

  // Feet (y = 0 to 2.2)
  for (const sx of [-1, 1]) {
    const fx = sx * 3.4;
    g.add(mesh(box(4.5, 0.45, 6.8, 0.16), rubber, fx, 0.225, 0.5));
    g.add(mesh(box(4.2, 1.5, 6.4, 0.45), redTin, fx, 1.15, 0.5));
    g.add(mesh(box(3.4, 0.85, 1.6, 0.35), silver, fx, 0.9, 3.2));

    // Legs (y = 1.9 to 9.4)
    g.add(mesh(cyl(1.55, 1.75, 3.4, 16), blueTin, fx, 3.6, 0));
    g.add(mesh(cyl(1.85, 1.85, 1.0, 16), brass, fx, 5.75, 0));
    g.add(mesh(cyl(1.65, 1.55, 2.9, 16), blueTin, fx, 7.65, 0));
    g.add(mesh(cyl(1.75, 1.75, 0.65, 16), rubber, fx, 9.25, 0));
  }

  // Pelvis & belt (y = 9.4 to 11.4)
  g.add(mesh(box(9.8, 2.0, 6.2, 0.35), redTin, 0, 10.4, 0));
  g.add(mesh(box(2.8, 1.3, 0.55, 0.15), brass, 0, 10.4, 3.15));

  // Torso chest (y = 11.3 to 22.3)
  g.add(mesh(box(11.4, 11.0, 7.2, 0.5), blueTin, 0, 16.8, 0));

  // Front control panel (proud along +z)
  g.add(mesh(box(8.8, 7.8, 0.45, 0.22), silver, 0, 16.8, 3.72));
  g.add(mesh(box(8.0, 7.0, 0.25, 0.15), cream, 0, 16.8, 3.92));

  // Two analog dials on upper chest
  for (const [idx, sx] of [-1, 1].entries()) {
    const dx = sx * 2.15;
    const bezel = mesh(cyl(1.45, 1.45, 0.35, 18), brass, dx, 18.4, 4.1);
    bezel.rotation.x = Math.PI / 2;
    g.add(bezel);
    const face = mesh(cyl(1.18, 1.18, 0.18, 18), cream, dx, 18.4, 4.24);
    face.rotation.x = Math.PI / 2;
    g.add(face);
    const needle = mesh(block(0.18, 0.95, 0.12), redTin, dx, 18.4, 4.34);
    needle.rotation.z = idx === 0 ? 0.55 : -0.7;
    g.add(needle);
    const pin = mesh(cyl(0.24, 0.24, 0.2, 12), rubber, dx, 18.4, 4.36);
    pin.rotation.x = Math.PI / 2;
    g.add(pin);
  }

  // Glowing chest gauge & colorful buttons
  g.add(mesh(box(4.8, 2.1, 0.32, 0.14), rubber, 0, 15.2, 4.08));
  g.add(mesh(box(4.1, 1.45, 0.22, 0.1), glow, 0, 15.2, 4.22));
  for (const [i, colMat] of [redTin, yellow, green].entries()) {
    const btn = mesh(cyl(0.45, 0.45, 0.4, 14), colMat, (i - 1) * 1.45, 13.75, 4.12);
    btn.rotation.x = Math.PI / 2;
    g.add(btn);
  }

  // Corner brass rivets on chest panel
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      g.add(mesh(ball(0.26, 12), brass, sx * 3.85, 16.8 + sy * 3.3, 4.0));
    }
  }

  // Shoulders, jointed arms, and chrome pincer claws (width = 18.0)
  for (const sx of [-1, 1]) {
    const shCup = mesh(cyl(1.65, 1.65, 1.6, 16), redTin, sx * 6.3, 20.2, 0);
    shCup.rotation.z = Math.PI / 2;
    g.add(shCup);
    g.add(mesh(ball(1.5, 14), brass, sx * 7.2, 20.2, 0));

    const upperArm = mesh(cyl(0.95, 0.95, 3.8, 14), silver, sx * 7.65, 17.8, 0.2);
    upperArm.rotation.z = sx * 0.14;
    g.add(upperArm);

    g.add(mesh(ball(1.18, 14), orange, sx * 7.9, 15.7, 0.4));

    const foreArm = mesh(cyl(0.88, 0.88, 2.8, 14), silver, sx * 7.8, 15.3, 1.85);
    foreArm.rotation.x = Math.PI / 2 - 0.18;
    g.add(foreArm);

    const claw = makeClaw(sx, chrome, redTin);
    claw.position.set(sx * 7.8, 14.9, 3.1);
    g.add(claw);
  }

  // Wind-up key in the back (-z)
  const keyShaft = mesh(cyl(0.52, 0.52, 2.5, 14), brass, 0, 16.8, -4.65);
  keyShaft.rotation.x = Math.PI / 2;
  g.add(keyShaft);
  g.add(mesh(cyl(0.32, 0.32, 3.4, 12), brass, 0, 16.8, -5.85));
  for (const sy of [-1, 1]) {
    g.add(mesh(ring(1.15, 0.32, 12, 20), brass, 0, 16.8 + sy * 1.15, -5.85));
  }

  // Neck & head (y = 22.2 to 29.0)
  g.add(mesh(cyl(1.9, 2.25, 1.25, 16), redTin, 0, 22.75, 0));
  g.add(mesh(box(7.4, 5.6, 6.2, 0.65), redTin, 0, 26.0, 0));

  // Visor & glowing eyes
  g.add(mesh(box(5.6, 2.1, 0.45, 0.2), silver, 0, 26.8, 3.02));
  for (const sx of [-1, 1]) {
    const eyeRim = mesh(cyl(0.95, 0.95, 0.36, 16), brass, sx * 1.45, 26.8, 3.22);
    eyeRim.rotation.x = Math.PI / 2;
    g.add(eyeRim);
    const eye = mesh(cyl(0.72, 0.72, 0.28, 16), glow, sx * 1.45, 26.8, 3.32);
    eye.rotation.x = Math.PI / 2;
    g.add(eye);
  }

  // Mouth speaker grille
  g.add(mesh(box(4.2, 1.25, 0.35, 0.14), cream, 0, 24.55, 3.05));
  for (let i = -2; i <= 2; i++) {
    g.add(mesh(block(0.24, 0.95, 0.16), rubber, i * 0.72, 24.55, 3.24));
  }

  // Ears & top beacon antenna (top at y = 32.0)
  for (const sx of [-1, 1]) {
    const ear = mesh(cyl(1.15, 1.15, 0.95, 16), yellow, sx * 4.05, 26.0, 0);
    ear.rotation.z = Math.PI / 2;
    g.add(ear);
    g.add(mesh(ball(0.42, 12), chrome, sx * 4.65, 26.0, 0));
  }
  g.add(mesh(cyl(0.85, 1.35, 0.8, 16), brass, 0, 29.15, 0));
  g.add(mesh(cyl(0.22, 0.42, 2.0, 12), chrome, 0, 30.45, 0));
  g.add(mesh(ball(0.72, 14), yellow, 0, 31.28, 0));

  return g;
}

/**
 * Open-front two-story dollhouse with tiny furniture and warm glowing windows.
 * Real dimensions: 40.0 wide, 42.0 high, 22.0 deep.
 */
export function dollhouse() {
  const g = new THREE.Group();
  const cream = MAT.creamPaint();
  const coral = paint(PAL.coral, { rough: 0.45, coat: 0.45 });
  const roofRed = paint(PAL.tinRed, { rough: 0.42, coat: 0.35 });
  const sky = paint(PAL.sky, { rough: 0.4, coat: 0.5 });
  const mint = MAT.lacquerGreen();
  const yellow = MAT.lacquerYellow();
  const orange = MAT.lacquerOrange();
  const berry = MAT.lacquerBerry();
  const birch = MAT.birchWood();
  const wood = MAT.warmWood();
  const brass = MAT.brass();
  const dark = MAT.rubber();
  const glow = MAT.warmGlow();

  // Base plinth & front step (y = 0 to 1.8)
  g.add(mesh(box(38.4, 1.8, 20.4, 0.2), wood, 0, 0.9, 0));
  g.add(mesh(box(10.0, 0.9, 1.4, 0.14), birch, 0, 0.45, 10.3));

  // Main exterior walls (open on +z)
  g.add(mesh(box(36.4, 27.0, 1.2, 0.14), cream, 0, 15.3, -9.0));
  for (const sx of [-1, 1]) {
    g.add(mesh(box(1.2, 27.0, 19.2, 0.14), coral, sx * 17.6, 15.3, 0));
  }

  // Second floor & attic ceiling slabs
  g.add(mesh(box(35.2, 1.0, 18.6, 0.1), wood, 0, 15.4, -0.1));
  g.add(mesh(box(35.2, 1.0, 18.8, 0.1), cream, 0, 28.8, -0.1));

  // Interior room dividers (set back slightly from front opening)
  g.add(mesh(box(0.95, 13.0, 11.4, 0.08), cream, 0, 8.3, -2.7));
  g.add(mesh(box(0.95, 12.4, 15.2, 0.08), cream, 0, 22.1, -0.8));

  // Front corner trim posts & second-floor balcony railing
  for (const sx of [-1, 1]) {
    g.add(mesh(box(1.0, 27.2, 1.0, 0.14), cream, sx * 17.6, 15.4, 9.2));
  }
  g.add(mesh(box(10.2, 0.38, 0.55, 0.1), cream, -11.9, 18.6, 9.2));
  for (let i = 0; i < 5; i++) {
    g.add(mesh(cyl(0.18, 0.18, 2.7, 12), cream, -16.0 + i * 2.05, 17.25, 9.2));
  }

  // Gable end triangles (y = 28.8 to 40.0)
  const gablePts = [[-9.6, 0], [9.6, 0], [0, 11.2]];
  for (const sx of [-1, 1]) {
    const gable = mesh(slab(gablePts, 1.2), coral, sx === -1 ? -18.2 : 17.0, 28.8, 0);
    gable.rotation.y = Math.PI / 2;
    g.add(gable);
    // Round attic window on gable exterior
    const atticWin = makeWindow(3.2, 3.2, cream, glow, cream);
    atticWin.position.set(sx * 18.25, 33.4, 0);
    atticWin.rotation.y = sx * (Math.PI / 2);
    g.add(atticWin);
  }

  // Pitched roof slopes (width = 40.0, depth = 22.0)
  const alpha = Math.atan2(11.2, 10.1);
  for (const sz of [-1, 1]) {
    const slope = mesh(box(40.0, 0.9, 15.6, 0.16), roofRed, 0, 34.7, sz * 5.38);
    slope.rotation.x = sz * alpha;
    g.add(slope);

    // Three shingle trim strips per roof slope
    for (const k of [-1, 0, 1]) {
      const dist = k * 3.8;
      const strip = mesh(
        box(39.8, 0.25, 0.65, 0.06),
        coral,
        0,
        34.7 - dist * Math.sin(alpha) + 0.48 * Math.cos(alpha),
        sz * (5.38 + dist * Math.cos(alpha) + 0.48 * Math.sin(alpha))
      );
      strip.rotation.x = sz * alpha;
      g.add(strip);
    }
  }
  const ridgeCap = mesh(cyl(0.6, 0.6, 40.0, 14), coral, 0, 40.55, 0);
  ridgeCap.rotation.z = Math.PI / 2;
  g.add(ridgeCap);

  // Front roof dormer with warm glowing window
  g.add(mesh(box(6.2, 4.4, 4.4, 0.15), cream, 0, 34.8, 5.1));
  const dormerRoof = mesh(box(7.0, 0.65, 5.4, 0.12), roofRed, 0, 37.1, 5.2);
  dormerRoof.rotation.x = 0.22;
  g.add(dormerRoof);
  const dormerWin = makeWindow(3.0, 2.8, cream, glow, cream);
  dormerWin.position.set(0, 34.7, 7.32);
  g.add(dormerWin);

  // Chimney (top at y = 42.0)
  g.add(mesh(box(3.2, 8.0, 3.2, 0.15), roofRed, 12.2, 37.7, -3.8));
  g.add(mesh(box(3.9, 0.7, 3.9, 0.15), cream, 12.2, 41.65, -3.8));

  // Warm glowing windows on back wall (inside & outside) and side walls
  for (const fx of [-9.5, 9.5]) {
    for (const fy of [8.8, 22.4]) {
      const winIn = makeWindow(4.8, 5.2, cream, glow, cream, sky);
      winIn.position.set(fx, fy, -8.38);
      g.add(winIn);

      const winOut = makeWindow(4.8, 5.2, cream, glow, cream, sky);
      winOut.position.set(fx, fy, -9.62);
      winOut.rotation.y = Math.PI;
      g.add(winOut);
    }
  }
  for (const sx of [-1, 1]) {
    for (const fy of [8.8, 22.4]) {
      const sideWin = makeWindow(4.8, 5.0, cream, glow, cream, mint);
      sideWin.position.set(sx * 18.25, fy, 0.5);
      sideWin.rotation.y = sx * (Math.PI / 2);
      g.add(sideWin);
    }
  }

  // Room 1: Ground Left Living Room (y = 1.8)
  g.add(mesh(cyl(4.2, 4.2, 0.16, 20), coral, -8.8, 1.88, 1.2));
  // Sofa
  g.add(mesh(box(7.6, 1.8, 3.6, 0.35), sky, -11.5, 2.7, -4.4));
  g.add(mesh(box(7.6, 2.8, 1.1, 0.3), sky, -11.5, 4.2, -5.65));
  for (const sx of [-1, 1]) {
    g.add(mesh(box(1.1, 2.0, 3.6, 0.25), sky, -11.5 + sx * 3.35, 3.7, -4.4));
    g.add(mesh(box(1.3, 1.2, 0.7, 0.25), yellow, -11.5 + sx * 1.9, 4.0, -4.6));
  }
  // Coffee table & tea set
  g.add(mesh(box(4.2, 0.45, 2.8, 0.15), birch, -7.8, 3.3, 1.6));
  for (const sx of [-1.6, 1.6]) {
    for (const sz of [-1.0, 1.0]) {
      g.add(mesh(cyl(0.22, 0.18, 1.35, 12), wood, -7.8 + sx, 2.48, 1.6 + sz));
    }
  }
  g.add(mesh(cyl(0.45, 0.55, 0.7, 14), coral, -7.8, 3.88, 1.6));
  // Floor lamp
  g.add(mesh(cyl(1.1, 1.2, 0.35, 14), brass, -15.4, 1.98, -6.4));
  g.add(mesh(cyl(0.2, 0.2, 6.4, 12), brass, -15.4, 5.2, -6.4));
  g.add(mesh(cyl(0.95, 1.45, 1.9, 16), glow, -15.4, 8.8, -6.4));

  // Room 2: Ground Right Kitchen & Dining (y = 1.8)
  g.add(mesh(box(7.8, 3.4, 3.0, 0.2), mint, 10.0, 3.5, -6.4));
  g.add(mesh(box(8.1, 0.4, 3.3, 0.12), cream, 10.0, 5.35, -6.4));
  for (const bx of [7.6, 9.0]) {
    for (const bz of [-7.0, -5.8]) {
      g.add(mesh(cyl(0.42, 0.42, 0.18, 12), dark, bx, 5.62, bz));
    }
  }
  g.add(mesh(box(2.8, 7.6, 3.2, 0.25), sky, 15.2, 5.6, -6.3));
  // Dining table & 2 chairs
  g.add(mesh(cyl(2.6, 2.6, 0.45, 18), wood, 7.8, 4.9, 2.2));
  g.add(mesh(cyl(0.45, 0.65, 3.0, 14), wood, 7.8, 3.3, 2.2));
  g.add(mesh(cyl(1.6, 1.7, 0.35, 16), wood, 7.8, 1.98, 2.2));
  const ch1 = makeChair(orange, birch);
  ch1.position.set(4.1, 1.8, 2.2);
  ch1.rotation.y = Math.PI / 2;
  g.add(ch1);
  const ch2 = makeChair(orange, birch);
  ch2.position.set(11.5, 1.8, 2.2);
  ch2.rotation.y = -Math.PI / 2;
  g.add(ch2);

  // Room 3: Second Floor Left Bedroom (y = 15.9)
  g.add(mesh(box(6.4, 1.5, 8.6, 0.25), wood, -11.4, 16.65, -3.2));
  g.add(mesh(box(6.6, 4.2, 0.75, 0.2), wood, -11.4, 18.2, -7.2));
  g.add(mesh(box(5.8, 1.2, 7.8, 0.3), cream, -11.4, 17.7, -3.2));
  g.add(mesh(box(6.0, 0.9, 5.2, 0.28), coral, -11.4, 18.1, -1.8));
  for (const sx of [-1.4, 1.4]) {
    g.add(mesh(box(2.1, 0.7, 1.5, 0.25), yellow, -11.4 + sx, 18.55, -5.6));
  }
  // Nightstand & lamp
  g.add(mesh(box(2.4, 2.4, 2.4, 0.2), birch, -5.5, 17.1, -6.4));
  g.add(mesh(cyl(0.35, 0.55, 1.0, 12), brass, -5.5, 18.8, -6.4));
  g.add(mesh(cyl(0.65, 0.95, 1.1, 14), glow, -5.5, 19.7, -6.4));
  // Bookshelf
  g.add(mesh(box(2.6, 7.4, 4.6, 0.18), birch, -15.4, 19.6, 3.6));
  for (const [bi, colMat] of [roofRed, sky, yellow, mint].entries()) {
    g.add(mesh(box(1.4, 1.6, 0.65, 0.08), colMat, -15.1, 20.6, 2.2 + bi * 0.85));
  }

  // Room 4: Second Floor Right Playroom (y = 15.9)
  g.add(mesh(cyl(3.8, 3.8, 0.16, 20), yellow, 8.8, 15.98, 0.8));
  // Toy blocks stack
  g.add(mesh(box(1.8, 1.8, 1.8, 0.15), roofRed, 5.4, 16.8, 1.8));
  g.add(mesh(box(1.8, 1.8, 1.8, 0.15), sky, 7.4, 16.8, 2.1));
  g.add(mesh(box(1.6, 1.6, 1.6, 0.15), mint, 6.4, 18.5, 1.9));
  // Desk & stool + beanbag
  g.add(mesh(box(5.4, 0.45, 3.0, 0.15), birch, 11.4, 19.3, -5.8));
  for (const sx of [-2.2, 2.2]) {
    g.add(mesh(box(0.55, 3.2, 2.6, 0.12), wood, 11.4 + sx, 17.5, -5.8));
  }
  const stool = mesh(cyl(1.1, 1.1, 0.4, 14), coral, 11.4, 17.8, -3.2);
  g.add(stool);
  g.add(mesh(cyl(0.35, 0.5, 1.7, 12), birch, 11.4, 16.75, -3.2));
  g.add(mesh(ball(2.1, 16), berry, 13.8, 17.5, 3.2));
  // Framed wall picture
  g.add(mesh(box(3.4, 2.8, 0.25, 0.08), wood, 9.2, 22.8, -8.25));
  g.add(mesh(block(2.6, 2.0, 0.14), sky, 9.2, 22.8, -8.12));

  return g;
}

/**
 * Rainbow xylophone with eight tone bars, wooden frame, and two mallets.
 * Real dimensions: 40.0 wide, 7.0 high, 20.0 deep.
 */
export function xylophone() {
  const g = new THREE.Group();
  const birch = MAT.birchWood();
  const wood = MAT.warmWood();
  const brass = MAT.brass();
  const rubber = MAT.rubber();

  const barColors = [
    PAL.tinRed,
    PAL.tangerine,
    PAL.sunYellow,
    PAL.mint,
    PAL.teal,
    PAL.cobalt,
    PAL.berry,
    PAL.magenta,
  ];

  // 4 round wooden feet (y = 0 to 1.1)
  for (const [fx, fz] of [
    [-18.0, 7.8],
    [-18.0, -7.8],
    [18.0, 5.2],
    [18.0, -5.2],
  ]) {
    g.add(mesh(cyl(1.35, 1.5, 1.1, 16), wood, fx, 0.55, fz));
  }

  // Trapezoidal wooden side rails & end cheeks (width = 40.0, depth = 20.0)
  g.add(mesh(box(1.8, 3.6, 20.0, 0.28), wood, -19.1, 2.9, 0));
  g.add(mesh(box(1.8, 3.6, 14.0, 0.28), wood, 19.1, 2.9, 0));

  for (const sz of [-1, 1]) {
    const rail = mesh(box(38.2, 2.6, 1.5, 0.25), birch, 0, 2.4, sz * 6.5);
    rail.rotation.y = sz * 0.085;
    g.add(rail);

    const felt = mesh(box(36.0, 0.45, 0.9, 0.1), rubber, 0, 3.72, sz * 3.8);
    felt.rotation.y = sz * 0.05;
    g.add(felt);
  }

  // 8 glossy rainbow tone bars + brass mounting pins
  for (let i = 0; i < 8; i++) {
    const x = -15.4 + i * 4.4;
    const len = 17.8 - i * 0.95;
    const barMat = paint(barColors[i], { rough: 0.22, metal: 0.3, coat: 0.78 });
    g.add(mesh(box(3.55, 0.88, len, 0.2), barMat, x, 4.24, 0));

    for (const sz of [-1, 1]) {
      const pz = sz * (len * 0.27);
      g.add(mesh(cyl(0.42, 0.42, 0.18, 12), rubber, x, 4.72, pz));
      g.add(mesh(cyl(0.24, 0.24, 0.32, 12), brass, x, 4.86, pz));
    }
  }

  // Two wooden mallets resting cleanly on the bars and front rail (top reaches y = 7.0)
  const malletSpecs = [
    { hx: -6.8, hz: -2.6, sx: -12.2, sz: 7.2, headMat: MAT.lacquerRed() },
    { hx: 5.8, hz: -1.8, sx: 11.4, sz: 5.5, headMat: MAT.lacquerBlue() },
  ];
  for (const m of malletSpecs) {
    const hy = 5.84; // 4.68 bar top + 1.16 radius -> top at y = 7.00
    const sy = 4.05;
    const dx = m.sx - m.hx;
    const dy = sy - hy;
    const dz = m.sz - m.hz;
    const stickLen = Math.hypot(dx, dy, dz);

    const stick = mesh(cyl(0.36, 0.4, stickLen, 12), birch, (m.hx + m.sx) * 0.5, (hy + sy) * 0.5, (m.hz + m.sz) * 0.5);
    stick.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize());
    g.add(stick);

    g.add(mesh(ball(1.16, 16), m.headMat, m.hx, hy, m.hz));
    g.add(mesh(ball(0.48, 12), wood, m.sx, sy, m.sz));
  }

  return g;
}

/**
 * Red and white wooden rocket with four swept fins and glowing porthole.
 * Real dimensions: 15.0 wide, 36.0 high, 15.0 deep.
 */
export function rocketToy() {
  const g = new THREE.Group();
  const red = MAT.lacquerRed();
  const white = paint(PAL.cream, { rough: 0.36, coat: 0.62 });
  const orange = MAT.lacquerOrange();
  const yellow = MAT.lacquerYellow();
  const brass = MAT.brass();
  const dark = MAT.rubber();
  const glass = paint(PAL.cyanGlow, { rough: 0.14, coat: 0.85, glow: 0.85 });

  // Carved wooden flame stand at base (y = 0 to 3.4)
  g.add(mesh(lathe([[0, 0], [1.65, 0], [2.2, 1.1], [1.7, 2.5], [1.1, 3.6], [0, 3.6]], 20), orange));
  g.add(mesh(lathe([[0, 0.4], [1.2, 0.9], [1.35, 2.1], [0.85, 3.4], [0, 3.4]], 18), yellow, 0, 0, 0));

  // Thruster nozzle bell & rear collar
  g.add(mesh(cyl(2.25, 2.85, 1.9, 22), dark, 0, 3.6, 0));
  g.add(mesh(cyl(3.25, 2.5, 1.4, 24), red, 0, 5.1, 0));

  // White main wooden fuselage (y = 5.4 to 26.8)
  const bodyProfile = [
    [0, 5.4],
    [3.15, 5.4],
    [4.15, 8.5],
    [4.8, 12.8],
    [4.88, 16.5],
    [4.55, 20.8],
    [3.95, 24.4],
    [3.42, 26.8],
    [0, 26.8],
  ];
  g.add(mesh(lathe(bodyProfile, 26), white));

  // Decorative red waist bands
  const waist = mesh(ring(4.82, 0.24, 12, 26), red, 0, 12.2, 0);
  waist.rotation.x = Math.PI / 2;
  g.add(waist);

  // Red nose cone (y = 26.8 to 36.0)
  const noseProfile = [
    [0, 26.8],
    [3.5, 26.8],
    [3.18, 28.8],
    [2.52, 31.2],
    [1.65, 33.4],
    [0.85, 35.1],
    [0.35, 35.85],
    [0, 36.0],
  ];
  g.add(mesh(lathe(noseProfile, 26), red));

  // Nose ring collar
  const noseRing = mesh(ring(3.45, 0.22, 12, 24), brass, 0, 26.8, 0);
  noseRing.rotation.x = Math.PI / 2;
  g.add(noseRing);

  // Four swept wooden fins at 45-degree diagonals (foot at y = 0, outer span = 15.0)
  const finOutline = [
    [2.4, 4.5],
    [9.65, 0.14],
    [9.96, 0.14],
    [9.96, 2.2],
    [8.0, 8.6],
    [4.4, 15.4],
    [2.4, 15.4],
  ];
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const holder = new THREE.Group();
    const fin = mesh(slab(finOutline, 0.72, 0.14), red, 0, 0, -0.36);
    holder.add(fin);
    holder.rotation.y = angle;
    g.add(holder);
  }

  // Front & back brass portholes (+z and -z at y = 18.2)
  for (const sz of [-1, 1]) {
    const pz = sz * 4.72;
    const bezel = mesh(ring(2.05, 0.42, 12, 24), brass, 0, 18.2, pz);
    g.add(bezel);
    const dome = mesh(ball(1.82, 18), glass, 0, 18.2, pz - sz * 0.1);
    dome.scale.set(1, 1, 0.45);
    g.add(dome);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      g.add(mesh(ball(0.16, 12), brass, Math.cos(a) * 2.05, 18.2 + Math.sin(a) * 2.05, pz + sz * 0.36));
    }
  }

  return g;
}

/**
 * Toy tower crane with operator cabin, lattice jib, counterweight, and hanging hook.
 * Real dimensions: 32.0 wide, 48.0 high, 9.0 deep.
 */
export function crane() {
  const g = new THREE.Group();
  const yellow = MAT.lacquerYellow();
  const red = MAT.lacquerRed();
  const blue = MAT.lacquerBlue();
  const wood = MAT.birchWood();
  const dark = MAT.rubber();
  const chrome = MAT.chrome();
  const brass = MAT.brass();
  const glow = MAT.cyanGlow();

  const mastX = -4.0;

  // Base platform & 4 outrigger feet (y = 0 to 3.6, depth = 9.0)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(mesh(cyl(1.25, 1.45, 0.85, 14), red, mastX + sx * 4.8, 0.425, sz * 3.05));
    }
  }
  g.add(mesh(box(12.0, 1.6, 8.8, 0.24), wood, mastX, 1.65, 0));
  g.add(mesh(box(6.6, 1.3, 6.4, 0.2), dark, mastX, 3.05, 0));

  // Lattice tower mast (y = 3.6 to 36.0)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(mesh(box(0.85, 32.4, 0.85, 0.12), yellow, mastX + sx * 1.9, 19.8, sz * 1.9));
    }
  }
  const bays = 7;
  for (let i = 0; i < bays; i++) {
    const y0 = 4.2 + i * 4.45;
    const y1 = y0 + 4.45;
    const ym = (y0 + y1) * 0.5;
    for (const sz of [-1, 1]) {
      g.add(mesh(block(3.8, 0.48, 0.45), yellow, mastX, y1, sz * 1.9));
      const diag = mesh(block(0.42, 5.4, 0.42), red, mastX, ym, sz * 1.9);
      diag.rotation.z = i % 2 === 0 ? 0.68 : -0.68;
      g.add(diag);
    }
    for (const sx of [-1, 1]) {
      g.add(mesh(block(0.45, 0.48, 3.8), yellow, mastX + sx * 1.9, y1, 0));
      const sDiag = mesh(block(0.42, 5.4, 0.42), red, mastX + sx * 1.9, ym, 0);
      sDiag.rotation.x = i % 2 === 0 ? 0.68 : -0.68;
      g.add(sDiag);
    }
  }

  // Slewing turntable & operator cabin (front reaches z = +4.4)
  g.add(mesh(cyl(2.8, 2.8, 1.1, 18), dark, mastX, 36.55, 0));
  g.add(mesh(box(5.6, 1.4, 5.2, 0.2), red, mastX, 37.8, 0));

  // Operator cabin beside mast facing +z
  g.add(mesh(box(4.6, 4.4, 4.4, 0.3), red, mastX + 2.4, 38.6, 2.2));
  g.add(mesh(box(3.4, 2.3, 0.32, 0.12), glow, mastX + 2.4, 39.0, 4.32));
  g.add(mesh(box(0.32, 2.3, 3.0, 0.12), glow, mastX + 4.62, 39.0, 2.2));

  // Horizontal jib boom (x = -16.0 to +16.0, total width = 32.0)
  for (const sz of [-1, 1]) {
    g.add(mesh(box(32.0, 0.65, 0.65, 0.12), yellow, 0, 40.3, sz * 1.35));
  }
  g.add(mesh(box(31.6, 0.65, 0.72, 0.12), yellow, 0, 42.9, 0));
  for (let i = 0; i < 10; i++) {
    const bx = -14.4 + i * 3.2;
    g.add(mesh(block(0.42, 0.42, 2.7), red, bx, 40.3, 0));
    for (const sz of [-1, 1]) {
      const rib = mesh(block(0.4, 3.0, 0.4), red, bx, 41.6, sz * 0.68);
      rib.rotation.x = -sz * 0.48;
      g.add(rib);
    }
  }
  for (const ex of [-15.7, 15.7]) {
    g.add(mesh(box(0.6, 2.9, 3.1, 0.12), red, ex, 41.5, 0));
  }

  // Counterweight block on counter-jib
  g.add(mesh(box(4.6, 3.2, 3.8, 0.25), dark, -12.6, 39.4, 0));
  g.add(mesh(box(4.8, 0.65, 4.0, 0.1), yellow, -12.6, 39.4, 0));

  // Apex A-frame peak (reaches y = 48.0) & stay rods
  for (const sx of [-1, 1]) {
    const leg = mesh(box(0.75, 5.4, 0.75, 0.12), red, mastX + sx * 1.15, 45.1, 0);
    leg.rotation.z = sx * 0.24;
    g.add(leg);
  }
  g.add(mesh(ball(0.75, 14), yellow, mastX, 47.25, 0));

  const staySpecs = [
    [-14.5, 43.0],
    [11.5, 43.0],
  ];
  for (const [tx, ty] of staySpecs) {
    const dx = tx - mastX;
    const dy = ty - 47.2;
    const len = Math.hypot(dx, dy);
    const stay = mesh(cyl(0.18, 0.18, len, 12), chrome, (mastX + tx) * 0.5, (47.2 + ty) * 0.5, 0);
    stay.rotation.z = Math.atan2(-dx, dy);
    g.add(stay);
  }

  // Trolley, hoist cables, pulley block & chunky J-hook
  const hookX = 10.6;
  g.add(mesh(box(3.0, 1.15, 3.5, 0.16), blue, hookX, 39.8, 0));
  for (const sx of [-0.95, 0.95]) {
    for (const sz of [-1.45, 1.45]) {
      const wh = mesh(cyl(0.45, 0.45, 0.35, 12), dark, hookX + sx, 40.3, sz);
      wh.rotation.x = Math.PI / 2;
      g.add(wh);
    }
  }
  for (const sz of [-0.45, 0.45]) {
    g.add(mesh(cyl(0.12, 0.12, 16.5, 12), chrome, hookX, 31.1, sz));
  }
  g.add(mesh(box(2.0, 2.2, 1.8, 0.2), yellow, hookX, 22.1, 0));
  const sheave = mesh(cyl(0.75, 0.75, 0.5, 14), dark, hookX, 22.1, 0);
  sheave.rotation.x = Math.PI / 2;
  g.add(sheave);

  const hookPts = [
    [hookX, 21.1, 0],
    [hookX, 19.6, 0],
    [hookX + 0.9, 18.4, 0],
    [hookX + 2.0, 18.6, 0],
    [hookX + 2.4, 19.7, 0],
  ];
  g.add(mesh(wire(hookPts, 0.38, 24, 12), brass));
  g.add(mesh(ball(0.44, 12), brass, hookX + 2.4, 19.7, 0));

  return g;
}

/**
 * Pyramid of six stacked rainbow cups (3-2-1) with star emblems.
 * Real dimensions: 23.0 wide, 23.0 high, 9.0 deep.
 */
export function cups() {
  const g = new THREE.Group();
  const accent = MAT.creamPaint();
  const cupColors = [
    PAL.tinRed,
    PAL.tangerine,
    PAL.sunYellow,
    PAL.mint,
    PAL.cobalt,
    PAL.berry,
  ];
  const mats = cupColors.map((c) => paint(c, { rough: 0.28, coat: 0.72 }));

  const rBot = 3.83;
  const rTop = 3.05;
  const h = 7.7;

  // Row 1 (bottom 3 cups at y = 0)
  for (let i = 0; i < 3; i++) {
    const cup = makeStackCup(rBot, rTop, h, mats[i], accent);
    cup.position.set((i - 1) * 7.66, 0, 0);
    g.add(cup);
  }

  // Row 2 (middle 2 cups resting solidly on Row 1)
  for (let i = 0; i < 2; i++) {
    const cup = makeStackCup(rBot, rTop, h, mats[3 + i], accent);
    cup.position.set((i - 0.5) * 7.66, 7.6, 0);
    g.add(cup);
  }

  // Row 3 (top cup -> top with ring at y = 23.0)
  const topCup = makeStackCup(rBot, rTop, h, mats[5], accent);
  topCup.position.set(0, 15.1, 0);
  g.add(topCup);

  return g;
}

/**
 * Toy floor drum with chrome tension lugs, gold stars, and crossed drumsticks.
 * Real dimensions: 20.0 wide, 14.0 high, 18.2 deep.
 */
export function drumKit() {
  const g = new THREE.Group();
  const red = MAT.lacquerRed();
  const blue = MAT.lacquerBlue();
  const yellow = MAT.lacquerYellow();
  const cream = MAT.creamPaint();
  const chrome = MAT.chrome();
  const birch = MAT.birchWood();
  const orange = MAT.lacquerOrange();

  // Bottom & top drum hoops (rim bottom sits at y = 0)
  for (const hy of [0.46, 11.44]) {
    const hoop = mesh(ring(8.55, 0.46, 12, 28), blue, 0, hy, 0);
    hoop.rotation.x = Math.PI / 2;
    g.add(hoop);
  }

  // Drum shell & drumhead
  g.add(mesh(cyl(8.4, 8.4, 10.6, 28), red, 0, 5.95, 0));
  g.add(mesh(cyl(8.35, 8.35, 0.45, 28), cream, 0, 11.35, 0));

  // Decorative top & bottom accent bands
  for (const by of [1.85, 10.05]) {
    g.add(mesh(cyl(8.46, 8.46, 0.8, 28), yellow, 0, by, 0));
  }

  // 8 chrome tension rods & 8 star emblems spaced evenly around the shell
  const count = 8;
  for (let i = 0; i < count; i++) {
    const lugAngle = (i / count) * Math.PI * 2;
    const lx = Math.sin(lugAngle) * 8.66;
    const lz = Math.cos(lugAngle) * 8.66;
    g.add(mesh(cyl(0.2, 0.2, 10.6, 12), chrome, lx, 5.95, lz));
    for (const ly of [2.4, 9.5]) {
      const lug = mesh(box(0.75, 1.15, 0.65, 0.14), chrome, lx, ly, lz);
      lug.rotation.y = lugAngle;
      g.add(lug);
    }

    // Star centered between lugs
    const starAngle = lugAngle + Math.PI / count;
    const starHolder = new THREE.Group();
    starHolder.add(makeStar(1.65, 0.74, 0.36, yellow, 0, 5.95, 8.32));
    starHolder.rotation.y = starAngle;
    g.add(starHolder);
  }

  // Two crossed drumsticks on top (span x = -10.0 to +10.0, top at y = 14.0)
  // Lower stick resting across the top hoop
  const stick1 = new THREE.Group();
  stick1.add(mesh(cyl(0.38, 0.46, 18.6, 14), birch, 0, 0, 0));
  stick1.add(mesh(cyl(0.49, 0.49, 4.2, 14), orange, 0, -7.1, 0));
  stick1.add(mesh(ball(0.72, 14), birch, 0, 9.3, 0));
  stick1.rotation.z = Math.PI / 2;
  stick1.rotation.y = 0.28;
  stick1.position.set(0.3, 12.22, 0.8);
  g.add(stick1);

  // Upper stick crossing cleanly above stick1, angled up to y = 14.0
  const stick2 = new THREE.Group();
  stick2.add(mesh(cyl(0.38, 0.46, 18.6, 14), birch, 0, 0, 0));
  stick2.add(mesh(cyl(0.49, 0.49, 4.2, 14), orange, 0, -7.1, 0));
  stick2.add(mesh(ball(0.72, 14), birch, 0, 9.3, 0));
  stick2.rotation.z = Math.PI / 2 - 0.068;
  stick2.rotation.y = -0.28;
  stick2.position.set(-0.3, 12.65, -0.8);
  g.add(stick2);

  return g;
}

/**
 * Painted wooden giraffe on four rolling wheels.
 * Real dimensions: 16.0 wide, 38.0 high, 24.0 deep.
 */
export function giraffe() {
  const g = new THREE.Group();
  const yellow = MAT.lacquerYellow();
  const red = MAT.lacquerRed();
  const blue = MAT.lacquerBlue();
  const birch = MAT.birchWood();
  const darkWood = MAT.darkWood();
  const cream = MAT.creamPaint();
  const coral = paint(PAL.coral, { rough: 0.4, coat: 0.5 });
  const chrome = MAT.chrome();
  const dark = MAT.rubber();

  // Rolling wooden base plank (y = 3.5 to 5.7, front pull knob reaches z = +12.0)
  g.add(mesh(box(11.4, 2.2, 22.8, 0.38), birch, 0, 4.6, 0));
  const pullKnob = mesh(cyl(0.75, 0.55, 1.1, 14), red, 0, 4.6, 11.45);
  pullKnob.rotation.x = Math.PI / 2;
  g.add(pullKnob);

  // Two axles & four wooden wheels (y = 0 to 6.4, outer width = 16.0)
  for (const az of [-7.2, 7.2]) {
    const axle = mesh(cyl(0.6, 0.6, 15.6, 14), chrome, 0, 3.2, az);
    axle.rotation.z = Math.PI / 2;
    g.add(axle);

    for (const sx of [-1, 1]) {
      const wheel = mesh(cyl(3.2, 3.2, 2.2, 24), red, sx * 6.7, 3.2, az);
      wheel.rotation.z = Math.PI / 2;
      g.add(wheel);

      const hubDisc = mesh(cyl(2.15, 2.15, 2.32, 20), birch, sx * 6.7, 3.2, az);
      hubDisc.rotation.z = Math.PI / 2;
      g.add(hubDisc);

      const cap = mesh(cyl(0.95, 0.95, 0.42, 14), blue, sx * 7.82, 3.2, az);
      cap.rotation.z = Math.PI / 2;
      g.add(cap);
    }
  }

  // Four legs standing solidly on the base plank
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const lx = sx * 3.0;
      const lz = sz * 5.6 - 0.8;
      g.add(mesh(cyl(1.25, 1.45, 5.2, 16), yellow, lx, 8.1, lz));
      g.add(mesh(cyl(1.48, 1.52, 1.1, 16), darkWood, lx, 6.05, lz));
    }
  }

  // Rounded wooden torso
  g.add(mesh(box(8.8, 6.4, 14.4, 1.45), yellow, 0, 13.0, -0.8));

  // Torso giraffe spots
  for (const sx of [-1, 1]) {
    g.add(makeSpot(1.35, 0.35, darkWood, sx * 4.35, 13.8, -3.8));
    g.add(makeSpot(1.05, 0.35, darkWood, sx * 4.35, 11.8, 0.2));
    g.add(makeSpot(1.25, 0.35, darkWood, sx * 4.35, 14.0, 3.2));
  }

  // Curved cord tail at the back (-z)
  const tailPts = [
    [0, 14.2, -7.8],
    [0, 12.6, -10.0],
    [0, 10.6, -11.1],
    [0, 9.2, -11.2],
  ];
  g.add(mesh(wire(tailPts, 0.34, 18, 12), birch));
  g.add(mesh(ball(0.85, 14), darkWood, 0, 8.85, -11.2));

  // Long forward-angled tapered neck
  const neckGeo = taper(box(4.6, 15.6, 5.0, 0.85), 0.72, 0.74);
  const neck = mesh(neckGeo, yellow, 0, 22.4, 5.55);
  neck.rotation.x = 0.18;
  g.add(neck);

  // Neck spots & wooden mane pegs
  for (const [ny, nz, sx, r] of [
    [18.8, 4.9, -1, 0.9],
    [22.4, 5.55, 1, 0.85],
    [26.0, 6.2, -1, 0.75],
  ]) {
    g.add(makeSpot(r, 0.35, darkWood, sx * 1.9, ny, nz));
  }
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const my = 17.5 + t * 10.5;
    const mz = 2.55 + t * 1.85;
    const peg = mesh(box(0.85, 1.35, 1.25, 0.25), darkWood, 0, my, mz);
    peg.rotation.x = 0.18;
    g.add(peg);
  }

  // Head & cream muzzle (reaches z = +12.0)
  g.add(mesh(box(5.4, 4.6, 5.8, 1.05), yellow, 0, 31.4, 7.0));
  g.add(mesh(box(4.0, 3.4, 4.8, 1.05), cream, 0, 30.4, 9.6));

  // Eyes, rosy cheeks, nostrils
  for (const sx of [-1, 1]) {
    const eyeWhite = mesh(cyl(0.75, 0.75, 0.32, 16), cream, sx * 2.65, 31.8, 8.2);
    eyeWhite.rotation.z = Math.PI / 2;
    g.add(eyeWhite);
    const pupil = mesh(cyl(0.45, 0.45, 0.36, 14), dark, sx * 2.75, 31.8, 8.25);
    pupil.rotation.z = Math.PI / 2;
    g.add(pupil);

    const cheek = mesh(cyl(0.65, 0.65, 0.25, 14), coral, sx * 2.68, 30.1, 8.6);
    cheek.rotation.z = Math.PI / 2;
    g.add(cheek);

    g.add(mesh(ball(0.32, 12), darkWood, sx * 0.95, 31.0, 11.82));
  }

  // Wooden ears
  for (const sx of [-1, 1]) {
    const ear = mesh(box(2.4, 1.3, 0.65, 0.3), yellow, sx * 3.55, 32.8, 5.8);
    ear.rotation.z = sx * 0.35;
    ear.rotation.y = -sx * 0.25;
    g.add(ear);
  }

  // Two giraffe ossicones (horns) with round wooden knobs (top at y = 38.0)
  for (const sx of [-1, 1]) {
    const stalk = mesh(cyl(0.44, 0.56, 3.4, 14), yellow, sx * 1.4, 35.1, 6.0);
    stalk.rotation.z = -sx * 0.14;
    g.add(stalk);
    g.add(mesh(ball(0.95, 14), darkWood, sx * 1.65, 37.05, 6.0));
  }

  return g;
}
