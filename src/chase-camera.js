const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

export class ChaseCamera {
  /** screens: things that hide the car without being solid, as { x, z, fall }. */
  constructor(camera, solids, screens = []) {
    Object.assign(this, { camera, solids, screens, lift: 0, angle: null, y: 0, back: 11.5, shake: 0, fov: 56 });
  }
  kick(power) { this.shake = Math.min(1, this.shake + power); }

  /** For the front page: glide around the circuit. Returns the distance to focus on. */
  tour(track, t) {
    // Averaging a stretch of road rounds off the corners.
    const mid = (s, k) => { let sum = 0; for (let i = -6; i <= 6; i++) sum += track.get((s + i * 5) / track.gap)[k]; return sum / 13; };
    const s = t * 17;
    this.camera.position.set(mid(s, 'x'), 21, mid(s, 'z'));
    this.camera.lookAt(mid(s + 62, 'x'), 1, mid(s + 62, 'z'));
    this.camera.fov = this.fov = 52;
    this.camera.updateProjectionMatrix();
    this.angle = null;
    return 58;
  }

  update(car, dt) {
    // Follow where the car is going more than where it points, so drifts show the car's side.
    const moving = Math.hypot(car.vx, car.vz);
    let want = car.heading;
    if (moving > 6 && car.speed > 0) {
      const travel = Math.atan2(car.vx, car.vz);
      want += Math.atan2(Math.sin(travel - want), Math.cos(travel - want)) * 0.55;
    }
    this.angle ??= want;
    this.angle += Math.atan2(Math.sin(want - this.angle), Math.cos(want - this.angle)) * ease(5.5, dt);
    this.y += (Math.max(car.y, 0) - this.y) * ease(car.grounded ? 9 : 4, dt);
    const speed = Math.min(1.5, moving / 46), boost = car.boost > 0 ? 1 : 0;
    this.back += (11 + speed * 1.6 + boost * 1.6 - this.back) * ease(3, dt);
    this.fov += (54 + speed * 14 + boost * 9 - this.fov) * ease(4, dt);

    const a = this.angle, sx = Math.sin(a), cz = Math.cos(a);
    // Look over a row of dominoes instead of into it.
    const hidden = this.screens.some((d) => { const dx = car.x - d.x, dz = car.z - d.z, along = dx * sx + dz * cz; return d.fall < 0.6 && along > 0.5 && along < this.back + 1 && Math.abs(dx * cz - dz * sx) < 3; });
    this.lift += ((hidden ? 5.5 : 0) - this.lift) * ease(hidden ? 7 : 2.5, dt);
    let back = this.back;
    const up = 5.6 + this.lift + Math.max(0, 7 - (this.near ?? 11)) * 0.7; // squeezed in close: look down from higher
    for (let d = 3; d <= back; d += 0.8) { // come closer rather than look through a mug
      if (this.solids.height(car.x - sx * d, car.z - cz * d, 1e3) > this.y + 1.6 + (up - 1.6) * (d / back)) { back = Math.max(3.4, d - 1); break; }
    }
    this.near = this.near === undefined || back < this.near ? back : this.near + (back - this.near) * ease(3, dt);
    this.shake *= 1 - ease(7, dt);
    const j = this.shake ** 2 * 0.7 + (boost ? 0.035 : 0), n = () => (Math.random() - 0.5) * j;
    this.camera.position.set(car.x - sx * this.near + n(), this.y + up + n(), car.z - cz * this.near + n());
    this.camera.lookAt(car.x + sx * 5, this.y + 1.7, car.z + cz * 5);
    this.camera.rotateZ(car.yaw * 0.012 * speed);
    if (Math.abs(this.camera.fov - this.fov) > 0.02) { this.camera.fov = this.fov; this.camera.updateProjectionMatrix(); }
    return this.near;
  }
}
