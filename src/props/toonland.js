// 2.5D pop-up toonland props built purely from cutout() layers.
import * as THREE from 'three/webgpu';
import { cutout, oval, puff, rect, INK } from './cutout.js';

const SKY = '#4cc9f0';
const CORAL = '#ff5d5d';
const SUN = '#ffd23f';
const MINT = '#3ddc97';
const VIOLET = '#8b5cf6';
const CREAM = '#fff4dc';
const ORANGE = '#ff9f1c';
const PINK = '#ff8fc7';
const DEEP = '#3a4de0';
const LEAF = '#57b846';

const BARK = '#8c4f2b';
const BARK_SHADE = '#63351b';
const BARK_LIGHT = '#b86d3e';
const WHITE = '#ffffff';

function mixColor(hexA, hexB, t) {
  return '#' + new THREE.Color(hexA).lerp(new THREE.Color(hexB), t).getHexString();
}

function placed(node, x = 0, y = 0, z = 0) {
  node.position.set(x, y, z);
  // What lies a little in front does so on both sides, by being thicker: from behind one sees the same picture.
  if (z && Math.abs(z) < 1.3) { const deep = new THREE.Box3().setFromObject(node).getSize(new THREE.Vector3()).z / 2; node.position.z = 0; node.scale.z = Math.max(0.12, deep + z) / deep; }
  return node;
}

function bandArc(cx, cy, rx, ry, thick, from, to, n = 14) {
  return [
    ...oval(cx, cy, rx, ry, n, from, to),
    ...oval(cx, cy, Math.max(0.1, rx - thick), Math.max(0.1, ry - thick), n, to, from),
  ];
}

function cloudOutline(circles, bottomY) {
  const pts = [];
  for (let i = 0; i < circles.length; i++) {
    const [x1, y1, r1] = circles[i];
    let startA;
    if (i === 0) {
      startA = Math.asin(Math.max(-1, Math.min(1, (bottomY - y1) / r1)));
    } else {
      const [xp, yp, rp] = circles[i - 1];
      const d = Math.hypot(x1 - xp, y1 - yp) || 1;
      const ad = Math.atan2(yp - y1, xp - x1);
      const cd = Math.max(-1, Math.min(1, (r1 * r1 + d * d - rp * rp) / (2 * r1 * d)));
      const da = Math.acos(cd);
      const a1 = ad + da;
      const a2 = ad - da;
      startA = y1 + Math.sin(a1) * r1 >= y1 + Math.sin(a2) * r1 ? a1 : a2;
    }

    let endA;
    if (i === circles.length - 1) {
      endA = Math.PI - Math.asin(Math.max(-1, Math.min(1, (bottomY - y1) / r1)));
    } else {
      const [xn, yn, rn] = circles[i + 1];
      const d = Math.hypot(xn - x1, yn - y1) || 1;
      const ad = Math.atan2(yn - y1, xn - x1);
      const cd = Math.max(-1, Math.min(1, (r1 * r1 + d * d - rn * rn) / (2 * r1 * d)));
      const da = Math.acos(cd);
      const a1 = ad + da;
      const a2 = ad - da;
      endA = y1 + Math.sin(a1) * r1 >= y1 + Math.sin(a2) * r1 ? a1 : a2;
    }

    while (endA <= startA) endA += Math.PI * 2;
    const steps = 6;
    const j0 = i === 0 ? 0 : 1;
    for (let j = j0; j <= steps; j++) {
      const a = startA + ((endA - startA) * j) / steps;
      pts.push([x1 + Math.cos(a) * r1, y1 + Math.sin(a) * r1]);
    }
  }
  return pts;
}

