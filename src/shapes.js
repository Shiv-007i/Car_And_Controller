// Shared building blocks for every model. All models are made here in code; no downloads.
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { uniform } from 'three/tsl';
import { Q } from './quality.js';
import { PAINTED, ToyMaterial } from './shader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const paints = new Map();
/** A cached material. bake() turns every one of them into a single shared one. */
export function paint(color, { rough = 0.6, metal = 0, flat = false, glow = 0, coat = 0, side = THREE.FrontSide } = {}) {
  const key = [color, rough, metal, flat, glow, coat, side].join();
  if (!paints.has(key)) {
    const c = new THREE.Color(color), m = new ToyMaterial({ color: c, rough: uniform(rough), metal: uniform(metal), coat: uniform(coat), side });
    if (glow) m.emissiveNode = uniform(c.clone().multiplyScalar(glow));
    m.userData.paint = { hex: c.getHex(THREE.SRGBColorSpace), rough, metal, coat, glow, flat, side };
    paints.set(key, m);
  }
  return paints.get(key);
}

// On weak computers round things get by with fewer sides.
const round = (sides) => (Q.level || sides < 12 ? sides : Math.max(10, Math.round(sides * 0.62)));

export function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
/** Box with softened edges, centred on its middle. */
export const box = (w, h, d, r = 0.2) => new RoundedBoxGeometry(w, h, d, Q.level ? 2 : 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
/** Cylinder or cone, centred on its middle. */
export const cyl = (rTop, rBottom, h, sides = 16) => new THREE.CylinderGeometry(rTop, rBottom, h, round(sides));
/** Spin a profile of [radius, height] points around the y axis. */
export const lathe = (points, sides = 32) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), round(sides));
/** A round wire through [x, y, z] points. */
export const wire = (points, r, steps = 48, sides = 8, closed = false) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), round(steps), r, Q.level ? sides : Math.min(sides, 5), closed);
/** Push a flat [x, y] outline out along z. */
export function slab(outline, depth, bevel = 0) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 16 });
}

const byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
/**
 * Merge a finished, unmoving group into as few meshes as possible: one for all paint, one for each special material.
 * lamps: [{ x, y, z, color, power, reach }] shine on the paint for good, at no cost while playing.
 */
export function bake(root, lamps = []) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert(), at = new THREE.Vector3(), up = new THREE.Vector3(), to = new THREE.Vector3();
  const shine = lamps.map((l) => ({ ...l, rgb: new THREE.Color(l.color) }));
  const groups = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const skin = o.material.userData.paint;
    let g = skin?.flat && o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    if (skin?.flat) g.computeVertexNormals();
    const shade = g.attributes.shade?.array, done = !skin && Object.values(PAINTED).includes(o.material); // done: baked before
    for (const name of Object.keys(g.attributes)) if (!(name === 'position' || name === 'normal' || (name === 'uv' && !skin && !done) || (done && ['tone', 'skin', 'lit'].includes(name)))) g.deleteAttribute(name);
    g.applyMatrix4(inverse.clone().multiply(o.matrixWorld));
    const n = g.attributes.position.count;
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
    if (skin) {
      const tone = new Uint8Array(n * 4), kind = new Uint8Array(n * 4);
      const rgb = [skin.hex >> 16, (skin.hex >> 8) & 255, skin.hex & 255, byte(skin.glow / 8)], look = [byte(skin.rough), byte(skin.metal), byte(skin.coat), 255];
      for (let i = 0; i < n; i++) {
        tone.set(rgb, i * 4); kind.set(look, i * 4);
        if (shade) kind[i * 4 + 3] = byte(shade[i]);
      }
      g.setAttribute('tone', new THREE.BufferAttribute(tone, 4, true)); g.setAttribute('skin', new THREE.BufferAttribute(kind, 4, true));
    }
    if (skin || (done && shine.length)) { // the light of the lamps, only of those that reach this piece
      const lit = new Uint8Array(n * 4); g.computeBoundingSphere(); const { center, radius } = g.boundingSphere, near = shine.filter((l) => Math.hypot(l.x - center.x, l.y - center.y, l.z - center.z) < l.reach + radius);
      for (let i = 0; near.length && i < n; i++) {
        at.fromBufferAttribute(g.attributes.position, i); up.fromBufferAttribute(g.attributes.normal, i);
        let r = 0, v = 0, b = 0;
        for (const l of near) {
          to.set(l.x - at.x, l.y - at.y, l.z - at.z);
          const d = to.length();
          if (d > l.reach) continue;
          const k = l.power * Math.max(0, up.dot(to) / d * 0.75 + 0.25) * (1 - d / l.reach) ** 2;
          r += l.rgb.r * k; v += l.rgb.g * k; b += l.rgb.b * k;
        }
        lit.set([byte(r / 4), byte(v / 4), byte(b / 4), 0], i * 4);
      }
      g.setAttribute('lit', new THREE.BufferAttribute(lit, 4, true));
    }
    const material = skin ? PAINTED[skin.side] : o.material;
    if (!groups.has(material)) groups.set(material, []);
    groups.get(material).push(g);
  });
  const out = new THREE.Group();
  for (const [material, list] of groups) out.add(mesh(mergeGeometries(list), material));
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

/** Corner points for slab(): a rectangle with round corners, and a star. */
export function roundedRectOutline(w, h, r, segs = 2) {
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
export function starOutline(outerR, innerR, points = 5) {
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}
