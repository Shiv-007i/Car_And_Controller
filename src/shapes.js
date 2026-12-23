// Shared building blocks for every model. All models are made here in code; no downloads.
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const paints = new Map();
/** A cached material. Same arguments, same material, so bake() can merge the meshes. */
export function paint(color, { rough = 0.6, metal = 0, flat = false, glow = 0, coat = 0, side = THREE.FrontSide } = {}) {
  const key = [color, rough, metal, flat, glow, coat, side].join();
  if (!paints.has(key)) {
    const m = coat ? new THREE.MeshPhysicalNodeMaterial({ clearcoat: coat, clearcoatRoughness: 0.12 }) : new THREE.MeshStandardNodeMaterial();
    m.color.set(color); m.roughness = rough; m.metalness = metal; m.flatShading = flat; m.side = side;
    if (glow) { m.emissive.set(color); m.emissiveIntensity = glow; }
    paints.set(key, m);
  }
  return paints.get(key);
}

export function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
/** Box with softened edges, centred on its middle. */
export const box = (w, h, d, r = 0.2) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
/** Cylinder or cone, centred on its middle. */
export const cyl = (rTop, rBottom, h, sides = 16) => new THREE.CylinderGeometry(rTop, rBottom, h, sides);
/** Spin a profile of [radius, height] points around the y axis. */
export const lathe = (points, sides = 32) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);
/** A round wire through [x, y, z] points. */
export const wire = (points, r, steps = 48, sides = 8, closed = false) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), steps, r, sides, closed);
/** Push a flat [x, y] outline out along z. */
export function slab(outline, depth, bevel = 0) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 16 });
}

/** Merge a finished, unmoving group into one mesh per material: far fewer draw calls. */
export function bake(root) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const byMaterial = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    g.applyMatrix4(inverse.clone().multiply(o.matrixWorld));
    if (!byMaterial.has(o.material)) byMaterial.set(o.material, []);
    byMaterial.get(o.material).push(g);
  });
  const out = new THREE.Group();
  for (const [material, list] of byMaterial) out.add(mesh(mergeGeometries(list), material));
  return out;
}

/** Narrow a shape towards its top: topW and topD are the share of width and depth left there. */
export function taper(g, topW, topD, shiftBack = 0) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox, p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - min.y) / (max.y - min.y);
    p.setX(i, p.getX(i) * (1 + (topW - 1) * t));
    p.setZ(i, p.getZ(i) * (1 + (topD - 1) * t) - shiftBack * t);
  }
  g.computeVertexNormals();
  return g;
}

/** A round race number for the side of a car. side: 1 or -1, the way it faces along x. */
export function roundel(number, side, x, y, z, r = 0.36) {
  const g = new THREE.Group(), k = r / 0.36, ink = paint('#1B2036', { rough: 0.4 });
  const plate = mesh(cyl(r, r, 0.04, 26), paint('#FFF1D6', { rough: 0.35, coat: 0.8 }));
  plate.rotation.z = Math.PI / 2;
  g.add(plate);
  // Seven bars, like an old clock: top, middle, bottom, then the four uprights.
  const bars = { 1: 'cf', 2: 'acdeg', 3: 'acdfg', 4: 'bcdf', 5: 'abdfg', 6: 'abdefg', 7: 'acf', 8: 'abcdefg' }[number];
  const at = { a: [0, 0.2], d: [0, 0], g: [0, -0.2], b: [-0.11, 0.1], c: [0.11, 0.1], e: [-0.11, -0.1], f: [0.11, -0.1] };
  for (const b of bars) {
    const flat = 'adg'.includes(b), [across, up] = at[b];
    g.add(mesh(box(0.03, (flat ? 0.065 : 0.21) * k, (flat ? 0.25 : 0.065) * k, 0.01), ink, side * 0.03, up * k, -side * across * k));
  }
  g.position.set(x, y, z);
  return g;
}