function starPoly(cx, cy, outerR, innerR, points, rotDeg = 90) {
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (rotDeg * Math.PI) / 180 + (i / (points * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

function faceLayers({
  cx = 0,
  eyeSpread,
  eyeY,
  eyeR,
  eyeWhite = false,
  cheekSpread,
  cheekY,
  cheekRx,
  cheekRy = cheekRx,
  cheekTint = PINK,
  smileY,
  smileRx,
  smileRy,
  smileThick = 0.28,
  sleepy = false,
  openGrin = false,
  tongueTint = CORAL,
}) {
  const layers = [];
  if (cheekSpread > 0) {
    layers.push(
      { pts: oval(cx - cheekSpread, cheekY, cheekRx, cheekRy, 14), tint: cheekTint, line: 0, step: 0.08 },
      { pts: oval(cx + cheekSpread, cheekY, cheekRx, cheekRy, 14), tint: cheekTint, line: 0, step: 0.16 },
    );
  }
  if (sleepy) {
    layers.push(
      { pts: bandArc(cx - eyeSpread, eyeY, eyeR, eyeR * 0.65, smileThick, 195, 345, 12), tint: INK, line: 0, step: 0.08 },
      { pts: bandArc(cx + eyeSpread, eyeY, eyeR, eyeR * 0.65, smileThick, 195, 345, 12), tint: INK, line: 0, step: 0.14 },
    );
  } else if (eyeWhite) {
    const wr = eyeR * 1.25;
    const pr = eyeR * 0.78;
    const cr = eyeR * 0.3;
    layers.push(
      { pts: oval(cx - eyeSpread, eyeY, wr, wr * 1.08, 14), tint: CREAM, line: 0.12, step: 0.06 },
      { pts: oval(cx + eyeSpread, eyeY, wr, wr * 1.08, 14), tint: CREAM, line: 0.12, step: 0.14 },
      { pts: oval(cx - eyeSpread + eyeR * 0.12, eyeY - eyeR * 0.06, pr, pr * 1.05, 14), tint: INK, line: 0, step: 0.06 },
      { pts: oval(cx + eyeSpread - eyeR * 0.12, eyeY - eyeR * 0.06, pr, pr * 1.05, 14), tint: INK, line: 0, step: 0.12 },
      { pts: oval(cx - eyeSpread - eyeR * 0.14, eyeY + eyeR * 0.28, cr, cr, 12), tint: WHITE, line: 0, step: 0.04 },
      { pts: oval(cx + eyeSpread - eyeR * 0.22, eyeY + eyeR * 0.28, cr, cr, 12), tint: WHITE, line: 0, step: 0.1 },
    );
  } else {
    const cr = eyeR * 0.34;
    layers.push(
      { pts: oval(cx - eyeSpread, eyeY, eyeR, eyeR, 14), tint: INK, line: 0, step: 0.06 },
      { pts: oval(cx + eyeSpread, eyeY, eyeR, eyeR, 14), tint: INK, line: 0, step: 0.12 },
      { pts: oval(cx - eyeSpread - eyeR * 0.28, eyeY + eyeR * 0.32, cr, cr, 12), tint: WHITE, line: 0, step: 0.04 },
      { pts: oval(cx + eyeSpread - eyeR * 0.28, eyeY + eyeR * 0.32, cr, cr, 12), tint: WHITE, line: 0, step: 0.1 },
    );
  }
  if (openGrin) {
    layers.push(
      { pts: oval(cx, smileY, smileRx, smileRy, 16, 180, 360), tint: INK, line: 0, step: 0.14 },
      { pts: oval(cx, smileY - smileRy * 0.52, smileRx * 0.52, smileRy * 0.42, 12, 185, 355), tint: tongueTint, line: 0, step: 0.12 },
    );
  } else {
    layers.push({
      pts: bandArc(cx, smileY, smileRx, smileRy, smileThick, 198, 342, 14),
      tint: INK,
      line: 0,
      step: 0.14,
    });
  }
  return layers;
}

// 14 wide (10.4 for poplar kind 4), 24 high, 2.4 deep.
export function tree(kind = 0) {
  const k = ((Math.round(kind) % 5) + 5) % 5;
  const line = 0.35;
  const g = new THREE.Group();

  const trunkPts = [
    [-1.45, line],
    [1.45, line],
    [0.95, 2.0],
    [0.85, 13.5],
    [-0.85, 13.5],
    [-0.95, 2.0],
  ];
  const trunkShade = [
    [0.15, line],
    [1.45, line],
    [0.95, 2.0],
    [0.85, 13.5],
    [0.18, 13.5],
    [0.2, 2.0],
  ];
  const trunkLight = [
    [-0.75, 2.2],
    [-0.3, 2.2],
    [-0.28, 12.8],
    [-0.7, 12.8],
  ];

  const mainLayers = [
    { pts: trunkPts, tint: BARK, step: 0.18 },
    { pts: trunkShade, tint: BARK_SHADE, line: 0, step: 0.14 },
    { pts: trunkLight, tint: BARK_LIGHT, line: 0, step: 0.3 },
  ];

  if (k === 3) {
    const shade = DEEP;
    const light = mixColor(SKY, WHITE, 0.45);
    const tiers = [
      { y0: 6.4, y1: 14.2, hw: 6.65 },
      { y0: 11.4, y1: 19.0, hw: 5.25 },
      { y0: 16.0, y1: 23.65, hw: 3.65 },
    ];
    for (const t of tiers) {
      const midY = t.y0 - 0.3;
      const triPts = [[-t.hw, t.y0], [0, midY], [t.hw, t.y0], [0, t.y1]];
      const shadePts = [[0, midY], [t.hw, t.y0], [0, t.y1]];
      const lightPts = [[-t.hw * 0.72, t.y0 + 0.55], [-t.hw * 0.36, t.y0 + 0.35], [0, t.y1 - 0.6]];
      mainLayers.push(
        { pts: triPts, tint: SKY, step: 0.18 },
        { pts: shadePts, tint: shade, line: 0, step: 0.14 },
        { pts: lightPts, tint: light, line: 0, step: 0.24 },
      );
    }
    g.add(placed(cutout(mainLayers, { line }), 0, 0, -0.35));
    const frontTuft = cutout(
      [
        { pts: cloudOutline([[1.6, 1.5, 1.15], [0, 1.85, 1.3], [-1.6, 1.5, 1.15]], line), tint: LEAF, step: 0.16 },
        { pts: oval(0.8, 1.05, 1.4, 0.65, 12), tint: '#3f9a3a', line: 0, step: 0.12 },
        { pts: oval(-0.75, 2.05, 0.9, 0.5, 12), tint: '#8be060', line: 0, step: 0.12 },
      ],
      { line: 0.3 },
    );
    g.add(placed(frontTuft, 0, 0, 0.75));
    return g;
  }

  const palettes = [
    { main: LEAF, shade: '#3f9a3a', light: '#8be060', rx: 6.65, ry: 7.0, cy: 16.65, bumps: 8, deep: 0.11 },
    { main: PINK, shade: '#d95b9c', light: '#ffc4e2', rx: 6.65, ry: 6.9, cy: 16.75, bumps: 9, deep: 0.12 },
    { main: ORANGE, shade: '#cc6c08', light: SUN, rx: 6.65, ry: 7.0, cy: 16.65, bumps: 7, deep: 0.12 },
    null,
    { main: MINT, shade: '#229e68', light: '#8ef2c6', rx: 4.85, ry: 9.25, cy: 14.4, bumps: 8, deep: 0.08 },
  ];
  const p = palettes[k];
  mainLayers.push(
    { pts: puff(0, p.cy, p.rx, p.ry, p.bumps, p.deep), tint: p.main, step: 0.2 },
    { pts: oval(p.rx * 0.24, p.cy - p.ry * 0.22, p.rx * 0.56, p.ry * 0.54, 18), tint: p.shade, line: 0, step: 0.14 },
    { pts: oval(-p.rx * 0.26, p.cy + p.ry * 0.26, p.rx * 0.42, p.ry * 0.36, 16), tint: p.light, line: 0, step: 0.14 },
    { pts: oval(-p.rx * 0.42, p.cy + p.ry * 0.44, p.rx * 0.15, p.ry * 0.14, 12), tint: CREAM, line: 0, step: 0.16 },
  );
  g.add(placed(cutout(mainLayers, { line }), 0, 0, -0.4));

  const frontPuff = cutout(
    [
      { pts: puff(p.rx * 0.22, p.cy - p.ry * 0.16, p.rx * 0.42, p.ry * 0.38, 6, 0.09), tint: p.main, step: 0.16 },
      { pts: oval(p.rx * 0.32, p.cy - p.ry * 0.26, p.rx * 0.22, p.ry * 0.18, 12), tint: p.shade, line: 0, step: 0.12 },
      { pts: oval(p.rx * 0.1, p.cy - p.ry * 0.04, p.rx * 0.16, p.ry * 0.14, 12), tint: p.light, line: 0, step: 0.12 },
    ],
    { line: 0.28 },
  );
  g.add(placed(frontPuff, 0, 0, 0.75));
  return g;
}

// 12 wide, 6 high, 2.5 deep.
export function bush(kind = 0) {
  const k = ((Math.round(kind) % 3) + 3) % 3;
  const line = 0.35;
  const g = new THREE.Group();

  const bodyTint = k === 1 ? MINT : LEAF;
  const shadeTint = k === 1 ? '#229e68' : '#3f9a3a';
  const lightTint = k === 1 ? '#8ef2c6' : '#8be060';

  const backOutline = cloudOutline(
    [
      [3.75, 2.25, 1.9],
      [1.9, 3.3, 2.0],
      [0, 3.45, 2.2],
      [-1.9, 3.3, 2.0],
      [-3.75, 2.25, 1.9],
    ],
    line,
  );
  const backLayers = [
    { pts: backOutline, tint: bodyTint, step: 0.2 },
    { pts: oval(1.6, 1.7, 3.1, 1.35, 16), tint: shadeTint, line: 0, step: 0.14 },
    { pts: oval(-1.6, 3.9, 2.1, 1.05, 14), tint: lightTint, line: 0, step: 0.16 },
  ];
  g.add(placed(cutout(backLayers, { line }), 0, 0, -0.4));

  const frontOutline = cloudOutline(
    [
      [2.25, 1.65, 1.35],
      [0, 2.1, 1.65],
      [-2.25, 1.65, 1.35],
    ],
    line,
  );
  const frontLayers = [
    { pts: frontOutline, tint: bodyTint, step: 0.18 },
    { pts: oval(1.0, 1.2, 1.8, 0.85, 14), tint: shadeTint, line: 0, step: 0.14 },
    { pts: oval(-1.0, 2.45, 1.15, 0.65, 12), tint: lightTint, line: 0, step: 0.16 },
  ];

  if (k === 0) {
    const berries = [
      [-3.5, 2.6],
      [-1.2, 4.1],
      [1.1, 2.3],
      [3.3, 2.8],
      [0.1, 1.6],
    ];
    for (const [bx, by] of berries) {
      frontLayers.push(
        { pts: oval(bx, by, 0.44, 0.44, 12), tint: CORAL, line: 0.14, step: 0.06 },
        { pts: oval(bx - 0.14, by + 0.14, 0.14, 0.14, 12), tint: CREAM, line: 0, step: 0.08 },
      );
    }
  } else if (k === 1) {
    const blooms = [
      { x: -2.9, y: 2.8, tint: PINK },
      { x: 0.2, y: 4.15, tint: SUN },
      { x: 2.8, y: 2.6, tint: PINK },
    ];
    for (const b of blooms) {
      frontLayers.push(
        { pts: puff(b.x, b.y, 0.72, 0.72, 5, 0.2), tint: b.tint, line: 0.14, step: 0.08 },
        { pts: oval(b.x, b.y, 0.28, 0.28, 12), tint: CREAM, line: 0.08, step: 0.1 },
      );
    }
  } else {
    const berries = [
      [-3.2, 2.5, VIOLET],
      [-1.1, 4.0, CREAM],
      [0.9, 2.1, VIOLET],
      [3.0, 2.7, VIOLET],
      [1.6, 3.8, CREAM],
    ];
    for (const [bx, by, tint] of berries) {
      frontLayers.push(
        { pts: oval(bx, by, 0.42, 0.42, 12), tint, line: 0.14, step: 0.06 },
        { pts: oval(bx - 0.12, by + 0.12, 0.13, 0.13, 12), tint: WHITE, line: 0, step: 0.08 },
      );
    }
  }

  g.add(placed(cutout(frontLayers, { line: 0.3 }), 0, 0, 0.65));
  return g;
}

// 9 wide, 16 high, 1.8 deep.
export function flower(kind = 0) {
  const k = ((Math.round(kind) % 4) + 4) % 4;
  const line = 0.32;
  const g = new THREE.Group();

  const stemPts = [
    [-0.52, line],
    [0.52, line],
    [0.72, 4.2],
    [0.64, 7.8],
    [0.45, 11.6],
    [-0.45, 11.6],
    [-0.22, 7.8],
    [-0.18, 4.2],
  ];
  const leftLeaf = [
    [-0.1, 3.4],
    [-1.4, 5.4],
    [-3.1, 6.2],
    [-4.15, 5.6],
    [-3.2, 4.0],
    [-1.5, 3.1],
  ];
  const rightLeaf = [
    [0.55, 4.4],
    [1.8, 4.2],
    [3.35, 5.0],
    [4.18, 6.6],
    [2.85, 7.1],
    [1.35, 6.1],
  ];
  const stemCutout = cutout(
    [
      { pts: leftLeaf, tint: LEAF, step: 0.12 },
      { pts: [[-0.4, 3.6], [-1.7, 5.2], [-3.7, 5.45], [-2.5, 5.95], [-1.1, 5.0]], tint: '#8be060', line: 0, step: 0.14 },
      { pts: rightLeaf, tint: LEAF, step: 0.12 },
      { pts: [[0.8, 4.7], [2.2, 4.6], [3.7, 6.2], [2.7, 5.3], [1.4, 4.9]], tint: '#3f9a3a', line: 0, step: 0.16 },
      { pts: stemPts, tint: LEAF, step: 0.14 },
      { pts: [[0.05, line], [0.52, line], [0.72, 4.2], [0.64, 7.8], [0.45, 11.6], [0.05, 11.6]], tint: '#3f9a3a', line: 0, step: 0.14 },
    ],
    { line },
  );
  g.add(placed(stemCutout, 0, 0, -0.35));

  const petalPalettes = [
    { main: PINK, shade: '#d95b9c', light: '#ffc4e2', cheek: CORAL },
    { main: CORAL, shade: '#cc3535', light: '#ff9b9b', cheek: PINK },
    { main: VIOLET, shade: '#5f35bd', light: '#b99bff', cheek: PINK },
    { main: SKY, shade: '#2696bd', light: '#9be7ff', cheek: PINK },
  ];
  const pal = petalPalettes[k];
  const headY = 11.5;
  const petalPts = Array.from({ length: 49 }, (_, i) => {
    const a = (i / 49) * Math.PI * 2;
    const r = 3.22 - 0.96 * Math.sin(7 * a);
    return [Math.cos(a) * r, headY + Math.sin(a) * r];
  });
  const petalShade = Array.from({ length: 49 }, (_, i) => {
    const a = (i / 49) * Math.PI * 2;
    const r = 2.9 - 0.78 * Math.sin(7 * a);
    return [0.22 + Math.cos(a) * r, headY - 0.24 + Math.sin(a) * r];
  });

  const headLayers = [
    { pts: petalPts, tint: pal.main, step: 0.14 },
    { pts: petalShade, tint: pal.shade, line: 0, step: 0.14 },
    { pts: oval(-1.6, headY + 2.2, 1.0, 0.75, 12), tint: pal.light, line: 0, step: 0.18 },
    { pts: oval(0, headY, 2.25, 2.25, 22), tint: SUN, line: 0.24, step: 0.14 },
    { pts: bandArc(0, headY, 2.15, 2.15, 0.45, -75, 25, 12), tint: ORANGE, line: 0, step: 0.12 },
    { pts: bandArc(0, headY, 1.9, 1.9, 0.35, 105, 175, 12), tint: CREAM, line: 0, step: 0.14 },
    ...faceLayers({
      cx: 0,
      eyeSpread: 0.78,
      eyeY: headY + 0.38,
      eyeR: 0.34,
      eyeWhite: true,
      cheekSpread: 1.25,
      cheekY: headY - 0.36,
      cheekRx: 0.42,
      cheekRy: 0.28,
      cheekTint: pal.cheek,
      smileY: headY - 0.38,
      smileRx: 0.9,
      smileRy: 0.68,
      smileThick: 0.22,
    }),
  ];

  g.add(placed(cutout(headLayers, { line }), 0, 0, 0.4));
  return g;
}

// 10 wide, 11 high, 2.2 deep.
export function mushroom() {
  const line = 0.35;
  const g = new THREE.Group();

  const stalkPts = [
    [-2.0, line],
    [2.0, line],
    [2.45, 1.8],
    [2.3, 4.2],
    [1.95, 6.8],
    [-1.95, 6.8],
    [-2.3, 4.2],
    [-2.45, 1.8],
  ];
  const stalkShade = [
    [0.5, line],
    [2.0, line],
    [2.45, 1.8],
    [2.3, 4.2],
    [1.95, 6.8],
    [0.85, 6.8],
    [1.05, 4.0],
    [0.95, 1.8],
  ];
  const stalkLight = [
    [-1.85, 1.5],
    [-1.1, 1.5],
    [-1.15, 5.2],
    [-1.75, 5.2],
  ];
  const stalkLayers = [
    { pts: stalkPts, tint: CREAM, step: 0.16 },
    { pts: stalkShade, tint: '#dfc9a1', line: 0, step: 0.12 },
    { pts: stalkLight, tint: WHITE, line: 0, step: 0.16 },
    ...faceLayers({
      cx: 0,
      eyeSpread: 0.95,
      eyeY: 3.7,
      eyeR: 0.52,
      cheekSpread: 1.55,
      cheekY: 2.85,
      cheekRx: 0.46,
      cheekRy: 0.3,
      cheekTint: PINK,
      smileY: 2.95,
      smileRx: 0.6,
      smileRy: 0.42,
      smileThick: 0.2,
      sleepy: true,
    }),
  ];
  g.add(placed(cutout(stalkLayers, { line }), 0, 0, -0.35));

  const capPts = [
    ...oval(0, 5.8, 4.65, 4.85, 20, 0, 180),
    [-2.5, 5.3],
    [0, 5.1],
    [2.5, 5.3],
  ];
  const capShade = [
    ...oval(0, 5.8, 4.65, 4.85, 12, -5, 65),
    [0.9, 8.8],
    [1.6, 6.8],
    [2.5, 5.3],
  ];
  const capLayers = [
    { pts: capPts, tint: CORAL, step: 0.18 },
    { pts: capShade, tint: '#c93232', line: 0, step: 0.14 },
    { pts: bandArc(-0.35, 6.2, 3.85, 3.9, 0.72, 110, 165, 12), tint: '#ff8c8c', line: 0, step: 0.16 },
    { pts: oval(-2.45, 7.6, 0.85, 0.72, 14), tint: CREAM, line: 0, step: 0.08 },
    { pts: oval(-0.1, 9.25, 0.95, 0.72, 14), tint: CREAM, line: 0, step: 0.08 },
    { pts: oval(2.25, 7.9, 0.78, 0.68, 14), tint: CREAM, line: 0, step: 0.08 },
    { pts: oval(-0.9, 6.8, 0.56, 0.48, 12), tint: CREAM, line: 0, step: 0.08 },
    { pts: oval(3.35, 6.5, 0.48, 0.45, 12), tint: CREAM, line: 0, step: 0.12 },
  ];
  g.add(placed(cutout(capLayers, { line }), 0, 0, 0.45));
  return g;
}

// `wide` wide (default 160), `high` high (default 46), 3.4 deep.
export function hill(wide = 160, high = 46, tint = '#57b846', shade = '#3f9a3a') {
  const line = Math.max(0.5, Math.min(1.4, wide * 0.007));
  const rimTint = mixColor(tint, CREAM, 0.36);
  const deepShade = mixColor(shade, INK, 0.22);
  const g = new THREE.Group();

  const hw = wide / 2 - line;
  const maxH = high - line;
  const n = 36;
  const topPts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = -hw + t * hw * 2;
    const env = Math.sin(Math.PI * t);
    const wave = 0.72 + 0.28 * Math.sin(Math.PI * 2.4 * t + 0.35);
    const y = line + maxH * env * wave;
    topPts.push([x, y]);
  }
  // Normalize peak so height reaches `high` exactly.
  const peak = Math.max(...topPts.map((p) => p[1] - line)) || 1;
  for (const p of topPts) p[1] = line + ((p[1] - line) / peak) * maxH;

  const hillPts = [...topPts, [hw, line], [-hw, line]];
  const rimThick = maxH * 0.12;
  const rimTop = topPts.slice(2, n - 1);
  const rimInner = [];
  for (let i = n - 2; i >= 2; i--) {
    const [x, y] = topPts[i];
    rimInner.push([x, Math.max(line, y - rimThick * Math.sin((Math.PI * i) / n))]);
  }
  const rimPts = [...rimTop, ...rimInner];

  const backCutout = cutout(
    [
      { pts: hillPts, tint, step: 0.35 },
      { pts: rimPts, tint: rimTint, line: 0, step: 0.3 },
    ],
    { line },
  );
  g.add(placed(backCutout, 0, 0, -0.7));

  const bumpA = [];
  const bw = hw * 0.48;
  const bh = maxH * 0.46;
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const x = -hw * 0.68 + t * bw;
    const y = line + bh * Math.sin(Math.PI * t) * (0.85 + 0.15 * Math.sin(Math.PI * 2 * t));
    bumpA.push([x, y]);
  }
  const bumpB = [];
  const bw2 = hw * 0.56;
  const bh2 = maxH * 0.38;
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const x = hw * 0.08 + t * bw2;
    const y = line + bh2 * Math.sin(Math.PI * t);
    bumpB.push([x, y]);
  }

  const frontCutout = cutout(
    [
      { pts: [...bumpA, [-hw * 0.68 + bw, line], [-hw * 0.68, line]], tint: shade, step: 0.25 },
      { pts: [...bumpB, [hw * 0.08 + bw2, line], [hw * 0.08, line]], tint: deepShade, step: 0.25 },
    ],
    { line: line * 0.85 },
  );
  g.add(placed(frontCutout, 0, 0, 0.9));
  return g;
}

