// Points for sliding, the way the Horizon games do it: angle times speed, linked slides multiply,
// and nothing counts until the chain ends without a crash.
const LINK = 2.4; // seconds to start the next slide before the chain is banked
const NAMES = [[0, 'Drift'], [900, 'Great drift'], [2200, 'Awesome drift'], [4500, 'Ultimate drift']];
const WORTH = 350; // points a slide has to earn before the next one counts as a new link: wiggling earns nothing
export const MOST = 5;

export class DriftScore {
  total = 0; #left = 0; #was = 0; #from = 0;
  constructor() { this.#drop(); }
  #drop() { this.points = 0; this.links = 0; this.#left = 0; this.#from = -WORTH; }
  get times() { return Math.min(MOST, Math.max(1, this.links)); }
  get name() { return NAMES.findLast(([from]) => this.points >= from)[1]; }

  /** Call every step. Returns { points, times, name } at the moment a chain is banked. */
  step(car, dt) {
    if (car.drift) {
      if (car.drift !== this.#was && this.points - this.#from >= WORTH) { this.links++; this.#from = this.points; }
      this.points += Math.abs(car.slip) * Math.hypot(car.vx, car.vz) * 14 * dt;
      this.#left = LINK;
    } else if (this.#left > 0) this.#left -= dt;
    this.#was = car.drift;
    if (this.#left > 0 || !this.points) return null;
    const won = { points: Math.round(this.points / 10) * 10 * this.times, times: this.times, name: this.name };
    this.#drop();
    if (won.points < 100) return null;
    this.total += won.points;
    return won;
  }
  /** A hard hit: the chain is gone. Returns whether there was anything worth mentioning. */
  crash() { const had = this.points > 300; this.#drop(); return had; }
}
