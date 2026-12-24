import { BUTTON, PhoneHost } from '../kit/host.js';
import { TUNE } from './car.js';
import { CARS } from './cars/index.js';
import { Engine } from './engine.js';
import { Field } from './field.js';
import { Recorder, loadBest, saveBest } from './ghost.js';
import { KeyboardInput } from './keyboard-input.js';
import { MAPS } from './maps/index.js';
import { Room } from './net/room.js';
import { Q, choose } from './quality.js';
import { clockText } from './race.js';
import { $, MiniMap, Tags, buildTracks, goTo, lightsGo, lightsOut, lightsUp, screen, showHud, showLaps, showLobby, showSetup, showSpeed, showTable, toast } from './screens.js';
import { Sound } from './sound.js';

const SEAT = 0, IDS = Object.keys(CARS), TRACKS = Object.keys(MAPS), SAVED = 'tilt-choice';
const phones = new PhoneHost({ players: 1 }), engine = new Engine(), keys = new KeyboardInput(), sound = new Sound(), tags = new Tags();

const pick = { name: '', car: 'roadster', map: 'desk', laps: 2, rivals: 3 };
try { Object.assign(pick, JSON.parse(localStorage.getItem(SAVED))); } catch { /* first visit */ }
if (!CARS[pick.car]) pick.car = 'roadster';
if (!MAPS[pick.map]) pick.map = 'desk';
const remember = () => { try { localStorage.setItem(SAVED, JSON.stringify(pick)); } catch { /* not remembered */ } };

let mode = 'demo'; // demo, best, online
let field = null, room = null, minimap = null, ghost = null, recorder = new Recorder(), best = null;
let clock = 0, doneFor = 0, input = {}, busy = 0, weaker = false, finished = [], lastRecord = null;
const racing = () => screen() === 'race';

// ---------- worlds ----------

let wanted = null, loading = Promise.resolve();
/** Load a track, one at a time. Asking for another one while loading skips those in between. */
function loadTrack(id, again = false) {
  wanted = id;
  loading = loading.then(async () => {
    if (wanted !== id || (!again && engine.world?.map.id === id)) return;
    busy++;
    $('busy').textContent = engine.world ? `Setting up ${MAPS[id].name}…` : '';
    await new Promise((r) => setTimeout(r, 30)); // let the words appear before the hard work
    try { await engine.load(id); field = null; minimap = new MiniMap(engine.world.track); } finally { busy--; $('busy').textContent = ''; }
  });
  return loading;
}
function newField(laps) { field?.clear(); field = new Field(engine.world, laps); return field; }
/** In the menus: your car on the start line, waiting. */
function parade() {
  if (!engine.world || racing()) return;
  newField(1).add({ id: 0, name: pick.name, car: room?.me?.car ?? pick.car, kind: 'me', alone: true });
  engine.skids.lift();
}
async function preview() { await loadTrack(room?.state?.map ?? pick.map); parade(); }

// ---------- racing ----------

function show(lap = false) { document.body.classList.toggle('alone', field.racers.filter((r) => r.kind !== 'ghost').length < 2); lightsOut(); finished = []; lastRecord = null; doneFor = 0; engine.chase.reset(); engine.skids.lift(); goTo('race'); }

async function driveAlone() {
  await loadTrack(pick.map);
  sound.unlock();
  const f = newField(mode === 'best' ? Infinity : pick.laps), rivals = mode === 'best' ? 0 : pick.rivals;
  best = loadBest(pick.map);
  const cars = IDS.filter((c) => c !== pick.car);
  for (let i = 0; i < rivals; i++) { const r = f.add({ id: i + 1, name: '', car: cars[i], kind: 'bot', place: i }); r.name = r.bot.constructor.name(i * 5 + Math.floor(clock)); }
  f.add({ id: 0, name: pick.name || 'You', car: pick.car, kind: 'me', place: rivals, alone: !rivals });
  ghost = mode === 'best' && best ? f.add({ id: 99, name: 'Ghost', car: best.car in CARS ? best.car : pick.car, kind: 'ghost' }) : null;
  recorder.start();
  f.start();
  show();
  if (mode === 'best') toast(best ? `Beat ${clockText(best.time)}` : 'Set your first lap', 1800);
}

