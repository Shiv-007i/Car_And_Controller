import { PhonePad } from '../kit/phone.js';

const $ = (id) => document.getElementById(id);
const pad = new PhonePad();
pad.useShake = false; // a quick turn of the wheel must never set off the nitro
const line = (text) => { $('line').textContent = text; };
const GAS = 1, BRAKE = 2, RESTART = 4, LEFT = 8, RIGHT = 16, NITRO = 32, DRIFT = 64;

/**
 * One tall pad per thumb with two zones. The thumb slides up into the special zone without letting go,
 * so nitro comes on top of gas and drift on top of brake.
 */
function thumb(el, main, extra) {
  const fingers = new Map(), low = el.querySelector('.low'), high = el.querySelector('.high');
  const set = () => {
    const up = [...fingers.values()].includes('high'), on = fingers.size > 0;
    if (up && !high.classList.contains('down')) navigator.vibrate?.(25); else if (on && !low.classList.contains('down') && !up) navigator.vibrate?.(8);
    high.classList.toggle('down', up); low.classList.toggle('down', on);
    pad.press(main, on); pad.press(extra, up);
  };
  const zone = (e) => (e.clientY < high.getBoundingClientRect().bottom ? 'high' : 'low');
  el.addEventListener('pointerdown', (e) => { fingers.set(e.pointerId, zone(e)); set(); el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (fingers.has(e.pointerId) && fingers.get(e.pointerId) !== zone(e)) { fingers.set(e.pointerId, zone(e)); set(); } });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(end, (e) => { if (fingers.delete(e.pointerId)) set(); });
}
thumb($('right'), GAS, NITRO);
thumb($('left'), BRAKE, DRIFT);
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
  $('car').textContent = d.car ?? '';
  $('action').textContent = d.action ?? 'Start';
  if (d.text !== shown) line(shown = d.text); // leaves short messages alone until something changes
});

(function draw() {
  $('wheel').style.transform = `rotate(${pad.x * 85}deg)`; // answers at once, before the laptop does
  requestAnimationFrame(draw);
})();
