import * as THREE from 'three/webgpu';
import { paint, mesh, box, cyl, lathe, wire, slab, taper } from '../shapes.js';

const PALETTE = {
  leaf: '#5FA052',
  deepLeaf: '#2F6B4F',
  petalPink: '#F08FB0',
  butter: '#F7D774',
  coral: '#EE6C4D',
  lilac: '#A98BD6',
  terracotta: '#C9673F',
  bark: '#6B4A36',
  cream: '#FFF6E0',
  soil: '#3B281E',
  charcoal: '#23272D',
  steel: '#B8C2C8',
  lantern: '#FFD27A',
};

/** Closed end-cap for an exposed wire endpoint at `pos` pointing along `dir`. */
function capWireEnd(group, pos, dir, radius, material, sides = 10) {
  const cap = mesh(cyl(radius, radius, radius * 0.6, sides), material, ...pos);
  cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
  group.add(cap);
}

/** Smoothly taper a wire TubeGeometry along its curve length via ring centroids. */
function taperedWire(points, rFn, steps = 28, sides = 20) {
  const geo = wire(points, 1.0, steps, sides, false);
  ({ tubularSegments: steps, radialSegments: sides } = geo.parameters); // fewer than asked for on Low
  const pos = geo.attributes.position;
  const ringStride = sides + 1;
  for (let i = 0; i <= steps; i++) {
    const r = rFn(i / steps);
    const base = i * ringStride;
    let cx = 0, cy = 0, cz = 0;
    for (let j = 0; j < sides; j++) {
      cx += pos.getX(base + j);
      cy += pos.getY(base + j);
      cz += pos.getZ(base + j);
    }
    cx /= sides; cy /= sides; cz /= sides;
    for (let j = 0; j <= sides; j++) {
      const idx = base + j;
      pos.setXYZ(
        idx,
        cx + (pos.getX(idx) - cx) * r,
        cy + (pos.getY(idx) - cy) * r,
        cz + (pos.getZ(idx) - cz) * r
      );
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** Flip triangle winding on a geometry after mirroring one coordinate axis. */
function flipWinding(geo) {
  const pos = geo.attributes.position;
  if (geo.index) {
    const idx = geo.index.array;
    for (let i = 0; i < idx.length; i += 3) {
      const tmp = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = tmp;
    }
  } else {
    for (let i = 0; i < pos.count; i += 3) {
      const a = i + 1;
      const b = i + 2;
      const ax = pos.getX(a), ay = pos.getY(a), az = pos.getZ(a);
      pos.setXYZ(a, pos.getX(b), pos.getY(b), pos.getZ(b));
      pos.setXYZ(b, ax, ay, az);
    }
  }
}

/** Thick V-folded, arched leaf blade pointing along +z with upward +y arch and V-fold. */
function makeFoldedLeaf(length, halfWidth, arch, fold, thick, material, baseRatio = 0.14) {
  const segs = 6;
  const profile = [];
  const spineY = (t) => arch * (t * 1.45 - t * t * 1.65);

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const hShift = i === segs ? 0 : thick * 0.5;
    profile.push([length * t, spineY(t) + hShift]);
  }
  for (let i = segs - 1; i >= 0; i--) {
    const t = i / segs;
    profile.push([length * t, spineY(t) - thick * 0.5]);
  }

  const buildHalf = (side) => {
    const geo = slab(profile, halfWidth, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i); // along length
      const ly = pos.getY(i); // arch + thickness
      const lz = pos.getZ(i); // 0..halfWidth
      const t = THREE.MathUtils.clamp(lx / length, 0, 1);
      const wScale = (1 - baseRatio) * Math.sin(Math.pow(t, 0.72) * Math.PI) + baseRatio * (1 - t);
      const u = (lz / halfWidth) * wScale;
      // Map length -> +z, arch+fold -> +y, halfWidth -> +-x
      pos.setXYZ(i, side * u * halfWidth, ly + fold * u, lx);
    }
    if (side > 0) flipWinding(geo);
    geo.computeVertexNormals();
    return mesh(geo, material);
  };

  const g = new THREE.Group();
  g.add(buildHalf(1));
  g.add(buildHalf(-1));
  return g;
}

/** Thick sculpted petal slab pointing along +z from origin. */
function makePetal(length, halfWidth, thick, cup, material) {
  const outline = [
    [-halfWidth * 0.32, 0],
    [-halfWidth * 0.85, length * 0.38],
    [-halfWidth, length * 0.74],
    [-halfWidth * 0.55, length * 0.94],
    [0, length],
    [halfWidth * 0.55, length * 0.94],
    [halfWidth, length * 0.74],
    [halfWidth * 0.85, length * 0.38],
    [halfWidth * 0.32, 0],
  ];
  const geo = slab(outline, thick, 0.08);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(y / length, 0, 1);
    const lift = cup * Math.sin(t * Math.PI * 0.85) + Math.abs(x / halfWidth) * cup * 0.28;
    pos.setXYZ(i, x, z + lift, y);
  }
  flipWinding(geo);
  geo.computeVertexNormals();
  return mesh(geo, material);
}

/** Hash helper for deterministic small variations. */
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function daisy(height = 46) {
  const g = new THREE.Group();
  const stemMat = paint(PALETTE.leaf, { rough: 0.52, coat: 0.25 });
  const deepLeafMat = paint(PALETTE.deepLeaf, { rough: 0.48, coat: 0.3 });
  const petalMat = paint(PALETTE.cream, { rough: 0.32, coat: 0.5 });
  const centerMat = paint(PALETTE.butter, { rough: 0.55 });
  const ringMat = paint(PALETTE.coral, { rough: 0.6 });

  const tilt = 0.45;
  const yHead = Math.max(12, height - 12 * Math.sin(tilt) - 1.5);

  // Root collar resting flat on y = 0
  g.add(mesh(cyl(1.3, 1.9, 1.5, 20), deepLeafMat, 0, 0.75, 0));

  // Gently bent stem arching up to flower head
  const stemPts = [
    [0, 0.6, 0],
    [-1.4, yHead * 0.32, -0.4],
    [-0.6, yHead * 0.66, 0.4],
    [0.2, yHead * 0.88, 1.4],
    [0, yHead, 2.0],
  ];
  g.add(mesh(wire(stemPts, 1.0, 20, 12), stemMat));

  // Two chunky folded leaves along lower & mid stem
  const leafConfigs = [
    { pos: [-1.35, yHead * 0.28, -0.3], rotY: -1.35, rotX: -0.38, len: 14.5, hw: 3.4, mat: stemMat },
    { pos: [-0.7, yHead * 0.56, 0.2], rotY: 1.45, rotX: -0.44, len: 12.5, hw: 3.0, mat: deepLeafMat },
  ];
  for (const cfg of leafConfigs) {
    const lf = makeFoldedLeaf(cfg.len, cfg.hw, 2.6, 1.1, 0.42, cfg.mat, 0.16);
    lf.position.set(...cfg.pos);
    lf.rotation.order = 'YXZ';
    lf.rotation.y = cfg.rotY;
    lf.rotation.x = cfg.rotX;
    g.add(lf);
  }

  // Flower head tilted to face up and slightly to +z
  const head = new THREE.Group();
  head.position.set(0, yHead, 2.0);
  head.rotation.x = tilt;

  // Green calyx cup underneath head
  const calyxProfile = [
    [0, -1.6], [1.6, -1.6], [3.4, -0.8], [4.6, 0.2], [4.2, 0.9], [0, 0.9],
  ];
  head.add(mesh(lathe(calyxProfile, 22), deepLeafMat));

  // Plump golden-butter center cushion + warm inner ring
  const domeProfile = [
    [0, 0.4], [4.3, 0.4], [4.45, 1.0], [3.7, 1.85], [2.1, 2.35], [0, 2.5],
  ];
  head.add(mesh(lathe(domeProfile, 24), centerMat));
  const innerRing = [
    [1.8, 2.26], [2.45, 2.28], [2.2, 2.45], [1.65, 2.42], [1.8, 2.26],
  ];
  head.add(mesh(lathe(innerRing, 22), ringMat));

  // 14 thick cream petals reaching radius 12
  const petalGeo = makePetal(8.4, 1.65, 0.48, 0.45, petalMat).geometry;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.rotation.y = a;
    const p = mesh(petalGeo, petalMat, 0, 0.48 + (i % 2) * 0.14, 3.55);
    p.rotation.x = -0.14 + ((i % 3) - 1) * 0.04;
    p.rotation.z = ((i % 2) - 0.5) * 0.06;
    holder.add(p);
    head.add(holder);
  }

  g.add(head);
  return g;
}

