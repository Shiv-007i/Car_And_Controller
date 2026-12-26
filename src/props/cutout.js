// The 2.5D look: everything is a flat picture cut out of card, drawn in a few bold colours with a thick ink line round it.
import * as THREE from 'three/webgpu';
import { mesh, paint, slab } from '../shapes.js';

export const INK = '#1b1530';
const area = (pts) => pts.reduce((sum, [x, y], i) => { const [a, b] = pts[(i + 1) % pts.length]; return sum + x * b - a * y; }, 0);
/** The same outline, `by` units bigger all round. */
export function grow(pts, by) {
  const way = Math.sign(area(pts)) || 1, n = pts.length;
  return pts.map(([x, y], i) => {
    const [ax, ay] = pts[(i + n - 1) % n], [bx, by2] = pts[(i + 1) % n], a = Math.hypot(x - ax, y - ay) || 1, b = Math.hypot(bx - x, by2 - y) || 1;
    const n1 = [(y - ay) / a, -(x - ax) / a], n2 = [(by2 - y) / b, -(bx - x) / b], mx = n1[0] + n2[0], my = n1[1] + n2[1], k = Math.max(0.55, (mx * mx + my * my) / 2);
    return [x + way * mx / k * by, y + way * my / k * by];
  });
}
export const oval = (cx, cy, rx, ry = rx, n = 22, from = 0, to = 360) => Array.from({ length: n }, (_, i) => { const a = (from + (to - from) * i / (to - from >= 360 ? n : n - 1)) * Math.PI / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
export const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
/** A puffy outline: cloud, bush or tree top. bumps: how many puffs. */
export const puff = (cx, cy, rx, ry, bumps = 9, deep = 0.13) => Array.from({ length: bumps * 6 }, (_, i) => { const a = i / (bumps * 6) * Math.PI * 2, k = 1 - deep + deep * 2 * Math.abs(Math.sin(a * bumps / 2)); return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]; });

/**
 * One standing picture. layers, from back to front: { pts, tint, line: width of the ink line (0: none), step: how far before the last layer, glow }.
 * Seen from both sides. Foot at y = 0, facing +z.
 */
export function cutout(layers, { line = 0.35, step = 0.35 } = {}) {
  const g = new THREE.Group();
  let z = 0;
  for (const l of layers) {
    const w = l.line ?? line, thick = z * 2 + 0.3;
    if (w > 0) g.add(mesh(slab(grow(l.pts, w), thick, 0).translate(0, 0, -thick / 2), paint(INK, { rough: 1 })));
    g.add(mesh(slab(l.pts, thick + 0.12, 0).translate(0, 0, -thick / 2 - 0.06), paint(l.tint, { rough: 1, glow: l.glow ?? 0.12 })));
    z += (l.step ?? step) / 2;
  }
  return g;
}
