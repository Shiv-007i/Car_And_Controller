import * as THREE from 'three/webgpu';
import { paint, mesh, box, cyl, lathe, wire, slab } from '../shapes.js';

function contrastingInk(color) {
  const c = new THREE.Color(color);
  const lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
  return lum > 0.45 ? '#263A40' : '#F7E7C6';
}

function makePipGeometry(r = 0.26) {
  // Subtle concave saucer proud by >= 0.05 so it reads recessed without z-fighting.
  return lathe([
    [0, -0.055],
    [r, -0.055],
    [r, 0.055],
    [r * 0.72, 0.055],
    [r * 0.36, 0.051],
    [0, 0.05],
  ], 14);
}

/** Hexagonal pencil lying along +x, tip at +x, ribbed brass ferrule and eraser at -x. */
export function pencil(color, length = 70) {
  const g = new THREE.Group();
  const rHex = 1.80;
  const rFerrule = 1.78;
  const cy = rFerrule;

  const scale = length < 24 ? length / 24 : 1;
  const eraserLen = 3.2 * scale;
  const ferruleLen = 5.4 * scale;
  const woodLen = 6.2 * scale;
  const graphiteLen = 2.2 * scale;
  const shaftLen = Math.max(1, length - eraserLen - ferruleLen - woodLen - graphiteLen);

  const bodyMat = paint(color, { rough: 0.45, coat: 0.2 });
  const woodMat = paint('#F7E7C6', { rough: 0.8 });
  const graphiteMat = paint('#263A40', { rough: 0.35, metal: 0.2 });
  const brassMat = paint('#C9973F', { rough: 0.35, metal: 0.9 });
  const eraserMat = paint('#E08279', { rough: 0.85 });

  let cursor = -length / 2;

  // Pink eraser with rounded tail dome
  const eraserGeo = lathe([
    [0, 0],
    [1.25, 0.06],
    [1.56, 0.35],
    [1.62, 0.85],
    [1.62, 3.28],
    [0, 3.28],
  ], 18);
  const eraserMesh = mesh(eraserGeo, eraserMat, cursor, cy, 0);
  eraserMesh.scale.y = scale;
  eraserMesh.rotation.z = -Math.PI / 2;
  g.add(eraserMesh);
  cursor += eraserLen;

  // Ribbed brass ferrule
  const ferruleGeo = lathe([
    [0, 0],
    [1.68, 0],
    [1.76, 0.28],
    [1.72, 0.9],
    [1.78, 1.35],
    [1.72, 1.8],
    [1.78, 2.25],
    [1.72, 2.7],
    [1.78, 3.15],
    [1.72, 3.6],
    [1.74, 5.1],
    [1.68, 5.4],
    [0, 5.4],
  ], 20);
  const ferruleMesh = mesh(ferruleGeo, brassMat, cursor, cy, 0);
  ferruleMesh.scale.y = scale;
  ferruleMesh.rotation.z = -Math.PI / 2;
  g.add(ferruleMesh);
  cursor += ferruleLen;

  // Hexagonal painted shaft (flat resting toward bottom)
  const shaft = mesh(cyl(rHex, rHex, shaftLen, 6), bodyMat, cursor + shaftLen / 2, cy, 0);
  shaft.rotation.z = -Math.PI / 2;
  g.add(shaft);
  cursor += shaftLen;

  // Sharpened wood cone
  const wood = mesh(cyl(0.45, 1.56, woodLen, 16), woodMat, cursor + woodLen / 2, cy, 0);
  wood.rotation.z = -Math.PI / 2;
  g.add(wood);
  cursor += woodLen;

  // Graphite tip slightly tucked into wood cone to avoid coplanar caps
  const tip = mesh(cyl(0.05, 0.46, graphiteLen + 0.08 * scale, 14), graphiteMat, cursor + (graphiteLen - 0.08 * scale) / 2, cy, 0);
  tip.rotation.z = -Math.PI / 2;
  g.add(tip);

  return g;
}

