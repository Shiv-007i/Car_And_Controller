// Props of Neon City, a rainy cyberpunk night track made as detailed 3D toys.
import * as THREE from 'three/webgpu';
import { box, cyl, lathe, mesh, paint, slab, taper, wire } from '../shapes.js';

const ball = (r, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);
const cube = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ring = (r, tube, seg = 12, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, 8, seg, arc);

function place(m, rx = 0, ry = 0, rz = 0) {
  if (m.isBufferGeometry) return m.rotateX(rx).rotateY(ry).rotateZ(rz);
  m.rotation.set(rx, ry, rz);
  return m;
}

/** Shared cyberpunk hanging lantern (origin at bottom tip, total height ~ 2.0). */
function makeNeonLantern(neonColor, bodyMat, steelMat) {
  const g = new THREE.Group();
  const glowMat = paint(neonColor, { rough: 0.35, glow: 1.35 });
  g.add(mesh(cyl(0.06, 0.12, 0.25, 8), glowMat, 0, 0.125, 0));
  g.add(mesh(cyl(0.32, 0.26, 0.18, 10), steelMat, 0, 0.34, 0));
  const core = lathe([[0.28, 0.42], [0.56, 0.72], [0.62, 1.05], [0.56, 1.38], [0.28, 1.68]], 10);
  g.add(mesh(core, glowMat));
  for (const ry of [0.72, 1.05, 1.38]) {
    const rr = ry === 1.05 ? 0.63 : 0.57;
    g.add(place(mesh(ring(rr, 0.035, 10), bodyMat, 0, ry, 0), Math.PI / 2, 0, 0));
  }
  g.add(mesh(cyl(0.34, 0.36, 0.2, 10), steelMat, 0, 1.76, 0));
  g.add(mesh(cyl(0.04, 0.04, 0.3, 8), steelMat, 0, 1.98, 0));
  return g;
}

/**
 * Glowing cyberpunk vending machine with cans/snacks behind glossy glass.
 * kind 0: cyan/pink soda machine, 1: amber/orange hot-can machine, 2: violet/lime capsule & energy machine.
 * Dimensions: 5 wide, 4 deep, 9 high.
 */
export function vending(kind = 0) {
  const k = ((Math.round(kind) % 3) + 3) % 3;
  const g = new THREE.Group();

  const themes = [
    { body: '#1d2347', trim: '#141a33', neonA: '#00e5ff', neonB: '#ff2d95', win: '#00e5ff', items: ['#ff2d95', '#00e5ff', '#ffb000', '#7cff5b'] },
    { body: '#2a2f55', trim: '#141a33', neonA: '#ffb000', neonB: '#ff5a36', win: '#ffb000', items: ['#ff5a36', '#ffb000', '#9d5cff', '#00e5ff'] },
    { body: '#3a2f5e', trim: '#1d2347', neonA: '#7cff5b', neonB: '#9d5cff', win: '#7cff5b', items: ['#7cff5b', '#9d5cff', '#ff2d95', '#00e5ff'] },
  ][k];

  const body = paint(themes.body, { rough: 0.42, metal: 0.45, coat: 0.35 });
  const trim = paint(themes.trim, { rough: 0.5, metal: 0.5 });
  const steel = paint('#4e597a', { rough: 0.32, metal: 0.85 });
  const neonA = paint(themes.neonA, { rough: 0.3, glow: 1.35 });
  const neonB = paint(themes.neonB, { rough: 0.3, glow: 1.35 });
  const winBack = paint(themes.win, { rough: 0.35, glow: 0.5 });
  const glass = paint('#1b3b5c', { rough: 0.08, coat: 0.95, glow: 0.36 });
  const dark = paint('#101426', { rough: 0.7 });

  // Four chunky feet touching y = 0
  for (const fx of [-1.75, 1.75]) {
    for (const fz of [-1.25, 0.95]) {
      g.add(mesh(cyl(0.24, 0.28, 0.26, 8), dark, fx, 0.13, fz));
    }
  }

  // Main armored cabinet body (x: -2.1..2.1, z: -1.55..1.25, y: 0.25..7.35)
  g.add(mesh(box(4.2, 7.1, 2.8, 0.14), body, 0, 3.8, -0.15));
  g.add(mesh(box(4.36, 0.42, 2.96, 0.1), trim, 0, 0.46, -0.15));
  g.add(mesh(box(4.36, 0.42, 2.96, 0.1), trim, 0, 7.15, -0.15));

  // Side armored rails & glowing vertical neon strips (x up to +-2.36)
  for (const sx of [-1, 1]) {
    g.add(mesh(box(0.22, 6.4, 0.42, 0.06), trim, sx * 2.18, 3.8, 0.92));
    g.add(mesh(box(0.22, 6.4, 0.42, 0.06), trim, sx * 2.18, 3.8, -1.2));
    g.add(mesh(cyl(0.075, 0.075, 5.8, 8), sx < 0 ? neonA : neonB, sx * 2.28, 3.8, 0.92));
    // Side vents
    for (let v = 0; v < 4; v++) {
      g.add(mesh(cube(0.14, 0.18, 1.15), steel, sx * 2.12, 1.5 + v * 0.42, -0.15));
    }
  }

  // Recessed glowing display bay on front (+z) with open frame & glossy highlight strips
  g.add(mesh(box(2.75, 4.15, 0.12, 0.04), winBack, -0.45, 4.75, 0.92));
  g.add(mesh(box(2.98, 0.24, 0.24, 0.06), trim, -0.45, 6.82, 1.24));
  g.add(mesh(box(2.98, 0.24, 0.24, 0.06), trim, -0.45, 2.68, 1.24));
  g.add(mesh(box(0.24, 4.38, 0.24, 0.06), trim, -1.82, 4.75, 1.24));
  g.add(mesh(box(0.24, 4.38, 0.24, 0.06), trim, 0.92, 4.75, 1.24));
  // Diagonal glossy glass reflection strips across the display bay
  g.add(mesh(place(cube(0.14, 3.7, 0.04), 0, 0, -0.35), glass, -0.75, 4.75, 1.35));
  g.add(mesh(place(cube(0.08, 3.7, 0.04), 0, 0, -0.35), glass, -0.35, 4.75, 1.35));

  // 3 shelves & 12 3D toy products (cans, hot bottles, or capsules)
  for (let row = 0; row < 3; row++) {
    const sy = 3.25 + row * 1.28;
    g.add(mesh(cube(2.62, 0.1, 0.42), steel, -0.45, sy, 1.1));
    for (let col = 0; col < 4; col++) {
      const ix = -1.41 + col * 0.64;
      const itemMat = paint(themes.items[(row + col) % themes.items.length], { rough: 0.3, coat: 0.65 });
      if (k === 0) {
        g.add(mesh(cyl(0.19, 0.19, 0.64, 10), itemMat, ix, sy + 0.38, 1.1));
        g.add(mesh(cyl(0.17, 0.19, 0.07, 10), steel, ix, sy + 0.72, 1.1));
      } else if (k === 1) {
        g.add(mesh(cyl(0.21, 0.22, 0.48, 10), itemMat, ix, sy + 0.3, 1.1));
        g.add(mesh(cyl(0.1, 0.16, 0.24, 8), steel, ix, sy + 0.62, 1.1));
      } else {
        g.add(mesh(cyl(0.2, 0.2, 0.12, 8), trim, ix, sy + 0.11, 1.1));
        g.add(mesh(ball(0.24, 10, 8), itemMat, ix, sy + 0.38, 1.1));
      }
    }
  }

  // Right control column: glowing scanner, keypad bars & coin slot
  g.add(mesh(box(0.88, 3.6, 0.24, 0.06), trim, 1.44, 4.75, 1.32));
  g.add(mesh(box(0.56, 0.9, 0.1, 0.03), neonA, 1.44, 5.85, 1.44));
  for (let b = 0; b < 4; b++) {
    g.add(mesh(cube(0.46, 0.18, 0.1), b === 0 ? neonB : steel, 1.44, 4.85 - b * 0.36, 1.44));
  }
  g.add(mesh(box(0.5, 0.45, 0.12, 0.04), steel, 1.44, 3.45, 1.44));

  // Bottom pickup chute flap (z up to 1.56)
  g.add(mesh(box(2.7, 1.15, 0.38, 0.08), trim, -0.45, 1.45, 1.36));
  g.add(mesh(cube(2.3, 0.72, 0.12), dark, -0.45, 1.42, 1.53));
  g.add(mesh(cube(2.35, 0.1, 0.14), neonB, -0.45, 1.9, 1.52));

  // Rainy front awning visor with neon trim (z up to 1.95 <= 2.0)
  g.add(place(mesh(box(4.4, 0.24, 0.85, 0.06), trim, 0, 7.22, 1.48), 0.18, 0, 0));
  g.add(mesh(cube(4.2, 0.1, 0.1), neonA, 0, 7.12, 1.88));

  // Rear cooling unit, louvers & armored power cable (z down to -1.95 >= -2.0)
  g.add(mesh(box(2.4, 1.9, 0.38, 0.08), trim, 0, 2.2, -1.72));
  for (let r = 0; r < 5; r++) {
    g.add(mesh(cube(1.9, 0.14, 0.12), steel, 0, 1.55 + r * 0.32, -1.89));
  }
  g.add(mesh(wire([[0.9, 0.8, -1.65], [1.45, 1.6, -1.88], [1.2, 3.1, -1.68]], 0.09, 12, 6), dark));
  g.add(mesh(cube(3.2, 0.12, 0.12), neonB, 0, 6.2, -1.58));

  // Rooftop AC box & 3D glowing neon topper icon (y up to 8.95 <= 9.0)
  g.add(mesh(box(1.5, 0.55, 1.3, 0.08), steel, -1.1, 7.62, -0.35));
  g.add(mesh(box(2.9, 1.45, 0.52, 0.1), trim, 0.5, 8.15, 0.25));
  for (const sz of [-0.04, 0.54]) {
    if (k === 0) {
      g.add(mesh(cyl(0.32, 0.32, 0.14, 10), neonA, 0.5, 8.12, sz));
      g.add(mesh(cube(0.9, 0.18, 0.14), neonB, 0.5, 8.45, sz));
    } else if (k === 1) {
      g.add(mesh(cyl(0.45, 0.25, 0.42, 10), neonA, 0.5, 8.05, sz));
      g.add(mesh(cube(0.14, 0.42, 0.12), neonB, 0.3, 8.46, sz));
      g.add(mesh(cube(0.14, 0.42, 0.12), neonB, 0.7, 8.46, sz));
    } else {
      g.add(mesh(place(cube(0.22, 0.65, 0.12), 0, 0, 0.45), neonA, 0.42, 8.32, sz));
      g.add(mesh(place(cube(0.22, 0.65, 0.12), 0, 0, -0.45), neonB, 0.58, 7.95, sz));
    }
  }

  return g;
}

