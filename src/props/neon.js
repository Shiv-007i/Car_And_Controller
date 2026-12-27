// Props and buildings of Neon City, a rainy cyberpunk night track for a toy-car racing game.
import * as THREE from 'three/webgpu';
import { box, cyl, mesh, paint, roundedRectOutline, slab, taper, wire } from '../shapes.js';

const cube = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);
const ring = (r, tube, seg = 12, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, 6, seg, arc);

function place(m, rx = 0, ry = 0, rz = 0) {
  if (m.isBufferGeometry) return m.rotateX(rx).rotateY(ry).rotateZ(rz);
  m.rotation.set(rx, ry, rz);
  return m;
}

/** Shared body & steel materials (declared once per prop call). */
function bodyMats() {
  return {
    navy: paint('#141a33', { rough: 0.42, metal: 0.35, coat: 0.55 }),
    indigo: paint('#1d2347', { rough: 0.38, metal: 0.3, coat: 0.6 }),
    slate: paint('#2a2f55', { rough: 0.34, metal: 0.45, coat: 0.65 }),
    violet: paint('#3a2f5e', { rough: 0.4, metal: 0.25, coat: 0.55 }),
    steel: paint('#1d2347', { rough: 0.26, metal: 0.82, coat: 0.75 }),
    graphite: paint('#141a33', { rough: 0.32, metal: 0.72, coat: 0.65 }),
  };
}

/** Builds a street-level AC unit mounted on brackets at (x, y, z), facing out along faceDir (0:+z, 1:+x, 2:-z, 3:-x). */
function addAcUnit(g, x, y, z, faceDir, mBody, mDark, mNeon) {
  const u = new THREE.Group();
  u.position.set(x, y, z);
  u.rotation.y = faceDir * (Math.PI / 2);
  u.add(mesh(box(2.0, 1.3, 1.1, 0.12), mBody, 0, 0, 0.55));
  u.add(mesh(place(cyl(0.42, 0.42, 0.18, 10), Math.PI / 2, 0, 0), mDark, -0.35, 0, 1.08));
  u.add(mesh(cube(0.55, 0.85, 0.16), mDark, 0.52, 0, 1.08));
  u.add(mesh(cube(1.6, 0.1, 0.12), mNeon, 0, -0.52, 1.08));
  g.add(u);
}

/** Builds a recessed roll-down security shutter bay facing out along faceDir (0:+z, 1:+x, 2:-z, 3:-x). */
function addShutterBay(g, x, y, z, w, h, faceDir, mFrame, mSlat, mNeon) {
  const b = new THREE.Group();
  b.position.set(x, y, z);
  b.rotation.y = faceDir * (Math.PI / 2);
  b.add(mesh(cube(w + 0.4, h + 0.3, 0.35), mFrame, 0, 0, 0.1));
  b.add(mesh(cube(w - 0.3, h - 0.3, 0.25), mSlat, 0, 0, 0.2));
  for (let i = 0; i < 4; i++) {
    const sy = -h * 0.3 + i * (h * 0.2);
    b.add(mesh(cube(w - 0.4, 0.18, 0.16), mFrame, 0, sy, 0.34));
  }
  b.add(mesh(cube(w * 0.7, 0.16, 0.18), mNeon, 0, h * 0.46, 0.32));
  g.add(b);
}

/** Builds a street-level glowing entrance door + projecting neon awning facing out along faceDir. */
function addDoorAwning(g, x, z, faceDir, w, mFrame, mGlass, mAwning, mNeon) {
  const d = new THREE.Group();
  d.position.set(x, 0.8, z);
  d.rotation.y = faceDir * (Math.PI / 2);
  d.add(mesh(box(w + 0.8, 5.2, 0.45, 0.08), mFrame, 0, 2.6, 0.15));
  d.add(mesh(cube(w - 0.4, 4.4, 0.25), mGlass, 0, 2.3, 0.3));
  d.add(mesh(cube(0.24, 4.5, 0.32), mFrame, 0, 2.3, 0.36));
  // Sloped awning canopy projecting 1.8 units outward
  const canopy = mesh(box(w + 1.4, 0.36, 2.0, 0.08), mAwning, 0, 5.5, 1.0);
  canopy.rotation.x = 0.22;
  d.add(canopy);
  d.add(mesh(cube(w + 1.45, 0.18, 0.22), mNeon, 0, 5.28, 1.98));
  for (const sx of [-w * 0.45, w * 0.45]) {
    d.add(mesh(cube(0.18, 0.18, 1.6), mFrame, sx, 4.85, 0.85));
  }
  g.add(d);
}

/** Builds a projecting 3D vertical sign with abstract cyber glyphs (never real words). */
function addVerticalSign(g, x, y, z, faceDir, w, h, glyphKind, mFrame, mBack, mNeonA, mNeonB) {
  const s = new THREE.Group();
  s.position.set(x, y, z);
  s.rotation.y = faceDir * (Math.PI / 2);

  // Mounting struts attaching to wall at local -z
  for (const by of [-h * 0.32, h * 0.32]) {
    s.add(mesh(cube(0.35, 0.35, 1.6), mFrame, 0, by, -0.7));
  }
  // Thick sign cabinet
  s.add(mesh(box(w, h, 0.9, 0.14), mBack, 0, 0, 0.45));
  // Neon perimeter frame bars
  for (const sx of [-w * 0.48, w * 0.48]) {
    s.add(mesh(cube(0.22, h * 0.96, 1.02), mNeonA, sx, 0, 0.45));
  }
  for (const sy of [-h * 0.48, h * 0.48]) {
    s.add(mesh(cube(w * 0.98, 0.22, 1.02), mNeonA, 0, sy, 0.45));
  }

  // Abstract 3D neon glyphs on both front and back of the cabinet
  const gk = glyphKind % 6;
  for (const side of [-1, 1]) {
    const gz = 0.45 + side * 0.52;
    if (gk === 0) {
      // Stacked cyber bars + diamond + slash
      for (let i = 0; i < 4; i++) {
        const bw = w * (i % 2 === 0 ? 0.58 : 0.36);
        s.add(mesh(cube(bw, 0.48, 0.18), i % 2 ? mNeonB : mNeonA, 0, -h * 0.28 + i * (h * 0.18), gz));
      }
      s.add(place(mesh(cube(w * 0.35, w * 0.35, 0.18), mNeonB, 0, h * 0.32, gz), 0, 0, Math.PI / 4));
    } else if (gk === 1) {
      // Cyber cat emblem
      s.add(mesh(box(w * 0.56, w * 0.42, 0.18, 0.08), mNeonA, 0, h * 0.12, gz));
      for (const ex of [-w * 0.2, w * 0.2]) {
        s.add(mesh(cyl(0.05, w * 0.16, w * 0.26, 8), mNeonA, ex, h * 0.28, gz));
      }
      s.add(mesh(cube(w * 0.44, 0.26, 0.22), mNeonB, 0, h * 0.14, gz + side * 0.06));
      for (let i = 0; i < 3; i++) {
        s.add(mesh(cube(w * 0.5, 0.36, 0.16), mNeonB, 0, -h * 0.12 - i * (h * 0.11), gz));
      }
    } else if (gk === 2) {
      // Double chevron arrows + vertical spine
      s.add(mesh(cube(0.24, h * 0.72, 0.16), mNeonB, 0, 0, gz));
      for (let i = 0; i < 3; i++) {
        const cy = -h * 0.24 + i * (h * 0.24);
        for (const sx of [-1, 1]) {
          s.add(place(mesh(cube(w * 0.38, 0.32, 0.18), mNeonA, sx * w * 0.14, cy, gz), 0, 0, sx * 0.6));
        }
      }
    } else if (gk === 3) {
      // Circle node + signal stack
      s.add(mesh(ring(w * 0.24, 0.14, 10), mNeonB, 0, h * 0.22, gz));
      for (let i = 0; i < 5; i++) {
        const yOff = -h * 0.34 + i * (h * 0.1);
        s.add(mesh(cube(w * (0.25 + (i % 3) * 0.16), 0.32, 0.16), i % 2 ? mNeonA : mNeonB, 0, yOff, gz));
      }
    } else if (gk === 4) {
      // Noodle bowl glyph + chopsticks
      s.add(mesh(cyl(w * 0.32, w * 0.18, w * 0.28, 10), mNeonA, 0, -h * 0.05, gz));
      s.add(place(mesh(cube(w * 0.65, 0.16, 0.16), mNeonB, 0.1, h * 0.08, gz), 0, 0, 0.35));
      s.add(mesh(cube(0.22, h * 0.22, 0.16), mNeonB, -w * 0.14, h * 0.24, gz));
      s.add(mesh(cube(0.22, h * 0.26, 0.16), mNeonA, w * 0.12, h * 0.26, gz));
      s.add(mesh(cube(w * 0.48, 0.34, 0.16), mNeonB, 0, -h * 0.3, gz));
    } else {
      // Segmented glyph grid
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 2; c++) {
          if ((r + c) % 3 === 1) continue;
          s.add(mesh(cube(w * 0.24, h * 0.13, 0.18), (r + c) % 2 ? mNeonA : mNeonB, (c - 0.5) * w * 0.36, -h * 0.28 + r * (h * 0.19), gz));
        }
      }
    }
  }
  g.add(s);
}

