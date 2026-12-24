import { PhonePad } from '../kit/phone.js';

const $ = (id) => document.getElementById(id);
const pad = new PhonePad();
pad.useShake = false; // a quick turn of the wheel must never set off the nitro
const line = (text) => { $('line').textContent = text; };
const GAS = 1, BRAKE = 2, RESTART = 4, LEFT = 8, RIGHT = 16, NITRO = 32;

/** A pad big enough to find without looking. It counts as pressed as long as any finger is on it. */
function pedal(el, bit, feel) {
  const fingers = new Set();
  const set = () => { const on = fingers.size > 0; if (on && !el.classList.contains('down')) navigator.vibrate?.(feel); el.classList.toggle('down', on); pad.press(bit, on); };
  el.addEventListener('pointerdown', (e) => { fingers.add(e.pointerId); set(); el.setPointerCapture(e.pointerId); });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(end, (e) => { if (fingers.delete(e.pointerId)) set(); });
}
pedal($('gas'), GAS, 8); pedal($('brake'), BRAKE, 14); pedal($('nitro'), NITRO, 25);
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
$('room').onkeydown = (e) => { if (e.key === 'Enter') $('start').click(); };

$('start').onclick = () => {
  const room = ($('ask').hidden ? code : $('room').value).trim().toUpperCase();
  $('wrong').textContent = '';
  $('room').blur();
  $('join').hidden = true;
  $('pad').hidden = false;
  document.body.classList.add('playing');
  history.pushState(null, ''); // a stray back-swipe lands here instead of leaving the game
  pad.start(room);
  setTimeout(() => {
    if (pad.tiltWorks || pad.useTouch) return;
    useTouch(true);
    // An iPhone player may still be reading the question about motion access.
    pad.addEventListener('tilt', () => { useTouch(false); line('Tilt to steer'); }, { once: true });
    line(isSecureContext ? 'No tilt sensor found. Slide to steer.' : 'Tilt needs the https address. Slide to steer.');
  }, 1800);
};
addEventListener('popstate', () => history.pushState(null, ''));
addEventListener('contextmenu', (e) => e.preventDefault());

pad.addEventListener('seat', (e) => line(e.detail.host ? 'Connected' : 'Waiting for the laptop'));
pad.addEventListener('host', (e) => line(e.detail.on ? 'Connected' : 'Waiting for the laptop'));
pad.addEventListener('noroom', () => {
  $('wrong').textContent = 'No game has that code. Look at the laptop and try again.';
  $('ask').hidden = $('join').hidden = false;
  $('pad').hidden = true;
  document.body.classList.remove('playing');
});
pad.addEventListener('full', () => line('Another phone is driving this car'));
let shown = '';
pad.addEventListener('lost', (e) => { shown = ''; line(e.detail.replaced ? 'Playing in another tab' : 'Reconnecting…'); });
const cells = [...$('cells').children];
pad.addEventListener('tell', ({ detail: d }) => {
  document.documentElement.style.setProperty('--car', d.tint);
  document.body.classList.toggle('menu', d.phase === 'menu');
  document.body.classList.toggle('boost', !!d.boost);
  document.body.classList.toggle('ready-nitro', d.nitro >= 1);
  $('pad').dataset.lit = d.phase === 'lights' ? d.lit : 0;
  cells.forEach((el, i) => el.style.setProperty('--full', `${Math.min(1, Math.max(0, (d.nitro ?? 0) - i)) * 100}%`));
  $('speed').firstElementChild.textContent = d.speed ?? 0;
  $('ring').style.strokeDashoffset = 100 - (d.charge ?? 0) * 100;
  $('ring').style.stroke = d.charge > 0.95 ? '#ff4fa0' : d.charge > 0.65 ? '#ffc53d' : '#9defff';
  $('score').firstElementChild.textContent = d.drift > 60 ? d.drift.toLocaleString('en') : d.place ? `${d.place}${['th', 'st', 'nd', 'rd'][d.place] ?? 'th'}` : '';
  $('score').lastElementChild.textContent = d.drift > 60 ? `× ${d.times}` : d.place ? 'place' : '';
  $('car').textContent = d.car ?? '';
  $('action').textContent = d.action ?? 'Start';
  if (d.text !== shown) line(shown = d.text); // leaves short messages alone until something changes
});

(function draw() {
  $('wheel').style.transform = `rotate(${pad.x * 85}deg)`; // answers at once, before the laptop does
  requestAnimationFrame(draw);
})();