export function tulip(color = PALETTE.coral, height = 40) {
  const g = new THREE.Group();
  const stemMat = paint(PALETTE.leaf, { rough: 0.5, coat: 0.25 });
  const leafMat = paint(PALETTE.deepLeaf, { rough: 0.45, coat: 0.35 });
  const petalMat = paint(color, { rough: 0.28, coat: 0.55 });
  const stamenMat = paint(PALETTE.butter, { rough: 0.5 });

  const cupH = 9.8;
  const yCup = Math.max(10, height - cupH);

  // Root collar resting on y = 0
  g.add(mesh(cyl(1.4, 2.0, 1.5, 20), leafMat, 0, 0.75, 0));

  // Graceful slightly curved stem
  const stemPts = [
    [0, 0.5, 0],
    [-0.9, yCup * 0.35, -0.3],
    [0.6, yCup * 0.72, 0.4],
    [0, yCup + 0.6, 0],
  ];
  g.add(mesh(wire(stemPts, 0.95, 18, 12), stemMat));

  // Two long folded leaves hugging and sweeping up from the base
  const leaf1 = makeFoldedLeaf(height * 0.64, 3.4, 2.8, 1.5, 0.42, leafMat, 0.32);
  leaf1.position.set(-0.4, 0.6, 0.3);
  leaf1.rotation.order = 'YXZ';
  leaf1.rotation.y = -1.45;
  leaf1.rotation.x = -1.12;
  g.add(leaf1);

  const leaf2 = makeFoldedLeaf(height * 0.54, 3.1, 2.5, 1.35, 0.42, stemMat, 0.32);
  leaf2.position.set(0.4, 0.8, -0.2);
  leaf2.rotation.order = 'YXZ';
  leaf2.rotation.y = 1.65;
  leaf2.rotation.x = -1.04;
  g.add(leaf2);

  // Cup of 6 petals (outer radius 7 at flared rim, height cupH)
  const cup = new THREE.Group();
  cup.position.set(0, yCup, 0);

  // Calyx seat & golden pistil inside cup
  cup.add(mesh(lathe([[0, -0.8], [1.4, -0.6], [2.5, 0.5], [1.8, 1.2], [0, 1.2]], 20), stemMat));
  cup.add(mesh(cyl(0.65, 0.5, 3.6, 12), stamenMat, 0, 2.5, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    cup.add(mesh(cyl(0.28, 0.2, 2.4, 8), stamenMat, Math.cos(a) * 0.9, 2.2, Math.sin(a) * 0.9));
  }

  // Cupped petal geometry: broad spooned tulip petal curving up and outward to radius 7
  const pOutline = [
    [-1.2, 0],
    [-3.1, 3.2],
    [-3.4, 6.8],
    [-1.9, 9.4],
    [0, 10.4],
    [1.9, 9.4],
    [3.4, 6.8],
    [3.1, 3.2],
    [1.2, 0],
  ];
  const makeTulipPetalGeo = (cupDepth) => {
    const geo = slab(pOutline, 0.46, 0.08);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const t = THREE.MathUtils.clamp(y / 10.4, 0, 1);
      const bowl = Math.sin(t * Math.PI) * cupDepth - (x * x) * 0.11 + t * t * 0.45;
      pos.setXYZ(i, x, y, z + bowl);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const innerGeo = makeTulipPetalGeo(2.0);
  const outerGeo = makeTulipPetalGeo(2.35);

  for (let i = 0; i < 6; i++) {
    const isOuter = i % 2 === 0;
    const holder = new THREE.Group();
    holder.rotation.y = (i / 6) * Math.PI * 2;
    const p = mesh(isOuter ? outerGeo : innerGeo, petalMat, 0, 0.1, isOuter ? 2.1 : 1.55);
    p.rotation.x = isOuter ? 0.44 : 0.32;
    holder.add(p);
    cup.add(holder);
  }

  g.add(cup);
  return g;
}

export function mushroom(size = 1) {
  const g = new THREE.Group();
  const stemMat = paint(PALETTE.cream, { rough: 0.72 });
  const gillMat = paint('#E8D3B0', { rough: 0.82 });
  const capMat = paint(PALETTE.coral, { rough: 0.28, coat: 0.6 });
  const spotMat = paint(PALETTE.cream, { rough: 0.62 });

  // Fat toadstool stem (max radius 5 at plump lower belly, resting on y = 0)
  const stemProfile = [
    [0, 0],
    [4.4, 0],
    [4.95, 2.2],
    [5.0, 4.4],
    [4.45, 7.2],
    [3.95, 9.5],
    [4.75, 10.2],
    [3.85, 10.8],
    [4.15, 13.0],
    [0, 13.0],
  ];
  g.add(mesh(lathe(stemProfile, 24), stemMat));

  // Underside gill cone & 20 radial gill blades tucked cleanly inside the cap rim
  const gillBaseProfile = [
    [3.8, 11.4],
    [8.5, 11.1],
    [13.1, 10.8],
    [13.1, 12.2],
    [3.8, 12.8],
    [3.8, 11.4],
  ];
  g.add(mesh(lathe(gillBaseProfile, 24), gillMat));

  const gillOutline = [
    [3.85, 11.2],
    [12.7, 10.65],
    [12.7, 11.45],
    [3.85, 12.0],
  ];
  const gillBladeGeo = slab(gillOutline, 0.22, 0);
  for (let i = 0; i < 20; i++) {
    const blade = mesh(gillBladeGeo, gillMat, 0, 0, -0.11);
    const holder = new THREE.Group();
    holder.rotation.y = (i / 20) * Math.PI * 2;
    holder.add(blade);
    g.add(holder);
  }

  // Plump rounded toadstool cap: outer radius 14, total height 20
  const capProfile = [
    [0, 11.8],
    [12.8, 11.0],
    [13.6, 10.6],
    [14.0, 11.4],
    [13.6, 13.2],
    [11.8, 15.8],
    [8.4, 18.2],
    [4.2, 19.65],
    [0, 20.0],
  ];
  const capGeo = lathe(capProfile, 26);
  // Subtle organic cap rim wave for handmade charm
  const cPos = capGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const x = cPos.getX(i);
    const y = cPos.getY(i);
    const z = cPos.getZ(i);
    if (y < 14.5) {
      const a = Math.atan2(z, x);
      const t = 1 - Math.max(0, (y - 10.6) / 3.9);
      cPos.setY(i, y + Math.sin(a * 3 + 0.5) * 0.28 * t);
    }
  }
  capGeo.computeVertexNormals();
  g.add(mesh(capGeo, capMat));

  // Raised cream spots embedded on the cap dome along surface normals
  const spots = [
    { a: 0.3, r: 9.8, y: 16.4, rad: 1.9, nx: 0.55, ny: 0.83 },
    { a: 1.5, r: 7.2, y: 18.3, rad: 1.7, nx: 0.40, ny: 0.91 },
    { a: 2.6, r: 11.2, y: 15.1, rad: 2.1, nx: 0.65, ny: 0.76 },
    { a: 3.7, r: 8.6, y: 17.5, rad: 1.6, nx: 0.48, ny: 0.87 },
    { a: 4.8, r: 10.8, y: 15.6, rad: 1.95, nx: 0.61, ny: 0.79 },
    { a: 5.7, r: 6.2, y: 18.8, rad: 1.45, nx: 0.34, ny: 0.94 },
    { a: 0.95, r: 12.6, y: 13.5, rad: 1.35, nx: 0.78, ny: 0.62 },
    { a: 2.1, r: 4.2, y: 19.35, rad: 1.5, nx: 0.22, ny: 0.97 },
    { a: 4.15, r: 12.5, y: 13.7, rad: 1.3, nx: 0.76, ny: 0.65 },
    { a: 5.25, r: 12.7, y: 13.3, rad: 1.25, nx: 0.79, ny: 0.61 },
  ];
  const up = new THREE.Vector3(0, 1, 0);
  for (const s of spots) {
    const px = Math.cos(s.a) * s.r;
    const pz = Math.sin(s.a) * s.r;
    const n = new THREE.Vector3(Math.cos(s.a) * s.nx, s.ny, Math.sin(s.a) * s.nx).normalize();
    const spot = mesh(cyl(s.rad * 0.76, s.rad, 0.7, 20), spotMat, px, s.y - 0.1, pz);
    spot.quaternion.setFromUnitVectors(up, n);
    g.add(spot);
  }

  g.scale.setScalar(size);
  return g;
}

export function wateringCan() {
  const g = new THREE.Group();
  const bodyMat = paint(PALETTE.leaf, { rough: 0.36, metal: 0.25, coat: 0.4 });
  const trimMat = paint(PALETTE.deepLeaf, { rough: 0.42, metal: 0.25 });
  const brassMat = paint(PALETTE.butter, { rough: 0.32, metal: 0.75 });

  // Body centered at x = -4.5 so rear handle (-22) and front rose (+22) stay centered on x = 0
  const bodyX = -4.5;
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(bodyX, 0, 0);

  // Tapered tin body (radius 11 at base -> 9.8 at top, height 22.5) with rolled foot and lip
  const canProfile = [
    [0, 0], [10.8, 0], [11.0, 0.4], [11.0, 1.3],
    [10.65, 1.5], [10.45, 6.0], [10.2, 11.2], [10.4, 11.6], [10.1, 12.0],
    [9.85, 17.5], [9.75, 21.4], [10.25, 21.9], [10.25, 22.5], [9.45, 22.5],
    [9.3, 21.3], [9.4, 12.0], [10.1, 2.0], [0, 2.0],
  ];
  const bodyGeo = lathe(canProfile, 28);

  // Three localized smooth dents on the tin sides
  const dents = [
    { x: -3.2, y: 14.5, z: 9.8, r: 4.5, depth: 0.85 },
    { x: 4.0, y: 8.5, z: -9.5, r: 4.2, depth: 0.8 },
    { x: -7.5, y: 10.5, z: -6.8, r: 3.8, depth: 0.7 },
  ];
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const radial = Math.hypot(vx, vz);
    if (radial < 8.5 || vy < 2.5 || vy > 20.5) continue;
    let push = 0;
    for (const d of dents) {
      const dist = Math.hypot(vx - d.x, vy - d.y, vz - d.z);
      if (dist < d.r) {
        const w = 0.5 + 0.5 * Math.cos((dist / d.r) * Math.PI);
        push = Math.max(push, d.depth * w);
      }
    }
    if (push > 0) {
      const scale = (radial - push) / radial;
      pos.setX(i, vx * scale);
      pos.setZ(i, vz * scale);
    }
  }
  bodyGeo.computeVertexNormals();
  bodyGroup.add(mesh(bodyGeo, bodyMat));

  // Half-hood splash shield on the +x side of the top opening
  const hoodPts = [];
  for (let i = 0; i <= 14; i++) {
    const a = -Math.PI * 0.52 + (i / 14) * Math.PI * 1.04;
    hoodPts.push([Math.cos(a) * 10.05, Math.sin(a) * 10.05]);
  }
  hoodPts.push([-1.2, 9.8], [-1.2, -9.8]);
  const hoodGeo = slab(hoodPts, 0.55, 0.1);
  const hood = mesh(hoodGeo, trimMat, 0, 22.5, 0);
  hood.rotation.x = Math.PI / 2;
  bodyGroup.add(hood);

  // Rolled brass rim bead raised 0.08 proud around the top lip
  const rimBead = [
    [10.12, 21.85], [10.33, 21.95], [10.33, 22.45], [10.12, 22.55], [10.12, 21.85],
  ];
  bodyGroup.add(mesh(lathe(rimBead, 28), brassMat));
  g.add(bodyGroup);

  // Long tapered spout extending toward +x
  const spoutPts = [
    [bodyX + 8.8, 4.2, 0],
    [bodyX + 12.8, 9.4, 0],
    [bodyX + 17.0, 15.8, 0],
    [bodyX + 20.9, 20.8, 0],
    [bodyX + 22.8, 22.2, 0],
  ];
  const spoutGeo = taperedWire(spoutPts, (t) => 2.55 * (1 - t) + 1.1 * t, 22, 20);
  g.add(mesh(spoutGeo, bodyMat));

  // Welded collar where spout joins body + support strut to upper rim
  const collar = mesh(cyl(2.8, 3.3, 1.8, 20), trimMat, bodyX + 9.4, 5.0, 0);
  collar.rotation.z = -0.82;
  g.add(collar);
  g.add(mesh(wire([[bodyX + 9.2, 19.6, 0], [bodyX + 16.8, 16.4, 0]], 0.55, 8, 8), trimMat));

  // Sprinkler rose at spout tip reaching x = +22.0
  const rose = new THREE.Group();
  rose.position.set(18.1, 22.2, 0);
  rose.rotation.z = -1.12;
  const roseProfile = [
    [0, -0.4], [1.18, -0.4], [1.3, 0.4], [3.2, 2.7], [3.35, 3.1],
    [3.0, 3.25], [2.75, 2.95], [0, 2.95],
  ];
  rose.add(mesh(lathe(roseProfile, 22), trimMat));
  rose.add(mesh(cyl(2.85, 2.85, 0.25, 22), brassMat, 0, 3.05, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    rose.add(mesh(cyl(0.22, 0.22, 0.18, 6), trimMat, Math.cos(a) * 1.75, 3.18, Math.sin(a) * 1.75));
  }
  rose.add(mesh(cyl(0.25, 0.25, 0.18, 8), trimMat, 0, 3.18, 0));
  g.add(rose);

  // High arched carrying handle peaking at y = 34 and reaching x = -22
  const handlePts = [
    [bodyX + 2.2, 22.3, 0],
    [bodyX + 1.5, 29.8, 0],
    [bodyX - 4.0, 33.05, 0],
    [bodyX - 11.8, 30.8, 0],
    [bodyX - 16.5, 23.0, 0],
    [bodyX - 16.55, 13.5, 0],
    [bodyX - 14.5, 6.2, 0],
    [bodyX - 9.6, 5.2, 0],
  ];
  g.add(mesh(wire(handlePts, 0.95, 30, 12), trimMat));
  g.add(mesh(cyl(1.35, 1.55, 1.2, 20), brassMat, bodyX + 2.2, 22.6, 0));
  const rearCollar = mesh(cyl(1.35, 1.55, 1.2, 20), brassMat, bodyX - 10.1, 5.3, 0);
  rearCollar.rotation.z = Math.PI / 2;
  g.add(rearCollar);

  return g;
}

export function flowerPot(plant = 0) {
  const g = new THREE.Group();
  const potMat = paint(PALETTE.terracotta, { rough: 0.78 });
  const soilMat = paint(PALETTE.soil, { rough: 0.95 });
  const leafMat = paint(PALETTE.leaf, { rough: 0.48, coat: 0.35 });
  const deepLeafMat = paint(PALETTE.deepLeaf, { rough: 0.48, coat: 0.35 });

  // Terracotta pot: radius 15 at rim, 24 tall, resting on y = 0
  const potProfile = [
    [0, 0], [9.8, 0], [10.4, 0.4], [10.4, 1.2],
    [13.6, 19.0], [14.7, 19.35], [15.0, 19.8], [15.0, 23.6],
    [14.6, 24.0], [13.2, 24.0], [12.9, 23.6], [12.6, 19.5], [0, 19.5],
  ];
  g.add(mesh(lathe(potProfile, 28), potMat));

  // Decorative raised rim groove band (0.08 proud)
  const rimBand = [
    [14.92, 21.2], [15.08, 21.3], [15.08, 22.0], [14.92, 22.1], [14.92, 21.2],
  ];
  g.add(mesh(lathe(rimBand, 28), potMat));

  // Mounded potting soil
  const soilProfile = [
    [0, 22.6], [5.5, 22.4], [10.5, 21.8], [12.9, 21.0], [12.9, 19.5], [0, 19.5],
  ];
  g.add(mesh(lathe(soilProfile, 24), soilMat));

  const kind = ((Math.floor(plant) % 3) + 3) % 3;

  if (kind === 0) {
    // 0: Lush fern with segmented fronds & coiled fiddleheads reaching y = 44
    const frondConfigs = [
      { a: 0.2, len: 23.0, pitch: 0.14, h: 22.5, mat: leafMat },
      { a: 1.75, len: 22.0, pitch: 0.18, h: 21.8, mat: deepLeafMat },
      { a: 3.3, len: 22.5, pitch: 0.16, h: 22.2, mat: leafMat },
      { a: 4.85, len: 21.5, pitch: 0.20, h: 21.5, mat: deepLeafMat },
      { a: 0.95, len: 20.0, pitch: 0.48, h: 16.5, mat: deepLeafMat },
      { a: 2.45, len: 19.5, pitch: 0.52, h: 16.0, mat: leafMat },
      { a: 4.05, len: 20.5, pitch: 0.46, h: 17.0, mat: deepLeafMat },
      { a: 5.55, len: 19.0, pitch: 0.55, h: 15.5, mat: leafMat },
    ];
    const pinnaGeo = slab([[0, -0.55], [3.2, -0.85], [4.5, 0], [3.2, 0.85], [0, 0.55]], 0.24, 0);

    for (const f of frondConfigs) {
      const frond = new THREE.Group();
      frond.position.set(0, 21.5, 0);
      frond.rotation.y = f.a;

      const pts = [
        [0, 0, 0],
        [0, f.h * 0.55, f.len * 0.22 * (0.4 + f.pitch)],
        [0, f.h, f.len * 0.58 * (0.4 + f.pitch)],
        [0, f.h * 0.86, f.len * 0.88 * (0.45 + f.pitch)],
      ];
      frond.add(mesh(taperedWire(pts, (t) => 0.46 * (1 - 0.65 * t), 14, 8), deepLeafMat));

      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
      for (let i = 2; i <= 7; i++) {
        const t = i / 8;
        const p = curve.getPoint(t);
        const tan = curve.getTangent(t);
        const sc = 0.55 + Math.sin(t * Math.PI) * 0.65;
        for (const side of [-1, 1]) {
          const pin = mesh(pinnaGeo, f.mat, p.x + side * 0.15, p.y, p.z);
          pin.scale.set(sc, sc * 0.85, 1);
          pin.rotation.y = side > 0 ? -0.35 : Math.PI + 0.35;
          pin.rotation.x = Math.PI / 2 - Math.atan2(tan.y, tan.z) * 0.5;
          frond.add(pin);
        }
      }
      g.add(frond);
    }

    // Two curled fiddlehead shoots in center
    for (const sa of [0.8, 3.9]) {
      const fPts = [
        [0, 21.5, 0], [0.8, 28, 0.5], [1.4, 33, 1.2],
        [0.4, 35.5, 2.0], [-0.9, 34.4, 1.4], [-0.3, 33.1, 0.9],
      ];
      const fHead = mesh(taperedWire(fPts, (t) => 0.48 * (1 - 0.45 * t), 16, 8), leafMat);
      fHead.rotation.y = sa;
      g.add(fHead);
    }
  } else if (kind === 1) {
    // 1: Tiered branching succulent with plump beveled rosettes reaching y = 44
    const barkMat = paint(PALETTE.bark, { rough: 0.78 });
    const tipMat = paint(PALETTE.coral, { rough: 0.45, coat: 0.4 });
    const leafOutline = [[-1.1, 0], [-2.1, 1.8], [-1.6, 3.8], [0, 4.8], [1.6, 3.8], [2.1, 1.8], [1.1, 0]];
    const succGeo = taper(slab(leafOutline, 0.75, 0.16), 0.7, 0.7);

    const makeRosette = (cx, cy, cz, scale, tiltX, tiltZ) => {
      const rGroup = new THREE.Group();
      rGroup.position.set(cx, cy, cz);
      rGroup.rotation.set(tiltX, 0, tiltZ);
      rGroup.scale.setScalar(scale);

      const count = 13;
      for (let i = 0; i < count; i++) {
        const t = i / count;
        const a = i * 2.39996; // golden angle
        const h = new THREE.Group();
        h.rotation.y = a;
        const p = mesh(succGeo, i < 4 ? deepLeafMat : leafMat, 0, 0.2 + t * 1.4, 0.45 + (1 - t) * 1.2);
        p.rotation.x = 1.15 - t * 0.72;
        h.add(p);
        rGroup.add(h);
      }
      rGroup.add(mesh(cyl(0.45, 0.65, 1.5, 12), tipMat, 0, 2.5, 0));
      g.add(rGroup);
    };

    // Main central branching stem + two side arms
    g.add(mesh(taperedWire([[0, 21.0, 0], [-0.4, 29.0, 0.3], [0.2, 37.6, -0.2]], (t) => 1.75 - 0.65 * t, 14, 14), barkMat));
    g.add(mesh(taperedWire([[0, 25.0, 0], [4.2, 28.5, 2.8], [6.2, 32.2, 4.0]], (t) => 1.2 - 0.45 * t, 10, 12), barkMat));
    g.add(mesh(taperedWire([[0, 26.5, 0], [-4.4, 29.8, -2.5], [-6.5, 33.2, -3.5]], (t) => 1.15 - 0.45 * t, 10, 12), barkMat));

    makeRosette(0.2, 37.3, -0.2, 1.18, 0.05, -0.05); // peaks at y ~ 44.0
    makeRosette(6.2, 32.0, 4.0, 0.88, 0.25, -0.22);
    makeRosette(-6.5, 33.0, -3.5, 0.84, -0.22, 0.25);
    makeRosette(-4.5, 22.0, 5.2, 0.68, 0.2, 0.15);
    makeRosette(5.0, 21.8, -4.8, 0.64, -0.18, -0.18);
  } else {
    // 2: Cheerful pot of tiny wildflowers reaching y = 44
    const centerMat = paint(PALETTE.butter, { rough: 0.5 });
    const pinkMat = paint(PALETTE.petalPink, { rough: 0.32, coat: 0.5 });
    const lilacMat = paint(PALETTE.lilac, { rough: 0.32, coat: 0.5 });
    const coralMat = paint(PALETTE.coral, { rough: 0.32, coat: 0.5 });

    // Low collar of broad leaves on the soil
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const lf = makeFoldedLeaf(9.2, 2.3, 1.8, 0.9, 0.36, i % 2 ? leafMat : deepLeafMat, 0.18);
      lf.position.set(Math.cos(a) * 2.2, 22.0, Math.sin(a) * 2.2);
      lf.rotation.order = 'YXZ';
      lf.rotation.y = a;
      lf.rotation.x = -0.35;
      g.add(lf);
    }

    const tinyPetalGeo = makePetal(3.1, 0.95, 0.3, 0.32, pinkMat).geometry;
    const stems = [
      { x: 0.4, z: -0.3, topY: 43.2, tiltX: 0.18, tiltZ: -0.08, mat: pinkMat },
      { x: -4.2, z: 2.5, topY: 39.5, tiltX: 0.32, tiltZ: 0.25, mat: lilacMat },
      { x: 4.5, z: 2.0, topY: 38.0, tiltX: 0.28, tiltZ: -0.28, mat: coralMat },
      { x: -3.2, z: -4.0, topY: 37.2, tiltX: -0.28, tiltZ: 0.22, mat: pinkMat },
      { x: 3.6, z: -3.8, topY: 40.5, tiltX: -0.22, tiltZ: -0.24, mat: lilacMat },
      { x: 0.2, z: 5.5, topY: 34.8, tiltX: 0.42, tiltZ: 0.04, mat: coralMat },
      { x: -6.0, z: -0.8, topY: 35.2, tiltX: 0.08, tiltZ: 0.42, mat: pinkMat },
    ];
    for (const st of stems) {
      const pts = [
        [st.x * 0.35, 21.5, st.z * 0.35],
        [st.x * 0.72, (21.5 + st.topY) * 0.52, st.z * 0.72],
        [st.x, st.topY, st.z],
      ];
      g.add(mesh(wire(pts, 0.36, 10, 8), leafMat));

      const fl = new THREE.Group();
      fl.position.set(st.x, st.topY, st.z);
      fl.rotation.set(st.tiltX, 0, st.tiltZ);
      fl.add(mesh(cyl(1.15, 0.85, 0.8, 12), centerMat, 0, 0.25, 0));
      for (let i = 0; i < 6; i++) {
        const h = new THREE.Group();
        h.rotation.y = (i / 6) * Math.PI * 2;
        const p = mesh(tinyPetalGeo, st.mat, 0, 0.1, 0.75);
        p.rotation.x = -0.22;
        h.add(p);
        fl.add(h);
      }
      g.add(fl);
    }
  }

  return g;
}