// `wide` wide (default 150), `high` high (default 110), 2.5 deep.
export function mountain(wide = 150, high = 110, tint = '#8b5cf6') {
  const line = Math.max(0.6, Math.min(1.5, wide * 0.008));
  const shade = mixColor(tint, INK, 0.32);
  const light = mixColor(tint, CREAM, 0.25);
  const snowShade = '#cde0ff';

  const hw = wide / 2 - line;
  const peakY = high - line;

  const bodyPts = [
    [-hw, line],
    [hw, line],
    [hw * 0.58, peakY * 0.46],
    [0, peakY],
    [-hw * 0.58, peakY * 0.46],
  ];

  const ridge = [
    [0, peakY],
    [-wide * 0.03, peakY * 0.64],
    [wide * 0.04, peakY * 0.35],
    [0, line],
  ];
  const shadePts = [
    ...ridge,
    [hw, line],
    [hw * 0.58, peakY * 0.46],
  ];

  const lightPts = [
    [0, peakY],
    [-wide * 0.03, peakY * 0.64],
    [-hw * 0.36, peakY * 0.5],
    [-hw * 0.58, peakY * 0.46],
  ];

  // Interpolate exact points on left and right upper slopes at y = snowBaseY.
  const snowFrac = 0.67;
  const slopeTopFrac = 0.46;
  const snowY = peakY * snowFrac;
  const u = (peakY - snowY) / (peakY * (1 - slopeTopFrac));
  const snowRightX = hw * 0.58 * u;
  const snowLeftX = -snowRightX;
  const zigDrop = peakY * 0.065;

  const snowPts = [
    [0, peakY],
    [snowLeftX, snowY],
    [snowLeftX * 0.62, snowY - zigDrop],
    [snowLeftX * 0.25, snowY + zigDrop * 0.45],
    [0, snowY - zigDrop * 1.1],
    [snowRightX * 0.32, snowY + zigDrop * 0.4],
    [snowRightX * 0.68, snowY - zigDrop * 0.85],
    [snowRightX, snowY],
  ];

  const snowShadePts = [
    [0, peakY],
    [-wide * 0.018, peakY * 0.78],
    [0, snowY - zigDrop * 1.1],
    [snowRightX * 0.32, snowY + zigDrop * 0.4],
    [snowRightX * 0.68, snowY - zigDrop * 0.85],
    [snowRightX, snowY],
  ];

  return cutout(
    [
      { pts: bodyPts, tint, step: 0.45 },
      { pts: lightPts, tint: light, line: 0, step: 0.25 },
      { pts: shadePts, tint: shade, line: 0, step: 0.35 },
      { pts: snowPts, tint: CREAM, line: 0, step: 0.25 },
      { pts: snowShadePts, tint: snowShade, line: 0, step: 0.3 },
    ],
    { line },
  );
}

