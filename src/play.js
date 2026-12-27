import { PhonePad } from '../kit/phone.js';
import { serverOf } from '../kit/where.js';
import { CARS } from './cars/list.js';
import { ITEMS } from './items/list.js';

const $ = (id) => document.getElementById(id);
const pad = new PhonePad();
pad.useShake = false; // a quick turn of the wheel must never set off the nitro
const line = (text) => { $('line').textContent = text; };
const GAS = 1, BRAKE = 2, RESTART = 4, LEFT = 8, RIGHT = 16, NITRO = 32, ITEM = 64;

/** A pad big enough to find without looking. It counts as pressed as long as any finger is on it. */
function pedal(el, bit, feel) {
  const fingers = new Set();
  const set = () => { const on = fingers.size > 0; if (on && !el.classList.contains('down')) navigator.vibrate?.(feel); el.classList.toggle('down', on); pad.press(bit, on); };
  el.addEventListener('pointerdown', (e) => { fingers.add(e.pointerId); set(); el.setPointerCapture(e.pointerId); });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(end, (e) => { if (fingers.delete(e.pointerId)) set(); });
}
pedal($('gas'), GAS, 8); pedal($('brake'), BRAKE, 14); pedal($('nitro'), NITRO, 25); pedal($('item'), ITEM, 25);
function hold(el, bit) {
  el.addEventListener('pointerdown', (e) => { pad.press(bit, true); navigator.vibrate?.(12); el.setPointerCapture(e.pointerId); });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(end, () => pad.press(bit, false));
}
hold($('reset'), RESTART); hold($('before'), LEFT); hold($('after'), RIGHT); hold($('action'), GAS);

const slide = $('slide');
slide.addEventListener('pointerdown', (e) => { slide.setPointerCapture(e.pointerId); slide.from = e.clientX; });
slide.addEventListener('pointermove', (e) => { if (slide.from !== undefined) pad.steerByTouch(Math.max(-1, Math.min(1, (e.clientX - slide.from) / (innerWidth * 0.12)))); });
for (const end of ['pointerup', 'pointercancel']) slide.addEventListener(end, () => { slide.from = undefined; pad.steerByTouch(0); });

function useTouch(on) {
  pad.useTouch = on;
  pad.steerByTouch(0);
  pad.useLevel();
  document.body.classList.toggle('touch', on);
  $('mode').textContent = on ? 'Tilt steer' : 'Touch steer';
}
$('mode').onclick = () => useTouch(!pad.useTouch);
$('center').onclick = () => { pad.centerHere(); navigator.vibrate?.(20); line('This is straight now'); };

const code = new URLSearchParams(location.search).get('room') ?? '';
$('ask').hidden = !!code;

// Two kinds of code. Five letters lead straight to one laptop. Six digits are a room full of friends: ask which laptop is yours.
let asking = 0, question = 0; // question: counts up, so an answer that comes too late is recognised
async function whichLaptop(room) {
  clearTimeout(asking);
  const now = ++question;
  let res, seats;
  try { res = await fetch(`${serverOf(room)}/api/room?code=${room}`); ({ seats } = await res.json()); } catch { if (now === question) asking = setTimeout(() => whichLaptop(room), 2000); return; }
  if (now !== question) return;
  if (!res.ok) { $('who').hidden = true; $('ask').hidden = $('start').hidden = false; $('wrong').textContent = res.status === 429 ? 'Too many wrong codes. Wait a minute.' : 'No room has that code. Look at the laptop and try again.'; return; }
  $('ask').hidden = $('start').hidden = true; $('who').hidden = false; $('none').hidden = seats.length > 0;
  $('laptops').replaceChildren(...seats.map((s) => Object.assign(document.createElement('button'), { type: 'button', textContent: s.taken ? `${s.name} (has a phone)` : s.name, onclick: () => (s.taken ? ($('wrong').textContent = `${s.name} has a phone already. To take over, scan the code on that laptop.`) : take(s.phone)) })));
  $('laptops').childNodes.forEach((b, i) => b.style.setProperty('--tint', CARS[seats[i].car]?.tint));
  asking = setTimeout(() => whichLaptop(room), 2000); // friends keep arriving
}
$('room').onkeydown = (e) => { if (e.key === 'Enter') $('start').click(); };