async function driveOnline(s) {
  if (!s.seats.some((p) => p.id === s.you && p.racing)) return; // came too late for this one
  await loadTrack(s.map);
  if (room?.state?.phase !== 'loading' && room?.state?.phase !== 'racing') return;
  const f = newField(s.laps);
  best = null; ghost = null;
  // The front row goes to the computers, people start behind them.
  const grid = [...s.seats.filter((p) => p.racing)].sort((a, b) => b.bot - a.bot || a.id - b.id);
  grid.forEach((p, place) => f.add({ id: p.id, name: p.name, car: p.car, kind: p.id === s.you ? 'me' : p.bot && room.leads ? 'bot' : 'far', place, rival: room.rivals.get(p.id) }));
  recorder.start();
  room.say({ t: 'loaded' });
  if (room.state.phase === 'racing') lineUp();
}
function lineUp() {
  if (!field?.me || field.lined === room.state.startAt) return;
  field.lined = room.state.startAt;
  field.start(Math.max(0, (room.state.startAt - room.now()) / 1000 - 2.9)); // the lights take 2.9 seconds
  show();
}

function restart(why) {
  const { race, body } = field.me;
  race.restartLap();
  body.reset(race.grid());
  engine.skids.lift(); engine.chase.reset(); recorder.start();
  toast(why, 1800);
}

function raceNews(r, e) {
  if (r !== field.me) { if (e.type === 'finish') home(r); return; }
  const buzz = (p) => phones.buzz(SEAT, p);
  if (e.type === 'light') { lightsUp(e.n); sound.play('light'); buzz(45); return; }
  if (e.type === 'go') { lightsGo(); sound.play('go'); toast('Go!'); buzz(220); recorder.start(); return; }
  if (e.type === 'skipped') { toast('You missed part of the track', 2000); buzz(80); return; }
  if (e.type === 'missed') { toast('You missed the track. Lap not counted', 2800); sound.play('miss'); buzz([90, 60, 90]); recorder.start(); return; }
  buzz([40, 40, 40]);
  sound.play(e.type);
  // Only laps without help from others' slipstream can become your ghost.
  const alone = field.racers.every((x) => x === r || x.kind === 'ghost'), old = best?.time ?? Infinity, record = alone && e.time < old;
  if (record) { const b = recorder.best(e.time, r.car); saveBest(engine.world.map.id, b); best = loadBest(engine.world.map.id) ?? best; lastRecord = e.time; if (mode === 'best') { if (ghost) field.drop(ghost); ghost = field.add({ id: 99, name: 'Ghost', car: r.car, kind: 'ghost' }); } }
  recorder.start();
  if (e.type === 'lap') toast(mode === 'best' ? (record ? (old < Infinity ? `New best! ${clockText(e.time)}` : `First time set: ${clockText(e.time)}`) : `${clockText(e.time)}, ${(e.time - old).toFixed(2)} s behind`) : record ? `Best lap! ${clockText(e.time)}` : e.left === 1 ? 'Last lap' : `${e.left} laps to go`, 1900);
  else home(r);
}
/** Someone driven on this computer crossed the line for the last time. */
function home(r) {
  if (r.done) return;
  r.done = true;
  if (mode === 'online') room.say({ t: 'done', id: r.id, time: r.race.clock, best: Math.min(...r.race.times) }); else finished.push(r.id);
  if (r === field.me) { doneFor = 0; const n = field.order(mode === 'online' ? room.state.results.map((x) => x.id) : finished).indexOf(r) + 1; toast(field.racers.length > 1 ? `Finished ${n}${['th', 'st', 'nd', 'rd'][n] ?? 'th'}!` : 'Finished!', 2200); }
}
function results() {
  const { me } = field;
  if (mode === 'online') {
    const s = room.state;
    $('results-title').textContent = s.results[0]?.id === s.you ? 'You win!' : 'Results';
    showTable(s.results.map((x) => ({ ...x, mine: x.id === s.you })));
    $('results-news').textContent = room.leads ? '' : 'The host starts the next race.';
    $('again').hidden = !room.leads; $('again').textContent = 'Back to the room';
  } else {
    const order = field.order(finished), rows = order.map((r) => ({ name: r.name, car: r.car, mine: r === me, time: r.done ? r.race.clock : null, best: r.race.times.length ? Math.min(...r.race.times) : null }));
    $('results-title').textContent = order.length > 1 ? (order[0] === me ? 'You win!' : `You came ${order.indexOf(me) + 1}${['th', 'st', 'nd', 'rd'][order.indexOf(me) + 1] ?? 'th'}`) : clockText(me.race.clock);
    if (order.length > 1) showTable(rows); else showLaps(me.race.times, lastRecord);
    $('results-news').textContent = lastRecord ? 'New record. Your ghost is waiting in Personal best.' : '';
    $('again').hidden = false; $('again').textContent = 'Race again';
  }
  goTo('results');
  doneFor = 0;
}

