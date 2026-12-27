// The race page: one race, or one online room. The other pages choose what it shows, through the address:
// /race?track=beach, /race?track=beach&best, /race?room=quick, /race?room=new, /race?room=123456
import { BUTTON, PhoneHost } from '../kit/host.js';
import { TUNE } from './car.js';
import { CARS } from './cars/index.js';
import { choose as keep, pick } from './choice.js';
import { DriftScore } from './drift-score.js';
import { Engine } from './engine.js';
import { ITEMS, KINDS } from './items/list.js';
import { Show } from './items/show.js';
import { Things } from './items/things.js';
import { Field } from './field.js';
import { Ghost, Recorder, loadBest, saveBest } from './ghost.js';
import { KeyboardInput } from './keyboard-input.js';
import { MAPS } from './maps/index.js';
import { Room } from './net/room.js';
import { phoneCard, roomCode } from './phone-card.js';
import { Q, choose, setLevel, startAgain } from './quality.js';
import { clockText } from './race.js';
import { $, MiniMap, Tags, goTo, lightsGo, lightsOut, lightsUp, nth, screen, showDrift, showHud, showLaps, showLobby, showSetup, showSpeed, showTable, toast } from './screens.js';
import { Sound } from './sound.js';
import { KMH } from './track-facts.js';

const SEAT = 0, IDS = Object.keys(CARS), TRACKS = Object.keys(MAPS), asked = new URLSearchParams(location.search);
const phones = new PhoneHost({ players: 1 }), engine = new Engine(), keys = new KeyboardInput(), sound = new Sound(), tags = new Tags();

if (Object.hasOwn(MAPS, asked.get('track') ?? '')) keep({ map: asked.get('track') });
let mode = asked.has('room') ? 'online' : asked.has('best') ? 'best' : 'demo';
let field = null, room = null, minimap = null, ghost = null, recorder = new Recorder(), best = null;
let clock = 0, doneFor = 0, input = {}, busy = 0, weaker = false, finished = [], score = new DriftScore();
const racing = () => screen() === 'race';

// ---------- worlds ----------

let wanted = null, loading = Promise.resolve();
/** Load a track, one at a time. Asking for another one while loading skips those in between. */
function loadTrack(id, again = false) {
  wanted = id;
  loading = loading.catch(() => {}).then(async () => { // one failed download must not stop the next track
    if (wanted !== id || (!again && engine.world?.map.id === id)) return;
    busy++;
    $('busy').textContent = engine.world ? `Setting up ${MAPS[id].name}…` : '';
    await new Promise((r) => setTimeout(r, 30)); // let the words appear before the hard work
    try { await engine.load(id); field = null; party?.dispose(); party = null; minimap = new MiniMap(engine.world.track); } finally { busy--; $('busy').textContent = ''; }
  });
  return loading;
}
/** Your car alone on the line, while the curtain is still closed. */
function stand() { newField(1).add({ id: 0, name: pick.name, car: pick.car, kind: 'me', alone: true }); }
let party = null; // draws the items and obstacles
/** Put item boxes and obstacles on the road, once everybody is in. */
function setThings(f) { f.things = new Things(f, mode === 'online' ? (m) => room?.say(m) : null); party = new Show(f.things, engine.world, engine.particles); }
function newField(laps) { party?.dispose(); party = null; field?.clear(); field = new Field(engine.world, laps); return field; }
/** In the room: everybody's car on the start line, waiting. Only cars that changed are built again. */
function parade() {
  if (!engine.world || racing()) return;
  if (!room?.me) return stand();
  const { seats, you, phase } = room.state;
  if ((phase === 'loading' || phase === 'racing') && room.me.racing) return; // the race is being set up, leave its cars alone
  if (!field?.lobby || field.world !== engine.world) { newField(1).lobby = true; engine.skids.lift(); }
  for (const r of [...field.racers]) if (seats.find((s) => s.id === r.id)?.car !== r.car) field.drop(r);
  // You stand in front, the others behind you in two rows.
  const others = seats.filter((s) => s.id !== you);
  for (const s of [seats.find((s) => s.id === you), ...others]) if (!field.racers.some((r) => r.id === s.id)) field.add({ id: s.id, name: s.name, car: s.car, kind: s.id === you ? 'me' : 'bot', place: s.id === you ? 0 : (s.id || you) });
}
let soon;
async function preview() { if (!room?.state) return; await loadTrack(room.state.map); parade(); }

// ---------- racing ----------

function show() { score = new DriftScore(); document.body.classList.toggle('alone', field.racers.filter((r) => r.kind !== 'ghost').length < 2); lightsOut(); finished = []; doneFor = 0; engine.chase.reset(); engine.skids.lift(); goTo('race'); handOver(document.body.classList.contains('handover')); }

async function driveAlone() {
  await loadTrack(pick.map);
  sound.unlock();
  const f = newField(mode === 'best' ? Infinity : pick.laps), rivals = mode === 'best' ? 0 : pick.rivals;
  best = loadBest(pick.map);
  const cars = IDS.filter((c) => c !== pick.car);
  document.title = `${MAPS[pick.map].name}, TILT//RACE`;
  for (let i = 0; i < rivals; i++) { const r = f.add({ id: i + 1, name: '', car: cars[i], kind: 'bot', place: i }); r.name = r.bot.constructor.name(i * 5 + Math.floor(clock)); }
  f.add({ id: 0, name: pick.name || 'You', car: pick.car, kind: 'me', place: rivals, alone: !rivals });
  ghost = mode === 'best' && best ? f.add({ id: 99, name: 'Ghost', car: best.car in CARS ? best.car : pick.car, kind: 'ghost' }) : null;
  if (mode !== 'best') setThings(f);
  recorder.start();
  f.start();
  show();
  if (mode === 'best') toast(best ? `Beat ${clockText(best.time)}` : 'Set your first lap', 1800);
}