/** Populates the lowest 14 units of a tower with rich street-level detail on all 4 sides. */
function addTowerStreetBase(g, w, d, k, mats, neonA, neonB, winA, winB) {
  const pw = w;
  const pd = d;
  // Plinth curb
  g.add(mesh(box(pw + 1.4, 0.8, pd + 1.4, 0.16), mats.graphite, 0, 0.4, 0));
  // Lower podium body (y = 0.8..14.0)
  g.add(mesh(box(pw, 13.2, pd, 0.2), k % 2 ? mats.navy : mats.indigo, 0, 7.4, 0));

  // Corner armor pilasters
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(mesh(box(1.5, 13.4, 1.5, 0.16), mats.steel, sx * (pw * 0.5 - 0.3), 7.4, sz * (pd * 0.5 - 0.3)));
    }
  }
  // Podium roof rim & glowing belt at y = 13.7
  g.add(mesh(box(pw + 0.9, 0.65, pd + 0.9, 0.12), mats.steel, 0, 13.75, 0));
  g.add(mesh(cube(pw + 1.0, 0.22, pd + 1.0), neonA, 0, 13.75, 0));

  // Front (+z) & Back (-z) doors + awnings + bollards
  addDoorAwning(g, k % 2 ? -3.2 : 0, pd * 0.5, 0, 5.2, mats.steel, winA, mats.violet, neonA);
  addDoorAwning(g, k % 2 ? 3.2 : 0, -pd * 0.5, 2, 4.2, mats.steel, winB, mats.slate, neonB);

  // Shutters on front & side flanks
  addShutterBay(g, k % 2 ? 4.4 : -6.2, 3.6, pd * 0.5, 4.2, 4.8, 0, mats.steel, mats.graphite, neonB);
  addShutterBay(g, -pw * 0.5, 3.6, -2.5, 4.6, 4.8, 3, mats.steel, mats.graphite, neonA);
  addShutterBay(g, pw * 0.5, 3.6, 2.5, 4.6, 4.8, 1, mats.steel, mats.graphite, neonB);

  // Glowing mezzanine windows (y = 9.8..12.2) across all 4 faces
  g.add(mesh(cube(pw - 2.2, 2.0, pd + 0.18), winB, 0, 10.6, 0));
  g.add(mesh(cube(pw + 0.18, 2.0, pd - 2.2), winA, 0, 10.6, 0));
  for (const mx of [-4.5, 0, 4.5]) {
    g.add(mesh(cube(0.45, 2.3, pd + 0.32), mats.steel, mx, 10.6, 0));
    g.add(mesh(cube(pw + 0.32, 2.3, 0.45), mats.steel, 0, 10.6, mx));
  }

  // Side vertical pipes with collars on -x and +x
  for (const px of [-pw * 0.5 - 0.35, pw * 0.5 + 0.35]) {
    const sideZ = px < 0 ? 4.5 : -4.5;
    g.add(mesh(cyl(0.32, 0.32, 12.6, 8), mats.steel, px, 7.1, sideZ));
    g.add(mesh(cyl(0.24, 0.24, 12.6, 8), mats.slate, px, 7.1, sideZ + (px < 0 ? 1.1 : -1.1)));
    g.add(mesh(cube(0.9, 0.28, 2.0), mats.graphite, px * 0.98, 4.8, sideZ + (px < 0 ? 0.55 : -0.55)));
    g.add(mesh(cube(0.9, 0.28, 2.0), mats.graphite, px * 0.98, 9.6, sideZ + (px < 0 ? 0.55 : -0.55)));
  }

  // Air conditioners mounted on sides and back
  addAcUnit(g, -pw * 0.5, 8.2, 1.5, 3, mats.slate, mats.graphite, neonA);
  addAcUnit(g, pw * 0.5, 8.2, -1.5, 1, mats.slate, mats.graphite, neonB);
  addAcUnit(g, -5.2, 8.2, -pd * 0.5, 2, mats.slate, mats.graphite, neonA);

  // Street bollards in front
  for (const bx of [-6.8, -4.6, 4.6, 6.8]) {
    g.add(mesh(cyl(0.22, 0.26, 1.4, 8), mats.steel, bx, 1.1, pd * 0.5 + 1.1));
    g.add(mesh(cyl(0.24, 0.24, 0.24, 8), neonA, bx, 1.65, pd * 0.5 + 1.1));
  }
}

/**
 * Cyberpunk skyscraper tower.
 * kinds 0..5: 0 stepped (70), 1 twisted slabs (96), 2 round corner (58),
 * 3 twin with sky bridge (120), 4 pyramid top (82), 5 industrial pipes & tanks (64).
 * Footprint <= 26 x 26, y = 0..height.
 */
