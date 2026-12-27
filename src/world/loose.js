// Things the cars can send flying, and the domino run. Everything returns home once the cars have gone.
// Real physics by Rapier, as in the owner's 3D Engine (runtime/physics.js). Each computer works it out for itself: it is there to be hit, not to decide a race.
import * as THREE from 'three/webgpu';
import { Crowd } from './crowd.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
const GRAVITY = 58, BACK = 9; // BACK: seconds until something knocked over stands again
const near = (cars, x, z, d) => cars.some((c) => Math.hypot(c.x - x, c.z - z) < d);
let RAPIER = null;
/** Fetch the physics before the first world is built. */
export async function startPhysics() { if (!RAPIER) { try { const lib = (await import('@dimforge/rapier3d-compat')).default; await lib.init(); RAPIER = lib; } catch (e) { console.warn('no physics in this browser: nothing lies about', e); } } }

/** Everything that stands still: the ground, props, rails, ramps and raised roads. */
function standing(world, solids) {
  const fix = (shape, x, y, z, turn = 0) => world.createCollider(shape.setTranslation(x, y, z).setRotation(Q.setFromAxisAngle(UP, turn)).setFriction(0.7));
  fix(RAPIER.ColliderDesc.cuboid(solids.halfWidth, 5, solids.halfDepth), 0, -5, 0);
  for (const s of solids.list) {
    const low = Math.max(-1, s.under), high = (Math.max(s.h, s.h2 ?? s.h) - low) / 2;
    if (high <= 0.05) continue;
    if (s.r) fix(RAPIER.ColliderDesc.cylinder(high, s.r), s.x, low + high, s.z);
    else if (s.h === s.h2) fix(RAPIER.ColliderDesc.cuboid(s.hw, high, s.hd), s.x, low + high, s.z, Math.atan2(s.sin, s.cos));
    else { const hull = RAPIER.ColliderDesc.convexHull(new Float32Array([-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [x * s.hw, low, z * s.hd, x * s.hw, z < 0 ? s.h : s.h2, z * s.hd])))); if (hull) fix(hull, s.x, 0, s.z, Math.atan2(s.sin, s.cos)); }
  }
  const { paved } = solids;
  if (!paved) return;
  const points = [], faces = [];
  paved.at.forEach((p, i) => {
    for (const r of [-paved.edge, paved.edge]) points.push(p.x + p.tz * r, paved.surface(p, r), p.z - p.tx * r);
    const a = i * 2, b = ((i + 1) % paved.count) * 2;
    if (p.y > 0.05 || p.lean) faces.push(a, b, a + 1, a + 1, b, b + 1);
  });
  if (faces.length) world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(points), new Uint32Array(faces)).setFriction(0.7));
}

