import * as THREE from 'three/webgpu';
import { paint, mesh, box, cyl, lathe, wire, slab, taper } from '../shapes.js';

const PALETTE = {
  ivory: '#F5EAD6',
  copper: '#C8743F',
  steel: '#B9C2CC',
  sage: '#7FA07A',
  tomato: '#D9472F',
  lemon: '#F4C93B',
  aubergine: '#4B3A66',
  wood: '#B97B45',
  iron: '#2B3038',
  darkWood: '#6E4424',
  flameBlue: '#5AA8FF',
};

const COPPER_OPTS = { metal: 0.9, rough: 0.3 };
const STEEL_OPTS = { metal: 0.9, rough: 0.35 };
const CERAMIC_OPTS = { rough: 0.25, coat: 0.6 };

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

/** Add a flat-cut end cap aligned along `dir` on an exposed wire end. */
function capWireEnd(group, pos, dir, radius, material, sides = 10) {
  const cap = mesh(cyl(radius, radius, radius * 0.5, sides), material, ...pos);
  cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
  group.add(cap);
}

/** Build a curved tapered banana mesh lying along x from x = 0 to len, resting on y = 0. */
function makeBananaGeo(len, maxR, arch, slope, sides = 8) {
  const pts = [
    [0.01, 0],
    [0.52, 0.04],
    [0.65, 0.10],
    [1.35, 0.22],
    [maxR * 0.92, 0.36],
    [maxR, 0.50],
    [maxR * 0.94, 0.65],
    [1.45, 0.80],
    [0.75, 0.92],
    [0.36, 0.98],
    [0.01, 1.0],
  ].map(([r, t]) => [r, t * len]);
  const geo = lathe(pts, sides);
  const pos = geo.attributes.position;
  let minY = Infinity;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    const lz = pos.getZ(i);
    const u = ly / len; // 0 = stem end (x=0), 1 = tip end (x=len)
    const sag = arch * (2 * u - 1) * (2 * u - 1) + slope * (1 - u);
    const x = u * len;
    const y = sag + lx;
    minY = Math.min(minY, y);
    pos.setXYZ(i, x, y, lz);
  }
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, pos.getY(i) - minY);
  }
  geo.computeVertexNormals();
  return geo;
}

export function kettle() {
  const g = new THREE.Group();
  const copperMat = paint(PALETTE.copper, COPPER_OPTS);
  const steelMat = paint(PALETTE.steel, STEEL_OPTS);
  const woodMat = paint(PALETTE.wood, { rough: 0.62 });
  const ironMat = paint(PALETTE.iron, { rough: 0.55 });

  // Steel induction base plate & copper rolled lower seam (y = 0..2.2, radius 15)
  const baseProfile = [
    [0, 0], [14.0, 0], [14.4, 0.5], [14.3, 1.2], [0, 1.2],
  ];
  g.add(mesh(lathe(baseProfile, 24), steelMat));

  // Domed copper kettle body (radius 15 at y = 2.6, tapering to neck at y = 20.5)
  const bodyProfile = [
    [0, 0.8], [14.3, 0.8], [14.95, 1.6], [15.0, 2.8],
    [14.7, 6.5], [13.5, 11.5], [11.4, 16.0], [9.1, 19.2],
    [8.2, 20.5], [8.6, 21.0], [7.6, 21.0], [7.2, 19.2], [0, 19.2],
  ];
  g.add(mesh(lathe(bodyProfile, 28), copperMat));

  // Subtle decorative belly seam ring raised 0.08 proud
  const seamProfile = [
    [14.88, 3.0], [15.08, 3.15], [15.08, 3.7], [14.86, 3.85], [14.88, 3.0],
  ];
  g.add(mesh(lathe(seamProfile, 28), copperMat));

  // Flanged copper lid & turned wooden knob (y = 20.4..25.6)
  const lidProfile = [
    [0, 20.4], [8.1, 20.4], [8.3, 21.0], [7.8, 21.8],
    [5.8, 22.8], [2.4, 23.3], [0, 23.4],
  ];
  g.add(mesh(lathe(lidProfile, 24), copperMat));
  g.add(mesh(cyl(1.4, 1.6, 0.6, 20), steelMat, 0, 23.4, 0));
  const knobProfile = [
    [0, 23.5], [1.0, 23.5], [1.8, 24.4], [1.7, 25.2], [0.8, 25.6], [0, 25.65],
  ];
  g.add(mesh(lathe(knobProfile, 20), woodMat));

  // Angled spout towards +x reaching x = 24.0
  const spoutPts = [
    [10.2, 11.2, 0],
    [15.8, 13.8, 0],
    [19.6, 16.5, 0],
    [22.3, 19.2, 0],
  ];
  const spoutGeo = wire(spoutPts, 2.25, 16, 20);
  // Taper spout gently toward tip
  const sPos = spoutGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const sx = sPos.getX(i);
    const t = THREE.MathUtils.clamp((sx - 10.2) / 12.1, 0, 1);
    const sy = sPos.getY(i);
    const sz = sPos.getZ(i);
    const centerY = 11.2 + t * 8.0;
    const shrink = 1 - 0.36 * t;
    sPos.setY(i, centerY + (sy - centerY) * shrink);
    sPos.setZ(i, sz * shrink);
  }
  spoutGeo.computeVertexNormals();
  g.add(mesh(spoutGeo, copperMat));

  // Spout collar & hinged whistling cap reaching x = 24.0
  const whistle = new THREE.Group();
  whistle.position.set(22.2, 19.2, 0);
  whistle.rotation.z = -0.78;
  whistle.add(mesh(cyl(1.65, 1.5, 1.2, 20), steelMat, 0, 0.2, 0));
  whistle.add(mesh(cyl(1.2, 1.65, 1.2, 20), copperMat, 0, 1.3, 0));
  whistle.add(mesh(cyl(0.45, 0.45, 0.7, 12), ironMat, 0, 2.0, 0));
  // Hinge arm connecting cap back toward spout
  whistle.add(mesh(box(0.55, 1.8, 0.65, 0.1), steelMat, -1.35, 0.5, 0));
  g.add(whistle);

  // Arched handle brackets & contoured wooden top grip peaking at y = 34.0
  const strapPts = [
    [-9.2, 18.2, 0],
    [-11.2, 23.0, 0],
    [-9.6, 28.8, 0],
    [-5.8, 31.8, 0],
    [0, 32.7, 0],
    [5.8, 31.8, 0],
    [9.6, 28.8, 0],
    [11.2, 23.0, 0],
    [9.2, 18.2, 0],
  ];
  const strap = mesh(wire(strapPts, 0.72, 24, 10), ironMat);
  strap.scale.set(1, 1, 1.4);
  g.add(strap);

  // Bracket bases riveted onto kettle shoulders
  for (const sx of [-1, 1]) {
    const pad = mesh(cyl(1.8, 2.0, 1.0, 16), steelMat, sx * 9.5, 18.2, 0);
    pad.rotation.z = -sx * 0.65;
    g.add(pad);
  }

  // Thick wooden handle grip hugging the top arc (outer top reaches y = 34.0)
  const gripPts = [
    [-6.6, 31.4, 0],
    [-3.4, 32.45, 0],
    [0, 32.75, 0],
    [3.4, 32.45, 0],
    [6.6, 31.4, 0],
  ];
  const grip = mesh(wire(gripPts, 1.25, 16, 20), woodMat);
  g.add(grip);
  capWireEnd(g, [-6.6, 31.4, 0], [-3.2, -1.05, 0], 1.22, woodMat, 20);
  capWireEnd(g, [6.6, 31.4, 0], [3.2, -1.05, 0], 1.22, woodMat, 20);

  // Small whistle thumb trigger under front of handle
  g.add(mesh(box(1.6, 1.5, 0.7, 0.15), ironMat, 8.6, 27.6, 0));

  return g;
}

