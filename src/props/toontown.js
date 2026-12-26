import * as THREE from 'three/webgpu';
import { cutout, oval, puff, rect, INK } from './cutout.js';

const PAL = {
  sky: '#4cc9f0',
  coral: '#ff5d5d',
  sun: '#ffd23f',
  mint: '#3ddc97',
  violet: '#8b5cf6',
  cream: '#fff4dc',
  orange: '#ff9f1c',
  pink: '#ff8fc7',
  blue: '#3a4de0',
  leaf: '#57b846',
};

const wrapIdx = (k, n) => ((Math.trunc(k) || 0) % n + n) % n;

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const target = amt < 0 ? [27, 21, 48] : [255, 250, 240];
  const t = Math.min(1, Math.abs(amt));
  const mix = (c, d) => Math.round(c + (d - c) * t);
  const out = (mix(r, target[0]) << 16) | (mix(g, target[1]) << 8) | mix(b, target[2]);
  return `#${out.toString(16).padStart(6, '0')}`;
}

function groupOf(...items) {
  const g = new THREE.Group();
  for (const [node, x = 0, y = 0, z = 0, rz = 0] of items) {
    node.position.set(x, y, z);
  // What lies a little in front does so on both sides, by being thicker: from behind one sees the same picture.
  if (z && Math.abs(z) < 1.3) { const deep = new THREE.Box3().setFromObject(node).getSize(new THREE.Vector3()).z / 2; node.position.z = 0; node.scale.z = Math.max(0.12, deep + z) / deep; }
    if (rz) node.rotation.z = rz;
    g.add(node);
  }
  return g;
}

function roundRect(x, y, w, h, r, segs = 4) {
  const cr = Math.min(r, w * 0.44, h * 0.44);
  const pts = [];
  const corners = [
    [x + w - cr, y + cr, -Math.PI / 2],
    [x + w - cr, y + h - cr, 0],
    [x + cr, y + h - cr, Math.PI / 2],
    [x + cr, y + cr, Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= segs; i++) {
      const a = a0 + (i / segs) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * cr, cy + Math.sin(a) * cr]);
    }
  }
  return pts;
}

function archWindow(cx, y0, w, h, archH, segs = 12) {
  const hw = w / 2, straightH = Math.max(0.2, h - archH);
  const pts = [[cx - hw, y0], [cx + hw, y0]];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI;
    pts.push([cx + Math.cos(a) * hw, y0 + straightH + Math.sin(a) * archH]);
  }
  return pts;
}

