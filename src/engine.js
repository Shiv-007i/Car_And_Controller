// Draws whatever world is loaded, as well as this computer can.
import * as THREE from 'three/webgpu';
import { fetchCars } from './cars/index.js';
import { ChaseCamera } from './chase-camera.js';
import { AIR, Blobs, Headlights, Particles, Skids, buildLens } from './effects.js';
import { Q, fitting, highest, learn, lowest, restore, setLevel } from './quality.js';
import { Flair } from './flair.js';
import { fetchThings } from './items/show.js';
import { MAPS } from './maps/index.js';
import { HERO, ROOM, photograph } from './shader.js';
import { dropWorld, loadWorld } from './world/index.js';

const MOST_CARS = 9, SMOOTH = 10; // SMOOTH: milliseconds for a picture that we aim for, enough for 100 a second

export class Engine {
  world = null; fps = 60; #scale = 1; #most = 1; #slow = 0; #busy = 0; #fast = 0; #frames = 0; #since = 0; #settled = 0;

  async init(canvas) {
    restore();
    this.renderer = new THREE.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance', forceWebGL: new URLSearchParams(location.search).has('webgl') });
    await this.renderer.init();
    this.renderer.onDeviceLost = () => this.onLost?.();
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.camera = new THREE.PerspectiveCamera(56, 1, 0.5, 2400);
    addEventListener('resize', () => this.fit());
    this.fit();
  }

