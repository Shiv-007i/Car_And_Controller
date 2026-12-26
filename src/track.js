// The road: a closed curve with a width, that may climb, cross over itself and lean into corners.
// Plain numbers, so laps can be tested without graphics.

/** Points along part of a circle. Angles in degrees, 0 = +x, 90 = +z. */
export const arc = (cx, cz, r, from, to, steps = 4, y0 = 0, y1 = y0) => Array.from({ length: steps + 1 }, (_, i) => { const t = i / steps, a = (from + (to - from) * t) * Math.PI / 180; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r, y0 + (y1 - y0) * t]; });
/** A route along streets: straight pieces whose corners are rounded with radius r. route: [x, z, height] at every corner, a closed loop starting on a straight. */
export function streets(route, r) {
  const out = [], n = route.length, unit = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
  route.forEach((b, i) => {
    const a = route[(i + n - 1) % n], c = route[(i + 1) % n], h = b[2] ?? 0, [ux, uz] = unit(a, b), [vx, vz] = unit(b, c);
    if (Math.abs(ux * vz - uz * vx) < 0.05) out.push([b[0], b[1], h]); // straight on
    else for (let k = 0; k <= 4; k++) { const t = k / 8 * Math.PI, s = Math.sin(t), q = 1 - Math.cos(t); out.push([b[0] - ux * r * (1 - s) + vx * r * q, b[1] - uz * r * (1 - s) + vz * r * q, h]); }
    const far = Math.hypot(c[0] - b[0], c[1] - b[1]);
    for (let d = 45; d < far - r - 25; d += 45) if (d > r + 20) out.push([b[0] + vx * d, b[1] + vz * d, h + ((c[2] ?? 0) - h) * d / far]);
  });
  return out;
}
export const CURB = 1.2;

export class Track {
  /**
   * points: [x, z, height] corners of a closed loop, in driving order. The first point is the start line.
   * bank: how steeply corners lean, as a slope. pads: boost pads, as shares of the lap.
   */
  constructor(points, half, { gap = 1.5, bank = 0, pads = [] } = {}) {
    this.half = half;
    const n = points.length, raw = [];
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[(i + k + n) % n]);
      for (let j = 0; j < 40; j++) { // Catmull-Rom: a smooth curve through every point
        const t = j / 40;
        raw.push([0, 1, 2].map((k) => { const [p, q, r, s] = [a, b, c, d].map((v) => v[k] ?? 0); return 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3); }));
      }
    }
    // Even spacing, so an index is also a distance.
    const far = [0];
    for (let i = 1; i <= raw.length; i++) far.push(far[i - 1] + Math.hypot(raw[i % raw.length][0] - raw[i - 1][0], raw[i % raw.length][1] - raw[i - 1][1]));
    this.length = far.at(-1);
    this.count = Math.round(this.length / gap);
    this.gap = this.length / this.count;
    this.at = [];
    for (let i = 0, j = 0; i < this.count; i++) {
      const s = i * this.gap;
      while (far[j + 1] < s) j++;
      const t = (s - far[j]) / (far[j + 1] - far[j]), p = raw[j], q = raw[(j + 1) % raw.length], y = p[2] + (q[2] - p[2]) * t;
      this.at.push({ x: p[0] + (q[0] - p[0]) * t, z: p[1] + (q[1] - p[1]) * t, y: y < 0.12 ? 0 : y });
    }
    this.at.forEach((p, i) => {
      const a = this.get(i - 2), b = this.get(i + 2), d = Math.hypot(b.x - a.x, b.z - a.z);
      p.tx = (b.x - a.x) / d; p.tz = (b.z - a.z) / d; p.heading = Math.atan2(p.tx, p.tz);
      p.grade = (b.y - a.y) / d; // climb per unit driven
    });
    this.at.forEach((p, i) => { // bend: + turns right, in radians per unit
      const a = this.get(i - 4).heading, b = this.get(i + 4).heading;
      p.bend = -Math.atan2(Math.sin(b - a), Math.cos(b - a)) / (8 * this.gap);
    });
    // lean: + raises the left side. Averaged over a stretch, so it rolls in and out gently.
    const wish = this.at.map((p) => bank * Math.max(-1, Math.min(1, p.bend / 0.017)));
    this.at.forEach((p, i) => { let sum = 0; for (let k = -12; k <= 12; k++) sum += wish[(i + k + this.count) % this.count]; p.lean = Math.abs(sum) / 25 < 0.02 ? 0 : sum / 25; });
    this.edge = half + CURB;
    this.pads = pads.map((share) => Math.round(share * this.count));
  }
  get(i) { return this.at[((Math.round(i) % this.count) + this.count) % this.count]; }

  /** Height of the road surface at sample p, r units to the left of its middle. The low edge of a lean stays at road level. */
  surface(p, r = 0) { return p.y + p.lean * r + Math.abs(p.lean) * this.edge; }

  /**
   * Closest spot to a point, looking only `back` to `ahead` samples around `from`.
   * y: leave out bits of road far above or below, such as a bridge overhead. Ramps standing on the road are less than 9 high.
   */
  near(x, z, from, back = 12, ahead = 26, y) {
    const fits = (above) => above < 9 && above > -1;
    let best = { i: from, off: Infinity };
    for (let k = -back; k <= ahead; k++) {
      const p = this.get(from + k), off = Math.hypot(p.x - x, p.z - z);
      if (off < best.off && (y === undefined || fits(y - this.surface(p, Math.max(-this.edge, Math.min(this.edge, (x - p.x) * p.tz - (z - p.z) * p.tx)))))) best = { i: from + k, off };
    }
    return best;
  }
}