/**
 * Cyberpunk noodle stall with 3 stools, broth pots, hanging lanterns, steam pipe & neon awning.
 * Dimensions: 12 wide, 8 deep, 13 high.
 */
export function noodleCart() {
  const g = new THREE.Group();

  const body = paint('#1d2347', { rough: 0.48, metal: 0.45, coat: 0.25 });
  const darkBody = paint('#141a33', { rough: 0.55, metal: 0.5 });
  const violet = paint('#3a2f5e', { rough: 0.45, metal: 0.35 });
  const steel = paint('#5a678c', { rough: 0.32, metal: 0.85 });
  const neonCyan = paint('#00e5ff', { rough: 0.3, glow: 1.35 });
  const neonPink = paint('#ff2d95', { rough: 0.3, glow: 1.35 });
  const neonAmber = paint('#ffb000', { rough: 0.3, glow: 1.2 });
  const neonOrange = paint('#ff5a36', { rough: 0.3, glow: 1.3 });
  const cream = paint('#fff2dc', { rough: 0.45 });
  const steamMat = paint('#dbe9f5', { rough: 0.5 });

  // Heavy industrial legs & glowing stabilizer pads touching y = 0
  for (const lx of [-3.55, 3.55]) {
    for (const lz of [-2.15, 0.85]) {
      g.add(mesh(cyl(0.45, 0.55, 0.32, 10), darkBody, lx, 0.16, lz));
      g.add(mesh(cyl(0.47, 0.47, 0.08, 10), neonCyan, lx, 0.24, lz));
      g.add(mesh(box(0.46, 1.55, 0.46, 0.08), steel, lx, 1.08, lz));
    }
  }

  // Main cart cabinet & glowing lower bumper trim
  g.add(mesh(box(7.8, 2.3, 3.4, 0.14), body, 0, 2.95, -0.65));
  g.add(mesh(box(8.1, 0.28, 3.65, 0.08), darkBody, 0, 1.85, -0.65));
  g.add(mesh(cube(7.9, 0.12, 0.14), neonPink, 0, 2.55, 1.08));
  g.add(mesh(cube(7.9, 0.12, 0.14), neonCyan, 0, 2.55, -2.38));

  // Front menu bars & illuminated panel
  g.add(mesh(box(3.4, 1.3, 0.16, 0.06), darkBody, 1.6, 3.2, 1.06));
  for (let i = 0; i < 3; i++) {
    g.add(mesh(cube(2.6, 0.14, 0.08), i === 0 ? neonAmber : neonCyan, 1.6, 3.52 - i * 0.32, 1.15));
  }

  // Wet-steel overhanging serving counter (y = 4.1..4.5)
  g.add(mesh(box(8.8, 0.36, 4.15, 0.1), steel, 0, 4.28, -0.22));
  g.add(mesh(cube(8.85, 0.1, 4.2), neonCyan, 0, 4.28, -0.22));

  // Two large simmering broth pots recessed on left half of counter
  for (const [px, brothCol] of [[-2.75, neonAmber], [-1.1, neonOrange]]) {
    const pot = lathe([[0, 0], [0.62, 0], [0.7, 0.85], [0.8, 0.92], [0.66, 0.92], [0.62, 0.72], [0, 0.72]], 12);
    g.add(mesh(pot, steel, px, 4.46, -0.45));
    g.add(mesh(cyl(0.62, 0.62, 0.1, 10), brothCol, px, 5.2, -0.45));
    g.add(mesh(place(cyl(0.05, 0.05, 0.9, 8), 0.35, 0, -0.35), steel, px + 0.35, 5.5, -0.2));
  }

  // Two noodle bowls on front counter (+z) with chopsticks and stylized steam wire
  for (let i = 0; i < 2; i++) {
    const bx = 1.05 + i * 1.9;
    const bz = 1.05 + (i % 2) * 0.18;
    const bowlGeo = lathe([[0, 0], [0.3, 0], [0.66, 0.62], [0.62, 0.65], [0.28, 0.16], [0, 0.16]], 12);
    g.add(mesh(bowlGeo, i === 0 ? violet : darkBody, bx, 4.46, bz));
    g.add(mesh(cyl(0.52, 0.44, 0.1, 10), neonAmber, bx, 4.98, bz));
    g.add(mesh(ball(0.22, 8, 8).scale(1.3, 0.55, 1.1), cream, bx, 5.05, bz));
    g.add(place(mesh(cyl(0.025, 0.03, 1.25, 8), steel, bx + 0.1, 5.14, bz + 0.32), 0, 0.18, Math.PI / 2));
    g.add(place(mesh(cyl(0.025, 0.03, 1.25, 8), steel, bx + 0.1, 5.14, bz + 0.4), 0, 0.1, Math.PI / 2));
    g.add(mesh(wire([[bx, 5.25, bz], [bx + 0.16, 5.7, bz + 0.08], [bx - 0.15, 6.2, bz - 0.06], [bx + 0.1, 6.7, bz]], 0.075, 12, 6), steamMat));
  }

  // 3 futuristic stools in front (+z, max z <= 3.65)
  for (const sx of [-2.45, 0, 2.45]) {
    const sz = 2.88;
    g.add(mesh(cyl(0.58, 0.72, 0.2, 10), darkBody, sx, 0.1, sz));
    g.add(mesh(cyl(0.18, 0.22, 1.85, 8), steel, sx, 1.1, sz));
    g.add(mesh(cyl(0.76, 0.7, 0.28, 12), violet, sx, 2.15, sz));
    g.add(place(mesh(ring(0.74, 0.055, 12), neonCyan, sx, 2.04, sz), Math.PI / 2, 0, 0));
  }

  // Four corner canopy support posts
  for (const px of [-3.75, 3.75]) {
    for (const pz of [-2.1, 1.55]) {
      g.add(mesh(box(0.36, 5.5, 0.36, 0.08), darkBody, px, 7.15, pz));
    }
  }

  // Tall steam exhaust pipe on left-back (x = -4.65, z = -1.7, y up to 12.65)
  g.add(mesh(box(0.95, 0.75, 0.95, 0.1), darkBody, -4.45, 4.75, -1.7));
  g.add(mesh(cyl(0.34, 0.38, 7.1, 10), steel, -4.65, 8.45, -1.7));
  for (const fy of [6.5, 9.0, 11.2]) {
    g.add(mesh(cyl(0.46, 0.46, 0.22, 10), darkBody, -4.65, fy, -1.7));
  }
  g.add(mesh(cyl(0.52, 0.36, 0.42, 10), darkBody, -4.65, 12.05, -1.7));
  g.add(mesh(wire([[-4.65, 12.2, -1.7], [-4.4, 12.55, -1.55]], 0.15, 6, 6), steamMat));

  // Sloped ribbed cyber-awning (x: -5.1..5.1, z: -2.7..2.5)
  const awning = new THREE.Group();
  awning.position.set(0, 10.15, -0.1);
  awning.rotation.x = 0.14;
  awning.add(mesh(box(10.2, 0.38, 5.1, 0.1), violet, 0, 0, 0));
  for (let i = 0; i < 9; i++) {
    awning.add(mesh(cube(0.28, 0.22, 5.2), darkBody, -4.4 + i * 1.1, 0.24, 0));
  }
  awning.add(mesh(cube(10.26, 0.12, 0.14), neonPink, 0, -0.05, 2.55));
  awning.add(mesh(cube(10.26, 0.12, 0.14), neonCyan, 0, -0.05, -2.55));
  g.add(awning);

  // Two hanging cyber-lanterns under front awning corners (|x| <= 5.8 <= 6.0)
  for (const [sx, col] of [[-1, '#ff2d95'], [1, '#ff5a36']]) {
    g.add(mesh(cube(1.3, 0.2, 0.2), steel, sx * 4.55, 9.5, 2.15));
    const lan = makeNeonLantern(col, darkBody, steel);
    lan.position.set(sx * 5.1, 7.4, 2.15);
    g.add(lan);
  }

  // Rear coolant canisters, cable loops & vents (z down to -3.15 >= -4.0)
  for (const cx of [-1.8, -0.7]) {
    g.add(mesh(cyl(0.42, 0.42, 2.5, 10), violet, cx, 1.5, -2.72));
    g.add(mesh(cyl(0.2, 0.2, 0.3, 8), neonAmber, cx, 2.85, -2.72));
  }
  g.add(mesh(wire([[0.4, 2.2, -2.4], [1.6, 1.6, -2.95], [2.8, 2.6, -2.45]], 0.09, 12, 6), darkBody));

  // Rooftop AC unit & double-sided glowing neon noodle-bowl sign (y up to 12.9 <= 13.0)
  g.add(mesh(box(2.1, 0.85, 1.4, 0.1), steel, 2.3, 10.75, -0.8));
  g.add(mesh(box(4.8, 2.05, 0.56, 0.12), darkBody, -0.6, 11.75, 0.25));
  for (const sz of [-0.06, 0.56]) {
    g.add(mesh(cyl(0.75, 0.42, 0.65, 10), neonOrange, -1.2, 11.42, sz));
    g.add(mesh(place(cube(1.35, 0.11, 0.1), 0, 0, 0.28), neonCyan, -0.95, 12.02, sz));
    g.add(mesh(place(cube(1.35, 0.11, 0.1), 0, 0, 0.14), neonCyan, -0.95, 12.22, sz));
    for (let b = 0; b < 3; b++) {
      g.add(mesh(cube(1.35, 0.18, 0.1), b === 1 ? neonPink : neonAmber, 0.75, 12.15 - b * 0.38, sz));
    }
  }

  return g;
}