const BUZZ = { hit: (p) => 30 + p * 90, bump: (p) => 30 + p * 80, land: (p) => 20 + p * 60, nitro: () => [25, 25, 60], pad: () => 45, knock: () => 18, driftBoost: () => [15, 20, 35], drift: () => 12 };
let hitAt = -1;
function hear(type, power = 1, n = 0) {
  sound.play(type, power, n);
  if (BUZZ[type]) phones.buzz(SEAT, BUZZ[type](power));
  if (type === 'knock') engine.chase.kick(0.12);
}
function carNews(r, { type, power }) {
  if (r !== field.me || !racing()) return;
  if (type === 'hit' || type === 'bump') { if (clock - hitAt < 0.15) return; hitAt = clock; }
  hear(type, power);
  const { chase } = engine, kick = (k) => r.model.springs.kick(k), at = r.body;
  const burst = (n, speed, tint, alpha) => { for (let i = 0; i < n * Q.bits; i++) { const a = Math.random() * 6.28, s = speed * (0.4 + Math.random()); engine.particles.spawn(at.x, at.y + 0.3, at.z, { v: [Math.sin(a) * s, 1 + Math.random() * 3, Math.cos(a) * s], tint, alpha, life: 0.45 + Math.random() * 0.3, size: 0.7 }); } };
  if (type === 'hit' || type === 'bump') { chase.kick(0.25 + power * 0.6); kick(power * 4); burst(10, 5, [1, 0.8, 0.5], 0.7); }
  if (type === 'land') { chase.kick(power * 0.45); kick(1.5 + power * 4); burst(16, 7, [0.9, 0.8, 0.7], 0.35); }
  if (type === 'nitro' || type === 'pad') chase.kick(0.3);
  if (type === 'driftBoost') toast(power > 0.8 ? 'Perfect drift' : 'Drift boost');
  if (type === 'fell') { if (r.race.phase === 'racing') restart(`You fell off! Lap ${r.race.lap} again`); else r.body.reset(r.race.grid()); }
}
const rattle = () => field.me?.model.springs.kick((Math.random() - 0.3) * 1.7, Math.floor(Math.random() * 4));

let trail = 0;
function leaveTraces(dt) {
  trail += dt;
  const puff = trail > 0.016;
  if (puff) trail = 0;
  for (const r of field.racers) {
    const c = r.seen, mine = r === field.me;
    if (r.kind === 'ghost' || c.x === undefined || (!mine && Math.hypot(c.x - field.me.seen.x, c.z - field.me.seen.z) > 80)) continue;
    const s = Math.sin(c.heading), k = Math.cos(c.heading), at = (x, f, up) => [c.x - k * x + s * f, c.y + up, c.z + s * x + k * f];
    const sliding = c.grounded && (c.sliding || Math.abs(c.side) > 7 || (r.input.brake && !r.input.gas && c.speed > 12)), slip = Math.abs(c.slip);
    if (mine) { if (sliding) { engine.skids.lay(0, ...at(-0.98, -1.35, 0)); engine.skids.lay(1, ...at(0.98, -1.35, 0)); } else engine.skids.lift(); }
    if (!puff) continue;
    for (const x of [-0.95, 0.95]) {
      if (sliding && Math.random() < 0.75 * Q.bits) engine.particles.spawn(...at(x, -1.6, 0.35), { v: [c.vx * 0.12 + (Math.random() - 0.5) * 3, 1.2 + Math.random(), c.vz * 0.12 + (Math.random() - 0.5) * 3], life: 0.8, size: 1 + slip * 0.9, grow: 3, tint: [0.97, 0.9, 0.84], alpha: 0.3 + slip * 0.35 });
      if (mine && c.drift && c.charge > 0.35) { const hot = c.charge > 0.8; engine.particles.spawn(...at(x, -1.7, 0.2), { v: [c.vx * 0.3 + (Math.random() - 0.5) * 9, 3 + Math.random() * 5, c.vz * 0.3 + (Math.random() - 0.5) * 9], life: 0.28, size: 0.22, grow: 0, tint: hot ? [6, 1.4, 3.6] : [1.4, 4.2, 6], alpha: 1, fall: 25 }); }
      if (c.boost > 0) engine.particles.spawn(...at(x * 0.45, -2.9, 0.5), { v: [c.vx * 0.35, 0.5, c.vz * 0.35], life: 0.22, size: 0.45, grow: 1.4, tint: [2.2, 1.1, 3.2], alpha: 0.4 });
    }
  }
}

