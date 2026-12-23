// Turns a table of road points and props into something to race on. No graphics here.
import { Track } from '../track.js';
import { Solids } from '../world/solids.js';
import { guardRails } from './rails.js';

/**
 * props: [model, arguments, x, z, turn, shape, y]. shape: { r, h } for a post, { w, d, h, under } for a box, or null.
 *        A list of shapes is for gates; each may add dx, dz.
 * scale: stretches the whole map, without making the props or the width of the road bigger.
 * scatter: [model, [arguments, arguments, ...], how many, shape, room it needs]: fills empty ground.
 * walled: a wall runs round the edge. Without it, cars fall off.
 * loose: [model, arguments, radius, half height, weight, [[x, z, turn], ...]]: things to knock over.
 * kickers: [share of the lap, units left of the middle, width, length, height]: small ramps standing on the road.
 */
export function makeMap({ size: [hw, hd], half, points, bank, pads, kickers = [], props, loose = [], scatter = [], scale = 1, walled = false, ...rest }) {
  [hw, hd] = [hw * scale, hd * scale];
  points = points.map(([x, z, y]) => [x * scale, z * scale, y]);
  props = props.map(([m, a, x, z, ...more]) => [m, a, x * scale, z * scale, ...more]);
  loose = loose.map(([m, a, r, h, w, spots]) => [m, a, r, h, w, spots.map(([x, z, t]) => [x * scale, z * scale, t])]);
  const spotOf = (track, [share, side, w, len, h]) => { const p = track.get(share * track.count); return { x: p.x + p.tz * side, z: p.z - p.tx * side, y: track.surface(p, side), turn: p.heading, w, len, h }; };
  const wide = (shape) => Math.max(...[shape].flat().map((s) => (s ? (s.r ?? Math.hypot(s.w, s.d) / 2) + Math.hypot(s.dx ?? 0, s.dz ?? 0) : 0)));
  let all = null;
  /** The props placed by hand, then those sown on free ground. The same every time. */
  function placed(track) {
    if (all) return all;
    all = [...props];
    let seed = 4242;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const taken = all.map(([, , x, z, , shape]) => [x, z, wide(shape)]);
    for (const [, , r, , , spots] of loose) for (const [x, z] of spots) taken.push([x, z, r + 2]);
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
    size: [hw, hd], props, loose, walled, placed, ...rest,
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
      for (const d of [-1, 1]) s.post(p.x + p.tz * d * (half + 3), p.z - p.tx * d * (half + 3), 1.9, 30); // the start gate
      if (walled) for (const d of [-1, 1]) { s.box(d * (hw + 3), 0, 6, hd * 2 + 12, 9); s.box(0, d * (hd + 3), hw * 2, 6, 9); }
      for (const k of this.kicks(track)) s.box(k.x, k.z, k.w, k.len, k.y, { rot: k.turn, h2: k.y + k.h, tag: 'kick' });
      s.rails = guardRails(track, s);
      return s;
    },
  };
}
