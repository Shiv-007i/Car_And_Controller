// What the car can drive on and bump into. Every solid is a turned box or a post with a flat or sloping top.
const FLOOR = -160;

export class Solids {
  list = [];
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

  /** Same turn as a three.js rotation.y of `rot`. */
  #local(s, x, z) {
    const dx = x - s.x, dz = z - s.z;
    return [dx * s.cos - dz * s.sin, dx * s.sin + dz * s.cos];
  }
  #top(s, lz) { return s.h + (s.h2 - s.h) * Math.min(1, Math.max(0, (lz + s.hd) / (2 * s.hd))); }

  /** Highest surface under a point that is not above `reach`. */
  height(x, z, reach) {
    let best = Math.abs(x) <= this.halfWidth && Math.abs(z) <= this.halfDepth ? 0 : FLOOR;
    for (const s of this.list) {
      if (Math.abs(x - s.x) > s.reach || Math.abs(z - s.z) > s.reach) continue;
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

  /** Everything taller than `reach` that a circle touches: outward direction and overlap. */
  *walls(x, z, radius, reach, roof) {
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
