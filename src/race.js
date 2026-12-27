// Laps, times and the start lights. Knows the car only by where it is.
const LIGHT = 0.85; // seconds per red light
const GRID = -6; // track samples behind the line
const SKIP = 27; // samples (about 40 units). Rejoining further on than this means a piece was missed; less is just running wide
const WIDE = 2.5; // units beside the road that still count as on it
const BACK = 10; // samples (about 15 units) behind the spot where a car left the road: there it is put back
const FAR = 22, LOST = 3, STUCK = 1.5; // too far from the road, off it for too long (seconds), or standing still beside it (seconds)

export class Race {
  alone = true; // one car starts in the middle of the road
  phase = 'menu'; // menu, lights, racing, done
  /** place: 0 is the front of the grid. */
  constructor(track, laps = 3, place = 0) { this.track = track; this.place = place; this.behind = GRID - Math.floor(place / 2) * 5 - (place % 2) * 2; this.laps = laps; this.events = []; this.rewind(); }

  rewind() { Object.assign(this, { clock: 0, lap: 1, times: [], wrong: 0, lit: 0 }); this.restartLap(); }
  setLaps(n) { if (this.phase === 'menu' || this.phase === 'done') this.laps = Math.min(20, Math.max(1, n)); }
  start() { this.rewind(); this.phase = 'lights'; }
  toMenu() { this.rewind(); this.phase = 'menu'; }

  /** Back to the grid with the same lap number. The race clock keeps running, the lap clock starts again. */
  restartLap() { Object.assign(this, { mark: this.behind, off: 0, lost: 0, still: 0, lapStart: this.clock }); }
  /** Join a race that is already on: after a reload, a lost line or a slow start. clock: seconds since green. */
  resume(clock, lap = 1, mark = this.behind) { Object.assign(this, { phase: 'racing', clock, lap, mark, lapStart: lap === 1 && mark <= 0 ? 0 : clock, off: 0, lost: 0, still: 0 }); }
  /** Where to put back a car that cannot return by itself: on the road, a little before the spot where it left. The lap goes on. solids: because a ramp or a book may lie on the road there. */
  rescue(solids) {
    if (this.phase !== 'racing' && this.phase !== 'done') return this.grid();
    this.mark -= BACK;
    this.off = this.lost = this.still = this.wrong = 0;
    const p = this.track.get(this.mark);
    const y = this.track.surface(p);
    return { x: p.x, y: Math.max(y, solids.height(p.x, p.z, y + 9)), z: p.z, heading: p.heading };
  }
  grid() {
    const p = this.track.get(this.behind), side = this.place % 2 ? -1 : 1, r = this.alone ? 0 : side * this.track.half * 0.42;
    return { x: p.x + p.tz * r, y: this.track.surface(p, r), z: p.z - p.tx * r, heading: p.heading };
  }
  /** How far round the whole race, for the order. */
  get progress() { return (this.phase === 'done' ? this.laps : this.lap - 1) * this.track.count + this.mark; } // a car that is home has driven all its laps

  step(car, dt) {
    if (this.phase === 'lights') {
      this.clock += dt;
      const lit = Math.min(3, Math.floor(this.clock / LIGHT) + 1);
      if (lit > this.lit) { this.lit = lit; this.events.push({ type: 'light', n: lit }); }
      if (this.clock >= LIGHT * 3.4) { this.phase = 'racing'; this.clock = this.lapStart = 0; this.events.push({ type: 'go' }); }
      return;
    }
    if (this.phase === 'racing') this.clock += dt; else if (this.phase !== 'done') return; // after the finish the car drives on, but nothing counts any more

    // `mark` is how far round this lap the car is. It follows the car along the road and stands still off it.
    const { track } = this, edge = track.half + WIDE;
    const level = car.grounded ? car.y : undefined;
    let { i, off } = track.near(car.x, car.z, this.mark, 12, 26, level);
    if (off > edge && car.grounded !== false) { // not near where it was: has it come back to the road somewhere else?
      const half = Math.floor(track.count / 2), any = track.near(car.x, car.z, this.mark, half, half, level);
      if (any.off <= track.half) ({ i, off } = any);
    }
    this.off = off;
    if (off > edge) {
      this.lost += dt; this.wrong = 0;
      this.still = Math.hypot(car.vx, car.vz) < 4 ? this.still + dt : 0;
      if (off > track.half + FAR || this.lost > LOST || this.still > STUCK) this.events.push({ type: 'lost' });
      return;
    }
    if (Math.abs(i - this.mark) > SKIP) { // further on or further back, such as down from a bridge onto another part of the road
      this.events.push({ type: 'lost', cut: true }); return; }
    this.mark = i;
    this.lost = Math.max(0, this.lost - dt * 0.5); // forgotten slowly, or touching the road now and then would be a way to drive beside it
    this.still = 0;
    const p = track.get(i), along = car.vx * p.tx + car.vz * p.tz;
    this.wrong = along < -6 ? this.wrong + dt : 0;
    if (car.grounded && off < 4 && track.pads.some((pad) => Math.abs(((i % track.count) + track.count) % track.count - pad) < 3)) car.pushOn();
    if (i >= track.count && along > 0) this.#cross(i);
  }

  #cross(i) {
    const { track } = this;
    const time = this.clock - this.lapStart, past = i % track.count;
    this.mark = past;
    if (this.phase === 'done') return;
    this.lapStart = this.clock;
    this.times.push(time);
    const last = this.lap === this.laps;
    this.events.push({ type: last ? 'finish' : 'lap', time, left: this.laps - this.lap });
    if (last) this.phase = 'done'; else this.lap++;
  }
}
export const clockText = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
