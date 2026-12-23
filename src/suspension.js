// Four springs, one at each wheel. Weight moves to the outside of a turn and to the nose under braking,
// presses those springs down, and they swing back and settle. Exaggerated on purpose.
const SPRING = 165, DAMP = 6.4; // about two bounces a second, dying out after three
const LEAN = 0.0058, DIVE = 0.0026, TRAVEL = 0.34;
export const TREAD = 1.96, BASE = 2.7;
// Order: front left, front right, rear left, rear right.
const SIDE = [1, -1, 1, -1], END = [1, 1, -1, -1];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class Suspension {
  press = [0, 0, 0, 0]; // + = squeezed
  speed = [0, 0, 0, 0];

  /** lateral: acceleration to the car's right. forward: acceleration ahead. */
  step(lateral, forward, grounded, dt) {
    for (let left = dt; left > 0; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      for (let i = 0; i < 4; i++) {
        const load = grounded ? clamp(lateral * LEAN * SIDE[i] - forward * DIVE * END[i], -0.3, 0.3) : -0.26;
        this.speed[i] += ((load - this.press[i]) * SPRING - this.speed[i] * DAMP) * h;
        this.press[i] += this.speed[i] * h;
        if (Math.abs(this.press[i]) > TRAVEL) { this.press[i] = Math.sign(this.press[i]) * TRAVEL; this.speed[i] *= -0.3; } // bump stop
      }
    }
  }
  kick(power, only) { for (let i = 0; i < 4; i++) if (only === undefined || only === i) this.speed[i] += power; }
  get drop() { return this.press.reduce((a, b) => a + b) / 4; }
  /** + = left side down */
  get roll() { return Math.atan((this.press[0] + this.press[2] - this.press[1] - this.press[3]) / 2 / TREAD); }
  /** + = nose down */
  get pitch() { return Math.atan((this.press[0] + this.press[1] - this.press[2] - this.press[3]) / 2 / BASE); }
}