export function tower(kind = 0) {
  const k = ((Math.round(kind) % 6) + 6) % 6;
  const g = new THREE.Group();
  const mats = bodyMats();

  const pal = [
    ['#00e5ff', '#ff2d95', '#ffb000'],
    ['#ff2d95', '#9d5cff', '#00e5ff'],
    ['#7cff5b', '#00e5ff', '#ff2d95'],
    ['#00e5ff', '#ffb000', '#ff5a36'],
    ['#ffb000', '#ff2d95', '#9d5cff'],
    ['#ff5a36', '#7cff5b', '#00e5ff'],
  ][k];

  const neonA = paint(pal[0], { rough: 0.25, glow: 1.35 });
  const neonB = paint(pal[1], { rough: 0.25, glow: 1.25 });
  const neonC = paint(pal[2], { rough: 0.25, glow: 1.15 });
  const winA = paint(pal[0], { rough: 0.35, coat: 0.5, glow: 0.58 });
  const winB = paint(pal[1], { rough: 0.35, coat: 0.5, glow: 0.48 });
  const winC = paint(pal[2], { rough: 0.35, coat: 0.5, glow: 0.52 });
  const wins = [winA, winB, winC];
  const neons = [neonA, neonB, neonC];

  if (k === 0) {
    // Kind 0: Stepped Ziggurat (26 x 26 x 70)
    addTowerStreetBase(g, 22.0, 22.0, k, mats, neonA, neonB, winA, winB);

    const tiers = [
      { y0: 14, h: 20, w: 18.6, rows: 5 },
      { y0: 34, h: 17, w: 14.2, rows: 4 },
      { y0: 51, h: 12, w: 9.8, rows: 2 },
    ];
    tiers.forEach((t, ti) => {
      g.add(mesh(box(t.w, t.h, t.w, 0.22), ti % 2 ? mats.slate : mats.indigo, 0, t.y0 + t.h * 0.5, 0));
      // Corner neon strips
      const cw = t.w * 0.5 - 0.12;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          g.add(mesh(cube(0.32, t.h, 0.32), neons[ti % 3], sx * cw, t.y0 + t.h * 0.5, sz * cw));
        }
      }
      // Window bands in 3 colors + vertical mullions on all 4 sides
      for (let r = 0; r < t.rows; r++) {
        const wy = t.y0 + 2.4 + r * ((t.h - 3.4) / t.rows);
        const wm = wins[(r + ti) % 3];
        g.add(mesh(cube(t.w + 0.16, 1.35, t.w - 2.0), wm, 0, wy, 0));
        g.add(mesh(cube(t.w - 2.0, 1.35, t.w + 0.16), wm, 0, wy, 0));
      }
      for (let m = -1; m <= 1; m++) {
        const off = m * (t.w * 0.26);
        g.add(mesh(cube(0.38, t.h - 1.2, t.w + 0.3), mats.navy, off, t.y0 + t.h * 0.5, 0));
        g.add(mesh(cube(t.w + 0.3, t.h - 1.2, 0.38), mats.navy, 0, t.y0 + t.h * 0.5, off));
      }
      // Terrace balcony & neon railing at top of tier
      g.add(mesh(box(t.w + 1.4, 0.5, t.w + 1.4, 0.12), mats.steel, 0, t.y0 + t.h, 0));
      g.add(mesh(cube(t.w + 1.5, 0.22, t.w + 1.5), neons[(ti + 1) % 3], 0, t.y0 + t.h + 0.45, 0));
    });

    // Big vertical sign on +z
    addVerticalSign(g, 6.2, 34, 9.7, 0, 3.0, 22, 0, mats.steel, mats.navy, neonA, neonB);

    // Roof HVAC, dish & twin spires up to y = 70.0
    g.add(mesh(box(4.8, 2.2, 3.6, 0.14), mats.slate, -1.6, 64.1, -1.2));
    g.add(mesh(cyl(1.1, 1.1, 0.4, 10), mats.graphite, -1.6, 65.3, -1.2));
    g.add(mesh(cyl(0.2, 0.35, 6.8, 8), mats.steel, 2.4, 66.4, 1.8));
    g.add(mesh(cyl(0.35, 0.35, 0.35, 8), neonA, 2.4, 69.82, 1.8));
    g.add(mesh(cyl(0.14, 0.25, 4.5, 8), mats.steel, -2.5, 65.2, 2.2));
  } else if (k === 1) {
    // Kind 1: Twisted Slabs (26 x 26 x 96)
    addTowerStreetBase(g, 21.6, 21.6, k, mats, neonA, neonB, winA, winB);
    // Central structural core
    g.add(mesh(box(10.6, 72, 10.6, 0.25), mats.navy, 0, 50, 0));

    for (let i = 0; i < 5; i++) {
      const sy = 14 + i * 14.2;
      const slabGrp = new THREE.Group();
      slabGrp.position.set(0, sy + 6.6, 0);
      slabGrp.rotation.y = i * 0.28;
      // 16.4 x 16.4 rotated <= 11.6 radius < 13
      slabGrp.add(mesh(box(16.4, 12.6, 16.4, 0.26), i % 2 ? mats.indigo : mats.violet, 0, 0, 0));
      slabGrp.add(mesh(box(17.2, 0.5, 17.2, 0.14), mats.steel, 0, 6.55, 0));
      slabGrp.add(mesh(cube(17.3, 0.22, 17.3), neons[i % 3], 0, 6.55, 0));

      // 3 lit window rows per slab
      for (let r = 0; r < 3; r++) {
        const wy = -3.8 + r * 3.8;
        const wm = wins[(i + r) % 3];
        slabGrp.add(mesh(cube(16.56, 1.5, 13.6), wm, 0, wy, 0));
        slabGrp.add(mesh(cube(13.6, 1.5, 16.56), wm, 0, wy, 0));
      }
      // Corner neon edge bars
      for (const sx of [-8.0, 8.0]) {
        for (const sz of [-8.0, 8.0]) {
          slabGrp.add(mesh(cube(0.36, 12.4, 0.36), neons[(i + 1) % 3], sx, 0, sz));
        }
      }
      g.add(slabGrp);
    }

    // Big vertical sign on +z
    addVerticalSign(g, 0, 48, 11.4, 0, 3.2, 26, 1, mats.steel, mats.navy, neonA, neonC);

    // Twisted crown & spire reaching y = 96.0
    g.add(mesh(box(11.4, 4.0, 11.4, 0.2), mats.slate, 0, 87.0, 0));
    g.add(mesh(box(6.4, 3.2, 5.2, 0.15), mats.indigo, -1.2, 90.6, 0));
    g.add(mesh(cyl(0.18, 0.42, 6.8, 8), mats.steel, 1.6, 92.4, 1.2));
    g.add(mesh(cyl(0.32, 0.32, 0.4, 8), neonB, 1.6, 95.8, 1.2));
  } else if (k === 2) {
    // Kind 2: Round-Corner Tower (26 x 26 x 58)
    addTowerStreetBase(g, 21.8, 21.8, k, mats, neonA, neonB, winA, winB);

    const shaftOutline = roundedRectOutline(18.6, 18.6, 4.4, 3);
    const shaftGeo = place(slab(shaftOutline, 35.5, 0), -Math.PI / 2, 0, 0);
    g.add(mesh(shaftGeo, mats.indigo, 0, 14.0, 0));

    // Rounded neon floor ledges + 3-color glowing window layers
    const winOutline = roundedRectOutline(18.84, 18.84, 4.45, 3);
    const ledgeOutline = roundedRectOutline(20.0, 20.0, 4.8, 3);
    for (let f = 0; f < 6; f++) {
      const fy = 16.5 + f * 5.4;
      const wGeo = place(slab(winOutline, 2.3, 0), -Math.PI / 2, 0, 0);
      g.add(mesh(wGeo, wins[f % 3], 0, fy, 0));
      if (f % 2 === 1) {
        const lGeo = place(slab(ledgeOutline, 0.48, 0), -Math.PI / 2, 0, 0);
        g.add(mesh(lGeo, mats.steel, 0, fy + 2.8, 0));
        g.add(mesh(cube(10.0, 0.2, 20.1), neons[f % 3], 0, fy + 3.04, 0));
        g.add(mesh(cube(20.1, 0.2, 10.0), neons[(f + 1) % 3], 0, fy + 3.04, 0));
      }
    }
    // Vertical structural mullions dividing curved windows
    for (const off of [-4.6, 0, 4.6]) {
      g.add(mesh(cube(0.45, 35.0, 19.05), mats.navy, off, 31.6, 0));
      g.add(mesh(cube(19.05, 35.0, 0.45), mats.navy, 0, 31.6, off));
    }

    // Big vertical sign on +x side facing +z/-z
    addVerticalSign(g, 10.8, 32, 0, 1, 3.2, 22, 2, mats.steel, mats.navy, neonA, neonB);

    // Roof dome, equipment & comms mast up to y = 58.0
    g.add(mesh(place(slab(roundedRectOutline(16.0, 16.0, 3.8, 3), 1.4, 0), -Math.PI / 2, 0, 0), mats.steel, 0, 49.5, 0));
    g.add(mesh(cyl(3.2, 4.8, 3.2, 12), mats.violet, -1.8, 52.5, -1.0));
    g.add(mesh(ring(4.0, 0.22, 12), neonC, -1.8, 52.4, -1.0).rotateX(Math.PI / 2));
    g.add(mesh(box(4.2, 2.0, 3.4, 0.14), mats.slate, 3.6, 51.9, 2.4));
    g.add(mesh(cyl(0.16, 0.34, 7.0, 8), mats.steel, -1.8, 54.4, -1.0));
    g.add(mesh(cyl(0.32, 0.32, 0.36, 8), neonA, -1.8, 57.82, -1.0));
  } else if (k === 3) {
    // Kind 3: Twin Towers with Sky Bridge (26 x 26 x 120)
    addTowerStreetBase(g, 23.0, 19.0, k, mats, neonA, neonB, winA, winB);

    for (const side of [-1, 1]) {
      const tx = side * 6.8;
      const topH = side < 0 ? 102 : 108;
      const shaftH = topH - 14;
      g.add(mesh(box(9.2, shaftH, 14.0, 0.22), side < 0 ? mats.indigo : mats.navy, tx, 14 + shaftH * 0.5, 0));

      // Corner neon edge lines
      for (const cx of [-4.45, 4.45]) {
        for (const cz of [-6.85, 6.85]) {
          g.add(mesh(cube(0.3, shaftH, 0.3), side < 0 ? neonA : neonB, tx + cx, 14 + shaftH * 0.5, cz));
        }
      }

      // 11 window tiers in 3 alternating colors + mullions
      const rows = 11;
      for (let r = 0; r < rows; r++) {
        const wy = 17.5 + r * ((shaftH - 5) / rows);
        const wm = wins[(r + (side > 0 ? 1 : 0)) % 3];
        g.add(mesh(cube(9.36, 2.0, 11.4), wm, tx, wy, 0));
        g.add(mesh(cube(7.2, 2.0, 14.16), wm, tx, wy, 0));
      }
      for (const mz of [-3.4, 0, 3.4]) {
        g.add(mesh(cube(9.5, shaftH - 2, 0.4), mats.steel, tx, 14 + shaftH * 0.5, mz));
      }
      g.add(mesh(cube(0.4, shaftH - 2, 14.3), mats.steel, tx, 14 + shaftH * 0.5, 0));

      // Balconies on outer & front faces
      for (const by of [36, 64, 90]) {
        g.add(mesh(box(10.4, 0.45, 15.2, 0.1), mats.steel, tx, by, 0));
        g.add(mesh(cube(10.5, 0.2, 15.3), side < 0 ? neonB : neonA, tx, by + 0.45, 0));
      }
    }

    // Two Sky Bridges connecting x = -2.2..+2.2
    for (const [by, colA, colB] of [[48, winA, neonA], [80, winC, neonB]]) {
      g.add(mesh(box(6.2, 1.2, 6.2, 0.12), mats.steel, 0, by, 0));
      g.add(mesh(box(5.6, 3.4, 5.2, 0.14), colA, 0, by + 2.3, 0));
      g.add(mesh(box(6.2, 0.8, 6.0, 0.12), mats.steel, 0, by + 4.3, 0));
      for (const sz of [-2.9, 2.9]) {
        g.add(mesh(cube(5.8, 0.24, 0.24), colB, 0, by + 4.6, sz));
        g.add(mesh(cube(5.8, 0.24, 0.24), colB, 0, by - 0.3, sz));
        for (const bx of [-1.8, 0, 1.8]) {
          g.add(mesh(cube(0.32, 3.6, 0.22), mats.steel, bx, by + 2.3, sz * 0.92));
        }
      }
    }

    // Big vertical sign on front of right tower
    addVerticalSign(g, 6.8, 42, 7.6, 0, 3.2, 30, 3, mats.steel, mats.navy, neonA, neonC);

    // Roof machinery & spires reaching y = 120.0
    g.add(mesh(box(5.2, 2.6, 6.4, 0.16), mats.slate, -6.8, 103.3, 0));
    g.add(mesh(cyl(0.18, 0.4, 10.0, 8), mats.steel, -6.8, 109.2, 0));
    g.add(mesh(box(5.6, 2.8, 6.8, 0.16), mats.slate, 6.8, 109.4, 0));
    g.add(mesh(cyl(0.18, 0.45, 9.6, 8), mats.steel, 6.8, 115.0, 0));
    g.add(mesh(cyl(0.36, 0.36, 0.44, 8), neonB, 6.8, 119.78, 0));
  } else if (k === 4) {
    // Kind 4: Pyramid-Top Cyber Obelisk (26 x 26 x 82)
    addTowerStreetBase(g, 22.4, 22.4, k, mats, neonA, neonB, winA, winB);

    // Tapered shaft y = 14..56
    const shaft = taper(box(19.6, 42, 19.6, 0.25), 0.72, 0.72);
    g.add(mesh(shaft, mats.indigo, 0, 35.0, 0));

    // Stepped window & ledge bands matching the taper
    for (let i = 0; i < 7; i++) {
      const t = (i + 0.5) / 7;
      const wHere = 19.6 * (1 - 0.28 * t);
      const wy = 16.5 + i * 5.6;
      const wm = wins[i % 3];
      g.add(mesh(cube(wHere + 0.2, 2.0, wHere - 2.4), wm, 0, wy, 0));
      g.add(mesh(cube(wHere - 2.4, 2.0, wHere + 0.2), wm, 0, wy, 0));
      if (i % 2 === 1) {
        g.add(mesh(box(wHere + 1.2, 0.48, wHere + 1.2, 0.1), mats.steel, 0, wy + 2.4, 0));
        g.add(mesh(cube(wHere + 1.3, 0.2, wHere + 1.3), neons[i % 3], 0, wy + 2.4, 0));
      }
    }

    // Pyramid top y = 56..77 (4-sided cyl rotated 45 deg)
    g.add(mesh(box(15.4, 1.2, 15.4, 0.18), mats.steel, 0, 56.6, 0));
    const pyr = place(cyl(0.5, 10.6, 20.0, 4), 0, Math.PI / 4, 0);
    g.add(mesh(pyr, mats.violet, 0, 67.2, 0));

    // Glowing horizontal pyramid collars
    for (const [py, pw, nm] of [[61.5, 11.4, neonA], [66.5, 8.2, neonB], [71.5, 4.9, neonC]]) {
      g.add(mesh(cube(pw, 0.42, pw), nm, 0, py, 0));
    }
    // 4 sloped neon corner ribs along pyramid edges
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const rib = mesh(cube(0.32, 21.0, 0.32), neonA, Math.cos(a) * 5.2, 67.2, Math.sin(a) * 5.2);
      rib.rotation.set(-Math.sin(a) * 0.44, 0, Math.cos(a) * 0.44);
      g.add(rib);
    }

    // Big vertical sign on +z
    addVerticalSign(g, -4.8, 34, 9.9, 0, 3.0, 22, 4, mats.steel, mats.navy, neonA, neonB);

    // Apex beacon & needle spire up to y = 82.0
    g.add(mesh(cyl(0.18, 0.45, 5.2, 8), mats.steel, 0, 79.2, 0));
    g.add(mesh(cyl(0.4, 0.4, 0.5, 8), neonA, 0, 81.75, 0));
  } else {
    // Kind 5: Industrial Pipes & Tanks Tower (26 x 26 x 64)
    addTowerStreetBase(g, 22.0, 22.0, k, mats, neonA, neonB, winA, winB);

    // Main asymmetric armored shaft
    g.add(mesh(box(14.8, 40, 15.2, 0.22), mats.navy, -1.6, 34.0, -1.2));
    // Vertical steel armor ribs
    for (const rx of [-7.5, -1.6, 4.3]) {
      g.add(mesh(cube(0.65, 40, 15.6), mats.steel, rx, 34.0, -1.2));
    }
    // Staggered industrial slit windows
    for (let r = 0; r < 7; r++) {
      const wy = 17.5 + r * 5.0;
      const wm = wins[r % 3];
      g.add(mesh(cube(15.0, 1.3, 12.0), wm, -1.6, wy, -1.2));
      g.add(mesh(cube(12.0, 1.3, 15.4), wm, -1.6, wy, -1.2));
    }
    // Industrial catwalk balconies at y = 27 and y = 41
    for (const by of [27, 41]) {
      g.add(mesh(box(16.6, 0.55, 17.0, 0.12), mats.steel, -1.6, by, -1.2));
      g.add(mesh(cube(16.7, 0.22, 17.1), by === 27 ? neonA : neonB, -1.6, by + 0.65, -1.2));
    }

    // Twin tall external cylindrical tanks on +x side (x = 8.4 <= 13 with radius 2.3 => 10.7)
    for (const [tz, nm] of [[-4.4, neonA], [3.6, neonB]]) {
      g.add(mesh(cyl(2.3, 2.3, 28, 12), mats.slate, 8.4, 28.0, tz));
      g.add(mesh(cyl(1.4, 2.3, 1.6, 12), mats.steel, 8.4, 42.8, tz));
      for (const cy of [18, 28, 38]) {
        g.add(mesh(cyl(2.44, 2.44, 0.4, 12), mats.graphite, 8.4, cy, tz));
        g.add(mesh(cube(2.6, 0.5, 1.2), mats.steel, 6.2, cy, tz));
      }
      g.add(mesh(cyl(2.38, 2.38, 0.35, 12), nm, 8.4, 33, tz));
    }

    // Thick elbowed pipes on -x and -z faces (x down to -11.2 >= -13)
    for (let p = 0; p < 3; p++) {
      const pz = -5.5 + p * 4.2;
      const px = -10.4;
      g.add(mesh(cyl(0.55, 0.55, 34, 8), mats.steel, px, 31.0, pz));
      g.add(mesh(place(cyl(0.55, 0.55, 2.4, 8), 0, 0, Math.PI / 2), mats.steel, px + 1.0, 48.0, pz));
      g.add(mesh(cyl(0.65, 0.65, 0.35, 8), neons[p % 3], px, 24 + p * 7, pz));
    }

    // Big industrial vertical sign on +z
    addVerticalSign(g, 3.2, 32, 7.2, 0, 3.0, 22, 5, mats.steel, mats.navy, neonA, neonB);

    // Roof exhaust stacks, horizontal collector drum & crane aerial up to y = 64.0
    g.add(mesh(place(cyl(2.2, 2.2, 10.4, 12), 0, 0, Math.PI / 2), mats.slate, -1.6, 56.6, -2.5));
    g.add(mesh(cyl(0.75, 0.95, 7.2, 10), mats.steel, -5.8, 57.6, 3.2));
    g.add(mesh(cyl(0.85, 0.85, 0.4, 10), neonA, -5.8, 61.1, 3.2));
    g.add(mesh(cyl(0.2, 0.36, 9.6, 8), mats.steel, 2.6, 58.8, 2.6));
    g.add(mesh(cyl(0.35, 0.35, 0.4, 8), neonB, 2.6, 63.8, 2.6));
  }

  return g;
}