/** Wax crayon lying along x (26 long, 4 diameter) with paper wrapper, two dark bands, and blunt tip. */
export function crayon(color) {
  const g = new THREE.Group();
  const wrapperColor = `#${new THREE.Color(color).lerp(new THREE.Color('#F7E7C6'), 0.42).getHexString()}`;
  const waxMat = paint(color, { rough: 0.42, coat: 0.15 });
  const paperMat = paint(wrapperColor, { rough: 0.88 });
  const bandMat = paint('#263A40', { rough: 0.78 });

  // Tail wax plug (-13 to -10.9, tucked 0.1 inside wrapper)
  const tailGeo = lathe([
    [0, -13],
    [1.72, -13],
    [1.86, -12.75],
    [1.86, -10.9],
    [0, -10.9],
  ], 18);
  const tail = mesh(tailGeo, waxMat, 0, 2, 0);
  tail.rotation.z = -Math.PI / 2;
  g.add(tail);

  // Paper wrapper (-11 to +6.8)
  const wrapper = mesh(cyl(1.95, 1.95, 17.8, 20), paperMat, -2.1, 2, 0);
  wrapper.rotation.z = -Math.PI / 2;
  g.add(wrapper);

  // Two dark bands proud by 0.05 (outer radius 2.00 -> 4.00 diameter)
  for (const bx of [-9.4, 5.2]) {
    const band = mesh(cyl(2.0, 2.0, 1.2, 20), bandMat, bx, 2, 0);
    band.rotation.z = -Math.PI / 2;
    g.add(band);
  }

  // Front wax shoulder and blunt cone tip (+6.7 to +13, tucked 0.1 inside wrapper)
  const tipGeo = lathe([
    [0, 6.7],
    [1.85, 6.7],
    [1.85, 7.9],
    [1.76, 8.2],
    [0.5, 12.55],
    [0.32, 12.88],
    [0, 13],
  ], 20);
  const tip = mesh(tipGeo, waxMat, 0, 2, 0);
  tip.rotation.z = -Math.PI / 2;
  g.add(tip);

  return g;
}

/** 7 x 3 x 4 coral rubber eraser in a cream and slate cardboard sleeve with one worn corner. */
export function eraser() {
  const g = new THREE.Group();
  const rubberMat = paint('#C85B48', { rough: 0.88 });
  const creamMat = paint('#F7E7C6', { rough: 0.85 });
  const slateMat = paint('#263A40', { rough: 0.78 });

  // Coral rubber block with worn rounded top-right (+x, +y) corner, inset inside sleeve
  const outline = [
    [-3.25, 0.33],
    [3.25, 0.33],
    [3.25, 1.35],
    [3.0, 1.9],
    [2.5, 2.38],
    [1.85, 2.61],
    [-3.25, 2.61],
  ];
  const rubber = mesh(slab(outline, 3.18, 0.25), rubberMat, 0, 0, -1.59);
  g.add(rubber);

  // Cream and slate cardboard sleeve (non-overlapping bands along x)
  g.add(mesh(box(1.48, 2.94, 3.92, 0.12), creamMat, -1.35, 1.47, 0));
  g.add(mesh(box(1.2, 3.0, 4.0, 0.12), slateMat, 0, 1.5, 0));
  g.add(mesh(box(1.48, 2.94, 3.92, 0.12), creamMat, 1.35, 1.47, 0));

  return g;
}

/** Pushpin standing on its flat wide head (3.2 tall, head radius 1.3), steel needle up. */
export function pushpin(color) {
  const g = new THREE.Group();
  const bodyMat = paint(color, { rough: 0.35, coat: 0.25 });
  const steelMat = paint('#C8D0D4', { rough: 0.22, metal: 0.92 });

  const bodyGeo = lathe([
    [0, 0],
    [1.24, 0],
    [1.3, 0.06],
    [1.3, 0.24],
    [1.22, 0.32],
    [0.72, 0.45],
    [0.52, 0.72],
    [0.48, 0.98],
    [0.62, 1.28],
    [0.85, 1.52],
    [0.85, 1.66],
    [0.76, 1.74],
    [0, 1.76],
  ], 24);
  g.add(mesh(bodyGeo, bodyMat));

  const needleGeo = lathe([
    [0, 1.65],
    [0.11, 1.65],
    [0.11, 2.84],
    [0.02, 3.2],
    [0, 3.2],
  ], 14);
  g.add(mesh(needleGeo, steelMat));

  return g;
}