export function stove() {
  const g = new THREE.Group();
  const steelMat = paint(PALETTE.steel, STEEL_OPTS);
  const ironMat = paint(PALETTE.iron, { rough: 0.78 });
  const enamelMat = paint('#1B1E24', { rough: 0.4, coat: 0.35 });
  const flameMat = paint(PALETTE.flameBlue, { rough: 0.2, glow: 4 });
  const brassMat = paint(PALETTE.copper, COPPER_OPTS);

  // Main hob plate 60 x 4 x 60 (outer frame y = 0..4, recessed dark pan top at y = 3.55)
  g.add(mesh(box(60, 3.55, 60, 0.45), steelMat, 0, 1.775, 0));
  // Raised perimeter stainless bezel reaching y = 4.0 around a recessed dark enamel well
  const bezelBars = [
    [60, 0.5, 4.0, 0, 3.75, -28.0],
    [60, 0.5, 4.0, 0, 3.75, 28.0],
    [4.0, 0.5, 52.0, -28.0, 3.75, 0],
    [4.0, 0.5, 52.0, 28.0, 3.75, 0],
  ];
  for (const [w, h, d, x, y, z] of bezelBars) {
    g.add(mesh(box(w, h, d, 0.18), steelMat, x, y, z));
  }
  g.add(mesh(box(52.0, 0.2, 52.0, 0.05), enamelMat, 0, 3.58, 0));

  // Central big burner (slightly back at z = -2 so front knobs have generous clearance)
  const bz = -2.0;
  const burnerBase = [
    [0, 3.62], [10.4, 3.62], [9.8, 4.3], [8.8, 5.2], [0, 5.2],
  ];
  g.add(mesh(lathe(burnerBase, 24), steelMat, 0, 0, bz));

  // Brass flame spreader crown (y = 5.15..6.15)
  const crownProfile = [
    [0, 5.15], [8.6, 5.15], [9.0, 5.55], [9.0, 6.05], [8.4, 6.2], [0, 6.2],
  ];
  g.add(mesh(lathe(crownProfile, 24), brassMat, 0, 0, bz));

  // Heavy cast-iron burner cap (y = 6.15..6.85)
  const capProfile = [
    [0, 6.15], [9.35, 6.15], [9.45, 6.45], [8.8, 6.8], [0, 6.85],
  ];
  g.add(mesh(lathe(capProfile, 24), ironMat, 0, 0, bz));

  // Ring of 24 glowing blue flame cones at y = 6 to 9
  const flameR = 9.05;
  const coneGeo = cyl(0.06, 0.68, 3.05, 8);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const fx = Math.cos(a) * flameR;
    const fz = bz + Math.sin(a) * flameR;
    const flame = mesh(coneGeo, flameMat, fx, 7.45, fz);
    flame.rotation.order = 'YXZ';
    flame.rotation.y = -a;
    flame.rotation.z = -0.22; // flare slightly outward
    g.add(flame);
  }

  // Heavy cast-iron pan grate surrounding the burner (y = 3.65..8.8)
  const grateR = 19.2;
  const cornerPts = [
    [-grateR, -grateR + bz],
    [grateR, -grateR + bz],
    [grateR, grateR + bz],
    [-grateR, grateR + bz],
  ];
  for (let i = 0; i < 4; i++) {
    const [cx, cz] = cornerPts[i];
    const [nx, nz] = cornerPts[(i + 1) % 4];
    // Rubber-footed corner post
    g.add(mesh(cyl(1.15, 1.35, 4.9, 10), ironMat, cx, 6.1, cz));
    // Outer square frame bar at y = 8.1
    g.add(mesh(wire([[cx, 8.1, cz], [nx, 8.1, nz]], 0.72, 4, 8), ironMat));
    // Diagonal pan-support finger reaching inward to r = 12.2 at y = 8.8
    const ang = Math.atan2(cz - bz, cx);
    const ix = Math.cos(ang) * 12.2;
    const iz = bz + Math.sin(ang) * 12.2;
    g.add(mesh(wire([[cx, 8.1, cz], [ix, 8.8, iz]], 0.65, 4, 8), ironMat));
    capWireEnd(g, [ix, 8.8, iz], [ix - cx, 0.7, iz - cz], 0.62, ironMat, 8);
  }
  // Four cardinal grate fingers for stable pot support
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const ox = Math.cos(a) * grateR;
    const oz = bz + Math.sin(a) * grateR;
    const ix = Math.cos(a) * 12.4;
    const iz = bz + Math.sin(a) * 12.4;
    g.add(mesh(wire([[ox, 8.1, oz], [ix, 8.8, iz]], 0.62, 4, 8), ironMat));
    capWireEnd(g, [ix, 8.8, iz], [ix - ox, 0.7, iz - oz], 0.6, ironMat, 8);
  }

  // Two control knobs on the front apron/deck (+z)
  const knobConfigs = [
    { x: -13.5, angle: 0.75 }, // Turned ON for the big burner
    { x: 13.5, angle: 0.0 },
  ];
  for (const cfg of knobConfigs) {
    const k = new THREE.Group();
    k.position.set(cfg.x, 4.0, 23.5);
    k.rotation.y = cfg.angle;
    k.add(mesh(cyl(3.2, 3.4, 0.45, 20), ironMat, 0, 0.18, 0));
    const knobProfile = [
      [0, 0.35], [2.7, 0.35], [2.85, 0.8], [2.75, 2.2],
      [2.35, 2.65], [0, 2.65],
    ];
    k.add(mesh(lathe(knobProfile, 20), steelMat));
    // Raised pointer bar across the knob top
    k.add(mesh(box(1.1, 0.6, 4.6, 0.15), ironMat, 0, 2.85, 0));
    g.add(k);
  }

  return g;
}