export function gnome() {
  const g = new THREE.Group();
  const coatMat = paint(PALETTE.deepLeaf, { rough: 0.65 });
  const hatMat = paint(PALETTE.coral, { rough: 0.55 });
  const beardMat = paint(PALETTE.cream, { rough: 0.82 });
  const skinMat = paint('#F2B893', { rough: 0.6 });
  const noseMat = paint(PALETTE.coral, { rough: 0.5 });
  const bootMat = paint(PALETTE.bark, { rough: 0.72 });
  const brassMat = paint(PALETTE.butter, { rough: 0.35, metal: 0.7 });
  const darkMat = paint(PALETTE.charcoal, { rough: 0.3, coat: 0.6 });
  const glowMat = paint(PALETTE.lantern, { rough: 0.2, glow: 5 });

  // Two chunky boots resting flat on y = 0
  for (const sx of [-1, 1]) {
    const boot = new THREE.Group();
    boot.position.set(sx * 3.1, 0, 1.4);
    boot.rotation.y = sx * 0.18;
    boot.add(mesh(cyl(2.1, 2.3, 4.4, 20), bootMat, 0, 2.2, -0.8));
    const toe = mesh(lathe([[0, 0], [2.1, 0], [2.1, 1.2], [1.5, 2.3], [0, 2.5]], 20), bootMat, 0, 0, 1.1);
    toe.scale.set(0.95, 1, 1.25);
    boot.add(toe);
    g.add(boot);
  }

  // Plump bell-shaped garden tunic (y = 3.5..20.5)
  const coatProfile = [
    [0, 3.4], [7.2, 3.4], [7.4, 4.4], [7.1, 9.5],
    [6.6, 13.5], [5.8, 17.5], [4.6, 20.5], [0, 20.5],
  ];
  g.add(mesh(lathe(coatProfile, 24), coatMat));

  // Bark leather belt & brass buckle on +z front
  const beltProfile = [
    [6.72, 11.2], [6.95, 11.3], [6.95, 13.3], [6.72, 13.4], [6.72, 11.2],
  ];
  g.add(mesh(lathe(beltProfile, 24), bootMat));
  g.add(mesh(box(2.8, 2.3, 0.7, 0.12), brassMat, 0, 12.3, 6.9));
  g.add(mesh(box(1.5, 1.2, 0.85, 0.08), bootMat, 0, 12.3, 6.92));

  // Head & ears
  g.add(mesh(lathe([[0, 19.6], [4.5, 19.6], [4.8, 22.2], [4.2, 24.8], [0, 25.8]], 22), skinMat));
  for (const sx of [-1, 1]) {
    const ear = mesh(cyl(1.1, 1.1, 0.9, 20), skinMat, sx * 4.65, 22.2, 0.1);
    ear.rotation.z = Math.PI / 2;
    g.add(ear);
  }

  // Fluffy cream beard cascading down +z chest
  const beardProfile = [
    [0, 12.8], [1.4, 13.4], [3.5, 15.6], [4.6, 18.8], [4.4, 21.4], [2.4, 22.2], [0, 22.2],
  ];
  const beard = mesh(lathe(beardProfile, 22), beardMat, 0, 0, 2.9);
  beard.scale.set(1.12, 1, 0.92);
  g.add(beard);

  // Mustache, plump nose, cheerful eyes & rosy cheeks
  for (const sx of [-1, 1]) {
    const stache = mesh(wire([[0, 21.5, 5.7], [sx * 1.8, 21.7, 5.8], [sx * 3.4, 20.9, 5.2]], 0.95, 10, 10), beardMat);
    g.add(stache);
    capWireEnd(g, [sx * 3.4, 20.9, 5.2], [sx * 1.6, -0.8, -0.6], 0.95, beardMat);
    g.add(mesh(cyl(0.55, 0.55, 0.7, 20), darkMat, sx * 1.55, 23.2, 4.4).rotateX(Math.PI / 2));
  }
  const nose = mesh(lathe([[0, -1.4], [1.35, -0.8], [1.45, 0.2], [0.9, 1.2], [0, 1.45]], 20), noseMat, 0, 22.2, 5.6);
  nose.rotation.x = Math.PI / 2;
  g.add(nose);

  // Tall pointed coral hat with rolled brim and gentle backward tip curve peaking at y = 40
  const hatProfile = [
    [4.4, 23.4], [5.8, 23.4], [6.0, 24.4], [5.3, 25.4],
    [4.5, 28.0], [3.3, 31.8], [2.1, 35.5], [0.95, 38.6], [0, 40.0],
  ];
  const hatGeo = lathe(hatProfile, 24);
  const hPos = hatGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    const y = hPos.getY(i);
    if (y > 25.0) {
      const t = (y - 25.0) / 15.0;
      hPos.setX(i, hPos.getX(i) + 1.15 * t * t);
      hPos.setZ(i, hPos.getZ(i) - 1.85 * t * t);
    }
  }
  hatGeo.computeVertexNormals();
  g.add(mesh(hatGeo, hatMat));

  // Left arm resting happily on hip (within x >= -9)
  const leftArmPts = [[-5.2, 18.2, 0.2], [-7.5, 15.5, 1.0], [-7.0, 12.2, 2.5]];
  g.add(mesh(wire(leftArmPts, 1.4, 12, 12), coatMat));
  g.add(mesh(cyl(1.3, 1.3, 1.6, 20), skinMat, -6.9, 11.7, 2.7));

  // Right arm holding lantern toward +x / +z (within 18 x 40 x 16)
  const rightArmPts = [[5.2, 18.2, 0.4], [7.5, 16.5, 2.2], [6.6, 16.4, 5.2]];
  g.add(mesh(wire(rightArmPts, 1.4, 12, 12), coatMat));
  g.add(mesh(cyl(1.25, 1.25, 1.5, 20), skinMat, 6.4, 16.3, 5.5));

  // Hanging lantern (glow 5, #FFD27A)
  const lantern = new THREE.Group();
  lantern.position.set(6.4, 11.6, 5.7);
  lantern.add(mesh(wire([[0, 4.7, 0], [0, 3.6, 0]], 0.24, 6, 8), darkMat));
  lantern.add(mesh(cyl(2.1, 2.1, 0.55, 20), darkMat, 0, -2.0, 0));
  lantern.add(mesh(cyl(0.9, 2.2, 1.4, 20), darkMat, 0, 2.5, 0));
  lantern.add(mesh(cyl(1.5, 1.5, 3.6, 20), glowMat, 0, 0.0, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    lantern.add(mesh(cyl(0.18, 0.18, 3.9, 8), darkMat, Math.cos(a) * 1.75, 0.0, Math.sin(a) * 1.75));
  }
  g.add(lantern);

  return g;
}