// ---------- controls ----------

function nitro() { const { body, race } = field.me; if (race.phase === 'racing' && !body.fireNitro() && body.boost <= 0.3) toast('Drift to refill nitro'); }
/** The one big button of the screen we are on. */
function primary() {
  if (busy) return;
  sound.unlock();
  const s = screen();
  if (s === 'home') ($('invited').hidden ? $('to-online') : $('invited')).click();
  else if (s === 'online') $('quick').click();
  else if (s === 'garage') $('drive').click();
  else if (s === 'lobby' && !$('ready').hidden) $('ready').click();
  else if (s === 'results' && doneFor > 1.2 && !$('again').hidden) $('again').click();
}
function back() {
  const s = screen();
  if (s === 'race') { if (mode === 'online') leaveRoom(); else openGarage(mode); } else if (s === 'garage' || s === 'online') goTo('home'); else if (s === 'lobby') leaveRoom(); else if (s === 'results') $('leave').click();
}
function changeCar(by) {
  if (racing()) return;
  const taken = room?.state ? room.state.seats.filter((x) => !x.bot && x.id !== room.state.you).map((x) => x.car) : [], now = room?.me?.car ?? pick.car;
  let i = IDS.indexOf(now);
  do i = (i + by + IDS.length) % IDS.length; while (taken.includes(IDS[i]) && IDS[i] !== now);
  pick.car = IDS[i];
  remember();
  if (room) room.say({ t: 'car', car: pick.car }); else { setup(); parade(); }
}

keys.onPress = (code, action) => {
  sound.unlock();
  if (code === 'KeyM') return mute();
  if (code === 'Escape') return back();
  if (racing()) {
    if (code === 'KeyH') document.body.classList.toggle('numbers');
    else if (code === 'KeyR' && field.me.race.phase === 'racing') restart(`Lap ${field.me.race.lap} again`);
    else if (code.startsWith('Shift')) nitro();
  } else if (code === 'Enter') primary();
  else if (action === 'left' || action === 'right') changeCar(action === 'left' ? -1 : 1);
};
function mute() { const off = sound.toggle(); $('mute').textContent = off ? 'Sound off' : 'Sound on'; if (racing()) toast(off ? 'Sound off' : 'Sound on'); }
addEventListener('pointerdown', () => sound.unlock());

let held = 0, phoneLost = false;
function readInput(dt) {
  const k = keys.read(dt), p = phones.input(SEAT), now = p?.buttons ?? 0, pressed = now & ~held;
  held = now;
  if (!racing()) {
    if (pressed & BUTTON.A) primary();
    if (pressed & BUTTON.D) changeCar(-1);
    if (pressed & BUTTON.E) changeCar(1);
    return { steer: Math.sin(clock * 1.1) * 0.6, gas: false, brake: false, drift: false };
  }
  if (pressed & BUTTON.F) nitro();
  if (pressed & BUTTON.C && field.me.race.phase === 'racing') restart(`Lap ${field.me.race.lap} again`);
  const drift = (now & BUTTON.G) > 0;
  const out = { steer: k.steer || p?.x || 0, gas: k.gas || (now & BUTTON.A) > 0 || drift, brake: k.brake || ((now & BUTTON.B) > 0 && !drift), drift: k.drift || drift };
  // A car whose phone went quiet brakes to a stop instead of driving on alone.
  if (!k.active && (phoneLost || (p && !p.live)) && field.me.body.speed > 2) out.brake = true;
  return out;
}