  fit() {
    // A fixed budget of pixels: a big screen on a weak laptop is drawn softer, not slower.
    const most = Math.sqrt(Q.pixels * 1e6 / (innerWidth * innerHeight)), ratio = Math.min(Math.min(devicePixelRatio, 1.5) * Q.sharp, most) * this.#scale;
    this.renderer.setPixelRatio(Math.max(0.35, ratio));
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  async load(id) {
    const [world] = await Promise.all([loadWorld(id), fetchCars(), fetchThings(MAPS[id])]), old = this.world;
    this.world = world;
    this.renderer.toneMapping = world.map.tone === 'agx' ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping; // ACES bends the colours of neon
    this.renderer.toneMappingExposure = world.map.exposure ?? 0.82;
    const s = ROOM.sky.value, day = Math.min(1, 0.3 + (s.r + s.g + s.b) / 3);
    AIR.value.set(s.r, s.g, s.b).multiplyScalar(0.35).addScalar(day * 0.75).min(new THREE.Vector3(1, 1, 1));
    const night = world.map.mood === 'night', lit = world.map.hero ?? {}; // what the cars catch and mirror here
    HERO.power.value = lit.power ?? (night ? 0.3 : 0.14); HERO.lamps.value = lit.lamps ?? (night ? 0.7 : 0.25); HERO.top.value.set(lit.top ?? ROOM.sky.value); HERO.side.value.set(lit.side ?? ROOM.glow.value);
    this.particles = new Particles(world.scene);
    this.skids = new Skids(world.scene);
    this.flair = new Flair(world.scene);
    this.beams = world.map.mood === 'night' && Q.level ? new Headlights(world.scene, MOST_CARS) : null;
    this.blobs = new Blobs(world.scene, MOST_CARS, Q.live ? 0.5 : 0.72); // a dark spot under every car, or it seems to float
    this.chase = new ChaseCamera(this.camera, world.solids, world.screens);
    this.lens?.pipeline.dispose();
    this.lens = buildLens(this.renderer, world.scene, this.camera, world);
    // Stand a little above the start line, beside the road, and look all around.
    const p = world.track.get(6), out = world.track.half + 3;
    world.sun.follow(p.x, p.z);
    world.look?.({ position: new THREE.Vector3(p.x, 6, p.z) }, 0);
    // Prepare every shader now, also of what is behind the camera, so nothing stutters into view later.
    const hidden = [];
    world.scene.traverse((o) => { if (o.frustumCulled && (o.isMesh || o.isSprite)) { o.frustumCulled = false; hidden.push(o); } });
    await photograph(this.renderer, world.scene, new THREE.Vector3(p.x + p.tz * out, p.y + 5, p.z - p.tx * out), Q.level ? 256 : 96);
    await this.lens.ready();
    for (const o of hidden) o.frustumCulled = true;
    if (old) dropWorld(old);
    this.#slow = this.#fast = this.#frames = this.#settled = this.#busy = 0; this.#since = performance.now(); // the time spent loading says nothing about speed
    return world;
  }

  /** Change the quality while playing. The world has to be built again. */
  async setQuality(level) {
    setLevel(level);
    this.#scale = this.#most = 1;
    this.fit();
    return this.world && this.load(this.world.map.id);
  }

  /** The player wants it smoother, now, also in the middle of a race: fewer pixels at once, nothing to build again. Returns the share of full sharpness. */
  lighter() { const steps = [1, 0.75, 0.55]; this.#most = this.#scale = steps[(steps.findIndex((s) => this.#scale >= s - 0.01) + 1) % steps.length] ?? 1; this.#slow = this.#fast = 0; this.fit(); return this.#scale; }
  /** Wait until the graphics card has finished everything asked of it. */
  async #idle() {
    const { device, gl } = this.renderer.backend;
    if (device) await device.queue.onSubmittedWorkDone(); else gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }
  /**
   * How long one picture really takes, whatever the refresh rate of the screen, and the level that goes with it.
   * draw: draws one picture. Returns true if the world was built again for another level.
   */
  async fitComputer(draw) {
    if (!Q.auto || document.hidden) return false;
    // Three.js draws reflections, shadows and the scene once per screen refresh. Here every picture has to count as a new one.
    const picture = () => { this.renderer._nodes.nodeFrame.update(); draw(); };
    let own = 0; // the part of the time that the processor needs: fewer details do not shorten that
    const some = async (n) => { const from = performance.now(); for (let i = 0; i < n; i++) picture(); own = (performance.now() - from) / n; await this.#idle(); return (performance.now() - from) / n; };
    this.#most = this.#scale = 1; this.fit();
    this.cost = await some(2);
    // A graphics card at rest is slow: wake it up first. One that needs ages for a picture is not asleep, and must not be made to draw dozens.
    if (this.cost < 90) { for (const from = performance.now(); performance.now() - from < 500;) await some(4); this.cost = await some(12); }
    const old = Q.at;
    let level = fitting(old, this.cost, highest());
    if (level < old && this.cost < 90) { this.cost = Math.min(this.cost, await some(12)); level = fitting(old, this.cost, highest()); } // something else may have been busy
    if (own > this.cost * 0.6) level = Math.max(level, Math.min(1, old));
    level = Math.max(level, lowest());
    learn(level, level < old ? level : undefined);
    if (level !== old) { await this.setQuality(level); return true; }
    this.#most = this.#scale = Math.min(1, Math.max(0.67, Math.sqrt(SMOOTH / this.cost)));
    this.fit();
    return false;
  }

  /** cars: what to draw soft shadows under. Returns true when this computer needs a lower level. */
  draw(now, focusX, focusZ, cars) {
    if (cars.length) this.world.wet?.(cars.reduce((a, c) => (Math.hypot(c.x - focusX, c.z - focusZ) < Math.hypot(a.x - focusX, a.z - focusZ) ? c : a), cars[0]));
    this.world.sun.follow(focusX, focusZ);
    this.blobs?.update(cars); this.beams?.update(cars);
    this.camera.updateMatrixWorld();
    this.world.look?.(this.camera, now / 1000, cars.reduce((a, b) => (a && Math.hypot(a.x - focusX, a.z - focusZ) < Math.hypot(b.x - focusX, b.z - focusZ) ? a : b), null));
    this.lens.pipeline.render();
    if (this.#slow && !this.#frames) { const from = performance.now(); this.#idle().then(() => { this.#busy = performance.now() - from; }); } // slow: how long does the graphics card work on a picture?
    this.#frames++;
    if (now - this.#since < 1000) return false;
    this.fps = Math.round(this.#frames * 1000 / (now - this.#since));
    this.#since = now; this.#frames = 0;
    // Hidden or throttled pages say nothing about speed, and the first seconds are spent preparing shaders.
    if (document.hidden || this.fps < 3 || ++this.#settled < 4) return false;
    if (this.fps < 50) { this.#slow++; this.#fast = 0; } else { this.#slow = 0; this.#fast = this.fps >= 58 ? this.#fast + 1 : 0; }
    if (this.#slow >= 3) {
      this.#slow = 0;
      if (this.#busy < 600 / this.fps) return false; // it mostly waits, so something else holds the pictures back, such as a browser that saves the battery
      if (this.#scale > 0.7) { this.#scale *= 0.84; this.fit(); } else if (Q.auto && Q.at > lowest()) { learn(Q.at - 1, Q.at - 1); return true; }
      else if (this.#scale > 0.45) { this.#scale *= 0.88; this.fit(); }
    } else if (this.#fast >= 12 && this.#scale < this.#most) { this.#fast = 0; this.#scale = Math.min(this.#most, this.#scale * 1.08); this.fit(); }
    return false;
  }
}
