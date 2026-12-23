// A wind-up toy car. The brass key on its back spins with speed, and faster on nitro.
import * as THREE from 'three/webgpu';
import { color, float, mix, smoothstep, time, uniform, uv, vec3, sin, positionLocal } from 'three/tsl';
import { bake, box, cyl, lathe, mesh, paint, wire } from './world/shapes.js';

function taper(g, topW, topD, shiftBack = 0) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox, p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - min.y) / (max.y - min.y);
    p.setX(i, p.getX(i) * (1 + (topW - 1) * t));
    p.setZ(i, p.getZ(i) * (1 + (topD - 1) * t) - shiftBack * t);
  }
  g.computeVertexNormals();
  return g;
}

function lowerBody() {
  // Side view, nose at +x, with round wheel arches cut out.
  const s = new THREE.Shape(), y0 = 0.36, arch = 0.62;
  s.moveTo(-2.02, y0 + 0.12);
  s.lineTo(-1.35 - arch, y0); s.absarc(-1.35, y0 + 0.08, arch, Math.PI, 0, true);
  s.lineTo(1.35 - arch, y0); s.absarc(1.35, y0 + 0.08, arch, Math.PI, 0, true);
  s.lineTo(2.08, y0 + 0.05); s.lineTo(2.14, 0.62);
  s.quadraticCurveTo(2.1, 0.92, 1.5, 1.04); s.lineTo(0.7, 1.14); s.lineTo(-1.5, 1.2);
  s.quadraticCurveTo(-2.05, 1.2, -2.1, 0.95); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.66, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.14, bevelSegments: 3, curveSegments: 14 });
  return g.translate(0, 0, -0.83).rotateY(-Math.PI / 2);
}

function wheel() {
  const g = new THREE.Group();
  const spin = (geo, mat) => { const m = mesh(geo, mat); m.rotation.z = Math.PI / 2; g.add(m); return m; };
  spin(lathe([[0.3, -0.23], [0.5, -0.24], [0.56, -0.17], [0.56, 0.17], [0.5, 0.24], [0.3, 0.23]], 26), paint('#22242E', { rough: 0.9 }));
  spin(cyl(0.33, 0.33, 0.36, 20), paint('#F7E7C6', { rough: 0.35 }));
  spin(cyl(0.12, 0.12, 0.44, 12), paint('#C9973F', { rough: 0.3, metal: 0.9 }));
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; for (const s of [-1, 1]) g.add(mesh(box(0.05, 0.16, 0.09, 0.02), paint('#22242E', { rough: 0.9 }), s * 0.17, Math.cos(a) * 0.21, Math.sin(a) * 0.21)).children.at(-1).rotation.x = a; }
  return bake(g);
}

