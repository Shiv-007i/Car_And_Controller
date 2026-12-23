// The car's driving model. Plain numbers and no graphics, so it can be tested on its own.
// Heading 0 faces +z, forward is (sin h, cos h), and turning right lowers the heading.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ease = (rate, dt) => 1 - Math.exp(-rate * dt); // frame-rate independent smoothing

export const TUNE = {
  topSpeed: 46, accel: 38, nitroSpeed: 70, nitroAccel: 95, nitroTime: 1.5,
  reverseSpeed: 16, brake: 78, coast: 9,
  turn: 2.7, turnAtTop: 1.55, // radians per second at full lock, slow and fast
  grip: 9.5, driftGrip: 3.5, driftMin: 15,
  gravity: 62, launch: 1.8, // launch: ramps throw a little harder than real ones
  step: 0.9, // step: the highest edge the wheels climb without a ramp
  radius: 1.25, wheelbase: 2.7,
};
export const NITRO_CELLS = 3;

export class Car {
  constructor(spawn) { this.spawn = spawn; this.reset(); this.nitro = NITRO_CELLS; }

  reset() {
    Object.assign(this, {
      x: this.spawn.x, y: (this.spawn.y ?? 0) + 7, z: this.spawn.z, heading: this.spawn.heading,
      vx: 0, vy: 0, vz: 0, yaw: 0, steer: 0, pitch: 0, roll: 0, speed: 0, side: 0,
      grounded: false, climb: 0, airTime: 0, drift: 0, charge: 0, boost: 0, fallen: 0, events: [],
    });
  }

  /** input: { steer -1..1, gas, brake, drift }. Nitro is a one-off call to fireNitro(). */
  step(input, world, dt) {
    const T = TUNE;
    this.steer += (input.steer - this.steer) * ease(26, dt);
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    let fwd = this.vx * fx + this.vz * fz;
    let side = this.vx * -fz + this.vz * fx; // + = sliding to the car's right
    const pedals = input.gas && input.brake;

    if (this.grounded) {
      const wants = input.drift || pedals;
      if (!this.drift && wants && Math.abs(this.steer) > 0.2 && fwd > T.driftMin) {
        this.drift = Math.sign(this.steer);
        this.charge = 0;
        this.emit('drift');
      } else if (this.drift && (!wants || fwd < T.driftMin * 0.6)) this.#endDrift();

      if (input.brake && !input.gas) this.boost = 0; // braking always wins, also when a phone drops out mid-nitro
      const boosting = this.boost > 0;
      const top = boosting ? T.nitroSpeed : T.topSpeed;
      const braking = input.brake && !input.gas;
      if (boosting) fwd += T.nitroAccel * dt * clamp((top - fwd) / 12, 0, 1);
      else if (braking && fwd > 0.5) fwd = Math.max(0, fwd - T.brake * dt);
      else if (braking) fwd = Math.max(-T.reverseSpeed, fwd - T.accel * 0.7 * dt);
      else if (input.gas) fwd += (fwd < 0 ? T.brake : T.accel * clamp(1.25 * (1 - fwd / top), 0, 1)) * dt;
      else fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), T.coast * dt);
      if (fwd > top) fwd += (top - fwd) * ease(1.6, dt); // nitro fades out instead of snapping off
      if (this.drift && !boosting) fwd += (Math.min(fwd, T.topSpeed * 0.9) - fwd) * ease(1.5, dt);

      const scrub = side * ease(this.drift ? T.driftGrip : T.grip, dt);
      side -= scrub;
      if (this.drift && input.gas) fwd += Math.abs(scrub) * 0.75; // tyres turn the slide back into speed

      // Turning needs movement; full strength from about walking pace.
      const rolling = clamp(fwd / 11, -1, 1);
      const lock = T.turn + (T.turnAtTop - T.turn) * clamp(Math.abs(fwd) / T.topSpeed, 0, 1);
      const turn = this.drift ? (this.drift * 1.25 + this.steer * 1.25) * 1.12 : this.steer * lock * rolling;
      this.yaw += (-turn - this.yaw) * ease(this.drift ? 7 : 13, dt);
      if (this.drift) this.charge = Math.min(1, this.charge + dt * (0.35 + Math.abs(side) * 0.022));
    } else {
      this.yaw += (-this.steer * 1.1 - this.yaw) * ease(3, dt); // a little say in the air
      if (this.drift && this.airTime > 0.3) this.#endDrift(); // a hop does not break a slide
    }
    this.boost = Math.max(0, this.boost - dt);

    this.vx = fx * fwd - fz * side;
    this.vz = fz * fwd + fx * side;
    this.heading += this.yaw * dt;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.#hitWalls(world);
    this.#ride(world, dt);

    this.speed = this.vx * Math.sin(this.heading) + this.vz * Math.cos(this.heading);
    this.side = this.vx * -Math.cos(this.heading) + this.vz * Math.sin(this.heading);
    if (this.y < -12) { this.fallen += dt; if (this.fallen > 0.7) { this.reset(); this.emit('respawn'); } }
  }

  fireNitro() {
    if (this.nitro < 1 || this.boost > 0.3) return false;
    this.nitro -= 1;
    this.boost = TUNE.nitroTime;
    this.emit('nitro');
    return true;
  }

  emit(type, power = 1) { this.events.push({ type, power }); }

  #endDrift() {
    if (this.charge > 0.35) {
      this.nitro = Math.min(NITRO_CELLS, this.nitro + this.charge);
      this.boost = Math.max(this.boost, this.charge * 0.55);
      this.emit('driftBoost', this.charge);
    }
    this.drift = 0;
    this.charge = 0;
  }

  // Two circles, nose and tail, pushed out of anything too tall to drive onto.
  #hitWalls(world) {
    for (const end of [TUNE.wheelbase / 2, -TUNE.wheelbase / 2]) {
      const px = this.x + Math.sin(this.heading) * end, pz = this.z + Math.cos(this.heading) * end;
      for (const hit of world.walls(px, pz, TUNE.radius, this.y + TUNE.step, this.y + 1.6)) {
        this.x += hit.nx * hit.depth;
        this.z += hit.nz * hit.depth;
        const into = this.vx * hit.nx + this.vz * hit.nz;
        if (into >= 0) continue;
        const bounce = into < -8 ? 1.35 : 1; // glance off when hit hard, slide along when touched
        this.vx -= hit.nx * into * bounce;
        this.vz -= hit.nz * into * bounce;
        this.heading += (hit.nx * Math.cos(this.heading) - hit.nz * Math.sin(this.heading)) * Math.sign(end) * Math.min(0.12, -into * 0.004);
        if (into < -6) this.emit('hit', Math.min(1, -into / 40));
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
    const hug = this.climb > 0 ? 0.35 : 0.75; // roll off low edges like paper, but leave the lip of a ramp
    if (was && this.y - ground > hug) this.vy = this.climb * TUNE.launch; // left the lip
    else if (was) this.vy = 0;
    if (!was || this.vy > 0 || this.y - ground > hug) {
      this.vy -= TUNE.gravity * dt;
      this.y += this.vy * dt;
    }
    if (this.y <= ground || (was && this.y - ground <= hug)) {
      if (!was && this.vy < -14) this.emit('land', Math.min(1, -this.vy / 45));
      // A slope lifts the car and carries into a jump; a small edge steeper than 45 degrees does not.
      const rise = was ? ground - this.y : 0;
      this.climb = rise > 0 && rise <= Math.hypot(this.vx, this.vz) * dt ? rise / dt : 0;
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