/**
 * Tall 3D neon street sign on an industrial pole, detailed on front and back.
 * kinds: 0=arrow, 1=bowl, 2=cat, 3=lightning, 4=eye, 5=stacked glyphs.
 * Dimensions: 5 wide, 3 deep, 17 high.
 */
export function sign(kind = 0) {
  const k = ((Math.round(kind) % 6) + 6) % 6;
  const g = new THREE.Group();

  const body = paint('#1d2347', { rough: 0.45, metal: 0.5 });
  const dark = paint('#141a33', { rough: 0.55, metal: 0.5 });
  const steel = paint('#576487', { rough: 0.3, metal: 0.85 });
  const pink = paint('#ff2d95', { rough: 0.3, glow: 1.4 });
  const cyan = paint('#00e5ff', { rough: 0.3, glow: 1.4 });
  const amber = paint('#ffb000', { rough: 0.3, glow: 1.4 });
  const lime = paint('#7cff5b', { rough: 0.3, glow: 1.4 });
  const purple = paint('#9d5cff', { rough: 0.3, glow: 1.4 });
  const orange = paint('#ff5a36', { rough: 0.3, glow: 1.4 });

  // Heavy bolted pole base touching y = 0 & junction transformer box
  g.add(mesh(cyl(1.05, 1.25, 0.7, 8), dark, 0, 0.35, 0));
  g.add(mesh(cyl(0.65, 0.85, 0.5, 8), steel, 0, 0.95, 0));
  g.add(mesh(cyl(0.26, 0.38, 13.8, 10), body, 0, 7.9, 0));
  g.add(mesh(box(1.15, 1.65, 1.05, 0.1), dark, 0, 2.75, 0.25));
  g.add(mesh(cube(0.55, 0.18, 0.12), amber, 0, 3.05, 0.8));
  g.add(mesh(wire([[0.45, 2.5, 0.45], [0.75, 4.4, 0.2], [0.25, 6.8, 0]], 0.065, 12, 6), steel));

  for (const ry of [5.8, 9.2]) {
    g.add(mesh(cyl(0.42, 0.42, 0.28, 8), steel, 0, ry, 0));
  }

  // Mount head bracket & double-sided 3D neon sign assemblies (|x| <= 2.45, |z| <= 1.3, y <= 16.9)
  if (k === 0) {
    // 0: Arrow sign
    g.add(mesh(box(4.6, 4.6, 0.75, 0.18), dark, 0, 13.2, 0));
    g.add(mesh(box(4.78, 0.32, 0.95, 0.08), steel, 0, 15.55, 0));
    for (const s of [-1, 1]) {
      const z = s * 0.44;
      g.add(mesh(cube(2.3, 0.36, 0.16), cyan, -0.45, 13.2, z));
      g.add(mesh(place(cube(1.65, 0.36, 0.16), 0, 0, -0.75), cyan, 0.85, 13.72, z));
      g.add(mesh(place(cube(1.65, 0.36, 0.16), 0, 0, 0.75), cyan, 0.85, 12.68, z));
      for (let b = 0; b < 3; b++) {
        g.add(mesh(cube(0.24, 1.35 - b * 0.25, 0.16), pink, -1.75 + b * 0.4, 13.2, z));
      }
    }
    g.add(mesh(cyl(0.14, 0.18, 1.2, 8), steel, 0, 16.25, 0));
  } else if (k === 1) {
    // 1: Ramen bowl sign
    g.add(place(mesh(cyl(2.2, 2.2, 0.7, 14), dark, 0, 13.2, 0), Math.PI / 2, 0, 0));
    g.add(mesh(ring(2.22, 0.14, 14), pink, 0, 13.2, 0));
    for (const s of [-1, 1]) {
      const z = s * 0.42;
      g.add(mesh(place(ring(1.15, 0.14, 12, Math.PI), 0, 0, Math.PI), orange, 0, 12.95, z));
      g.add(mesh(cube(2.4, 0.22, 0.16), amber, 0, 12.95, z));
      g.add(mesh(cube(1.1, 0.2, 0.16), orange, 0, 11.75, z));
      g.add(mesh(place(cube(2.0, 0.14, 0.14), 0, 0, 0.26), cyan, 0.25, 13.65, z));
      g.add(mesh(place(cube(2.0, 0.14, 0.14), 0, 0, 0.12), cyan, 0.25, 13.92, z));
      g.add(mesh(wire([[-0.55, 14.1, z], [-0.4, 14.5, z], [-0.65, 14.9, z]], 0.08, 8, 6), amber));
      g.add(mesh(wire([[0.25, 14.15, z], [0.4, 14.55, z], [0.15, 14.95, z]], 0.08, 8, 6), amber));
    }
    g.add(mesh(cyl(0.12, 0.12, 1.35, 8), steel, 0, 16.05, 0));
  } else if (k === 2) {
    // 2: Cyber Cat face sign
    g.add(mesh(box(4.2, 3.8, 0.72, 0.3), dark, 0, 13.1, 0));
    for (const sx of [-1.45, 1.45]) {
      g.add(mesh(cyl(0.12, 0.75, 1.55, 8), dark, sx, 15.6, 0));
      g.add(mesh(cyl(0.08, 0.45, 1.05, 8), pink, sx, 15.55, 0.36));
      g.add(mesh(cyl(0.08, 0.45, 1.05, 8), pink, sx, 15.55, -0.36));
    }
    for (const s of [-1, 1]) {
      const z = s * 0.42;
      for (const sx of [-0.92, 0.92]) {
        g.add(mesh(place(cube(0.75, 0.22, 0.16), 0, 0, sx > 0 ? 0.32 : -0.32), cyan, sx, 13.55, z));
        for (const wy of [12.75, 12.35]) {
          g.add(mesh(place(cube(0.95, 0.12, 0.14), 0, 0, wy > 12.5 ? -sx * 0.12 : sx * 0.12), pink, sx * 1.48, wy, z));
        }
      }
      g.add(mesh(cyl(0.24, 0.04, 0.34, 8), amber, 0, 12.75, z));
      g.add(mesh(place(ring(0.35, 0.08, 10, Math.PI), 0, 0, Math.PI), amber, -0.35, 12.3, z));
      g.add(mesh(place(ring(0.35, 0.08, 10, Math.PI), 0, 0, Math.PI), amber, 0.35, 12.3, z));
    }
  } else if (k === 3) {
    // 3: Lightning bolt sign
    g.add(mesh(box(3.8, 6.2, 0.72, 0.14), dark, 0, 13.5, 0));
    g.add(mesh(box(4.0, 0.28, 0.9, 0.08), steel, 0, 16.65, 0));
    g.add(mesh(box(4.0, 0.28, 0.9, 0.08), steel, 0, 10.35, 0));
    for (const sx of [-2.05, 2.05]) {
      g.add(mesh(cyl(0.16, 0.16, 4.8, 8), purple, sx, 13.5, 0));
    }
    for (const s of [-1, 1]) {
      const z = s * 0.42;
      g.add(mesh(place(cube(0.55, 2.4, 0.18), 0, 0, -0.45), amber, 0.35, 14.8, z));
      g.add(mesh(cube(1.85, 0.45, 0.18), amber, 0, 13.6, z));
      g.add(mesh(place(cube(0.55, 2.4, 0.18), 0, 0, -0.45), cyan, -0.35, 12.4, z));
    }
  } else if (k === 4) {
    // 4: Cyber Eye sign
    g.add(mesh(box(4.6, 3.2, 0.72, 0.22), dark, 0, 13.2, 0));
    for (const s of [-1, 1]) {
      const z = s * 0.42;
      g.add(mesh(place(ring(1.85, 0.14, 14, Math.PI * 0.8), 0, 0, Math.PI * 0.1), purple, 0, 12.45, z));
      g.add(mesh(place(ring(1.85, 0.14, 14, Math.PI * 0.8), 0, 0, Math.PI * 1.1), purple, 0, 13.95, z));
      g.add(mesh(ring(0.75, 0.14, 14), cyan, 0, 13.2, z));
      g.add(mesh(box(0.24, 0.88, 0.18), pink, 0, 13.2, z));
      for (let i = -1; i <= 1; i++) {
        g.add(mesh(place(cube(0.14, 0.75, 0.14), 0, 0, -i * 0.38), cyan, i * 0.9, 14.95, z));
      }
    }
    g.add(mesh(cyl(0.14, 0.2, 1.8, 8), steel, 0, 15.85, 0));
  } else {
    // 5: Stacked made-up geometric glyphs sign
    const tiers = [
      { y: 15.1, col: pink, gType: 0 },
      { y: 12.5, col: cyan, gType: 1 },
      { y: 9.9, col: lime, gType: 2 },
    ];
    g.add(mesh(box(3.4, 7.8, 0.78, 0.14), dark, 0, 12.5, 0));
    g.add(mesh(box(3.75, 0.35, 1.05, 0.08), steel, 0, 16.55, 0));
    for (const t of tiers) {
      g.add(mesh(box(3.6, 0.2, 0.92, 0.06), steel, 0, t.y - 1.25, 0));
      for (const s of [-1, 1]) {
        const z = s * 0.44;
        if (t.gType === 0) {
          g.add(mesh(cube(1.8, 0.22, 0.16), t.col, 0, t.y + 0.55, z));
          g.add(mesh(cube(0.22, 1.35, 0.16), t.col, -0.55, t.y - 0.05, z));
          g.add(mesh(cube(0.22, 1.35, 0.16), t.col, 0.55, t.y - 0.05, z));
          g.add(mesh(cube(1.3, 0.2, 0.16), amber, 0, t.y - 0.1, z));
        } else if (t.gType === 1) {
          g.add(mesh(ring(0.62, 0.12, 10), t.col, 0, t.y + 0.1, z));
          g.add(mesh(cube(1.9, 0.2, 0.16), t.col, 0, t.y - 0.65, z));
          g.add(mesh(cube(0.22, 1.5, 0.16), t.col, 0, t.y + 0.05, z));
        } else {
          g.add(mesh(cube(1.7, 0.22, 0.16), t.col, 0, t.y + 0.55, z));
          g.add(mesh(place(cube(1.7, 0.22, 0.16), 0, 0, 0.55), t.col, 0, t.y, z));
          g.add(mesh(cube(1.7, 0.22, 0.16), t.col, 0, t.y - 0.55, z));
        }
      }
    }
  }

  return g;
}

