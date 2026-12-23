// Someone else's car. News of it is always a little old, so we work out where it is by now,
// and slide any mistake away instead of jumping.
const LONGEST = 0.45; // seconds we dare to look ahead
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Rival {
  shown = null; news = null; events = [];
  #off = { x: 0, y: 0, z: 0, h: 0 };
  constructor({ id, name, car }) { Object.assign(this, { id, name, car }); }

  hear(news) {
    if (this.news && news.time <= this.news.time) return; // late or repeated
    const before = this.shown;
    this.news = news;
    if (!before) return;
    const now = this.#guess(before.clock), far = Math.hypot(before.x - now.x, before.z - now.z);
    // A car put back at the start really does jump.
    this.#off = far > 14 ? { x: 0, y: 0, z: 0, h: 0 } : { x: before.x - now.x, y: before.y - now.y, z: before.z - now.z, h: wrap(before.heading - now.heading) };
  }

  #guess(clock) {
    const n = this.news, t = Math.max(0, Math.min(LONGEST, (clock - n.time) / 1000)), turn = n.yaw * t * 0.5, c = Math.cos(turn), s = Math.sin(turn);
    return { x: n.x + (n.vx * c + n.vz * s) * t, y: n.y, z: n.z + (n.vz * c - n.vx * s) * t, heading: n.heading + n.yaw * t };
  }

  /** clock: the server's time in ms. solids: to keep the wheels on the ground. */
  update(clock, dt, solids) {
    const n = this.news;
    if (!n) return null;
    const p = this.#guess(clock), o = this.#off, fade = Math.exp(-9 * dt), ground = solids && n.grounded ? solids.height(p.x, p.z, n.y + 2) : null;
    if (ground !== null && ground > n.y - 3) p.y = ground;
    for (const k in o) o[k] *= fade;
    const last = this.shown;
    this.quiet = clock - n.time > 2500; // gone, or a very bad line
    this.shown = {
      clock, x: p.x + o.x, y: p.y + o.y, z: p.z + o.z, heading: p.heading + o.h, vx: this.quiet ? 0 : n.vx, vz: this.quiet ? 0 : n.vz, yaw: n.yaw, slip: n.slip, steer: n.steer, sliding: n.sliding, grounded: n.grounded, boost: n.boost, braking: n.braking,
      speed: n.vx * Math.sin(n.heading) + n.vz * Math.cos(n.heading), side: -n.vx * Math.cos(n.heading) + n.vz * Math.sin(n.heading), lap: n.lap, mark: n.mark, pitch: last?.pitch ?? 0, roll: last?.roll ?? 0,
      lateral: -n.yaw * Math.hypot(n.vx, n.vz), forward: 0,
    };
    if (solids) this.#lean(this.shown, solids, dt);
    return this.shown;
  }
  #lean(m, solids, dt) {
    const s = Math.sin(m.heading), c = Math.cos(m.heading), k = 1 - Math.exp(-14 * dt), at = (f, r) => solids.height(m.x + s * f - c * r, m.z + c * f + s * r, m.y + 1.4);
    const ok = (d) => (Math.abs(d) > 2.4 || !m.grounded ? 0 : d);
    m.pitch += (-Math.atan2(ok(at(1.35, 0) - at(-1.35, 0)), 2.7) - m.pitch) * k;
    m.roll += (Math.atan2(ok(at(0, -0.9) - at(0, 0.9)), 1.8) - m.roll) * k;
  }
}