/** Standing thread spool (6 tall, radius 3) with hollow wooden flanges and ridged wound thread. */
export function spool(color) {
  const g = new THREE.Group();
  const woodMat = paint('#DFC092', { rough: 0.78 });
  const threadMat = paint(color, { rough: 0.88 });

  // Closed wooden spool body with center through-hole
  const woodGeo = lathe([
    [0.75, 0],
    [2.9, 0],
    [3.0, 0.12],
    [3.0, 0.72],
    [2.88, 0.86],
    [1.56, 1.06],
    [1.56, 4.94],
    [2.88, 5.14],
    [3.0, 5.28],
    [3.0, 5.88],
    [2.9, 6.0],
    [0.75, 6.0],
    [0.75, 0],
  ], 28);
  g.add(mesh(woodGeo, woodMat));

  // Ridged wound thread
  const pts = [[1.48, 1.07]];
  const ridges = 14;
  for (let i = 0; i <= ridges * 2; i++) {
    const t = i / (ridges * 2);
    const y = 1.07 + t * 3.86;
    const r = i % 2 === 1 ? 2.6 : 2.46;
    pts.push([r, y]);
  }
  pts.push([1.48, 4.93], [1.48, 1.07]);
  g.add(mesh(lathe(pts, 28), threadMat));

  return g;
}

/** Rounded 3.4 die with recessed-looking contrasting pips and opposite sides adding to 7. */
export function die(color) {
  const g = new THREE.Group();
  const bodyMat = paint(color, { rough: 0.28, coat: 0.35 });
  const pipMat = paint(contrastingInk(color), { rough: 0.95 });

  // Slightly inset cube (3.32) + 0.055 proud pips keeps outer span 3.43 (within 1% of 3.4)
  const half = 1.66;
  const cy = half + 0.055;
  g.add(mesh(box(3.32, 3.32, 3.32, 0.34), bodyMat, 0, cy, 0));

  const pipGeo = makePipGeometry(0.25);
  const oneGeo = makePipGeometry(0.32);
  const s = 0.84;

  const patterns = {
    1: [[0, 0]],
    2: [[-s, -s], [s, s]],
    3: [[-s, -s], [0, 0], [s, s]],
    4: [[-s, -s], [s, -s], [-s, s], [s, s]],
    5: [[-s, -s], [s, -s], [0, 0], [-s, s], [s, s]],
    6: [[-s, -s], [s, -s], [-s, 0], [s, 0], [-s, s], [s, s]],
  };

  const faces = [
    { val: 6, pos: [0, cy + half, 0], rot: [0, 0, 0] },
    { val: 1, pos: [0, cy - half, 0], rot: [Math.PI, 0, 0] },
    { val: 2, pos: [0, cy, half], rot: [Math.PI / 2, 0, 0] },
    { val: 5, pos: [0, cy, -half], rot: [-Math.PI / 2, 0, 0] },
    { val: 3, pos: [half, cy, 0], rot: [0, 0, -Math.PI / 2] },
    { val: 4, pos: [-half, cy, 0], rot: [0, 0, Math.PI / 2] },
  ];

  for (const face of faces) {
    const fg = new THREE.Group();
    fg.position.set(...face.pos);
    fg.rotation.set(...face.rot);
    const geo = face.val === 1 ? oneGeo : pipGeo;
    for (const [px, pz] of patterns[face.val]) {
      fg.add(mesh(geo, pipMat, px, 0, pz));
    }
    g.add(fg);
  }

  return g;
}

/** 2.6 off-white sugar cube with slightly irregular chipped corners. */
export function sugarCube() {
  const g = new THREE.Group();
  const mat = paint('#F4ECD8', { rough: 0.95, flat: true });

  // Core irregular chipped block (2.6 x 2.6 x 2.46)
  const mainOutline = [
    [-0.96, 0.18],
    [0.92, 0.18],
    [1.12, 0.42],
    [1.12, 2.02],
    [0.72, 2.42],
    [-0.96, 2.42],
    [-1.12, 2.24],
    [-1.12, 0.34],
  ];
  g.add(mesh(slab(mainOutline, 2.1, 0.18), mat, 0, 0, -1.05));

  // Front and back slightly offset faceted plates for asymmetric 3D corner chips (total z = 2.6)
  const frontOutline = [
    [-0.96, 0.32],
    [0.96, 0.32],
    [0.96, 2.12],
    [0.64, 2.3],
    [-0.78, 2.3],
    [-0.96, 2.04],
  ];
  g.add(mesh(slab(frontOutline, 0.12, 0.1), mat, 0, 0, 1.08));

  const backOutline = [
    [-0.76, 0.32],
    [0.96, 0.32],
    [0.96, 2.28],
    [-0.96, 2.28],
    [-0.96, 0.56],
  ];
  g.add(mesh(slab(backOutline, 0.12, 0.1), mat, 0, 0, -1.2));

  return g;
}