export function pot() {
  const g = new THREE.Group();
  const steelMat = paint(PALETTE.steel, STEEL_OPTS);
  const copperMat = paint(PALETTE.copper, COPPER_OPTS);
  const knobMat = paint(PALETTE.iron, { rough: 0.45 });
  const interiorMat = paint('#8E97A1', { metal: 0.85, rough: 0.45 });

  // Clad copper bottom trim ring & heavy steel pot body (radius 18, rim at y = 20.0)
  const cladProfile = [
    [0, 0], [17.0, 0], [17.6, 0.45], [17.7, 1.35], [0, 1.35],
  ];
  g.add(mesh(lathe(cladProfile, 24), copperMat));

  const potProfile = [
    [0, 1.15], [17.7, 1.15], [17.85, 2.2], [17.75, 18.6],
    [18.15, 19.6], [17.95, 20.1], [17.2, 20.1], [16.9, 19.4],
    [16.85, 2.4], [0, 2.2],
  ];
  g.add(mesh(lathe(potProfile, 28), steelMat));
  g.add(mesh(cyl(16.9, 16.9, 0.25, 24), interiorMat, 0, 2.25, 0));

  // Two side loop handles along x reaching x = +-23.0
  for (const side of [-1, 1]) {
    const hPts = [
      [side * 17.4, 15.6, -3.2],
      [side * 20.8, 16.2, -2.6],
      [side * 22.1, 16.6, 0],
      [side * 20.8, 16.2, 2.6],
      [side * 17.4, 15.6, 3.2],
    ];
    g.add(mesh(wire(hPts, 0.9, 16, 10), steelMat));
    for (const sz of [-3.2, 3.2]) {
      const mount = mesh(cyl(1.15, 1.25, 0.8, 12), steelMat, side * 17.7, 15.6, sz);
      mount.rotation.z = Math.PI / 2;
      g.add(mount);
    }
  }

  // Slightly ajar lid propped open on +x side, topped with black knob reaching y = 24.0
  const lid = new THREE.Group();
  lid.position.set(-17.4, 20.0, 0);
  lid.rotation.z = 0.14; // tilts +x side up by ~2.5 units

  const lidInner = new THREE.Group();
  lidInner.position.set(17.9, 0, 0);
  const lidProfile = [
    [0, 1.4], [7.5, 1.35], [14.5, 0.8], [17.7, 0.1],
    [18.1, -0.35], [17.5, -0.45], [16.5, -0.1], [16.2, -0.8],
    [15.6, -0.8], [15.6, 0.2], [0, 1.0],
  ];
  lidInner.add(mesh(lathe(lidProfile, 28), steelMat));
  lidInner.add(mesh(cyl(2.1, 2.4, 0.45, 20), steelMat, 0, 1.5, 0));

  // Black Bakelite knob peaking at world y ~ 24.0
  const blackKnob = [
    [0, 1.6], [1.45, 1.6], [1.6, 2.2], [2.45, 2.9], [2.5, 3.45], [1.8, 3.7], [0, 3.75],
  ];
  lidInner.add(mesh(lathe(blackKnob, 20), knobMat));

  lid.add(lidInner);
  g.add(lid);

  return g;
}

export function toaster() {
  const g = new THREE.Group();
  const bodyMat = paint(PALETTE.sage, CERAMIC_OPTS);
  const steelMat = paint(PALETTE.steel, STEEL_OPTS);
  const ironMat = paint(PALETTE.iron, { rough: 0.65 });
  const crustMat = paint('#8F5326', { rough: 0.82 });
  const crumbMat = paint('#E2B66D', { rough: 0.88 });

  // Four dark rubber feet resting on y = 0
  for (const fx of [-12.5, 12.5]) {
    for (const fz of [-5.8, 5.8]) {
      g.add(mesh(cyl(1.25, 1.4, 1.1, 14), ironMat, fx, 0.55, fz));
    }
  }

  // Rounded sage shell slightly tapered for retro silhouette (y = 2.4..19.2)
  g.add(mesh(box(33.2, 1.8, 17.4, 0.7), steelMat, 0, 1.8, 0));
  const shellGeo = taper(box(32.4, 16.8, 16.8, 2.8), 0.94, 0.93);
  g.add(mesh(shellGeo, bodyMat, 0, 10.8, 0));

  // Chrome top deck trim & two dark toast slots
  const deck = mesh(slab(roundedRectOutline(28.0, 12.4, 1.8, 2), 0.55, 0.12), steelMat, 0, 18.85, 0);
  deck.rotation.x = -Math.PI / 2;
  g.add(deck);

  for (const sz of [-3.1, 3.1]) {
    const bezel = mesh(slab(roundedRectOutline(22.6, 3.3, 0.65, 2), 0.35, 0.08), ironMat, 0, 19.3, sz);
    bezel.rotation.x = -Math.PI / 2;
    g.add(bezel);
  }

  // Two slices of golden toast sticking out to y = 24.0 (slight asymmetry)
  const toastOutline = [
    [-9.2, 0], [9.2, 0], [9.4, 5.2], [9.8, 6.4],
    [8.6, 7.6], [4.5, 7.9], [0, 7.5], [-4.5, 7.9],
    [-8.6, 7.6], [-9.8, 6.4], [-9.4, 5.2],
  ];
  const toastCrust = slab(toastOutline, 1.75, 0.15);
  const innerOutline = toastOutline.map(([x, y]) => [x * 0.87, 0.4 + y * 0.86]);
  const toastCrumb = slab(innerOutline, 1.88, 0.04);

  const sliceConfigs = [
    { z: -3.1, y: 16.1, tilt: -0.025 },
    { z: 3.1, y: 15.6, tilt: 0.03 },
  ];
  for (const sc of sliceConfigs) {
    const slice = new THREE.Group();
    slice.position.set(0, sc.y, sc.z);
    slice.rotation.z = sc.tilt;
    slice.add(mesh(toastCrust, crustMat, 0, 0, -0.875));
    slice.add(mesh(toastCrumb, crumbMat, 0, 0, -0.94));
    g.add(slice);
  }

  // Lever track and chunky push-down lever on +x end reaching x = 17.0
  g.add(mesh(box(0.55, 8.6, 1.3, 0.15), ironMat, 16.1, 10.6, 0));
  g.add(mesh(box(1.1, 0.8, 0.8, 0.15), steelMat, 16.25, 11.4, 0));
  const knob = mesh(cyl(1.15, 1.15, 1.1, 20), ironMat, 16.95, 11.4, 0);
  knob.scale.set(0.65, 1.0, 1.65);
  g.add(knob);

  // Rotary browning dial on front +z face reaching z = 9.0
  const dialZ = 8.4;
  const collar = mesh(cyl(2.6, 2.75, 0.45, 20), steelMat, 8.6, 7.2, dialZ);
  collar.rotation.x = Math.PI / 2;
  g.add(collar);
  const dialKnob = mesh(cyl(1.95, 2.1, 0.9, 20), steelMat, 8.6, 7.2, dialZ + 0.35);
  dialKnob.rotation.x = Math.PI / 2;
  g.add(dialKnob);
  const pointer = mesh(box(0.45, 1.6, 0.35, 0.08), ironMat, 8.6, 7.6, dialZ + 0.72);
  pointer.rotation.z = -0.5;
  g.add(pointer);

  // Small cancel button next to dial
  const btn = mesh(cyl(0.85, 0.9, 0.45, 16), paint(PALETTE.tomato, { rough: 0.4 }), 2.8, 7.2, dialZ + 0.15);
  btn.rotation.x = Math.PI / 2;
  g.add(btn);

  return g;
}