$('start').onclick = () => {
  if (again) { const go = again; again = null; return go(); }
  const room = ($('ask').hidden ? code : $('room').value).replace(/\s/g, '').toUpperCase();
  $('wrong').textContent = '';
  $('room').blur();
  if (/^\d{6}(\d\d)?$/.test(room)) whichLaptop(room); else take(room);
};
// A phone often throws the page away while its player looks at something else. Then the wheel is taken again without a question.
const WHEEL = 'tilt-wheel', wheel = { get() { try { const w = JSON.parse(localStorage.getItem(WHEEL)); return w && Date.now() - w.at < 600_000 && (!code || w.code === code) ? w : null; } catch { return null; } }, set(room) { try { if (room) localStorage.setItem(WHEEL, JSON.stringify({ room, code, at: Date.now() })); else localStorage.removeItem(WHEEL); } catch { /* not remembered */ } } };
const canFill = !!document.documentElement.requestFullscreen, filled = () => document.body.classList.toggle('unfilled', canFill && !document.fullscreenElement);
document.addEventListener('fullscreenchange', filled); document.addEventListener('visibilitychange', filled);
let mine = ''; // the laptop this phone steers, or steered
function take(room, force = false) {
  mine = room;
  clearTimeout(asking); question++;
  $('join').hidden = $('share').hidden = true;
  $('pad').hidden = false;
  document.body.classList.add('playing');
  history.pushState(null, ''); // a stray back-swipe lands here instead of leaving the game
  pad.start(room, force);
  setTimeout(() => {
    if (pad.tiltWorks || pad.useTouch) return;
    useTouch(true);
    // An iPhone player may still be reading the question about motion access.
    pad.addEventListener('tilt', () => { useTouch(false); line('Tilt to steer'); }, { once: true });
    line(globalThis.DeviceOrientationEvent?.requestPermission ? 'Tap once to steer by tilting' : isSecureContext ? 'No tilt sensor found. Slide to steer.' : 'Tilt needs the https address. Slide to steer.');
  }, 1800);
}
addEventListener('popstate', () => history.pushState(null, ''));
addEventListener('contextmenu', (e) => e.preventDefault());

