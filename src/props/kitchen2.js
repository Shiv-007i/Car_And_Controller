// Giant kitchen counter props: breakfast, baking, and coffee gear, made in code.
import * as THREE from 'three/webgpu';
import { box, cyl, lathe, mesh, paint, roundedRectOutline, slab, starOutline, taper, wire } from '../shapes.js';

const ball = (r, n = 16) => new THREE.SphereGeometry(r, n, Math.max(6, n >> 1));
const torus = (r, tube, rSeg = 10, tSeg = 20) => new THREE.TorusGeometry(r, tube, rSeg, tSeg);

/** Push a flat [x, y] outline out along z, centred on z = 0. */
function extrude(outline, depth, bevel = 0) {
  const g = slab(outline, depth, bevel);
  g.translate(0, 0, -depth * 0.5);
  return g;
}

/** Add rounded end caps to a wire mesh so open tube ends look solid. */
function cappedWire(points, r, mat, steps = 20, sides = 12) {
  const g = new THREE.Group();
  g.add(mesh(wire(points, r, steps, sides), mat));
  const cap = ball(r, sides);
  const first = points[0];
  const last = points[points.length - 1];
  g.add(mesh(cap, mat, first[0], first[1], first[2]));
  g.add(mesh(cap, mat, last[0], last[1], last[2]));
  return g;
}

// Harmonious saturated toy-kitchen palette
const PAL = {
  mint: '#48c9aa',
  mintDeep: '#2da589',
  chrome: '#e6edf2',
  steel: '#cfd8df',
  aluminum: '#dce3ea',
  darkMetal: '#262a31',
  rubber: '#2d3138',
  bakelite: '#1d2026',
  ceramic: '#f7f3ea',
  plateStripe: '#3a8ec7',
  crockBand: '#2b7bba',
  terracotta: '#d68358',
  glass: '#cbe6ee',
  milk: '#faf8f2',
  capBlue: '#1f6fe5',
  cream: '#fbf3de',
  woodOak: '#9e5a2b',
  woodLight: '#c98e4e',
  woodDark: '#733e1b',
  brass: '#e0a932',
  crust: '#9c5425',
  crumb: '#e3a654',
  pancake: '#de923b',
  butter: '#ffe047',
  syrup: '#8c3208',
  strawberry: '#db2230',
  blueberry: '#293c7d',
  leaf: '#45a83e',
  appleRed: '#d92626',
  appleGreen: '#63b832',
  orange: '#f57c14',
  banana: '#f7cf28',
  grape: '#6d2c8a',
  bookRed: '#d6382b',
  teal: '#2a9d8f',
  coral: '#e76f51',
  ink: '#3a3e54',
  eggWhite: '#ffffff',
  eggYolk: '#ffb703',
  spatula: '#ef476f',
  cupPaper: '#ff6b94',
  sponge: '#e39d44',
  frosting: '#fff0f5',
  cherry: '#d90429',
  pink: '#f79eb1',
  redGlow: '#ff3b30',
  sprinkles: ['#ff2e63', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5'],
};

/**
 * Build a toasted loaf slice with crust rim, proud golden crumb faces, and optional melting butter.
 */
function makeToastSlice(withButter = false) {
  const g = new THREE.Group();
  const crustOutline = [
    [-7.8, 0.0],
    [7.8, 0.0],
    [8.2, 5.2],
    [8.7, 7.2],
    [7.9, 8.8],
    [5.2, 9.7],
    [0.0, 10.0],
    [-5.2, 9.7],
    [-7.9, 8.8],
    [-8.7, 7.2],
    [-8.2, 5.2],
  ];
  const crumbOutline = crustOutline.map(([x, y]) => [x * 0.85, 0.75 + y * 0.84]);
  const crustMat = paint(PAL.crust, { rough: 0.78 });
  const crumbMat = paint(PAL.crumb, { rough: 0.88 });

  g.add(mesh(extrude(crustOutline, 1.9, 0.14), crustMat));
  g.add(mesh(extrude(crumbOutline, 2.24, 0.06), crumbMat));

  if (withButter) {
    const butterMat = paint(PAL.butter, { rough: 0.25, coat: 0.55 });
    const pat = mesh(box(3.4, 2.6, 0.55, 0.24), butterMat, -0.8, 5.8, 1.25);
    pat.rotation.z = 0.22;
    g.add(pat);
  }
  return g;
}

// Retro chrome and mint toaster with two slices popping out: 34 wide, 30 high, 20 deep.
export function toaster() {
  const g = new THREE.Group();
  const mintMat = paint(PAL.mint, { rough: 0.24, coat: 0.78 });
  const mintDeepMat = paint(PAL.mintDeep, { rough: 0.35, coat: 0.5 });
  const chromeMat = paint(PAL.chrome, { rough: 0.14, metal: 0.92 });
  const rubberMat = paint(PAL.rubber, { rough: 0.85 });
  const darkSlotMat = paint(PAL.bakelite, { rough: 0.9 });
  const creamMat = paint(PAL.cream, { rough: 0.45, coat: 0.2 });
  const redMat = paint(PAL.redGlow, { rough: 0.3, coat: 0.45, glow: 0.9 });
  const leverMat = paint(PAL.bookRed, { rough: 0.3, coat: 0.55 });

  // Four rubber-padded chrome feet sitting on y = 0
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(mesh(cyl(1.4, 1.5, 0.8, 16), rubberMat, sx * 12.2, 0.4, sz * 6.2));
      g.add(mesh(cyl(1.15, 1.38, 1.0, 16), chromeMat, sx * 12.2, 1.3, sz * 6.2));
    }
  }

  // Chrome skirt base and retro tapered mint housing
  g.add(mesh(box(32.4, 2.6, 18.6, 1.0), chromeMat, 0, 2.9, 0));
  g.add(mesh(taper(box(31.8, 17.6, 18.0, 3.0), 0.93, 0.90), mintMat, 0, 12.8, 0));

  // Curved chrome carry handles on left and right ends (reaching x = ±17)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const lug = mesh(cyl(0.8, 0.9, 1.6, 12), chromeMat, sx * 15.2, 14.0, sz * 3.8);
      lug.rotation.z = Math.PI / 2;
      g.add(lug);
    }
    g.add(
      mesh(
        wire(
          [
            [sx * 15.1, 14.0, -3.8],
            [sx * 16.5, 14.0, -3.0],
            [sx * 16.5, 14.0, 3.0],
            [sx * 15.1, 14.0, 3.8],
          ],
          0.5,
          20,
          12
        ),
        chromeMat
      )
    );
  }

  // Chrome top deck and two framed toast slots
  g.add(mesh(box(29.0, 1.1, 15.8, 0.5), chromeMat, 0, 21.45, 0));
  for (const sz of [-3.3, 3.3]) {
    g.add(mesh(box(21.2, 0.4, 2.8, 0.12), darkSlotMat, 0, 21.95, sz));
    for (const lipZ of [-1.6, 1.6]) {
      g.add(mesh(box(22.0, 0.35, 0.45, 0.15), chromeMat, 0, 22.12, sz + lipZ));
    }
    for (const lipX of [-10.8, 10.8]) {
      g.add(mesh(box(0.5, 0.35, 3.6, 0.15), chromeMat, lipX, 22.12, sz));
    }
  }

  // Front (+z) controls: lever slot, retro badge, glowing jewel, and browning dial (reaches z = +10)
  const badge = mesh(box(5.8, 1.8, 0.6, 0.25), chromeMat, 0, 14.8, 8.65);
  badge.rotation.x = -0.05;
  g.add(badge);
  const badgeInset = mesh(box(4.0, 0.7, 0.25, 0.1), mintDeepMat, 0, 14.8, 8.95);
  badgeInset.rotation.x = -0.05;
  g.add(badgeInset);

  const jewelBezel = mesh(cyl(0.85, 0.95, 0.45, 16), chromeMat, 0, 8.8, 8.92);
  jewelBezel.rotation.x = Math.PI / 2;
  g.add(jewelBezel);
  g.add(mesh(ball(0.6, 12), redMat, 0, 8.8, 9.15));

  const slotTrack = mesh(box(1.1, 8.2, 0.55, 0.2), darkSlotMat, -8.5, 12.2, 8.75);
  slotTrack.rotation.x = -0.05;
  g.add(slotTrack);
  g.add(mesh(box(0.6, 0.6, 1.0, 0.18), chromeMat, -8.5, 14.5, 9.1));
  g.add(mesh(box(2.8, 1.15, 0.9, 0.35), leverMat, -8.5, 14.5, 9.55));

  const dialBezel = mesh(cyl(2.4, 2.55, 0.55, 20), chromeMat, 8.5, 10.6, 8.85);
  dialBezel.rotation.x = Math.PI / 2;
  g.add(dialBezel);
  const dialFace = mesh(cyl(1.85, 1.85, 0.35, 20), creamMat, 8.5, 10.6, 9.12);
  dialFace.rotation.x = Math.PI / 2;
  g.add(dialFace);
  const dialKnob = mesh(box(0.9, 2.5, 0.85, 0.28), mintDeepMat, 8.5, 10.6, 9.57);
  dialKnob.rotation.z = -0.4;
  g.add(dialKnob);

  // Rear (-z) power cord grommet and tucked cord stub (within z >= -10)
  const grommet = mesh(cyl(0.85, 0.95, 0.5, 12), rubberMat, -9.8, 5.4, -9.0);
  grommet.rotation.x = Math.PI / 2;
  g.add(grommet);
  g.add(
    cappedWire(
      [
        [-9.8, 5.4, -9.2],
        [-9.8, 4.4, -9.7],
        [-7.6, 2.6, -9.6],
        [-5.2, 2.3, -9.2],
      ],
      0.3,
      rubberMat,
      14,
      12
    )
  );

  // Two golden toasted bread slices popping out of the top slots (top at y = 30)
  const backSlice = makeToastSlice(false);
  backSlice.position.set(-0.4, 20.0, -3.3);
  backSlice.rotation.z = -0.04;
  g.add(backSlice);

  const frontSlice = makeToastSlice(true);
  frontSlice.position.set(0.5, 19.3, 3.3);
  frontSlice.rotation.z = 0.045;
  g.add(frontSlice);

  return g;
}