export function buildCar(tint = '#1F6FEB', number = 1) {
  const root = new THREE.Group(), body = new THREE.Group(), fixed = new THREE.Group();
  const shell = paint(tint, { rough: 0.32, coat: 1 }), cream = paint('#FFF1D6', { rough: 0.35, coat: 0.8 });
  const dark = paint('#1B2036', { rough: 0.4 }), brass = paint('#D9A441', { rough: 0.25, metal: 0.95 }), glass = paint('#28345C', { rough: 0.08, coat: 1 });
  const put = (g, m, x = 0, y = 0, z = 0, turn = [0, 0, 0]) => { const o = mesh(g, m, x, y, z); o.rotation.set(...turn); fixed.add(o); return o; };

  put(lowerBody(), shell);
  put(taper(box(1.72, 0.74, 2.1, 0.12), 0.78, 0.66, 0.1), glass, 0, 1.44, -0.4);
  put(taper(box(1.4, 0.16, 1.5, 0.07), 0.94, 0.92), shell, 0, 1.86, -0.5);
  for (const s of [-1, 1]) { // pillars hold the roof visually
    put(box(0.09, 0.82, 0.12, 0.03), shell, s * 0.75, 1.47, -1.17, [0.3, 0, s * 0.2]);
    put(box(0.09, 0.9, 0.11, 0.03), shell, s * 0.75, 1.47, 0.32, [-0.52, 0, s * 0.2]);
    put(box(0.08, 0.76, 0.12, 0.03), shell, s * 0.77, 1.47, -0.46, [0, 0, s * 0.22]);
    put(box(0.26, 0.17, 0.2, 0.06), cream, s * 1.08, 1.24, 0.38);
    put(cyl(0.21, 0.21, 0.14, 18), cream, s * 0.62, 0.8, 2.12, [Math.PI / 2, 0, 0]);
    put(cyl(0.12, 0.12, 0.3, 12), brass, s * 0.42, 0.46, -2.12, [Math.PI / 2, 0, 0]);
    put(box(0.06, 0.5, 0.36, 0.03), dark, s * 0.62, 1.42, -1.86);
  }
  put(box(0.46, 0.035, 1.35, 0.015), cream, 0, 1.115, 1.12, [0.1, 0, 0]); // racing stripe
  put(box(0.44, 0.04, 1.2, 0.015), cream, 0, 1.955, -0.55);
  put(box(1.9, 0.1, 0.5, 0.05), cream, 0, 1.7, -1.94, [0.12, 0, 0]); // wing
  put(box(1.7, 0.2, 0.26, 0.08), cream, 0, 0.47, 2.14); // bumpers
  put(box(1.7, 0.2, 0.22, 0.08), cream, 0, 0.5, -2.12);
  put(box(0.78, 0.2, 0.1, 0.05), dark, 0, 0.76, 2.13);
  put(box(1.5, 0.22, 3.2, 0.05), dark, 0, 0.36, 0);
  for (const s of [-1, 1]) {
    put(cyl(0.36, 0.36, 0.03, 26), cream, s * 0.985, 0.86, -0.08, [0, 0, Math.PI / 2]);
    for (let i = 0; i < number; i++) put(box(0.03, 0.4, 0.09, 0.01), dark, s * 1.005, 0.86, -0.08 + (i - (number - 1) / 2) * 0.16);
  }
  body.add(bake(fixed));

  const lamps = new THREE.MeshStandardNodeMaterial({ color: '#FFF3CF', emissive: '#FFE2A0', emissiveIntensity: 3 });
  const tail = new THREE.MeshStandardNodeMaterial({ color: '#8E1B1B', emissive: '#FF2A1A', emissiveIntensity: 0.8 });
  for (const s of [-1, 1]) {
    const l = mesh(cyl(0.15, 0.15, 0.06, 18), lamps, s * 0.62, 0.8, 2.2); l.rotation.x = Math.PI / 2;
    body.add(l, mesh(box(0.42, 0.17, 0.08, 0.04), tail, s * 0.6, 0.88, -2.16));
  }

  const key = new THREE.Group(), parts = new THREE.Group();
  const stem = mesh(cyl(0.07, 0.07, 0.5, 10), brass, 0, 0, -0.2); stem.rotation.x = Math.PI / 2;
  parts.add(stem);
  for (const s of [-1, 1]) { const ring = mesh(new THREE.TorusGeometry(0.25, 0.085, 8, 20), brass, s * 0.31, 0, -0.48); parts.add(ring); }
  key.add(bake(parts));
  key.position.set(0, 1.14, -2.1);
  body.add(key);

  const aerial = new THREE.Group();
  aerial.position.set(-0.68, 1.12, -1.55);
  aerial.add(mesh(cyl(0.02, 0.03, 1.5, 6), dark, 0, 0.75, 0), mesh(new THREE.IcosahedronGeometry(0.15, 2), paint('#FF6B4A', { rough: 0.4, glow: 0.35 }), 0, 1.55, 0));
  body.add(aerial);

  const heat = uniform(0), flames = [];
  const fire = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const along = uv().y;
  fire.colorNode = mix(color('#FF4FA0'), color('#7FE3FF'), smoothstep(0.25, 0.8, along)).mul(5).mul(heat);
  fire.opacityNode = smoothstep(0, 0.6, along).mul(sin(time.mul(70).add(along.mul(14))).mul(0.2).add(0.8)).mul(heat);
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.2, 2.1, 12, 6, true).translate(0, 1.05, 0).rotateX(-Math.PI / 2).rotateX(0), fire);
    f.geometry = new THREE.ConeGeometry(0.21, 2.1, 12, 6, true).rotateX(Math.PI).translate(0, 1.05, 0).rotateX(-Math.PI / 2);
    // Cone uv runs base to tip; flipped, the bright base sits at the pipe.
    f.position.set(s * 0.42, 0.46, -2.25);
    f.visible = false;
    flames.push(f); body.add(f);
  }
  root.add(body);

  const wheels = [];
  const tyre = wheel();
  for (const [x, z] of [[-0.98, 1.35], [0.98, 1.35], [-0.98, -1.35], [0.98, -1.35]]) {
    const hub = new THREE.Group(), roll = tyre.clone();
    hub.position.set(x, 0.56, z); hub.add(roll); root.add(hub);
    wheels.push({ hub, roll, front: z > 0 });
  }

  const spring = { roll: 0, vRoll: 0, pitch: 0, vPitch: 0, hop: 0, vHop: 0, lastSpeed: 0, bend: 0, vBend: 0, y: null };
  return {
    root, wheels,
    bump(power) { spring.vHop -= power * 5; },
    update(car, input, dt) {
      // Tiny edges, like keys, are smoothed for the eye while the physics stays exact.
      spring.y = spring.y === null || Math.abs(car.y - spring.y) > 2 || !car.grounded ? car.y : spring.y + (car.y - spring.y) * (1 - Math.exp(-28 * dt));
      root.position.set(car.x, spring.y, car.z);
      root.rotation.set(car.pitch, car.heading, car.roll, 'YXZ');
      const accel = dt > 0 ? (car.speed - spring.lastSpeed) / dt : 0;
      spring.lastSpeed = car.speed;
      const pull = (name, target, k, c) => { const v = 'v' + name[0].toUpperCase() + name.slice(1); spring[v] += ((target - spring[name]) * k - spring[v] * c) * dt; spring[name] += spring[v] * dt; };
      const grip = Math.min(1, Math.abs(car.speed) / 20);
      // The body leans the moment steering changes, before the car itself has turned.
      pull('roll', (-car.steer * 0.16 * grip + car.side * 0.004) * (car.grounded ? 1 : 0.3), 190, 16);
      pull('pitch', Math.max(-0.11, Math.min(0.11, -accel * 0.0016)), 170, 15);
      pull('hop', 0, 260, 13);
      pull('bend', Math.max(-0.7, Math.min(0.7, -accel * 0.006)), 120, 5);
      body.rotation.set(spring.pitch, 0, -spring.roll);
      body.position.y = Math.max(-0.16, spring.hop);
      aerial.rotation.set(spring.bend, 0, spring.roll * 1.6);
      for (const w of wheels) {
        w.roll.rotation.x += (car.speed / 0.56) * dt;
        if (w.front) w.hub.rotation.y = -car.steer * 0.55;
        w.hub.position.y = car.grounded ? 0.56 : 0.44;
      }
      key.rotation.z += (1.2 + Math.abs(car.speed) * 0.22 + (car.boost > 0 ? 22 : 0)) * dt;
      tail.emissiveIntensity = input.brake ? 7 : 0.8;
      heat.value += ((car.boost > 0 ? 1 : 0) - heat.value) * (1 - Math.exp(-14 * dt));
      for (const f of flames) { f.visible = heat.value > 0.02; f.scale.set(1, 1, 0.5 + heat.value * (0.8 + Math.random() * 0.35)); }
    },
  };
}