export function snail() {
  const g = new THREE.Group();
  const bodyMat = paint('#EFDAA8', { rough: 0.34, coat: 0.6 });
  const shellMat = paint(PALETTE.terracotta, { rough: 0.3, coat: 0.65 });
  const stripeMat = paint(PALETTE.butter, { rough: 0.42, coat: 0.4 });
  const eyeMat = paint(PALETTE.charcoal, { rough: 0.2, coat: 0.8 });

  // Flat creeping foot resting cleanly on y = 0 (x = -9 to +8.2, z within +-3.2)
  const footOutline = [
    [-9.0, 0], [-6.8, 1.7], [-2.0, 2.7], [3.5, 2.8],
    [7.0, 2.1], [8.2, 0], [7.0, -2.1], [3.5, -2.8],
    [-2.0, -2.7], [-6.8, -1.7],
  ];
  const footGeo = slab(footOutline, 0.9, 0.18);
  const foot = mesh(footGeo, bodyMat, 0, 0.18, 0);
  foot.rotation.x = Math.PI / 2;
  foot.position.y = 1.08;
  g.add(foot);

  // Tapered muscular body rising up into head at +x
  const bodyPts = [
    [-7.8, 1.15, 0],
    [-4.5, 1.65, 0],
    [0.5, 2.25, 0],
    [4.6, 3.4, 0],
    [6.8, 5.8, 0],
    [7.2, 6.8, 0],
  ];
  const bodyGeo = taperedWire(bodyPts, (t) => 0.85 + Math.sin(t * Math.PI * 0.85) * 1.45, 22, 20);
  g.add(mesh(bodyGeo, bodyMat));

  // Rounded head & snout reaching x = +9.0
  const headDome = mesh(lathe([[0, -1.6], [1.65, -1.0], [1.8, 0.2], [1.2, 1.3], [0, 1.7]], 20), bodyMat, 7.3, 6.7, 0);
  headDome.rotation.z = -1.25;
  g.add(headDome);

  // Two tiny lower feeler tentacles on snout
  for (const sz of [-1, 1]) {
    const feelerPts = [[7.8, 6.0, sz * 0.9], [8.7, 5.4, sz * 1.45]];
    g.add(mesh(taperedWire(feelerPts, (t) => 0.34 - 0.14 * t, 6, 8), bodyMat));
    capWireEnd(g, feelerPts[1], [0.9, -0.6, sz * 0.55], 0.2, bodyMat, 8);
  }

  // Two tall eye stalks reaching y = 14.0
  for (const sz of [-1, 1]) {
    const stalkPts = [
      [6.6, 7.6, sz * 0.95],
      [7.1, 10.6, sz * 1.35],
      [7.6, 13.1, sz * 1.65],
    ];
    g.add(mesh(taperedWire(stalkPts, (t) => 0.42 - 0.12 * t, 12, 10), bodyMat));
    g.add(mesh(lathe([[0, -0.8], [0.82, -0.4], [0.85, 0.2], [0.5, 0.75], [0, 0.88]], 20), bodyMat, 7.6, 13.1, sz * 1.65));
    const pupil = mesh(cyl(0.42, 0.42, 0.35, 20), eyeMat, 8.32, 13.15, sz * 1.72);
    pupil.rotation.z = Math.PI / 2;
    g.add(pupil);
  }

  // Spiral shell coiled on back (z spanning +-4.4 -> ~9 deep, y up to ~12.4)
  const shellPts = [];
  const stripePts = [];
  const turns = 2.35;
  const samples = 44;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const ang = -0.35 + t * turns * Math.PI * 2;
    const rad = 0.2 + 3.45 * t;
    const sx = -1.6 + Math.cos(ang) * rad;
    const sy = 6.75 + Math.sin(ang) * rad;
    const sz = 3.85 * (1 - t) - 0.9 * t;
    shellPts.push([sx, sy, sz]);
    stripePts.push([sx + Math.cos(ang) * (0.28 + 2.45 * t), sy + Math.sin(ang) * (0.28 + 2.45 * t), sz]);
  }
  const shellGeo = taperedWire(shellPts, (t) => 0.48 + 2.75 * Math.pow(t, 0.92), 36, 20);
  g.add(mesh(shellGeo, shellMat));

  // Decorative spiral band & rolled shell aperture lip
  const stripeGeo = taperedWire(stripePts, (t) => 0.14 + 0.48 * t, 30, 10);
  g.add(mesh(stripeGeo, stripeMat));
  const lip = mesh(lathe([[2.6, -0.4], [3.4, -0.2], [3.4, 0.4], [2.6, 0.5], [2.6, -0.4]], 24), stripeMat, 1.5, 5.2, -0.9);
  lip.rotation.z = -0.58;
  lip.rotation.y = 0.15;
  g.add(lip);

  return g;
}