function starPts(cx, cy, rOut, rIn, points = 5, rotDeg = 90) {
  const pts = [], rot = rotDeg * Math.PI / 180;
  for (let i = 0; i < points * 2; i++) {
    const a = rot + (i / (points * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? rOut : rIn;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

function burstPts(cx, cy, rOut, rIn, spikes = 11, seed = 1) {
  const pts = [];
  for (let i = 0; i < spikes * 2; i++) {
    const s = Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453;
    const f = s - Math.floor(s);
    const baseA = (i / (spikes * 2)) * Math.PI * 2;
    const a = baseA + (f - 0.5) * 0.08;
    const r = i % 2 === 0 ? rOut * (0.86 + f * 0.22) : rIn * (0.85 + f * 0.24);
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

function ribbon(spine, halfW) {
  const n = spine.length, left = [], right = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = spine[i];
    const [px, py] = spine[Math.max(0, i - 1)];
    const [nx, ny] = spine[Math.min(n - 1, i + 1)];
    const dx = nx - px, dy = ny - py, len = Math.hypot(dx, dy) || 1;
    const w = Array.isArray(halfW) ? halfW[i] : halfW;
    const ux = -dy / len * w, uy = dx / len * w;
    left.push([x + ux, y + uy]);
    right.push([x - ux, y - uy]);
  }
  return [...left, ...right.reverse()];
}

function skew(pts, lean, y0 = 0.35, curve = 0) {
  return pts.map(([x, y]) => {
    const dy = y - y0;
    return [x + dy * lean + Math.sin(dy * 0.14) * curve, y];
  });
}

function quadStrip(xL0, xR0, y0, xL1, xR1, y1) {
  return [[xL0, y0], [xR0, y0], [xR1, y1], [xL1, y1]];
}

function flowerCluster(cx, cy, c1, c2, c3) {
  const out = [
    { pts: puff(cx, cy + 0.5, 2.7, 1.3, 6, 0.1), tint: PAL.leaf, line: 0.26, step: 0.2 },
    { pts: puff(cx - 0.8, cy + 0.7, 1.7, 0.9, 5, 0.1), tint: PAL.mint, line: 0, step: 0.14 },
  ];
  const blooms = [
    [cx - 1.7, cy + 1.15, 0.62, c1],
    [cx - 0.4, cy + 1.4, 0.68, c2],
    [cx + 0.9, cy + 1.25, 0.62, c3],
    [cx + 1.9, cy + 0.95, 0.55, c1],
  ];
  blooms.forEach(([bx, by, r, tint], i) => {
    out.push({ pts: oval(bx, by, r, r, 14), tint, line: 0.22, step: i < blooms.length - 1 ? 0.16 : 0.18 });
  });
  blooms.forEach(([bx, by, r], i) => {
    out.push({ pts: oval(bx, by, r * 0.38, r * 0.38, 12), tint: PAL.sun, line: 0, step: i < blooms.length - 1 ? 0 : 0.12 });
  });
  return out;
}

const HOUSE_THEMES = [
  { wall: PAL.coral, roof: PAL.blue, trim: PAL.cream, door: PAL.violet, box: PAL.mint, chim: PAL.orange, lean: 0.08, peakX: -1.8, chimX: 5.8, roofStyle: 0 },
  { wall: PAL.sky, roof: PAL.orange, trim: PAL.sun, door: PAL.coral, box: PAL.pink, chim: PAL.sun, lean: -0.09, peakX: 1.6, chimX: -5.6, roofStyle: 1 },
  { wall: PAL.mint, roof: PAL.blue, trim: PAL.cream, door: PAL.orange, box: PAL.sun, chim: PAL.coral, lean: 0.06, peakX: -0.8, chimX: 5.2, roofStyle: 2 },
  { wall: PAL.sun, roof: PAL.coral, trim: PAL.cream, door: PAL.mint, box: PAL.sky, chim: PAL.violet, lean: -0.07, peakX: 1.8, chimX: -5.5, roofStyle: 0 },
  { wall: PAL.violet, roof: PAL.pink, trim: PAL.sun, door: PAL.sun, box: PAL.mint, chim: PAL.orange, lean: 0.1, peakX: -2.1, chimX: 5.4, roofStyle: 1 },
  { wall: PAL.orange, roof: PAL.mint, trim: PAL.cream, door: PAL.coral, box: PAL.violet, chim: PAL.blue, lean: -0.08, peakX: 1.2, chimX: -5.8, roofStyle: 2 },
];

// Crooked cartoon house: ~22 wide, ~28 high, ~4.8 deep.
export function house(kind = 0) {
  const t = HOUSE_THEMES[wrapIdx(kind, 6)];
  const lean = t.lean, wLean = lean * 0.7;

  const wallPts = skew([[-7.8, 0.35], [7.8, 0.35], [8.8, 14.5], [0.4, 21.5], [-8.8, 14.5]], wLean, 0.35, 0.25);
  const wallShadow = skew([[3.4, 0.55], [7.6, 0.55], [8.5, 14.4], [4.2, 16.5]], wLean, 0.35, 0.25);
  const wallLight = skew([[-7.6, 0.65], [-5.3, 0.65], [-6.1, 14.3], [-8.4, 14.3]], wLean, 0.35, 0.25);

  let roofPts, roofShade, roofTrim;
  if (t.roofStyle === 0) {
    roofPts = [[-10.6, 13.5], [0.6 + t.peakX * 0.3, 15.8], [10.6, 13.3], [8.4, 19.2], [t.peakX, 26.8], [-8.2, 19.4]];
    roofShade = [[0.6 + t.peakX * 0.3, 15.8], [10.4, 13.5], [8.2, 19.1], [t.peakX, 26.4]];
    roofTrim = [[-10.4, 13.5], [0.6 + t.peakX * 0.3, 15.7], [10.4, 13.3], [10.0, 14.5], [0.6 + t.peakX * 0.3, 16.9], [-10.0, 14.7]];
  } else if (t.roofStyle === 1) {
    roofPts = [[-10.6, 13.8], [0, 14.9], [10.6, 13.8], [7.4, 21.2], [t.peakX, 26.6], [-7.2, 21.4]];
    roofShade = [[1.5, 14.8], [10.4, 14.0], [7.2, 21.0], [t.peakX, 26.2]];
    roofTrim = [[-10.4, 13.7], [10.4, 13.7], [10.0, 15.0], [-10.0, 15.0]];
  } else {
    roofPts = [[-10.6, 13.4], [0, 15.4], [10.6, 13.4], [9.0, 21.2], [t.peakX, 26.4], [-8.8, 21.0]];
    roofShade = [[1.8, 15.1], [10.4, 13.6], [8.8, 21.0], [t.peakX, 26.1]];
    roofTrim = [[-10.3, 13.5], [0, 15.4], [10.3, 13.5], [9.9, 14.8], [0, 16.6], [-9.9, 14.8]];
  }

  const cx = t.chimX, dir = Math.sign(cx);
  const chimPts = [[cx - 1.5, 17.5], [cx + 1.5, 17.5], [cx + 1.9 + dir * 0.7, 25.0], [cx - 1.8 + dir * 0.7, 25.3]];
  const chimCap = [[cx - 2.2 + dir * 0.7, 24.7], [cx + 2.3 + dir * 0.7, 24.4], [cx + 2.5 + dir * 0.7, 26.1], [cx - 2.4 + dir * 0.7, 26.3]];
  const smoke1 = puff(cx + dir * 1.1, 26.7, 2.0, 1.05, 6, 0.1);

  const backCut = cutout([
    { pts: chimPts, tint: t.chim, step: 0.2 },
    { pts: [[cx + 0.1 + dir * 0.4, 18.0], [cx + 1.4 + dir * 0.5, 18.0], [cx + 1.7 + dir * 0.7, 24.8], [cx + 0.4 + dir * 0.6, 24.8]], tint: shade(t.chim, -0.22), line: 0, step: 0.12 },
    { pts: chimCap, tint: shade(t.chim, -0.14), step: 0.2 },
    { pts: smoke1, tint: PAL.cream, line: 0.28, step: 0.18 },
    { pts: puff(cx + dir * 0.7, 26.9, 1.3, 0.65, 5, 0.08), tint: shade(PAL.cream, 0.4), line: 0, step: 0.12 },
  ], { line: 0.35, step: 0.22 });

  const doorSide = -dir;
  const dx = doorSide * 3.1;
  const doorFrame = skew(archWindow(dx, 0.45, 4.4, 8.2, 2.1, 14), wLean, 0.35, 0.12);
  const doorInner = skew(archWindow(dx, 0.55, 3.6, 7.5, 1.8, 14), wLean, 0.35, 0.12);
  const doorShade = skew([[dx + 0.5, 0.6], [dx + 1.7, 0.6], [dx + 1.7, 6.2], [dx + 0.5, 6.8]], wLean, 0.35, 0.12);

  const wx = -doorSide * 3.3;
  const win1Frame = skew(roundRect(wx - 2.3, 4.8, 4.6, 4.4, 1.1, 3), wLean, 0.35, 0.15);
  const win1Glass = skew(roundRect(wx - 1.8, 5.3, 3.6, 3.4, 0.8, 3), wLean, 0.35, 0.15);
  const win1BarV = skew(rect(wx - 0.22, 5.3, 0.44, 3.4), wLean, 0.35, 0.15);
  const win1BarH = skew(rect(wx - 1.8, 6.78, 3.6, 0.44), wLean, 0.35, 0.15);

  const atticY = 17.0;
  const atticRing = oval(t.peakX * 0.35, atticY, 2.1, 2.1, 18);
  const atticGlass = oval(t.peakX * 0.35, atticY, 1.55, 1.55, 16);

  const midCut = cutout([
    { pts: wallPts, tint: t.wall, step: 0.18 },
    { pts: wallShadow, tint: shade(t.wall, -0.2), line: 0, step: 0 },
    { pts: wallLight, tint: shade(t.wall, 0.25), line: 0, step: 0.14 },
    { pts: roofPts, tint: t.roof, step: 0.18 },
    { pts: roofShade, tint: shade(t.roof, -0.22), line: 0, step: 0.12 },
    { pts: roofTrim, tint: t.trim, step: 0.2 },
    { pts: doorFrame, tint: t.trim, step: 0 },
    { pts: win1Frame, tint: t.trim, step: 0 },
    { pts: atticRing, tint: t.trim, step: 0.2 },
    { pts: doorInner, tint: t.door, step: 0 },
    { pts: win1Glass, tint: PAL.sun, glow: 0.6, step: 0 },
    { pts: atticGlass, tint: PAL.sun, glow: 0.6, step: 0.18 },
    { pts: doorShade, tint: shade(t.door, -0.2), line: 0, step: 0.12 },
    { pts: oval(dx - doorSide * 1.1, 3.8, 0.36, 0.36, 12), tint: PAL.sun, line: 0.18, step: 0 },
    { pts: win1BarV, tint: t.trim, line: 0.15, step: 0.16 },
    { pts: win1BarH, tint: t.trim, line: 0.15, step: 0.16 },
  ], { line: 0.35, step: 0.2 });

  const boxX = wx + wLean * 4.5;
  const fBox = [[boxX - 2.6, 3.5], [boxX + 2.6, 3.5], [boxX + 3.0, 5.2], [boxX - 3.0, 5.2]];
  const fBoxShade = [[boxX + 0.4, 3.65], [boxX + 2.5, 3.65], [boxX + 2.85, 5.05], [boxX + 0.5, 5.05]];
  const stepPts = [[dx - 2.4, 0.35], [dx + 2.4, 0.35], [dx + 2.1, 1.1], [dx - 2.1, 1.1]];

  const frontCut = cutout([
    { pts: stepPts, tint: t.trim, step: 0 },
    ...flowerCluster(boxX, 5.0, PAL.coral, PAL.pink, PAL.cream),
    { pts: fBox, tint: t.box, step: 0.2 },
    { pts: fBoxShade, tint: shade(t.box, -0.22), line: 0, step: 0.12 },
  ], { line: 0.32, step: 0.2 });

  return groupOf([backCut, 0, 0, -1.1], [midCut, 0, 0, 0], [frontCut, 0, 0, 1.35]);
}

// Wobbly tall cartoon tower: ~14 wide, ~52 high, ~4.6 deep.
export function tower(kind = 0) {
  const k = wrapIdx(kind, 3);

  if (k === 0) {
    // Clock tower
    const spine = [[0, 0.35], [-0.5, 11], [0.55, 22], [-0.35, 33]];
    const shaft = ribbon(spine, [5.4, 4.3, 3.8, 3.6]);
    const shaftShade = [[1.2, 0.5], [5.2, 0.5], [4.0, 22], [3.1, 33], [1.1, 33], [1.8, 22]];
    const shaftLight = [[-5.1, 0.5], [-3.0, 0.5], [-2.7, 22], [-3.7, 33], [-3.9, 33], [-4.5, 22]];
    const basePlinth = [[-6.6, 0.35], [6.6, 0.35], [6.0, 3.6], [-6.0, 3.6]];
    const cornice = [[-6.4, 32.2], [6.4, 32.2], [5.4, 34.8], [-5.4, 34.8]];
    const belfry = [[-4.9, 34.5], [4.9, 34.5], [4.6, 43.2], [-4.6, 43.2]];
    const spire = [[-6.4, 42.5], [6.4, 42.5], [0.5, 51.6]];
    const spireShade = [[0.2, 42.6], [6.2, 42.6], [0.5, 51.3]];

    const midCut = cutout([
      { pts: shaft, tint: PAL.cream, step: 0.18 },
      { pts: shaftShade, tint: shade(PAL.cream, -0.18), line: 0, step: 0 },
      { pts: shaftLight, tint: shade(PAL.cream, 0.35), line: 0, step: 0.12 },
      { pts: basePlinth, tint: PAL.sky, step: 0 },
      { pts: belfry, tint: PAL.sky, step: 0.2 },
      { pts: archWindow(0, 0.5, 3.6, 6.2, 1.8, 12), tint: PAL.coral, step: 0 },
      { pts: archWindow(0, 13.5, 2.5, 5.2, 1.2, 12), tint: PAL.sun, glow: 0.6, step: 0 },
      { pts: archWindow(0, 22.8, 2.4, 4.8, 1.2, 12), tint: PAL.sun, glow: 0.6, step: 0 },
      { pts: cornice, tint: PAL.orange, step: 0 },
      { pts: spire, tint: PAL.blue, step: 0.2 },
      { pts: spireShade, tint: shade(PAL.blue, -0.24), line: 0, step: 0.12 },
      { pts: oval(0.5, 50.8, 0.85, 0.85, 14), tint: PAL.sun, step: 0.2 },
    ], { line: 0.35, step: 0.2 });

    const clockCut = cutout([
      { pts: oval(0, 38.6, 4.2, 4.2, 22), tint: PAL.orange, step: 0.2 },
      { pts: oval(0, 38.6, 3.3, 3.3, 20), tint: PAL.sun, glow: 0.6, step: 0.18 },
      { pts: [[0.3, 38.4], [-0.45, 38.4], [-0.35, 41.2], [0.25, 41.2]], tint: INK, line: 0, step: 0.12 },
      { pts: [[-0.2, 38.9], [-0.2, 38.2], [2.2, 39.2], [2.0, 39.8]], tint: INK, line: 0, step: 0.12 },
      { pts: oval(0, 38.6, 0.45, 0.45, 12), tint: PAL.coral, line: 0.16, step: 0.16 },
    ], { line: 0.32, step: 0.2 });

    return groupOf([midCut, 0, 0, -0.35], [clockCut, 0, 0, 1.1]);
  }

  if (k === 1) {
    // Striped lighthouse
    const spine = [[0, 0.35], [0.6, 12], [-0.5, 25], [0.3, 37.5]];
    const shaft = ribbon(spine, [5.8, 4.7, 3.9, 3.3]);
    const stripes = [
      quadStrip(-5.1, 5.5, 7.5, -4.4, 5.2, 13.5),
      quadStrip(-4.1, 4.6, 19.5, -3.7, 3.7, 25.2),
      quadStrip(-3.5, 3.5, 30.8, -3.0, 3.6, 35.8),
    ];
    const rockBase = [[-6.6, 0.35], [6.6, 0.35], [5.8, 3.8], [-5.8, 3.8]];
    const gallery = [[-6.5, 36.6], [6.5, 36.6], [5.8, 39.2], [-5.8, 39.2]];
    const lantern = [[-3.7, 39.0], [3.7, 39.0], [3.5, 45.8], [-3.5, 45.8]];
    const dome = [[-5.0, 45.2], [5.0, 45.2], [3.2, 48.6], [0.2, 51.6], [-3.0, 48.8]];

    const mainCut = cutout([
      { pts: shaft, tint: PAL.cream, step: 0.18 },
      { pts: stripes[0], tint: PAL.coral, line: 0.2, step: 0 },
      { pts: stripes[1], tint: PAL.coral, line: 0.2, step: 0 },
      { pts: stripes[2], tint: PAL.coral, line: 0.2, step: 0.18 },
      { pts: [[-5.1, 3.8], [-3.2, 3.8], [-2.5, 36.8], [-3.1, 36.8]], tint: shade(PAL.cream, 0.45), line: 0, step: 0.12 },
      { pts: rockBase, tint: PAL.blue, step: 0 },
      { pts: lantern, tint: PAL.sun, glow: 0.75, step: 0.18 },
      { pts: archWindow(0, 0.5, 3.0, 5.6, 1.5, 12), tint: PAL.orange, step: 0 },
      { pts: oval(-0.3, 16.5, 1.35, 1.35, 16), tint: PAL.blue, step: 0 },
      { pts: rect(-1.7, 39.1, 0.5, 6.4), tint: PAL.blue, line: 0.15, step: 0 },
      { pts: rect(1.2, 39.1, 0.5, 6.4), tint: PAL.blue, line: 0.15, step: 0 },
      { pts: gallery, tint: PAL.blue, step: 0 },
      { pts: dome, tint: PAL.coral, step: 0.2 },
      { pts: oval(-0.3, 16.5, 0.9, 0.9, 14), tint: PAL.sun, glow: 0.6, step: 0 },
      { pts: oval(0.2, 50.8, 0.85, 0.85, 14), tint: PAL.sun, step: 0.18 },
    ], { line: 0.35, step: 0.2 });

    return groupOf([mainCut, 0, 0, 0]);
  }

  // Water tower
  const legL = [[-6.5, 0.35], [-4.5, 0.35], [-3.2, 29.5], [-4.9, 29.5]];
  const legR = [[4.5, 0.35], [6.5, 0.35], [4.9, 29.5], [3.2, 29.5]];
  const legC = [[-0.9, 0.35], [0.9, 0.35], [0.8, 29.5], [-0.8, 29.5]];
  const cross1 = [[-5.6, 8.2], [5.6, 8.2], [5.5, 9.7], [-5.5, 9.7]];
  const cross2 = [[-5.0, 18.2], [5.0, 18.2], [4.9, 19.7], [-4.9, 19.7]];
  const diag1 = [[-5.2, 8.8], [-4.0, 8.8], [4.5, 18.8], [3.3, 18.8]];
  const diag2 = [[4.0, 8.8], [5.2, 8.8], [-3.3, 18.8], [-4.5, 18.8]];
  const diag3 = [[-4.5, 18.8], [-3.3, 18.8], [3.8, 28.5], [2.6, 28.5]];

  const frameCut = cutout([
    { pts: diag1, tint: PAL.orange, step: 0.18 },
    { pts: diag2, tint: PAL.orange, step: 0 },
    { pts: diag3, tint: PAL.orange, step: 0.18 },
    { pts: cross1, tint: PAL.blue, step: 0 },
    { pts: cross2, tint: PAL.blue, step: 0.18 },
    { pts: legC, tint: PAL.blue, step: 0 },
    { pts: legL, tint: PAL.blue, step: 0 },
    { pts: legR, tint: PAL.blue, step: 0.2 },
  ], { line: 0.32, step: 0.2 });

  const tankDeck = [[-6.6, 27.6], [6.6, 27.6], [6.6, 29.8], [-6.6, 29.8]];
  const tankBody = [[-6.1, 29.4], [6.1, 29.4], [6.4, 37.5], [5.6, 44.5], [-5.8, 44.5], [-6.5, 37.5]];
  const tankShade = [[1.8, 29.6], [5.9, 29.6], [6.2, 37.5], [5.4, 44.3], [1.6, 44.3]];
  const tankLight = [[-5.7, 29.7], [-3.6, 29.7], [-4.0, 37.5], [-3.5, 44.2], [-5.5, 44.2]];
  const band1 = [[-6.3, 33.2], [6.3, 33.2], [6.3, 34.4], [-6.3, 34.4]];
  const band2 = [[-6.1, 39.2], [6.1, 39.2], [6.0, 40.4], [-6.0, 40.4]];
  const roof = [[-6.6, 44.0], [6.6, 44.0], [-0.4, 51.6]];
  const roofShade = [[-0.2, 44.1], [6.3, 44.1], [-0.4, 51.2]];

  const tankCut = cutout([
    { pts: tankDeck, tint: PAL.orange, step: 0 },
    { pts: tankBody, tint: PAL.sky, step: 0.18 },
    { pts: tankShade, tint: shade(PAL.sky, -0.22), line: 0, step: 0 },
    { pts: tankLight, tint: shade(PAL.sky, 0.28), line: 0, step: 0.12 },
    { pts: band1, tint: PAL.sun, step: 0 },
    { pts: band2, tint: PAL.sun, step: 0.18 },
    { pts: oval(0, 36.8, 1.5, 1.5, 16), tint: PAL.blue, step: 0 },
    { pts: roof, tint: PAL.coral, step: 0.18 },
    { pts: roofShade, tint: shade(PAL.coral, -0.22), line: 0, step: 0.12 },
    { pts: oval(0, 36.8, 1.0, 1.0, 14), tint: PAL.sun, glow: 0.6, step: 0 },
    { pts: oval(-0.4, 51.0, 0.75, 0.75, 14), tint: PAL.sun, step: 0.18 },
  ], { line: 0.35, step: 0.2 });

  return groupOf([frameCut, 0, 0, -0.6], [tankCut, 0, 0, 0.75]);
}

// Corner cafe with striped awning and cup sign: ~26 wide, ~20 high, ~5.0 deep.
export function cafe() {
  const body = [[-12.6, 0.35], [12.6, 0.35], [12.2, 14.5], [-12.4, 14.8]];
  const bodyShade = [[7.5, 0.5], [12.4, 0.5], [12.0, 14.3], [7.2, 14.4]];
  const bodyLight = [[-12.4, 0.5], [-9.5, 0.5], [-9.3, 14.6], [-12.2, 14.6]];
  const roofTrim = [[-12.6, 13.6], [12.5, 13.4], [12.6, 15.6], [-12.6, 15.8]];

  const backCut = cutout([
    { pts: body, tint: PAL.cream, step: 0.18 },
    { pts: bodyShade, tint: shade(PAL.cream, -0.16), line: 0, step: 0 },
    { pts: bodyLight, tint: shade(PAL.cream, 0.35), line: 0, step: 0.12 },
    { pts: roofTrim, tint: PAL.mint, step: 0 },
    { pts: rect(-11.4, 0.45, 22.8, 2.2), tint: PAL.coral, step: 0.2 },
  ], { line: 0.35, step: 0.2 });

  const winL = roundRect(-10.8, 2.8, 8.8, 5.4, 0.8, 3);
  const winLGlass = roundRect(-10.2, 3.4, 7.6, 4.2, 0.6, 3);
  const winR = roundRect(4.4, 2.8, 6.4, 5.4, 0.8, 3);
  const winRGlass = roundRect(5.0, 3.4, 5.2, 4.2, 0.6, 3);
  const door = archWindow(1.1, 0.45, 4.2, 8.2, 1.9, 12);
  const doorGlass = archWindow(1.1, 3.6, 2.8, 4.2, 1.4, 12);

  const midCut = cutout([
    { pts: winL, tint: PAL.blue, step: 0 },
    { pts: winR, tint: PAL.blue, step: 0 },
    { pts: door, tint: PAL.mint, step: 0.2 },
    { pts: winLGlass, tint: PAL.sun, glow: 0.6, step: 0 },
    { pts: winRGlass, tint: PAL.sun, glow: 0.6, step: 0 },
    { pts: doorGlass, tint: PAL.sun, glow: 0.6, step: 0.18 },
    { pts: oval(2.5, 3.2, 0.3, 0.3, 12), tint: PAL.sun, line: 0.16, step: 0.16 },
  ], { line: 0.32, step: 0.2 });

  const awningBase = [[-12.2, 8.8], [12.0, 8.8], [10.6, 12.6], [-10.8, 12.6]];
  const awningValance = [[-12.2, 7.7], [12.0, 7.7], [12.0, 9.0], [-12.2, 9.0]];
  const stripeXs = [-9.8, -5.8, -1.8, 2.2, 6.2];
  const stripes = stripeXs.map((sx, i) => ({
    pts: [[sx - 1.1, 7.8], [sx + 1.1, 7.8], [sx + 0.9, 12.5], [sx - 0.9, 12.5]],
    tint: PAL.coral,
    line: 0.18,
    step: i < stripeXs.length - 1 ? 0 : 0.18,
  }));

  const signBack = [[-5.2, 14.6], [5.2, 14.6], [4.6, 19.6], [-4.6, 19.6]];
  const cupBody = [[-2.0, 15.8], [2.0, 15.8], [2.5, 18.4], [-2.5, 18.4]];
  const cupHandle = [[2.1, 16.0], [3.5, 16.1], [3.6, 18.2], [2.1, 18.3], [2.1, 17.6], [2.85, 17.6], [2.85, 16.6], [2.1, 16.6]];
  const saucer = [[-2.8, 15.0], [2.8, 15.0], [2.3, 15.9], [-2.3, 15.9]];
  const steam1 = ribbon([[-0.8, 18.4], [-1.3, 19.0], [-0.7, 19.6]], 0.25);
  const steam2 = ribbon([[0.8, 18.4], [0.4, 19.0], [1.0, 19.6]], 0.25);

  const frontCut = cutout([
    { pts: awningBase, tint: PAL.cream, step: 0 },
    { pts: signBack, tint: PAL.blue, step: 0.2 },
    { pts: awningValance, tint: PAL.cream, line: 0.22, step: 0 },
    { pts: cupHandle, tint: PAL.coral, line: 0.18, step: 0.18 },
    ...stripes,
    { pts: cupBody, tint: PAL.cream, line: 0.24, step: 0 },
    { pts: steam1, tint: PAL.cream, line: 0.18, step: 0 },
    { pts: steam2, tint: PAL.cream, line: 0.18, step: 0.18 },
    { pts: saucer, tint: PAL.sun, line: 0.22, step: 0.2 },
  ], { line: 0.34, step: 0.2 });

  return groupOf([backCut, 0, 0, -1.1], [midCut, 0, 0, 0], [frontCut, 0, 0, 1.35]);
}

// Curly lamp post with glowing head: ~7.4 wide, ~15 high, ~2.5 deep.
export function lampPost() {
  const base = [[-1.9, 0.35], [0.5, 0.35], [0.1, 2.7], [-1.5, 2.7]];
  const collar = [[-1.4, 2.4], [0.0, 2.4], [-0.2, 3.6], [-1.2, 3.6]];
  const poleSpine = [
    [-0.7, 3.2], [-0.4, 6.2], [-1.1, 9.2], [-0.8, 12.2],
    [0.2, 14.0], [1.4, 14.5], [2.2, 14.1], [2.4, 13.3], [2.1, 12.3],
  ];
  const pole = ribbon(poleSpine, [0.48, 0.42, 0.40, 0.38, 0.36, 0.35, 0.34, 0.34, 0.34]);
  const curlLeft = ribbon([[-1.0, 10.6], [-2.2, 11.4], [-2.7, 12.6], [-2.0, 13.4], [-1.2, 12.9]], 0.32);

  const lanternGlass = [[1.15, 9.8], [3.05, 9.8], [3.4, 12.1], [0.8, 12.1]];
  const lanternCap = [[0.45, 11.9], [3.75, 11.9], [2.1, 13.3]];
  const lanternBot = [[1.25, 9.1], [2.95, 9.1], [3.15, 9.9], [1.05, 9.9]];

  const postCut = cutout([
    { pts: curlLeft, tint: PAL.blue, step: 0.18 },
    { pts: pole, tint: PAL.blue, step: 0.2 },
    { pts: collar, tint: PAL.violet, step: 0 },
    { pts: base, tint: PAL.blue, step: 0.2 },
    { pts: [[-1.4, 0.5], [-0.8, 0.5], [-1.0, 2.5], [-1.3, 2.5]], tint: shade(PAL.blue, 0.3), line: 0, step: 0 },
    { pts: oval(-1.2, 12.8, 0.52, 0.52, 12), tint: PAL.sun, step: 0.2 },
  ], { line: 0.34, step: 0.2 });

  const headCut = cutout([
    { pts: lanternGlass, tint: PAL.sun, glow: 0.85, step: 0.2 },
    { pts: oval(2.1, 11.0, 0.75, 0.85, 14), tint: PAL.cream, glow: 0.95, line: 0, step: 0.14 },
    { pts: rect(1.92, 9.9, 0.36, 2.0), tint: PAL.blue, line: 0.15, step: 0.18 },
    { pts: lanternCap, tint: PAL.blue, step: 0 },
    { pts: lanternBot, tint: PAL.blue, step: 0.2 },
  ], { line: 0.3, step: 0.2 });

  return groupOf([postCut, -0.35, 0, -0.25], [headCut, -0.35, 0, 0.55]);
}

const BOOM_THEMES = [
  { outer: PAL.coral, inner: PAL.sun, core: PAL.cream, pole: PAL.blue },
  { outer: PAL.sun, inner: PAL.violet, core: PAL.pink, pole: PAL.mint },
  { outer: PAL.sky, inner: PAL.orange, core: PAL.cream, pole: PAL.coral },
  { outer: PAL.pink, inner: PAL.mint, core: PAL.sun, pole: PAL.violet },
];

// Comic burst sign on a pole: ~12.8 wide, ~15 high, ~2.6 deep.
export function signBoom(kind = 0) {
  const k = wrapIdx(kind, 4);
  const t = BOOM_THEMES[k];

  const baseFoot = [[-2.0, 0.35], [2.0, 0.35], [1.6, 1.3], [-1.6, 1.3]];
  const pole = [[-0.65, 1.0], [0.65, 1.0], [0.85, 7.6], [-0.45, 7.6]];
  const outerStar = burstPts(0, 8.8, 5.5, 2.9, 11, k + 1);
  const innerStar = burstPts(0, 8.8, 3.5, 1.8, 9, k + 5);
  const coreStar = starPts(0, 8.8, 1.5, 0.7, 6, 15);

  const backCut = cutout([
    { pts: pole, tint: t.pole, step: 0.18 },
    { pts: baseFoot, tint: t.pole, step: 0.18 },
    { pts: [[-0.45, 1.2], [-0.05, 1.2], [0.05, 5.8], [-0.35, 5.8]], tint: shade(t.pole, 0.3), line: 0, step: 0.12 },
  ], { line: 0.34, step: 0.2 });

  const signCut = cutout([
    { pts: outerStar, tint: t.outer, step: 0.22 },
    { pts: innerStar, tint: t.inner, glow: 0.35, step: 0.2 },
    { pts: coreStar, tint: t.core, glow: 0.5, line: 0.24, step: 0.18 },
  ], { line: 0.35, step: 0.22 });

  return groupOf([backCut, 0, 0, -0.35], [signCut, 0, 0, 0.5]);
}

// Fat cartoon rocket on a stand: ~14 wide, ~40 high, ~4.6 deep.
export function rocket() {
  const padBase = [[-6.6, 0.35], [6.6, 0.35], [5.8, 2.3], [-5.8, 2.3]];
  const armL = [[-5.6, 2.0], [-4.1, 2.0], [-2.5, 9.2], [-3.8, 9.2]];
  const armR = [[4.1, 2.0], [5.6, 2.0], [3.8, 9.2], [2.5, 9.2]];
  const smokeBack = puff(0, 3.6, 4.9, 2.6, 7, 0.11);

  const backCut = cutout([
    { pts: armL, tint: PAL.blue, step: 0 },
    { pts: armR, tint: PAL.blue, step: 0.18 },
    { pts: padBase, tint: PAL.orange, step: 0.18 },
    { pts: smokeBack, tint: PAL.cream, line: 0.28, step: 0.18 },
  ], { line: 0.34, step: 0.2 });

  const bodyPts = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14, y = 7.5 + t * 32.1;
    const rx = t < 0.4 ? 3.1 + Math.sin((t / 0.4) * Math.PI / 2) * 1.4 : 4.5 * Math.cos(((t - 0.4) / 0.6) * Math.PI / 2);
    bodyPts.push([rx, y]);
  }
  for (let i = 13; i >= 0; i--) {
    const t = i / 14, y = 7.5 + t * 32.1;
    const rx = t < 0.4 ? 3.1 + Math.sin((t / 0.4) * Math.PI / 2) * 1.4 : 4.5 * Math.cos(((t - 0.4) / 0.6) * Math.PI / 2);
    bodyPts.push([-rx, y]);
  }

  const finL = [[-6.5, 5.2], [-3.1, 7.6], [-3.4, 15.6], [-6.2, 10.5]];
  const finR = [[3.1, 7.6], [6.5, 5.2], [6.2, 10.5], [3.4, 15.6]];
  const nose = [[-3.7, 29.5], [3.7, 29.5], [2.2, 34.8], [0, 39.6], [-2.2, 34.8]];
  const bellyBand = [[-4.4, 16.5], [4.4, 16.5], [4.5, 19.2], [-4.5, 19.2]];
  const nozzle = [[-2.3, 5.8], [2.3, 5.8], [2.8, 7.7], [-2.8, 7.7]];
  const flame = [[-1.9, 3.2], [0, 1.8], [1.9, 3.2], [1.6, 5.9], [-1.6, 5.9]];
  const highlight = [[-3.8, 10.5], [-2.5, 10.5], [-2.8, 28.5], [-3.7, 28.5]];

  const midCut = cutout([
    { pts: flame, tint: PAL.orange, glow: 0.8, step: 0 },
    { pts: finL, tint: PAL.coral, step: 0 },
    { pts: finR, tint: PAL.coral, step: 0.18 },
    { pts: nozzle, tint: PAL.blue, step: 0.18 },
    { pts: bodyPts, tint: PAL.cream, step: 0.18 },
    { pts: highlight, tint: shade(PAL.cream, 0.45), line: 0, step: 0.12 },
    { pts: bellyBand, tint: PAL.sky, step: 0 },
    { pts: nose, tint: PAL.coral, step: 0.2 },
  ], { line: 0.35, step: 0.2 });

  const portCut = cutout([
    { pts: puff(-3.5, 2.5, 2.3, 1.35, 5, 0.1), tint: PAL.cream, line: 0.26, step: 0 },
    { pts: puff(3.5, 2.5, 2.3, 1.35, 5, 0.1), tint: PAL.cream, line: 0.26, step: 0 },
    { pts: oval(0, 23.6, 2.55, 2.55, 20), tint: PAL.blue, step: 0.2 },
    { pts: oval(0, 23.6, 1.8, 1.8, 18), tint: PAL.sky, glow: 0.6, step: 0.18 },
    { pts: oval(-0.55, 24.25, 0.55, 0.45, 12), tint: PAL.cream, glow: 0.5, line: 0, step: 0.12 },
  ], { line: 0.3, step: 0.2 });

  return groupOf([backCut, 0, 0, -0.95], [midCut, 0, 0, 0], [portCut, 0, 0, 1.05]);
}

const BALLOON_THEMES = [
  { main: PAL.coral, stripe: PAL.cream, band: PAL.sun, basket: PAL.orange, trim: PAL.mint },
  { main: PAL.sky, stripe: PAL.sun, band: PAL.violet, basket: PAL.coral, trim: PAL.cream },
  { main: PAL.violet, stripe: PAL.pink, band: PAL.mint, basket: PAL.sun, trim: PAL.blue },
];

function balloonRx(t) {
  if (t >= 0.56) return 12.65 * Math.cos(((t - 0.56) / 0.44) * (Math.PI / 2));
  return 2.9 + 9.75 * Math.sin((t / 0.56) * (Math.PI / 2));
}

// Hot air balloon with basket: ~26 wide, ~40 high, ~4.6 deep.
export function balloon(kind = 0) {
  const t = BALLOON_THEMES[wrapIdx(kind, 3)];

  const ropeL = [[-2.9, 6.2], [-2.1, 6.2], [-2.0, 14.0], [-2.9, 14.0]];
  const ropeR = [[2.1, 6.2], [2.9, 6.2], [2.9, 14.0], [2.0, 14.0]];
  const flame = [[-1.3, 9.8], [1.3, 9.8], [1.6, 12.6], [0, 14.4], [-1.6, 12.6]];

  const backCut = cutout([
    { pts: ropeL, tint: PAL.cream, step: 0 },
    { pts: ropeR, tint: PAL.cream, step: 0.18 },
    { pts: flame, tint: PAL.orange, glow: 0.85, step: 0.18 },
    { pts: oval(0, 11.4, 0.75, 1.1, 14), tint: PAL.sun, glow: 0.9, line: 0, step: 0.14 },
  ], { line: 0.3, step: 0.2 });

  const envPts = [];
  for (let i = 0; i <= 18; i++) {
    const f = i / 18, y = 13.5 + f * 26.15;
    envPts.push([balloonRx(f), y]);
  }
  for (let i = 17; i >= 1; i--) {
    const f = i / 18, y = 13.5 + f * 26.15;
    envPts.push([-balloonRx(f), y]);
  }
  envPts.push([-balloonRx(0), 13.5]);

  const stripePoly = (f0, f1) => {
    const rSide = [], lSide = [];
    for (let i = 1; i <= 16; i++) {
      const u = (i / 17) * 0.96, rx = balloonRx(u), y = 13.5 + u * 26.15;
      rSide.push([rx * f1, y]);
      lSide.push([rx * f0, y]);
    }
    return [...rSide, ...lSide.reverse()];
  };

  const rxBot = balloonRx(0.48), rxMid = balloonRx(0.56), rxTop = balloonRx(0.60);
  const eqBand = [[-rxBot, 26.05], [rxBot, 26.05], [rxMid, 28.14], [rxTop, 29.19], [-rxTop, 29.19], [-rxMid, 28.14]];
  const throatCollar = [[-3.1, 13.2], [3.1, 13.2], [4.3, 15.0], [-4.3, 15.0]];
  const crownCap = [[-3.2, 38.2], [3.2, 38.2], [1.6, 39.3], [0, 39.6], [-1.6, 39.3]];

  const envCut = cutout([
    { pts: envPts, tint: t.main, step: 0.18 },
    { pts: stripePoly(-0.68, -0.36), tint: t.stripe, line: 0.2, step: 0 },
    { pts: stripePoly(-0.17, 0.17), tint: t.stripe, line: 0.2, step: 0 },
    { pts: stripePoly(0.36, 0.68), tint: t.stripe, line: 0.2, step: 0.16 },
    { pts: stripePoly(-0.92, -0.76), tint: shade(t.main, 0.3), line: 0, step: 0.12 },
    { pts: eqBand, tint: t.band, line: 0.24, step: 0 },
    { pts: throatCollar, tint: t.trim, line: 0.24, step: 0 },
    { pts: crownCap, tint: t.band, line: 0.22, step: 0.18 },
  ], { line: 0.35, step: 0.2 });

  const basketBody = [[-3.2, 0.35], [3.2, 0.35], [3.8, 6.0], [-3.8, 6.0]];
  const basketRim = [[-4.2, 5.4], [4.2, 5.4], [4.2, 6.7], [-4.2, 6.7]];
  const basketBand = [[-3.5, 2.5], [3.5, 2.5], [3.6, 3.8], [-3.6, 3.8]];
  const bagL = oval(-4.1, 3.6, 0.9, 1.2, 14);
  const bagR = oval(4.1, 3.6, 0.9, 1.2, 14);

  const basketCut = cutout([
    { pts: bagL, tint: t.trim, step: 0 },
    { pts: bagR, tint: t.trim, step: 0.18 },
    { pts: basketBody, tint: t.basket, step: 0.18 },
    { pts: basketBand, tint: t.band, line: 0.18, step: 0.16 },
    { pts: basketRim, tint: t.trim, step: 0.18 },
  ], { line: 0.34, step: 0.2 });

  return groupOf([backCut, 0, 0, -0.75], [envCut, 0, 0, 0], [basketCut, 0, 0, 1.0]);
}

// Big cartoon road arch with bunting and two stars: ~44 wide, ~28 high, ~5.0 deep.
// Clear opening: ~28.3 wide, ~16.15 to ~20.35 high.
export function arch() {
  const archPts = [[-21.65, 0.35], [-14.5, 0.35], [-14.5, 16.5]];
  for (let i = 1; i <= 14; i++) {
    const a = Math.PI - (i / 14) * Math.PI;
    archPts.push([Math.cos(a) * 14.5, 16.5 + Math.sin(a) * 4.2]);
  }
  archPts.push([14.5, 0.35], [21.65, 0.35], [21.0, 17.5]);
  for (let i = 1; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    archPts.push([Math.cos(a) * 21.0, 17.5 + Math.sin(a) * 8.6]);
  }

  const footL = [[-21.8, 0.35], [-14.3, 0.35], [-14.3, 3.8], [-21.8, 3.8]];
  const footR = [[14.3, 0.35], [21.8, 0.35], [21.8, 3.8], [14.3, 3.8]];
  const bandL1 = [[-21.3, 7.2], [-14.7, 7.2], [-14.7, 9.2], [-21.3, 9.2]];
  const bandL2 = [[-21.1, 12.2], [-14.7, 12.2], [-14.7, 14.2], [-21.1, 14.2]];
  const bandR1 = [[14.7, 7.2], [21.3, 7.2], [21.3, 9.2], [14.7, 9.2]];
  const bandR2 = [[14.7, 12.2], [21.1, 12.2], [21.1, 14.2], [14.7, 14.2]];
  const crest = [[-7.2, 23.8], [7.2, 23.8], [5.4, 26.8], [-5.4, 26.8]];

  const mainCut = cutout([
    { pts: archPts, tint: PAL.sky, step: 0.2 },
    { pts: footL, tint: PAL.blue, step: 0 },
    { pts: footR, tint: PAL.blue, step: 0 },
    { pts: bandL1, tint: PAL.cream, line: 0.2, step: 0 },
    { pts: bandL2, tint: PAL.cream, line: 0.2, step: 0 },
    { pts: bandR1, tint: PAL.cream, line: 0.2, step: 0 },
    { pts: bandR2, tint: PAL.cream, line: 0.2, step: 0 },
    { pts: crest, tint: PAL.coral, step: 0.2 },
  ], { line: 0.35, step: 0.2 });

  const flagColors = [PAL.coral, PAL.sun, PAL.mint, PAL.pink, PAL.violet, PAL.orange, PAL.coral, PAL.sun, PAL.mint];
  const flags = [];
  const ropePts = [];
  for (let i = 0; i <= 9; i++) {
    const u = i / 9, x = -13.5 + u * 27.0;
    const y = 21.8 - 1.5 * Math.sin(u * Math.PI);
    ropePts.push([x, y]);
    if (i < 9) {
      const u2 = (i + 1) / 9, x2 = -13.5 + u2 * 27.0;
      const y2 = 21.8 - 1.5 * Math.sin(u2 * Math.PI);
      flags.push({
        pts: [[x + 0.22, y], [x2 - 0.22, y2], [(x + x2) / 2, (y + y2) / 2 - 2.3]],
        tint: flagColors[i],
        line: 0.18,
        step: i < 8 ? 0 : 0.18,
      });
    }
  }

  const buntingCut = cutout([
    ...flags,
    { pts: ribbon(ropePts, 0.24), tint: PAL.cream, line: 0.2, step: 0.18 },
  ], { line: 0.28, step: 0.18 });

  const starL = starPts(-16.2, 23.8, 3.8, 1.85, 5, 90);
  const starLCore = starPts(-16.2, 23.8, 2.0, 0.95, 5, 90);
  const starR = starPts(16.2, 23.8, 3.8, 1.85, 5, 90);
  const starRCore = starPts(16.2, 23.8, 2.0, 0.95, 5, 90);

  const starsCut = cutout([
    { pts: starL, tint: PAL.sun, glow: 0.4, step: 0 },
    { pts: starR, tint: PAL.sun, glow: 0.4, step: 0.18 },
    { pts: starLCore, tint: PAL.cream, glow: 0.5, line: 0, step: 0 },
    { pts: starRCore, tint: PAL.cream, glow: 0.5, line: 0, step: 0.14 },
  ], { line: 0.34, step: 0.2 });

  return groupOf([mainCut, 0, 0, -0.3], [buntingCut, 0, 0, 0.65], [starsCut, 0, 0, 1.1]);
}
