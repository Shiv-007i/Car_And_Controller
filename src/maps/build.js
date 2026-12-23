// Turns a table of road points and props into something to race on. No graphics here.
import { Track } from '../track.js';
import { Solids } from '../world/solids.js';
import { guardRails } from './rails.js';

/**
 * props: [model, arguments, x, z, turn, shape, y]. shape: { r, h } for a post, { w, d, h, under } for a box, or null.
 *        A list of shapes is for gates; each may add dx, dz.
 * walled: a wall runs round the edge. Without it, cars fall off.
 * loose: [model, arguments, radius, half height, weight, [[x, z, turn], ...]]: things to knock over.
 * kickers: [share of the lap, units left of the middle, width, length, height]: small ramps standing on the road.
 */
export function makeMap({ size: [hw, hd], half, points, bank, pads, kickers = [], props, walled = false, ...rest }) {
  const spotOf = (track, [share, side, w, len, h]) => { const p = track.get(share * track.count); return { x: p.x + p.tz * side, z: p.z - p.tx * side, y: track.surface(p, side), turn: p.heading, w, len, h }; };
  return {
    size: [hw, hd], props, walled, ...rest,
    track: () => new Track(points, half, { bank, pads }),
    kicks: (track) => kickers.map((k) => spotOf(track, k)),
    solids(track) {
      const s = new Solids(hw, hd);
      s.road(track);
      for (const [, , x, z, turn = 0, shapes, y = 0] of props) for (const shape of [shapes].flat()) {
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