const withPhone = (on) => document.body.classList.toggle('with-phone', on);
phones.addEventListener('join', (e) => { phoneLost = false; withPhone(true); sound.play('join'); if (racing()) toast(e.detail.back ? 'Welcome back' : 'Phone connected'); phones.buzz(SEAT, [30, 40, 60]); });
phones.addEventListener('leave', () => { phoneLost = racing(); withPhone(false); if (racing()) toast('Phone lost. Car stopping'); });
phones.addEventListener('replaced', () => { $('busy').textContent = 'The phone moved to another tab of this game.'; });
phones.addEventListener('busy', () => { $('link').textContent = 'Too many phones are connected right now. You can still drive with the keyboard.'; });
phones.addEventListener('room', (e) => showLink(e.detail.room).catch(() => { $('link').textContent = 'The game server is not answering. Reload the page to try again.'; }));
async function showLink(code) {
  const { online, links } = await (await fetch(`/api/join?room=${code}`)).json();
  let i = 0;
  const put = () => { $('qr').innerHTML = links[i].qr; $('link').textContent = online ? '' : links[i].link; };
  if (!links.length) { $('link').textContent = 'This laptop is not on a network. Connect to Wi-Fi and reload.'; return; }
  $('warning').hidden = online; $('typed').hidden = !online;
  $('site').textContent = `${location.host}/play`; $('code').textContent = code;
  $('other').hidden = links.length < 2;
  $('other').onclick = () => { i = (i + 1) % links.length; put(); };
  put();
}

// ---------- menus ----------

const bestOf = (id) => loadBest(id)?.time;
function setup() { showSetup({ map: room?.state?.map ?? pick.map, car: room?.me?.car ?? pick.car, laps: room?.state?.laps ?? pick.laps, rivals: room?.state?.bots ?? pick.rivals, bests: bestOf }); }
function openGarage(how) {
  mode = how;
  $('garage-title').textContent = how === 'best' ? 'Personal best' : 'Demo drive';
  $('row-laps').hidden = $('row-rivals').hidden = how === 'best';
  $('drive').textContent = how === 'best' ? 'Chase your ghost' : 'Start';
  goTo('garage');
  setup();
  preview();
}
let soon;
buildTracks((id) => { pick.map = id; remember(); setup(); clearTimeout(soon); soon = setTimeout(preview, 250); });

$('name').value = pick.name;
$('name').oninput = () => { pick.name = $('name').value.trim(); remember(); };
$('to-demo').onclick = () => openGarage('demo');
$('to-best').onclick = () => openGarage('best');
$('to-online').onclick = () => { $('online-news').textContent = ''; goTo('online'); };
$('drive').onclick = () => driveAlone();
$('quick').onclick = () => enterRoom('quick');
$('create').onclick = () => enterRoom('new');
$('enter').onsubmit = (e) => { e.preventDefault(); const n = $('number').value.replace(/\D/g, ''); if (n.length === 6) enterRoom(n); else $('online-news').textContent = 'A room number has six digits.'; };
$('again').onclick = () => { if (mode === 'online') room.say({ t: 'again' }); else driveAlone(); };
$('leave').onclick = () => { if (mode === 'online') leaveRoom(); else openGarage(mode); };
$('ready').onclick = () => { if (room.leads) room.say({ t: 'go' }); else room.say({ t: 'ready', on: !room.me?.ready }); };
$('copy').onclick = async () => { const link = `${location.origin}/?race=${room.state.code}`; try { await navigator.clipboard.writeText(link); $('copy').textContent = 'Copied!'; } catch { prompt('Copy this link:', link); } setTimeout(() => { $('copy').textContent = 'Copy invite link'; }, 1600); };
$('mute').onclick = mute;
for (const b of document.querySelectorAll('.back')) b.onclick = back;
for (const b of document.querySelectorAll('.car-before')) b.onclick = () => changeCar(-1);
for (const b of document.querySelectorAll('.car-after')) b.onclick = () => changeCar(1);
const steps = (what, change) => { for (const b of document.querySelectorAll(`[data-${what}]`)) b.onclick = () => change(Number(b.dataset[what])); };
steps('laps', (by) => { if (room) room.say({ t: 'set', laps: room.state.laps + by }); else { pick.laps = Math.min(9, Math.max(1, pick.laps + by)); remember(); setup(); } });
steps('rivals', (by) => { if (room) room.say({ t: 'set', bots: room.state.bots + by }); else { pick.rivals = Math.min(7, Math.max(0, pick.rivals + by)); remember(); setup(); } });
steps('map', (by) => room?.say({ t: 'set', map: TRACKS[(TRACKS.indexOf(room.state.map) + by + TRACKS.length) % TRACKS.length] }));
$('graphics').onchange = async () => { choose($('graphics').value === 'auto' ? 'auto' : Number($('graphics').value)); await loadTrack(engine.world.map.id, true); parade(); };