export function ladybug() {
  // Knock-over prop: strictly under 900 triangles, 7 long along x, 4 tall, 6 deep
  const g = new THREE.Group();
  const shellMat = paint(PALETTE.coral, { rough: 0.22, coat: 0.75 });
  const darkMat = paint(PALETTE.charcoal, { rough: 0.35, coat: 0.4 });
  const eyeMat = paint(PALETTE.cream, { rough: 0.4 });

  // Underbelly plate (80 tris)
  const belly = mesh(cyl(2.65, 2.35, 0.8, 20), darkMat, -0.2, 1.05, 0);
  belly.scale.set(1.12, 1, 1.0);
  g.add(belly);

  // Glossy wing dome (5 pts, 20 sides = 160 tris)
  const domeProfile = [
    [0, 0], [3.0, 0], [2.92, 1.1], [2.15, 2.2], [0, 2.85],
  ];
  const dome = mesh(lathe(domeProfile, 20), shellMat, -0.35, 1.15, 0);
  dome.scale.set(1.06, 1, 1.0);
  g.add(dome);

  // Dark head pronotum dome at +x (4 pts, 20 sides = 120 tris)
  const headProfile = [
    [0, 0], [1.65, 0], [1.45, 0.9], [0, 1.45],
  ];
  const head = mesh(lathe(headProfile, 20), darkMat, 2.1, 1.55, 0);
  head.rotation.z = -1.25;
  g.add(head);

  // Center wing seam ridge along top crest (slab 6-pt arc, bevel=0 -> 20 tris)
  const seamPts = [
    [-3.45, 1.3], [-2.2, 2.95], [-0.35, 3.98], [1.4, 3.3],
    [1.4, 3.1], [-0.35, 3.78], [-2.2, 2.75], [-3.35, 1.15],
  ];
  g.add(mesh(slab(seamPts, 0.18, 0), darkMat, 0, 0.06, -0.09));

  // Six dark spots on shell (cyl 8 sides = 32 tris each -> 192 tris)
  const dotGeo = cyl(0.46, 0.52, 0.3, 8);
  const up = new THREE.Vector3(0, 1, 0);
  const dotConfigs = [
    { x: -1.9, y: 2.9, z: 1.5, n: [-0.45, 0.72, 0.52] },
    { x: -0.3, y: 3.4, z: 1.75, n: [0, 0.76, 0.65] },
    { x: 1.1, y: 3.05, z: 1.2, n: [0.42, 0.75, 0.5] },
    { x: -1.9, y: 2.9, z: -1.5, n: [-0.45, 0.72, -0.52] },
    { x: -0.3, y: 3.4, z: -1.75, n: [0, 0.76, -0.65] },
    { x: 1.1, y: 3.05, z: -1.2, n: [0.42, 0.75, -0.5] },
  ];
  for (const d of dotConfigs) {
    const dot = mesh(dotGeo, darkMat, d.x, d.y, d.z);
    dot.quaternion.setFromUnitVectors(up, new THREE.Vector3(...d.n).normalize());
    g.add(dot);
  }

  // Two cute cream eyes on head (cyl 8 sides = 32 tris each -> 64 tris)
  const eyeGeo = cyl(0.32, 0.32, 0.25, 8);
  for (const sz of [-1, 1]) {
    const eye = mesh(eyeGeo, eyeMat, 3.0, 2.0, sz * 0.78);
    eye.rotation.z = -1.1;
    g.add(eye);
  }

  // Six short sturdy legs resting on y = 0 (cyl 6 sides = 24 tris each -> 144 tris)
  const legGeo = cyl(0.22, 0.16, 1.35, 6);
  for (const lx of [-1.4, 0.0, 1.3]) {
    for (const sz of [-1, 1]) {
      const leg = mesh(legGeo, darkMat, lx, 0.62, sz * 2.2);
      leg.rotation.x = sz * 0.45;
      g.add(leg);
    }
  }

  return g;
}

