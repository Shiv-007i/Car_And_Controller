import { OneEuro, shapeSteer } from '../kit/motion.js';
import { TUNE } from './car.js';

// A simple computer driver: looks ahead along the road, brakes for bends, drifts the tight ones.
export function drive(car, track, mark, { drifts = true, pace = 1, lane = 0 } = {}) {
  const v = Math.max(8, Math.hypot(car.vx, car.vz)), ahead = track.get(mark + Math.round((5 + v * 0.27) / track.gap));
  const aim = { x: ahead.x + ahead.tz * lane, z: ahead.z - ahead.tx * lane }; // lane: units left of the middle
  const travel = car.sliding && v > 10 ? Math.atan2(car.vx, car.vz) : car.heading;
  const turn = -Math.atan2(Math.sin(Math.atan2(aim.x - car.x, aim.z - car.z) - travel), Math.cos(Math.atan2(aim.x - car.x, aim.z - car.z) - travel));
  let bend = 0;
  for (let d = 0; d < v * 0.55; d += 3) bend = Math.max(bend, Math.abs(track.get(mark + d / track.gap).bend));
  const here = track.get(mark + 5 / track.gap).bend;
  const safe = Math.max(17, Math.min(TUNE.topSpeed, 1.5 / Math.max(bend, 0.001))) * pace;
  const drift = drifts && Math.abs(here) > 0.02 && v > 18 && turn * here > 0;
  const steer = car.drift ? Math.max(-0.7, Math.min(1, (turn * car.drift - 0.3) * 3)) * car.drift : Math.max(-1, Math.min(1, turn * Math.min(3, 130 / v))); // calmer hands at speed
  return { steer, gas: v < safe || drift, brake: v > safe + 5 && !drift && !car.drift, drift };
}

/** A person at the wheel of a phone: late to react, hands that move at a limited speed and tremble. */
export class Person {
  past = []; bank = 0; filter = new OneEuro(); input = { steer: 0 }; tick = 0;
  constructor({ reaction = 180, hand = 260, tremor = 1.2, random = Math.random, ...style } = {}) { Object.assign(this, { reaction, hand, tremor, random, style }); }
  step(car, track, mark) { // call 120 times a second
    const { x, z, vx, vz, heading, sliding, drift } = car;
    this.past.push({ x, z, vx, vz, heading, sliding, drift, mark });
    if (this.past.length > 80) this.past.shift();
    if (this.tick++ % 2) return this.input;
    const late = Math.round(this.reaction * 0.12), at = (n) => this.past[Math.max(0, this.past.length - 1 - n)];
    // People expect what comes next, but only roughly: they guess most of the time they lose.
    const s = at(late), t = this.reaction / 1000 * 0.8, turned = (s.heading - at(late + 1).heading) * 120 * t, c = Math.cos(turned), n = Math.sin(turned);
    const guess = { ...s, x: s.x + s.vx * t, z: s.z + s.vz * t, heading: s.heading + turned, vx: s.vx * c + s.vz * n, vz: s.vz * c - s.vx * n };
    const want = drive(guess, track, s.mark + Math.round(Math.hypot(s.vx, s.vz) * t / track.gap), this.style);
    const pull = Math.sign(want.steer) * Math.abs(want.steer) ** (1 / 1.35), aim = pull ? Math.sign(pull) * (2 + Math.abs(pull) * 32) : 0, reach = this.hand / 60;
    this.bank += Math.max(-reach, Math.min(reach, aim - this.bank));
    this.input = { steer: shapeSteer(this.filter.next(this.bank + (this.random() - 0.5) * this.tremor, this.tick / 0.12)), gas: want.gas, brake: want.brake || want.drift };
    return this.input;
  }
}

const NAMES = ['Zip', 'Tock', 'Cog', 'Pip', 'Rusty', 'Dot', 'Sprocket', 'Bolt', 'Widget', 'Ziggy', 'Tinker', 'Gizmo'];
/** A computer rival: a person with a character of its own. */
export class Bot extends Person {
  constructor(n, random = Math.random) {
    const skill = random();
    super({ reaction: 230 - skill * 110, hand: 200 + skill * 150, tremor: 1.6 - skill, pace: 0.94 + skill * 0.1, drifts: skill > 0.25, lane: 0, random });
    Object.assign(this, { skill, wander: random() * 9, speed: 0.93 + skill * 0.06 });
  }
  static name = (n) => NAMES[n % NAMES.length];
  /** Also says when to use nitro. */
  think(car, race) {
    const { track, mark } = race;
    this.wander += 1 / 120;
    this.style.lane = Math.sin(this.wander * 0.35) * track.half * 0.42;
    if (this.dodge) this.style.lane = this.dodge(car, race, this.style.lane);
    const input = this.step(car, track, mark);
    // Lost beside the road for a long time: a helping hand puts the toy back.
    if (race.phase !== 'racing' || Math.abs(mark - (this.passed ?? -99)) > 12) { this.passed = mark; this.waited = 0; } else if ((this.waited += 1 / 120) > 7 && race.clock > 9) { const p = track.get(mark); car.reset({ x: p.x, y: track.surface(p), z: p.z, heading: p.heading }, 5.5); this.waited = 0; }
    // Nose against something: back away, turning the other way, then try again.
    this.still = Math.hypot(car.vx, car.vz) < 4 && race.clock > 3 && car.grounded && !(car.dizzy > 0) ? (this.still ?? 0) + 1 / 120 : 0;
    if (this.still > 1) this.backing = 1.3;
    if (this.backing > 0) { this.backing -= 1 / 120; this.still = 0; return { steer: -Math.sign(input.steer || 1), gas: false, brake: true, nitro: false }; }
    let straight = true;
    for (let k = 0; k < 40; k += 8) if (Math.abs(track.get(mark + k).bend) > 0.008) straight = false;
    return { ...input, nitro: straight && car.nitro >= 1 && race.clock > 4 && this.random() < 0.004 };
  }
}