export function knifeBlock() {
  const g = new THREE.Group();
  const woodMat = paint(PALETTE.wood, { rough: 0.62 });
  const darkWoodMat = paint(PALETTE.darkWood, { rough: 0.68 });
  const steelMat = paint(PALETTE.steel, STEEL_OPTS);
  const handleMat = paint(PALETTE.iron, { rough: 0.42 });
  const aubergineMat = paint(PALETTE.aubergine, { rough: 0.45 });

  // Non-slip dark plinth base resting on y = 0 (footprint 15.4 x 21.4)
  g.add(mesh(box(15.2, 0.7, 21.0, 0.2), darkWoodMat, 0, 0.35, 0));

  // Slanted solid wooden block extruded along x (width 15.7, height 23.2, depth 21)
  // Profile in (local_x = -z, local_y = y) rotated y = Math.PI/2 so +z is front
  const blockProfile = [
    [-10.2, 0.6],
    [9.4, 0.6],
    [9.6, 22.8],
    [-1.0, 18.0],
  ];
  const blockGeo = slab(blockProfile, 15.2, 0.25);
  const block = mesh(blockGeo, woodMat, -7.6, 0, 0);
  block.rotation.y = Math.PI / 2; // local x -> -z, local z -> +x
  g.add(block);

  // Five angled knife slots & handles emerging flush from slanted top face (y = 20.4 - 0.44 * z)
  const slots = [
    { x: -4.2, z: -5.8, y: 21.2, len: 8.6, w: 1.5, mat: handleMat, tiltX: 0.42 },
    { x: 0.0, z: -6.2, y: 21.4, len: 9.4, w: 1.7, mat: handleMat, tiltX: 0.42 }, // tallest -> y ~ 30
    { x: 4.2, z: -5.8, y: 21.2, len: 8.2, w: 1.5, mat: aubergineMat, tiltX: 0.42 },
    { x: -2.4, z: -1.8, y: 19.4, len: 6.8, w: 1.3, mat: aubergineMat, tiltX: 0.42 },
    { x: 2.4, z: -1.8, y: 19.4, len: 6.6, w: 1.3, mat: handleMat, tiltX: 0.42 },
  ];

  for (const s of slots) {
    const holder = new THREE.Group();
    holder.position.set(s.x, s.y, s.z);
    holder.rotation.x = s.tiltX;

    // Dark recessed slot collar & steel bolster entering block
    holder.add(mesh(box(s.w * 0.72, 0.5, 2.2, 0.1), darkWoodMat, 0, -0.35, 0));
    holder.add(mesh(box(s.w * 0.52, 2.2, 1.55, 0.12), steelMat, 0, 0.4, 0));

    // Ergonomic curved handle & steel rivets
    const hOutline = [
      [-0.72, 1.3], [0.78, 1.3], [0.85, s.len * 0.55],
      [0.98, s.len - 0.8], [0.45, s.len], [-0.55, s.len],
      [-0.78, s.len - 1.2], [-0.62, s.len * 0.5],
    ];
    const hMesh = mesh(slab(hOutline, s.w, 0.14), s.mat, -s.w / 2, 0, 0);
    hMesh.rotation.y = Math.PI / 2;
    holder.add(hMesh);

    for (const ry of [s.len * 0.32, s.len * 0.62, s.len * 0.84]) {
      const riv = mesh(cyl(0.18, 0.18, s.w + 0.34, 8), steelMat, 0, ry, 0.05);
      riv.rotation.z = Math.PI / 2;
      holder.add(riv);
    }

    g.add(holder);
  }

  return g;
}

export function spiceJar(seed = 0) {
  const g = new THREE.Group();
  const s = Math.abs(Math.floor(seed));
  const fillings = [PALETTE.tomato, PALETTE.lemon, PALETTE.sage, PALETTE.aubergine, PALETTE.copper];
  const spiceColor = fillings[s % fillings.length];
  const useCork = s % 2 === 0;

  const glassMat = paint('#DCE8EC', { rough: 0.08, coat: 1.0 });
  const spiceMat = paint(spiceColor, { rough: 0.15, coat: 0.9 });
  const labelMat = paint(PALETTE.ivory, { rough: 0.72 });
  const corkMat = paint('#C2925E', { rough: 0.9 });
  const steelMat = paint(PALETTE.steel, STEEL_OPTS);

  // Thick glossy glass punt base (y = 0..1.2, radius 4.5)
  const baseProfile = [
    [0, 0], [4.1, 0], [4.48, 0.4], [4.5, 1.3], [0, 1.3],
  ];
  g.add(mesh(lathe(baseProfile, 22), glassMat));

  // Glossy coloured spice filling occupying lower jar body (y = 1.1..8.0)
  const fillProfile = [
    [0, 1.1], [4.48, 1.1], [4.5, 7.6], [4.2, 8.0], [1.8, 8.25], [0, 8.3],
  ];
  g.add(mesh(lathe(fillProfile, 22), spiceMat));

  // Blank cream paper label wrap raised 0.07 proud on front half
  const labelProfile = [
    [4.46, 3.0], [4.57, 3.05], [4.57, 6.45], [4.46, 6.5], [4.46, 3.0],
  ];
  g.add(mesh(lathe(labelProfile, 22), labelMat));

  // Glossy upper glass shoulder & rolled lip (y = 7.8..11.2)
  const shoulderProfile = [
    [0, 7.75], [4.48, 7.75], [4.48, 8.9], [4.1, 9.7],
    [3.5, 10.2], [3.5, 10.8], [3.95, 11.0], [3.85, 11.25], [0, 11.25],
  ];
  g.add(mesh(lathe(shoulderProfile, 22), glassMat));

  if (useCork) {
    // Tapered cork stopper reaching y = 13.0
    const corkProfile = [
      [0, 9.6], [3.15, 9.6], [3.45, 11.2], [3.75, 11.3],
      [3.82, 12.6], [3.45, 12.95], [0, 13.0],
    ];
    g.add(mesh(lathe(corkProfile, 22), corkMat));
  } else {
    // Stepped brushed metal screw lid reaching y = 13.0
    const lidProfile = [
      [0, 10.3], [3.95, 10.3], [4.05, 10.8], [4.05, 12.35],
      [3.75, 12.85], [2.6, 13.0], [0, 13.0],
    ];
    g.add(mesh(lathe(lidProfile, 22), steelMat));
  }

  return g;
}

