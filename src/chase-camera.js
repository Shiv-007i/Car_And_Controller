import { TUNE } from './car.js';

const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

export class ChaseCamera {
  /** screens: things that hide the car without being solid, as { x, z, fall }. */
  constructor(camera, solids, screens = []) {
    Object.assign(this, { camera, solids, screens, lift: 0, angle: null, y: 0, back: 11.5, shake: 0, fov: 56 });
  }
  kick(power) { this.shake = Math.min(1, this.shake + power); }

  /** Start fresh behind the car. */
  reset() { this.angle = null; this.near = undefined; this.camera.clearViewOffset(); }

  /** In the menus: walk slowly round the car, which stands right of the words. Returns the distance to focus on. */
  show(car, t) {
    const a = car.heading + 0.75 + Math.sin(t * 0.13) * 0.9, d = 10.5, { innerWidth: w, innerHeight: h } = window;
    this.camera.position.set(car.x + Math.sin(a) * d, car.y + 3.4 + Math.sin(t * 0.21) * 0.7, car.z + Math.cos(a) * d);
    this.camera.lookAt(car.x, car.y + 1.1, car.z);
    this.camera.fov = this.fov = 40;
    this.camera.setViewOffset(w, h, w > 900 ? -w * 0.16 : 0, 0, w, h);
    this.angle = null; this.y = Math.max(car.y, 0);
    return d;
  }

  /** In the room: everybody on the grid, seen from the front. */
  crowd(car, t) {
    const a = car.heading + 0.32 + Math.sin(t * 0.11) * 0.38, d = 15.5, { innerWidth: w, innerHeight: h } = window, s = Math.sin(car.heading), c = Math.cos(car.heading);
    const x = car.x - s * 5, z = car.z - c * 5; // the middle of the first rows
    this.camera.position.set(x + Math.sin(a) * d, car.y + 5.2 + Math.sin(t * 0.17) * 0.6, z + Math.cos(a) * d);
    this.camera.lookAt(x, car.y + 0.6, z);
    this.camera.fov = this.fov = 44;
    this.camera.setViewOffset(w, h, 0, h * 0.05, w, h); // above the player cards
    this.angle = null; this.y = Math.max(car.y, 0);
    return d - 4;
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
    const speed = Math.min(1.5, moving / TUNE.topSpeed), boost = car.boost > 0 ? 1 : 0;
    this.back += (11 + speed * 1.6 + boost * 1.6 - this.back) * ease(3, dt);
    this.fov += (53 + speed * 19 + boost * 10 - this.fov) * ease(4, dt);

    const a = this.angle, sx = Math.sin(a), cz = Math.cos(a);
    // Look over a row of dominoes instead of into it.
    const hidden = this.screens.some((d) => { const dx = car.x - d.x, dz = car.z - d.z, along = dx * sx + dz * cz; return d.fall < 0.6 && along > 0.5 && along < this.back + 1 && Math.abs(dx * cz - dz * sx) < 3; });
    this.lift += ((hidden ? 5.5 : 0) - this.lift) * ease(hidden ? 7 : 2.5, dt);
    let back = this.back;
    const up = 5.1 + this.lift + Math.max(0, 7 - (this.near ?? 11)) * 0.7; // squeezed in close: look down from higher
    for (let d = 3; d <= back; d += 0.8) { // come closer rather than look through a mug
      if (this.solids.filled(car.x - sx * d, this.y + 1.6 + (up - 1.6) * (d / back), car.z - cz * d)) { back = Math.max(3.4, d - 1); break; }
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