export class Loose {
  items = []; #cars = []; #groups = []; #time = 0;
  constructor(scene, solids) { Object.assign(this, { scene, solids }); this.world = RAPIER && new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 }); if (this.world) standing(this.world, solids); }

  /**
   * spots: [x, z, turn, how high its foot stands above the ground]. half: height of the middle above the foot.
   * box: a block instead of something round. together: how many belong to one another and go home at the same time.
   */
  add(model, spots, radius, half, weight = 1, { box = false, together = 1 } = {}) {
    if (!this.world) return;
    const crowd = new Crowd(model, spots.length);
    this.scene.add(crowd);
    let group;
    spots.forEach(([x, z, turn = 0, up = 0], i) => {
      if (i % together === 0) this.#groups.push(group = { items: [], away: 0, mine: -9, drop: together === 1 ? 8 : 0 });
      const y = this.solids.height(x, z, 6) + up + half, body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(Q.setFromAxisAngle(UP, turn)).setAngularDamping(0.5).setLinearDamping(0.12).setSleeping(true));
      const shape = box ? RAPIER.ColliderDesc.cuboid(radius, half, radius) : Math.abs(radius - half) < 0.25 ? RAPIER.ColliderDesc.ball(half) : RAPIER.ColliderDesc.cylinder(half, radius * 0.85);
      this.world.createCollider(shape.setMass(weight).setFriction(0.6).setRestitution(0.25), body);
      const it = { crowd, i, radius, half, weight, group, body, home: { x, y, z, turn }, down: false, struck: -9 };
      group.items.push(it); this.items.push(it);
      this.#draw(it);
    });
  }
  #goHome(it, drop) {
    it.body.setTranslation({ x: it.home.x, y: it.home.y + drop, z: it.home.z }, true); it.body.setRotation(Q.setFromAxisAngle(UP, it.home.turn), true);
    it.body.setLinvel({ x: 0, y: 0, z: 0 }, true); it.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    it.down = false;
    if (!drop) it.body.sleep();
    this.#draw(it);
  }
  #draw(it) {
    const p = it.body.translation(); Q.copy(it.body.rotation()); V.set(0, it.half, 0).applyQuaternion(Q); // turned about its middle, but its model starts at the foot
    it.crowd.place(it.i, M.compose(P.set(p.x - V.x, p.y - V.y, p.z - V.z), Q, ONE));
  }

  /** cars: the first one is the player's, the only one slowed down by what it hits. onKnock: it ran into something. onFall: something fell because of it. */
  update(cars, dt, onKnock, onFall) {
    if (!this.world) return;
    this.#time += dt;
    let busy = false;
    for (const it of this.items) {
      const p = it.body.translation(), asleep = it.body.isSleeping();
      busy ||= !asleep;
      cars.forEach((car, n) => {
        const dx = p.x - car.x, dz = p.z - car.z;
        if (Math.abs(dx) > 9 || Math.abs(dz) > 9) return;
        busy = true;
        const d = Math.hypot(dx, dz), speed = Math.hypot(car.vx, car.vz);
        if (d >= it.radius + 1.9 || Math.abs(p.y - it.half - car.y) > 2.5 || speed < 3 || this.#time - it.struck < 0.4) return;
        it.struck = this.#time;
        const into = Math.max(2, (car.vx * dx + car.vz * dz) / (d || 1)), m = it.body.mass();
        it.body.applyImpulse({ x: car.vx * 0.25 * m, y: (4 + into * 0.24) * m, z: car.vz * 0.25 * m }, true); // a little help upwards, as toys do
        if (n) return;
        it.group.mine = this.#time;
        onKnock?.(it, Math.min(1, into / 40));
        car.vx *= 1 - 0.035 * it.weight; car.vz *= 1 - 0.035 * it.weight;
      });
    }
    if (busy) {
      this.#drive(cars);
      this.world.timestep = Math.min(1 / 30, Math.max(1 / 240, dt));
      this.world.step();
    }
    for (const g of this.#groups) {
      let strayed = false;
      for (const it of g.items) {
        if (busy && !it.body.isSleeping()) this.#draw(it);
        const p = it.body.translation(), gone = Math.hypot(p.x - it.home.x, p.y - it.home.y, p.z - it.home.z) > 0.7;
        strayed ||= gone;
        if (gone && !it.down) { it.down = true; if (this.#time - g.mine < 2) onFall?.(it); }
      }
      g.away = strayed ? g.away + dt : 0;
      const { home } = g.items[0];
      if (g.away > BACK && !near(cars, home.x, home.z, 22)) { g.away = 0; for (const it of g.items) this.#goHome(it, g.drop); }
    }
  }
  /** The cars are blocks that push and cannot be pushed. */
  #drive(cars) {
    while (this.#cars.length < cars.length) { const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -400, 0)); this.world.createCollider(RAPIER.ColliderDesc.cuboid(1.05, 0.8, 2.05).setFriction(0.3), body); this.#cars.push(body); }
    this.#cars.forEach((body, i) => {
      const c = cars[i], to = c ? { x: c.x, y: c.y + 0.95, z: c.z } : { x: 0, y: -400, z: 0 }, was = body.translation(), turn = Q.setFromAxisAngle(UP, c?.heading ?? 0);
      if (Math.hypot(to.x - was.x, to.y - was.y, to.z - was.z) > 5) { body.setTranslation(to, false); body.setRotation(turn, false); } else { body.setNextKinematicTranslation(to); body.setNextKinematicRotation(turn); }
    });
  }
  dispose() { this.world?.free(); }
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
