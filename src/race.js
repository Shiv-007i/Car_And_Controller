// Laps, times and the start lights. Knows the car only by where it is.
const LIGHT = 0.85; // seconds per red light

export class Race {
  phase = 'menu'; // menu, lights, racing, done
  constructor(track, laps = 3) { this.track = track; this.laps = laps; this.events = []; this.rewind(); }

  rewind() {
    Object.assign(this, { clock: 0, lap: 1, lapStart: 0, times: [], mark: -6, best: -6, off: 0, lost: 0, wrong: 0, lit: 0 });
  }
  setLaps(n) { if (this.phase === 'menu' || this.phase === 'done') this.laps = Math.min(20, Math.max(1, n)); }
  start() { this.rewind(); this.phase = 'lights'; }
  toMenu() { this.rewind(); this.phase = 'menu'; }

  /** Where to put the car: the grid, or the last spot it reached on the road. */
  spot() { const p = this.track.get(this.mark); return { x: p.x, z: p.z, heading: p.heading }; }

  step(car, dt) {
    if (this.phase === 'lights') {
      this.clock += dt;
      const lit = Math.min(3, Math.floor(this.clock / LIGHT) + 1);
      if (lit > this.lit) { this.lit = lit; this.events.push({ type: 'light', n: lit }); }
      if (this.clock >= LIGHT * 3.4) { this.phase = 'racing'; this.clock = 0; this.events.push({ type: 'go' }); }
      return;
    }
    if (this.phase !== 'racing') return;
    this.clock += dt;

    // Progress only moves along the road from where it was, so cutting across the desk earns nothing.
    const { i, off } = this.track.near(car.x, car.z, this.mark);
    this.off = off;
    const p = this.track.get(i), onRoad = off < this.track.half + 5;
    if (onRoad) { this.mark = i; this.best = Math.max(this.best, i); this.lost = 0; } else this.lost += dt;
    const along = car.vx * p.tx + car.vz * p.tz;
    this.wrong = onRoad && along < -6 ? this.wrong + dt : 0;

    if (this.best >= this.lap * this.track.count) {
      const time = this.clock - this.lapStart;
      this.times.push(time);
      this.lapStart = this.clock;
      const last = this.lap === this.laps;
      this.events.push({ type: last ? 'finish' : 'lap', time, fastest: time <= Math.min(...this.times), left: this.laps - this.lap });
      if (last) this.phase = 'done'; else this.lap++;
    }
  }
}
export const clockText = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
