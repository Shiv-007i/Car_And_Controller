// Your best lap, kept on this computer and driven again by a ghost.
const EVERY = 0.05, STEP = 6; // seconds between notes, numbers in each note
const VERSION = 2, NEWER = { popup: 3, castle: 3, garden: 3, winter: 3, kitchen: 3, firefly: 3, breakfast: 3, beach: 3, shore: 3, playroom: 3, city: 3 }, version = (map) => NEWER[map] ?? VERSION; // raised when a road changes: an old ghost would drive through the scenery
const KEY = (map) => `tilt-best-${map}`;
const pack = (v, k) => Math.max(-32767, Math.min(32767, Math.round(v * k)));

export class Recorder {
  notes = []; marks = []; #next = 0;
  start() { this.notes = []; this.marks = []; this.#next = 0; }
  /** t: seconds into the lap. mark: how far round. */
  add(car, t, mark) {
    if (t < this.#next || this.notes.length > 9000 * STEP) return;
    this.#next += EVERY;
    if (t > this.#next) this.#next = t;
    this.notes.push(pack(t, 100), pack(car.x, 40), pack(car.y, 40), pack(car.z, 40), pack(Math.atan2(Math.sin(car.heading), Math.cos(car.heading)), 10000), pack(car.slip, 100) * 2 + (car.boost > 0 ? 1 : 0));
    const step = Math.floor(mark / 10);
    if (step >= 0 && this.marks[step] === undefined) this.marks[step] = Math.round(t * 100) / 100;
  }
  best(time, car) { return { time, car, notes: Int16Array.from(this.notes), marks: this.marks.slice() }; }
}

export class Ghost {
  constructor({ time, car, notes, marks }) { Object.assign(this, { time, car, notes, marks }); this.i = 0; }
  /** Where the ghost was t seconds into its lap, or null when it has finished. */
  at(t) {
    const n = this.notes, last = n.length / STEP - 1, T = (i) => n[i * STEP] / 100;
    if (last < 1 || t > this.time) return null;
    if (T(this.i) > t) this.i = 0;
    while (this.i < last - 1 && T(this.i + 1) < t) this.i++;
    const a = this.i * STEP, b = a + STEP, k = Math.max(0, Math.min(1, (t - T(this.i)) / Math.max(0.01, T(this.i + 1) - T(this.i))));
    const mix = (o, d) => (n[a + o] + (n[b + o] - n[a + o]) * k) / d, turn = Math.atan2(Math.sin((n[b + 4] - n[a + 4]) / 10000), Math.cos((n[b + 4] - n[a + 4]) / 10000));
    const dt = Math.max(0.01, T(this.i + 1) - T(this.i)), vx = (n[b + 1] - n[a + 1]) / 40 / dt, vz = (n[b + 3] - n[a + 3]) / 40 / dt;
    return { x: mix(1, 40), y: mix(2, 40), z: mix(3, 40), heading: n[a + 4] / 10000 + turn * k, slip: (n[a + 5] >> 1) / 100, boost: n[a + 5] & 1, vx, vz };
  }
  /** Seconds between you and your best at this spot. Minus means you are ahead. */
  gap(t, mark) { const was = this.marks[Math.floor(mark / 10)]; return was === undefined ? null : t - was; }
}

const text = (notes) => { const b = new Uint8Array(notes.buffer, notes.byteOffset, notes.byteLength); let s = ''; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096)); return btoa(s); };
const numbers = (s) => { const raw = atob(s), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i); return new Int16Array(b.buffer); };

export function saveBest(map, { time, car, notes, marks }) {
  try { localStorage.setItem(KEY(map), JSON.stringify({ v: version(map), time, car, marks, notes: text(notes) })); } catch { /* full or private: it lasts until the page closes */ }
}
export function loadBest(map) {
  try {
    const b = JSON.parse(localStorage.getItem(KEY(map)));
    return b?.v === version(map) && b.time > 0 ? new Ghost({ ...b, notes: numbers(b.notes) }) : null;
  } catch { return null; }
}