// ---------- online ----------

const WHY = { room: 'There is no room with that number. It may have closed.', full: 'That room is full.', busy: 'All rooms are in use. Try again in a minute.', lost: 'The connection was lost.', elsewhere: 'You opened this room somewhere else.' };
function enterRoom(where) {
  if (room) return;
  mode = 'online';
  $('online-news').textContent = 'Connecting…';
  room = new Room({ name: pick.name, car: pick.car, where });
  room.addEventListener('end', (e) => { room = null; mode = 'demo'; $('online-news').textContent = WHY[e.detail.why] ?? WHY.lost; goTo('online'); preview(); });
  room.addEventListener('line', (e) => { if (racing()) { if (!e.detail.up) toast('Connection lost. Reconnecting…', 2500); } else $('busy').textContent = e.detail.up ? '' : 'Connection lost. Reconnecting…'; });
  room.addEventListener('state', (e) => follow(e.detail.was));
}
function leaveRoom() { room?.leave(); room = null; mode = 'demo'; history.replaceState(null, '', '/'); $('invited').hidden = true; goTo('home'); preview(); }

/** The room changed: do whatever its new state asks for. */
function follow(was) {
  const s = room.state, inRace = field?.me && racing();
  if (!was) history.replaceState(null, '', `/?race=${s.code}`);
  if (s.phase === 'loading' && was?.phase !== 'loading') { goTo('lobby'); $('lobby-news').textContent = 'Getting everyone ready…'; $('ready').hidden = true; driveOnline(s); return; }
  if (s.phase === 'racing' && field?.me && s.seats.some((p) => p.id === s.you && p.racing) && field.racers.length > 1) {
    if (!inRace && field.lined !== s.startAt) lineUp();
    finished = s.results.map((r) => r.id);
    // The host left: this laptop now drives the computers.
    if (inRace && room.leads) for (const r of field.racers) if (r.kind === 'far' && s.seats.find((p) => p.id === r.id)?.bot && !finished.includes(r.id)) field.adopt(r, s.laps);
    if (inRace) return;
  }
  if (s.phase === 'results' && inRace) { finished = s.results.map((r) => r.id); results(); return; }
  if (s.phase === 'results' && screen() === 'results') return;
  if (s.phase === 'racing' && racing()) return;
  if (screen() !== 'lobby') goTo('lobby');
  setup();
  showLobby(room, room.leads, room.now());
  if (was?.map !== s.map || (s.phase === 'lobby' && was.phase !== 'lobby') || was.seats.find((p) => p.id === was.you)?.car !== room.me?.car) { clearTimeout(soon); soon = setTimeout(preview, was?.map !== s.map ? 350 : 0); }
}

// ---------- every frame ----------