export function shaker(color = PALETTE.wood) {
  const g = new THREE.Group();
  const bodyMat = paint(color, { rough: 0.45, coat: 0.25 });
  const steelMat = paint(PALETTE.steel, STEEL_OPTS);
  const ironMat = paint(PALETTE.iron, { rough: 0.7 });

  // Turned wood mill silhouette: radius 4.0, height 19.0
  const millProfile = [
    [0, 0.2], [3.95, 0.2], [4.0, 1.0], [3.75, 2.2],
    [2.65, 3.8], [2.35, 5.5], [2.85, 8.2], [3.55, 11.0],
    [3.35, 12.8], [2.45, 14.0], [2.35, 14.4],
    [3.35, 15.2], [3.75, 16.5], [3.45, 17.6], [2.3, 18.2], [0, 18.35],
  ];
  g.add(mesh(lathe(millProfile, 24), bodyMat));

  // Recessed grinder foot ring on y = 0 & steel waist collar at swivel seam
  g.add(mesh(cyl(3.2, 3.4, 0.35, 20), ironMat, 0, 0.175, 0));
  const collarProfile = [
    [2.32, 14.05], [2.52, 14.12], [2.52, 14.42], [2.32, 14.48], [2.32, 14.05],
  ];
  g.add(mesh(lathe(collarProfile, 22), steelMat));

  // Top steel acorn finial reaching y = 19.0
  const finialProfile = [
    [0, 18.25], [1.1, 18.25], [1.15, 18.5], [0.75, 18.85], [0.2, 19.0], [0, 19.0],
  ];
  g.add(mesh(lathe(finialProfile, 20), steelMat));

  return g;
}

export function cuttingBoard() {
  const g = new THREE.Group();
  const woodMat = paint(PALETTE.wood, { rough: 0.65 });
  const endGrainMat = paint('#A36835', { rough: 0.72 });
  const markMat = paint('#CFA06F', { rough: 0.8 });

  // Main cutting board slab: x in [-28, 20.5], z in [-17, 17], height 2.4 (extrude 2.0 + 0.2 bevel)
  // Remember rotation.x = -Math.PI/2 maps local (x, y) -> (x, -z)
  const mainOutline = [
    [-25.8, -16.8], [16.5, -16.8], [18.4, -15.8], [19.0, -13.8],
    [19.4, -8.5], [20.4, -5.3], [20.4, 5.3],
    [19.4, 8.5], [19.0, 13.8], [18.4, 15.8], [16.5, 16.8],
    [-25.8, 16.8], [-27.4, 15.2], [-27.8, 13.0], [-27.8, -13.0], [-27.4, -15.2],
  ];
  const main = mesh(slab(mainOutline, 2.0, 0.2), woodMat, 0, 0.2, 0);
  main.rotation.x = -Math.PI / 2;
  g.add(main);

  // U-shaped handle loop at +x with genuine central hole, reaching x = 28.0
  const handleOutline = [
    [19.8, -5.2], [25.6, -4.6], [27.5, -2.6], [27.8, 0],
    [27.5, 2.6], [25.6, 4.6], [19.8, 5.2],
    [19.8, 2.0], [24.2, 1.9], [25.0, 0], [24.2, -1.9], [19.8, -2.0],
  ];
  const handle = mesh(slab(handleOutline, 2.0, 0.2), woodMat, 0, 0.2, 0);
  handle.rotation.x = -Math.PI / 2;
  g.add(handle);

  // Subtle decorative butcher-block end strip & light knife marks (offset 0.06 proud of y = 2.4)
  g.add(mesh(box(2.8, 0.14, 30.0, 0.04), endGrainMat, -22.5, 2.39, 0));

  const marks = [
    { x: -3.5, z: -2.0, len: 10.5, rot: 0.28 },
    { x: -1.8, z: -0.4, len: 12.0, rot: 0.22 },
    { x: 0.2, z: 1.5, len: 9.2, rot: 0.34 },
    { x: 2.5, z: -1.8, len: 8.4, rot: -0.18 },
    { x: 5.0, z: 2.8, len: 11.0, rot: 0.15 },
    { x: -6.2, z: 3.4, len: 7.5, rot: -0.25 },
  ];
  for (const m of marks) {
    const scar = mesh(box(0.24, 0.12, m.len, 0.03), markMat, m.x, 2.4, m.z);
    scar.rotation.y = m.rot;
    g.add(scar);
  }

  return g;
}

export function cheeseWedge() {
  const g = new THREE.Group();
  const cheeseMat = paint(PALETTE.lemon, { rough: 0.58 });
  const holeMat = paint('#C98D1E', { rough: 0.72 });
  const rindMat = paint('#B87028', { rough: 0.78 });

  // Triangular wedge: 26 wide (x: -13..13), 16 deep (z: -8..8), 11 tall (y: 0..11)
  // Remember rotation.x = -Math.PI/2 maps local (x, y) -> (x, -z)
  // So local y = +7.5 is back (-z = -7.5), local y = -7.8 is front tip (+z = +7.8)
  const wedgeOutline = [
    [0, -7.8],
    [4.4, -2.5], [4.0, -1.6], [5.4, -1.2], // edge bite hole
    [12.8, 6.8], [6.5, 7.6], [0, 7.8], [-6.5, 7.6], [-12.8, 6.8],
    [-6.8, 0.2], [-5.5, 0.4], [-4.8, -1.4], // second edge hole
  ];
  const body = mesh(slab(wedgeOutline, 10.6, 0.2), cheeseMat, 0, 0.2, 0);
  body.rotation.x = -Math.PI / 2;
  g.add(body);

  // Textured amber wax rind hugging the back (-z) edge
  const rindOutline = [
    [-12.85, 6.7], [-6.5, 7.5], [0, 7.7], [6.5, 7.5], [12.85, 6.7],
    [13.0, 7.2], [6.6, 7.9], [0, 8.0], [-6.6, 7.9], [-13.0, 7.2],
  ];
  const rind = mesh(slab(rindOutline, 10.68, 0.16), rindMat, 0, 0.16, 0);
  rind.rotation.x = -Math.PI / 2;
  g.add(rind);

  // Swiss cheese holes embedded cleanly on the top face (y = 11.0)
  const topHoles = [
    [-4.2, -3.5, 1.35],
    [1.8, -2.0, 1.75],
    [-1.5, 2.8, 1.95],
    [5.6, -3.8, 1.15],
    [-6.8, -4.8, 1.05],
    [3.8, 1.6, 1.25],
  ];
  for (const [hx, hz, hr] of topHoles) {
    g.add(mesh(cyl(hr, hr * 0.9, 0.14, 14), holeMat, hx, 10.99, hz));
  }

  // Holes along the left & right angled cut faces (outward normals)
  const sideHoles = [
    { x: -6.8, y: 5.5, z: 0.37, r: 1.45, side: -1 },
    { x: -3.0, y: 3.4, z: 4.71, r: 1.05, side: -1 },
    { x: 6.8, y: 6.2, z: 0.37, r: 1.55, side: 1 },
    { x: 3.0, y: 3.2, z: 4.71, r: 1.1, side: 1 },
  ];
  for (const sh of sideHoles) {
    const disc = mesh(cyl(sh.r, sh.r * 0.9, 0.2, 14), holeMat, sh.x, sh.y, sh.z);
    disc.rotation.x = Math.PI / 2;
    disc.rotation.z = sh.side * -0.85;
    g.add(disc);
  }

  return g;
}

