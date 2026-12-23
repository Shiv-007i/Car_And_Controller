// The racing line: a closed curve with a width. Plain numbers, so laps can be tested without graphics.
const arc = (cx, cz, r, from, to, steps = 4) => Array.from({ length: steps + 1 }, (_, i) => { const a = (from + (to - from) * i / steps) * Math.PI / 180; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });

export class Track {
  /** points: [x, z] corners of a closed loop, in driving order. The first point is the start line. */
  constructor(points, half, gap = 1.5) {
    this.half = half;
    const n = points.length, raw = [];
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[(i + k + n) % n]);
      for (let j = 0; j < 40; j++) { // Catmull-Rom: a smooth curve through every point
        const t = j / 40;
        raw.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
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
      const t = (s - far[j]) / (far[j + 1] - far[j]), p = raw[j], q = raw[(j + 1) % raw.length];
      this.at.push({ x: p[0] + (q[0] - p[0]) * t, z: p[1] + (q[1] - p[1]) * t });
    }
    this.at.forEach((p, i) => {
      const a = this.get(i - 2), b = this.get(i + 2), d = Math.hypot(b.x - a.x, b.z - a.z);
      p.tx = (b.x - a.x) / d; p.tz = (b.z - a.z) / d; p.heading = Math.atan2(p.tx, p.tz);
    });
    this.at.forEach((p, i) => { // bend: + turns right, in radians per unit
      const a = this.get(i - 4).heading, b = this.get(i + 4).heading;
      p.bend = -Math.atan2(Math.sin(b - a), Math.cos(b - a)) / (8 * this.gap);
    });
  }
  get(i) { return this.at[((Math.round(i) % this.count) + this.count) % this.count]; }

  /** Closest spot to a point, looking only `back` to `ahead` samples around `from`. */
  near(x, z, from, back = 12, ahead = 26) {
    let best = { i: from, off: Infinity };
    for (let k = -back; k <= ahead; k++) {
      const p = this.get(from + k), off = Math.hypot(p.x - x, p.z - z);
      if (off < best.off) best = { i: from + k, off };
    }
    return best;
  }
}

export const HALF = 7.5;
export const deskTrack = () => new Track([
  [20, 74], [44, 74], [72, 74], ...arc(102, 52, 22, 90, 0),           // start straight, under the headphones
  [124, 38], [124, 18], [124, -2], [124, -28], [124, -52], ...arc(106, -66, 18, 0, -90), // up the book, jump, down again
  [84, -84], [50, -84], [10, -84], [-30, -84],                        // flat out along the ruler
  [-62, -80], [-92, -72], [-116, -54], [-126, -30], [-126, 0],        // across the keys
  ...arc(-84, 30, 42, 180, 0, 6),                                     // the long drift around the mug
  ...arc(-22, 6, 20, 180, 270), [-2, -14], [20, -21], [44, -10],      // flick right, left, right
  ...arc(70, 8, 24, -90, 90, 6), [50, 32], [26, 30],                  // hairpin around the puzzle cube
  ...arc(0, 52, 22, 270, 90, 6),                                      // and back round to the line
], HALF);