export function acorn() {
  // Knock-over prop: strictly under 900 triangles, 3.4 wide, 4.4 tall
  const g = new THREE.Group();
  const nutMat = paint('#C68B4E', { rough: 0.35, coat: 0.5 });
  const capMat = paint(PALETTE.bark, { rough: 0.85, flat: true });

  // Nut body resting on y = 0 (7 pts, 20 sides = 240 tris)
  const nutProfile = [
    [0, 0], [0.45, 0.08], [1.15, 0.65], [1.46, 1.5],
    [1.48, 2.2], [1.35, 2.65], [0, 2.65],
  ];
  g.add(mesh(lathe(nutProfile, 20), nutMat));

  // Faceted quilted acorn cap reaching radius 1.7 (6 pts, 20 sides = 200 tris)
  const capProfile = [
    [1.32, 2.15], [1.68, 2.25], [1.7, 2.7], [1.35, 3.3], [0.65, 3.72], [0, 3.82],
  ];
  const capGeo = lathe(capProfile, 20);
  const cPos = capGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const x = cPos.getX(i);
    const y = cPos.getY(i);
    const z = cPos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.3 && y > 2.35 && y < 3.65) {
      const ang = Math.atan2(z, x);
      const step = Math.round(((ang < 0 ? ang + Math.PI * 2 : ang) / (Math.PI * 2)) * 20);
      const row = Math.round(y * 3);
      if ((step + row) % 2 === 1) {
        cPos.setX(i, x * 0.94);
        cPos.setZ(i, z * 0.94);
      }
    }
  }
  capGeo.computeVertexNormals();
  g.add(mesh(capGeo, capMat));

  // Short crooked twig stem reaching y = 4.4 (cyl 8 sides = 32 tris)
  const stem = mesh(cyl(0.22, 0.3, 0.85, 8), capMat, 0.08, 4.0, 0);
  stem.rotation.z = -0.22;
  g.add(stem);

  return g;
}