/**
 * Cyberpunk street lamp with a glowing halo ring of light and a hanging cable box.
 * Dimensions: 5 wide, 5 deep, 17 high.
 */
export function lamp() {
  const g = new THREE.Group();

  const body = paint('#1d2347', { rough: 0.45, metal: 0.55 });
  const dark = paint('#141a33', { rough: 0.5, metal: 0.5 });
  const steel = paint('#57658a', { rough: 0.3, metal: 0.85 });
  const cyan = paint('#00e5ff', { rough: 0.25, glow: 1.5 });
  const amber = paint('#ffb000', { rough: 0.3, glow: 1.35 });
  const purple = paint('#9d5cff', { rough: 0.35, glow: 1.2 });

  // Heavy chamfered plinth touching y = 0 (at x = 0, z = -0.5)
  g.add(mesh(box(2.4, 0.65, 2.4, 0.12), dark, 0, 0.325, -0.5));
  g.add(mesh(cyl(0.62, 0.82, 0.9, 8), body, 0, 1.1, -0.5));
  g.add(mesh(cyl(0.32, 0.44, 13.4, 10), body, 0, 8.2, -0.5));

  // Decorative collar rings along pole
  for (const ry of [4.2, 10.6, 14.5]) {
    g.add(mesh(cyl(0.46, 0.46, 0.28, 10), steel, 0, ry, -0.5));
  }

  // Hanging cable junction box on side bracket (x = 1.15, max x = 1.85 <= 2.5)
  g.add(mesh(cube(1.25, 0.24, 0.26), steel, 0.62, 9.8, -0.5));
  g.add(mesh(cube(1.25, 0.24, 0.26), steel, 0.62, 7.6, -0.5));
  g.add(mesh(box(1.32, 2.35, 1.2, 0.1), dark, 1.2, 8.7, -0.5));
  g.add(mesh(cube(0.14, 1.85, 0.72), steel, 1.86, 8.7, -0.5));
  g.add(mesh(cube(0.85, 0.16, 0.12), amber, 1.2, 9.3, 0.12));
  g.add(mesh(cube(0.85, 0.16, 0.12), cyan, 1.2, 8.95, 0.12));
  // Hanging drooping power cables under and into box
  g.add(mesh(wire([[0.25, 7.4, -0.5], [0.55, 6.2, -0.15], [1.05, 6.3, -0.35], [1.2, 7.5, -0.45]], 0.08, 14, 6), dark));
  g.add(mesh(wire([[0.22, 10.5, -0.5], [0.85, 10.2, -0.15], [1.2, 9.85, -0.4]], 0.07, 10, 6), purple));

  // Sweeping upper gooseneck arm curving forward to (0, 15.8, 0.3)
  g.add(mesh(wire([[0, 14.5, -0.5], [0, 16.05, -0.35], [0, 16.35, 0.25]], 0.26, 12, 8), body));
  g.add(mesh(cyl(0.45, 0.38, 0.4, 10), steel, 0, 16.18, 0.25));

  // Horizontal halo ring of light (r = 1.9, outer ~2.1 => z max 2.35 <= 2.5, |x| <= 2.15 <= 2.5)
  const halo = new THREE.Group();
  halo.position.set(0, 15.72, 0.25);
  halo.add(place(mesh(ring(1.92, 0.2, 14), dark), Math.PI / 2, 0, 0));
  halo.add(place(mesh(ring(1.62, 0.16, 14), cyan), Math.PI / 2, 0, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    halo.add(place(mesh(cube(0.2, 0.22, 1.85), steel, Math.sin(a) * 0.95, 0.15, Math.cos(a) * 0.95), 0, a, 0));
  }
  halo.add(mesh(cyl(0.55, 0.42, 0.36, 10), dark, 0, 0.3, 0));
  halo.add(mesh(cyl(0.18, 0.24, 0.45, 8), purple, 0, 0.68, 0));
  halo.add(mesh(ball(0.18, 8, 8), amber, 0, 0.98, 0));
  g.add(halo);

  return g;
}

/**
 * Friendly round cyberpunk police robot with blue and red light bar.
 * Dimensions: 9 wide, 8 deep, 15 high.
 */
export function robotCop() {
  const g = new THREE.Group();

  const navy = paint('#141a33', { rough: 0.38, metal: 0.5, coat: 0.4 });
  const blueArmor = paint('#1d2347', { rough: 0.35, metal: 0.45, coat: 0.5 });
  const violet = paint('#3a2f5e', { rough: 0.4, metal: 0.4 });
  const steel = paint('#6d7ba1', { rough: 0.28, metal: 0.85 });
  const visor = paint('#0e1326', { rough: 0.12, coat: 0.95 });
  const cyan = paint('#00e5ff', { rough: 0.25, glow: 1.45 });
  const policeBlue = paint('#00a6ff', { rough: 0.25, glow: 1.5 });
  const policeRed = paint('#ff2a3c', { rough: 0.25, glow: 1.5 });
  const amber = paint('#ffb000', { rough: 0.3, glow: 1.2 });

  // Two chunky rounded boots touching y = 0 + glowing sole strips
  for (const sx of [-1.35, 1.35]) {
    g.add(mesh(box(1.75, 0.95, 2.65, 0.32), navy, sx, 0.475, 0.25));
    g.add(mesh(cube(1.62, 0.12, 2.48), cyan, sx, 0.14, 0.25));
    // Stout round legs
    g.add(mesh(cyl(0.68, 0.78, 2.95, 12), blueArmor, sx, 2.35, 0));
    g.add(mesh(ball(0.72, 10, 8), steel, sx, 2.55, 0.15));
  }

  // Pelvis & tactical utility belt
  g.add(mesh(box(4.2, 1.15, 3.3, 0.35), navy, 0, 4.35, 0));
  g.add(mesh(cyl(2.25, 2.15, 0.65, 14), steel, 0, 4.95, 0));
  g.add(mesh(box(1.0, 0.62, 0.3, 0.08), amber, 0, 4.95, 2.2));

  // Big friendly round armored torso (y = 5.1..10.6)
  g.add(mesh(ball(2.75, 14, 12).scale(1.02, 1.04, 0.92), blueArmor, 0, 7.8, 0));
  g.add(mesh(box(3.3, 2.8, 1.2, 0.35), steel, 0, 8.2, 1.75));
  // Glowing chest badge & status core
  g.add(mesh(cyl(0.58, 0.58, 0.22, 8), navy, 0, 8.35, 2.34));
  g.add(place(mesh(cyl(0.42, 0.42, 0.24, 8), cyan, 0, 8.35, 2.38), Math.PI / 2, 0, 0));
  g.add(mesh(cube(1.8, 0.22, 0.14), amber, 0, 7.25, 2.36));

  // Back power pack & radiator vents (z down to -3.3 >= -4.0)
  g.add(mesh(box(3.1, 3.4, 1.25, 0.24), navy, 0, 7.9, -2.55));
  for (let i = 0; i < 3; i++) {
    g.add(mesh(cube(2.2, 0.22, 0.16), steel, 0, 7.0 + i * 0.72, -3.2));
  }
  g.add(mesh(cyl(0.32, 0.32, 0.6, 8), cyan, -0.9, 9.75, -2.55));
  g.add(mesh(cyl(0.32, 0.32, 0.6, 8), policeRed, 0.9, 9.75, -2.55));

  // Round toy arms & gauntlets (|x| <= 4.2 <= 4.5)
  for (const sx of [-1, 1]) {
    g.add(mesh(ball(0.82, 10, 8), violet, sx * 2.95, 9.45, 0));
    g.add(place(mesh(cyl(0.55, 0.62, 2.2, 10), blueArmor, sx * 3.45, 7.85, 0.2), -0.25, 0, -sx * 0.18));
    g.add(mesh(ball(0.68, 10, 8), navy, sx * 3.65, 6.55, 0.48));
  }
  // Glowing cyber traffic baton held in right hand (+x)
  g.add(place(mesh(cyl(0.16, 0.16, 0.75, 8), steel, 3.65, 6.45, 1.05), Math.PI / 2 - 0.25, 0, 0));
  g.add(place(mesh(cyl(0.19, 0.15, 1.8, 8), cyan, 3.65, 6.75, 2.2), Math.PI / 2 - 0.25, 0, 0));

  // Big friendly round helmet head (y = 10.6..13.85)
  g.add(mesh(cyl(1.15, 1.35, 0.7, 12), steel, 0, 10.55, 0));
  g.add(mesh(ball(1.82, 14, 10).scale(1.06, 0.92, 1.0), blueArmor, 0, 12.15, 0.05));
  g.add(mesh(box(2.75, 1.55, 1.2, 0.42), visor, 0, 12.15, 1.15));
  // Friendly glowing eyes & happy visor bar
  for (const sx of [-0.68, 0.68]) {
    g.add(mesh(box(0.42, 0.56, 0.15, 0.12), cyan, sx, 12.25, 1.75));
  }
  g.add(mesh(cube(0.85, 0.12, 0.12), cyan, 0, 11.68, 1.74));

  // Side ear comms pods
  for (const sx of [-1, 1]) {
    g.add(place(mesh(cyl(0.55, 0.55, 0.45, 10), steel, sx * 1.98, 12.15, 0.05), 0, 0, Math.PI / 2));
    g.add(mesh(cyl(0.08, 0.1, 1.2, 8), steel, sx * 2.1, 13.0, 0.05));
  }

  // Blue and red police light bar on top of helmet (y = 13.8..14.85 <= 15.0)
  g.add(mesh(box(2.9, 0.26, 1.05, 0.08), navy, 0, 13.9, 0.05));
  g.add(mesh(box(1.12, 0.68, 0.9, 0.16), policeBlue, -0.82, 14.32, 0.05));
  g.add(mesh(box(0.48, 0.64, 0.88, 0.08), steel, 0, 14.3, 0.05));
  g.add(mesh(box(1.12, 0.68, 0.9, 0.16), policeRed, 0.82, 14.32, 0.05));
  g.add(mesh(cyl(0.06, 0.09, 0.5, 8), steel, 0, 14.72, 0.05));

  return g;
}

/**
 * Cyberpunk flying taxi long along z, with glowing underside and bottom resting at y = 0.
 * Dimensions: 10 wide, 20 deep, 6 high.
 */
export function hoverCar(tint = '#ff2d95') {
  const g = new THREE.Group();

  const body = paint('#1d2347', { rough: 0.32, metal: 0.55, coat: 0.55 });
  const dark = paint('#141a33', { rough: 0.45, metal: 0.5 });
  const violet = paint('#3a2f5e', { rough: 0.35, metal: 0.45, coat: 0.4 });
  const steel = paint('#657499', { rough: 0.28, metal: 0.88 });
  const glass = paint('#1b3c5e', { rough: 0.08, coat: 0.95, glow: 0.45 });
  const glowTint = paint(tint, { rough: 0.3, glow: 1.35 });
  const cyan = paint('#00e5ff', { rough: 0.28, glow: 1.4 });
  const amber = paint('#ffb000', { rough: 0.3, glow: 1.25 });
  const red = paint('#ff5a36', { rough: 0.3, glow: 1.4 });

  // Grounded hover landing skids & glowing underside chassis strips (bottom strictly at y = 0)
  for (const sx of [-2.05, 2.05]) {
    g.add(mesh(box(0.55, 0.36, 13.8, 0.1), dark, sx, 0.18, -0.2));
  }
  g.add(mesh(box(4.8, 0.28, 15.0, 0.08), dark, 0, 0.42, -0.1));
  g.add(mesh(box(3.2, 0.14, 12.6, 0.04), cyan, 0, 0.24, -0.1));

  // Main sleek armored taxi hull (z: -9.7..+9.7, total length 19.4 <= 20)
  g.add(mesh(box(5.6, 1.9, 17.6, 0.42), body, 0, 1.65, -0.1));
  // Tapered front wedge nose (+z)
  const nose = taper(box(5.2, 1.55, 2.6, 0.32), 0.72, 0.65);
  g.add(mesh(nose, violet, 0, 1.55, 8.4));
  // Armored front bumper & quad headlights
  g.add(mesh(box(5.4, 0.55, 0.65, 0.16), dark, 0, 0.85, 9.5));
  for (const sx of [-1.85, -1.2, 1.2, 1.85]) {
    g.add(mesh(box(0.5, 0.32, 0.18, 0.06), Math.abs(sx) > 1.5 ? cyan : amber, sx, 1.45, 9.68));
  }

  // Side taxi checker blocks & glowing accent stripes
  for (const sx of [-2.86, 2.86]) {
    g.add(mesh(cube(0.14, 0.14, 14.5), glowTint, sx, 1.25, -0.2));
    for (let i = 0; i < 8; i++) {
      g.add(mesh(cube(0.16, 0.32, 0.75), i % 2 === 0 ? amber : dark, sx, 1.88, -4.6 + i * 1.25));
    }
  }

  // 4 vectored hover-thruster pods (|x| <= 4.85 <= 5.0, bottom at y = 0.04)
  for (const sx of [-1, 1]) {
    for (const sz of [-5.2, 5.0]) {
      const px = sx * 3.8;
      g.add(mesh(box(1.25, 0.55, 1.4, 0.1), steel, sx * 2.95, 1.55, sz));
      g.add(mesh(cyl(1.05, 1.05, 1.55, 12), dark, px, 0.82, sz));
      g.add(place(mesh(ring(1.06, 0.12, 12), violet, px, 1.25, sz), Math.PI / 2, 0, 0));
      // Bright glowing underside thruster disc at bottom of pod
      g.add(mesh(cyl(0.88, 0.88, 0.16, 12), cyan, px, 0.12, sz));
      g.add(mesh(cyl(0.45, 0.45, 0.25, 10), glowTint, px, 1.62, sz));
    }
  }

  // Bubble canopy cabin (y = 2.6..4.75) & glowing hood intake bar
  const cabin = taper(box(4.6, 2.15, 7.6, 0.36), 0.76, 0.72);
  g.add(mesh(cabin, glass, 0, 3.65, -0.4));
  g.add(mesh(box(3.55, 0.32, 5.5, 0.14), body, 0, 4.72, -0.45));
  for (const sx of [-1.7, 1.7]) {
    g.add(mesh(place(box(0.24, 2.2, 0.28, 0.06), -0.48, 0, sx * 0.18), dark, sx * 1.15, 3.65, 2.55));
  }
  g.add(mesh(cube(2.4, 0.22, 0.18), cyan, 0, 1.85, 9.52));

  // Rooftop glowing taxi light box (y up to 5.88 <= 6.0)
  g.add(mesh(box(2.2, 0.88, 1.2, 0.14), dark, 0, 5.32, 0.2));
  g.add(mesh(box(1.9, 0.62, 1.28, 0.08), amber, 0, 5.32, 0.2));
  g.add(mesh(cube(1.2, 0.18, 1.34), dark, 0, 5.32, 0.2));

  // Rear twin tailfins, radiator grill & glowing rear exhaust thrusters (z down to -9.7)
  for (const sx of [-2.25, 2.25]) {
    const fin = slab([[0, 0], [3.2, 0], [2.4, 2.5], [0.4, 2.2]], 0.32, 0.04);
    fin.rotateY(Math.PI / 2);
    g.add(mesh(fin, violet, sx - 0.16, 2.45, -5.8));
    g.add(mesh(cube(0.14, 1.8, 0.16), glowTint, sx, 3.85, -8.55));
  }
  g.add(mesh(box(4.8, 1.3, 0.7, 0.14), dark, 0, 1.75, -9.15));
  for (const ex of [-1.45, 0, 1.45]) {
    g.add(place(mesh(cyl(0.55, 0.45, 0.65, 10), steel, ex, 1.75, -9.4), Math.PI / 2, 0, 0));
    g.add(place(mesh(cyl(0.38, 0.38, 0.2, 10), red, ex, 1.75, -9.65), Math.PI / 2, 0, 0));
  }

  return g;
}

/**
 * Quad-rotor cyberpunk surveillance drone with one big eye and a glowing underside.
 * Dimensions: 7 wide, 7 deep, 3.5 high.
 */
export function drone() {
  const g = new THREE.Group();

  const body = paint('#1d2347', { rough: 0.35, metal: 0.5, coat: 0.45 });
  const dark = paint('#141a33', { rough: 0.45, metal: 0.5 });
  const violet = paint('#3a2f5e', { rough: 0.4, metal: 0.4 });
  const steel = paint('#68769c', { rough: 0.28, metal: 0.88 });
  const cyan = paint('#00e5ff', { rough: 0.25, glow: 1.45 });
  const pink = paint('#ff2d95', { rough: 0.25, glow: 1.4 });
  const lime = paint('#7cff5b', { rough: 0.3, glow: 1.2 });
  const amber = paint('#ffb000', { rough: 0.3, glow: 1.35 });

  // Protective landing skids touching y = 0
  for (const sx of [-1.35, 1.35]) {
    g.add(mesh(box(0.26, 0.22, 3.4, 0.06), dark, sx, 0.11, 0));
    g.add(mesh(place(cyl(0.1, 0.12, 0.85, 8), 0, 0, sx > 0 ? 0.35 : -0.35), steel, sx * 0.85, 0.48, 0.95));
    g.add(mesh(place(cyl(0.1, 0.12, 0.85, 8), 0, 0, sx > 0 ? 0.35 : -0.35), steel, sx * 0.85, 0.48, -0.95));
  }

  // Glowing underside scanner dome & ring (y = 0.2..0.7)
  g.add(mesh(cyl(1.05, 0.85, 0.28, 12), dark, 0, 0.65, 0));
  g.add(mesh(ball(0.72, 10, 8).scale(1, 0.52, 1), cyan, 0, 0.46, 0));
  g.add(place(mesh(ring(0.86, 0.075, 12), pink, 0, 0.52, 0), Math.PI / 2, 0, 0));

  // Central ovoid armored chassis (y = 0.7..2.75)
  g.add(mesh(box(2.75, 1.55, 3.2, 0.42), body, 0, 1.62, -0.1));
  g.add(mesh(box(2.15, 0.45, 2.4, 0.18), violet, 0, 2.55, -0.15));

  // One big front eye (+z)
  g.add(place(mesh(cyl(0.82, 0.88, 0.55, 12), dark, 0, 1.62, 1.48), Math.PI / 2, 0, 0));
  g.add(mesh(ring(0.72, 0.09, 12), steel, 0, 1.62, 1.72));
  g.add(mesh(ball(0.58, 10, 8).scale(1, 1, 0.55), cyan, 0, 1.62, 1.65));
  g.add(mesh(ball(0.24, 8, 8).scale(1, 1, 0.6), amber, 0, 1.62, 1.88));

  // Rear battery & charge indicator bars (-z)
  g.add(mesh(box(1.7, 0.95, 0.7, 0.12), dark, 0, 1.58, -1.75));
  for (let i = 0; i < 3; i++) {
    g.add(mesh(cube(0.32, 0.52, 0.1), lime, -0.45 + i * 0.45, 1.58, -2.1));
  }
  for (const ax of [-0.55, 0.55]) {
    g.add(mesh(cyl(0.05, 0.07, 0.95, 8), steel, ax, 2.95, -1.3));
    g.add(mesh(ball(0.09, 8, 8), pink, ax, 3.4, -1.3));
  }

  // Four diagonal arms & ducted rotors (|x|, |z| <= 3.25 <= 3.5, y <= 2.9)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const rx = sx * 2.02;
      const rz = sz * 2.02;
      g.add(mesh(wire([[sx * 0.9, 1.85, sz * 0.9], [rx, 2.15, rz]], 0.16, 6, 6), steel));
      g.add(place(mesh(ring(1.08, 0.13, 12), dark, rx, 2.25, rz), Math.PI / 2, 0, 0));
      g.add(place(mesh(ring(1.16, 0.05, 12), sz > 0 ? cyan : pink, rx, 2.25, rz), Math.PI / 2, 0, 0));
      g.add(mesh(cyl(0.24, 0.24, 0.46, 8), violet, rx, 2.3, rz));
      for (let b = 0; b < 3; b++) {
        g.add(place(mesh(cube(0.2, 0.06, 1.75), steel, rx, 2.35, rz), 0, (b / 3) * Math.PI + sx * sz * 0.4, 0));
      }
    }
  }

  return g;
}

