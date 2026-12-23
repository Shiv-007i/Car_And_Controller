// Things the cars can send flying, and the domino run. Everything returns home once the cars have gone.
import * as THREE from 'three/webgpu';
import { Crowd } from './crowd.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
const near = (cars, x, z, d) => cars.some((c) => Math.hypot(c.x - x, c.z - z) < d);

export class Loose {
  items = [];
  constructor(scene, solids) { Object.assign(this, { scene, solids }); }

  /** spots: [x, z, turn]. half: height of the middle above the ground. */
  add(model, spots, radius, half, weight = 1) {
    const crowd = new Crowd(model, spots.length);
    this.scene.add(crowd);
    spots.forEach(([x, z, turn = 0], i) => {
      const it = { crowd, i, radius, half, weight, home: { x, z, turn }, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), spin: new THREE.Vector3(), awake: false, away: 0 };
      this.items.push(it);
      this.#goHome(it, 0);
    });
  }

  #goHome(it, drop) {
    it.p.set(it.home.x, this.solids.height(it.home.x, it.home.z, 6) + drop, it.home.z);
    it.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), it.home.turn);
    it.v.set(0, 0, 0); it.spin.set(0, 0, 0);
    it.awake = drop > 0; it.away = 0;
    this.#draw(it);
  }
  #draw(it) {
    // Turn around the middle of the model, not its foot.
    const mid = new THREE.Vector3(0, it.half, 0).applyQuaternion(it.q);
    it.crowd.place(it.i, M.compose(new THREE.Vector3(it.p.x - mid.x, it.p.y + it.half - mid.y, it.p.z - mid.z), it.q, ONE));
  }

  /** cars: the first one is the player's, the only one slowed down by what it hits. */
  update(cars, dt, onKnock) {
    for (const it of this.items) {
      for (const car of cars) {
        const dx = it.p.x - car.x, dz = it.p.z - car.z;
        if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue;
        const d = Math.hypot(dx, dz), speed = Math.hypot(car.vx, car.vz);
        if (d >= it.radius + 1.5 || Math.abs(it.p.y - car.y) > 2.5 || speed < 1) continue;
        const nx = dx / (d || 1), nz = dz / (d || 1), into = Math.max(2, car.vx * nx + car.vz * nz), mine = car === cars[0];
        if (mine && (!it.awake || into > 12)) onKnock(it, Math.min(1, into / 40));
        it.v.set(car.vx * 0.55 + nx * into * 0.75, 5 + into * 0.32, car.vz * 0.55 + nz * into * 0.75).divideScalar(it.weight);
        it.spin.set(it.v.z, (Math.random() - 0.5) * 12, -it.v.x).multiplyScalar(0.45);
        it.p.x += nx * (it.radius + 1.5 - d); it.p.z += nz * (it.radius + 1.5 - d);
        if (mine) { car.vx *= 1 - 0.035 * it.weight; car.vz *= 1 - 0.035 * it.weight; }
        it.awake = true; it.away = 0;
      }
      if (it.awake) {
        it.v.y -= 58 * dt;
        it.p.addScaledVector(it.v, dt);
        for (const w of this.solids.walls(it.p.x, it.p.z, it.radius, it.p.y + 0.8, it.p.y + 2)) {
          it.p.x += w.nx * w.depth; it.p.z += w.nz * w.depth;
          const into = it.v.x * w.nx + it.v.z * w.nz;
          if (into < 0) { it.v.x -= 1.5 * into * w.nx; it.v.z -= 1.5 * into * w.nz; }
        }
        const ground = this.solids.height(it.p.x, it.p.z, it.p.y + 1);
        if (it.p.y < ground) {
          it.p.y = ground;
          it.v.y = it.v.y < -8 ? -it.v.y * 0.38 : 0;
          const rub = Math.exp(-(it.v.y ? 1 : 4) * dt);
          it.v.x *= rub; it.v.z *= rub; it.spin.multiplyScalar(rub);
        }
        const turn = it.spin.length() * dt;
        if (turn > 1e-4) it.q.premultiply(Q.setFromAxisAngle(it.spin.clone().normalize(), turn));
        if (it.v.lengthSq() < 0.05 && it.spin.lengthSq() < 0.05) it.awake = false;
        this.#draw(it);
      }
      const strayed = Math.hypot(it.p.x - it.home.x, it.p.z - it.home.z) > 0.3 || it.p.y < -5;
      if (strayed) {
        it.away += dt;
        if (it.away > 9 && !near(cars, it.home.x, it.home.z, 18)) this.#goHome(it, 8);
      }
    }
  }
}

/** A line of dominoes. Knock one and the wave runs along, in the direction it was pushed. */
export class Dominoes {
  constructor(scene, model, spots) {
    this.crowd = new Crowd(model, spots.length);
    scene.add(this.crowd);
    this.items = spots.map(([x, z, turn]) => ({ x, z, turn, fall: 0, speed: 0, way: 0 }));
    this.items.forEach((d, i) => this.#draw(d, i));
    this.rest = 0;
  }
  #draw(d, i) {
    const tip = d.fall * d.way;
    M.makeRotationY(d.turn).setPosition(d.x, 0, d.z);
    // Pivot on the edge it falls over, not on its middle.
    const pivot = new THREE.Matrix4().makeTranslation(0, 0, 0.6 * d.way);
    this.crowd.place(i, M.multiply(pivot).multiply(new THREE.Matrix4().makeRotationX(tip)).multiply(pivot.clone().invert()));
  }
  update(cars, dt, onFall) {
    let moving = false, fallen = 0;
    this.items.forEach((d, i) => {
      if (!d.way) for (const car of cars) {
        if (Math.hypot(d.x - car.x, d.z - car.z) > 3.1 || car.y > 5 || Math.hypot(car.vx, car.vz) < 2) continue;
        this.#push(d, Math.sign(car.vx * Math.sin(d.turn) + car.vz * Math.cos(d.turn)) || 1, onFall);
        break;
      }
      if (!d.way) return;
      fallen++;
      const next = this.items[i + d.way];
      const end = next ? 1.2 : Math.PI / 2; // leans on its neighbour, the last one lies flat
      if (d.fall < end) {
        moving = true;
        d.speed += (5 + 30 * Math.sin(d.fall)) * dt;
        d.fall = Math.min(end, d.fall + d.speed * dt);
        if (d.fall > 0.42 && next && !next.way) this.#push(next, d.way, onFall);
        this.#draw(d, i);
      }
    });
    this.rest = fallen && !moving ? this.rest + dt : 0;
    if (this.rest > 9 && !this.items.some((d) => near(cars, d.x, d.z, 14))) {
      this.items.forEach((d, i) => { d.fall = d.speed = d.way = 0; this.#draw(d, i); });
      this.rest = 0;
    }
  }
  #push(d, way, onFall) { d.way = way; d.speed = 1.2; onFall(d); }
}
