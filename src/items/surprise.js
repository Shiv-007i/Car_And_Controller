// Surprises that belong to one map only: a wave, flying toast, a snowball, a train, a dragon, a police scan.
// Everything follows from the race clock, so every computer sees the same without sending anything. No graphics here.
import { spot } from './course.js';

const WARN = 3; // seconds of warning
/** every: seconds from one to the next. lasts: seconds. places: how many on a lap. say: what the players read. */
export const SURPRISES = {
  beach: { kind: 'wave', every: 15, lasts: 5, places: 3, say: 'Big wave!' },
  kitchen: { kind: 'toast', every: 17, lasts: 9, places: 3, say: 'Toast! Jump on it' },
  winter: { kind: 'snowball', every: 18, lasts: 8, places: 3, say: 'Giant snowball!' },
  city: { kind: 'train', every: 13, lasts: 4.5, places: 3, say: 'Train crossing!' },
  castle: { kind: 'dragon', every: 19, lasts: 9.5, places: 2, say: 'Dragon parade!' },
  neon: { kind: 'scan', every: 16, lasts: 10, places: 3, say: 'Police scan! Stay out of the light' },
};
const ease = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

/** Bodies that hit a car, in the lanes of the road. a: seconds since it began, half: half the road. */
// Every one leaves a way out, on the side `-p.side`: a free lane, or for the train a spring pad that throws you over it. The road shows green arrows there.
export const PARTS = {
  train: (a, half) => [0, 1, 2, 3, 4, 5].map((k) => ({ lane: a * 32 - (half + 15) - k * 6.4, along: 0, up: 0, r: 3.7, wagon: k % 2 ? -1 : k / 2 })).filter((p) => Math.abs(p.lane) < half + 15),
  dragon: (a, half, side) => Array.from({ length: 30 }, (_, k) => { const lane = a * 14 - (half + 14) - (k ? 1.2 : 0) - k * 1.75; return { lane, along: Math.sin(lane * 0.12 + a) * 3, up: 10.5 - 10 * Math.exp(-(((lane - side * half * 0.52) / 4.4) ** 2)) + Math.sin(lane * 0.3 + a * 2) * 0.5 * (Math.abs(lane - side * half * 0.52) > 6 ? 1 : 0), r: k ? 2 : 2.8, k }; }).filter((p) => Math.abs(p.lane) < half + 14),
  toast: (a, half, side) => [0, 1, 2, 3, 4].map((k) => { const u = Math.min(1, Math.max(0, (a - k * 0.4) / 1.25)), to = side * (k % 2 ? 0.22 : 0.66) * half; return { lane: side * (half + 13) * (1 - u) + to * u, along: k * 13 - 6, up: 4 * 19 * u * (1 - u) + (1 - u) * 9, r: 3.1, u, k }; }).filter((p) => p.u > 0),
  snowball: (a, half, side) => [{ lane: side * (0.6 + Math.sin(a * 0.9) * 0.06) * half, along: a * 12, up: a < 0.7 ? 34 * (1 - (a / 0.7) ** 2) : 0, r: 3.2 }],
  scan: (a, half, side) => [{ lane: side * (0.62 + Math.sin(a * 1.25) * 0.06) * half, along: a * 10, up: 0, r: 4.6 }],
  wave: () => [],
};
/** How far the water has come: units left of the middle, seen from the side it comes from. */
export const shore = (a, half) => half + 24 - ease(a / 1.5) * (half * 0.88 + 24) + ease((a - 2.6) / 2.2) * (half * 0.88 + 24);

/** Straight, flat places, spread over the lap. */
function places(track, n, reach) {
  const cost = (i) => { let bad = 0; for (let k = -56; k <= reach; k += 4) { const p = track.get(i + k); bad = Math.max(bad, Math.abs(p.bend) * (k < -24 ? 26 : 40) + Math.abs(p.grade) * 6 + Math.max(0, p.y - 1)); } return track.pads.some((p) => Math.abs(p - i) < 24) ? bad + 1 : bad; };
  return Array.from({ length: n }, (_, k) => { const from = track.count * (0.16 + k * 0.8 / n), to = track.count * (0.16 + (k + 0.75) * 0.8 / n); let best = 0, least = Infinity; for (let i = Math.round(from); i < to; i += 4) { const c = cost(i); if (c < least) { least = c; best = i; } } let turn = 0; for (let d = -20; d <= reach; d += 2) turn += track.get(best + d).bend; return { i: best, least, side: Math.abs(turn) > 0.03 ? -Math.sign(turn) : k % 2 ? -1 : 1, late: k * 4.3 }; }).filter((p, _, all) => p.least < 0.6 || p.least === Math.min(...all.map((q) => q.least))); // danger on the outside of a bend: drivers cut to the inside by themselves
}