/**
 * Stack of cyberpunk chemical drums and armored crates with glowing liquid.
 * Dimensions: 9 wide, 7 deep, 7 high.
 */
export function barrels() {
  const g = new THREE.Group();

  const navy = paint('#1d2347', { rough: 0.45, metal: 0.5 });
  const dark = paint('#141a33', { rough: 0.55, metal: 0.5 });
  const blue = paint('#2a2f55', { rough: 0.42, metal: 0.45 });
  const violet = paint('#3a2f5e', { rough: 0.42, metal: 0.45 });
  const steel = paint('#5f6d91', { rough: 0.3, metal: 0.85 });
  const glass = paint('#1c3c5c', { rough: 0.1, coat: 0.9, glow: 0.4 });
  const slime = paint('#7cff5b', { rough: 0.28, glow: 1.4 });
  const cyan = paint('#00e5ff', { rough: 0.3, glow: 1.35 });
  const amber = paint('#ffb000', { rough: 0.35, glow: 1.15 });
  const orange = paint('#ff5a36', { rough: 0.32, glow: 1.25 });

  // Heavy steel pallet base touching y = 0 (8.4 x 6.4)
  g.add(mesh(box(8.4, 0.42, 6.4, 0.08), dark, 0, 0.21, 0));
  for (let i = 0; i < 6; i++) {
    g.add(mesh(cube(0.75, 0.16, 0.12), i % 2 === 0 ? amber : dark, -2.5 + i * 1.0, 0.21, 3.21));
    g.add(mesh(cube(0.75, 0.16, 0.12), i % 2 === 0 ? amber : dark, -2.5 + i * 1.0, 0.21, -3.21));
  }

  // Helper to build a ribbed chemical drum
  const addDrum = (dx, dy, dz, h, rad, drumMat, stripeMat) => {
    const d = new THREE.Group();
    d.position.set(dx, dy, dz);
    d.add(mesh(cyl(rad, rad, h, 12), drumMat, 0, h / 2, 0));
    for (const ry of [0.12, h * 0.34, h * 0.66, h - 0.12]) {
      d.add(place(mesh(ring(rad + 0.03, 0.07, 12), steel, 0, ry, 0), Math.PI / 2, 0, 0));
    }
    d.add(mesh(cyl(rad + 0.02, rad + 0.02, h * 0.24, 12), stripeMat, 0, h * 0.5, 0));
    return d;
  };

  // Drum 1: Tall upright drum with glowing green liquid rim & gauge strip (back-left)
  const d1 = addDrum(-2.45, 0.42, -1.25, 3.9, 1.12, blue, amber);
  d1.add(mesh(cyl(0.95, 0.95, 0.14, 10), slime, 0, 3.88, 0));
  d1.add(mesh(ball(0.28, 8, 8), slime, 0.32, 4.02, 0.2));
  d1.add(mesh(ball(0.2, 8, 8), slime, -0.35, 3.98, -0.25));
  d1.add(mesh(cube(0.24, 2.2, 0.16), slime, 0.2, 2.1, 1.1));
  g.add(d1);

  // Drum 2: Upright sealed drum with glowing cyan valve (front-left)
  const d2 = addDrum(-2.55, 0.42, 1.35, 3.35, 1.05, violet, cyan);
  d2.add(mesh(cyl(0.25, 0.25, 0.35, 8), steel, 0.35, 3.5, 0.25));
  d2.add(mesh(cyl(0.18, 0.18, 0.12, 8), cyan, 0.35, 3.7, 0.25));
  g.add(d2);

  // Drum 3: Horizontal leaking drum on cradle dripping glowing green puddle (front-center)
  g.add(mesh(box(2.3, 0.45, 1.6, 0.06), steel, 0.4, 0.62, 1.65));
  const d3 = addDrum(0, 0, 0, 2.75, 0.92, navy, orange);
  d3.rotation.z = -Math.PI / 2;
  d3.position.set(-0.95, 1.68, 1.65);
  g.add(d3);
  g.add(mesh(cyl(0.85, 0.95, 0.08, 10), slime, 1.85, 0.46, 1.85));
  g.add(mesh(wire([[1.75, 1.45, 1.65], [1.9, 1.05, 1.75], [1.85, 0.48, 1.85]], 0.1, 8, 6), slime));

  // Large armored cargo crate (right-back)
  g.add(mesh(box(3.4, 2.5, 2.7, 0.12), navy, 2.15, 1.67, -1.15));
  g.add(mesh(box(3.55, 0.3, 2.85, 0.08), steel, 2.15, 2.8, -1.15));
  g.add(mesh(cube(2.2, 0.22, 0.14), orange, 2.15, 1.7, 0.24));
  g.add(mesh(cube(2.2, 0.22, 0.14), orange, 2.15, 1.7, -2.54));

  // Stacked hazard crate & caged glowing bio-liquid tank on top (y up to 6.88 <= 7.0)
  g.add(mesh(box(2.3, 1.65, 1.95, 0.1), violet, 2.2, 3.72, -1.15));
  g.add(mesh(cube(0.14, 0.9, 1.4), cyan, 3.38, 3.72, -1.15));
  g.add(mesh(cyl(0.75, 0.75, 0.24, 10), steel, 2.2, 4.66, -1.15));
  g.add(mesh(cyl(0.58, 0.58, 1.55, 12), slime, 2.2, 5.55, -1.15));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    g.add(mesh(cyl(0.06, 0.06, 1.6, 8), steel, 2.2 + Math.cos(a) * 0.68, 5.55, -1.15 + Math.sin(a) * 0.68));
  }
  g.add(mesh(cyl(0.78, 0.78, 0.3, 10), dark, 2.2, 6.48, -1.15));
  g.add(mesh(cyl(0.28, 0.28, 0.18, 8), amber, 2.2, 6.72, -1.15));

  // Hose connecting sealed drum to cargo crate
  g.add(mesh(wire([[-2.2, 3.7, 1.6], [-0.4, 3.1, 0.4], [1.1, 2.6, -0.4]], 0.08, 10, 6), dark));

  return g;
}