// `34 * size` wide, `16 * size` high, `2.8 * size` deep.
export function cloud(size = 1) {
  const line = 0.4;
  const g = new THREE.Group();

  const mainPts = cloudOutline(
    [
      [12.2, 4.8, 4.4],
      [6.8, 8.6, 5.4],
      [0, 10.0, 5.6],
      [-6.8, 8.6, 5.4],
      [-12.2, 4.8, 4.4],
    ],
    line,
  );
  const shadowPts = [
    [-11.8, 0.55],
    [11.8, 0.55],
    [13.4, 2.3],
    [8.2, 2.0],
    [0, 2.4],
    [-8.2, 2.0],
    [-13.4, 2.3],
  ];

  const mainCutout = cutout(
    [
      { pts: mainPts, tint: CREAM, step: 0.28 },
      { pts: shadowPts, tint: '#d6ecff', line: 0, step: 0.16 },
      { pts: bandArc(0, 10.0, 4.9, 4.9, 0.85, 45, 145, 14), tint: WHITE, line: 0, step: 0.12 },
      { pts: bandArc(6.8, 8.6, 4.7, 4.7, 0.75, 25, 110, 12), tint: WHITE, line: 0, step: 0.12 },
      { pts: bandArc(-6.8, 8.6, 4.7, 4.7, 0.75, 70, 155, 12), tint: WHITE, line: 0, step: 0.16 },
      ...faceLayers({
        cx: 0,
        eyeSpread: 3.7,
        eyeY: 6.8,
        eyeR: 1.05,
        cheekSpread: 6.2,
        cheekY: 5.0,
        cheekRx: 1.45,
        cheekRy: 0.9,
        cheekTint: PINK,
        smileY: 5.5,
        smileRx: 2.3,
        smileRy: 1.7,
        smileThick: 0.55,
      }),
    ],
    { line },
  );
  g.add(placed(mainCutout, 0, 0, 0.35));

  const backPuff = cutout(
    [
      {
        pts: cloudOutline(
          [
            [8.2, 5.2, 3.6],
            [2.4, 8.4, 4.4],
            [-4.6, 6.2, 3.8],
          ],
          line,
        ),
        tint: '#eef6ff',
        step: 0.2,
      },
    ],
    { line: 0.35 },
  );
  g.add(placed(backPuff, 2.2, 0, -0.85));

  g.scale.setScalar(size);
  return g;
}