export function plateStack() {
  const g = new THREE.Group();
  const ivoryMat = paint(PALETTE.ivory, CERAMIC_OPTS);
  const rimColors = [PALETTE.sage, PALETTE.tomato, PALETTE.lemon, PALETTE.aubergine, PALETTE.copper];

  // Five plates: radius 16.8..17.0, stacked to total height 9.0 with gentle shifts
  const plateProfile = [
    [0, 0], [9.8, 0], [10.4, 0.4], [14.2, 1.3],
    [16.6, 2.05], [16.9, 2.35], [16.4, 2.6],
    [13.4, 1.8], [9.4, 0.85], [0, 0.72],
  ];
  const plateGeo = lathe(plateProfile, 24);

  const rimBandProfile = [
    [15.4, 2.1], [16.95, 2.35], [16.45, 2.66], [15.1, 2.32], [15.4, 2.1],
  ];
  const rimGeo = lathe(rimBandProfile, 24);

  const shifts = [
    [0.0, 0.0, 0.0],
    [0.35, -0.2, 0.4],
    [-0.3, 0.25, 1.1],
    [0.2, 0.35, 2.0],
    [-0.25, -0.3, 0.7],
  ];

  for (let i = 0; i < 5; i++) {
    const [sx, sz, rotY] = shifts[i];
    const plate = new THREE.Group();
    plate.position.set(sx, i * 1.6, sz);
    plate.rotation.y = rotY;
    plate.add(mesh(plateGeo, ivoryMat));
    plate.add(mesh(rimGeo, paint(rimColors[i], CERAMIC_OPTS)));
    g.add(plate);
  }

  return g;
}

export function rollingPin() {
  const g = new THREE.Group();
  const woodMat = paint(PALETTE.wood, { rough: 0.58 });
  const handleMat = paint(PALETTE.sage, { rough: 0.48, coat: 0.3 });
  const steelMat = paint(PALETTE.steel, STEEL_OPTS);

  // Rolling pin lying along x: 52 long (x = -26..26), diameter 7 (radius 3.5, y = 0..7)
  const pin = new THREE.Group();
  pin.position.set(0, 3.5, 0);
  pin.rotation.z = -Math.PI / 2; // local +y -> world +x

  const barrelProfile = [
    [0, -15.0], [1.2, -15.0], [2.4, -14.7], [3.35, -14.0],
    [3.5, -12.5], [3.5, 12.5], [3.35, 14.0], [2.4, 14.7],
    [1.2, 15.0], [0, 15.0],
  ];
  pin.add(mesh(lathe(barrelProfile, 24), woodMat));

  // Two steel axle collars & turned sage handles reaching +-26.0
  for (const s of [-1, 1]) {
    pin.add(mesh(cyl(1.15, 1.15, 1.4, 20), steelMat, 0, s * 15.4, 0));
    const handleProfile = [
      [0, 15.8], [1.1, 15.8], [1.25, 16.8], [1.95, 19.2],
      [2.2, 22.0], [2.05, 24.4], [1.3, 25.65], [0, 26.0],
    ];
    const h = mesh(lathe(handleProfile, 20), handleMat);
    if (s < 0) h.rotation.x = Math.PI;
    pin.add(h);
  }

  g.add(pin);
  return g;
}

