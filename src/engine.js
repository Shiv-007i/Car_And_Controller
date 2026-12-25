// Draws whatever world is loaded, as well as this computer can.
import * as THREE from 'three/webgpu';
import { fetchCars } from './cars/index.js';
import { ChaseCamera } from './chase-camera.js';
import { Blobs, Particles, Skids, buildLens } from './effects.js';
import { Q, restore, setLevel } from './quality.js';
import { fetchThings } from './items/show.js';
import { MAPS } from './maps/index.js';
import { photograph } from './shader.js';
import { dropWorld, loadWorld } from './world/index.js';

const MOST_CARS = 9;

export class Engine {
  world = null; fps = 60; #scale = 1; #slow = 0; #fast = 0; #frames = 0; #since = 0; #settled = 0;

  async init(canvas) {
    restore();
    this.renderer = new THREE.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance', forceWebGL: new URLSearchParams(location.search).has('webgl') });
    await this.renderer.init();
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.camera = new THREE.PerspectiveCamera(56, 1, 0.5, 2400);
    addEventListener('resize', () => this.fit());
    this.fit();
  }

  fit() {
    // A fixed budget of pixels: a big screen on a weak laptop is drawn softer, not slower.
    const most = Math.sqrt(Q.pixels * 1e6 / (innerWidth * innerHeight)), ratio = Math.min(devicePixelRatio, 1.5, most) * this.#scale;
    this.renderer.setPixelRatio(Math.max(0.35, ratio));
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  async load(id) {
    const [world] = await Promise.all([loadWorld(id), fetchCars(), fetchThings(MAPS[id])]), old = this.world;
    this.world = world;
    this.renderer.toneMappingExposure = world.map.exposure ?? 0.82;
    this.particles = new Particles(world.scene);
    this.skids = new Skids(world.scene);
    this.blobs = Q.live ? null : new Blobs(world.scene, MOST_CARS);
    this.chase = new ChaseCamera(this.camera, world.solids, world.screens);
    this.lens?.pipeline.dispose();
    this.lens = buildLens(this.renderer, world.scene, this.camera);
    // Stand a little above the start line, beside the road, and look all around.
    const p = world.track.get(6), out = world.track.half + 3;
    world.sun.follow(p.x, p.z);
    world.look?.({ position: new THREE.Vector3(p.x, 6, p.z) }, 0);
    photograph(this.renderer, world.scene, new THREE.Vector3(p.x + p.tz * out, p.y + 5, p.z - p.tx * out), Q.level ? 256 : 96);
    if (old) dropWorld(old);
    return world;
  }

  /** Change the quality while playing. The world has to be built again. */
  async setQuality(level) {
    setLevel(level);
    this.#scale = 1;
    this.fit();
    return this.world && this.load(this.world.map.id);
  }

  /** cars: what to draw soft shadows under. Returns true when this computer needs a lower level. */
  draw(now, focusX, focusZ, cars) {
    this.world.sun.follow(focusX, focusZ);
    this.blobs?.update(cars);
    this.camera.updateMatrixWorld();
    this.world.look?.(this.camera, now / 1000, cars.reduce((a, b) => (a && Math.hypot(a.x - focusX, a.z - focusZ) < Math.hypot(b.x - focusX, b.z - focusZ) ? a : b), null));
    this.lens.pipeline.render();
    this.#frames++;
    if (now - this.#since < 1000) return false;
    this.fps = Math.round(this.#frames * 1000 / (now - this.#since));
    this.#since = now; this.#frames = 0;
    // Hidden or throttled pages say nothing about speed, and the first seconds are spent preparing shaders.
    if (document.hidden || this.fps < 3 || ++this.#settled < 4) return false;
    if (this.fps < 50) { this.#slow++; this.#fast = 0; } else { this.#slow = 0; this.#fast = this.fps >= 58 ? this.#fast + 1 : 0; }
    if (this.#slow >= 3) {
      this.#slow = 0;
      if (this.#scale > 0.7) { this.#scale *= 0.84; this.fit(); } else if (Q.auto && Q.level > 0) return true;
      else if (this.#scale > 0.5) { this.#scale *= 0.88; this.fit(); }
    } else if (this.#fast >= 12 && this.#scale < 1) { this.#fast = 0; this.#scale = Math.min(1, this.#scale * 1.08); this.fit(); }
    return false;
  }
}