pad.addEventListener('seat', (e) => { line(e.detail.host ? 'Connected' : 'Waiting for the laptop'); wheel.set(mine); filled(); });
setInterval(() => { if (pad.seat !== null && document.visibilityState === 'visible') wheel.set(mine); }, 15_000);
for (const gone of ['out', 'noroom', 'full']) pad.addEventListener(gone, () => wheel.set(null));
pad.addEventListener('host', (e) => line(e.detail.on ? 'Connected' : 'Waiting for the laptop'));
/** Back to the first screen. */
function out(why) {
  $('wrong').textContent = why;
  $('who').hidden = true;
  $('join').hidden = $('start').hidden = false;
  $('pad').hidden = true;
  document.body.classList.remove('playing');
}
pad.addEventListener('noroom', () => { if (/^\d{6}(\d\d)?$/.test(code)) { out(''); return whichLaptop(code); } out('No game has that code. Look at the laptop and try again.'); $('ask').hidden = false; $('hello').hidden = false; $('start').textContent = 'Take the wheel'; again = null; });
// One car, many hands: the next driver scans the code on the laptop, opens the link, or simply takes over.
let again = null; // what the big button does once this phone has a laptop
function offer(why, button, force) {
  out(why);
  $('ask').hidden = $('hello').hidden = true;
  $('start').textContent = button;
  $('share').hidden = false;
  again = () => take(mine, force);
}
pad.addEventListener('full', () => offer('Another phone is driving this car. Do you want to take over?', 'Take over', true));
pad.addEventListener('out', ({ detail: { why } }) => offer(why === 'taken' ? 'A friend has the wheel now.' : 'This phone has let go. The next driver can scan the code on the laptop.', 'Drive again', false));
$('share').onclick = async () => {
  const url = `${location.origin}/play?room=${mine}`;
  try { if (navigator.share) await navigator.share({ title: 'TILT//RACE', text: 'Take the wheel of my car', url }); else { await navigator.clipboard.writeText(url); $('share').textContent = 'Link copied'; } } catch { /* they changed their mind */ }
};
let sure = 0;
$('away').onclick = () => {
  if (performance.now() < sure) { sure = 0; $('away').textContent = 'Hand over'; pad.leave(); return; }
  sure = performance.now() + 2500; $('away').textContent = 'Tap again'; navigator.vibrate?.(20);
  setTimeout(() => { if (performance.now() >= sure) $('away').textContent = 'Hand over'; }, 2550);
};
let shown = '';
let giveUp = 0;
pad.addEventListener('seat', () => { clearTimeout(giveUp); if (again && !document.body.classList.contains('playing')) { again = null; $('join').hidden = $('share').hidden = true; $('pad').hidden = false; document.body.classList.add('playing'); } }); // it came back by itself
pad.addEventListener('lost', (e) => { shown = ''; clearTimeout(giveUp); if (!e.detail.replaced) giveUp = setTimeout(() => { if (document.body.classList.contains('playing')) offer('No connection to the game. Check your Wi-Fi or mobile data. The game keeps trying.', 'Connect again', false); }, 9000); line(e.detail.replaced ? 'Playing in another tab' : 'Reconnecting…'); });
const cells = [...$('cells').children];
pad.addEventListener('tell', ({ detail: d }) => {
  if (!d || typeof d !== 'object') return;
  document.documentElement.style.setProperty('--car', d.tint);
  document.body.classList.toggle('menu', d.phase === 'menu');
  document.body.classList.toggle('boost', !!d.boost);
  document.body.classList.toggle('ready-nitro', d.nitro >= 1);
  $('pad').dataset.lit = d.phase === 'lights' ? d.lit : 0;
  cells.forEach((el, i) => el.style.setProperty('--full', `${Math.min(1, Math.max(0, (d.nitro ?? 0) - i)) * 100}%`));
  if ($('item').dataset.kind !== (d.item ?? '')) {
    $('item').dataset.kind = d.item ?? '';
    $('item-art').hidden = !d.item;
    if (d.item) $('item-art').src = `/items/${d.item}.webp`;
    $('item').lastElementChild.textContent = ITEMS[d.item]?.name ?? 'Item';
  }
  $('speed').firstElementChild.textContent = d.speed ?? 0;
  $('ring').style.strokeDashoffset = 100 - (d.charge ?? 0) * 100;
  $('ring').style.stroke = d.charge > 0.95 ? '#ff4fa0' : d.charge > 0.65 ? '#ffc53d' : '#9defff';
  $('score').firstElementChild.textContent = d.drift > 60 ? d.drift.toLocaleString('en') : d.place ? `${d.place}${['th', 'st', 'nd', 'rd'][d.place] ?? 'th'}` : '';
  $('score').lastElementChild.textContent = d.drift > 60 ? `× ${d.times}` : d.place ? 'place' : '';
  $('reset').textContent = d.solo ? 'Restart lap' : 'Back on road';
  $('car').textContent = d.car ?? '';
  $('action').textContent = d.action ?? 'Start';
  if (d.text !== shown) line(shown = d.text); // leaves short messages alone until something changes
});

(function draw() {
  $('wheel').style.transform = `rotate(${pad.x * 85}deg)`; // answers at once, before the laptop does
  requestAnimationFrame(draw);
})();
// Straight back behind the wheel, or the usual questions.
const before = wheel.get();
if (before) take(before.room); else if (/^\d{6}(\d\d)?$/.test(code)) whichLaptop(code);