/** The pads before the train: samples before the rails, and where on the road. */
export const PAD = { before: 9, lane: 0.5, wide: 3.4 };

export class Surprise {
  /** Null for maps without one. */
  static of(map, track) { const s = SURPRISES[map.id]; return s ? new Surprise(s, track) : null; }
  constructor(what, track) { Object.assign(this, what, { track, at: places(track, what.places, { snowball: 70, scan: 75 }[what.kind] ?? 40) }); }

  /** Seconds since it began here; from -WARN to 0 it is about to. Null in between. n counts them. */
  age(p, t) { const since = t - 9 - p.late, a = ((since % this.every) + this.every) % this.every; if (since >= 0 && a < this.lasts) return a; return since > -WARN && a > this.every - WARN ? a - this.every : null; }
  parts(p, a) { return PARTS[this.kind](a, this.track.half, p.side); }
  /** Where something is in the world. */
  spot(p, part) { return spot(this.track, p.i + part.along / this.track.gap, part.lane, part.up); }
  #ahead(p, mark) { const { count } = this.track; return ((p.i - mark) % count + count * 1.5) % count - count / 2; }

  /** The place this driver is coming to while something happens there, or null. */
  near(mark, t) { return this.at.find((p) => { const d = this.#ahead(p, mark); return d > -10 && d < 110 && this.age(p, t) !== null; }) ?? null; }

  /** What it does to a car: null, { push } to spin it, { spring }, { scan }, or { flood: [vx, vz] } to wash it aside. */
  touch(body, mark, t) {
    for (const p of this.at) {
      const d = this.#ahead(p, mark);
      if (d > 45 || d < -260) continue;
      const a = this.age(p, t);
      if (a === null || (a < 0 && this.kind !== 'train')) continue;
      const q = this.track.get(p.i);
      if (this.kind === 'wave') {
        const lane = ((body.x - q.x) * q.tz - (body.z - q.z) * q.tx) * p.side, along = (body.x - q.x) * q.tx + (body.z - q.z) * q.tz;
        if (Math.abs(along) < 27 && Math.abs(lane) < this.track.half + 24 && lane > shore(a, this.track.half) && body.y < track(this, q) + 3) return { flood: [-q.tz * p.side, q.tx * p.side], back: a > 2.6 };
        continue;
      }
      if (this.kind === 'train') { const s = this.spot(p, { along: -PAD.before * this.track.gap, lane: -p.side * PAD.lane * this.track.half, up: 0 }); if (Math.hypot(s.x - body.x, s.z - body.z) < PAD.wide && body.grounded) return { spring: true }; }
      for (const part of this.parts(p, a)) {
        const s = this.spot(p, part), far = Math.hypot(s.x - body.x, s.z - body.z);
        if (far > part.r + 1.1 || body.y - s.y > (this.kind === 'train' ? 2.6 : part.r * 1.6) || s.y - body.y > (this.kind === 'dragon' ? 2.6 : 3)) continue;
        if (this.kind === 'scan') return { scan: true };
        if (this.kind === 'toast' && part.u === 1) return body.grounded ? { spring: true } : null;
        const g = this.track.get(p.i + part.along / this.track.gap), way = this.kind === 'snowball' ? [g.tx * 14, g.tz * 14] : this.kind !== 'toast' ? [-q.tx * 26, -q.tz * 26] : [q.tz * 9 * (this.kind === 'toast' ? -p.side : 1), -q.tx * 9 * (this.kind === 'toast' ? -p.side : 1)];
        return { push: way };
      }
    }
    return null;
  }
}
const track = (s, q) => s.track.surface(q);