export function whiskJar() {
  const g = new THREE.Group();
  const jarMat = paint(PALETTE.ivory, CERAMIC_OPTS);
  const bandMat = paint(PALETTE.sage, CERAMIC_OPTS);
  const woodMat = paint(PALETTE.wood, { rough: 0.62 });
  const steelMat = paint(PALETTE.steel, STEEL_OPTS);
  const tomatoMat = paint(PALETTE.tomato, { rough: 0.45 });
  const darkMat = paint(PALETTE.iron, { rough: 0.55 });

  // Ceramic utensil crock: radius 9.0, height 20.0
  const jarProfile = [
    [0, 0], [8.3, 0], [8.85, 0.9], [9.0, 4.0],
    [8.95, 18.4], [9.1, 19.3], [8.6, 20.0], [7.6, 20.0],
    [7.4, 18.6], [7.2, 2.2], [0, 2.0],
  ];
  g.add(mesh(lathe(jarProfile, 24), jarMat));

  // Raised sage decorative band (y = 14.2..17.0)
  const bandProfile = [
    [8.92, 14.2], [9.08, 14.35], [9.08, 16.85], [8.92, 17.0], [8.92, 14.2],
  ];
  g.add(mesh(lathe(bandProfile, 24), bandMat));

  // 1. Balloon whisk (leaning front-left, balloon head at y = 33..47)
  const whisk = new THREE.Group();
  whisk.position.set(-2.5, 2.1, 2.2);
  whisk.rotation.set(0.16, 0.4, 0.14);
  whisk.add(mesh(cyl(0.95, 1.1, 27.0, 14), steelMat, 0, 13.5, 0));
  whisk.add(mesh(cyl(1.15, 0.95, 2.2, 14), darkMat, 0, 27.6, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const loopPts = [
      [0, 28.4, 0],
      [ca * 2.2, 33.0, sa * 2.2],
      [ca * 3.1, 39.5, sa * 3.1],
      [ca * 1.4, 44.5, sa * 1.4],
      [0, 45.8, 0],
      [-ca * 1.4, 44.5, -sa * 1.4],
      [-ca * 3.1, 39.5, -sa * 3.1],
      [-ca * 2.2, 33.0, -sa * 2.2],
      [0, 28.4, 0],
    ];
    whisk.add(mesh(wire(loopPts, 0.22, 18, 6), steelMat));
  }
  g.add(whisk);

  // 2. Silicone spatula (leaning right, blade up to y = 47)
  const spatula = new THREE.Group();
  spatula.position.set(2.8, 2.1, -1.6);
  spatula.rotation.set(-0.14, -0.3, -0.15);
  spatula.add(mesh(cyl(0.7, 0.85, 34.0, 12), woodMat, 0, 17.0, 0));
  const headOutline = [
    [-1.4, 33.2], [1.4, 33.2], [2.4, 35.0], [2.5, 43.2],
    [1.8, 44.6], [-2.2, 44.0], [-2.4, 35.0],
  ];
  spatula.add(mesh(slab(headOutline, 0.7, 0.12), tomatoMat, 0, 0, -0.35));
  g.add(spatula);

  // 3. Wooden spoon (tallest utensil reaching y = 52.0)
  const spoon = new THREE.Group();
  spoon.position.set(-1.4, 2.0, -2.6);
  spoon.rotation.set(-0.11, 0.2, 0.08);
  spoon.add(mesh(cyl(0.68, 0.82, 40.5, 12), woodMat, 0, 20.25, 0));
  const bowlProfile = [
    [0, 0], [1.4, 0.2], [2.5, 1.0], [2.8, 1.8], [2.3, 1.8], [1.2, 0.8], [0, 0.55],
  ];
  const spoonHead = mesh(lathe(bowlProfile, 16), woodMat, 0, 44.8, 0.35);
  spoonHead.rotation.x = Math.PI / 2;
  spoonHead.scale.set(1.0, 1.0, 1.85);
  spoon.add(spoonHead);
  g.add(spoon);

  // 4. Deep steel ladle (cup-up at front-right, reaching y = 45)
  const ladle = new THREE.Group();
  ladle.position.set(2.2, 2.1, 2.6);
  ladle.rotation.set(0.15, -0.5, -0.14);
  ladle.add(mesh(cyl(0.58, 0.68, 36.5, 12), steelMat, 0, 18.25, 0));
  const ladleCup = [
    [0, 0], [2.0, 0.2], [3.5, 1.3], [4.0, 3.0],
    [4.2, 3.4], [3.6, 3.4], [3.1, 1.6], [1.6, 0.7], [0, 0.55],
  ];
  const cup = mesh(lathe(ladleCup, 20), steelMat, 0, 39.2, 2.8);
  cup.rotation.x = 0.75;
  ladle.add(cup);
  ladle.add(mesh(wire([[0, 36.4, 0], [0, 39.0, 2.2]], 0.52, 6, 8), steelMat));
  g.add(ladle);

  return g;
}

export function lemonHalf() {
  const g = new THREE.Group();
  const peelMat = paint(PALETTE.lemon, { rough: 0.45, coat: 0.25 });
  const pithMat = paint(PALETTE.ivory, { rough: 0.78 });
  const pulpMat = paint('#E8B118', { rough: 0.3, coat: 0.55 });

  // Outer lemon peel half-ellipsoid: cut side up, radius 5.0, height 4.5
  const peelProfile = [
    [0, 0], [1.5, 0.05], [3.1, 0.55], [4.35, 1.65],
    [4.95, 3.1], [5.0, 4.35], [4.85, 4.5], [4.3, 4.5],
    [4.2, 4.1], [0, 4.1],
  ];
  g.add(mesh(lathe(peelProfile, 24), peelMat));

  // White pith top face (y = 4.1..4.35, radius 4.38)
  g.add(mesh(cyl(4.36, 4.36, 0.26, 24), pithMat, 0, 4.22, 0));

  // 8 radial citrus pulp wedges raised 0.08 above pith (y = 4.34..4.48)
  const wedgePts = [
    [0.7, -0.18],
    [3.82, -1.05],
    [3.98, 0.0],
    [3.82, 1.05],
    [0.7, 0.18],
  ];
  const segGeo = slab(wedgePts, 0.15, 0);
  for (let i = 0; i < 8; i++) {
    const seg = mesh(segGeo, pulpMat, 0, 4.48, 0);
    seg.rotation.order = 'YXZ';
    seg.rotation.y = (i / 8) * Math.PI * 2;
    seg.rotation.x = Math.PI / 2;
    g.add(seg);
  }

  // Central white pith hub
  g.add(mesh(cyl(0.68, 0.68, 0.22, 14), pithMat, 0, 4.39, 0));

  return g;
}

export function egg() {
  const g = new THREE.Group();
  const shellMat = paint(PALETTE.ivory, { rough: 0.5 });

  // Knock-over (< 900 tris): 4.0 wide, 5.2 tall, resting slightly tilted on its side
  // 10-segment 22-side lathe = 440 tris
  const eggProfile = [
    [0, -2.56], [0.92, -2.42], [1.60, -1.94], [1.92, -1.12],
    [1.94, -0.2], [1.80, 0.78], [1.46, 1.70], [0.95, 2.38],
    [0.44, 2.64], [0, 2.70],
  ];
  const shell = mesh(lathe(eggProfile, 22), shellMat);
  // Tilt 20 degrees on its side and lift so lowest point sits cleanly on y = 0
  shell.rotation.z = -0.35;
  shell.position.set(0, 2.59, 0);
  g.add(shell);

  return g;
}

export function cookie() {
  const g = new THREE.Group();
  const doughMat = paint('#C9894B', { rough: 0.8 });
  const chipMat = paint('#3B2216', { rough: 0.45 });

  // Knock-over (< 900 tris): radius 3.2, 1.2 thick, one bite missing
  const outline = [];
  const totalPts = 18;
  for (let i = 0; i < totalPts; i++) {
    const a = 0.62 + (i / (totalPts - 1)) * (Math.PI * 2 - 1.24);
    const jitter = 1 + ((i % 3) - 1) * 0.03;
    outline.push([Math.cos(a) * 3.1 * jitter, Math.sin(a) * 3.1 * jitter]);
  }
  // Curved bite indentation on +x side
  outline.push([1.85, -1.2], [1.15, -0.45], [1.25, 0.45], [1.85, 1.2]);

  const body = mesh(slab(outline, 0.88, 0.16), doughMat, 0, 0.16, 0);
  body.rotation.x = -Math.PI / 2;
  g.add(body);

  // Seven chunky low-poly chocolate chips embedded in the top face (y = 1.0..1.25)
  const chips = [
    [-1.4, -1.2, 0.46],
    [-1.8, 0.9, 0.42],
    [-0.3, 1.7, 0.48],
    [-0.2, -0.1, 0.50],
    [0.4, -1.7, 0.44],
    [1.6, -1.7, 0.38],
    [-2.2, -0.2, 0.36],
  ];
  for (const [cx, cz, cr] of chips) {
    g.add(mesh(cyl(cr * 0.42, cr, 0.32, 6), chipMat, cx, 1.08, cz));
  }

  return g;
}

export function tomato() {
  const g = new THREE.Group();
  const skinMat = paint(PALETTE.tomato, { rough: 0.24, coat: 0.55 });
  const starMat = paint(PALETTE.sage, { rough: 0.6 });

  // Knock-over (< 900 tris): radius 3.6 plump oblate tomato with 5 gentle ribs
  const tomatoProfile = [
    [0, 0], [1.7, 0.05], [3.0, 0.75], [3.55, 2.0],
    [3.6, 3.3], [3.2, 4.65], [2.1, 5.45], [0.85, 5.5], [0, 5.15],
  ];
  const bodyGeo = lathe(tomatoProfile, 20);
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const lobe = 1 + 0.035 * Math.cos(a * 5);
    pos.setX(i, x * lobe);
    pos.setZ(i, z * lobe);
  }
  bodyGeo.computeVertexNormals();
  g.add(mesh(bodyGeo, skinMat));

  // Green 5-point calyx star & short stem on top
  const sepalOutline = [[0, 0], [0.34, 0.85], [0.16, 1.85], [0, 2.3], [-0.16, 1.85], [-0.34, 0.85]];
  const sepalGeo = slab(sepalOutline, 0.14, 0);
  for (let i = 0; i < 5; i++) {
    const holder = new THREE.Group();
    holder.position.set(0, 5.38, 0);
    holder.rotation.y = (i / 5) * Math.PI * 2;
    const leaf = mesh(sepalGeo, starMat, 0, 0.08, 0);
    leaf.rotation.x = 1.32;
    holder.add(leaf);
    g.add(holder);
  }
  const stem = mesh(cyl(0.24, 0.34, 1.15, 6), starMat, 0, 5.75, 0);
  stem.rotation.z = 0.18;
  g.add(stem);

  return g;
}

