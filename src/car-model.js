// A wind-up toy car. The brass key on its back spins with speed, and faster on nitro.
import * as THREE from 'three/webgpu';
import { color, dot, mix, normalView, positionViewDirection, pow, sin, smoothstep, time, uniform, uv } from 'three/tsl';
import { Suspension } from './suspension.js';
import { ToyMaterial } from './shader.js';
import { CARS } from './cars/index.js';
import { bake, box, cyl, lathe, mesh, paint, wire } from './shapes.js';

function wheel() {
  const g = new THREE.Group();
  const spin = (geo, mat) => { const m = mesh(geo, mat); m.rotation.z = Math.PI / 2; g.add(m); return m; };
  spin(lathe([[0.3, -0.23], [0.5, -0.24], [0.56, -0.17], [0.56, 0.17], [0.5, 0.24], [0.3, 0.23]], 26), paint('#22242E', { rough: 0.9 }));
  spin(cyl(0.33, 0.33, 0.36, 20), paint('#F7E7C6', { rough: 0.35 }));
  spin(cyl(0.12, 0.12, 0.44, 12), paint('#C9973F', { rough: 0.3, metal: 0.9 }));
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.05, 0.16, 0.09), paint('#22242E', { rough: 0.9 }), s * 0.17, Math.cos(a) * 0.21, Math.sin(a) * 0.21)).children.at(-1).rotation.x = a; }
  return bake(g);
}