/**
 * Cyberpunk glass phone booth with neon roof and internal glowing payphone.
 * Dimensions: 6 wide, 6 deep, 13 high.
 */
export function phoneBooth() {
  const g = new THREE.Group();

  const body = paint('#1d2347', { rough: 0.42, metal: 0.55 });
  const dark = paint('#141a33', { rough: 0.5, metal: 0.55 });
  const steel = paint('#657399', { rough: 0.28, metal: 0.88 });
  const glass = paint('#1a4a6e', { rough: 0.08, coat: 0.95, glow: 0.42 });
  const cyan = paint('#00e5ff', { rough: 0.28, glow: 1.4 });
  const pink = paint('#ff2d95', { rough: 0.28, glow: 1.4 });
  const amber = paint('#ffb000', { rough: 0.3, glow: 1.25 });

  // Heavy steel plinth touching y = 0 & entry ramp at +z (z <= 2.95)
  g.add(mesh(box(5.2, 0.7, 5.2, 0.12), dark, 0, 0.35, 0));
  g.add(mesh(box(3.4, 0.35, 0.68, 0.08), steel, 0, 0.175, 2.55));
  g.add(mesh(cube(3.2, 0.1, 0.1), cyan, 0, 0.38, 2.88));

  // 4 corner structural columns with vertical glowing neon edge strips
  for (const cx of [-2.15, 2.15]) {
    for (const cz of [-2.15, 2.15]) {
      g.add(mesh(box(0.5, 9.8, 0.5, 0.08), body, cx, 5.6, cz));
      g.add(mesh(cube(0.14, 9.0, 0.14), cyan, cx * 1.09, 5.6, cz * 1.09));
    }
  }

  // Horizontal mid-rails & top transom ring
  for (const ry of [1.2, 4.4, 9.8]) {
    g.add(mesh(cube(4.6, 0.22, 0.22), steel, 0, ry, -2.15));
    g.add(mesh(cube(0.22, 0.22, 4.6), steel, -2.15, ry, 0));
    g.add(mesh(cube(0.22, 0.22, 4.6), steel, 2.15, ry, 0));
  }
  g.add(mesh(cube(4.6, 0.28, 0.28), steel, 0, 9.8, 2.15));

  // Glass panes on back & both sides, plus open-door sidelights on front (+z)
  g.add(mesh(cube(3.9, 8.8, 0.1), glass, 0, 5.5, -2.12));
  for (const sx of [-2.12, 2.12]) {
    g.add(mesh(cube(0.1, 8.8, 3.9), glass, sx, 5.5, 0));
  }
  for (const sx of [-1.45, 1.45]) {
    g.add(mesh(cube(1.0, 8.5, 0.1), glass, sx, 5.4, 2.12));
  }

  // Internal cyber payphone terminal mounted on back interior wall (visible through +z)
  g.add(mesh(box(1.9, 3.2, 0.7, 0.1), dark, 0, 5.2, -1.62));
  g.add(mesh(box(1.45, 1.15, 0.14, 0.05), cyan, 0, 5.85, -1.24));
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      g.add(mesh(cube(0.22, 0.22, 0.12), amber, -0.35 + c * 0.35, 4.85 - r * 0.34, -1.22));
    }
  }
  g.add(mesh(box(0.32, 1.35, 0.3, 0.08), pink, -0.75, 5.15, -1.16));
  g.add(mesh(wire([[-0.75, 4.5, -1.16], [-0.5, 3.85, -1.0], [-0.2, 4.1, -1.25]], 0.05, 10, 6), steel));
  // Interior warm ceiling light disc
  g.add(mesh(cyl(0.85, 0.85, 0.18, 10), pink, 0, 10.35, 0));

  // Stepped glowing neon roof canopy (y = 10.45..12.95 <= 13.0, width/depth <= 5.8 <= 6.0)
  g.add(mesh(box(5.6, 0.65, 5.6, 0.14), dark, 0, 10.78, 0));
  g.add(mesh(cube(5.72, 0.18, 5.72), pink, 0, 10.78, 0));
  g.add(mesh(box(4.6, 0.6, 4.6, 0.12), body, 0, 11.4, 0));
  g.add(mesh(cube(4.72, 0.16, 4.72), cyan, 0, 11.4, 0));
  g.add(mesh(box(3.1, 0.45, 3.1, 0.1), steel, 0, 11.9, 0));

  // Rooftop neon handset icon + beacon antenna peaking at y = 12.92
  g.add(mesh(wire([[-1.1, 12.25, 0], [-0.5, 12.72, 0], [0.5, 12.72, 0], [1.1, 12.25, 0]], 0.14, 10, 6), pink));
  g.add(mesh(cyl(0.08, 0.12, 0.68, 8), steel, 1.8, 12.4, -1.8));
  g.add(mesh(ball(0.14, 8, 8), cyan, 1.8, 12.78, -1.8));

  return g;
}