let joining = false;
async function driveOnline(s) {
  if (joining || !s.seats.some((p) => p.id === s.you && p.racing)) return; // came too late for this one
  joining = true;
  field?.clear(); field = null; party?.dispose(); party = null; // nothing of the lobby or of the last race may be mistaken for this one
  try { await loadTrack(s.map); } finally { joining = false; }
  s = room?.state; // it may have changed meanwhile, even to another race on another track
  if (s && engine.world?.map.id !== s.map && ['loading', 'racing'].includes(s.phase)) return driveOnline(s);
  if (!s?.seats.some((p) => p.id === s.you && p.racing)) return;
  if (room?.state?.phase !== 'loading' && room?.state?.phase !== 'racing') return;
  const f = newField(s.laps);
  best = null; ghost = null;
  // The front row goes to the computers, people start behind them.
  const grid = [...s.seats.filter((p) => p.racing)].sort((a, b) => b.bot - a.bot || a.id - b.id);
  grid.forEach((p, place) => f.add({ id: p.id, name: p.name, car: p.car, kind: p.id === s.you ? 'me' : p.bot && room.leads ? 'bot' : 'far', place, rival: room.rivals.get(p.id) }));
  setThings(f);
  recorder.start();
  room.say({ t: 'loaded' });
  if (room.state.phase === 'racing') lineUp();
}
function lineUp() {
  if (!field?.me || field.lined === room.state.startAt) return;
  field.lined = room.state.startAt;
  const wait = (room.state.startAt - room.now()) / 1000;
  field.start(Math.max(0, wait - 2.9)); // the lights take 2.9 seconds
  if (wait < 0) field.resume(-wait, room.far);
  room.far = undefined;
  show();
  finished = room.state.results.map((r) => r.id);
  if (wait < -5) toast('Welcome back! You carry on where you were', 2200);
}

/** Out of trouble. In a race the car goes back on the road just before the spot where it is, alone against the clock the lap starts again. */
function rescue() { if (field.me.race.phase !== 'racing') return; if (mode === 'best') restart(`Lap ${field.me.race.lap} again`); else { field.putBack(field.me); landed('Back on the road'); } }
function landed(why) { engine.skids.lift(); engine.chase.reset(); score.crash(); toast(why, 1500); phones.buzz(SEAT, [40, 30, 40]); }
function restart(why) {
  const { race, body } = field.me;
  race.restartLap();
  body.reset(race.grid());
  engine.skids.lift(); engine.chase.reset(); recorder.start();
  score.crash();
  toast(why, 1800);
}

function raceNews(r, e) {
  if (r !== field.me) { if (e.type === 'finish') home(r); return; }
  const buzz = (p) => phones.buzz(SEAT, p);
  if (e.type === 'light') { lightsUp(e.n); sound.play('light'); buzz(45); return; }
  if (e.type === 'go') { lightsGo(); sound.play('go'); toast('Go!'); buzz(220); recorder.start(); return; }
  if (e.type === 'lost') { if (racing() && r.race.phase === 'racing') { sound.play('miss'); landed(e.cut ? 'You missed a part. Back to where you left' : 'Back on the road'); } return; }
  buzz([40, 40, 40]);
  sound.play(e.type);
  // Only laps without items or somebody's slipstream can become your ghost.
  const old = best?.time ?? Infinity, record = mode === 'best' && e.time < old;
  if (record) { const b = recorder.best(e.time, r.car); saveBest(engine.world.map.id, b); best = new Ghost(b); if (ghost) field.drop(ghost); ghost = field.add({ id: 99, name: 'Ghost', car: r.car, kind: 'ghost' }); }
  recorder.start();
  if (e.type === 'lap') toast(mode === 'best' ? (record ? (old < Infinity ? `New best! ${clockText(e.time)}` : `First time set: ${clockText(e.time)}`) : `${clockText(e.time)}, ${(e.time - old).toFixed(2)} s behind`) : e.left === 1 ? 'Last lap' : `${e.left} laps to go`, 1900);
  else home(r);
}
/** Someone driven on this computer crossed the line for the last time. */
function home(r) {
  if (r.done) return;
  r.done = true;
  if (mode === 'online') room.say({ t: 'done', id: r.id, time: r.race.clock, best: Math.min(...r.race.times) }); else finished.push(r.id);
  if (r === field.me) { doneFor = 0; const n = field.order(mode === 'online' ? room.state.results.map((x) => x.id) : finished).indexOf(r) + 1; toast(field.racers.length > 1 ? `Finished ${nth(n)}!` : 'Finished!', 2200); }
}
/** Whose car the camera follows. When you are home it cuts to whoever is still racing, first to last, so nobody waits in front of a standing car. */
let watched = null;
const still = () => field.order(finished).filter((r) => r !== field.me && !r.done && !finished.includes(r.id) && r.seen.x !== undefined && !r.rival?.quiet);
function star() {
  const { me } = field;
  if (!racing() || me.race.phase !== 'done' || doneFor < 1.7) { if (watched) watch(null); return me; }
  const left = still();
  if (left.length && !left.includes(watched)) watch(left[0]);
  return watched ?? me;
}
function watch(r) {
  watched = r; document.body.classList.toggle('watching', !!r); $('watch').hidden = !r;
  if (!r) return;
  engine.chase.reset(); $('cut').classList.remove('on'); void $('cut').offsetWidth; $('cut').classList.add('on');
}
function watchNext(by) { const left = still(); if (watched && left.length > 1) watch(left[(left.indexOf(watched) + by + left.length) % left.length]); }
function results() {
  const { me } = field;
  if (mode === 'online') {
    const s = room.state;
    $('results-title').textContent = s.results[0]?.id === s.you ? 'You win!' : 'Results';
    showTable(s.results.map((x) => ({ ...x, mine: x.id === s.you, points: s.seats.find((p) => p.id === x.id)?.points })));
    $('results-news').textContent = room.leads ? '' : 'The host starts the next race.';
    $('again').hidden = !room.leads; $('again').textContent = 'Back to the room'; $('next').hidden = true; $('leave').textContent = 'Leave room';
  } else {
    const order = field.order(finished), rows = order.map((r) => ({ name: r.name, car: r.car, mine: r === me, time: r.done ? r.race.clock : null, best: r.race.times.length ? Math.min(...r.race.times) : null }));
    $('results-title').textContent = order.length > 1 ? (order[0] === me ? 'You win!' : `You came ${nth(order.indexOf(me) + 1)}`) : clockText(me.race.clock);
    if (order.length > 1) showTable(rows); else showLaps(me.race.times);
    $('results-news').textContent = score.total ? `Drift points: ${score.total.toLocaleString('en')}` : '';
    $('again').hidden = false; $('again').textContent = 'Race again';
  }
  watch(null);
  goTo('results');
  doneFor = 0;
}