/**
 * Build a plump strawberry with green star calyx and stem.
 */
function makeStrawberry() {
  const g = new THREE.Group();
  const berryMat = paint(PAL.strawberry, { rough: 0.3, coat: 0.48 });
  const leafMat = paint(PAL.leaf, { rough: 0.55 });
  const body = lathe(
    [
      [0.0, 0.0],
      [0.65, 0.25],
      [1.3, 1.05],
      [1.48, 1.95],
      [1.15, 2.68],
      [0.5, 2.95],
      [0.0, 2.98],
    ],
    14
  );
  g.add(mesh(body, berryMat));

  const calyx = mesh(extrude(starOutline(1.15, 0.48, 5), 0.22, 0.05), leafMat, 0, 2.95, 0);
  calyx.rotation.x = -Math.PI / 2;
  g.add(calyx);
  g.add(mesh(cyl(0.12, 0.16, 0.65, 12), leafMat, 0, 3.25, 0));
  return g;
}

// Stack of seven pancakes on a plate, butter, syrup running down, berries: 26 wide, 17 high, 26 deep.
export function pancakes() {
  const g = new THREE.Group();
  const plateMat = paint(PAL.ceramic, { rough: 0.22, coat: 0.68 });
  const stripeMat = paint(PAL.plateStripe, { rough: 0.26, coat: 0.6 });
  const cakeMat = paint(PAL.pancake, { rough: 0.72 });
  const butterMat = paint(PAL.butter, { rough: 0.24, coat: 0.58 });
  const syrupMat = paint(PAL.syrup, { rough: 0.08, coat: 0.92 });
  const blueMat = paint(PAL.blueberry, { rough: 0.38, coat: 0.35 });
  const darkMat = paint(PAL.bakelite, { rough: 0.7 });

  // Rimmed ceramic breakfast plate resting on y = 0 (radius = 13 -> 26 wide)
  const plateGeo = lathe(
    [
      [0.0, 0.05],
      [7.4, 0.0],
      [8.0, 0.25],
      [9.2, 0.8],
      [12.7, 2.15],
      [13.0, 2.35],
      [12.45, 2.42],
      [9.0, 1.05],
      [7.5, 0.88],
      [0.0, 0.85],
    ],
    24
  );
  g.add(mesh(plateGeo, plateMat));
  const rimStripe = mesh(torus(11.6, 0.18, 12, 24), stripeMat, 0, 2.12, 0);
  rimStripe.rotation.x = Math.PI / 2;
  g.add(rimStripe);

  // Stack of seven slightly varied, hand-stacked pancakes (y = 0.85 to y = 12.0)
  const stackOffsets = [
    [0.0, 0.0, 7.85, 0.01],
    [0.24, -0.18, 7.95, -0.02],
    [-0.22, 0.2, 7.75, 0.025],
    [0.18, 0.22, 7.9, -0.015],
    [-0.25, -0.16, 7.8, 0.02],
    [0.15, -0.22, 7.7, -0.02],
    [0.0, 0.05, 7.6, 0.01],
  ];
  for (let i = 0; i < 7; i++) {
    const [ox, oz, rad, tilt] = stackOffsets[i];
    const pGeo = lathe(
      [
        [0.0, 0.0],
        [rad - 0.65, 0.02],
        [rad, 0.55],
        [rad, 1.08],
        [rad - 0.65, 1.62],
        [0.0, 1.66],
      ],
      20
    );
    const cake = mesh(pGeo, cakeMat, ox, 0.85 + i * 1.58, oz);
    cake.rotation.z = tilt;
    cake.rotation.x = -tilt * 0.7;
    g.add(cake);
  }

  // Glossy syrup pool on top of the 7th pancake and puddle on the plate well
  g.add(mesh(cyl(6.2, 6.45, 0.34, 20), syrupMat, 0, 12.02, 0.05));
  g.add(mesh(cyl(8.6, 9.0, 0.24, 20), syrupMat, 0, 0.96, 0));

  // Six glossy maple syrup drips running down the pancake edges onto the plate
  const dripAngles = [0.25, 1.35, 2.35, 3.45, 4.45, 5.4];
  for (let i = 0; i < dripAngles.length; i++) {
    const a = dripAngles[i];
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const reach = 8.2 + (i % 2) * 0.5;
    const pts = [
      [ca * 5.2, 12.12, sa * 5.2],
      [ca * 7.55, 11.4, sa * 7.55],
      [ca * 8.05, 8.2, sa * 8.05],
      [ca * 8.15, 4.8, sa * 8.15],
      [ca * reach, 1.12, sa * reach],
    ];
    g.add(cappedWire(pts, 0.44, syrupMat, 16, 12));
    const puddleDrop = mesh(ball(0.95, 12), syrupMat, ca * reach, 1.05, sa * reach);
    puddleDrop.scale.y = 0.28;
    g.add(puddleDrop);
  }

  // Melting pat of butter on top
  g.add(mesh(cyl(3.0, 3.55, 0.42, 18), butterMat, 0.1, 12.22, 0.15));
  const butterPat = mesh(box(3.9, 1.65, 3.9, 0.32), butterMat, 0.1, 13.0, 0.15);
  butterPat.rotation.y = 0.42;
  butterPat.rotation.z = -0.05;
  g.add(butterPat);

  // Crown strawberry nestled onto the butter pat peaking at y = 17, plus two flanking strawberries
  const topBerry = makeStrawberry();
  topBerry.position.set(-0.3, 13.45, -0.2);
  topBerry.rotation.z = 0.08;
  g.add(topBerry);

  const sideBerry = makeStrawberry();
  sideBerry.position.set(2.85, 12.05, -2.5);
  sideBerry.rotation.x = -0.25;
  sideBerry.rotation.z = -0.35;
  g.add(sideBerry);

  const plateBerry = makeStrawberry();
  plateBerry.position.set(9.2, 1.25, 3.9);
  plateBerry.rotation.z = -0.85;
  plateBerry.rotation.y = 0.4;
  g.add(plateBerry);

  // Plump blueberries on top of the stack and on the plate
  const blueberrySpots = [
    [2.9, 12.7, 2.3],
    [1.6, 12.7, 3.9],
    [-3.6, 12.7, 2.4],
    [-4.3, 12.7, -2.2],
    [-8.6, 1.75, 4.9],
    [-9.6, 1.85, 3.4],
    [7.8, 1.65, -5.8],
  ];
  for (const [bx, by, bz] of blueberrySpots) {
    const berry = mesh(ball(0.95, 12), blueMat, bx, by, bz);
    berry.scale.y = 0.84;
    g.add(berry);
    g.add(mesh(cyl(0.32, 0.25, 0.15, 12), darkMat, bx, by + 0.78, bz));
  }

  return g;
}