/**
 * Artificial cyberpunk cherry tree made of twisted wires with glowing pink blossoms in a hex steel planter.
 * Dimensions: 11 wide, 11 deep, 17 high.
 */
export function tree() {
  const g = new THREE.Group();

  const planterMat = paint('#1d2347', { rough: 0.42, metal: 0.6 });
  const darkSteel = paint('#141a33', { rough: 0.5, metal: 0.55 });
  const wireMetal = paint('#57658a', { rough: 0.3, metal: 0.85 });
  const copper = paint('#7a4b5c', { rough: 0.35, metal: 0.8 });
  const cyan = paint('#00e5ff', { rough: 0.3, glow: 1.25 });
  const purple = paint('#9d5cff', { rough: 0.3, glow: 1.15 });
  const blossomHot = paint('#ff2d95', { rough: 0.3, glow: 1.3 });
  const blossomSoft = paint('#ff70b8', { rough: 0.35, glow: 1.05 });
  const blossomWarm = paint('#ff5a36', { rough: 0.35, glow: 1.1 });

  // Hexagonal steel planter touching y = 0 (r <= 3.7)
  g.add(mesh(cyl(3.65, 3.75, 0.6, 6), darkSteel, 0, 0.3, 0));
  g.add(mesh(cyl(3.25, 3.35, 1.75, 6), planterMat, 0, 1.45, 0));
  g.add(mesh(cyl(3.55, 3.45, 0.45, 6), wireMetal, 0, 2.48, 0));
  g.add(mesh(cyl(2.95, 2.95, 0.25, 6), darkSteel, 0, 2.58, 0));

  // Glowing corner strips on the 6 faces of the hex planter
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.add(mesh(cyl(0.08, 0.08, 1.5, 6), i % 2 === 0 ? cyan : purple, Math.sin(a) * 3.25, 1.45, Math.cos(a) * 3.25));
  }

  // Twisted multi-cable trunk rising from y = 2.5 to y = 9.0
  for (let i = 0; i < 5; i++) {
    const a0 = (i / 5) * Math.PI * 2;
    const pts = [];
    for (let s = 0; s <= 4; s++) {
      const t = s / 4;
      const a = a0 + t * 1.45;
      const r = 0.72 * (1 - t * 0.55) + 0.12;
      pts.push([Math.cos(a) * r, 2.5 + t * 6.8, Math.sin(a) * r]);
    }
    g.add(mesh(wire(pts, 0.22, 12, 6), i % 2 === 0 ? wireMetal : copper));
  }
  for (const cy of [4.2, 6.4, 8.2]) {
    g.add(place(mesh(ring(0.75 - (cy - 4) * 0.06, 0.09, 10), darkSteel, 0, cy, 0), Math.PI / 2, 0, 0));
  }

  // 10 sweeping wire branches fanning out into 3D canopy (blossoms stay within |x|, |z| <= 5.3, y <= 16.5)
  const branchSpecs = [
    [0, 1.0, 0, 0.0, 3.2, 15.3],
    [0.15, 0.7, 0.4, 2.6, 2.5, 13.7],
    [-0.15, 0.7, 0.4, -2.7, 2.4, 13.5],
    [0.15, 0.7, -0.4, 2.4, 2.6, 13.8],
    [-0.15, 0.7, -0.4, -2.5, 2.4, 13.4],
    [0.3, 0.5, 0.1, 3.6, 0.6, 11.4],
    [-0.3, 0.5, -0.1, -3.6, -0.7, 11.5],
    [0.1, 0.5, 0.35, -0.7, 3.6, 11.8],
    [-0.1, 0.5, -0.35, 0.8, -3.6, 11.6],
    [0.0, 0.9, 0.1, 1.0, -1.4, 15.0],
  ];

  const bMats = [blossomHot, blossomSoft, blossomWarm];
  branchSpecs.forEach((b, idx) => {
    const [sx, sy, sz, ex, ez, ey] = b;
    const midX = (sx + ex) * 0.52;
    const midZ = (sz + ez) * 0.52;
    const midY = 8.4 + sy * 2.2 + (ey - 10) * 0.35;
    g.add(mesh(wire([[sx * 0.4, 8.2, sz * 0.4], [midX, midY, midZ], [ex, ey, ez]], 0.13, 10, 6), idx % 2 === 0 ? wireMetal : purple));

    // Glowing pink blossom cluster (6 low-poly blossom buds per branch tip)
    for (let j = 0; j < 6; j++) {
      const phi = (j / 6) * Math.PI * 2 + idx * 0.9;
      const rad = 0.45 + ((j + idx) % 3) * 0.25;
      const bx = ex + Math.cos(phi) * rad;
      const bz = ez + Math.sin(phi) * rad;
      const by = ey + (((j % 3) - 1) * 0.38);
      const rBall = 0.46 + ((j * 3 + idx) % 3) * 0.12;
      g.add(mesh(ball(rBall, 7, 6), bMats[(j + idx) % 3], bx, by, bz));
    }
    // Secondary cluster halfway along branch
    const subX = ex * 0.72;
    const subZ = ez * 0.72;
    const subY = (midY + ey) * 0.5;
    for (let j = 0; j < 4; j++) {
      const phi = (j / 4) * Math.PI * 2 + idx * 0.5;
      g.add(mesh(ball(0.42, 7, 6), bMats[(j + idx + 1) % 3], subX + Math.cos(phi) * 0.45, subY + (j % 2) * 0.3, subZ + Math.sin(phi) * 0.45));
    }
  });

  return g;
}

/**
 * Tall cyberpunk radio mast with parabolic dishes, red aviation lamps and cables.
 * Dimensions: 9 wide, 9 deep, 30 high.
 */