// 70 wide, 70 high, 2.6 deep.
export function sun() {
  const line = 0.5;
  const g = new THREE.Group();
  const cy = 35;

  const raysOuter = starPoly(0, cy, 34.5, 21.5, 16, 90);
  const raysInner = starPoly(0, cy, 30.8, 21.0, 16, 90);
  const raysCutout = cutout(
    [
      { pts: raysOuter, tint: ORANGE, glow: 0.28, step: 0.24 },
      { pts: raysInner, tint: SUN, line: 0, glow: 0.34, step: 0.2 },
    ],
    { line },
  );
  g.add(placed(raysCutout, 0, 0, -0.45));

  const diskCutout = cutout(
    [
      { pts: oval(0, cy, 22.5, 22.5, 28), tint: SUN, glow: 0.35, step: 0.26 },
      { pts: bandArc(0, cy, 21.5, 21.5, 2.8, -80, 20, 14), tint: ORANGE, line: 0, glow: 0.22, step: 0.16 },
      { pts: bandArc(0, cy, 19.8, 19.8, 2.2, 100, 175, 14), tint: CREAM, line: 0, glow: 0.35, step: 0.18 },
      ...faceLayers({
        cx: 0,
        eyeSpread: 6.8,
        eyeY: cy + 4.2,
        eyeR: 2.65,
        cheekSpread: 11.4,
        cheekY: cy - 3.2,
        cheekRx: 3.1,
        cheekRy: 2.0,
        cheekTint: CORAL,
        smileY: cy - 2.4,
        smileRx: 7.4,
        smileRy: 6.2,
        openGrin: true,
        tongueTint: CORAL,
      }),
    ],
    { line },
  );
  g.add(placed(diskCutout, 0, 0, 0.45));
  return g;
}