// Glass bottle with blue cap and cow label: 11 wide, 32 high, 11 deep.
export function milkBottle() {
  const g = new THREE.Group();
  const glassMat = paint(PAL.glass, { rough: 0.08, coat: 0.95 });
  const milkMat = paint(PAL.milk, { rough: 0.14, coat: 0.85 });
  const capMat = paint(PAL.capBlue, { rough: 0.34, coat: 0.52 });
  const labelMat = paint(PAL.cream, { rough: 0.55 });
  const whiteMat = paint(PAL.eggWhite, { rough: 0.4, coat: 0.3 });
  const pinkMat = paint(PAL.pink, { rough: 0.45, coat: 0.2 });
  const darkMat = paint(PAL.bakelite, { rough: 0.55 });
  const hornMat = paint(PAL.butter, { rough: 0.45, coat: 0.25 });

  // Thick glass base heel sitting on y = 0
  const baseGeo = lathe(
    [
      [0.0, 0.0],
      [4.45, 0.0],
      [5.0, 0.45],
      [5.06, 1.65],
      [0.0, 1.65],
    ],
    24
  );
  g.add(mesh(baseGeo, glassMat));

  // Milk-filled glossy main cylinder body
  const milkGeo = lathe(
    [
      [0.0, 1.6],
      [5.06, 1.6],
      [5.06, 20.2],
      [4.75, 22.8],
      [0.0, 22.8],
    ],
    24
  );
  g.add(mesh(milkGeo, milkMat));

  // Ice-blue glass shoulder, neck, and lip
  const neckGeo = lathe(
    [
      [0.0, 22.75],
      [4.76, 22.75],
      [3.9, 24.8],
      [2.85, 26.8],
      [2.6, 28.6],
      [3.0, 29.4],
      [2.88, 30.0],
      [0.0, 30.0],
    ],
    24
  );
  g.add(mesh(neckGeo, glassMat));

  // Blue dairy cap with 12 crimp ribs and top pull ring (top at y = 32)
  const capGeo = lathe(
    [
      [0.0, 28.8],
      [3.22, 28.8],
      [3.16, 31.3],
      [2.82, 31.85],
      [2.25, 32.0],
      [0.0, 32.0],
    ],
    24
  );
  g.add(mesh(capGeo, capMat));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.add(mesh(cyl(0.2, 0.22, 2.2, 12), capMat, Math.cos(a) * 3.1, 30.0, Math.sin(a) * 3.1));
  }
  const capRing = mesh(torus(1.95, 0.14, 12, 20), whiteMat, 0, 31.86, 0);
  capRing.rotation.x = Math.PI / 2;
  g.add(capRing);

  // Wrap-around dairy label band with blue trim borders
  g.add(mesh(cyl(5.1, 5.1, 10.2, 24), labelMat, 0, 12.8, 0));
  g.add(mesh(cyl(5.14, 5.14, 0.72, 24), capMat, 0, 17.6, 0));
  g.add(mesh(cyl(5.14, 5.14, 0.72, 24), capMat, 0, 8.0, 0));

  // Raised 3D cow face emblem on the +z front of the label (outer tip at z = 5.5 -> 11 wide/deep)
  g.add(mesh(box(3.3, 3.4, 0.52, 0.8), whiteMat, 0, 13.4, 5.05));
  g.add(mesh(box(3.05, 1.65, 0.52, 0.68), pinkMat, 0, 12.0, 5.2));
  g.add(mesh(ball(0.16, 12), darkMat, -0.68, 12.15, 5.34));
  g.add(mesh(ball(0.16, 12), darkMat, 0.68, 12.15, 5.34));

  // Eyes, forehead spot, floppy ears, and horns
  for (const sx of [-1, 1]) {
    g.add(mesh(ball(0.3, 12), darkMat, sx * 0.85, 13.6, 5.18));
    g.add(mesh(ball(0.11, 12), whiteMat, sx * 0.78, 13.72, 5.4));
    const ear = mesh(box(1.3, 0.72, 0.38, 0.28), darkMat, sx * 2.0, 14.2, 4.72);
    ear.rotation.z = sx * -0.35;
    ear.rotation.y = sx * -0.35;
    g.add(ear);
    const horn = mesh(cyl(0.14, 0.32, 1.05, 12), hornMat, sx * 1.05, 15.25, 4.92);
    horn.rotation.z = sx * -0.35;
    g.add(horn);
  }
  const headSpot = mesh(ball(0.68, 12), darkMat, -0.65, 14.25, 4.95);
  headSpot.scale.set(1.1, 0.85, 0.6);
  g.add(headSpot);

  // Decorative cow spots around the sides of the label (outer reach r = 5.5 -> 11 wide)
  for (const [sx, sz, sy, sc] of [
    [-4.85, 1.55, 14.0, 1.1],
    [-4.55, -2.2, 11.4, 0.95],
    [4.85, 1.5, 11.6, 1.05],
    [4.6, -2.1, 14.2, 0.95],
  ]) {
    const spot = mesh(ball(sc, 12), darkMat, sx, sy, sz);
    spot.scale.set(0.42, 0.9, 0.9);
    spot.rotation.y = Math.atan2(sx, sz);
    g.add(spot);
  }

  return g;
}

