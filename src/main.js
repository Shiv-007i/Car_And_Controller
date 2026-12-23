import * as THREE from 'three/webgpu';
import { BUTTON, PhoneHost } from '../kit/host.js';
import { help } from './assist.js';
import { Car, NITRO_CELLS } from './car.js';
import { buildCar } from './car-model.js';
import { ChaseCamera } from './chase-camera.js';
import { Particles, Skids, buildLens } from './effects.js';
import { KeyboardInput } from './keyboard-input.js';
import { Sound } from './sound.js';
import { Race, clockText } from './race.js';
import { deskTrack } from './track.js';
import { buildDesk } from './world/desk.js';

const $ = (id) => document.getElementById(id);
const STEP = 1 / 120;
const SEAT = 0;
const RECORD = 'tilt-race-best-lap';

const phones = new PhoneHost({ players: 1 });

async function start() {
  await Promise.all([document.fonts.load('600 40px "Barlow Condensed"'), document.fonts.load('700 italic 40px "Barlow Condensed"')]);
  const renderer = new THREE.WebGPURenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance', forceWebGL: new URLSearchParams(location.search).has('webgl') });
  await renderer.init();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.82;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, 0.5, 1200);
  const track = deskTrack(), desk = buildDesk(scene, renderer, track), race = new Race(track);
  const car = new Car(race.grid()), model = buildCar('#1F6FEB', 1);
  scene.add(model.root);
  const particles = new Particles(scene), skids = new Skids(scene), chase = new ChaseCamera(camera, desk.solids, desk.dominoes);
  const lens = buildLens(renderer, scene, camera);
  const keys = new KeyboardInput(), sound = new Sound();

  let sharpness = Math.min(devicePixelRatio, 1.5);
  const fit = () => {
    renderer.setPixelRatio(sharpness);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', fit);
  fit();

  let phoneLost = false, toastTimer, record = Infinity, before = Infinity;
  try { record = Number(localStorage.getItem(RECORD)) || Infinity; } catch { /* private window: nothing is remembered */ }
  const toast = (text, ms = 1300) => { const t = $('toast'); t.textContent = text; t.classList.remove('on'); t.style.animationDuration = `${ms}ms`; void t.offsetWidth; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms); };

  function show() {
    document.body.dataset.phase = race.phase === 'lights' ? 'racing' : race.phase;
    $('laps').textContent = `${race.laps} ${race.laps === 1 ? 'lap' : 'laps'}`;
    $('record').textContent = record < Infinity ? `Best lap ${clockText(record)}` : 'No best lap yet. Set the first one.';
  }
  const place = () => { car.reset(race.grid()); skids.lift(); chase.angle = null; };
  function startRace() {
    before = record;
    race.start(); car.nitro = NITRO_CELLS; place(); show();
    $('lights').className = 'on';
    for (const l of $('lights').children) l.className = '';
    document.activeElement?.blur();
  }
  const restartLap = (why) => { race.restartLap(); place(); toast(why, 1800); };
  const quit = () => { race.toMenu(); place(); show(); $('lights').className = ''; };
  const changeLaps = (by) => { race.setLaps(race.laps + by); show(); };
  $('fewer').onclick = () => changeLaps(-1);
  $('more').onclick = () => changeLaps(1);
  $('start').onclick = $('again').onclick = startRace;
  $('menu').onclick = quit;

  const nitro = () => { if (race.phase === 'racing' && !car.fireNitro() && car.boost <= 0.3) toast('Drift to refill nitro'); };
  keys.onPress = (code, action) => {
    sound.unlock();
    const resting = race.phase === 'menu' || (race.phase === 'done' && doneFor > 1);
    if (code === 'KeyH') document.body.classList.toggle('quiet');
    else if (code === 'KeyM') toast(sound.toggle() ? 'Sound off' : 'Sound on');
    else if (code === 'Escape' && race.phase !== 'menu') quit();
    else if (code === 'KeyR' && race.phase === 'racing') restartLap(`Lap ${race.lap} again`);
    else if (code.startsWith('Shift')) nitro();
    else if (resting && (code === 'Enter' || action === 'gas')) startRace();
    else if (race.phase === 'menu' && (action === 'left' || action === 'right')) changeLaps(action === 'left' ? -1 : 1);
    else if (action) phoneLost = false;
  };
  addEventListener('pointerdown', () => sound.unlock());
  const joined = (on) => { document.body.classList.toggle('with-phone', on); };
  phones.addEventListener('join', (e) => { phoneLost = false; joined(true); sound.play('join'); toast(e.detail.back ? 'Welcome back' : 'Phone connected'); phones.buzz(SEAT, [30, 40, 60]); });
  if (phones.seats.size) joined(true); // a phone can be quicker than the desk
  phones.addEventListener('leave', () => { phoneLost = race.phase === 'racing'; joined(false); toast('Phone lost. Car stopping'); });
  phones.addEventListener('shake', nitro);
  phones.addEventListener('replaced', () => { $('status').textContent = 'The game is open in another tab. Close that one, then reload this page.'; });

  let held = 0;
  function readInput(dt) {
    const k = keys.read(dt), p = phones.input(SEAT), now = p?.buttons ?? 0, pressed = now & ~held;
    held = now;
    if (race.phase === 'menu' || (race.phase === 'done' && doneFor > 1)) {
      if (pressed & BUTTON.A) startRace();
      if (pressed & BUTTON.D) changeLaps(-1);
      if (pressed & BUTTON.E) changeLaps(1);
    } else if (pressed & BUTTON.C && race.phase === 'racing') restartLap(`Lap ${race.lap} again`);
    const input = { steer: k.steer || p?.x || 0, gas: k.gas || (now & BUTTON.A) > 0, brake: k.brake || (now & BUTTON.B) > 0, drift: k.drift };
    if (race.phase === 'racing') {
      // A car whose phone went quiet brakes to a stop instead of rolling off the desk.
      if (!k.active && (phoneLost || (p && !p.live)) && car.speed > 2) input.brake = true;
      return input;
    }
    // On the grid the wheels turn but the pedals do nothing. After the finish the car rolls to a stop.
    return { steer: input.steer, gas: false, brake: race.phase === 'done' && car.speed > 2, drift: false };
  }

  const BUZZ = { hit: (p) => 30 + p * 90, land: (p) => 20 + p * 60, nitro: () => [25, 25, 60], knock: () => 18, driftBoost: () => [15, 20, 35], drift: () => 12 };
  function hear(type, power = 1, n = 0) {
    sound.play(type, power, n);
    if (BUZZ[type]) phones.buzz(SEAT, BUZZ[type](power));
    if (type === 'knock') chase.kick(0.12);
  }
  function react({ type, power }) {
    hear(type, power);
    if (type === 'hit') { chase.kick(0.25 + power * 0.6); model.springs.kick(power * 4); burst(10, 5, [1, 0.8, 0.5], 0.7); }
    if (type === 'land') { chase.kick(power * 0.45); model.springs.kick(1.5 + power * 4); burst(16, 7, [0.86, 0.66, 0.5], 0.35); }
    if (type === 'nitro') chase.kick(0.3);
    if (type === 'driftBoost') toast(power > 0.8 ? 'Perfect drift' : 'Drift boost');
    if (type === 'fell') { if (race.phase === 'racing') restartLap(`You fell off! Lap ${race.lap} again`); else place(); }
  }
  function report(e) {
    if (e.type === 'light') { $('lights').children[e.n - 1].className = 'red'; sound.play('light'); phones.buzz(SEAT, 45); return; }
    if (e.type === 'go') { for (const l of $('lights').children) l.className = 'green'; $('lights').className = ''; sound.play('go'); toast('Go!'); phones.buzz(SEAT, 220); return; }
    if (e.type === 'skipped') { toast('You missed part of the track', 2000); phones.buzz(SEAT, 80); return; }
    if (e.type === 'missed') { toast('You missed the track. Lap not counted', 2800); sound.play('miss'); phones.buzz(SEAT, [90, 60, 90]); return; }
    // A finished lap, maybe the last.
    const isRecord = e.time < record;
    if (isRecord) { record = e.time; try { localStorage.setItem(RECORD, record); } catch { /* not remembered */ } }
    $('last').textContent = `Last ${clockText(e.time)}`;
    phones.buzz(SEAT, [40, 40, 40]);
    sound.play(e.type);
    if (e.type === 'lap') { toast(isRecord ? `Best lap! ${clockText(e.time)}` : e.left === 1 ? 'Last lap' : `${e.left} laps to go`); return; }
    doneFor = 0;
    const best = Math.min(...race.times);
    $('total').textContent = clockText(race.clock);
    $('times').replaceChildren(...race.times.map((t, i) => {
      const li = document.createElement('li');
      li.className = t === best ? 'best' : '';
      li.innerHTML = `<span>Lap ${i + 1}</span><span>${t === best && best < before ? 'New record ' : ''}${clockText(t)}</span>`;
      return li;
    }));
    show();
  }
  function burst(n, speed, tint, alpha) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = speed * (0.4 + Math.random()); particles.spawn(car.x, car.y + 0.3, car.z, { v: [Math.sin(a) * s, 1 + Math.random() * 3, Math.cos(a) * s], tint, alpha, life: 0.45 + Math.random() * 0.3, size: 0.7 }); }
  }

  // Each key under the wheels knocks one of the springs.
  const rattle = () => model.springs.kick((Math.random() - 0.3) * 1.7, Math.floor(Math.random() * 4));

  let trail = 0;
  function leaveTraces(input, dt) {
    const s = Math.sin(car.heading), c = Math.cos(car.heading);
    const at = (r, f, up) => [car.x - c * r + s * f, car.y + up, car.z + s * r + c * f];
    const sliding = car.grounded && (car.sliding || Math.abs(car.side) > 7 || (input.brake && !input.gas && car.speed > 12));
    if (sliding) { skids.lay(0, ...at(-0.98, -1.35, 0)); skids.lay(1, ...at(0.98, -1.35, 0)); } else skids.lift();
    trail += dt;
    if (trail < 0.016) return;
    trail = 0;
    for (const r of [-0.95, 0.95]) {
      if (sliding && Math.random() < 0.75) particles.spawn(...at(r, -1.6, 0.35), { v: [car.vx * 0.12 + (Math.random() - 0.5) * 3, 1.2 + Math.random(), car.vz * 0.12 + (Math.random() - 0.5) * 3], life: 0.8, size: 1 + Math.abs(car.slip) * 0.9, grow: 3, tint: [0.97, 0.86, 0.76], alpha: 0.3 + Math.abs(car.slip) * 0.35 });
      if (car.drift && car.charge > 0.35) { const hot = car.charge > 0.8; particles.spawn(...at(r, -1.7, 0.2), { v: [car.vx * 0.3 + (Math.random() - 0.5) * 9, 3 + Math.random() * 5, car.vz * 0.3 + (Math.random() - 0.5) * 9], life: 0.28, size: 0.22, grow: 0, tint: hot ? [6, 1.4, 3.6] : [1.4, 4.2, 6], alpha: 1, fall: 25 }); }
      if (car.boost > 0) particles.spawn(...at(r * 0.45, -2.9, 0.5), { v: [car.vx * 0.35, 0.5, car.vz * 0.35], life: 0.22, size: 0.45, grow: 1.4, tint: [2.2, 1.1, 3.2], alpha: 0.4 });
    }
  }

  const cells = [...$('cells').children];
  let frames = 0, slow = 0, fps = 0, told = 0, tally = performance.now();
  function screens(input, now) {
    if (race.phase !== 'menu') {
      $('lap').textContent = `Lap ${race.lap}/${race.laps}`;
      $('clock').textContent = race.phase === 'lights' ? '0:00.00' : clockText(race.clock - race.lapStart);
      $('clock').classList.toggle('void', race.missed);
      if (race.phase === 'lights') $('last').textContent = record < Infinity ? `Best ${clockText(record)}` : '';
    }
    $('slide').classList.toggle('on', car.drift !== 0);
    if (car.drift) {
      $('slide').firstChild.textContent = `Drift ${car.driftTime.toFixed(1)}s`;
      $('slide').style.setProperty('--full', `${car.charge * 100}%`);
      $('slide').style.setProperty('--heat', car.charge > 0.8 ? '#ff4fa0' : '#7fe3ff');
    }
    $('speed').textContent = Math.round(Math.hypot(car.vx, car.vz) * 2);
    cells.forEach((el, i) => { const f = Math.min(1, Math.max(0, car.nitro - i)); el.style.setProperty('--full', `${f * 100}%`); el.classList.toggle('ready', f === 1); });
    document.body.classList.toggle('boosting', car.boost > 0);
    if (now - told > 100) {
      told = now;
      phones.tell(SEAT, { nitro: +car.nitro.toFixed(2), boost: car.boost > 0, phase: race.phase, laps: race.laps, lap: race.lap, missed: race.missed, lit: race.lit, best: race.phase === 'done' ? clockText(Math.min(...race.times)) : '' });
      if (!document.body.classList.contains('quiet')) {
        const s = phones.stats(SEAT), ms = (v) => (v == null ? '–' : `${v.toFixed(0)} ms`);
        const rows = [['Phone', s ? (phones.input(SEAT).live ? 'live' : 'silent') : 'none'], ['There and back', ms(s?.rtt)], ['Worst', ms(s?.worst)], ['Updates', s ? `${s.rate}/s` : '–'], ['Route', s ? (s.direct ? 'direct' : 'via server') : '–'], ['Steering', input.steer.toFixed(2)], ['Gas / brake', `${+input.gas} / ${+input.brake}`], ['Game', `${fps} fps`], ['Slip angle', `${(Math.abs(car.slip) * 57.3).toFixed(0)}°`], ['Drawing', renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL']];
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

  let last = performance.now(), owed = 0, clock = 0, hitAt = -1, doneFor = 0, nagged = 0;
  const was = { x: 0, y: 0, z: 0, heading: 0 }, shown = Object.create(car);
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now; clock += dt; owed += dt; doneFor += dt;
    const input = readInput(dt);
    while (owed >= STEP) {
      for (const k in was) was[k] = car[k];
      car.step({ ...input, steer: help(input.steer, car, race) }, desk.solids, STEP);
      race.step(car, STEP);
      car.onRoad = race.phase !== 'racing' || race.off < track.half + 1.5;
      desk.update(car, STEP, clock, hear, rattle);
      owed -= STEP;
    }
    for (const e of car.events.splice(0)) {
      if (e.type === 'hit' && clock - hitAt < 0.15) continue;
      if (e.type === 'hit') hitAt = clock;
      react(e);
    }
    race.events.splice(0).forEach(report);
    if (clock - nagged > 2.5 && (race.wrong > 0.8 || race.lost > 1.8)) { nagged = clock; toast(race.wrong > 0.8 ? 'Wrong way' : 'Get back on the track'); }
    // Draw between the last two physics steps, so motion is smooth at any refresh rate.
    const mixIn = owed / STEP, jumped = Math.hypot(car.x - was.x, car.z - was.z) > 3 || Math.abs(car.y - was.y) > 3;
    for (const k in was) shown[k] = jumped ? car[k] : was[k] + (car[k] - was[k]) * mixIn;
    model.update(shown, input, dt);
    leaveTraces(input, dt);
    particles.update(dt);
    skids.now.value = clock;
    lens.focus.value = race.phase === 'menu' ? chase.tour(track, clock) : chase.update(shown, dt) + 1.5;
    lens.rush.value += ((car.boost > 0 ? 1 : Math.max(0, Math.hypot(car.vx, car.vz) / 46 - 0.75) * 0.6) - lens.rush.value) * (1 - Math.exp(-6 * dt));
    sound.update(car, input.gas, race.phase === 'menu');
    screens(input, now);
    lens.pipeline.render();
  }
  show();
  frame(last);
  renderer.setAnimationLoop(frame);
  $('status').textContent = '';
  $('start').disabled = false;
  if (import.meta.env.DEV) {
    window.game = { car, desk, race, track, phones, renderer, scene, camera, chase, model, startRace };
    // Lets test/phone-tab.js see the road, and keeps a diary for whoever is watching.
    const news = new BroadcastChannel('tilt-test'), diary = window.diary = [];
    const report = car.emit.bind(car);
    car.emit = (type, power) => { diary.push({ t: +race.clock.toFixed(2), lap: race.lap, type, power, x: Math.round(car.x), z: Math.round(car.z) }); report(type, power); };
    setInterval(() => news.postMessage({ phase: race.phase, laps: race.laps, lap: race.lap, mark: race.mark, off: race.off, times: race.times, car: { x: car.x, z: car.z, vx: car.vx, vz: car.vz, heading: car.heading, sliding: car.sliding, drift: car.drift, slip: car.slip, boost: car.boost, nitro: car.nitro } }), 16);
  }
}

async function showLink(room) {
  const { online, links } = await (await fetch(`/api/join?room=${room}`)).json();
  let i = 0;
  const show = () => { $('qr').innerHTML = links[i].qr; $('link').textContent = online ? '' : links[i].link; };
  if (!links.length) { $('link').textContent = 'This laptop is not on a network. Connect to Wi-Fi and reload.'; return; }
  $('warning').hidden = $('help').hidden = online;
  $('typed').hidden = !online;
  $('site').textContent = `${location.host}/play`;
  $('code').textContent = room;
  $('other').hidden = links.length < 2;
  $('other').onclick = () => { i = (i + 1) % links.length; show(); };
  show();
}

phones.addEventListener('room', (e) => showLink(e.detail.room).catch(() => { $('link').textContent = 'The game server is not answering. Reload the page to try again.'; }));
phones.addEventListener('busy', () => { $('link').textContent = 'Too many people are playing right now. You can still drive with the keyboard.'; });
start().catch((e) => { console.error(e); $('status').textContent = `The game could not start: ${e.message}`; });
