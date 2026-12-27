// A giant keyboard to drive over. Keys sink and light up under the wheels.
import * as THREE from 'three/webgpu';
import { attribute, color, texture, uv, vec3 } from 'three/tsl';
import { KEYS as KEYBOARD } from '../maps/desk.js';
import { ToyMaterial } from '../shader.js';
import { box, mesh, paint } from '../shapes.js';

const PITCH = 9;
const ROWS = [
  '` 1 2 3 4 5 6 7 8 9 0 - = del'.split(' '), 'tab q w e r t y u i o p [ ] \\'.split(' '),
  'caps a s d f g h j k l ; \' enter'.split(' '), 'shift z x c v b n m , . / shift'.split(' '), 'ctrl alt space alt ctrl'.split(' '),
];
const WIDE = [{}, {}, { enter: 2 }, { 0: 2, 11: 2 }, { 0: 2, 1: 1.5, 2: 7, 3: 1.5, 4: 2 }];

export class Keyboard extends THREE.Group {
  constructor(x, z, track) {
    super();
    this.position.set(x, 0, z);
    this.add(mesh(box(KEYBOARD.w, 0.8, KEYBOARD.d, 0.35), paint('#2B3550', { rough: 0.5 }), 0, 0.4, 0));
    this.keys = [];
    ROWS.forEach((row, r) => {
      let left = -7 * PITCH;
      row.forEach((label, i) => {
        const w = (WIDE[r][label] ?? WIDE[r][i] ?? 1) * PITCH;
        this.keys.push({ label, w, x: left + w / 2, z: (r - 2) * PITCH, down: 0, glow: 0 });
        left += w;
      });
    });
    const n = this.keys.length;
    const byWidth = new Map(); for (const k of this.keys) byWidth.set(k.w, [...(byWidth.get(k.w) ?? []), k]); // not Map.groupBy: Safari has that only since 17.4
    for (const [w, keys] of byWidth) {
      const g = box(w - 1, 1.6, PITCH - 1, 0.45);
      const p = g.attributes.position; // taper towards the top like a real cap
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * 0.55); p.setZ(i, p.getZ(i) * 0.86); }
      g.computeVertexNormals();
      const glow = new THREE.InstancedBufferAttribute(new Float32Array(keys.length), 1).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('glow', glow);
      const m = new ToyMaterial({ rough: 0.55, color: vec3(1), glow: color('#FF8A3D').mul(attribute('glow', 'float')).mul(0.9) });
      const caps = new THREE.InstancedMesh(g, m, keys.length);
      caps.castShadow = caps.receiveShadow = true;
      caps.frustumCulled = false;
      keys.forEach((k, i) => {
        Object.assign(k, { caps, i, glowBuffer: glow });
        // Amber keys mark the way across.
        const way = track.at.some((p) => Math.abs(p.x - x - k.x) < w / 2 + 3 && Math.abs(p.z - z - k.z) < PITCH / 2 + 3);
        caps.setColorAt(i, new THREE.Color(way ? '#FFAE4A' : k.label.length > 1 ? '#7C86B8' : '#EFE6D8'));
      });
      this.add(caps);
    }
    this.#legends(n);
    this.keys.forEach((k, i) => this.#draw(k, i));
  }

  #legends(n) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512; // 8 x 8 cells, two to one
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    this.keys.forEach((k, i) => {
      g.font = `600 ${k.label.length > 1 ? 30 : 46}px "Barlow Condensed", sans-serif`;
      g.fillText(k.label === 'space' ? '' : k.label.toUpperCase(), (i % 8) * 128 + 64, (i >> 3) * 64 + 34);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    const quad = new THREE.PlaneGeometry(8, 4).rotateX(-Math.PI / 2);
    const cell = new Float32Array(n * 2);
    this.keys.forEach((k, i) => { cell[i * 2] = i % 8; cell[i * 2 + 1] = 7 - (i >> 3); });
    quad.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 2));
    const m = new ToyMaterial({ transparent: true, rough: 0.7, depthWrite: false, color: color('#2B3550') });
    m.opacityNode = texture(tex, uv().add(attribute('cell', 'vec2')).div(8)).a;
    this.legends = new THREE.InstancedMesh(quad, m, n);
    this.legends.receiveShadow = true;
    this.legends.frustumCulled = false;
    this.add(this.legends);
  }

  #draw(k, i) {
    const y = 0.95 - k.down * 0.45, m = new THREE.Matrix4();
    k.caps.setMatrixAt(k.i, m.makeTranslation(k.x, y, k.z));
    k.caps.instanceMatrix.needsUpdate = true;
    this.legends.setMatrixAt(i, m.makeTranslation(k.x, y + 0.83, k.z));
    this.legends.instanceMatrix.needsUpdate = true;
    k.glowBuffer.array[k.i] = k.glow;
    k.glowBuffer.needsUpdate = true;
  }

  update(cars, dt, onKey) {
    const over = cars.map((c) => ({ x: c.x - this.position.x, z: c.z - this.position.z, on: c.grounded, mine: c === cars[0] })).filter((c) => c.on && Math.abs(c.x) < KEYBOARD.w / 2 + 3 && Math.abs(c.z) < KEYBOARD.d / 2 + 3);
    this.keys.forEach((k, i) => {
      const by = over.find((c) => Math.abs(c.x - k.x) < k.w / 2 + 0.9 && Math.abs(c.z - k.z) < PITCH / 2 + 0.9), pressed = !!by;
      if (by?.mine && k.down < 0.3 && !k.held) onKey(k, i);
      k.held = pressed;
      const down = k.down + ((pressed ? 1 : 0) - k.down) * (1 - Math.exp(-(pressed ? 40 : 12) * dt));
      const glow = pressed ? 1 : k.glow * Math.exp(-1.6 * dt);
      if (Math.abs(down - k.down) + Math.abs(glow - k.glow) < 0.0005) return;
      k.down = down; k.glow = glow;
      this.#draw(k, i);
    });
  }
}