export function pebble(seed = 0) {
  // Knock-over prop: strictly under 900 triangles, faceted flat stone ~5 x 2.4 x 4
  const g = new THREE.Group();
  const s = Math.abs(Math.floor(seed));
  const tones = ['#7A8288', '#8B857C', '#6E797E', '#848A82'];
  const stoneMat = paint(tones[s % tones.length], { rough: 0.55, coat: 0.35, flat: true });

  // Faceted oblate stone (6 pts, 14 sides = 140 tris)
  const baseProfile = [
    [0, 0], [1.65, 0.05], [2.25, 0.85], [2.05, 1.75], [1.25, 2.28], [0, 2.4],
  ];
  const geo = lathe(baseProfile, 14);
  const pos = geo.attributes.position;

  const p1 = hash(s + 1) * Math.PI * 2;
  const p2 = hash(s + 2) * Math.PI * 2;
  const p3 = hash(s + 3) * Math.PI * 2;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const rWarp = 1 + 0.14 * Math.sin(a * 2 + p1) + 0.09 * Math.cos(a * 3 + p2) + 0.06 * Math.sin(a * 5 + p3);
    x *= rWarp * 1.12;
    z *= rWarp * 0.90;
    if (y > 0.2) {
      y += 0.14 * Math.sin(a * 2 + p2) * (y / 2.4);
    }
    pos.setXYZ(i, x, Math.max(0, y), z);
  }

  // Normalize cleanly to ~5.0 x 2.4 x 4.0 centered on x=0, z=0, resting on y=0
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const cx = (bb.min.x + bb.max.x) * 0.5;
  const cz = (bb.min.z + bb.max.z) * 0.5;
  const sx = 5.0 / Math.max(0.1, bb.max.x - bb.min.x);
  const sy = 2.4 / Math.max(0.1, bb.max.y - bb.min.y);
  const sz = 4.0 / Math.max(0.1, bb.max.z - bb.min.z);
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, (pos.getX(i) - cx) * sx, (pos.getY(i) - bb.min.y) * sy, (pos.getZ(i) - cz) * sz);
  }
  geo.computeVertexNormals();
  g.add(mesh(geo, stoneMat));

  return g;
}

export function trowel() {
  const g = new THREE.Group();
  const steelMat = paint(PALETTE.steel, { rough: 0.34, metal: 0.85 });
  const woodMat = paint(PALETTE.bark, { rough: 0.65 });
  const brassMat = paint(PALETTE.butter, { rough: 0.35, metal: 0.75 });

  // Concave curved trowel blade at -x (x = -24 to -2.0, z = +-6.5)
  const buildScoopHalf = (side) => {
    const segs = 7;
    const pts = [];
    const widthAt = (t) => {
      // t = 0 at tip (-24), t = 1 at shoulder (-2.0)
      if (t < 0.62) return 6.5 * Math.sin((t / 0.62) * (Math.PI / 2));
      return 6.5 * (1 - 0.34 * ((t - 0.62) / 0.38));
    };
    const thick = 0.42;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      pts.push([-24.0 + 22.0 * t, i === segs ? 0 : thick]);
    }
    for (let i = segs - 1; i >= 0; i--) {
      const t = i / segs;
      pts.push([-24.0 + 22.0 * t, 0]);
    }
    const geo = slab(pts, 6.5, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const t = THREE.MathUtils.clamp((x + 24.0) / 22.0, 0, 1);
      const w = widthAt(t);
      const u = z / 6.5;
      const zNew = side * u * w;
      const scoop = 1.65 * Math.pow(Math.abs(zNew) / 6.5, 1.8) + (1 - t) * 0.35;
      pos.setXYZ(i, x, y + scoop, zNew);
    }
    if (side < 0) flipWinding(geo);
    geo.computeVertexNormals();
    return mesh(geo, steelMat);
  };
  g.add(buildScoopHalf(1));
  g.add(buildScoopHalf(-1));

  // Center spine ridge & cranked steel tang rising to handle height y = 2.5
  g.add(mesh(box(4.5, 0.5, 2.2, 0.12), steelMat, -4.0, 0.55, 0));
  const tangPts = [
    [-3.5, 0.55, 0],
    [-0.5, 0.85, 0],
    [2.5, 2.25, 0],
    [5.8, 2.5, 0],
  ];
  g.add(mesh(wire(tangPts, 0.68, 14, 10), steelMat));

  // Brass ferrule collar joining tang to wooden handle
  const ferrule = mesh(cyl(1.42, 1.15, 2.6, 20), brassMat, 6.3, 2.5, 0);
  ferrule.rotation.z = -Math.PI / 2;
  g.add(ferrule);

  // Turned wooden handle along +x reaching x = +24.0 and y = 5.0 (resting at y = 0)
  const handleProfile = [
    [0, 0], [1.38, 0], [1.65, 2.5], [2.4, 6.5], [2.5, 10.5],
    [2.32, 14.0], [1.85, 16.0], [1.1, 16.6], [0, 16.7],
  ];
  const handle = mesh(lathe(handleProfile, 22), woodMat, 7.3, 2.5, 0);
  handle.rotation.z = -Math.PI / 2;
  g.add(handle);

  // Brass grommet ring at handle pommel
  const pommel = mesh(cyl(0.65, 0.65, 0.35, 20), brassMat, 23.75, 2.5, 0);
  pommel.rotation.z = -Math.PI / 2;
  g.add(pommel);

  return g;
}

export function picketFence(length = 60) {
  const g = new THREE.Group();
  const whiteMat = paint(PALETTE.cream, { rough: 0.62 });
  const nailMat = paint('#B8C2C8', { rough: 0.4, metal: 0.7 });

  const postW = 2.4;
  const postH = 24.4;
  const capH = 1.6;

  // Two sturdy square end posts (2.4 deep, total height 26)
  for (const sx of [-1, 1]) {
    const px = sx * (length * 0.5 - postW * 0.5);
    g.add(mesh(box(postW, postH, postW, 0.14), whiteMat, px, postH * 0.5, 0));
    const cap = mesh(cyl(0.15, postW * 0.72, capH, 4), whiteMat, px, postH + capH * 0.5 - 0.05, 0);
    cap.rotation.y = Math.PI / 4;
    g.add(cap);
  }

  // Two horizontal backing rails spanning between the posts
  const railSpan = Math.max(2, length - postW * 1.4);
  for (const ry of [6.4, 18.6]) {
    g.add(mesh(box(railSpan, 2.1, 1.05, 0.1), whiteMat, 0, ry, -0.52));
  }

  // Pointed vertical picket slats on +z face (total depth 2.4)
  const slatOutline = [
    [-2.1, 1.2], [2.1, 1.2], [2.1, 21.4], [0, 25.6], [-2.1, 21.4],
  ];
  const slatGeo = slab(slatOutline, 0.94, 0.08);
  const nailGeo = cyl(0.2, 0.2, 0.14, 8);

  const innerLen = Math.max(6, length - postW * 2 - 1.2);
  const count = Math.max(2, Math.round(innerLen / 6.0));
  const step = innerLen / count;

  for (let i = 0; i < count; i++) {
    const sx = -innerLen * 0.5 + (i + 0.5) * step;
    const j = hash(i + 1) - 0.5;
    const slat = mesh(slatGeo, whiteMat, sx, j * 0.25, 0.06);
    slat.rotation.z = j * 0.025;
    g.add(slat);

    for (const ry of [6.4, 18.6]) {
      for (const nx of [-0.9, 0.9]) {
        const nail = mesh(nailGeo, nailMat, sx + nx, ry, 1.1);
        nail.rotation.x = Math.PI / 2;
        g.add(nail);
      }
    }
  }

  return g;
}