/**
 * Row of small cyberpunk street shops with glowing windows, awnings, crates,
 * hanging signs, and a roof with water tank and catenary cables.
 * kinds 0..2. Size: 34 x 14 x 20.
 */
export function shops(kind = 0) {
  const k = ((Math.round(kind) % 3) + 3) % 3;
  const g = new THREE.Group();
  const mats = bodyMats();

  const pal = [
    ['#00e5ff', '#ff2d95', '#ffb000'],
    ['#ffb000', '#9d5cff', '#00e5ff'],
    ['#7cff5b', '#ff5a36', '#00e5ff'],
  ][k];

  const neonA = paint(pal[0], { rough: 0.25, glow: 1.35 });
  const neonB = paint(pal[1], { rough: 0.25, glow: 1.25 });
  const neonC = paint(pal[2], { rough: 0.25, glow: 1.15 });
  const winA = paint(pal[0], { rough: 0.35, coat: 0.5, glow: 0.62 });
  const winB = paint(pal[1], { rough: 0.35, coat: 0.5, glow: 0.5 });
  const winC = paint(pal[2], { rough: 0.35, coat: 0.5, glow: 0.56 });
  const wins = [winA, winB, winC];
  const neons = [neonA, neonB, neonC];

  // Sidewalk curb base (33.6 x 0.6 x 13.6 => x in [-16.8, 16.8], z in [-6.8, 6.8])
  g.add(mesh(box(33.6, 0.6, 13.6, 0.14), mats.graphite, 0, 0.3, 0));

  // Three distinct shop bays along x
  const bayW = 10.6;
  const bayHeights = [
    [11.8, 13.0, 11.4],
    [12.6, 11.6, 12.8],
    [11.4, 12.4, 13.2],
  ][k];
  const bayCols = [mats.indigo, mats.navy, mats.violet];

  for (let i = 0; i < 3; i++) {
    const bx = (i - 1) * 10.8;
    const bh = bayHeights[i];
    const bMat = bayCols[(i + k) % 3];
    const wMat = wins[(i + k) % 3];
    const nMat = neons[(i + k) % 3];
    const nAlt = neons[(i + k + 1) % 3];

    // Main shop block (z from -5.6 to +3.6)
    g.add(mesh(box(bayW, bh, 9.2, 0.18), bMat, bx, 0.6 + bh * 0.5, -1.0));
    // Parapet roof cap
    g.add(mesh(box(bayW + 0.4, 0.55, 9.6, 0.1), mats.steel, bx, 0.6 + bh + 0.25, -1.0));
    g.add(mesh(cube(bayW + 0.45, 0.2, 0.22), nMat, bx, 0.6 + bh + 0.3, 3.72));

    // Bright front shop window & counter frame (+z = 3.6)
    g.add(mesh(box(bayW - 1.4, 4.4, 0.32, 0.08), mats.steel, bx, 3.4, 3.6));
    g.add(mesh(cube(bayW - 2.0, 3.7, 0.24), wMat, bx, 3.4, 3.72));
    // Vertical mullions & service shelf
    g.add(mesh(cube(0.24, 3.8, 0.3), mats.graphite, bx - 1.8, 3.4, 3.76));
    g.add(mesh(cube(0.24, 3.8, 0.3), mats.graphite, bx + 1.8, 3.4, 3.76));
    g.add(mesh(box(bayW - 1.8, 0.32, 1.0, 0.06), mats.steel, bx, 1.65, 4.1));

    // Upper mezzanine lit window strip on front & back
    g.add(mesh(cube(bayW - 2.0, 2.0, 0.22), wins[(i + k + 1) % 3], bx, 8.8, 3.64));
    g.add(mesh(cube(bayW - 2.2, 1.8, 0.22), wins[(i + k + 2) % 3], bx, 8.8, -5.64));

    // Front awning (sloped canopy projecting to z = +6.0)
    const awnTilt = k === 0 ? 0.26 : k === 1 ? 0.14 : 0.34;
    const awn = mesh(box(bayW - 0.5, 0.34, 2.6, 0.08), i % 2 ? mats.violet : mats.slate, bx, 6.2, 4.8);
    awn.rotation.x = awnTilt;
    g.add(awn);
    g.add(mesh(cube(bayW - 0.45, 0.2, 0.22), nAlt, bx, 5.95 - (awnTilt - 0.2) * 0.8, 6.02));

    // Rear service door / shutter + pipe + AC on back (-z = -5.6)
    addShutterBay(g, bx - 1.8, 3.0, -5.6, 3.4, 4.2, 2, mats.steel, mats.graphite, nMat);
    addAcUnit(g, bx + 2.6, 4.8, -5.6, 2, mats.slate, mats.graphite, nAlt);
  }

  // Side details on -x and +x walls
  addShutterBay(g, -16.1, 3.2, -1.0, 4.2, 4.4, 3, mats.steel, mats.graphite, neonA);
  addAcUnit(g, 16.1, 5.2, -1.2, 1, mats.slate, mats.graphite, neonB);
  for (const px of [-16.3, 16.3]) {
    g.add(mesh(cyl(0.24, 0.24, 11.2, 8), mats.steel, px, 6.2, 2.0));
  }

  // Hanging 3D neon signs projecting on front (+z = 5.4..6.6)
  addVerticalSign(g, -7.2, 8.6, 5.4, 0, 2.2, 4.2, (k + 4) % 6, mats.steel, mats.navy, neonA, neonB);
  addVerticalSign(g, 3.6, 9.0, 5.4, 0, 2.4, 4.4, (k + 1) % 6, mats.steel, mats.navy, neonB, neonC);
  addVerticalSign(g, 13.8, 8.2, 5.4, 0, 2.0, 3.8, (k + 2) % 6, mats.steel, mats.navy, neonC, neonA);

  // Street crates, barrels & vending kiosk on front sidewalk (z = 4.5..6.3)
  for (let c = 0; c < 4; c++) {
    const cx = -13.6 + c * 8.8 + (k * 1.1);
    const clampedX = Math.max(-15.2, Math.min(15.2, cx));
    g.add(mesh(box(1.5, 1.3, 1.3, 0.1), c % 2 ? mats.slate : mats.steel, clampedX, 1.25, 5.2));
    g.add(mesh(box(1.0, 0.9, 1.0, 0.08), mats.violet, clampedX + 0.1, 2.35, 5.15));
  }
  // Glowing capsule/drink machine
  const vx = k === 1 ? -4.8 : 6.4;
  g.add(mesh(box(1.8, 3.4, 1.3, 0.12), mats.steel, vx, 2.3, 4.8));
  g.add(mesh(cube(1.3, 2.1, 0.18), neonA, vx, 2.6, 5.42));

  // Roof water tank on steel frame (height <= 20.0)
  const tankX = k === 0 ? -10.5 : k === 1 ? 10.2 : 0.0;
  const tankBaseY = 0.6 + bayHeights[k === 0 ? 0 : k === 1 ? 2 : 1] + 0.5;
  for (const lx of [-1.8, 1.8]) {
    for (const lz of [-1.8, 1.8]) {
      g.add(mesh(cube(0.32, 2.2, 0.32), mats.steel, tankX + lx, tankBaseY + 1.1, -1.0 + lz));
    }
  }
  g.add(mesh(cyl(2.2, 2.2, 3.4, 12), mats.slate, tankX, tankBaseY + 3.9, -1.0));
  g.add(mesh(cyl(0.8, 2.2, 0.8, 12), mats.steel, tankX, tankBaseY + 6.0, -1.0));
  g.add(mesh(cyl(2.28, 2.28, 0.25, 12), neonC, tankX, tankBaseY + 3.9, -1.0));

  // Roof HVAC boxes & cable poles + drooping catenary wires across roof
  const hvacX = k === 0 ? 10.6 : -10.6;
  const hvacY = 0.6 + bayHeights[k === 0 ? 2 : 0] + 0.5;
  g.add(mesh(box(3.4, 1.8, 2.8, 0.12), mats.steel, hvacX, hvacY + 0.9, -1.2));
  g.add(mesh(cyl(0.8, 0.8, 0.3, 10), mats.graphite, hvacX, hvacY + 1.9, -1.2));

  const poleA = [-14.2, 0.6 + bayHeights[0] + 2.8, 1.2];
  const poleB = [0.0, 0.6 + bayHeights[1] + 3.2, -2.4];
  const poleC = [14.2, 0.6 + bayHeights[2] + 2.8, 1.0];
  for (const [px, py, pz] of [poleA, poleB, poleC]) {
    g.add(mesh(cyl(0.16, 0.2, 3.4, 8), mats.steel, px, py - 1.5, pz));
    g.add(mesh(cyl(0.22, 0.22, 0.25, 8), neonB, px, py + 0.2, pz));
  }
  g.add(mesh(wire([poleA, [-7.1, poleA[1] - 1.3, -0.6], poleB], 0.08, 12, 6), mats.graphite));
  g.add(mesh(wire([poleB, [7.1, poleC[1] - 1.3, -0.7], poleC], 0.08, 12, 6), mats.graphite));
  g.add(mesh(wire([[-14.2, poleA[1] - 0.6, 1.2], [0, poleA[1] - 2.0, 1.4], [14.2, poleC[1] - 0.6, 1.0]], 0.07, 14, 6), neonA));

  return g;
}