/** One continuous bent paperclip wire lying flat (12 x 0.5 x 3.6). */
export function paperclip(color) {
  const g = new THREE.Group();
  const mat = paint(color, { rough: 0.25, metal: 0.65, coat: 0.2 });
  const r = 0.25;
  const y = r;

  const arc = (cx, cz, rad, a0, a1, n = 7) => {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      out.push([cx + Math.cos(a) * rad, y, cz + Math.sin(a) * rad]);
    }
    return out;
  };

  const pts = [
    [2.2, y, -0.35],
    [0.0, y, -0.35],
    [-2.8, y, -0.35],
    ...arc(-2.8, 0.3, 0.65, -Math.PI / 2, -Math.PI * 1.5, 6).slice(1),
    [0.8, y, 0.95],
    [4.5, y, 0.95],
    ...arc(4.5, -0.3, 1.25, Math.PI / 2, -Math.PI / 2, 7).slice(1),
    [0.2, y, -1.55],
    [-4.2, y, -1.55],
    ...arc(-4.2, 0.0, 1.55, -Math.PI / 2, -Math.PI * 1.5, 8).slice(1),
    [-0.5, y, 1.55],
    [2.8, y, 1.55],
  ];

  g.add(mesh(wire(pts, r, 96, 10, false), mat));

  // Rounded caps to close both open tube ends
  const capGeo = lathe([
    [0, 0],
    [r, 0],
    [r * 0.85, 0.07],
    [r * 0.45, 0.13],
    [0, 0.15],
  ], 10);
  for (const [ex, ez] of [[2.14, -0.35], [2.74, 1.55]]) {
    const cap = mesh(capGeo, mat, ex, y, ez);
    cap.rotation.z = -Math.PI / 2;
    g.add(cap);
  }

  return g;
}

/** Standing rounded domino (4 wide, 7 tall, 1.2 deep) with dividing line and pips front and back. */
export function domino(color) {
  const g = new THREE.Group();
  const bodyMat = paint(color, { rough: 0.3, coat: 0.3 });
  const inkMat = paint(contrastingInk(color), { rough: 0.9 });

  // Body depth 1.08 + 0.06 proud front/back details = 1.20 total depth
  g.add(mesh(box(4.0, 7.0, 1.08, 0.24), bodyMat, 0, 3.5, 0));

  const barGeo = box(3.26, 0.22, 0.14, 0.04);
  const pipGeo = cyl(0.24, 0.26, 0.14, 12);

  const halfPatterns = {
    2: [[-0.9, -0.82], [0.9, 0.82]],
    3: [[-0.9, -0.82], [0, 0], [0.9, 0.82]],
    5: [[-0.9, -0.82], [0.9, -0.82], [0, 0], [-0.9, 0.82], [0.9, 0.82]],
    6: [[-0.9, -0.82], [0.9, -0.82], [-0.9, 0], [0.9, 0], [-0.9, 0.82], [0.9, 0.82]],
  };

  const addSide = (zSign, topVal, botVal) => {
    const zPos = zSign * 0.53;
    g.add(mesh(barGeo, inkMat, 0, 3.5, zPos));
    for (const [cy, val] of [[5.22, topVal], [1.78, botVal]]) {
      for (const [px, py] of halfPatterns[val]) {
        const pip = mesh(pipGeo, inkMat, px, cy + py, zPos);
        pip.rotation.x = Math.PI / 2;
        g.add(pip);
      }
    }
  };

  addSide(1, 5, 3);
  addSide(-1, 6, 2);

  return g;
}