// 22 wide, 32 high, 3.2 deep.
export function cat() {
  const line = 0.35;
  const stripe = '#c95c00';
  const g = new THREE.Group();

  const tailPts = [
    [2.5, 2.5],
    [6.8, 3.4],
    [9.6, 6.8],
    [10.65, 11.2],
    [10.2, 15.6],
    [8.4, 18.2],
    [7.0, 18.6],
    [6.2, 17.6],
    [6.8, 16.0],
    [8.0, 13.8],
    [8.1, 10.6],
    [6.9, 7.5],
    [4.2, 5.8],
    [1.5, 5.2],
  ];
  const tailCutout = cutout(
    [
      { pts: tailPts, tint: ORANGE, step: 0.18 },
      { pts: [[6.6, 5.5], [8.8, 5.6], [9.8, 7.0], [7.3, 6.9]], tint: stripe, line: 0, step: 0.1 },
      { pts: [[8.0, 9.6], [10.4, 9.6], [10.6, 11.1], [8.1, 11.0]], tint: stripe, line: 0, step: 0.1 },
      { pts: [[7.8, 13.4], [10.3, 13.6], [10.0, 15.1], [7.4, 14.8]], tint: stripe, line: 0, step: 0.1 },
      { pts: [[7.2, 16.1], [9.2, 17.2], [8.2, 18.3], [6.5, 17.5]], tint: CREAM, line: 0, step: 0.14 },
    ],
    { line },
  );
  g.add(placed(tailCutout, 0, 0, -0.95));

  const bodyPts = [
    [-6.6, line],
    [4.8, line],
    [5.6, 5.4],
    [4.7, 12.2],
    [3.3, 17.4],
    [-4.9, 17.4],
    [-6.5, 12.2],
    [-7.3, 5.4],
  ];
  const hx = -0.8;
  const hy = 22.8;
  const headEarPts = [
    ...oval(hx, hy, 7.2, 6.2, 16, 155, 385),
    [5.9, 31.65],
    ...oval(hx, hy, 7.2, 6.2, 5, 62, 118),
    [-7.5, 31.65],
  ];

  const mainLayers = [
    { pts: bodyPts, tint: ORANGE, step: 0.18 },
    { pts: oval(-0.8, 8.2, 3.6, 6.0, 18), tint: CREAM, line: 0, step: 0.12 },
    { pts: [[2.4, 11.0], [4.8, 11.2], [4.5, 12.6], [2.2, 12.3]], tint: stripe, line: 0, step: 0.08 },
    { pts: [[2.7, 7.4], [5.4, 7.6], [5.2, 9.0], [2.5, 8.8]], tint: stripe, line: 0, step: 0.08 },
    { pts: [[2.6, 4.0], [5.5, 4.2], [5.2, 5.6], [2.4, 5.4]], tint: stripe, line: 0, step: 0.12 },
    { pts: [...oval(2.0, 5.2, 1.5, 4.85, 14, -20, 200), [0.6, line], [3.4, line]], tint: ORANGE, line: 0.25, step: 0.12 },
    { pts: oval(2.0, 1.35, 1.45, 0.95, 14), tint: CREAM, line: 0, step: 0.14 },
    { pts: headEarPts, tint: ORANGE, step: 0.2 },
    { pts: [[-6.5, 25.8], [-6.9, 30.2], [-4.1, 27.6]], tint: PINK, line: 0, step: 0.1 },
    { pts: [[4.9, 25.8], [5.3, 30.2], [2.5, 27.6]], tint: PINK, line: 0, step: 0.1 },
    { pts: [[-1.1, 26.8], [-0.5, 26.8], [-0.5, 28.9], [-1.1, 28.9]], tint: stripe, line: 0, step: 0.06 },
    { pts: [[-2.4, 26.6], [-1.8, 26.6], [-1.9, 28.6], [-2.5, 28.6]], tint: stripe, line: 0, step: 0.06 },
    { pts: [[0.2, 26.6], [0.8, 26.6], [0.9, 28.6], [0.3, 28.6]], tint: stripe, line: 0, step: 0.08 },
    { pts: [[-7.6, 22.8], [-5.4, 22.4], [-5.5, 23.1], [-7.5, 23.6]], tint: stripe, line: 0, step: 0.06 },
    { pts: [[6.0, 22.8], [3.8, 22.4], [3.9, 23.1], [5.9, 23.6]], tint: stripe, line: 0, step: 0.08 },
    { pts: oval(hx - 1.2, 20.6, 1.5, 1.15, 14), tint: CREAM, line: 0, step: 0.06 },
    { pts: oval(hx + 1.2, 20.6, 1.5, 1.15, 14), tint: CREAM, line: 0, step: 0.1 },
    { pts: [[hx - 0.7, 21.5], [hx + 0.7, 21.5], [hx, 20.7]], tint: PINK, line: 0, step: 0.1 },
    { pts: bandArc(hx - 0.75, 20.5, 0.78, 0.65, 0.24, 195, 355, 12), tint: INK, line: 0, step: 0.06 },
    { pts: bandArc(hx + 0.75, 20.5, 0.78, 0.65, 0.24, 185, 345, 12), tint: INK, line: 0, step: 0.08 },
    { pts: rect(hx - 7.8, 21.0, 3.8, 0.24), tint: INK, line: 0, step: 0.04 },
    { pts: rect(hx - 7.6, 19.9, 3.6, 0.24), tint: INK, line: 0, step: 0.04 },
    { pts: rect(hx + 4.0, 21.0, 3.8, 0.24), tint: INK, line: 0, step: 0.04 },
    { pts: rect(hx + 4.0, 19.9, 3.6, 0.24), tint: INK, line: 0, step: 0.08 },
    { pts: oval(hx - 2.6, 23.6, 1.35, 1.45, 14), tint: CREAM, line: 0.14, step: 0.06 },
    { pts: oval(hx + 2.6, 23.6, 1.35, 1.45, 14), tint: CREAM, line: 0.14, step: 0.1 },
    { pts: oval(hx - 2.4, 23.5, 0.85, 1.0, 14), tint: INK, line: 0, step: 0.04 },
    { pts: oval(hx + 2.4, 23.5, 0.85, 1.0, 14), tint: INK, line: 0, step: 0.08 },
    { pts: oval(hx - 2.75, 24.0, 0.34, 0.34, 12), tint: WHITE, line: 0, step: 0.04 },
    { pts: oval(hx + 2.05, 24.0, 0.34, 0.34, 12), tint: WHITE, line: 0, step: 0.1 },
  ];
  g.add(placed(cutout(mainLayers, { line }), 0, 0, 0));

  const pawPts = [
    [-4.2, 13.4],
    [-2.5, 15.6],
    [-7.2, 21.8],
    [-9.8, 21.5],
    [-10.65, 19.5],
    [-9.6, 17.5],
  ];
  const pawCutout = cutout(
    [
      { pts: pawPts, tint: ORANGE, step: 0.14 },
      { pts: oval(-8.7, 19.7, 1.9, 1.85, 16), tint: CREAM, line: 0, step: 0.12 },
      { pts: oval(-8.6, 19.2, 0.72, 0.58, 12), tint: PINK, line: 0, step: 0.08 },
      { pts: oval(-9.6, 20.3, 0.34, 0.34, 12), tint: PINK, line: 0, step: 0.06 },
      { pts: oval(-8.65, 20.7, 0.34, 0.34, 12), tint: PINK, line: 0, step: 0.06 },
      { pts: oval(-7.65, 20.3, 0.34, 0.34, 12), tint: PINK, line: 0, step: 0.1 },
    ],
    { line },
  );
  g.add(placed(pawCutout, 0, 0, 0.95));
  return g;
}

