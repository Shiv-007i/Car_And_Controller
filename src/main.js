import * as THREE from 'three/webgpu';
import { BUTTON, PhoneHost } from '../kit/host.js';
import { Car, NITRO_CELLS } from './car.js';
import { buildCar } from './car-model.js';
import { ChaseCamera } from './chase-camera.js';
import { Particles, Skids, buildLens } from './effects.js';
import { KeyboardInput } from './keyboard-input.js';
import { Sound } from './sound.js';
import { SPAWN, buildDesk } from './world/desk.js';

const $ = (id) => document.getElementById(id);
const STEP = 1 / 120;
const SEAT = 0;

async function start() {
  await Promise.all([document.fonts.load('600 40px "Barlow Condensed"'), document.fonts.load('700 italic 40px "Barlow Condensed"')]);
  const renderer = new THREE.WebGPURenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance', forceWebGL: new URLSearchParams(location.search).has('webgl') });
  await renderer.init();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.82;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, 0.5, 1200);
  const desk = buildDesk(scene, renderer);
  const car = new Car(SPAWN), model = buildCar('#1F6FEB', 1);
  scene.add(model.root);
  const particles = new Particles(scene), skids = new Skids(scene), chase = new ChaseCamera(camera, desk.solids);
  const lens = buildLens(renderer, scene, camera);
  const keys = new KeyboardInput(), phones = new PhoneHost({ players: 1 }), sound = new Sound();

  let sharpness = Math.min(devicePixelRatio, 1.5);
  const fit = () => {
    renderer.setPixelRatio(sharpness);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', fit);
  fit();

  let waiting = true, phoneLost = false, toastTimer;
  const toast = (text) => { const t = $('toast'); t.textContent = text; t.classList.remove('on'); void t.offsetWidth; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 1300); };
  const go = () => { if (!waiting) return; waiting = false; document.body.classList.remove('waiting'); car.reset(); };

  const nitro = () => { if (!waiting && !car.fireNitro() && car.boost <= 0.3) toast('Drift to refill nitro'); };
  keys.onPress = (code, action) => {
    sound.unlock();
    if (code === 'KeyH') document.body.classList.toggle('quiet');
    else if (code === 'KeyM') toast(sound.toggle() ? 'Sound off' : 'Sound on');
    else if (code === 'KeyR' && !waiting) car.reset();
    else if (code.startsWith('Shift')) nitro();
    else if (action) { go(); phoneLost = false; }
  };
  addEventListener('pointerdown', () => sound.unlock());
  phones.addEventListener('join', (e) => { phoneLost = false; go(); sound.play('join'); toast(e.detail.back ? 'Welcome back' : 'Phone connected'); phones.buzz(SEAT, [30, 40, 60]); });
  phones.addEventListener('leave', () => { phoneLost = true; toast('Phone lost. Car stopping'); });
  phones.addEventListener('shake', nitro);
  phones.addEventListener('replaced', () => { $('status').textContent = 'The game is open in another tab. Close that one, then reload this page.'; });

  let resetHeld = false;
  function readInput(dt) {
    const k = keys.read(dt), p = phones.input(SEAT);
    const on = (bit) => !!p && (p.buttons & bit) > 0;
    if (on(BUTTON.C) && !resetHeld) car.reset();
    resetHeld = on(BUTTON.C);
    const input = { steer: k.steer || p?.x || 0, gas: k.gas || on(BUTTON.A), brake: k.brake || on(BUTTON.B), drift: k.drift };
    // A car whose phone went quiet brakes to a stop instead of rolling off the desk.
    if (!k.active && (phoneLost || (p && !p.live)) && car.speed > 2) input.brake = true;
    return waiting ? { steer: Math.sin(clock * 1.3) * 0.5, gas: false, brake: false, drift: false } : input;
  }

  const BUZZ = { hit: (p) => 30 + p * 90, land: (p) => 20 + p * 60, nitro: () => [25, 25, 60], knock: () => 18, driftBoost: () => [15, 20, 35], drift: () => 12 };
  function hear(type, power = 1, n = 0) {
    sound.play(type, power, n);
    if (BUZZ[type]) phones.buzz(SEAT, BUZZ[type](power));
    if (type === 'knock') chase.kick(0.12);
  }
  function react({ type, power }) {
    hear(type, power);
    if (type === 'hit') { chase.kick(0.25 + power * 0.6); model.bump(power); burst(10, 5, [1, 0.8, 0.5], 0.7); }
    if (type === 'land') { chase.kick(power * 0.45); model.bump(power * 1.4); burst(16, 7, [0.86, 0.66, 0.5], 0.35); }
    if (type === 'nitro') chase.kick(0.3);
    if (type === 'driftBoost') toast(power > 0.8 ? 'Perfect drift' : 'Drift boost');
    if (type === 'respawn') { skids.lift(); chase.angle = null; }
  }
  function burst(n, speed, tint, alpha) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = speed * (0.4 + Math.random()); particles.spawn(car.x, car.y + 0.3, car.z, { v: [Math.sin(a) * s, 1 + Math.random() * 3, Math.cos(a) * s], tint, alpha, life: 0.45 + Math.random() * 0.3, size: 0.7 }); }
  }

  let trail = 0;
  function leaveTraces(input, dt) {
    const s = Math.sin(car.heading), c = Math.cos(car.heading);
    const at = (r, f, up) => [car.x - c * r + s * f, car.y + up, car.z + s * r + c * f];
    const sliding = car.grounded && (Math.abs(car.side) > 7 || (input.brake && !input.gas && car.speed > 12));
    if (sliding) { skids.lay(0, ...at(-0.98, -1.35, 0)); skids.lay(1, ...at(0.98, -1.35, 0)); } else skids.lift();
    trail += dt;
    if (trail < 0.016) return;
    trail = 0;
    for (const r of [-0.95, 0.95]) {
      if (sliding && Math.random() < 0.75) particles.spawn(...at(r, -1.6, 0.35), { v: [car.vx * 0.12 + (Math.random() - 0.5) * 3, 1.2 + Math.random(), car.vz * 0.12 + (Math.random() - 0.5) * 3], life: 0.7, size: 0.9, grow: 2.6, tint: [0.95, 0.78, 0.62], alpha: 0.3 });
      if (car.drift && car.charge > 0.35) { const hot = car.charge > 0.8; particles.spawn(...at(r, -1.7, 0.2), { v: [car.vx * 0.3 + (Math.random() - 0.5) * 9, 3 + Math.random() * 5, car.vz * 0.3 + (Math.random() - 0.5) * 9], life: 0.28, size: 0.22, grow: 0, tint: hot ? [6, 1.4, 3.6] : [1.4, 4.2, 6], alpha: 1, fall: 25 }); }
      if (car.boost > 0) particles.spawn(...at(r * 0.45, -2.9, 0.5), { v: [car.vx * 0.35, 0.5, car.vz * 0.35], life: 0.22, size: 0.45, grow: 1.4, tint: [2.2, 1.1, 3.2], alpha: 0.4 });
    }
  }

  const cells = [...$('cells').children];
  let frames = 0, slow = 0, fps = 0, told = 0, tally = performance.now();
  function screens(input, now) {
    $('speed').textContent = Math.round(Math.hypot(car.vx, car.vz) * 2);
    cells.forEach((el, i) => { const f = Math.min(1, Math.max(0, car.nitro - i)); el.style.setProperty('--full', `${f * 100}%`); el.classList.toggle('ready', f === 1); });
    document.body.classList.toggle('boosting', car.boost > 0);
    if (now - told > 100) {
      told = now;
      phones.tell(SEAT, { nitro: +car.nitro.toFixed(2), boost: car.boost > 0, drift: car.drift !== 0, waiting });
      if (!document.body.classList.contains('quiet')) {
        const s = phones.stats(SEAT), ms = (v) => (v == null ? '–' : `${v.toFixed(0)} ms`);
        const rows = [['Phone', s ? (phones.input(SEAT).live ? 'live' : 'silent') : 'none'], ['There and back', ms(s?.rtt)], ['Worst', ms(s?.worst)], ['Updates', s ? `${s.rate}/s` : '–'], ['Steering', input.steer.toFixed(2)], ['Gas / brake', `${+input.gas} / ${+input.brake}`], ['Game', `${fps} fps`], ['Drawing', renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL']];
        $('debug').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
      }
    }
    frames++;
    if (now - tally >= 1000) {
      fps = Math.round(frames * 1000 / (now - tally));
      // Too slow for three seconds in a row: draw fewer pixels rather than fewer frames.
      slow = fps < 52 && fps > 20 && !document.hidden ? slow + 1 : 0;
      if (slow >= 3 && sharpness > 0.7) { sharpness = Math.max(0.7, sharpness * 0.85); slow = 0; fit(); }
      frames = 0; tally = now;
    }
  }

  let last = performance.now(), owed = 0, clock = 0, hitAt = -1;
  const was = { x: 0, y: 0, z: 0, heading: 0 }, shown = Object.create(car);
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now; clock += dt; owed += dt;
    const input = readInput(dt);
    while (owed >= STEP) {
      for (const k in was) was[k] = car[k];
      car.step(input, desk.solids, STEP);
      desk.update(car, STEP, clock, hear);
      owed -= STEP;
    }
    for (const e of car.events.splice(0)) {
      if (e.type === 'hit' && clock - hitAt < 0.15) continue;
      if (e.type === 'hit') hitAt = clock;
      react(e);
    }
    // Draw between the last two physics steps, so motion is smooth at any refresh rate.
    const mixIn = owed / STEP, jumped = Math.hypot(car.x - was.x, car.z - was.z) > 3 || Math.abs(car.y - was.y) > 3;
    for (const k in was) shown[k] = jumped ? car[k] : was[k] + (car[k] - was[k]) * mixIn;
    model.update(shown, input, dt);
    leaveTraces(input, dt);
    particles.update(dt);
    skids.now.value = clock;
    lens.focus.value = chase.update(shown, dt, waiting) + 1.5;
    lens.rush.value += ((car.boost > 0 ? 1 : Math.max(0, Math.hypot(car.vx, car.vz) / 46 - 0.75) * 0.6) - lens.rush.value) * (1 - Math.exp(-6 * dt));
    sound.update(car, input.gas && !waiting);
    screens(input, now);
    lens.pipeline.render();
  }
  frame(last);
  renderer.setAnimationLoop(frame);
  $('status').textContent = '';
  if (import.meta.env.DEV) window.game = { car, desk, phones, renderer, scene, camera, chase, THREE, go, frame };
}

async function showLink() {
  const links = await (await fetch('/api/join')).json();
  let i = 0;
  const show = () => { $('qr').innerHTML = links[i].qr; $('link').textContent = links[i].link; };
  if (!links.length) { $('link').textContent = 'This laptop is not on a network. Connect to Wi-Fi and reload.'; return; }
  $('other').hidden = links.length < 2;
  $('other').onclick = () => { i = (i + 1) % links.length; show(); };
  show();
}

showLink().catch(() => { $('link').textContent = 'The game server is not answering. Is it still running?'; });
start().catch((e) => { console.error(e); $('status').textContent = `The game could not start: ${e.message}`; });