/**
 * Giant glowing cyberpunk billboard on a steel truss frame with 3D relief art.
 * kinds: 0 cat face with visor, 1 noodle bowl with steam, 2 racing car, 3 sunset over waves.
 * Size: 30 x 6 x 34.
 */
export function billboard(kind = 0) {
  const k = ((Math.round(kind) % 4) + 4) % 4;
  const g = new THREE.Group();
  const mats = bodyMats();

  const pink = paint('#ff2d95', { rough: 0.25, glow: 1.4 });
  const cyan = paint('#00e5ff', { rough: 0.25, glow: 1.35 });
  const amber = paint('#ffb000', { rough: 0.25, glow: 1.3 });
  const lime = paint('#7cff5b', { rough: 0.25, glow: 1.25 });
  const purple = paint('#9d5cff', { rough: 0.25, glow: 1.2 });
  const orange = paint('#ff5a36', { rough: 0.25, glow: 1.3 });
  const screenGlow = paint('#141a33', { rough: 0.35, coat: 0.7 });

  // Steel footings & twin braced lattice piers (y = 0..13.5, z in [-2.6, 2.6])
  for (const sx of [-10.5, 10.5]) {
    g.add(mesh(box(4.4, 1.2, 5.2, 0.14), mats.graphite, sx, 0.6, 0));
    for (const dx of [-1.1, 1.1]) {
      for (const dz of [-1.3, 1.3]) {
        g.add(mesh(cube(0.55, 12.6, 0.55), mats.steel, sx + dx, 7.2, dz));
      }
    }
    for (const hy of [4.2, 8.6, 12.6]) {
      g.add(mesh(cube(2.8, 0.4, 3.2), mats.steel, sx, hy, 0));
    }
    for (const dz of [-1.3, 1.3]) {
      g.add(place(mesh(cube(0.28, 5.2, 0.28), mats.slate, sx, 6.4, dz), 0, 0, 0.52));
      g.add(place(mesh(cube(0.28, 5.2, 0.28), mats.slate, sx, 6.4, dz), 0, 0, -0.52));
    }
  }
  // Center service ladder & power conduit
  g.add(mesh(cyl(0.28, 0.32, 13.0, 8), mats.steel, 0, 6.5, -1.0));
  g.add(mesh(cube(1.8, 1.6, 1.4), mats.slate, 2.0, 1.4, -1.0));

  // Catwalk platform & railing at y = 12.8
  g.add(mesh(box(28.0, 0.55, 5.4, 0.1), mats.steel, 0, 12.8, 0));
  g.add(mesh(cube(28.0, 0.2, 0.2), cyan, 0, 13.8, 2.55));
  g.add(mesh(cube(28.0, 0.2, 0.2), pink, 0, 13.8, -2.55));
  for (let i = -3; i <= 3; i++) {
    g.add(mesh(cube(0.22, 1.0, 0.22), mats.steel, i * 4.2, 13.3, 2.55));
    g.add(mesh(cube(0.22, 1.0, 0.22), mats.steel, i * 4.2, 13.3, -2.55));
  }

  // Thick screen cabinet (y = 13.6..31.6, x in [-14.4, 14.4], z in [-1.5, 0.5])
  g.add(mesh(box(28.8, 18.0, 2.0, 0.22), mats.navy, 0, 22.6, -0.5));
  g.add(mesh(cube(27.2, 16.4, 0.3), screenGlow, 0, 22.6, 0.45));

  // Neon outer border around billboard cabinet
  const frameCol = [cyan, orange, pink, amber][k];
  const frameAlt = [pink, cyan, lime, purple][k];
  for (const fx of [-14.6, 14.6]) {
    g.add(mesh(cube(0.45, 18.6, 2.3), frameCol, fx, 22.6, -0.45));
  }
  for (const fy of [13.5, 31.7]) {
    g.add(mesh(cube(29.6, 0.45, 2.3), frameAlt, 0, fy, -0.45));
  }

  // Rear cabinet structural ribs, fans & conduits (z = -1.6..-2.4)
  for (const rx of [-11, -5.5, 0, 5.5, 11]) {
    g.add(mesh(cube(0.5, 17.6, 0.7), mats.steel, rx, 22.6, -1.8));
  }
  for (const fx of [-6.0, 6.0]) {
    g.add(mesh(box(3.4, 3.4, 0.7, 0.12), mats.slate, fx, 22.6, -2.0));
    g.add(mesh(place(cyl(1.15, 1.15, 0.3, 10), Math.PI / 2, 0, 0), mats.graphite, fx, 22.6, -2.35));
  }

  // Top overhang floodlights & center beacon up to y = 34.0
  for (const lx of [-9, -3, 3, 9]) {
    g.add(mesh(cube(0.28, 0.28, 2.4), mats.steel, lx, 32.3, 1.3));
    g.add(mesh(box(1.1, 0.55, 0.8, 0.08), frameCol, lx, 32.0, 2.4));
  }
  g.add(mesh(cyl(0.2, 0.38, 2.2, 8), mats.steel, 0, 32.8, -0.5));
  g.add(mesh(cyl(0.36, 0.36, 0.4, 8), frameAlt, 0, 33.8, -0.5));

  // Relief picture on front (+z = 0.6..2.6)
  if (k === 0) {
    // Kind 0: Cat face with visor
    g.add(mesh(box(12.2, 10.0, 1.0, 0.9), mats.violet, 0, 22.0, 1.1));
    g.add(mesh(box(13.8, 5.2, 0.9, 0.7), mats.violet, 0, 20.6, 1.05));
    // Pointed cat ears with glowing inner triangles
    for (const sx of [-1, 1]) {
      const ear = slab([[-2.2, 0], [2.2, 0], [sx * 0.4, 4.4]], 0.9, 0.08);
      g.add(mesh(ear, mats.indigo, sx * 4.2, 26.2, 0.65));
      const inner = slab([[-1.2, 0], [1.2, 0], [sx * 0.2, 2.6]], 0.4, 0.04);
      g.add(mesh(inner, pink, sx * 4.2, 26.7, 1.45));
    }
    // Glowing cyber visor across eyes
    g.add(mesh(box(11.6, 2.6, 0.9, 0.35), cyan, 0, 23.0, 1.7));
    g.add(mesh(cube(9.6, 0.35, 0.3), amber, 0, 23.0, 2.15));
    // Cute nose & 'w' mouth + whiskers
    g.add(mesh(cyl(0.05, 0.7, 0.9, 8), pink, 0, 20.7, 1.75).rotateZ(Math.PI));
    g.add(mesh(wire([[-1.8, 19.8, 1.8], [-0.9, 19.0, 1.8], [0, 19.7, 1.8], [0.9, 19.0, 1.8], [1.8, 19.8, 1.8]], 0.2, 16, 6), pink));
    for (const sx of [-1, 1]) {
      for (let w = 0; w < 3; w++) {
        g.add(place(mesh(cube(4.2, 0.26, 0.26), w === 1 ? cyan : pink, sx * 8.6, 21.4 - w * 1.1, 1.45), 0, 0, sx * (w - 1) * 0.16));
      }
    }
    // Side neon equalizer bars
    for (let b = 0; b < 4; b++) {
      g.add(mesh(cube(1.6, 1.1 + (b % 2) * 0.9, 0.4), b % 2 ? amber : purple, -11.6, 17.0 + b * 2.8, 1.0));
      g.add(mesh(cube(1.6, 1.1 + ((b + 1) % 2) * 0.9, 0.4), b % 2 ? purple : amber, 11.6, 17.0 + b * 2.8, 1.0));
    }
  } else if (k === 1) {
    // Kind 1: Noodle bowl with steam
    const bowlPts = [[-5.2, 0], [5.2, 0], [6.6, 4.4], [-6.6, 4.4]];
    g.add(mesh(slab(bowlPts, 1.5, 0.12), orange, 0, 16.0, 0.7));
    g.add(mesh(box(13.8, 1.1, 1.7, 0.2), amber, 0, 20.6, 1.45));
    g.add(mesh(cube(9.6, 0.45, 0.4), cyan, 0, 18.2, 2.2));
    // Wavy noodle coils + toppings
    g.add(mesh(wire([[-4.8, 21.2, 1.6], [-2.4, 22.4, 2.0], [0, 21.3, 1.7], [2.5, 22.5, 2.0], [4.8, 21.3, 1.6]], 0.45, 16, 6), amber));
    g.add(mesh(wire([[-3.8, 22.0, 1.4], [-1.2, 23.0, 1.8], [1.6, 22.0, 1.6], [4.0, 22.9, 1.8]], 0.36, 14, 6), amber));
    g.add(mesh(place(cyl(1.15, 1.15, 0.6, 10), Math.PI / 2, 0, 0), pink, -2.6, 22.4, 1.8));
    // Giant angled chopsticks
    g.add(place(mesh(cyl(0.18, 0.28, 12.6, 8), cyan, 3.8, 24.4, 2.15), 0, 0, -0.52));
    g.add(place(mesh(cyl(0.18, 0.28, 12.6, 8), cyan, 5.1, 23.8, 2.15), 0, 0, -0.62));
    // Swirling rising steam wires
    for (const [sx, col] of [[-4.2, cyan], [0, pink], [3.2, lime]]) {
      g.add(mesh(wire([[sx, 23.8, 1.5], [sx - 0.9, 25.8, 1.9], [sx + 0.9, 27.8, 1.6], [sx - 0.4, 29.8, 1.9]], 0.32, 16, 6), col));
    }
  } else if (k === 2) {
    // Kind 2: Racing car in dynamic relief
    // Speed lines on left/right
    for (let s = 0; s < 5; s++) {
      g.add(mesh(cube(7.0 + (s % 2) * 3.0, 0.45, 0.35), s % 2 ? cyan : purple, -8.5 + (s % 2) * 1.2, 16.5 + s * 2.8, 0.9));
    }
    // Sleek cyber-racer chassis
    const carBody = slab([[-9.0, 0], [9.4, 0], [10.4, 1.6], [4.4, 3.4], [-3.2, 3.8], [-9.4, 2.2]], 1.4, 0.14);
    g.add(mesh(carBody, mats.violet, 1.2, 18.2, 0.9));
    // Glowing canopy cockpit
    const canopy = slab([[-3.0, 0], [3.6, 0], [1.4, 1.7], [-2.0, 1.6]], 1.1, 0.1);
    g.add(mesh(canopy, cyan, 1.2, 21.8, 1.05));
    // Rear wing
    g.add(mesh(cube(0.5, 2.2, 1.2), mats.steel, -6.8, 21.4, 1.5));
    g.add(mesh(box(3.8, 0.5, 1.4, 0.08), pink, -7.2, 22.7, 1.6));
    // Neon belt stripe & headlight beam
    g.add(mesh(cube(17.4, 0.42, 0.4), pink, 1.5, 19.6, 2.3));
    g.add(mesh(cube(3.2, 0.6, 0.5), amber, 11.2, 19.1, 1.7));
    // Glowing wheels
    for (const wx of [-4.6, 6.4]) {
      g.add(mesh(place(cyl(2.1, 2.1, 1.0, 12), Math.PI / 2, 0, 0), mats.graphite, wx, 18.2, 2.0));
      g.add(mesh(ring(1.65, 0.28, 12), cyan, wx, 18.2, 2.48));
      g.add(mesh(place(cyl(0.65, 0.65, 0.4, 8), Math.PI / 2, 0, 0), pink, wx, 18.2, 2.48));
    }
  } else {
    // Kind 3: Sunset over waves
    // Segmented neon sunset disc (5 horizontal bands in relief)
    const sunBands = [
      { y: 28.4, w: 6.2, h: 1.4, col: amber },
      { y: 26.7, w: 9.8, h: 1.3, col: amber },
      { y: 25.0, w: 11.6, h: 1.2, col: orange },
      { y: 23.4, w: 11.4, h: 1.1, col: orange },
      { y: 21.9, w: 9.8, h: 1.0, col: pink },
    ];
    for (const sb of sunBands) {
      g.add(mesh(box(sb.w, sb.h, 0.9, 0.22), sb.col, 0, sb.y, 1.05));
    }
    // Layered 3D ocean wave ridges
    const waveSpecs = [
      { y: 19.6, col: purple, amp: 1.1, z: 1.15 },
      { y: 17.8, col: cyan, amp: 1.4, z: 1.55 },
      { y: 16.0, col: pink, amp: 1.2, z: 1.95 },
    ];
    for (let wi = 0; wi < waveSpecs.length; wi++) {
      const ws = waveSpecs[wi];
      const pts = [[-12.8, -1.6], [12.8, -1.6]];
      for (let s = 12; s >= 0; s--) {
        const px = -12.8 + (s / 12) * 25.6;
        const py = Math.sin(s * 0.95 + wi * 1.4) * ws.amp + 0.8;
        pts.push([px, py]);
      }
      g.add(mesh(slab(pts, 0.7, 0.08), ws.col, 0, ws.y, ws.z - 0.35));
    }
    // Curling foam arcs + star diamonds in upper sky
    for (const [fx, fy] of [[-7.2, 19.4], [5.8, 20.2]]) {
      g.add(mesh(ring(1.3, 0.24, 10, Math.PI * 1.2), cyan, fx, fy, 2.2));
    }
    for (const [sx, sy] of [[-10.4, 28.2], [-8.4, 25.4], [9.8, 27.6], [11.2, 24.6]]) {
      g.add(place(mesh(cube(1.0, 1.0, 0.4), cyan, sx, sy, 1.1), 0, 0, Math.PI / 4));
    }
  }

  return g;
}