let last = performance.now(), told = 0, sent = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now; clock += dt; doneFor += dt;
  if (!field?.me || !engine.world) return;
  const { me } = field, { chase, lens, world } = engine;
  input = readInput(dt);
  if (!field?.me || field.world !== engine.world) return; // a button just changed everything
  field.step(dt, input, { clock: room?.now(), onCar: carNews, onRace: raceNews, onStep: (cars) => world.update(racing() ? [me.body, ...cars.filter((c) => c !== me.body)] : [], 1 / 120, clock, hear, rattle) });
  const lapTime = me.race.clock - me.race.lapStart;
  if (racing() && me.race.phase === 'racing') recorder.add(me.body, lapTime, me.race.mark);
  if (ghost) { const g = me.race.phase === 'racing' ? best.at(lapTime) : null; ghost.model.root.visible = !!g; if (g) { ghost.seen = { ...ghost.seen, ...g, speed: Math.hypot(g.vx, g.vz), side: 0, steer: 0, lateral: 0, forward: 0, sliding: Math.abs(g.slip) > 0.1 }; ghost.model.update(ghost.seen, {}, dt); } }

  if (racing()) { leaveTraces(dt); lens.focus.value = chase.update(me.seen, dt) + 1.5; clearView(); tags.draw(field.racers, me, engine.camera); showSpeed(me.body); } else lens.focus.value = chase.show(me.seen, clock);
  engine.particles.update(dt);
  engine.skids.now.value = clock;
  const fast = Math.hypot(me.body.vx, me.body.vz);
  lens.rush.value += ((racing() ? (me.body.boost > 0 ? 1 : Math.max(0, fast / TUNE.topSpeed - 0.75) * 0.6) : 0) - lens.rush.value) * (1 - Math.exp(-6 * dt));
  sound.update(me.body, me.input.gas, !racing());
  const cars = field.racers.filter((r) => r.kind !== 'ghost' && r.seen.x !== undefined && r.model.root.visible).map((r) => r.seen);
  if (engine.draw(now, me.seen.x + Math.sin(me.seen.heading) * 55, me.seen.z + Math.cos(me.seen.heading) * 55, cars)) weaker = true;
  if (weaker && !racing() && !busy) { weaker = false; loadLower(); }

  if (room && now - sent > 50 && racing() && room.state.phase === 'racing') {
    sent = now;
    room.send(field.racers.filter((r) => r.kind === 'me' || r.kind === 'bot').map((r) => ({ id: r.id, x: r.body.x, y: r.body.y, z: r.body.z, heading: r.body.heading, vx: r.body.vx, vz: r.body.vz, yaw: r.body.yaw, slip: r.body.slip, steer: r.body.steer, lap: r.race.phase === 'done' ? 255 : r.race.lap, mark: r.race.mark, grounded: r.body.grounded, sliding: r.body.sliding, boost: r.body.boost, braking: !!r.input.brake })));
  }
  if (now - told > 100) { told = now; slowThings(lapTime); }
  if (mode !== 'online' && racing() && me.race.phase === 'done' && doneFor > 2.6) results();
}
/** A car right in front of the lens is not drawn, or it would hide your own. */
function clearView() {
  const c = engine.camera.position;
  for (const r of field.racers) if (r !== field.me && r.kind !== 'ghost' && r.seen.x !== undefined) r.model.root.visible = !r.rival?.quiet && Math.hypot(r.seen.x - c.x, r.seen.y - c.y, r.seen.z - c.z) > 7.5;
}
let nagged = 0;
/** Ten times a second is enough for words and numbers. */
function slowThings(lapTime) {
  const { me } = field, { race, body } = me, car = CARS[me.car], s = screen();
  if (racing()) {
    showHud({ race, car: body, laps: field.laps, order: field.order(finished), me, best: best?.time, gap: ghost && best && race.phase === 'racing' && race.mark > 5 ? best.gap(lapTime, race.mark) : null, finished });
    minimap.draw(field.racers, me);
    if (clock - nagged > 2.5 && race.phase === 'racing' && (race.wrong > 0.8 || race.lost > 1.8)) { nagged = clock; toast(race.wrong > 0.8 ? 'Wrong way' : 'Get back on the track'); }
    if (document.body.classList.contains('numbers')) numbers(body);
  } else if (s === 'lobby' && room?.state?.autoAt) showLobby(room, room.leads, room.now());
  const action = { home: 'Multiplayer', online: 'Quick race', garage: 'Start', lobby: $('ready').hidden ? 'Wait' : $('ready').textContent, results: $('again').hidden ? 'Wait' : $('again').textContent }[s];
  phones.tell(SEAT, { phase: !racing() ? 'menu' : race.phase === 'lights' ? 'lights' : 'race', tint: car.tint, car: car.name, action, nitro: +body.nitro.toFixed(2), boost: body.boost > 0, lit: Math.max(0, race.lit), text: !racing() ? '' : race.phase === 'done' ? 'Finished!' : race.missed ? 'You missed part of the track' : field.laps === Infinity ? `Lap ${race.lap}` : `Lap ${race.lap} of ${field.laps}` });
}
function numbers(body) {
  const p = phones.stats(SEAT), ms = (v) => (v == null ? '–' : `${v.toFixed(0)} ms`), info = engine.renderer.info.render;
  const rows = [['Phone', p ? (phones.input(SEAT)?.live ? 'live' : 'silent') : 'none'], ['There and back', ms(p?.rtt)], ['Worst', ms(p?.worst)], ['Route', p ? (p.direct ? 'direct' : 'via server') : '–'], ['Race server', ms(room?.delay)], ['Steering', input.steer.toFixed(2)], ['Slip angle', `${(Math.abs(body.slip) * 57.3).toFixed(0)}°`], ['Game', `${engine.fps} fps`], ['Graphics', `${Q.name}, ${engine.renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL'}`], ['Drawings', info.drawCalls]];
  $('debug').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
}
async function loadLower() { busy++; const id = engine.world.map.id; field?.clear(); field = null; await engine.setQuality(Q.level - 1); minimap = new MiniMap(engine.world.track); busy--; wanted = id; parade(); }

