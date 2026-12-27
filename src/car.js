// The car's driving model. Plain numbers and no graphics, so it can be tested on its own.
// Heading 0 faces +z, forward is (sin h, cos h), and turning right lowers the heading.
//
// Two ways of moving. Gripping: the car goes where it points. Sliding: the nose points further into the
// turn than the car travels. That difference is the slip angle; steering and pedals steer it, and it
// swings on a spring, so the tail steps out, overshoots a touch and settles like a real one.
//
// There is no drift button. As in the Forza Horizon games the tail lets go when the car is upset in a turn:
// a tap on the brake with the gas down (weight moves off the rear), or full lock at speed (too much power).
// Gas and steering hold the slide, straightening or lifting ends it, and flicking the wheel hard the other
// way swings the car straight into the next one.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt); // frame-rate independent smoothing
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const TUNE = {
  topSpeed: 64, accel: 54, nitroSpeed: 92, nitroAccel: 130, nitroTime: 1.5,
  reverseSpeed: 16, brake: 112, coast: 12, offRoad: 0.55,
  turn: 2.7, turnAtTop: 1.45, grip: 9.5, // turn: radians per second at full lock, slow and fast
  slideFrom: 20, overAt: 0.9, overFor: 0.3, overFrom: 0.6, // over: how much lock, for how long, and from what share of top speed the power breaks the tail loose
  slipOut: 0.1, slipMid: 0.42, slipIn: 0.72, slipHeld: 0.1, // slip angles in radians: steering out, neutral, in; plus holding the pedal
  curveOut: 0.15, curveMid: 0.95, curveIn: 1.72, // how fast the path bends, for the same three
  swing: 46, settle: 10, scrub: 0.3, // swing and settle: the tail's spring and damper
  gravity: 62, launch: 1.8, // launch: ramps throw a little harder than real ones
  step: 1.4, // the highest edge the wheels climb without a ramp
  radius: 1.25, wheelbase: 2.7,
};
export const NITRO_CELLS = 3;
const PUSH = 0.4;

export class Car {
  constructor(spawn, { grip = 1 } = {}) { this.nitro = NITRO_CELLS; this.hold = grip; this.pull = 1; this.reset(spawn); } // pull: a little more than 1 in someone's slipstream

  /** Drop the car in at a spot. */
  reset(spawn = this.spawn, drop = 5) {
    this.spawn = spawn;
    Object.assign(this, {
      x: spawn.x, y: (spawn.y ?? 0) + drop, z: spawn.z, heading: spawn.heading,
      vx: 0, vy: 0, vz: 0, yaw: 0, steer: 0, pitch: 0, roll: 0, speed: 0, side: 0, lateral: 0, forward: 0,
      grounded: false, climb: 0, climbed: 0, airTime: 0, boost: 0, fallen: 0, onRoad: true, events: [],
      drift: 0, full: 0, slip: 0, slipRate: 0, curve: 0, sliding: false, charge: 0, driftTime: 0, loose: 0, idle: 0,
      dizzy: 0, sticky: 0, slick: 0, // seconds left of: spinning round, jam on the wheels, a wet floor
    });
  }