/**
 * Cyberpunk overhead track gate spanning the road.
 * Opening strictly free from x = -15 to 15 and up to y = 13.
 * Size: 44 x 5 x 24.
 */
export function gate() {
  const g = new THREE.Group();
  const mats = bodyMats();

  const cyan = paint('#00e5ff', { rough: 0.25, glow: 1.4 });
  const pink = paint('#ff2d95', { rough: 0.25, glow: 1.35 });
  const amber = paint('#ffb000', { rough: 0.25, glow: 1.3 });
  const winCyan = paint('#00e5ff', { rough: 0.35, coat: 0.5, glow: 0.58 });
  const winPink = paint('#ff2d95', { rough: 0.35, coat: 0.5, glow: 0.52 });

  // Twin side piers strictly outside |x| >= 15.3 (width 6.4 => x in [15.4, 21.8])
  for (const side of [-1, 1]) {
    const px = side * 18.6;
    // Grounded armored plinth (inner edge at |x| = 15.25 > 15.0)
    g.add(mesh(box(6.7, 1.4, 4.8, 0.14), mats.graphite, px, 0.7, 0));

    // 4 vertical corner steel columns (y = 1.4..21.0)
    for (const cx of [-2.7, 2.7]) {
      for (const cz of [-1.8, 1.8]) {
        g.add(mesh(cube(0.65, 19.6, 0.65), mats.steel, px + cx, 11.2, cz));
      }
    }
    // Horizontal pier collars & diagonal steel truss braces
    for (const cy of [4.8, 9.6, 14.2, 20.6]) {
      g.add(mesh(box(6.2, 0.65, 4.3, 0.1), mats.navy, px, cy, 0));
    }
    for (const cz of [-1.8, 1.8]) {
      for (const dy of [3.0, 7.2, 11.9]) {
        g.add(place(mesh(cube(0.32, 6.2, 0.32), mats.slate, px, dy, cz), 0, 0, 0.78));
        g.add(place(mesh(cube(0.32, 6.2, 0.32), mats.slate, px, dy, cz), 0, 0, -0.78));
      }
    }

    // Pier glowing core panels & vertical neon edge strips
    g.add(mesh(box(3.8, 11.4, 2.8, 0.14), mats.indigo, px, 7.4, 0));
    g.add(mesh(cube(0.28, 18.4, 0.28), side < 0 ? cyan : pink, px - side * 2.9, 10.8, 1.95));
    g.add(mesh(cube(0.28, 18.4, 0.28), side < 0 ? cyan : pink, px - side * 2.9, 10.8, -1.95));
    g.add(mesh(cube(2.2, 8.2, 3.1), side < 0 ? winCyan : winPink, px, 7.4, 0));

    // Inner pier neon chevron arrows above y = 3..11 (flush on inner face at |x| = 15.65 > 15)
    for (let c = 0; c < 3; c++) {
      const cy = 4.2 + c * 3.0;
      g.add(place(mesh(cube(0.24, 1.6, 1.2), amber, px - side * 2.95, cy, 0), 0.55, 0, 0));
    }

    // Pier top beacon antennas up to y = 24.0
    g.add(mesh(cyl(0.2, 0.35, 3.0, 8), mats.steel, px, 22.4, 0));
    g.add(mesh(cyl(0.36, 0.36, 0.4, 8), side < 0 ? pink : cyan, px, 23.8, 0));
  }

  // Overhead steel truss bridge (lowest edge at y = 13.5 > 13.0!)
  g.add(mesh(box(43.2, 0.8, 4.4, 0.12), mats.steel, 0, 14.1, 0));
  g.add(mesh(box(43.2, 0.8, 4.4, 0.12), mats.steel, 0, 21.0, 0));
  for (const cz of [-1.9, 1.9]) {
    for (let i = -5; i <= 5; i++) {
      g.add(mesh(cube(0.42, 6.8, 0.42), mats.steel, i * 3.0, 17.55, cz));
      if (i < 5) {
        g.add(place(mesh(cube(0.3, 7.4, 0.3), mats.slate, i * 3.0 + 1.5, 17.55, cz), 0, 0, (i % 2 ? 1 : -1) * 0.42));
      }
    }
  }
  // Underside neon soffit chevrons along y = 13.55 (strictly > 13.0)
  for (const cx of [-9.0, -3.0, 3.0, 9.0]) {
    for (const sx of [-1, 1]) {
      g.add(place(mesh(cube(1.8, 0.25, 0.4), cyan, cx + sx * 0.65, 13.55, 0), 0, sx * 0.55, 0));
    }
  }

  // Central double-sided glowing display cabinet (y = 14.8..20.4, z in [-1.6, 1.6])
  g.add(mesh(box(17.6, 5.4, 2.8, 0.18), mats.navy, 0, 17.6, 0));
  g.add(mesh(cube(16.6, 4.4, 3.0), mats.graphite, 0, 17.6, 0));
  for (const fz of [-1.52, 1.52]) {
    // Neon border frame
    g.add(mesh(cube(17.2, 0.3, 0.2), pink, 0, 19.9, fz));
    g.add(mesh(cube(17.2, 0.3, 0.2), cyan, 0, 15.3, fz));
    // Equalizer bar graphics + center diamond emblem
    for (let b = 0; b < 6; b++) {
      const bx = -6.6 + (b < 3 ? b * 1.4 : (b + 1.5) * 1.4);
      const bh = 1.4 + ((b * 2) % 3) * 0.8;
      g.add(mesh(cube(0.8, bh, 0.22), b % 2 ? cyan : amber, bx, 17.6, fz));
    }
    g.add(place(mesh(cube(2.2, 2.2, 0.26), pink, 0, 17.6, fz), 0, 0, Math.PI / 4));
    g.add(place(mesh(cube(1.1, 1.1, 0.32), cyan, 0, 17.6, fz), 0, 0, Math.PI / 4));
  }

  // Flanking neon chevrons on both front (+z) and back (-z) of arch (x = +-12.0)
  for (const side of [-1, 1]) {
    const cx = side * 12.2;
    g.add(mesh(box(5.0, 4.4, 2.4, 0.12), mats.indigo, cx, 17.6, 0));
    for (const fz of [-1.35, 1.35]) {
      for (const oy of [-0.9, 0.6]) {
        g.add(place(mesh(cube(2.0, 0.42, 0.26), side < 0 ? cyan : pink, cx - 0.6, 17.6 + oy, fz), 0, 0, 0.52));
        g.add(place(mesh(cube(2.0, 0.42, 0.26), side < 0 ? cyan : pink, cx + 0.6, 17.6 + oy, fz), 0, 0, -0.52));
      }
    }
  }

  // Top center arch crown & beacons (y = 21.4..24.0)
  g.add(mesh(box(12.0, 1.2, 3.2, 0.14), mats.slate, 0, 22.0, 0));
  for (const ax of [-4.5, 0, 4.5]) {
    g.add(mesh(cyl(0.16, 0.26, 1.4, 8), mats.steel, ax, 23.2, 0));
    g.add(mesh(cyl(0.28, 0.28, 0.32, 8), amber, ax, 23.82, 0));
  }

  return g;
}