export function birdHouse() {
  const g = new THREE.Group();
  const postMat = paint(PALETTE.bark, { rough: 0.78 });
  const wallMat = paint(PALETTE.cream, { rough: 0.62 });
  const roofMat = paint(PALETTE.terracotta, { rough: 0.72 });
  const trimMat = paint(PALETTE.deepLeaf, { rough: 0.55 });
  const holeMat = paint(PALETTE.charcoal, { rough: 0.9 });

  // Supporting post (radius 2, y = 0 to y = 45)
  g.add(mesh(cyl(2.0, 2.0, 45.0, 20), postMat, 0, 22.5, 0));
  g.add(mesh(cyl(2.35, 2.1, 1.6, 20), postMat, 0, 44.2, 0));

  // House at top: 16 wide x 18 tall x 14 deep (y = 44 to y = 62)
  // Floor deck & under-brackets
  g.add(mesh(box(15.2, 1.2, 13.2, 0.15), postMat, 0, 44.6, 0));
  for (const sx of [-1, 1]) {
    const brace = mesh(box(1.1, 5.2, 1.1, 0.1), postMat, sx * 3.1, 42.3, 0);
    brace.rotation.z = -sx * 0.72;
    g.add(brace);
  }

  // Gable body walls (13.4 wide x 12.0 deep)
  const gablePts = [
    [-6.7, 0], [6.7, 0], [6.7, 9.6], [0, 15.6], [-6.7, 9.6],
  ];
  g.add(mesh(slab(gablePts, 12.0, 0.1), wallMat, 0, 45.1, -6.0));

  // Pitched overhanging roof spanning 16 wide x 14 deep, ridge peaking at y = 62.0
  const roofY = 57.6;
  for (const sx of [-1, 1]) {
    const slope = mesh(box(9.2, 0.95, 14.0, 0.12), roofMat, sx * 4.05, roofY, 0);
    slope.rotation.z = -sx * 0.73;
    g.add(slope);
  }
  const ridge = mesh(box(2.0, 1.35, 14.0, 0.18), trimMat, 0, 61.32, 0);
  g.add(ridge);

  // Round door facing +z & chunky trim collar
  g.add(mesh(cyl(2.15, 2.15, 0.35, 22), holeMat, 0, 52.0, 6.08).rotateX(Math.PI / 2));
  const doorRing = [
    [2.05, 0], [2.75, 0], [2.75, 0.45], [2.05, 0.45], [2.05, 0],
  ];
  const ring = mesh(lathe(doorRing, 24), trimMat, 0, 52.0, 6.0);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);

  // Tiny wooden perch sticking out toward +z under the round door
  const perch = mesh(cyl(0.42, 0.48, 1.9, 20), postMat, 0, 48.6, 6.1);
  perch.rotation.x = Math.PI / 2;
  g.add(perch);
  g.add(mesh(cyl(0.55, 0.55, 0.3, 20), trimMat, 0, 48.6, 7.05).rotateX(Math.PI / 2));

  return g;
}

export function leafArch() {
  const g = new THREE.Group();
  const stemMat = paint(PALETTE.deepLeaf, { rough: 0.5, coat: 0.3 });
  const leafMat = paint(PALETTE.leaf, { rough: 0.45, coat: 0.4 });
  const barkMat = paint(PALETTE.bark, { rough: 0.78 });
  const glowMat = paint(PALETTE.lantern, { rough: 0.2, glow: 4 });

  // Two big stems bending together into a gate (30 wide outside, 26 tall, 23 x 20 clear opening)
  for (const sx of [-1, 1]) {
    g.add(mesh(cyl(1.65, 1.85, 1.4, 20), barkMat, sx * 13.15, 0.7, sx * 0.25));

    const pts = [
      [sx * 13.2, 0.5, sx * 0.25],
      [sx * 13.15, 10.0, sx * 0.15],
      [sx * 11.4, 16.8, sx * 0.05],
      [sx * 6.8, 20.4, 0],
      [0, 21.2, -sx * 0.2],
      [-sx * 3.8, 22.0, -sx * 0.45],
    ];
    g.add(mesh(taperedWire(pts, (t) => 1.65 * (1 - 0.36 * t), 24, 20), stemMat));
    capWireEnd(g, pts[pts.length - 1], [-sx * 3.8, 0.8, -sx * 0.25], 1.05, stemMat, 12);

    // Lush crown & flank leaves staying clear of the 23 x 20 inner opening
    const leaves = [
      { pos: [sx * 13.4, 11.5, 0.6], rotY: sx * 1.4, rotX: -0.45, len: 5.2, hw: 1.9, mat: leafMat },
      { pos: [sx * 12.2, 16.6, -0.5], rotY: sx * 1.15, rotX: -0.52, len: 6.4, hw: 2.2, mat: stemMat },
      { pos: [sx * 8.4, 20.6, 0.4], rotY: sx * 0.65, rotX: -0.62, len: 7.0, hw: 2.3, mat: leafMat },
      { pos: [sx * 3.2, 22.2, -0.3], rotY: sx * 0.2, rotX: -0.68, len: 6.5, hw: 2.1, mat: leafMat },
      { pos: [sx * 0.4, 22.6, 0.5], rotY: -sx * 0.35, rotX: -0.64, len: 5.8, hw: 2.0, mat: stemMat },
    ];
    for (const cfg of leaves) {
      const lf = makeFoldedLeaf(cfg.len, cfg.hw, 1.4, 0.8, 0.35, cfg.mat, 0.16);
      lf.position.set(...cfg.pos);
      lf.rotation.order = 'YXZ';
      lf.rotation.y = cfg.rotY;
      lf.rotation.x = cfg.rotX;
      g.add(lf);
    }

    // Small glowing dewdrop lanterns hanging cleanly on +z side twigs
    const hookPts = [
      [sx * 12.8, 15.6, sx * 0.1],
      [sx * 13.2, 16.4, 1.5],
      [sx * 12.9, 15.9, 2.3],
    ];
    g.add(mesh(wire(hookPts, 0.25, 10, 8), barkMat));

    const lantern = new THREE.Group();
    lantern.position.set(sx * 12.9, 14.3, 2.3);
    lantern.add(mesh(cyl(0.35, 1.15, 0.85, 20), barkMat, 0, 1.25, 0));
    lantern.add(mesh(cyl(0.88, 0.68, 1.65, 20), glowMat, 0, 0.15, 0));
    lantern.add(mesh(cyl(0.75, 0.18, 0.55, 20), barkMat, 0, -0.85, 0));
    g.add(lantern);
  }

  return g;
}

export function lilyPad() {
  const g = new THREE.Group();
  const padMat = paint(PALETTE.leaf, { rough: 0.3, coat: 0.6 });
  const veinMat = paint(PALETTE.deepLeaf, { rough: 0.45, coat: 0.35 });
  const lotusMat = paint(PALETTE.petalPink, { rough: 0.28, coat: 0.55 });
  const podMat = paint(PALETTE.butter, { rough: 0.5 });

  // Pad radius 9, 0.6 thick, resting on y = 0 with crisp V-notch
  const r = 8.92;
  const notchCenter = 1.2;
  const notchHalf = 0.28;
  const segs = 26;
  const padOutline = [[0, 0]];
  for (let i = 0; i <= segs; i++) {
    const a = notchCenter + notchHalf + (i / segs) * (Math.PI * 2 - notchHalf * 2);
    padOutline.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const padGeo = slab(padOutline, 0.44, 0.08);
  const pad = mesh(padGeo, padMat, 0, 0.52, 0);
  pad.rotation.x = Math.PI / 2;
  g.add(pad);

  // Subtle raised radial veins on top of pad (0.06 proud, avoiding notch)
  const veinGeo = slab([[1.2, -0.14], [7.8, -0.06], [7.8, 0.06], [1.2, 0.14]], 0.12, 0);
  for (let i = 0; i < 6; i++) {
    const a = notchCenter + notchHalf + 0.45 + (i / 5) * (Math.PI * 2 - notchHalf * 2 - 0.9);
    const holder = new THREE.Group();
    holder.rotation.y = -a;
    const v = mesh(veinGeo, veinMat, 0, 0.67, 0);
    v.rotation.x = Math.PI / 2;
    holder.add(v);
    g.add(holder);
  }

  // Pink lotus on top reaching y = 5.0
  const lotus = new THREE.Group();
  lotus.position.set(-1.6, 0.55, -1.0);

  // Receptacle & golden butter seedpod center
  lotus.add(mesh(lathe([[0, 0], [1.5, 0], [1.9, 0.75], [0, 0.85]], 20), veinMat));
  lotus.add(mesh(lathe([[0, 0.6], [0.75, 0.7], [1.15, 2.0], [1.25, 2.6], [0, 2.65]], 20), podMat));

  // Outer (8) and inner (6) cupped pink lotus petals peaking at y = 5.0
  const outerGeo = makePetal(3.8, 1.1, 0.28, 0.55, lotusMat).geometry;
  for (let i = 0; i < 8; i++) {
    const h = new THREE.Group();
    h.rotation.y = (i / 8) * Math.PI * 2;
    const p = mesh(outerGeo, lotusMat, 0, 0.45, 0.95);
    p.rotation.x = -0.58;
    h.add(p);
    lotus.add(h);
  }
  const innerGeo = makePetal(3.85, 0.95, 0.26, 0.6, lotusMat).geometry;
  for (let i = 0; i < 6; i++) {
    const h = new THREE.Group();
    h.rotation.y = (i / 6) * Math.PI * 2 + 0.26;
    const p = mesh(innerGeo, lotusMat, 0, 0.72, 0.75);
    p.rotation.x = -1.16;
    h.add(p);
    lotus.add(h);
  }

  g.add(lotus);
  return g;
}