/** Every car shares this chassis: wheels, springs, key, lights and flames. Only the body differs. */
export function buildCar(id = 'roadster', { ghost = false, shadow = true } = {}) {
  const { make, tint, number } = CARS[id];
  const root = new THREE.Group(), body = new THREE.Group(), look = make(tint, number);
  const shell = paint(tint, { rough: 0.32, coat: 1 }), dark = paint('#1B2036', { rough: 0.4 }), brass = paint('#D9A441', { rough: 0.25, metal: 0.95 });
  // Parts that never move against each other are merged: eight cars are then a few draws each, not dozens.
  const fixed = new THREE.Group(), frame = new THREE.Group();
  fixed.add(look.group);

  const brake = uniform(0.8), lamps = paint('#FFF3CF', { glow: 3 }), tail = new ToyMaterial({ color: '#8E1B1B', glow: color('#FF2A1A').mul(brake) });
  for (const at of look.lamps) { const l = mesh(cyl(0.15, 0.15, 0.06, 18), lamps, ...at); l.rotation.x = Math.PI / 2; fixed.add(l); }
  for (const at of look.tails) fixed.add(mesh(box(0.42, 0.17, 0.08, 0.04), tail, ...at));

  const key = new THREE.Group(), parts = new THREE.Group();
  const stem = mesh(cyl(0.07, 0.07, 0.5, 10), brass, 0, 0, -0.2); stem.rotation.x = Math.PI / 2;
  parts.add(stem);
  for (const s of [-1, 1]) { const ring = mesh(new THREE.TorusGeometry(0.25, 0.085, 8, 20), brass, s * 0.31, 0, -0.48); parts.add(ring); }
  key.add(bake(parts));
  key.position.set(...look.key);
  body.add(key);

  const aerial = new THREE.Group();
  aerial.position.set(...look.aerial);
  const whip = new THREE.Group();
  whip.add(mesh(cyl(0.02, 0.03, 1.5, 6), dark, 0, 0.75, 0), mesh(new THREE.IcosahedronGeometry(0.15, 2), paint('#FF6B4A', { rough: 0.4, glow: 0.35 }), 0, 1.55, 0));
  aerial.add(bake(whip));
  body.add(aerial);

  // Starts lit for a moment so the flame shader is ready before the first nitro, behind the loading screen.
  const heat = uniform(1), flames = [];
  const fire = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const along = uv().y;
  fire.colorNode = mix(color('#FF4FA0'), color('#7FE3FF'), smoothstep(0.25, 0.8, along)).mul(5).mul(heat);
  fire.opacityNode = smoothstep(0, 0.6, along).mul(sin(time.mul(70).add(along.mul(14))).mul(0.2).add(0.8)).mul(heat);
  for (const at of look.pipes) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.21, 2.1, 12, 6, true).rotateX(Math.PI).translate(0, 1.05, 0).rotateX(-Math.PI / 2), fire);
    // Cone uv runs base to tip; flipped, the bright base sits at the pipe.
    f.position.set(...at);
    f.visible = false;
    flames.push(f); body.add(f);
  }
  root.add(body);

  // Coil springs on arms, out where everyone can see them work.
  const coil = bake(new THREE.Group().add(mesh(wire(Array.from({ length: 61 }, (_, i) => { const t = i / 60 * Math.PI * 9; return [Math.cos(t) * 0.15, i / 60, Math.sin(t) * 0.15]; }), 0.042, 54, 5), paint('#FF6B4A', { rough: 0.35 }))));
  const LOW = 0.38, HIGH = 1.12, coils = [];
  for (const [x, z] of [[0.92, 2.24], [-0.92, 2.24], [0.92, -2.24], [-0.92, -2.24]]) { // same order as the suspension
    const spring = coil.clone(), back = Math.sign(z);
    spring.position.set(x, LOW, z);
    root.add(spring);
    frame.add(mesh(cyl(0.06, 0.06, 0.8, 10), brass, x, LOW + 0.36, z), mesh(box(0.13, 0.11, 1, 0.04), dark, x, LOW - 0.03, z - back * 0.45));
    fixed.add(mesh(cyl(0.2, 0.2, 0.07, 16), brass, x, HIGH, z), mesh(box(0.16, 0.12, 0.42, 0.04), shell, x * 0.95, HIGH - 0.02, z - back * 0.2));
    coils.push(spring);
  }
  for (const z of [-1.35, 1.35]) { const axle = mesh(cyl(0.09, 0.09, 1.9, 10), dark, 0, 0.56, z); axle.rotation.z = Math.PI / 2; frame.add(axle); }
  body.add(bake(fixed)); root.add(bake(frame));

  const wheels = [];
  const tyre = wheel();
  for (const [x, z] of [[-0.98, 1.35], [0.98, 1.35], [-0.98, -1.35], [0.98, -1.35]]) {
    const hub = new THREE.Group(), roll = tyre.clone();
    hub.position.set(x, 0.56, z); hub.add(roll); root.add(hub);
    wheels.push({ hub, roll, front: z > 0 });
  }

  if (ghost) {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    m.colorNode = color('#6FE0FF').mul(pow(dot(normalView, positionViewDirection).abs().oneMinus(), 1.6).mul(1.5).add(0.09));
    root.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = o.receiveShadow = false; } });
    flames.length = 0;
    root.renderOrder = 3;
  } else if (!shadow) root.traverse((o) => { o.castShadow = false; });

  const LIFT = 0.2; // the body rides high so the springs have room to move
  const springs = new Suspension(), sway = { x: 0, vx: 0, z: 0, vz: 0 };
  let shownY = null;
  return {
    root, springs,
    dispose() { root.traverse((o) => o.geometry?.dispose()); root.removeFromParent(); },
    update(car, input, dt) {
      // Tiny edges, like keys, are smoothed for the eye while the physics stays exact.
      shownY = shownY === null || Math.abs(car.y - shownY) > 2 || !car.grounded ? car.y : shownY + (car.y - shownY) * (1 - Math.exp(-28 * dt));
      root.position.set(car.x, shownY, car.z);
      root.rotation.set(car.pitch, car.heading, car.roll, 'YXZ');
      springs.step(car.lateral, car.forward, car.grounded, dt);
      body.position.y = LIFT - springs.drop;
      body.rotation.set(springs.pitch, 0, -springs.roll);
      coils.forEach((coil, i) => { coil.scale.y = Math.max(0.3, HIGH + LIFT - springs.press[i] - LOW); });
      const h = Math.min(dt, 0.03);
      for (const [k, push] of [['x', -car.forward * 0.007], ['z', car.lateral * 0.007]]) {
        sway['v' + k] += ((Math.max(-0.7, Math.min(0.7, push)) - sway[k]) * 120 - sway['v' + k] * 4) * h;
        sway[k] += sway['v' + k] * h;
      }
      aerial.rotation.set(sway.x, 0, sway.z);
      for (const w of wheels) {
        w.roll.rotation.x += (car.speed / 0.56) * dt;
        // In a slide the front wheels keep pointing where the car is going: opposite lock.
        if (w.front) w.hub.rotation.y = Math.max(-0.75, Math.min(0.75, car.sliding ? car.slip - car.steer * 0.25 : -car.steer * 0.55));
        w.hub.position.y += ((car.grounded ? 0.56 : 0.42) - w.hub.position.y) * (1 - Math.exp(-20 * dt));
      }
      key.rotation.z += (1.2 + Math.abs(car.speed) * 0.22 + (car.boost > 0 ? 22 : 0)) * dt;
      brake.value = input.brake ? 7 : 0.8;
      heat.value += ((car.boost > 0 ? 1 : 0) - heat.value) * (1 - Math.exp(-14 * dt));
      for (const f of flames) { f.visible = heat.value > 0.02; f.scale.set(1, 1, 0.5 + heat.value * (0.8 + Math.random() * 0.35)); }
    },
  };
}