/**
 * Sleek three-car cyberpunk monorail train seen from the side, long along x, bottom at y = 0.
 * Size: 70 x 7 x 9.
 */
export function train() {
  const g = new THREE.Group();
  const mats = bodyMats();

  const cyan = paint('#00e5ff', { rough: 0.25, glow: 1.35 });
  const pink = paint('#ff2d95', { rough: 0.25, glow: 1.35 });
  const amber = paint('#ffb000', { rough: 0.25, glow: 1.3 });
  const winCyan = paint('#00e5ff', { rough: 0.3, coat: 0.6, glow: 0.58 });
  const winAmber = paint('#ffb000', { rough: 0.3, coat: 0.6, glow: 0.52 });

  // Continuous monorail guideway bogie skirt at y = 0..1.7 (x in [-33.6, 33.6])
  g.add(mesh(box(66.4, 1.7, 3.8, 0.18), mats.graphite, 0, 0.85, 0));
  g.add(mesh(cube(63.0, 0.26, 4.1), cyan, 0, 1.35, 0));

  // Build 3 cars: left (-23.6), center (0), right (+23.6)
  const cars = [
    { cx: -23.6, len: 22.8, dir: -1 },
    { cx: 0, len: 21.4, dir: 0 },
    { cx: 23.6, len: 22.8, dir: 1 },
  ];

  for (let ci = 0; ci < cars.length; ci++) {
    const c = cars[ci];
    const bodyLen = c.dir === 0 ? c.len : c.len - 5.2;
    const bodyCx = c.dir === 0 ? c.cx : c.cx - c.dir * 2.6;

    // Lower hull & sleek rounded upper coach body
    g.add(mesh(box(bodyLen, 1.6, 6.4, 0.35), mats.steel, bodyCx, 2.5, 0));
    g.add(mesh(box(bodyLen, 4.4, 6.6, 0.65), ci === 1 ? mats.indigo : mats.navy, bodyCx, 5.2, 0));
    g.add(mesh(box(bodyLen - 0.8, 1.1, 5.2, 0.4), mats.slate, bodyCx, 7.6, 0));

    // Neon belt stripes along both +z and -z flanks
    g.add(mesh(cube(bodyLen - 0.4, 0.26, 6.72), pink, bodyCx, 3.3, 0));
    g.add(mesh(cube(bodyLen - 0.8, 0.2, 6.32), cyan, bodyCx, 7.1, 0));

    // Lit passenger window band (both +z and -z) divided by dark mullions
    const winW = bodyLen - 2.6;
    g.add(mesh(cube(winW, 1.75, 6.74), ci === 1 ? winAmber : winCyan, bodyCx, 5.4, 0));
    const mullions = Math.floor(winW / 2.2);
    for (let m = 0; m <= mullions; m++) {
      const mx = bodyCx - winW * 0.5 + m * (winW / mullions);
      g.add(mesh(cube(0.32, 1.95, 6.82), mats.steel, mx, 5.4, 0));
    }

    // Two sliding passenger doors per car with neon seam strips
    for (const dx of [-bodyLen * 0.26, bodyLen * 0.26]) {
      g.add(mesh(cube(2.2, 4.0, 6.78), mats.graphite, bodyCx + dx, 4.4, 0));
      g.add(mesh(cube(0.18, 3.8, 6.86), pink, bodyCx + dx, 4.4, 0));
    }

    // Roof HVAC pods & sensor fins (y = 8.15..8.95)
    for (const hx of [-bodyLen * 0.25, bodyLen * 0.25]) {
      g.add(mesh(box(3.4, 0.75, 3.2, 0.2), mats.steel, bodyCx + hx, 8.4, 0));
      g.add(mesh(cube(2.2, 0.2, 3.3), cyan, bodyCx + hx, 8.4, 0));
    }
    g.add(mesh(box(1.4, 0.6, 0.4, 0.08), mats.steel, bodyCx, 8.65, 0));

    // Aerodynamic tapered nose/tail cab for outer cars (extending cleanly to x = +-35.0)
    if (c.dir !== 0) {
      const noseX = c.cx + c.dir * 8.4; // inner join around +-11.4 - 2.6 => end reaches +-35.0
      const nosePts = c.dir > 0
        ? [[-3.2, 0], [3.0, 0], [2.2, 3.2], [-3.2, 5.2]]
        : [[3.2, 0], [-3.0, 0], [-2.2, 3.2], [3.2, 5.2]];
      const noseGeo = slab(nosePts, 6.2, 0.22);
      noseGeo.translate(0, 0, -3.1);
      g.add(mesh(noseGeo, mats.navy, noseX, 2.0, 0));

      // Glowing sloped cockpit windshield visor & front headlights
      const visorX = noseX + c.dir * 0.4;
      const visor = mesh(box(3.6, 1.5, 5.4, 0.25), winCyan, visorX, 5.2, 0);
      visor.rotation.z = -c.dir * 0.45;
      g.add(visor);
      for (const hz of [-1.8, 1.8]) {
        g.add(mesh(box(0.8, 0.55, 1.1, 0.12), c.dir > 0 ? amber : pink, noseX + c.dir * 2.8, 2.7, hz));
      }
      g.add(mesh(cube(4.4, 0.24, 6.4), pink, noseX - c.dir * 0.4, 3.3, 0));
    }
  }

  // Accordion gangway bellows between cars (at x = -11.45 and x = +11.45)
  for (const gx of [-11.45, 11.45]) {
    g.add(mesh(box(1.5, 5.4, 5.6, 0.14), mats.graphite, gx, 4.7, 0));
    for (const bx of [-0.45, 0, 0.45]) {
      g.add(mesh(cube(0.18, 5.6, 5.85), mats.steel, gx + bx, 4.7, 0));
    }
  }

  return g;
}