export function bananas() {
  const g = new THREE.Group();
  const peelMat = paint(PALETTE.lemon, { rough: 0.45, coat: 0.25 });
  const tipMat = paint(PALETTE.darkWood, { rough: 0.85 });
  const crownMat = paint('#8E9B4B', { rough: 0.72 });

  // Three bananas spanning 24 long along x (-12..12), 9 tall (y = 0..9)
  // Stems converge at shared crown near x = -11.3 while bellies rest cleanly on y = 0
  const bGeo = makeBananaGeo(22.6, 2.05, 3.6, 2.2, 8);
  const configs = [
    { z: -0.7, rotY: 0.16 },
    { z: 0.0, rotY: 0.0 },
    { z: 0.7, rotY: -0.16 },
  ];

  for (const cfg of configs) {
    const b = new THREE.Group();
    b.position.set(-11.2, 0, cfg.z);
    b.rotation.y = cfg.rotY;
    b.add(mesh(bGeo, peelMat));
    // Dark blossom tip at +x end (x = 22.6, y ~ 4.6)
    const tip = mesh(cyl(0.18, 0.42, 0.75, 8), tipMat, 22.75, 4.75, 0);
    tip.rotation.z = -Math.PI / 2;
    b.add(tip);
    g.add(b);
  }

  // Shared green-brown cut stalk crown joining the three stems at -x, peaking near y = 9.0
  const crown = mesh(cyl(1.4, 1.85, 2.5, 12), crownMat, -10.8, 7.4, 0);
  crown.rotation.z = 0.56;
  g.add(crown);
  const cutEnd = mesh(cyl(1.4, 1.4, 0.25, 12), tipMat, -11.45, 8.48, 0);
  cutEnd.rotation.z = 0.56;
  g.add(cutEnd);

  return g;
}

export function faucet() {
  const g = new THREE.Group();
  const steelMat = paint(PALETTE.steel, STEEL_OPTS);
  const darkMat = paint(PALETTE.iron, { rough: 0.65 });
  const hotMat = paint(PALETTE.tomato, { rough: 0.4 });
  const coldMat = paint(PALETTE.flameBlue, { rough: 0.4 });

  // Escutcheon base flange: radius 6.0, resting on y = 0
  const baseProfile = [
    [0, 0], [5.85, 0], [6.0, 0.45], [5.75, 1.3],
    [4.4, 2.0], [3.0, 2.6], [2.55, 3.2], [0, 3.2],
  ];
  g.add(mesh(lathe(baseProfile, 24), steelMat));

  // Vertical faucet body column (y = 2.8..34.0) with swivel collar ring
  const colProfile = [
    [0, 2.8], [2.45, 2.8], [2.45, 13.8], [2.68, 14.0],
    [2.68, 15.2], [2.35, 15.4], [2.35, 34.0], [0, 34.0],
  ];
  g.add(mesh(lathe(colProfile, 24), steelMat));

  // Side single-lever mixer on +x at y = 8.8
  const valve = mesh(cyl(1.5, 1.5, 3.2, 20), steelMat, 2.8, 8.8, 0);
  valve.rotation.z = Math.PI / 2;
  g.add(valve);
  const dome = mesh(cyl(1.45, 1.65, 1.4, 20), steelMat, 4.4, 8.8, 0);
  dome.rotation.z = -Math.PI / 2;
  g.add(dome);
  const lever = mesh(wire([[4.7, 8.8, 0], [4.9, 13.6, 0], [5.1, 17.5, 0]], 0.58, 10, 12), steelMat);
  g.add(lever);
  capWireEnd(g, [5.1, 17.5, 0], [0.2, 3.9, 0], 0.58, steelMat, 12);
  g.add(mesh(cyl(0.28, 0.28, 0.22, 10), hotMat, 4.45, 9.55, 0.75));
  g.add(mesh(cyl(0.28, 0.28, 0.22, 10), coldMat, 4.45, 9.55, -0.75));

  // Tall gooseneck arch: peaks at y = 60.0 (curve y = 58.35 + tube r = 1.65) and reaches z = +30.0
  const neckPts = [
    [0, 33.2, 0],
    [0, 44.5, 0.5],
    [0, 54.0, 4.6],
    [0, 58.35, 12.6],
    [0, 55.2, 20.6],
    [0, 46.5, 25.4],
    [0, 38.2, 26.2],
  ];
  g.add(mesh(wire(neckPts, 1.65, 26, 20), steelMat));

  // Flared pull-down sprayer head & dark aerator nozzle reaching z = 30.0
  const nozzle = new THREE.Group();
  nozzle.position.set(0, 38.2, 26.2);
  nozzle.rotation.x = 0.24; // angled slightly forward so tip reaches z = 30.0
  const headProfile = [
    [0, 0.4], [1.78, 0.4], [1.95, -0.4], [2.25, -2.8],
    [2.65, -5.2], [2.5, -5.8], [0, -5.8],
  ];
  nozzle.add(mesh(lathe(headProfile, 22), steelMat));
  nozzle.add(mesh(cyl(2.2, 2.2, 0.45, 20), darkMat, 0, -5.95, 0));
  // Subtle rubber toggle pad on back of spray head
  nozzle.add(mesh(box(1.1, 2.0, 0.55, 0.15), darkMat, 0, -2.6, -2.05));
  g.add(nozzle);

  return g;
}
