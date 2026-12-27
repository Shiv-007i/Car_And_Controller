// Turns a table of road points and props into something to race on. No graphics here.
import { Track } from '../track.js';
import { Solids } from '../world/solids.js';
import { guardRails } from './rails.js';

export const wide = (shape) => Math.max(...[shape].flat().map((s) => (s ? (s.r ?? Math.hypot(s.w, s.d) / 2) + Math.hypot(s.dx ?? 0, s.dz ?? 0) : 0)));

/** Moves something aside when the road needs its place, to the nearest free spot. Returns [x, z], or null when there is none. */
export function aside(track, [hw, hd], taken, x, z, turn, shape) {
  const r = wide(shape), c = Math.cos(turn), s = Math.sin(turn), { w = 0, d = 0 } = shape;
  const fits = (px, pz, first) => (first || (Math.abs(px) < hw - r - 1 && Math.abs(pz) < hd - r - 1 && !taken.some(([a, b, q]) => Math.hypot(a - px, b - pz) < q + r + 1)))
    && !track.at.some((p) => {
      const dx = p.x - px, dz = p.z - pz;
      if (Math.abs(dx) > r + 24 || Math.abs(dz) > r + 24) return false;
      const lx = Math.max(0, Math.abs(dx * c - dz * s) - w / 2), lz = Math.max(0, Math.abs(dx * s + dz * c) - d / 2);
      return Math.hypot(lx, lz) - (shape.r ?? 0) < track.edge + 4;
    });
  if (fits(x, z, true)) return [x, z];
  for (let far = 5; far < 150; far += 5) for (let k = 0; k < 16; k++) { const a = k / 8 * Math.PI, px = x + Math.sin(a) * far, pz = z + Math.cos(a) * far; if (fits(px, pz)) return [px, pz]; }
  return null;
}

/**
 * props: [model, arguments, x, z, turn, shape, y]. shape: { r, h } for a post, { w, d, h, under } for a box, or null.
 *        A list of shapes is for gates; each may add dx, dz.
 * gates: [model, arguments, share of the lap, shape]: things the road runs through.
 * scale: stretches the whole map, without making the props or the width of the road bigger.
 * scatter: [model, [arguments, arguments, ...], how many, shape, room it needs]: fills empty ground.
 * beside: [share of the lap, side (1 left, -1 right), units from the middle of the road, model, shape, turn]: big things a driver sees coming; they face the road.
 * keep: [x, z, radius]: open views, where nothing may be sown.
 * walled: a wall runs round the edge. Without it, cars fall off.
 * loose: [model, arguments, radius, half height, weight, [[x, z, turn], ...]]: things to knock over.
 * kickers: [share of the lap, units left of the middle, width, length, height]: small ramps standing on the road.
 */
export function makeMap({ size: [hw, hd], half, points, bank, pads, kickers = [], gates = [], props, loose = [], scatter = [], keep = [], beside = [], scale = 1, walled = false, fenced = false, ...rest }) {
  [hw, hd] = [hw * scale, hd * scale];
  points = points.map(([x, z, y]) => [x * scale, z * scale, y]);
  props = props.map(([m, a, x, z, ...more]) => [m, a, x * scale, z * scale, ...more]);
  loose = loose.map(([m, a, r, h, w, spots]) => [m, a, r, h, w, spots.map(([x, z, t]) => [x * scale, z * scale, t])]);
  const spotOf = (track, [share, side, w, len, h]) => { const p = track.get(share * track.count); return { x: p.x + p.tz * side, z: p.z - p.tx * side, y: track.surface(p, side), turn: p.heading, w, len, h }; };
  let all = null, moved = null;
  /** The props placed by hand, then those sown on free ground. The same every time. */
  function placed(track) {
    if (all) return all;
    all = [];
    const taken = [];
    let step = [0, 0];
    for (const [m, a, x, z, turn = 0, shape, y] of props) { // what stands on something else moves with it
      const at = y ? [x + step[0], z + step[1]] : aside(track, [hw, hd], taken, x, z, turn, shape ?? { r: 8 });
      if (!at) { step = [1e5, 0]; continue; }
      if (!y) step = [at[0] - x, at[1] - z];
      if (at[0] > hw) continue;
      taken.push([...at, wide(shape)]);
      all.push([m, a, ...at, turn, shape, y]);
    }
    for (const [m, a, share, shape] of gates) { const p = track.get(share * track.count); taken.push([p.x, p.z, wide(shape)]); all.push([m, a, p.x, p.z, p.heading, shape]); }
    for (const [share, side, out, m, shape, more = 0] of beside) {
      const p = track.get(share * track.count), turn = p.heading + Math.PI + side * 0.75 + more, at = aside(track, [hw, hd], taken, p.x + p.tz * side * out, p.z - p.tx * side * out, turn, shape);
      if (!at || Math.abs(at[0]) > hw - 4 || Math.abs(at[1]) > hd - 4) continue;
      taken.push([...at, wide(shape)]); all.push([m, [], ...at, turn, shape]);
    }
    moved = loose.map(([m, a, r, h, w, spots]) => [m, a, r, h, w, spots.map(([x, z, t]) => { const at = aside(track, [hw, hd], taken, x, z, 0, { r: r + 1 }); if (at) taken.push([...at, r + 1]); return at && [...at, t]; }).filter(Boolean)]);
    for (const [x, z, r] of keep) taken.push([x * scale, z * scale, r * scale]);
    let seed = 4242;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const [m, kinds, count, shape, room] of scatter) for (let n = 0, tries = 0; n < count && tries < count * 60; tries++) {
      const x = (rand() * 2 - 1) * (hw - room - 2), z = (rand() * 2 - 1) * (hd - room - 2);
      if (taken.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + room + 1.5) || track.at.some((p) => Math.hypot(p.x - x, p.z - z) < track.edge + room + 4)) continue;
      taken.push([x, z, room]);
      all.push([m, kinds[n % kinds.length], Math.round(x * 10) / 10, Math.round(z * 10) / 10, rand() * 6.28, shape]);
      n++;
    }
    return all;
  }
  return {
    size: [hw, hd], scale, walled, placed, ...rest,
    loose(track) { placed(track); return moved; },
    track: () => new Track(points, half, { bank, pads }),
    kicks: (track) => kickers.map((k) => spotOf(track, k)),
    solids(track) {
      const s = new Solids(hw, hd);
      s.road(track);
      for (const [, , x, z, turn = 0, shapes, y = 0] of placed(track)) for (const shape of [shapes].flat()) {
        if (!shape) continue;
        const { dx = 0, dz = 0, r, w, d, h, under } = shape, c = Math.cos(turn), n = Math.sin(turn);
        const px = x + dx * c + dz * n, pz = z - dx * n + dz * c, floor = under ?? (y > 1 ? y : -1);
        if (r) s.post(px, pz, r, y + h, { under: floor }); else s.box(px, pz, w, d, y + h, { rot: turn, under: floor });
      }
      const p = track.get(0);
      for (const d of [-1, 1]) s.post(p.x + p.tz * d * (half + 4.5), p.z - p.tx * d * (half + 4.5), 1.9, 30); // the start gate
      if (walled) for (const d of [-1, 1]) { s.box(d * (hw + 3), 0, 6, hd * 2 + 12, 9); s.box(0, d * (hd + 3), hw * 2, 6, 9); }
      for (const k of this.kicks(track)) s.box(k.x, k.z, k.w, k.len, k.y, { rot: k.turn, h2: k.y + k.h, tag: 'kick' });
      s.rails = guardRails(track, s, fenced);
      return s;
    },
  };
}