export function antenna() {
  const g = new THREE.Group();

  const body = paint('#1d2347', { rough: 0.45, metal: 0.55 });
  const dark = paint('#141a33', { rough: 0.55, metal: 0.55 });
  const steel = paint('#657499', { rough: 0.3, metal: 0.85 });
  const dishMat = paint('#2a2f55', { rough: 0.35, metal: 0.65, coat: 0.35 });
  const cyan = paint('#00e5ff', { rough: 0.28, glow: 1.4 });
  const amber = paint('#ffb000', { rough: 0.3, glow: 1.3 });
  const redLamp = paint('#ff2a3c', { rough: 0.25, glow: 1.55 });
  const purple = paint('#9d5cff', { rough: 0.35, glow: 1.15 });

  // Armored equipment base bunker touching y = 0 (4.6 x 4.6) + 4 splayed anchor pads (|x|,|z| <= 3.9)
  g.add(mesh(box(4.6, 2.8, 4.6, 0.14), dark, 0, 1.4, 0));
  g.add(mesh(box(2.1, 1.8, 0.25, 0.06), steel, 0, 1.1, 2.28));
  g.add(mesh(cube(1.2, 0.24, 0.14), cyan, 0, 2.25, 2.34));
  g.add(mesh(cube(1.8, 0.22, 0.14), amber, 0, 1.9, -2.34));

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(mesh(box(1.1, 0.45, 1.1, 0.1), dark, sx * 3.15, 0.225, sz * 3.15));
      g.add(mesh(wire([[sx * 3.15, 0.4, sz * 3.15], [sx * 1.95, 3.0, sz * 1.95]], 0.22, 6, 6), steel));
    }
  }

  // Tapered 4-leg truss mast from y = 2.8 to y = 21.8
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(mesh(wire([[sx * 1.95, 2.8, sz * 1.95], [sx * 0.72, 21.8, sz * 0.72]], 0.15, 10, 6), body));
    }
  }

  // Horizontal truss collars & cross-braces at 6 levels
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const ly = 4.5 + t * 16.5;
    const span = (1.82 - t * 1.08) * 2;
    g.add(mesh(box(span + 0.3, 0.22, span + 0.3, 0.04), steel, 0, ly, 0));
    if (i % 2 === 1) {
      g.add(mesh(cube(span + 0.36, 0.12, 0.12), cyan, 0, ly, span * 0.5 + 0.14));
      g.add(mesh(cube(span + 0.36, 0.12, 0.12), cyan, 0, ly, -span * 0.5 - 0.14));
    }
  }

  // Two service platforms at y = 11.2 and y = 17.4
  for (const [py, pw] of [[11.2, 4.1], [17.4, 3.3]]) {
    g.add(mesh(box(pw, 0.35, pw, 0.1), dark, 0, py, 0));
    g.add(mesh(cube(pw + 0.12, 0.12, pw + 0.12), purple, 0, py, 0));
  }

  // Helper to build a 3D parabolic microwave dish
  const addDish = (dx, dy, dz, rx, ry, rad, hornCol) => {
    const d = new THREE.Group();
    d.position.set(dx, dy, dz);
    d.rotation.set(rx, ry, 0);
    const bowl = lathe([[0, 0], [rad * 0.48, 0.14], [rad * 0.85, 0.46], [rad, 0.78], [rad * 0.94, 0.82], [0, 0.08]], 14);
    bowl.rotateX(Math.PI / 2);
    d.add(mesh(bowl, dishMat));
    d.add(mesh(ring(rad * 0.97, 0.07, 14), steel, 0, 0, 0.78));
    d.add(mesh(place(cyl(0.08, 0.16, 1.35, 8), Math.PI / 2, 0, 0), steel, 0, 0, 0.75));
    d.add(mesh(ball(0.2, 8, 8), hornCol, 0, 0, 1.45));
    g.add(d);
  };

  // Three dishes facing different directions (max extent <= 4.1 <= 4.5)
  addDish(1.65, 13.4, 1.35, -0.25, 0.55, 1.75, cyan);
  addDish(-1.55, 16.2, 1.15, -0.18, -0.75, 1.5, amber);
  addDish(0, 19.6, -1.35, -0.2, Math.PI, 1.65, cyan);

  // Three sweeping cables climbing the mast
  g.add(mesh(wire([[1.1, 2.7, 1.2], [1.45, 9.0, 1.5], [1.15, 13.4, 0.95]], 0.075, 12, 6), dark));
  g.add(mesh(wire([[-1.1, 2.7, 1.1], [-1.35, 10.5, 1.2], [-1.05, 16.2, 0.8]], 0.075, 12, 6), purple));
  g.add(mesh(wire([[0, 2.7, -1.2], [0.25, 12.0, -1.1], [0, 19.6, -0.95]], 0.075, 12, 6), dark));

  // Upper spire pole (y = 21.8..29.6)
  g.add(mesh(box(1.7, 0.55, 1.7, 0.1), dark, 0, 22.0, 0));
  g.add(mesh(cyl(0.14, 0.34, 7.6, 10), steel, 0, 25.9, 0));
  for (const ry of [24.2, 26.8]) {
    g.add(mesh(cube(1.85, 0.12, 0.12), steel, 0, ry, 0));
  }

  // Four glowing red aviation lamps (2 outriggers at y = 17.6, 1 collar at y = 22.5, 1 crown at y = 29.55)
  for (const sx of [-1.85, 1.85]) {
    g.add(mesh(cube(0.85, 0.14, 0.14), steel, sx * 0.78, 17.55, 0));
    g.add(mesh(ball(0.24, 8, 8), redLamp, sx, 17.75, 0));
  }
  g.add(mesh(ball(0.26, 8, 8), redLamp, 0, 22.45, 0.95));
  g.add(mesh(ball(0.32, 10, 8), redLamp, 0, 29.55, 0));

  return g;
}

/**
 * Two cyberpunk arcade machines placed back to back with bright screens and joysticks.
 * Dimensions: 7 wide, 6 deep, 12 high.
 */
export function arcade() {
  const g = new THREE.Group();

  const body = paint('#1d2347', { rough: 0.38, metal: 0.5, coat: 0.4 });
  const dark = paint('#141a33', { rough: 0.5, metal: 0.5 });
  const violet = paint('#3a2f5e', { rough: 0.4, metal: 0.45 });
  const steel = paint('#657499', { rough: 0.28, metal: 0.88 });
  const cyan = paint('#00e5ff', { rough: 0.25, glow: 1.4 });
  const pink = paint('#ff2d95', { rough: 0.25, glow: 1.4 });
  const amber = paint('#ffb000', { rough: 0.28, glow: 1.3 });
  const lime = paint('#7cff5b', { rough: 0.28, glow: 1.3 });
  const screenFront = paint('#0c2e4a', { rough: 0.12, coat: 0.9, glow: 0.68 });
  const screenBack = paint('#301447', { rough: 0.12, coat: 0.9, glow: 0.68 });

  // Shared plinth touching y = 0 (6.2 x 5.6)
  g.add(mesh(box(6.2, 0.56, 5.6, 0.12), dark, 0, 0.28, 0));
  g.add(mesh(cube(6.28, 0.1, 5.68), cyan, 0, 0.34, 0));

  // Build both back-to-back cabinets (dir = +1 facing +z, dir = -1 facing -z)
  for (const dir of [1, -1]) {
    const cab = new THREE.Group();
    if (dir < 0) cab.rotation.y = Math.PI;

    // Lower cabinet base & glowing coin-return doors
    cab.add(mesh(box(4.6, 3.6, 2.35, 0.1), body, 0, 2.35, 1.22));
    cab.add(mesh(box(1.5, 1.9, 0.16, 0.06), dark, 0, 2.15, 2.4));
    for (const cx of [-0.36, 0.36]) {
      cab.add(mesh(cube(0.28, 0.42, 0.12), amber, cx, 2.45, 2.48));
    }

    // Protruding control deck (z up to 2.9 <= 3.0) with twin joysticks & glowing buttons
    cab.add(mesh(box(4.8, 0.65, 1.25, 0.1), violet, 0, 4.15, 2.26));
    cab.add(mesh(cube(4.84, 0.1, 0.12), dir > 0 ? cyan : pink, 0, 4.15, 2.88));
    for (const jx of [-1.35, 0.55]) {
      cab.add(mesh(cyl(0.07, 0.07, 0.48, 8), steel, jx, 4.68, 2.42));
      cab.add(mesh(ball(0.2, 8, 8), jx < 0 ? pink : cyan, jx, 4.95, 2.42));
      for (let b = 0; b < 3; b++) {
        cab.add(mesh(cyl(0.13, 0.13, 0.12, 8), b === 0 ? lime : amber, jx + 0.55 + b * 0.32, 4.5, 2.36 + (b % 2) * 0.16));
      }
    }

    // Upper screen housing & tilted bright screen (y = 4.6..8.2)
    cab.add(mesh(box(4.55, 3.6, 1.35, 0.1), body, 0, 6.3, 0.72));
    const scr = new THREE.Group();
    scr.position.set(0, 6.15, 1.78);
    scr.rotation.x = -0.22;
    scr.add(mesh(box(3.85, 2.75, 0.16, 0.06), dir > 0 ? screenFront : screenBack, 0, 0, 0));
    // 3D bright neon pixel graphics on the screen
    if (dir > 0) {
      scr.add(mesh(cube(0.55, 0.42, 0.12), cyan, 0, -0.65, 0.09));
      for (let r = 0; r < 3; r++) {
        scr.add(mesh(cube(0.5, 0.25, 0.12), r === 1 ? pink : lime, -0.9 + r * 0.9, 0.55 - (r % 2) * 0.35, 0.09));
      }
    } else {
      for (let b = 0; b < 4; b++) {
        scr.add(mesh(cube(0.68, 0.26, 0.12), b % 2 === 0 ? amber : pink, -1.15 + b * 0.76, 0.65, 0.09));
      }
      scr.add(mesh(cube(1.2, 0.22, 0.12), cyan, 0.2, -0.7, 0.09));
    }
    cab.add(scr);

    // Side wing panels with neon contour bars (|x| <= 2.65 <= 3.5)
    for (const sx of [-2.42, 2.42]) {
      cab.add(mesh(box(0.32, 8.8, 2.55, 0.08), dark, sx, 4.95, 1.32));
      cab.add(mesh(cube(0.14, 7.6, 0.14), dir > 0 ? pink : cyan, sx * 1.07, 4.95, 2.48));
    }

    // Marquee lightbox header (y = 8.3..9.6)
    cab.add(mesh(box(4.65, 1.25, 2.1, 0.1), dark, 0, 8.85, 1.25));
    cab.add(mesh(box(3.9, 0.78, 0.16, 0.06), dir > 0 ? pink : amber, 0, 8.85, 2.28));
    cab.add(mesh(cube(2.2, 0.2, 0.12), dark, 0, 8.85, 2.38));

    g.add(cab);
  }

  // Shared central cyber-arch & pixel crown topper (y = 9.5..11.9 <= 12.0)
  g.add(mesh(box(5.4, 0.55, 1.4, 0.1), steel, 0, 9.75, 0));
  g.add(mesh(box(3.4, 1.75, 0.7, 0.12), dark, 0, 10.9, 0));
  for (const sz of [-0.38, 0.38]) {
    g.add(mesh(cube(2.2, 0.24, 0.12), cyan, 0, 10.45, sz));
    g.add(mesh(cube(0.55, 0.65, 0.12), pink, -0.75, 10.95, sz));
    g.add(mesh(cube(0.55, 0.9, 0.12), amber, 0, 11.08, sz));
    g.add(mesh(cube(0.55, 0.65, 0.12), pink, 0.75, 10.95, sz));
  }

  return g;
}