/**
 * Build an apple with dimpled crown, curved stem, and fresh leaf.
 */
function makeApple(color) {
  const g = new THREE.Group();
  const skinMat = paint(color, { rough: 0.24, coat: 0.68 });
  const stemMat = paint(PAL.woodDark, { rough: 0.8 });
  const leafMat = paint(PAL.leaf, { rough: 0.5 });

  const body = lathe(
    [
      [0.0, 0.45],
      [1.7, 0.0],
      [3.15, 0.95],
      [3.65, 2.75],
      [3.4, 4.85],
      [2.1, 6.1],
      [0.85, 5.95],
      [0.0, 5.35],
    ],
    18
  );
  g.add(mesh(body, skinMat));
  g.add(
    cappedWire(
      [
        [0, 5.3, 0],
        [0.18, 6.25, 0.1],
        [0.52, 6.95, 0.25],
      ],
      0.2,
      stemMat,
      12,
      12
    )
  );
  const leaf = mesh(
    extrude(
      [
        [0, 0],
        [0.9, 0.55],
        [2.0, 0.25],
        [1.1, -0.4],
      ],
      0.16,
      0.04
    ),
    leafMat,
    0.25,
    6.45,
    0.15
  );
  leaf.rotation.set(0.4, 0.3, 0.35);
  g.add(leaf);
  return g;
}

/**
 * Build a single curved yellow banana with brown crown end and blossom tip.
 */
function makeBanana() {
  const g = new THREE.Group();
  const peelMat = paint(PAL.banana, { rough: 0.42, coat: 0.28 });
  const tipMat = paint(PAL.woodDark, { rough: 0.85 });

  const pts = [
    [0, 0, 0],
    [-1.4, -2.5, 0],
    [-1.9, -5.8, 0],
    [-1.1, -8.9, 0],
    [0.5, -11.4, 0],
  ];
  g.add(mesh(wire(pts, 1.32, 18, 12), peelMat));

  // Tapered upper neck to stem crown and lower tip cap
  const topNeck = mesh(cyl(0.55, 1.32, 1.8, 12), peelMat, 0.45, 0.72, 0);
  topNeck.rotation.z = -0.52;
  g.add(topNeck);

  const botCone = mesh(cyl(1.32, 0.32, 1.9, 12), peelMat, 1.0, -12.15, 0);
  botCone.rotation.z = 0.52;
  g.add(botCone);
  g.add(mesh(cyl(0.28, 0.2, 0.55, 12), tipMat, 1.55, -13.1, 0));
  return g;
}