// 44 wide, 40 high, 2.8 deep.
export function dino() {
  const line = 0.4;
  const mintShade = '#229e68';
  const mintLight = '#7ef2be';
  const g = new THREE.Group();

  const farCutout = cutout(
    [
      { pts: [[-4.8, line], [-1.0, line], [-1.2, 10.5], [-4.5, 10.5]], tint: mintShade, step: 0.14 },
      { pts: [[5.2, line], [8.8, line], [8.6, 10.8], [5.0, 10.8]], tint: mintShade, step: 0.14 },
      { pts: [[-10.2, 15.8], [-8.0, 19.0], [-5.2, 16.8]], tint: SUN, step: 0.12 },
      { pts: [[-4.8, 17.4], [-2.0, 21.0], [1.2, 18.0]], tint: SUN, step: 0.12 },
      { pts: [[2.0, 18.2], [5.2, 22.0], [7.6, 19.2]], tint: SUN, step: 0.12 },
      { pts: [[7.8, 22.2], [5.8, 26.2], [9.4, 26.4]], tint: SUN, step: 0.12 },
      { pts: [[9.8, 27.6], [8.2, 31.8], [11.6, 31.6]], tint: SUN, step: 0.14 },
    ],
    { line },
  );
  g.add(placed(farCutout, 0, 0, -0.8));

  const bodyPts = [
    [-21.6, 12.6],
    [-16.4, 10.2],
    [-10.4, 9.2],
    [-10.6, line],
    [-5.8, line],
    [-5.4, 8.2],
    [2.6, 8.2],
    [3.0, line],
    [7.8, line],
    [7.8, 11.4],
    [11.4, 18.6],
    [14.0, 29.8],
    [15.8, 32.0],
    [19.2, 31.8],
    [21.6, 34.0],
    [21.2, 37.2],
    [17.6, 39.6],
    [13.6, 38.6],
    [11.4, 34.8],
    [9.4, 25.8],
    [6.4, 18.6],
    [0.0, 18.8],
    [-7.8, 17.4],
    [-14.8, 14.8],
  ];

  const bellyPts = [
    [-2.5, 8.4],
    [2.8, 8.4],
    [7.6, 12.2],
    [11.0, 19.0],
    [13.4, 29.6],
    [11.6, 29.6],
    [9.0, 19.8],
    [5.0, 13.6],
    [-1.2, 11.2],
  ];

  const highlightPts = [
    [-13.5, 14.2],
    [-7.5, 16.6],
    [0.0, 18.0],
    [5.8, 17.6],
    [8.2, 22.0],
    [6.6, 16.4],
    [0.2, 16.5],
    [-7.4, 15.2],
  ];

  const spots = [
    { x: -3.2, y: 14.2, rx: 1.8, ry: 1.4 },
    { x: 1.6, y: 15.0, rx: 1.5, ry: 1.3 },
    { x: -7.4, y: 12.8, rx: 1.4, ry: 1.1 },
    { x: 5.0, y: 14.8, rx: 1.25, ry: 1.1 },
    { x: 10.6, y: 24.4, rx: 1.15, ry: 1.1 },
    { x: 12.4, y: 31.0, rx: 0.95, ry: 0.95 },
  ];

  const mainLayers = [
    { pts: bodyPts, tint: MINT, step: 0.2 },
    { pts: bellyPts, tint: SUN, line: 0, step: 0.14 },
    { pts: highlightPts, tint: mintLight, line: 0, step: 0.14 },
    { pts: oval(-7.2, 1.0, 1.0, 0.55, 12), tint: CREAM, line: 0, step: 0.06 },
    { pts: oval(6.5, 1.0, 1.0, 0.55, 12), tint: CREAM, line: 0, step: 0.1 },
    ...spots.map((s) => ({ pts: oval(s.x, s.y, s.rx, s.ry, 14), tint: VIOLET, line: 0, step: 0.08 })),
    { pts: oval(16.6, 36.2, 1.25, 1.35, 14), tint: CREAM, line: 0.14, step: 0.08 },
    { pts: oval(16.85, 36.1, 0.78, 0.88, 14), tint: INK, line: 0, step: 0.06 },
    { pts: oval(16.5, 36.5, 0.3, 0.3, 12), tint: WHITE, line: 0, step: 0.08 },
    { pts: oval(15.2, 34.1, 1.05, 0.7, 14), tint: PINK, line: 0, step: 0.08 },
    { pts: oval(20.1, 35.6, 0.3, 0.3, 12), tint: INK, line: 0, step: 0.06 },
    { pts: bandArc(18.6, 34.2, 2.0, 1.35, 0.36, 200, 340, 14), tint: INK, line: 0, step: 0.14 },
  ];

  g.add(placed(cutout(mainLayers, { line }), 0, 0, 0.45));
  return g;
}