  /** input: { steer -1..1, gas, brake, drift, wheel }. drift: a handbrake, for keyboards. wheel: the player's own steering, before any help. Nitro is a one-off call to fireNitro(). */
  step(input, world, dt) {
    const T = TUNE;
    for (const k of ['dizzy', 'sticky', 'slick']) this[k] = Math.max(0, this[k] - dt);
    if (this.dizzy > 0) { input = { steer: 0 }; const k = 1 - ease(1.5, dt); this.vx *= k; this.vz *= k; }
    this.steer += (input.steer - this.steer) * ease(26, dt);
    if (input.brake && !input.gas) this.boost = 0; // braking always wins, also when a phone drops out mid-nitro
    const before = { vx: this.vx, vz: this.vz };
    if (this.grounded) {
      const pulled = input.drift || (input.gas && input.brake), wheel = input.wheel ?? input.steer;
      this.full = input.gas && Math.abs(wheel) > T.overAt && this.speed > T.topSpeed * T.overFrom ? this.full + dt : 0;
      if (!this.drift && (pulled || this.full > T.overFor) && Math.abs(this.steer) > 0.2 && this.speed > T.slideFrom) {
        this.drift = Math.sign(this.steer);
        if (!this.sliding) { this.slip = this.#slipNow(); this.slipRate = this.drift * 1.6; this.curve = -this.yaw; } // the rear lets go
        Object.assign(this, { sliding: true, charge: 0, driftTime: 0, loose: 0 });
        this.emit('drift');
      }
      if (this.sliding) this.#slide(input, pulled, wheel, dt); else this.#grip(input, dt);
    } else {
      this.yaw += (-this.steer * 1.1 - this.yaw) * ease(3, dt); // a little say in the air
      this.heading += this.yaw * dt;
      if (this.airTime > 0.3) { this.#endDrift(); this.sliding = false; this.slip = this.slipRate = 0; } // a hop does not break a slide
    }
    this.boost = Math.max(0, this.boost - dt);

    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    // What the passengers would feel, for the suspension.
    const ax = (this.vx - before.vx) / dt, az = (this.vz - before.vz) / dt;
    this.lateral += (-ax * c + az * s - this.lateral) * ease(22, dt);
    this.forward += (ax * s + az * c - this.forward) * ease(22, dt);
    this.#hitWalls(world);
    this.#ride(world, dt);
    this.speed = this.vx * Math.sin(this.heading) + this.vz * Math.cos(this.heading);
    this.side = this.vx * -Math.cos(this.heading) + this.vz * Math.sin(this.heading);
    if (this.y < -12) { this.fallen += dt; if (this.fallen > 0.6) this.emit('fell'); }
  }

  #top() { return this.boost > 0 ? TUNE.nitroSpeed : TUNE.topSpeed * this.pull * (this.onRoad ? 1 : TUNE.offRoad) * (this.sticky > 0 ? 0.5 : 1); }

  #grip(input, dt) {
    const T = TUNE, fx = Math.sin(this.heading), fz = Math.cos(this.heading), top = this.#top();
    let fwd = this.vx * fx + this.vz * fz;
    let side = this.vx * -fz + this.vz * fx; // + = sliding to the car's right
    const braking = input.brake && !input.gas;
    if (this.boost > 0) fwd += T.nitroAccel * dt * clamp((top - fwd) / 12, 0, 1);
    else if (braking && fwd > 0.5) fwd = Math.max(0, fwd - T.brake * dt);
    else if (braking) fwd = Math.max(-T.reverseSpeed, fwd - T.accel * 0.7 * dt);
    else if (input.gas) fwd += (fwd < 0 ? T.brake : T.accel * clamp(1.25 * (1 - fwd / top), 0, 1)) * dt;
    else fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), T.coast * dt);
    if (fwd > top) fwd += (top - fwd) * ease(1.6, dt); // nitro fades out instead of snapping off
    side *= 1 - ease(T.grip * this.hold * (this.slick > 0 ? 0.14 : 1), dt);
    // Turning needs movement; full strength from about walking pace.
    const lock = mix(T.turn, T.turnAtTop, clamp(Math.abs(fwd) / T.topSpeed, 0, 1));
    this.yaw += (-this.steer * lock * clamp(fwd / 11, -1, 1) - this.yaw) * ease(13, dt);
    this.vx = fx * fwd - fz * side;
    this.vz = fz * fwd + fx * side;
    this.heading += this.yaw * dt;
  }

  /** Nose angle minus travel angle, + = nose turned to the right of the way the car is going. */
  #slipNow() { return wrap(Math.atan2(this.vx, this.vz) - this.heading); }

  #slide(input, pulled, wheel, dt) {
    const T = TUNE;
    let course = Math.atan2(this.vx, this.vz), v = Math.hypot(this.vx, this.vz);
    if (v < 0.5) { this.#endDrift(true); this.sliding = false; this.slip = this.slipRate = 0; return this.#grip(input, dt); } // a car that stands has no course to slide along, and must be able to back out
    this.slip = this.#slipNow(); // walls may have changed it
    const into = this.steer * this.drift; // + = steering into the drift, - = countersteering
    let want = 0, curve;
    if (this.drift) {
      const pick = (out, mid, inn) => (into > 0 ? mix(mid, inn, into) : mix(mid, out, -into));
      want = this.drift * (pick(T.slipOut, T.slipMid, T.slipIn) + (pulled ? T.slipHeld : 0));
      curve = this.drift * pick(T.curveOut, T.curveMid, T.curveIn) * Math.sqrt(T.topSpeed * 0.83 / Math.max(20, v));
      this.driftTime += dt;
      this.charge = Math.min(1, this.charge + dt * (into > 0.5 ? 0.55 : 0.32) * clamp(Math.abs(this.slip) / 0.35, 0, 1));
      // The wheel thrown hard the other way swings the tail across into a new drift. Just straightening up ends it.
      const flick = wheel * this.drift < (pulled ? -0.6 : -0.8);
      this.loose = flick || (!pulled && into < 0.12) ? this.loose + dt : 0;
      if (flick && this.loose > 0.13) { this.drift = -this.drift; this.loose = 0; this.emit('flick'); } else if (this.loose > 0.24) this.#endDrift();
      if (!input.gas && !input.drift) { this.idle += dt; if (this.idle > 0.25) this.#endDrift(); } else this.idle = 0;
      if (v < T.slideFrom * 0.55) this.#endDrift();
    } else {
      curve = this.steer * mix(T.turn, T.turnAtTop, clamp(v / T.topSpeed, 0, 1)) * 0.85;
      if (Math.abs(this.slip) < 0.05 && Math.abs(this.slipRate) < 0.8) this.sliding = false; // tyres bite again
    }
    this.slipRate += ((want - this.slip) * T.swing - this.slipRate * T.settle) * dt;
    this.slip += this.slipRate * dt;

    const top = this.#top() * (1 - T.scrub * Math.min(1, Math.abs(this.slip) / T.slipIn)); // sideways tyres cost speed
    if (this.boost > 0) v += T.nitroAccel * dt * clamp((T.nitroSpeed - v) / 12, 0, 1);
    else if (input.brake && !input.gas) v = Math.max(0, v - T.brake * 0.7 * dt);
    else if (!input.gas) v = Math.max(0, v - T.coast * 1.6 * dt);
    else if (v > top) v += (top - v) * ease(1.3, dt);
    else v += T.accel * clamp(1.25 * (1 - v / top), 0, 1) * dt;

    this.curve += (curve - this.curve) * ease(12, dt); // the path bends smoothly, whatever the wheel does
    course -= this.curve * dt;
    const heading = course - this.slip;
    this.yaw = wrap(heading - this.heading) / dt;
    this.heading += this.yaw * dt;
    this.vx = Math.sin(course) * v;
    this.vz = Math.cos(course) * v;
  }

  fireNitro() {
    if (this.nitro < 1 || this.boost > 0.3) return false;
    this.nitro -= 1;
    this.boost = TUNE.nitroTime;
    this.emit('nitro');
    return true;
  }

  /** Driven over a boost pad. */
  pushOn() {
    if (this.boost < 0.75) this.emit('pad');
    this.boost = Math.max(this.boost, 0.9);
  }

  /** Knocked round by something. push: [x, z] speed it gives the car. */
  spinOut(seconds, push) {
    this.#endDrift(true);
    Object.assign(this, { dizzy: seconds, sliding: false, slip: 0, slipRate: 0, boost: 0, vx: this.vx * 0.55 + (push?.[0] ?? 0), vz: this.vz * 0.55 + (push?.[1] ?? 0) });
  }
  /** The spring: over anything. */
  hop() {
    if (!this.grounded) return false;
    this.#endDrift(true);
    Object.assign(this, { grounded: false, vy: 27, y: this.y + 0.3, airTime: 0.31, sliding: false, slip: 0, slipRate: 0, boost: Math.max(this.boost, 0.5) });
    return true;
  }
  fizz(seconds) { this.boost = Math.max(this.boost, seconds); }

  emit(type, power = 1) { this.events.push({ type, power }); }

  /** lost: without the reward. */
  #endDrift(lost = false) {
    if (!this.drift) return;
    if (this.charge > 0.35 && !lost) {
      this.nitro = Math.min(NITRO_CELLS, this.nitro + this.charge);
      this.boost = Math.max(this.boost, this.charge ** 1.5 * 0.9); // patience pays: a full charge pushes four times as long as a third of one
      this.emit('driftBoost', this.charge);
    }
    Object.assign(this, { drift: 0, charge: 0, loose: 0, idle: 0 });
  }

  // Two circles, nose and tail, pushed out of anything too tall to drive onto.
  #hitWalls(world) {
    for (const end of [TUNE.wheelbase / 2, -TUNE.wheelbase / 2]) {
      const px = this.x + Math.sin(this.heading) * end, pz = this.z + Math.cos(this.heading) * end;
      const hits = [...world.walls(px, pz, TUNE.radius, this.y + TUNE.step, this.y + 1.6)], deepest = hits.reduce((a, b) => (b.solid.tag === 'rail' && !(a?.depth > b.depth) ? b : a), null);
      for (const hit of hits) {
        if (hit.solid.tag === 'rail' && hit !== deepest) continue; // rails overlap at their joints: two of them never push twice
        const push = Math.min(hit.depth, PUSH); // out of the wall within a few steps, never thrown across the road in one
        this.x += hit.nx * push;
        this.z += hit.nz * push;
        const into = this.vx * hit.nx + this.vz * hit.nz;
        if (into >= 0) continue;
        const rail = hit.solid.tag === 'rail'; // guardrails guide the car round instead of throwing it back
        const bounce = into < -8 && !rail ? 1.35 : 1; // glance off when hit hard, slide along when touched
        this.vx -= hit.nx * into * bounce;
        this.vz -= hit.nz * into * bounce;
        const across = hit.nx * Math.cos(this.heading) - hit.nz * Math.sin(this.heading); // 0 is straight into the wall, 1 or -1 is along it
        this.heading += across * Math.sign(end) * Math.min(0.12, Math.max(0.01, -into * 0.004));
        if (end > 0) this.heading += (Math.abs(this.steer) > 0.3 ? -Math.sign(this.steer) : Math.sign(across) || 1) * (1 - Math.abs(across)) * 0.03; // nose first: swing round, the way the player steers, so nobody stays stuck
        if (into < -6) this.emit('hit', Math.min(1, -into / 40));
        if (into < -14 && !rail) { this.#endDrift(); this.sliding = false; this.slip = this.slipRate = 0; }
      }
    }
  }

  #ride(world, dt) {
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    const reach = this.y + TUNE.step;
    const at = (f, r) => world.height(this.x + s * f - c * r, this.z + c * f + s * r, reach);
    const front = at(1.35, 0), back = at(-1.35, 0), left = at(0, -0.9), right = at(0, 0.9);
    const ground = world.height(this.x, this.z, reach);
    const was = this.grounded;
    const hug = this.climb > 0 ? 0.35 : 0.95; // roll off low edges, but leave the lip of a ramp
    if (was && this.y - ground > hug) this.vy = this.climb * TUNE.launch; // left the lip
    else if (was) this.vy = 0;
    if (!was || this.y - ground > hug) {
      this.vy -= TUNE.gravity * dt;
      this.y += this.vy * dt;
    }
    if (this.y <= ground || (was && this.y - ground <= hug)) {
      if (!was && this.vy < -14) this.emit('land', Math.min(1, -this.vy / 45));
      // A slope lifts the car and carries into a jump; a small edge steeper than 45 degrees does not.
      const rise = was ? ground - this.y : 0;
      const climb = rise > 0 && rise <= Math.hypot(this.vx, this.vz) * dt * 1.05 ? rise / dt : 0;
      this.climb = Math.min(climb, this.climbed); // a ramp lifts for many steps, a seam in the road for one: that is no ramp
      this.climbed = climb;
      this.y = ground;
      this.vy = 0;
      this.grounded = true;
      this.airTime = 0;
      const slopeOk = (d) => (Math.abs(d) > 2.4 ? 0 : d);
      this.pitch += (-Math.atan2(slopeOk(front - back), 2.7) - this.pitch) * ease(18, dt);
      this.roll += (Math.atan2(slopeOk(left - right), 1.8) - this.roll) * ease(18, dt);
    } else {
      this.grounded = false;
      this.airTime += dt;
      this.pitch += (clamp(-this.vy * 0.012, -0.3, 0.4) - this.pitch) * ease(2.5, dt);
      this.roll *= 1 - ease(2, dt);
    }
  }
}