/** 18 x 2.4 x 18 honey sticky-note stack with rotated layers, curled corner, and checkered flag. */
export function stickyNotes() {
  const g = new THREE.Group();
  const noteMat = paint('#F6C66D', { rough: 0.85 });
  const darkMat = paint('#263A40', { rough: 0.9 });
  const lightMat = paint('#F7E7C6', { rough: 0.9 });

  const layerH = 0.33;
  const rots = [-0.02, 0.018, -0.012, 0.024, -0.016, 0.01];
  const jitters = [[-0.04, 0.03], [0.05, -0.03], [-0.03, -0.04], [0.04, 0.05], [-0.05, 0.02], [0.02, -0.02]];

  for (let i = 0; i < 6; i++) {
    const layer = mesh(box(17.4, layerH, 17.4, 0.04), noteMat, jitters[i][0], (i + 0.5) * layerH, jitters[i][1]);
    layer.rotation.y = rots[i];
    g.add(layer);
  }

  // Top sheet flat base (with front-right corner notched along x + z = 11.4)
  const baseY = 6 * layerH;
  const sheetT = 0.1;
  const flatSheet = mesh(slab([
    [-8.7, -8.7],
    [8.7, -8.7],
    [8.7, 2.7],
    [2.7, 8.7],
    [-8.7, 8.7],
  ], sheetT, 0), noteMat, 0, baseY + sheetT, 0);
  flatSheet.rotation.x = Math.PI / 2;
  g.add(flatSheet);

  // Two-stage curled corner hinged along the diagonal (max y ~ 2.40)
  const hinge = new THREE.Group();
  hinge.position.set(5.7, baseY + sheetT, 5.7);
  hinge.rotation.y = Math.PI / 4;

  const a1 = 0.045;
  const seg1Pivot = new THREE.Group();
  seg1Pivot.rotation.x = -a1;
  const seg1 = mesh(slab([[-4.16, 0.04], [4.16, 0.04], [2.14, 2.1], [-2.14, 2.1]], sheetT, 0), noteMat);
  seg1.rotation.x = Math.PI / 2;
  seg1Pivot.add(seg1);
  hinge.add(seg1Pivot);

  const a2 = 0.105;
  const seg2Pivot = new THREE.Group();
  seg2Pivot.position.set(0, 2.12 * Math.sin(a1), 2.12 * Math.cos(a1));
  seg2Pivot.rotation.x = -a2;
  const seg2 = mesh(slab([[-2.1, 0], [2.1, 0], [0, 2.1]], sheetT, 0), noteMat);
  seg2.rotation.x = Math.PI / 2;
  seg2Pivot.add(seg2);
  hinge.add(seg2Pivot);

  g.add(hinge);

  // Hand-drawn checkered flag made of flat boxes on the top sheet
  const flag = new THREE.Group();
  flag.position.set(-1.2, baseY + sheetT, -0.8);
  flag.rotation.y = 0.1;

  flag.add(mesh(box(0.28, 0.12, 8.6, 0.04), darkMat, -3.4, 0, 0.6));
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const m = (row + col) % 2 === 0 ? darkMat : lightMat;
      const cell = mesh(box(1.5, 0.12, 1.35, 0.04), m, -2.35 + col * 1.56, 0, -2.8 + row * 1.42 + Math.sin(col * 0.9) * 0.22);
      cell.rotation.y = (col - 1.5) * 0.03;
      flag.add(cell);
    }
  }
  g.add(flag);

  return g;
}

/** Upright tape roll tunnel along z: outer radius 13, inner radius 9.5, 14 deep, bottom at y=0. */
export function tapeRoll() {
  const g = new THREE.Group();
  const cardMat = paint('#C8A16E', { rough: 0.88 });
  const innerTapeMat = paint('#F2B45C', { rough: 0.22, coat: 0.85 });
  const outerTapeMat = paint('#E69B3A', { rough: 0.18, coat: 0.9 });

  const cy = 13;

  // Cardboard core (r = 9.5..10.15, depth = 14)
  const coreGeo = lathe([
    [9.56, -7.0],
    [10.15, -7.0],
    [10.15, 7.0],
    [9.56, 7.0],
    [9.5, 6.92],
    [9.5, -6.92],
    [9.56, -7.0],
  ], 44);
  const core = mesh(coreGeo, cardMat, 0, cy, 0);
  core.rotation.x = Math.PI / 2;
  g.add(core);

  // Inner lighter amber tape layer to convey translucency over the core
  const innerGeo = lathe([
    [10.15, -6.88],
    [11.35, -6.88],
    [11.35, 6.88],
    [10.15, 6.88],
    [10.15, -6.88],
  ], 44);
  const innerTape = mesh(innerGeo, innerTapeMat, 0, cy, 0);
  innerTape.rotation.x = Math.PI / 2;
  g.add(innerTape);

  // Outer glossy tangerine tape wrap (r = 11.35..12.92, depth = 13.88)
  const outerGeo = lathe([
    [11.35, -6.94],
    [12.84, -6.94],
    [12.92, -6.84],
    [12.92, 6.84],
    [12.84, 6.94],
    [11.35, 6.94],
    [11.35, -6.94],
  ], 44);
  const outerTape = mesh(outerGeo, outerTapeMat, 0, cy, 0);
  outerTape.rotation.x = Math.PI / 2;
  g.add(outerTape);

  // Subtle tape end tab on the upper-right rim within r <= 13
  const tab = mesh(box(0.14, 1.5, 13.7, 0.04), outerTapeMat, 9.15, cy + 9.15, 0);
  tab.rotation.z = Math.PI / 4;
  g.add(tab);

  return g;
}
