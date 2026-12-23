// What the car can drive on and bump into: turned boxes, posts, and raised pieces of road.
const FLOOR = -160;
const CELL = 14, THICK = 1.2; // THICK: how deep a raised road is

export class Solids {
  list = [];
  #cells = null; #road = null;
  constructor(halfWidth, halfDepth) { Object.assign(this, { halfWidth, halfDepth }); }

  /** Box w by d, turned by `rot`. The top runs from h at local -z to `h2` at local +z. `under`: open below this height. */
  box(x, z, w, d, h, { rot = 0, h2 = h, under = -1, tag } = {}) {
    const s = { x, z, hw: w / 2, hd: d / 2, h, h2, under, tag, sin: Math.sin(rot), cos: Math.cos(rot), reach: Math.hypot(w, d) / 2 };
    this.list.push(s);
    return s;
  }
  post(x, z, r, h, { under = -1, tag } = {}) {
    const s = { x, z, r, h, under, tag, reach: r };
    this.list.push(s);
    return s;
  }

  /** Take in the raised and leaning parts of a road. Flat road is simply the ground. */
  road(track) {
    this.#road = track;
    this.#cells = new Map();
    const reach = track.edge + 2;
    for (const p of track.at) {
      if (p.y === 0 && p.lean === 0) continue;
      p.span = track.gap * (0.56 + track.edge * Math.abs(p.bend) * 0.6); // pieces fan out in a corner
      for (let cx = Math.floor((p.x - reach) / CELL); cx <= Math.floor((p.x + reach) / CELL); cx++) for (let cz = Math.floor((p.z - reach) / CELL); cz <= Math.floor((p.z + reach) / CELL); cz++) {
        const key = cx * 4096 + cz;
        if (!this.#cells.has(key)) this.#cells.set(key, []);
        this.#cells.get(key).push(p);
      }
    }
  }
  #pieces(x, z) { return this.#cells?.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) ?? []; }

  /** Same turn as a three.js rotation.y of `rot`. */
  #local(s, x, z) {
    const dx = x - s.x, dz = z - s.z;
    return [dx * s.cos - dz * s.sin, dx * s.sin + dz * s.cos];
  }
  #top(s, lz) { return s.h + (s.h2 - s.h) * Math.min(1, Math.max(0, (lz + s.hd) / (2 * s.hd))); }

  /** Highest surface under a point that is not above `reach`. */
  height(x, z, reach) {
    let best = Math.abs(x) <= this.halfWidth && Math.abs(z) <= this.halfDepth ? 0 : FLOOR;
    for (const p of this.#pieces(x, z)) {
      const dx = x - p.x, dz = z - p.z, along = dx * p.tx + dz * p.tz, r = dx * p.tz - dz * p.tx;
      if (Math.abs(along) > p.span || Math.abs(r) > this.#road.edge) continue;
      const top = this.#road.surface(p, r) + p.grade * along;
      if (top <= reach && top > best) best = top;
    }
    for (const s of this.list) {
      if (s.tag === 'rail' || Math.abs(x - s.x) > s.reach || Math.abs(z - s.z) > s.reach) continue;
      let top;
      if (s.r) { if (Math.hypot(x - s.x, z - s.z) > s.r) continue; top = s.h; }
      else {
        const [lx, lz] = this.#local(s, x, z);
        if (Math.abs(lx) > s.hw || Math.abs(lz) > s.hd) continue;
        top = this.#top(s, lz);
      }
      if (top <= reach && top > best) best = top;
    }
    return best;
  }

  /** Is there something solid at this point in the air? For the camera. */
  filled(x, y, z) {
    for (const p of this.#pieces(x, z)) {
      const dx = x - p.x, dz = z - p.z, r = dx * p.tz - dz * p.tx;
      if (Math.abs(dx * p.tx + dz * p.tz) > p.span || Math.abs(r) > this.#road.edge) continue;
      const top = this.#road.surface(p, r);
      if (y < top && y > top - THICK) return true;
    }
    for (const s of this.list) {
      if (s.tag === 'rail' || Math.abs(x - s.x) > s.reach || Math.abs(z - s.z) > s.reach || y > Math.max(s.h, s.h2 ?? 0) || y < s.under) continue;
      if (s.r) { if (Math.hypot(x - s.x, z - s.z) <= s.r) return true; continue; }
      const [lx, lz] = this.#local(s, x, z);
      if (Math.abs(lx) <= s.hw && Math.abs(lz) <= s.hd && y <= this.#top(s, lz)) return true;
    }
    return false;
  }

  /** Everything taller than `reach` that a circle touches: outward direction and overlap. */
  *walls(x, z, radius, reach, roof) {
    // The side of a raised road, for a car next to it on the ground.
    let side = null;
    for (const p of this.#pieces(x, z)) {
      const dx = x - p.x, dz = z - p.z, r = dx * p.tz - dz * p.tx, depth = this.#road.edge + radius - Math.abs(r);
      if (Math.abs(dx * p.tx + dz * p.tz) > p.span || depth <= 0) continue;
      const top = this.#road.surface(p, Math.max(-this.#road.edge, Math.min(this.#road.edge, r)));
      if (top <= reach || top - THICK > roof || (side && side.depth >= depth)) continue;
      const way = Math.sign(r) || 1;
      side = { nx: p.tz * way, nz: -p.tx * way, depth, solid: { tag: 'road' } };
    }
    if (side) yield side;
    for (const s of this.list) {
      if (Math.abs(x - s.x) > s.reach + radius || Math.abs(z - s.z) > s.reach + radius || s.under > roof) continue;
      if (s.r) {
        const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz) || 1e-6;
        if (s.h > reach && d < s.r + radius) yield { nx: dx / d, nz: dz / d, depth: s.r + radius - d, solid: s };
        continue;
      }
      const [lx, lz] = this.#local(s, x, z);
      const cx = Math.min(s.hw, Math.max(-s.hw, lx)), cz = Math.min(s.hd, Math.max(-s.hd, lz));
      if (this.#top(s, cz) <= reach) continue;
      let nx = lx - cx, nz = lz - cz, depth;
      const d = Math.hypot(nx, nz);
      if (d >= radius) continue;
      if (d > 1e-6) { nx /= d; nz /= d; depth = radius - d; }
      else if (s.hw - Math.abs(lx) < s.hd - Math.abs(lz)) { nx = Math.sign(lx) || 1; nz = 0; depth = s.hw - Math.abs(lx) + radius; }
      else { nx = 0; nz = Math.sign(lz) || 1; depth = s.hd - Math.abs(lz) + radius; }
      yield { nx: nx * s.cos + nz * s.sin, nz: -nx * s.sin + nz * s.cos, depth, solid: s };
    }
  }
}