const BUZZ = { start: () => [30, 30, 90], hit: (p) => 30 + p * 90, bump: (p) => 30 + p * 80, land: (p) => 20 + p * 60, nitro: () => [25, 25, 60], pad: () => 45, knock: () => 18, driftBoost: () => [15, 20, 35], drift: () => 12 };
let hitAt = -1;
function hear(type, power = 1, n = 0) {
  sound.play(type, power, n);
  if (BUZZ[type]) phones.buzz(SEAT, BUZZ[type](power));
  if (type === 'knock') engine.chase.kick(0.12);
}
function carNews(r, { type, power }) {
  if (r !== field.me || !racing()) return;
  if (type === 'hit' || type === 'bump') { if (clock - hitAt < 0.15) return; hitAt = clock; if (power > 0.45 && score.crash()) toast('Drift lost', 1000); }
  hear(type, power);
  const { chase } = engine, kick = (k) => r.model.springs.kick(k), at = r.body;
  const burst = (n, speed, tint, alpha) => { for (let i = 0; i < n * Q.bits; i++) { const a = Math.random() * 6.28, s = speed * (0.4 + Math.random()); engine.particles.spawn(at.x, at.y + 0.3, at.z, { v: [Math.sin(a) * s, 1 + Math.random() * 3, Math.cos(a) * s], tint, alpha, life: 0.45 + Math.random() * 0.3, size: 0.7 }); } };
  if (type === 'hit' || type === 'bump') { chase.kick(0.25 + power * 0.6); kick(power * 4); burst(10, 5, [1, 0.8, 0.5], 0.7); }
  if (type === 'land') { chase.kick(power * 0.45); kick(1.5 + power * 4); burst(16, 7, [0.9, 0.8, 0.7], 0.35); }
  if (type === 'nitro' || type === 'pad' || type === 'start') chase.kick(0.3);
  if (type === 'start') toast('Flying start!', 1200);
}
/** What happened with items and obstacles. */
function partyNews(e) {
  const { type, r, kind, by } = e, { me } = field, mine = r === me, close = mine || (r.seen.x !== undefined && Math.hypot(r.seen.x - me.seen.x, r.seen.z - me.seen.z) < 60);
  if (close) party.burst(r, type);
  if (type === 'used') { if (close) sound.play({ bubble: 'bubble', jam: 'splash', marble: 'roll', spring: 'spring', fizz: 'nitro', plane: 'plane' }[kind], mine ? 1 : 0.4); if (mine) phones.buzz(SEAT, 35); return; }
  if (type === 'hit' && by === me && !mine) { toast(`You got ${r.name}!`, 1400); sound.play('strike'); }
  if (!mine) { if (close && type === 'hit') sound.play('spin', 0.4); return; }
  if (type === 'got') { sound.play('box'); phones.buzz(SEAT, [15, 25, 15, 25, 15]); }
  if (type === 'hit') { engine.chase.kick(0.8); score.crash(); sound.play('spin'); phones.buzz(SEAT, [90, 40, 90]); if (by) toast(`${by.name} got you!`, 1300); }
  if (type === 'boing') { engine.chase.kick(0.45); sound.play('spring'); phones.buzz(SEAT, [20, 15, 45]); }
  if (type === 'pop') { sound.play('pop'); toast('Bubble saved you', 1200); phones.buzz(SEAT, 40); }
  if (type === 'dodge') { sound.play('strike'); toast('Dodged!', 1200); }
  if (type === 'splash') { sound.play('splash'); toast('Sticky jam!', 1000); phones.buzz(SEAT, [40, 20, 40, 20, 40]); }
  if (type === 'surprise') { toast(e.say, 1900); sound.play('alarm'); phones.buzz(SEAT, [60, 40, 60]); }
  if (type === 'scan') { toast('Caught by the scan!', 1300); sound.play('alarm'); phones.buzz(SEAT, [50, 30, 50, 30, 50]); }
  if (type === 'wet') { sound.play('splash', 0.6); phones.buzz(SEAT, 25); }
}
function strike() { const { body } = field.me; body.nitro = Math.min(3, body.nitro + 1); toast('Strike! +1 nitro', 1500); sound.play('strike'); phones.buzz(SEAT, [30, 30, 30, 30, 80]); }
let beeped = 0, slowFor = 0, hinted = false;
/** The item in your hand, and a warning when a plane is coming. */
function showItems() {
  const { me, things, time } = field, slot = $('item');
  slot.hidden = !things;
  if (!things) return;
  const spinning = me.item && time < me.itemAt, kind = spinning ? KINDS[Math.floor(clock * 14) % KINDS.length] : me.item ?? '';
  if (slot.dataset.kind !== kind) { slot.dataset.kind = kind; $('item-art').hidden = !kind; if (kind) $('item-art').src = `/items/${kind}.webp`; }
  $('item-name').textContent = kind && !spinning ? ITEMS[kind].name : '';
  slot.classList.toggle('full', !!me.item && !spinning);
  const near = racing() && me.race.phase === 'racing' ? things.danger(me) : null;
  $('alert').hidden = near === null;
  if (near !== null && clock - beeped > 0.12 + near / 420) { beeped = clock; sound.play('alarm'); phones.buzz(SEAT, 30); }
}
const useItem = () => field.things?.use(field.me);
const rattle = () => field.me?.model.springs.kick((Math.random() - 0.3) * 1.7, Math.floor(Math.random() * 4));

