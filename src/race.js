// Laps, times and the start lights. Knows the car only by where it is.
const LIGHT = 0.85; // seconds per red light
const GRID = -6; // track samples behind the line
const SKIP = 27; // samples (about 40 units). Rejoining further on than this means a piece was missed; less is just running wide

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
  restartLap() { Object.assign(this, { mark: this.behind, was: this.behind, far: 0, missed: false, leftAt: this.behind, off: 0, lost: 0, lapStart: this.clock }); }
  grid() {
    const p = this.track.get(this.behind), side = this.place % 2 ? -1 : 1, r = this.alone ? 0 : side * this.track.half * 0.42;
    return { x: p.x + p.tz * r, y: this.track.surface(p, r), z: p.z - p.tx * r, heading: p.heading };
  }
  /** How far round the whole race, for the order. */
  get progress() { return (this.lap - 1) * this.track.count + this.mark; }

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
    const { track } = this, edge = track.half + 3;
    const level = car.grounded ? car.y : undefined;
    let { i, off } = track.near(car.x, car.z, this.mark, 12, 26, level);
    if (off > edge) { // not near where it was: has it come back to the road somewhere else?
      const half = Math.floor(track.count / 2), any = track.near(car.x, car.z, this.mark, half, half, level);
      if (any.off <= track.half) ({ i, off } = any);
    }
    this.off = off;
    if (off > edge) { this.lost += dt; this.wrong = 0; return; }
    if (i - this.mark > SKIP && !this.missed && this.phase === 'racing') { this.missed = true; this.leftAt = this.mark; this.events.push({ type: 'skipped' }); }
    else if (this.missed && i <= this.leftAt + SKIP) this.missed = false; // went back for the missing piece
    this.mark = i;
    this.lost = 0;
    this.far = Math.max(this.far, Math.abs(i));
    const p = track.get(i), along = car.vx * p.tx + car.vz * p.tz;
    this.wrong = along < -6 ? this.wrong + dt : 0;
    if (car.grounded && off < 4 && track.pads.some((pad) => Math.abs(((i % track.count) + track.count) % track.count - pad) < 3)) car.pushOn();
    const line = i >= track.count || (i >= 0 && this.was < 0);
    this.was = i;
    if (line && along > 0) this.#cross(i);
  }

  #cross(i) {
    const { track } = this, whole = i >= track.count && !this.missed;
    if (this.phase === 'done') { this.mark = this.was = i % track.count; return; }
    if (!whole && this.far < 60) return; // only just setting off
    const time = this.clock - this.lapStart, past = i % track.count;
    Object.assign(this, { mark: past, was: past, far: 0, missed: false, lapStart: this.clock });
    if (!whole) { this.events.push({ type: 'missed' }); return; }
    this.times.push(time);
    const last = this.lap === this.laps;
    this.events.push({ type: last ? 'finish' : 'lap', time, left: this.laps - this.lap });
    if (last) this.phase = 'done'; else this.lap++;
  }
}
export const clockText = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