// 40 wide, 26 high, 3.6 deep.
export function whale() {
  const line = 0.4;
  const g = new THREE.Group();

  const backWavePts = [
    [-19.6, line],
    [19.6, line],
    [19.6, 6.2],
    [14.2, 7.6],
    [9.4, 5.8],
    [3.5, 7.8],
    [-2.5, 5.8],
    [-8.5, 7.4],
    [-14.5, 5.6],
    [-19.6, 6.8],
  ];
  g.add(placed(cutout([{ pts: backWavePts, tint: DEEP, step: 0.28 }], { line }), 0, 0, -1.1));

  const whalePts = [
    [-13.5, 3.8],
    [-11.8, 9.8],
    [-16.4, 11.4],
    [-14.6, 13.4],
    [-10.8, 12.2],
    [-8.8, 14.4],
    [-9.6, 11.0],
    [-4.8, 15.8],
    [1.8, 18.8],
    [8.2, 18.2],
    [12.6, 14.6],
    [14.2, 9.2],
    [13.4, 4.2],
    [7.2, 4.2],
    [6.6, 10.2],
    [1.5, 11.4],
    [-4.5, 9.4],
    [-9.2, 3.8],
  ];
  const whaleShade = [
    [-4.8, 15.8],
    [1.8, 18.8],
    [8.2, 18.2],
    [11.4, 15.6],
    [5.8, 16.4],
    [0.5, 16.2],
    [-4.2, 14.0],
  ];
  const bellyPts = [
    [-5.8, 8.2],
    [-1.0, 10.6],
    [4.5, 10.8],
    [9.5, 8.6],
    [12.5, 5.4],
    [7.0, 4.4],
    [6.4, 9.8],
    [1.4, 11.0],
    [-4.5, 9.0],
  ];
  const fountainPts = [
    [2.7, 17.8],
    [3.8, 17.8],
    [4.3, 21.8],
    [6.6, 23.4],
    [8.0, 25.0],
    [5.8, 25.6],
    [4.2, 24.4],
    [3.2, 23.2],
    [2.2, 24.4],
    [0.6, 25.6],
    [-1.4, 24.8],
    [0.0, 23.2],
    [2.2, 21.8],
  ];

  const whaleLayers = [
    { pts: fountainPts, tint: CREAM, line: 0.3, step: 0.16 },
    { pts: oval(5.6, 24.3, 0.9, 0.65, 12), tint: '#9be7ff', line: 0, step: 0.08 },
    { pts: oval(0.9, 24.2, 0.9, 0.65, 12), tint: '#9be7ff', line: 0, step: 0.14 },
    { pts: whalePts, tint: SKY, step: 0.2 },
    { pts: whaleShade, tint: DEEP, line: 0, step: 0.14 },
    { pts: bellyPts, tint: CREAM, line: 0, step: 0.14 },
    { pts: oval(0.6, 15.6, 3.8, 1.15, 14), tint: '#9be7ff', line: 0, step: 0.12 },
    { pts: [[2.5, 9.0], [5.8, 10.6], [8.5, 6.2], [6.2, 5.2], [3.8, 7.2]], tint: SKY, line: 0.25, step: 0.14 },
    { pts: oval(8.4, 13.0, 1.15, 1.25, 14), tint: CREAM, line: 0.14, step: 0.08 },
    { pts: oval(8.6, 12.9, 0.72, 0.8, 14), tint: INK, line: 0, step: 0.06 },
    { pts: oval(8.3, 13.3, 0.28, 0.28, 12), tint: WHITE, line: 0, step: 0.08 },
    { pts: oval(6.4, 11.4, 0.95, 0.62, 14), tint: PINK, line: 0, step: 0.08 },
    { pts: bandArc(10.6, 11.2, 2.0, 1.35, 0.34, 200, 340, 14), tint: INK, line: 0, step: 0.14 },
  ];
  g.add(placed(cutout(whaleLayers, { line }), 0, 0, 0));

  const frontWavePts = [
    [-19.6, line],
    [19.6, line],
    [19.6, 5.4],
    [16.0, 7.2],
    [12.2, 4.8],
    [7.4, 7.4],
    [2.6, 4.6],
    [-2.8, 7.6],
    [-7.8, 4.6],
    [-13.0, 7.2],
    [-17.2, 4.8],
    [-19.6, 6.0],
  ];
  const foamCrests = [
    { x: -13.0, y: 6.8 },
    { x: -2.8, y: 7.2 },
    { x: 7.4, y: 7.0 },
    { x: 16.0, y: 6.8 },
  ];
  const frontLayers = [
    { pts: frontWavePts, tint: DEEP, step: 0.18 },
    { pts: [[-19.4, line], [19.4, line], [19.4, 3.0], [9.5, 4.2], [-1.0, 3.2], [-11.5, 4.2], [-19.4, 3.2]], tint: SKY, line: 0, step: 0.14 },
    ...foamCrests.map((c) => ({ pts: oval(c.x, c.y, 1.85, 0.9, 14), tint: CREAM, line: 0, step: 0.1 })),
  ];
  g.add(placed(cutout(frontLayers, { line }), 0, 0, 1.25));
  return g;
}

// 9 wide, 15 high, 2.0 deep.
export function cactus() {
  const line = 0.3;
  const cactusShade = '#3f9a3a';
  const cactusLight = '#8be060';
  const g = new THREE.Group();

  const bodyPts = [
    [-1.6, line],
    [1.6, line],
    [1.6, 5.2],
    [3.2, 5.2],
    [4.0, 5.8],
    [4.2, 6.8],
    ...oval(3.25, 9.6, 0.95, 0.95, 12, 0, 180),
    [2.3, 7.2],
    [1.6, 7.0],
    ...oval(0, 11.4, 1.6, 1.6, 12, 0, 180),
    [-1.6, 6.0],
    [-2.3, 6.2],
    ...oval(-3.25, 8.6, 0.95, 0.95, 12, 0, 180),
    [-4.2, 5.8],
    [-4.0, 4.8],
    [-3.2, 4.2],
    [-1.6, 4.2],
  ];

  const bodyLayers = [
    { pts: bodyPts, tint: LEAF, step: 0.16 },
    { pts: [[0.35, line], [1.6, line], [1.6, 11.4], [0.35, 12.6]], tint: cactusShade, line: 0, step: 0.1 },
    { pts: [[3.25, 5.4], [4.15, 6.4], [4.15, 9.8], [3.25, 10.4]], tint: cactusShade, line: 0, step: 0.08 },
    { pts: [[-1.35, 1.0], [-0.65, 1.0], [-0.65, 11.2], [-1.35, 11.2]], tint: cactusLight, line: 0, step: 0.08 },
    { pts: [[-4.05, 5.6], [-3.35, 5.6], [-3.35, 8.8], [-4.05, 8.8]], tint: cactusLight, line: 0, step: 0.12 },
    { pts: oval(-1.05, 8.6, 0.44, 0.3, 12), tint: PINK, line: 0, step: 0.06 },
    { pts: oval(1.05, 8.6, 0.44, 0.3, 12), tint: PINK, line: 0, step: 0.08 },
    { pts: oval(-0.68, 9.75, 0.42, 0.46, 12), tint: CREAM, line: 0.1, step: 0.06 },
    { pts: oval(0.68, 9.75, 0.42, 0.46, 12), tint: CREAM, line: 0.1, step: 0.08 },
    { pts: oval(-0.64, 9.72, 0.25, 0.28, 12), tint: INK, line: 0, step: 0.04 },
    { pts: oval(0.64, 9.72, 0.25, 0.28, 12), tint: INK, line: 0, step: 0.06 },
    { pts: oval(-0.75, 9.88, 0.1, 0.1, 12), tint: WHITE, line: 0, step: 0.08 },
    { pts: oval(0.53, 9.88, 0.1, 0.1, 12), tint: WHITE, line: 0, step: 0.08 },
  ];
  g.add(placed(cutout(bodyLayers, { line }), 0, 0, -0.25));

  const moustachePts = [
    [-2.05, 8.55],
    [-1.4, 7.6],
    [-0.5, 7.55],
    [0, 8.05],
    [0.5, 7.55],
    [1.4, 7.6],
    [2.05, 8.55],
    [1.6, 8.2],
    [0.95, 8.5],
    [0, 8.75],
    [-0.95, 8.5],
    [-1.6, 8.2],
  ];

  const hatPts = [
    [-3.7, 11.7],
    [0, 11.35],
    [3.7, 11.7],
    [3.5, 12.35],
    [1.75, 12.5],
    ...oval(0, 13.0, 1.7, 1.7, 12, 0, 180),
    [-1.75, 12.5],
    [-3.5, 12.35],
  ];

  const frontLayers = [
    { pts: moustachePts, tint: INK, line: 0, step: 0.14 },
    { pts: hatPts, tint: SUN, step: 0.16 },
    { pts: [[-1.68, 12.4], [1.68, 12.4], [1.6, 13.15], [-1.6, 13.15]], tint: CORAL, line: 0, step: 0.12 },
    { pts: [[-3.1, 11.8], [-1.4, 11.7], [-1.2, 12.2], [-3.0, 12.15]], tint: '#fff099', line: 0, step: 0.12 },
  ];
  g.add(placed(cutout(frontLayers, { line }), 0, 0, 0.55));
  return g;
}