/**
 * Giant sitting holographic cat built of glowing wire lines on a round projector plate.
 * Size: 26 x 26 x 40.
 */
export function holoCat() {
  const g = new THREE.Group();
  const mats = bodyMats();

  const cyan = paint('#00e5ff', { rough: 0.2, glow: 1.45 });
  const pink = paint('#ff2d95', { rough: 0.2, glow: 1.4 });
  const purple = paint('#9d5cff', { rough: 0.25, glow: 1.15 });
  const amber = paint('#ffb000', { rough: 0.2, glow: 1.45 });

  // Round projector base plate (y = 0..3.6, max radius 12.6 => 25.2 <= 26)
  g.add(mesh(cyl(12.6, 12.6, 1.2, 14), mats.graphite, 0, 0.6, 0));
  g.add(mesh(cyl(10.6, 11.5, 1.2, 14), mats.navy, 0, 1.8, 0));
  g.add(mesh(cyl(8.4, 9.2, 1.0, 14), mats.steel, 0, 2.9, 0));
  g.add(mesh(cyl(6.2, 6.2, 0.28, 14), cyan, 0, 3.46, 0));

  // Glowing projector perimeter rings
  g.add(place(mesh(ring(11.9, 0.22, 14), cyan, 0, 1.24, 0), Math.PI / 2, 0, 0));
  g.add(place(mesh(ring(8.8, 0.2, 14), pink, 0, 3.44, 0), Math.PI / 2, 0, 0));

  // 6 radial emitter lens pods around the projector plate
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const pod = new THREE.Group();
    pod.position.set(Math.cos(a) * 10.6, 2.3, Math.sin(a) * 10.6);
    pod.rotation.y = -a + Math.PI / 2;
    pod.add(mesh(box(1.8, 1.2, 2.0, 0.14), mats.steel, 0, 0, 0));
    pod.add(place(mesh(cyl(0.55, 0.65, 1.0, 8), i % 2 ? pink : cyan, 0, 0.65, -0.45), -0.55, 0, 0));
    g.add(pod);
  }

  // Sitting Cat Body Wireframe Cage (y = 4.2..22.6)
  const bodyRings = [
    { y: 4.5, r: 5.6, col: cyan },
    { y: 8.5, r: 6.4, col: cyan },
    { y: 12.8, r: 5.8, col: purple },
    { y: 17.2, r: 4.8, col: cyan },
    { y: 21.8, r: 3.6, col: cyan },
  ];
  for (const br of bodyRings) {
    g.add(place(mesh(ring(br.r, 0.22, 14), br.col, 0, br.y, -0.3), Math.PI / 2, 0, 0));
  }

  // 8 longitudinal wireframe ribs along the sitting body
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pts = [
      [ca * 5.6, 4.5, -0.3 + sa * 5.6],
      [ca * 6.5, 8.8, -0.3 + sa * 6.5],
      [ca * 5.7, 13.5, -0.3 + sa * 5.7],
      [ca * 4.6, 17.8, -0.3 + sa * 4.6],
      [ca * 3.6, 22.0, -0.3 + sa * 3.6],
    ];
    g.add(mesh(wire(pts, 0.18, 12, 6), i % 2 ? cyan : purple));
  }

  // Seated haunch wire loops on left/right + front legs & paws
  for (const s of [-1, 1]) {
    const haunch = [
      [s * 4.6, 4.6, -2.5], [s * 7.6, 7.6, -1.2], [s * 7.2, 11.8, 0.8], [s * 5.2, 12.2, 2.2],
    ];
    g.add(mesh(wire(haunch, 0.22, 10, 6), pink));
    // Front leg wires + paw ring
    g.add(mesh(wire([[s * 2.4, 16.8, 3.6], [s * 2.6, 10.6, 4.8], [s * 2.6, 4.6, 5.2]], 0.2, 10, 6), cyan));
    g.add(mesh(wire([[s * 3.4, 16.0, 2.8], [s * 3.5, 10.2, 4.0], [s * 3.4, 4.6, 4.6]], 0.18, 10, 6), cyan));
    g.add(place(mesh(ring(1.15, 0.18, 10), pink, s * 2.9, 4.5, 5.2), Math.PI / 2, 0, 0));
  }

  // Collar ring & hanging diamond bell glyph
  g.add(place(mesh(ring(3.85, 0.28, 14), pink, 0, 22.4, -0.1), Math.PI / 2, 0, 0));
  g.add(place(mesh(ring(0.95, 0.2, 8), amber, 0, 20.6, 4.0), 0, 0, Math.PI / 4));

  // Sweeping Hologram Cat Tail curving behind and to +x (stays inside r <= 12)
  const tailPtsA = [[0, 5.2, -5.6], [4.6, 6.4, -8.8], [8.8, 10.2, -7.2], [9.8, 15.0, -3.2], [8.4, 18.4, 0.2]];
  const tailPtsB = [[0, 6.2, -5.8], [4.8, 7.6, -9.4], [9.4, 11.4, -7.6], [10.4, 16.0, -3.2], [8.8, 19.0, 0.6]];
  g.add(mesh(wire(tailPtsA, 0.2, 16, 6), cyan));
  g.add(mesh(wire(tailPtsB, 0.18, 16, 6), pink));
  for (const [tx, ty, tz] of [[4.6, 7.0, -9.1], [9.1, 10.8, -7.4], [10.1, 15.5, -3.2]]) {
    g.add(place(mesh(ring(0.85, 0.15, 8), cyan, tx, ty, tz), 0.6, 0.5, 0));
  }

  // Hologram Cat Head (y = 22.8..34.0, centered at y = 28.2, z = 0.6)
  const headRings = [
    { y: 24.4, r: 4.1 },
    { y: 26.8, r: 5.5 },
    { y: 29.2, r: 5.6 },
    { y: 31.8, r: 4.5 },
    { y: 33.6, r: 2.8 },
  ];
  for (const hr of headRings) {
    g.add(place(mesh(ring(hr.r, 0.2, 14), cyan, 0, hr.y, 0.6), Math.PI / 2, 0, 0));
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pts = [
      [ca * 3.6, 23.0, 0.6 + sa * 3.6],
      [ca * 5.6, 28.0, 0.6 + sa * 5.6],
      [ca * 4.2, 32.2, 0.6 + sa * 4.2],
      [0, 34.2, 0.6],
    ];
    g.add(mesh(wire(pts, 0.18, 10, 6), i % 2 ? cyan : purple));
  }

  // Cheek tufts, cyber eyes, nose, 'w' mouth & whiskers
  for (const s of [-1, 1]) {
    g.add(mesh(wire([[s * 5.2, 27.0, 0.8], [s * 7.2, 27.4, 1.2], [s * 5.4, 29.0, 0.8]], 0.18, 8, 6), pink));
    // Slanted glowing cyber-eye visor loop
    g.add(mesh(wire([
      [s * 1.4, 28.8, 5.8], [s * 2.5, 29.6, 5.4], [s * 3.6, 28.9, 4.9], [s * 2.5, 28.3, 5.4], [s * 1.4, 28.8, 5.8],
    ], 0.2, 8, 6), amber));
    // 3 glowing whiskers per side
    for (let w = 0; w < 3; w++) {
      g.add(mesh(wire([
        [s * 4.2, 26.8 - w * 0.7, 4.2],
        [s * 8.4, 27.2 - w * 1.0, 4.6],
      ], 0.13, 6, 5), w === 1 ? pink : cyan));
    }
  }
  // Nose triangle + mouth
  g.add(mesh(wire([[-0.7, 27.4, 6.0], [0.7, 27.4, 6.0], [0, 26.6, 6.2], [-0.7, 27.4, 6.0]], 0.16, 6, 5), pink));
  g.add(mesh(wire([[-1.5, 25.8, 5.8], [-0.7, 25.1, 5.9], [0, 25.8, 6.0], [0.7, 25.1, 5.9], [1.5, 25.8, 5.8]], 0.16, 10, 6), cyan));

  // Giant 3D Wireframe Pointed Cat Ears reaching y = 39.8 <= 40.0
  for (const s of [-1, 1]) {
    const tip = [s * 4.2, 39.8, 0.8];
    const b1 = [s * 1.6, 33.0, 2.2];
    const b2 = [s * 5.2, 32.0, 1.4];
    const b3 = [s * 3.6, 32.6, -1.6];
    g.add(mesh(wire([b1, tip, b2], 0.22, 8, 6), cyan));
    g.add(mesh(wire([b3, tip], 0.2, 6, 6), purple));
    g.add(mesh(wire([b1, b2, b3, b1], 0.18, 8, 6), cyan));
    // Inner glowing magenta ear triangle
    g.add(mesh(wire([[s * 2.2, 33.6, 2.0], [s * 4.0, 38.2, 1.1], [s * 4.5, 33.0, 1.4], [s * 2.2, 33.6, 2.0]], 0.18, 8, 6), pink));
  }

  // Floating outer holographic scan rings
  g.add(place(mesh(ring(9.2, 0.12, 14), purple, 0, 14.0, 0), Math.PI / 2, 0.08, 0));
  g.add(place(mesh(ring(7.8, 0.12, 14), purple, 0, 27.5, 0), Math.PI / 2, -0.08, 0));

  return g;
}