let trail = 0;
function leaveTraces(dt) {
  trail += dt;
  const puff = trail > 0.016;
  if (puff) trail = 0;
  for (const r of field.racers) {
    const c = r.seen, mine = r === field.me;
    if (r.kind === 'ghost' || c.x === undefined || (!mine && Math.hypot(c.x - (watched ?? field.me).seen.x, c.z - (watched ?? field.me).seen.z) > 80)) continue;
    const s = Math.sin(c.heading), k = Math.cos(c.heading), at = (x, f, up) => [c.x - k * x + s * f, c.y + up, c.z + s * x + k * f];
    const sliding = c.grounded && (c.sliding || Math.abs(c.side) > 7 || (r.input.brake && !r.input.gas && c.speed > 12)), slip = Math.abs(c.slip);
    if (mine) { if (sliding) { engine.skids.lay(0, ...at(-0.98, -1.35, 0)); engine.skids.lay(1, ...at(0.98, -1.35, 0)); } else engine.skids.lift(); }
    if (!puff) continue;
    for (const x of [-0.95, 0.95]) {
      if (sliding && Math.random() < Math.min(0.75, 0.75 * Q.bits)) engine.particles.spawn(...at(x, -1.6, 0.35), { v: [c.vx * 0.12 + (Math.random() - 0.5) * 3, 1.2 + Math.random(), c.vz * 0.12 + (Math.random() - 0.5) * 3], life: 0.8, size: 1 + slip * 0.9, grow: 3, tint: [0.97, 0.9, 0.84], alpha: 0.3 + slip * 0.35 });
      if (mine && c.drift && c.charge > 0.35) {  engine.particles.spawn(...at(x, -1.7, 0.2), { v: [c.vx * 0.3 + (Math.random() - 0.5) * 9, 3 + Math.random() * 5, c.vz * 0.3 + (Math.random() - 0.5) * 9], life: 0.28, size: 0.22, grow: 0, tint: c.charge > 0.95 ? [6, 1.4, 3.6] : c.charge > 0.65 ? [6, 3.6, 0.8] : [1.4, 4.2, 6], alpha: 1, fall: 25 }); }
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
  if (s === 'lobby' && !$('ready').hidden) $('ready').click();
  else if (s === 'results' && doneFor > 1.2 && !$('again').hidden) $('again').click();
}
function back() { if (mode === 'online') leaveRoom(); else away(mode === 'best' ? '/records' : '/tracks'); }
const away = (to) => { location.href = to; };
function changeCar(by) {
  if (racing()) return;
  const taken = room?.state ? room.state.seats.filter((x) => !x.bot && x.id !== room.state.you).map((x) => x.car) : [], now = room?.me?.car ?? pick.car;
  let i = IDS.indexOf(now);
  do i = (i + by + IDS.length) % IDS.length; while (taken.includes(IDS[i]) && IDS[i] !== now);
  keep({ car: IDS[i] });
  room?.say({ t: 'car', car: pick.car });
}

keys.onPress = (code, action) => {
  sound.unlock();
  if (code === 'KeyM') return mute();
  if (code === 'Escape') return back();
  if (code === 'KeyP') return phones.free(SEAT);
  if (racing()) {
    if (code === 'KeyH') document.body.classList.toggle('numbers');
    else if (code === 'KeyR') rescue();
    else if (code === 'KeyG') { const s = engine.lighter(); toast(s > 0.9 ? 'Picture: full sharpness' : s > 0.7 ? 'Picture: faster' : 'Picture: fastest', 1500); }
    else if (code.startsWith('Shift')) nitro();
    else if (watched) { if (action === 'left' || action === 'right') watchNext(action === 'left' ? -1 : 1); else if (code === 'Enter' && mode !== 'online') results(); }
    else if (code === 'KeyE' || code === 'Enter') useItem();
  } else if (code === 'Enter') primary();
  else if (action === 'left' || action === 'right') changeCar(action === 'left' ? -1 : 1);
};
function mute() { const off = sound.toggle(); $('mute').textContent = off ? 'Sound off' : 'Sound on'; if (racing()) toast(off ? 'Sound off' : 'Sound on'); }
addEventListener('pointerdown', () => sound.unlock());

let held = 0, phoneLost = false, phoneQuiet = false; // quiet: connected, but nothing comes from it
function readInput(dt) {
  const k = keys.read(dt), p = phones.input(SEAT), now = p?.buttons ?? 0, pressed = now & ~held;
  held = now;
  if (k.active && document.body.classList.contains('handover')) handOver(false);
  if (!racing()) {
    if (pressed & BUTTON.A) primary();
    if (pressed & BUTTON.D) changeCar(-1);
    if (pressed & BUTTON.E) changeCar(1);
    return { steer: Math.sin(clock * 1.1) * 0.6, gas: false, brake: false, drift: false };
  }
  if (watched && pressed & BUTTON.A) { if (mode === 'online') watchNext(1); else results(); }
  if (pressed & BUTTON.F) nitro();
  if (pressed & BUTTON.G) useItem();
  if (pressed & BUTTON.C) rescue();
  const out = { steer: k.steer || p?.x || 0, gas: k.gas || (now & BUTTON.A) > 0, brake: k.brake || (now & BUTTON.B) > 0, drift: k.drift };
  // A car whose phone went quiet brakes to a stop instead of driving on alone.
  if (!k.active && (phoneLost || (p && !p.live)) && field.me.body.speed > 2) out.brake = true;
  return out;
}

phoneCard(phones);
/** Tell the room how this player steers, whenever that changed. */
let byKeys = false;
function tellWheel() {
  const how = phones.seats.size && !phoneQuiet ? 'phone' : byKeys ? 'keys' : null;
  const code = room?.state?.open || byKeys ? null : phones.room; // strangers, and friends of someone on the keyboard, need no way to this laptop
  if (room?.me && (room.me.wheel !== how || room.toldCode !== code)) { room.toldCode = code; room.say({ t: 'wheel', how, code }); }
}
phones.addEventListener('room', tellWheel);
$('use-keys').hidden = false;
$('use-keys').onclick = () => { byKeys = true; phoneLost = false; handOver(false); tellWheel(); };
const CARDS = { car: (by) => changeCar(by), kick: (id) => room.say({ t: 'kick', id }) };
/** Between two drivers: the code shows, and in a race against others the computer keeps the car going. */
function handOver(on) { document.body.classList.toggle('handover', on); if (field) field.auto = on && racing() && mode !== 'best' && field.racers.length > 1; }
phones.addEventListener('join', (e) => { phoneLost = phoneQuiet = false; const next = field?.auto; handOver(false); tellWheel(); sound.play('join'); if (racing()) toast(next ? 'You have the wheel!' : e.detail.back ? 'Welcome back' : 'Phone connected'); phones.buzz(SEAT, [30, 40, 60]); });
phones.addEventListener('leave', (e) => { phoneLost = racing(); phoneQuiet = false; if (racing()) handOver(true); tellWheel(); if (racing()) toast(e.detail.bye ? 'Next phone, please' : `Phone lost. ${field.auto ? 'The computer drives' : 'Car stopping'}. Scan the code to go on`, 3000); });
phones.addEventListener('quiet', () => { phoneQuiet = true; phoneLost = racing(); if (racing()) handOver(true); tellWheel(); if (racing()) toast('Your phone is not answering. Trying again, or scan the code', 3500); });
phones.addEventListener('back', () => { phoneQuiet = phoneLost = false; handOver(false); tellWheel(); if (racing()) toast('Phone is back. You have the wheel!'); });
phones.addEventListener('replaced', () => { $('busy').textContent = 'The phone moved to another tab of this game.'; });

// ---------- menus ----------

function setup() { showSetup({ map: room.state.map, car: room.me?.car ?? pick.car, laps: room.state.laps, rivals: room.state.bots }); }
$('again').onclick = () => { if (mode === 'online') room.say({ t: 'again' }); else driveAlone(); };
$('next').onclick = () => { const next = TRACKS[(TRACKS.indexOf(pick.map) + 1) % TRACKS.length]; history.replaceState(null, '', `/race?track=${next}${mode === 'best' ? '&best' : ''}`); keep({ map: next }); driveAlone(); };
$('leave').onclick = back;
$('ready').onclick = () => { if ($('ready').disabled) return; if (room.leads) room.say({ t: 'go' }); else room.say({ t: 'ready', on: !room.me?.ready }); };
$('copy').onclick = async () => { const link = `${location.origin}/multiplayer?room=${room.state.code}`; try { await navigator.clipboard.writeText(link); $('copy').textContent = 'Copied!'; } catch { prompt('Copy this link:', link); } setTimeout(() => { $('copy').textContent = 'Copy invite link'; }, 1600); };
$('mute').onclick = mute;
for (const b of document.querySelectorAll('.back')) b.onclick = back;
for (const b of document.querySelectorAll('.car-before')) b.onclick = () => changeCar(-1);
for (const b of document.querySelectorAll('.car-after')) b.onclick = () => changeCar(1);
const steps = (what, change) => { for (const b of document.querySelectorAll(`[data-${what}]`)) b.onclick = () => change(Number(b.dataset[what])); };
steps('laps', (by) => { room?.say({ t: 'set', laps: room.state.laps + by }); });
steps('rivals', (by) => { room?.say({ t: 'set', bots: room.state.bots + by }); });
steps('map', (by) => room?.say({ t: 'set', map: TRACKS[(TRACKS.indexOf(room.state.map) + by + TRACKS.length) % TRACKS.length] }));
$('graphics').onchange = async () => { choose($('graphics').value === 'auto' ? 'auto' : Number($('graphics').value)); nameLevel(); rebuild(); };
/** Shows which level "Auto" picked. */
function nameLevel() { $('graphics').options[0].textContent = Q.auto ? `Auto (${Q.name})` : 'Auto'; $('faster').hidden = !Q.auto || Q.level > 1; }

// ---------- online ----------

function enterRoom(where) {
  $('busy').textContent = 'Finding your room…';
  room = new Room({ name: pick.name, car: pick.car, where, back: asked.has('back') });
  room.addEventListener('end', (e) => { room = null; away(`/multiplayer?why=${e.detail.why}`); });
  room.addEventListener('line', (e) => { if (racing()) { if (!e.detail.up) toast('Connection lost. Reconnecting…', 2500); } else $('busy').textContent = e.detail.up ? '' : 'Connection lost. Reconnecting…'; if (e.detail.up) room.toldCode = null; });
  room.addEventListener('item', ({ detail: m }) => { if (field?.things && field.lined) field.things.hear(m, (m.at - field.lined) / 1000); });
  room.addEventListener('state', (e) => follow(e.detail.was));
}
function leaveRoom() { room?.leave(); room = null; away('/multiplayer'); }

/** The room changed: do whatever its new state asks for. */
function follow(was) {
  const s = room.state, inRace = field?.me && racing();
  if (was?.code !== s.code) history.replaceState(null, '', `/race?room=${s.code}`); // also when the host threw somebody out
  if (!was) { $('busy').textContent = ''; }
  // Back after a reload or a lost line, while the race is on.
  const missed = s.phase === 'racing' && (!field?.things || (field.lined && field.lined !== s.startAt)) && room.me?.racing && !s.results.some((r) => r.id === s.you);
  if ((s.phase === 'loading' && was?.phase !== 'loading') || missed) { goTo('lobby'); $('lobby-news').textContent = 'Getting everyone ready…'; $('ready').hidden = true; driveOnline(s); return; }
  if (s.phase === 'racing' && field?.me && s.seats.some((p) => p.id === s.you && p.racing) && field.racers.length > 1) {
    if (!inRace && field.lined !== s.startAt) lineUp();
    finished = s.results.map((r) => r.id);
    // The host left: this laptop now drives the computers.
    if (inRace && room.leads) for (const r of field.racers) if (r.kind === 'far' && s.seats.find((p) => p.id === r.id)?.bot && !finished.includes(r.id)) field.adopt(r, s.laps);
    // And back, for a host who lost the line for a moment: someone else drives them now.
    if (inRace && !room.leads) for (const r of field.racers) if (r.kind === 'bot') field.release(r, room.rivals.get(r.id));
    if (inRace) return;
  }
  if (s.phase === 'results' && inRace) { finished = s.results.map((r) => r.id); results(); return; }
  if (s.phase === 'results' && screen() === 'results') return;
  if (s.phase === 'racing' && racing()) return;
  if (screen() !== 'lobby') goTo('lobby');
  setup();
  showLobby(room, room.leads, room.now(), CARDS);
  if (!s.open) roomCode(s.code);
  tellWheel();
  const cars = (r) => r?.seats.map((p) => `${p.id}${p.car}`).join();
  if (was?.map !== s.map || (s.phase === 'lobby' && was.phase !== 'lobby') || cars(was) !== cars(s)) { clearTimeout(soon); soon = setTimeout(preview, was?.map !== s.map ? 350 : 0); }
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
  field.home = finished;
  field.step(dt, input, { clock: room?.now(), time: mode === 'online' && racing() && field.lined ? (room.now() - field.lined) / 1000 : undefined, onCar: carNews, onRace: raceNews, onStep: (cars) => world.update(racing() ? [me.body, ...cars.filter((c) => c !== me.body)] : [], 1 / 120, clock, hear, rattle) });
  if (party) {
    for (const e of field.things.events.splice(0)) partyNews(e);
    party.update(dt, field.time, [me.body, ...field.racers.filter((r) => r !== me && r.seen.x !== undefined).map((r) => r.body ?? r.seen)], strike, (power) => hear('knock', power));
    showItems();
  }
  const eye = star(), lapTime = me.race.clock - me.race.lapStart;
  if (racing() && me.race.phase === 'racing') recorder.add(me.body, lapTime, me.race.mark);
  if (ghost) { const g = me.race.phase === 'racing' ? best.at(lapTime) : null; ghost.model.root.visible = !!g; if (g) { ghost.seen = { ...ghost.seen, ...g, speed: Math.hypot(g.vx, g.vz), side: 0, steer: 0, lateral: 0, forward: 0, sliding: Math.abs(g.slip) > 0.1 }; ghost.model.update(ghost.seen, {}, dt); } }

  if (racing() && me.race.phase === 'racing') { const won = score.step(me.body, dt); if (won) toast(`${won.name} +${won.points.toLocaleString('en')}`, 1500); }
  if (racing()) { leaveTraces(dt); lens.focus.value = chase.update(eye.seen, dt) + 1.5; clearView(eye); tags.draw(field.racers, eye, engine.camera); showSpeed(eye.seen, eye.model.root, engine.camera); showDrift(score, me.body); } else lens.focus.value = field.lobby ? chase.crowd(me.seen, clock) : chase.show(me.seen, clock);
  lens.depth.value = racing() ? 600 : 110; // a race is sharp to the horizon; the car on show stands out from what is behind it
  engine.particles.update(dt);
  engine.skids.now.value = clock;
  const fast = Math.hypot(eye.seen.vx ?? 0, eye.seen.vz ?? 0);
  engine.flair.update(racing() && eye.model.root.visible ? eye.model.root : null, { share: fast / TUNE.nitroSpeed, boost: eye.seen.boost > 0, brake: !!eye.input?.brake }, dt);
  lens.rush.value += ((racing() ? (eye.seen.boost > 0 ? 1 : Math.max(0, fast / TUNE.topSpeed - 0.6) * 0.45) : 0) - lens.rush.value) * (1 - Math.exp(-6 * dt));
  sound.update(me.body, me.input.gas, !racing());
  const cars = field.racers.filter((r) => r.kind !== 'ghost' && r.seen.x !== undefined && r.model.root.visible).map((r) => r.seen);
  if (engine.draw(now, eye.seen.x + Math.sin(eye.seen.heading) * 55, eye.seen.z + Math.cos(eye.seen.heading) * 55, cars)) weaker = true;
  if (racing() && me.race.phase === 'racing' && engine.fps < 27) { slowFor += dt; if (slowFor > 6 && !hinted) { hinted = true; toast('Not smooth? Press G', 3500); } } else slowFor = 0;
  if (weaker && !busy && !raceOn()) { weaker = false; setLevel(Q.at - 1); rebuild(); }

  if (room && now - sent > 50 && racing() && room.state.phase === 'racing') {
    sent = now;
    room.send(field.racers.filter((r) => r.kind === 'me' || r.kind === 'bot').map((r) => ({ id: r.id, x: r.body.x, y: r.body.y, z: r.body.z, heading: r.body.heading, vx: r.body.vx, vz: r.body.vz, yaw: r.body.yaw, slip: r.body.slip, steer: r.body.steer, lap: r.race.phase === 'done' ? 255 : r.race.lap, mark: r.race.mark, grounded: r.body.grounded, sliding: r.body.sliding, boost: r.body.boost, braking: !!r.input.brake })));
  }
  if (now - told > 100) { told = now; slowThings(lapTime); }
  if (mode !== 'online' && racing() && me.race.phase === 'done' && doneFor > (still().length ? 12 : 2.6)) results();
}
/** A car right in front of the lens is not drawn, or it would hide your own. */
function clearView(eye) {
  const c = engine.camera.position;
  for (const r of field.racers) if (r !== eye && r.kind !== 'ghost' && r.seen.x !== undefined) r.model.root.visible = !r.rival?.quiet && Math.hypot(r.seen.x - c.x, r.seen.y - c.y, r.seen.z - c.z) > 7.5;
}
let nagged = 0;
/** Ten times a second is enough for words and numbers. */
function slowThings(lapTime) {
  const { me } = field, { race, body } = me, car = CARS[me.car], s = screen();
  if (racing()) {
    if (watched) { const place = nth(field.order(finished).indexOf(watched) + 1), text = `Watching ${watched.name}, ${place}`; if ($('watch-who').textContent !== text) { $('watch-who').textContent = text; $('watch-how').textContent = `You finished ${nth(field.order(finished).indexOf(me) + 1)}. ${mode === 'online' ? (still().length > 1 ? 'Arrow keys or gas: next car' : '') : 'Enter or gas: results'}`; } }
    showHud({ race, car: body, laps: field.laps, order: field.order(finished), me, best: best?.time, gap: ghost && best && race.phase === 'racing' && race.mark > 5 ? best.gap(lapTime, race.mark) : null, finished });
    minimap.draw(field.racers, me);
    if (clock - nagged > 2.5 && race.phase === 'racing' && (race.wrong > 0.8 || race.lost > 0.7)) { nagged = clock; toast(race.wrong > 0.8 ? 'Wrong way' : 'Get back on the track'); }
    if (document.body.classList.contains('numbers')) numbers(body);
  } else if (s === 'lobby' && room?.state?.autoAt) showLobby(room, room.leads, room.now(), CARDS);
  const place = field.order(finished).indexOf(me) + 1, action = { lobby: $('ready').hidden || $('ready').disabled ? 'Wait' : $('ready').textContent, results: $('again').hidden ? 'Wait' : $('again').textContent }[s] ?? 'Wait';
  phones.tell(SEAT, { phase: !racing() ? 'menu' : race.phase === 'lights' ? 'lights' : 'race', tint: car.tint, car: car.name, action, solo: mode === 'best', nitro: +body.nitro.toFixed(2), boost: body.boost > 0, item: me.item && field.time >= me.itemAt ? me.item : '', speed: Math.round(Math.hypot(body.vx, body.vz) * KMH), place: field.racers.length > 1 && !ghost ? place : 0, charge: body.drift ? +body.charge.toFixed(2) : 0, drift: Math.round(score.points / 10) * 10, times: score.times, lit: Math.max(0, race.lit), text: !racing() ? '' : race.phase === 'done' ? 'Finished!' : field.laps === Infinity ? `Lap ${race.lap}` : `Lap ${race.lap} of ${field.laps}` });
}
function numbers(body) {
  const p = phones.stats(SEAT), ms = (v) => (v == null ? '–' : `${v.toFixed(0)} ms`), info = engine.renderer.info.render;
  const rows = [['Phone', p ? (phones.input(SEAT)?.live ? 'live' : 'silent') : 'none'], ['There and back', ms(p?.rtt)], ['Worst', ms(p?.worst)], ['Route', p ? (p.direct ? 'direct' : 'via server') : '–'], ['Race server', ms(room?.delay)], ['Steering', input.steer.toFixed(2)], ['Slip angle', `${(Math.abs(body.slip) * 57.3).toFixed(0)}°`], ['Game', `${engine.fps} fps`], ['Graphics', `${Q.name}, ${engine.renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL'}`], ['Drawings', info.drawCalls]];
  $('debug').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
}
/** A race is on, or being set up: its cars must be left alone. */
const raceOn = () => racing() || (mode === 'online' && !!room?.me?.racing && room.state.phase !== 'lobby');
/** The same world again, at the level that Q says now. In line with the tracks being loaded. */
function rebuild() {
  loading = loading.catch(() => {}).then(async () => {
    if (raceOn()) return; // takes effect with the next track
    busy++; $('busy').textContent = 'Setting up the picture…';
    try { field?.clear(); field = null; party?.dispose(); party = null; await engine.setQuality(Q.at); minimap = new MiniMap(engine.world.track); } finally { busy--; $('busy').textContent = ''; }
    nameLevel(); parade();
  });
}

// ---------- the beginning ----------

const TIPS = ['Your phone is the steering wheel.', 'Nitro is above the brake, under your left thumb.', 'Tap Brake in a turn to drift. Keep the gas down.', 'Link drifts to multiply your points.', 'Press the gas just before green for a flying start.', 'Drive close behind a rival to go faster.', 'Glowing arrows on the road give you speed.', 'All cars drive the same. Pick your favourite.', 'Knock down six pins for a strike and free nitro.', 'A paper plane is after you? Nitro shakes it off.', 'A bubble blocks one hit. Save it for the last lap.'];
async function begin() {
  const loader = $('loading'); let step = (p) => { loader.style.setProperty('--p', p); $('loading-count').textContent = Math.round(p * 100); };
  const tips = setInterval(() => { const t = $('loading-tip'); t.classList.add('swap'); setTimeout(() => { t.textContent = TIPS[(TIPS.indexOf(t.textContent) + 1) % TIPS.length]; t.classList.remove('swap'); }, 260); }, 2300);
  const opened = performance.now();
  // Stuck for a minute at one step: some graphics drivers never answer. Then once more, as simple as possible.
  let moved = performance.now(); const dog = setInterval(() => { if (document.hidden) moved = performance.now(); if (performance.now() - moved > 60_000) { clearInterval(dog); simpler(); } }, 2000), step0 = step;
  step = (p) => { moved = performance.now(); if (p === 1) clearInterval(dog); step0(p); };
  step(0.08);
  await Promise.allSettled(['600 40px "Barlow Condensed"', 'italic 700 40px "Barlow Condensed"', '800 40px "Bricolage Grotesque Variable"'].map((f) => document.fonts.load(f)));
  step(0.2);
  engine.onLost = () => { $('busy').textContent = 'The graphics chip stopped. Starting again…'; startAgain(); };
  await engine.init($('view'));
  $('graphics').value = Q.auto ? 'auto' : String(Q.at);
  step(0.42);
  if (mode === 'online') { enterRoom(asked.get('room')); await new Promise((r) => { const wait = setInterval(() => { if (room?.state) { clearInterval(wait); r(); } }, 50); }); }
  await loadTrack(room?.state?.map ?? pick.map);
  step(0.78);
  if (mode === 'online') parade(); else { field = null; stand(); }
  // Draw behind the curtain until the shaders are ready, and never cut the opening short.
  last = performance.now();
  for (let i = 0; i < 6; i++) { await new Promise((r) => requestAnimationFrame(r)); frame(performance.now()); }
  // Then see how fast this computer really is, and give it the picture it deserves.
  loading = loading.then(async () => { if (field?.me) for (let i = 0; i < 3 && !raceOn() && await engine.fitComputer(() => frame(performance.now())); i++) { $('loading-tip').textContent = `Tuning the picture for this computer: ${Q.name}`; minimap = new MiniMap(engine.world.track); if (raceOn()) break; field?.clear(); field = null; party?.dispose(); party = null; if (mode === 'online') parade(); else stand(); } });
  // If measuring fails, start on the lightest picture and leave the choice to the player.
  await loading.catch(async (e) => { console.warn('measuring failed', e); choose(-1); $('graphics').value = '-1'; loading = Promise.resolve(); await engine.setQuality(-1); minimap = new MiniMap(engine.world.track); field?.clear(); field = null; party?.dispose(); party = null; if (mode === 'online') parade(); else stand(); setTimeout(() => toast('Graphics set to Lowest. Change it below, or press G while driving', 5000), 2500); });
  nameLevel();
  engine.renderer.setAnimationLoop(frame);
  step(0.92);
  await new Promise((r) => setTimeout(r, Math.max(120, 1900 - (performance.now() - opened))));
  step(1);
  await new Promise((r) => setTimeout(r, 420));
  clearInterval(tips);
  loader.classList.add('go');
  setTimeout(() => loader.remove(), 2200);
  if (Q.auto && Q.at < 2) setTimeout(() => toast(`Graphics: ${Q.name}, picked for this computer`, 3000), 900); // so nobody wonders why it looks plain
  if (mode !== 'online') driveAlone();
}
/** Once more, on the older way of drawing and with the lightest picture. False when that has been tried. */
function simpler() { const url = new URL(location.href); if (url.searchParams.has('webgl')) return false; url.searchParams.set('webgl', ''); url.searchParams.set('graphics', '-1'); location.replace(url); return true; }
begin().catch((e) => {
  console.error(e);
  if (simpler()) return;
  $('loading-tip').textContent = `The game could not start: ${e.message}. Update your browser, or turn on "graphics acceleration" in its settings.`;
});

if (import.meta.env.DEV) {
  const diary = window.diary = [], news = new BroadcastChannel('tilt-test');
  window.game = { engine, phones, pick, diary, get field() { return field; }, get room() { return room; }, get mode() { return mode; }, get race() { return field?.me?.race; }, get car() { return field?.me?.body; }, get best() { return best; }, primary, enterRoom };
  // Lets test/phone-tab.js see the road.
  setInterval(() => { const m = field?.me; if (m?.race) news.postMessage({ map: engine.world.map.id, phase: racing() ? m.race.phase : 'menu', lap: m.race.lap, mark: m.race.mark, off: m.race.off, times: m.race.times, car: { x: m.body.x, z: m.body.z, vx: m.body.vx, vz: m.body.vz, heading: m.body.heading, sliding: m.body.sliding, drift: m.body.drift, slip: m.body.slip, boost: m.body.boost, nitro: m.body.nitro } }); }, 16);
}