// Wooden bowl with apples, bananas, grapes, an orange: 32 wide, 21 high, 32 deep.
export function fruitBowl() {
  const g = new THREE.Group();
  const woodMat = paint(PAL.woodOak, { rough: 0.44, coat: 0.38 });
  const woodDarkMat = paint(PAL.woodDark, { rough: 0.55, coat: 0.25 });
  const orangeMat = paint(PAL.orange, { rough: 0.54, coat: 0.22 });
  const leafMat = paint(PAL.leaf, { rough: 0.5 });
  const grapeMat = paint(PAL.grape, { rough: 0.28, coat: 0.58 });
  const vineMat = paint(PAL.woodDark, { rough: 0.8 });

  // Turned wooden bowl sitting on y = 0 (radius = 16 -> 32 wide)
  const footGeo = lathe(
    [
      [0.0, 0.15],
      [7.3, 0.0],
      [7.7, 1.2],
      [0.0, 1.2],
    ],
    24
  );
  g.add(mesh(footGeo, woodDarkMat));

  const bowlGeo = lathe(
    [
      [0.0, 1.15],
      [7.7, 1.15],
      [11.8, 3.6],
      [14.8, 7.2],
      [16.0, 10.6],
      [15.2, 10.95],
      [14.3, 10.55],
      [12.6, 6.4],
      [9.2, 2.9],
      [5.0, 2.1],
      [0.0, 2.05],
    ],
    24
  );
  g.add(mesh(bowlGeo, woodMat));

  // Two red apples and one green apple nestled in the bowl
  const redApple1 = makeApple(PAL.appleRed);
  redApple1.position.set(-5.8, 3.1, 4.1);
  redApple1.rotation.set(0.18, 0.5, 0.22);
  g.add(redApple1);

  const greenApple = makeApple(PAL.appleGreen);
  greenApple.position.set(-5.6, 3.3, -4.5);
  greenApple.rotation.set(-0.2, -0.4, 0.18);
  g.add(greenApple);

  const redApple2 = makeApple(PAL.appleRed);
  redApple2.position.set(5.4, 3.4, -3.9);
  redApple2.rotation.set(-0.15, 0.9, -0.2);
  g.add(redApple2);

  // One bright orange at front-right
  const orange = mesh(ball(3.8, 18), orangeMat, 4.3, 6.0, 4.8);
  orange.scale.y = 0.93;
  g.add(orange);
  const orangeCalyx = mesh(extrude(starOutline(0.75, 0.35, 5), 0.22, 0.04), leafMat, 4.3, 9.52, 4.8);
  orangeCalyx.rotation.x = -Math.PI / 2;
  g.add(orangeCalyx);

  // Bunch of four fanned bananas rising up to y = 21
  const bananaBunch = new THREE.Group();
  bananaBunch.position.set(-0.3, 19.3, -0.8);
  bananaBunch.rotation.set(0.1, 0.25, 0.05);
  const crown = mesh(cyl(0.95, 1.35, 1.8, 12), woodDarkMat, 0.6, 0.9, 0);
  crown.rotation.z = -0.35;
  bananaBunch.add(crown);
  for (let i = 0; i < 4; i++) {
    const b = makeBanana();
    b.rotation.y = (i - 1.5) * 0.34;
    b.rotation.z = (i - 1.5) * 0.07;
    bananaBunch.add(b);
  }
  g.add(bananaBunch);

  // Cascading bunch of purple grapes spilling over the front rim
  const grapeCoords = [
    [-1.4, 11.4, 7.6],
    [0.2, 11.6, 8.1],
    [-2.7, 10.9, 8.7],
    [-0.9, 10.8, 9.6],
    [0.9, 10.9, 9.4],
    [-2.1, 9.6, 10.7],
    [-0.2, 9.8, 11.2],
    [1.4, 9.5, 10.9],
    [-1.5, 8.4, 12.1],
    [0.2, 8.5, 12.5],
    [1.6, 8.2, 12.2],
    [-0.8, 7.1, 13.4],
    [0.8, 7.0, 13.6],
    [-0.2, 5.8, 14.3],
    [0.4, 5.2, 13.1],
  ];
  for (const [gx, gy, gz] of grapeCoords) {
    g.add(mesh(ball(1.32, 12), grapeMat, gx, gy, gz));
  }
  g.add(
    cappedWire(
      [
        [-0.6, 11.8, 8.2],
        [-0.8, 13.2, 7.6],
        [-1.3, 14.0, 7.1],
      ],
      0.28,
      vineMat,
      12,
      12
    )
  );

  return g;
}