// ---------- the beginning ----------

const TIPS = ['Your phone is the steering wheel.', 'Slide up from Gas for nitro.', 'Drift longer for a bigger boost.', 'Drive close behind a rival to go faster.', 'Glowing arrows on the road give you speed.', 'All cars drive the same. Pick your favourite.'];
async function begin() {
  const loader = $('loading'), step = (p) => { loader.style.setProperty('--p', p); $('loading-count').textContent = Math.round(p * 100); };
  const tips = setInterval(() => { const t = $('loading-tip'); t.classList.add('swap'); setTimeout(() => { t.textContent = TIPS[(TIPS.indexOf(t.textContent) + 1) % TIPS.length]; t.classList.remove('swap'); }, 260); }, 2300);
  const opened = performance.now();
  step(0.08);
  await Promise.all(['600 40px "Barlow Condensed"', 'italic 700 40px "Barlow Condensed"', '800 40px "Bricolage Grotesque Variable"'].map((f) => document.fonts.load(f)));
  step(0.2);
  await engine.init($('view'));
  $('graphics').value = Q.auto ? 'auto' : String(Q.level);
  step(0.42);
  await loadTrack(pick.map);
  step(0.78);
  parade(); setup();
  const invite = new URLSearchParams(location.search).get('race');
  if (/^\d{6}$/.test(invite ?? '')) { $('invited').hidden = false; $('invited-to').textContent = `Room ${invite.slice(0, 3)} ${invite.slice(3)}`; $('to-online').classList.remove('hot'); $('invited').onclick = () => { goTo('online'); enterRoom(invite); }; }
  // Draw behind the curtain until the shaders are ready, and never cut the opening short.
  last = performance.now();
  for (let i = 0; i < 6; i++) { await new Promise((r) => requestAnimationFrame(r)); frame(performance.now()); }
  engine.renderer.setAnimationLoop(frame);
  if (phones.seats.size) withPhone(true); // a phone can be quicker than the desk
  step(0.92);
  await new Promise((r) => setTimeout(r, Math.max(120, 1900 - (performance.now() - opened))));
  step(1);
  await new Promise((r) => setTimeout(r, 420));
  clearInterval(tips);
  loader.classList.add('go');
  setTimeout(() => loader.remove(), 2200);
}
begin().catch((e) => { console.error(e); $('loading-tip').textContent = `The game could not start: ${e.message}`; });

if (import.meta.env.DEV) {
  const diary = window.diary = [], news = new BroadcastChannel('tilt-test');
  window.game = { engine, phones, pick, diary, get field() { return field; }, get room() { return room; }, get mode() { return mode; }, get race() { return field?.me?.race; }, get car() { return field?.me?.body; }, get best() { return best; }, primary, enterRoom };
  // Lets test/phone-tab.js see the road.
  setInterval(() => { const m = field?.me; if (m?.race) news.postMessage({ map: engine.world.map.id, phase: racing() ? m.race.phase : 'menu', lap: m.race.lap, mark: m.race.mark, off: m.race.off, times: m.race.times, car: { x: m.body.x, z: m.body.z, vx: m.body.vx, vz: m.body.vz, heading: m.body.heading, sliding: m.body.sliding, drift: m.body.drift, slip: m.body.slip, boost: m.body.boost, nitro: m.body.nitro } }); }, 16);
}