// Open recipe book on a stand with drawn pictures from shapes: 34 wide, 27 high, 14 deep.
export function cookbook() {
  const g = new THREE.Group();
  const woodMat = paint(PAL.woodOak, { rough: 0.54, coat: 0.25 });
  const woodDarkMat = paint(PAL.woodDark, { rough: 0.6 });
  const brassMat = paint(PAL.brass, { rough: 0.28, metal: 0.8 });
  const coverMat = paint(PAL.bookRed, { rough: 0.72 });
  const pageMat = paint(PAL.milk, { rough: 0.86 });
  const pageEdgeMat = paint(PAL.cream, { rough: 0.88 });
  const tealMat = paint(PAL.teal, { rough: 0.45 });
  const coralMat = paint(PAL.coral, { rough: 0.45 });
  const inkMat = paint(PAL.ink, { rough: 0.7 });
  const potMat = paint(PAL.plateStripe, { rough: 0.35, coat: 0.45 });
  const lidMat = paint(PAL.orange, { rough: 0.4 });
  const steamMat = paint(PAL.chrome, { rough: 0.35 });
  const panMat = paint(PAL.darkMetal, { rough: 0.35, metal: 0.6 });
  const whiteMat = paint(PAL.eggWhite, { rough: 0.35, coat: 0.3 });
  const yolkMat = paint(PAL.eggYolk, { rough: 0.25, coat: 0.55 });
  const starMat = paint(PAL.butter, { rough: 0.35, coat: 0.3 });
  const leafMat = paint(PAL.leaf, { rough: 0.5 });

  // Stand sled feet and cross-rails resting on y = 0 (depth z = -7 to +7 -> 14 deep)
  for (const sx of [-1, 1]) {
    g.add(mesh(box(2.6, 1.3, 14.0, 0.35), woodMat, sx * 10.5, 0.65, 0));
  }
  g.add(mesh(box(22.0, 1.0, 2.8, 0.28), woodMat, 0, 0.55, 2.8));
  g.add(mesh(box(22.0, 1.1, 2.4, 0.28), woodDarkMat, 0, 0.6, -5.6));

  // Rear A-frame prop strut supporting the tilted easel
  for (const sx of [-1, 1]) {
    const strut = mesh(box(1.6, 15.8, 1.2, 0.22), woodDarkMat, sx * 7.5, 7.6, -4.1);
    strut.rotation.x = 0.28;
    g.add(strut);
  }

  // Tilted easel & open book sub-group (reclined back ~20.6 degrees)
  const easel = new THREE.Group();
  easel.position.set(0, 1.3, 3.2);
  easel.rotation.x = -0.36;
  g.add(easel);

  // Wooden backboard, bottom ledge, and two brass page-holder pegs
  easel.add(mesh(box(26.2, 22.0, 1.1, 0.4), woodMat, 0, 12.2, 0.0));
  easel.add(mesh(box(30.4, 1.2, 3.6, 0.35), woodMat, 0, 1.05, 2.0));
  for (const sx of [-1, 1]) {
    easel.add(mesh(cyl(0.55, 0.65, 2.5, 12), brassMat, sx * 9.0, 2.35, 3.35));
  }

  // Spine and red ribbon bookmark
  easel.add(mesh(cyl(1.05, 1.05, 25.4, 12), coverMat, 0, 14.3, 0.9));
  easel.add(mesh(box(0.85, 3.4, 0.22, 0.08), paint(PAL.cherry, { rough: 0.45 }), 0, 0.2, 2.0));

  // Left and right open wings (width = 34 total, top reaching world y = 27)
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(side * 8.65, 14.3, 1.12);
    wing.rotation.y = -side * 0.04;
    easel.add(wing);

    // Hardcover wing (8.65 + 8.3 = 16.95 -> total width ~34)
    wing.add(mesh(box(16.6, 25.5, 0.65, 0.24), coverMat, 0, 0, 0));

    // Gently arched page block
    const blockGeo = new THREE.BoxGeometry(15.4, 24.1, 1.5, 8, 1, 1);
    const pos = blockGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = (pos.getX(i) * side + 7.7) / 15.4;
      const arch = Math.sin(u * Math.PI) * 0.4;
      pos.setZ(i, pos.getZ(i) + arch);
    }
    blockGeo.computeVertexNormals();
    wing.add(mesh(blockGeo, pageEdgeMat, -side * 0.25, 0, 1.05));

    // Crisp top page sheet lifted cleanly above the page block
    const sheetGeo = new THREE.BoxGeometry(15.0, 23.7, 0.22, 8, 1, 1);
    const sPos = sheetGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const u = (sPos.getX(i) * side + 7.5) / 15.0;
      const arch = Math.sin(u * Math.PI) * 0.42;
      sPos.setZ(i, sPos.getZ(i) + arch);
    }
    sheetGeo.computeVertexNormals();
    wing.add(mesh(sheetGeo, pageMat, -side * 0.25, 0, 1.88));

    // Drawn 3D-relief pictures & recipe layout sitting cleanly on the arched page
    const artZ = 2.52;
    if (side === -1) {
      // Left page: header banner + framed simmering soup pot illustration + text lines
      wing.add(mesh(box(11.4, 1.6, 0.28, 0.2), tealMat, 0.2, 9.0, artZ));
      wing.add(mesh(extrude(roundedRectOutline(11.2, 10.6, 1.0, 2), 0.22), coralMat, 0.2, 2.0, artZ - 0.05));
      wing.add(mesh(box(10.0, 9.4, 0.24, 0.35), pageMat, 0.2, 2.0, artZ + 0.06));

      // Soup pot illustration made of shapes
      wing.add(mesh(box(5.6, 3.8, 0.35, 0.6), potMat, 0.2, 0.2, artZ + 0.28));
      wing.add(mesh(box(7.2, 0.65, 0.3, 0.2), lidMat, 0.2, 2.25, artZ + 0.32));
      wing.add(mesh(ball(0.45, 12), lidMat, 0.2, 2.85, artZ + 0.32));
      wing.add(mesh(box(0.85, 0.5, 0.25, 0.15), potMat, -2.95, 1.1, artZ + 0.28));
      wing.add(mesh(box(0.85, 0.5, 0.25, 0.15), potMat, 3.35, 1.1, artZ + 0.28));
      for (const sx of [-1.2, 0.2, 1.6]) {
        wing.add(
          cappedWire(
            [
              [sx, 3.6, artZ + 0.28],
              [sx - 0.35, 4.5, artZ + 0.28],
              [sx + 0.35, 5.4, artZ + 0.28],
            ],
            0.16,
            steamMat,
            12,
            12
          )
        );
      }

      // Recipe step lines below illustration
      for (let r = 0; r < 4; r++) {
        const w = r === 3 ? 7.4 : 10.6;
        wing.add(mesh(box(w, 0.55, 0.22, 0.1), inkMat, 0.2 - (10.6 - w) * 0.5, -5.2 - r * 1.45, artZ));
      }
    } else {
      // Right page: header + ingredient bullets + framed frying pan with sunny-side-up egg
      wing.add(mesh(box(11.4, 1.6, 0.28, 0.2), coralMat, -0.2, 9.0, artZ));

      const bulletColors = [starMat, paint(PAL.appleRed, { rough: 0.4 }), leafMat];
      for (let r = 0; r < 3; r++) {
        const by = 6.4 - r * 1.7;
        if (r === 0) {
          wing.add(mesh(extrude(starOutline(0.65, 0.3, 5), 0.24), bulletColors[r], -4.9, by, artZ + 0.05));
        } else {
          const dot = mesh(cyl(0.48, 0.48, 0.24, 12), bulletColors[r], -4.9, by, artZ + 0.05);
          dot.rotation.x = Math.PI / 2;
          wing.add(dot);
        }
        wing.add(mesh(box(8.8 - r * 1.1, 0.55, 0.22, 0.1), inkMat, 0.4 - r * 0.55, by, artZ));
      }

      // Framed frying pan + egg illustration
      wing.add(mesh(extrude(roundedRectOutline(11.2, 10.2, 1.0, 2), 0.22), tealMat, -0.2, -4.4, artZ - 0.05));
      wing.add(mesh(box(10.0, 9.0, 0.24, 0.35), pageMat, -0.2, -4.4, artZ + 0.06));

      const panDisc = mesh(cyl(3.2, 3.2, 0.3, 20), panMat, -1.2, -4.4, artZ + 0.26);
      panDisc.rotation.x = Math.PI / 2;
      wing.add(panDisc);
      wing.add(mesh(box(3.4, 0.75, 0.28, 0.2), panMat, 3.1, -4.4, artZ + 0.26));

      const eggWhite = mesh(cyl(2.1, 2.1, 0.24, 16), whiteMat, -1.2, -4.4, artZ + 0.38);
      eggWhite.rotation.x = Math.PI / 2;
      eggWhite.scale.set(1.12, 1, 0.9);
      wing.add(eggWhite);

      const yolk = mesh(ball(0.95, 14), yolkMat, -1.0, -4.3, artZ + 0.48);
      yolk.scale.z = 0.45;
      wing.add(yolk);
    }
  }

  return g;
}

// Ceramic jar with whisk, wooden spoons, spatula: 15 wide, 40 high, 15 deep.
export function whiskJar() {
  const g = new THREE.Group();
  const jarMat = paint(PAL.ceramic, { rough: 0.2, coat: 0.75 });
  const bandMat = paint(PAL.crockBand, { rough: 0.16, coat: 0.85 });
  const footMat = paint(PAL.terracotta, { rough: 0.68 });
  const steelMat = paint(PAL.chrome, { rough: 0.16, metal: 0.9 });
  const woodLightMat = paint(PAL.woodLight, { rough: 0.62 });
  const woodDarkMat = paint(PAL.woodOak, { rough: 0.58 });
  const woodGrooveMat = paint(PAL.woodDark, { rough: 0.75 });
  const spatulaMat = paint(PAL.spatula, { rough: 0.38, coat: 0.28 });

  // Ceramic crock resting on y = 0 (max radius = 7.5 -> 15 wide, 15 deep)
  const footGeo = lathe(
    [
      [0.0, 0.0],
      [6.1, 0.0],
      [6.45, 1.3],
      [0.0, 1.3],
    ],
    24
  );
  g.add(mesh(footGeo, footMat));

  const crockGeo = lathe(
    [
      [0.0, 1.25],
      [6.45, 1.25],
      [7.48, 8.8],
      [7.35, 13.4],
      [6.75, 17.8],
      [7.25, 19.8],
      [6.95, 20.4],
      [6.2, 20.2],
      [5.85, 17.6],
      [5.7, 2.2],
      [0.0, 2.15],
    ],
    24
  );
  g.add(mesh(crockGeo, jarMat));
  g.add(mesh(cyl(6.96, 7.26, 2.5, 24), bandMat, 0, 15.2, 0));

  // 1. Balloon whisk (tallest, top reaching y = 40)
  const whisk = new THREE.Group();
  whisk.position.set(-1.3, 2.2, 0.2);
  whisk.rotation.z = 0.05;
  whisk.rotation.x = -0.03;
  g.add(whisk);

  whisk.add(mesh(cyl(0.62, 0.7, 23.5, 14), steelMat, 0, 11.75, 0));
  whisk.add(mesh(cyl(0.95, 0.7, 2.0, 14), steelMat, 0, 24.4, 0));
  whisk.add(mesh(ball(0.42, 12), steelMat, 0, 37.45, 0));

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    whisk.add(
      mesh(
        wire(
          [
            [ca * 0.45, 25.2, sa * 0.45],
            [ca * 2.5, 28.8, sa * 2.5],
            [ca * 3.15, 32.8, sa * 3.15],
            [ca * 2.0, 36.2, sa * 2.0],
            [0.0, 37.45, 0.0],
          ],
          0.19,
          20,
          12
        ),
        steelMat
      )
    );
  }

  // 2. Beechwood mixing spoon leaning toward +x, +z
  const spoon1 = new THREE.Group();
  spoon1.position.set(1.3, 2.3, 0.9);
  spoon1.rotation.z = -0.11;
  spoon1.rotation.x = 0.08;
  g.add(spoon1);

  spoon1.add(mesh(cyl(0.45, 0.52, 24.5, 12), woodLightMat, 0, 12.25, 0));
  const bowl1 = mesh(ball(2.2, 14), woodLightMat, 0, 26.8, 0);
  bowl1.scale.set(0.95, 1.38, 0.45);
  spoon1.add(bowl1);
  const hollow1 = mesh(ball(1.55, 12), woodGrooveMat, 0, 26.9, 0.42);
  hollow1.scale.set(0.88, 1.25, 0.3);
  spoon1.add(hollow1);

  // 3. Darker walnut slotted paddle spoon leaning toward +x, -z
  const spoon2 = new THREE.Group();
  spoon2.position.set(1.1, 2.3, -1.2);
  spoon2.rotation.z = -0.07;
  spoon2.rotation.x = -0.11;
  g.add(spoon2);

  spoon2.add(mesh(cyl(0.45, 0.5, 22.5, 12), woodDarkMat, 0, 11.25, 0));
  spoon2.add(mesh(box(3.5, 5.6, 0.65, 0.3), woodDarkMat, 0, 25.0, 0));
  for (const sx of [-0.9, 0, 0.9]) {
    spoon2.add(mesh(box(0.42, 3.3, 0.72, 0.12), woodGrooveMat, sx, 25.1, 0));
  }

  // 4. Coral-red silicone spatula leaning toward -x, +z
  const spat = new THREE.Group();
  spat.position.set(-1.5, 2.3, 1.5);
  spat.rotation.z = 0.09;
  spat.rotation.x = 0.1;
  g.add(spat);

  spat.add(mesh(cyl(0.45, 0.5, 22.2, 12), woodLightMat, 0, 11.1, 0));
  spat.add(mesh(cyl(0.65, 0.5, 1.3, 12), steelMat, 0, 22.7, 0));
  spat.add(mesh(extrude(roundedRectOutline(4.0, 6.2, 0.95, 2), 0.68, 0.14), spatulaMat, 0, 26.4, 0));

  return g;
}

// Giant cupcake with swirl, sprinkles, cherry: 17 wide, 20 high, 17 deep.
export function cupcake() {
  const g = new THREE.Group();
  const paperMat = paint(PAL.cupPaper, { rough: 0.78 });
  const spongeMat = paint(PAL.sponge, { rough: 0.88 });
  const frostMat = paint(PAL.frosting, { rough: 0.28, coat: 0.42 });
  const cherryMat = paint(PAL.cherry, { rough: 0.1, coat: 0.92 });
  const stemMat = paint(PAL.leaf, { rough: 0.55 });

  // Fluted paper liner cup sitting on y = 0 (16 crisp pleats around 32 segments)
  const cupGeo = cyl(7.6, 5.4, 8.4, 32);
  const cPos = cupGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const x = cPos.getX(i);
    const z = cPos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.1) {
      const a = Math.atan2(z, x);
      const flute = 1 + 0.045 * Math.cos(a * 16);
      cPos.setX(i, x * flute);
      cPos.setZ(i, z * flute);
    }
  }
  cupGeo.computeVertexNormals();
  g.add(mesh(cupGeo, paperMat, 0, 4.2, 0));

  // Golden sponge cake muffin dome (bulging to r = 8.5 -> 17 wide)
  const cakeGeo = lathe(
    [
      [0.0, 7.6],
      [7.2, 7.6],
      [8.5, 8.95],
      [8.15, 9.95],
      [6.8, 10.65],
      [0.0, 10.8],
    ],
    24
  );
  g.add(mesh(cakeGeo, spongeMat));

  // Solid inner frosting core + 2.2-turn piped helical swirl + cream peak
  g.add(mesh(cyl(1.4, 6.2, 6.5, 20), frostMat, 0, 13.4, 0));
  const swirlPts = [];
  const turns = 2.2;
  const nPts = 28;
  for (let i = 0; i <= nPts; i++) {
    const t = i / nPts;
    const a = t * turns * Math.PI * 2;
    const r = 6.35 * (1 - t * 0.82);
    const y = 10.65 + t * 5.85;
    swirlPts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  g.add(cappedWire(swirlPts, 1.48, frostMat, 32, 12));
  g.add(
    mesh(
      lathe(
        [
          [0.0, 15.6],
          [2.4, 15.6],
          [1.65, 16.8],
          [0.45, 17.6],
          [0.0, 17.7],
        ],
        16
      ),
      frostMat
    )
  );

  // Rainbow candy sprinkles embedded cleanly into the outer frosting surface
  const sprinkleMats = PAL.sprinkles.map((c) => paint(c, { rough: 0.28, coat: 0.52 }));
  for (let i = 0; i < 16; i++) {
    const t = 0.08 + (i / 15) * 0.72;
    const a = t * turns * Math.PI * 2 + 0.55;
    const r = 6.35 * (1 - t * 0.82) + 1.32;
    const y = 10.65 + t * 5.85 + 0.25;
    const sp = mesh(box(0.42, 1.25, 0.42, 0.16), sprinkleMats[i % sprinkleMats.length], Math.cos(a) * r, y, Math.sin(a) * r);
    sp.rotation.set((i % 3) * 0.45 - 0.4, -a, ((i + 1) % 3) * 0.5 - 0.4);
    g.add(sp);
  }

  // Glossy red cherry perched on the swirl peak with stem reaching y = 20
  const cherry = mesh(ball(1.9, 18), cherryMat, 0, 17.5, 0);
  cherry.scale.set(1.06, 0.94, 1.06);
  g.add(cherry);
  g.add(
    cappedWire(
      [
        [0.0, 18.8, 0.0],
        [0.35, 19.55, 0.15],
        [1.15, 19.85, 0.35],
      ],
      0.16,
      stemMat,
      12,
      12
    )
  );

  return g;
}

// Shiny moka coffee pot: 17 wide, 26 high, 13 deep.
export function moka() {
  const g = new THREE.Group();
  const metalMat = paint(PAL.aluminum, { rough: 0.16, metal: 0.9, flat: true });
  const seamMat = paint(PAL.darkMetal, { rough: 0.4, metal: 0.5 });
  const brassMat = paint(PAL.brass, { rough: 0.24, metal: 0.88 });
  const bakeliteMat = paint(PAL.bakelite, { rough: 0.28, coat: 0.65 });

  // Octagonal lower boiler resting on y = 0
  g.add(mesh(cyl(6.4, 6.0, 0.8, 8), metalMat, 0, 0.4, 0));
  g.add(mesh(cyl(4.9, 6.4, 9.2, 8), metalMat, 0, 5.4, 0));

  // Brass safety pressure valve on front-right facet
  const valve = mesh(cyl(0.58, 0.64, 1.05, 8), brassMat, 2.25, 7.8, 4.9);
  valve.rotation.x = Math.PI / 2;
  valve.rotation.z = -0.38;
  g.add(valve);

  // Waist collar and gasket band
  g.add(mesh(cyl(5.26, 5.26, 1.4, 8), metalMat, 0, 10.6, 0));
  g.add(mesh(cyl(5.32, 5.32, 0.26, 8), seamMat, 0, 10.6, 0));

  // Flared octagonal upper collector chamber and top flange
  g.add(mesh(cyl(6.3, 4.85, 9.4, 8), metalMat, 0, 15.9, 0));
  g.add(mesh(cyl(6.5, 6.3, 0.6, 8), metalMat, 0, 20.5, 0));

  // Hinged octagonal lid and black Bakelite lid knob (top at y = 26)
  g.add(mesh(cyl(2.1, 6.4, 2.3, 8), metalMat, 0, 21.85, 0));
  g.add(mesh(box(1.3, 1.5, 1.8, 0.2), metalMat, -5.9, 20.6, 0));
  g.add(mesh(cyl(0.85, 1.0, 1.6, 8), bakeliteMat, 0, 23.6, 0));
  g.add(mesh(cyl(2.05, 1.55, 1.6, 8), bakeliteMat, 0, 25.2, 0));

  // Iconic triangular aluminum pouring spout on +x (tip at x = +8.5)
  const spoutOutline = [
    [4.4, 16.0],
    [8.5, 20.6],
    [4.5, 20.3],
  ];
  g.add(mesh(extrude(spoutOutline, 2.2, 0.08), metalMat, 0, 0, 0));

  // Curved black Bakelite handle on -x (outer edge at x = -8.5 -> total width = 17)
  g.add(mesh(box(1.5, 1.1, 1.3, 0.2), metalMat, -5.25, 19.3, 0));
  g.add(mesh(box(1.5, 1.1, 1.3, 0.2), metalMat, -4.95, 12.1, 0));
  g.add(
    cappedWire(
      [
        [-5.5, 19.3, 0],
        [-7.85, 18.7, 0],
        [-7.82, 15.5, 0],
        [-7.35, 12.4, 0],
        [-5.1, 12.1, 0],
      ],
      0.65,
      bakeliteMat,
      20,
      12
    )
  );
  const thumbRest = mesh(box(1.4, 0.85, 1.25, 0.24), bakeliteMat, -6.7, 19.55, 0);
  thumbRest.rotation.z = -0.18;
  g.add(thumbRest);

  return g;
}
