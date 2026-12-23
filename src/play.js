import { PhonePad } from '../kit/phone.js';

const $ = (id) => document.getElementById(id);
const pad = new PhonePad();
const line = (text) => { $('line').textContent = text; };

const slide = Object.assign(document.createElement('div'), { id: 'slide', textContent: '◀ slide to steer ▶' });
$('pad').append(slide);

function hold(el, bit) {
  const fingers = new Set();
  const set = () => { el.classList.toggle('down', fingers.size > 0); pad.press(bit, fingers.size > 0); };
  el.addEventListener('pointerdown', (e) => { fingers.add(e.pointerId); set(); navigator.vibrate?.(8); el.setPointerCapture(e.pointerId); });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(end, (e) => { if (fingers.delete(e.pointerId)) set(); });
}
hold($('gas'), 1); hold($('brake'), 2); hold($('reset'), 4); hold($('fewer'), 8); hold($('more'), 16);

slide.addEventListener('pointerdown', (e) => { slide.setPointerCapture(e.pointerId); slide.from = e.clientX; });
slide.addEventListener('pointermove', (e) => { if (slide.from !== undefined) pad.steerByTouch(Math.max(-1, Math.min(1, (e.clientX - slide.from) / (innerWidth * 0.13)))); });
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

$('start').onclick = () => {
  $('join').hidden = true;
  $('pad').hidden = false;
  document.body.classList.add('playing');
  history.pushState(null, ''); // a stray back-swipe lands here instead of leaving the game
  pad.start();
  setTimeout(() => {
    if (pad.tiltWorks) return;
    useTouch(true);
    line(isSecureContext ? 'No tilt sensor found. Slide to steer.' : 'Tilt needs the https address. Slide to steer.');
  }, 1800);
};
addEventListener('popstate', () => history.pushState(null, ''));
addEventListener('contextmenu', (e) => e.preventDefault());

pad.addEventListener('seat', (e) => line(e.detail.host ? 'You are driving' : 'Waiting for the laptop'));
pad.addEventListener('host', (e) => line(e.detail.on ? 'You are driving' : 'Waiting for the laptop'));
pad.addEventListener('full', () => line('Someone else has this car'));
pad.addEventListener('lost', (e) => { shownNews = undefined; line(e.detail.replaced ? 'Playing in another tab' : 'Reconnecting…'); });
pad.addEventListener('shake', () => { navigator.vibrate?.([20, 20, 40]); $('hint').textContent = 'Nitro!'; setTimeout(() => { $('hint').textContent = 'Shake for nitro'; }, 900); });
const cells = [...$('cells').children];
let shownNews;
pad.addEventListener('tell', ({ detail: d }) => {
  cells.forEach((el, i) => el.style.setProperty('--full', `${Math.min(1, Math.max(0, d.nitro - i)) * 100}%`));
  document.body.classList.toggle('boost', d.boost);
  const resting = d.phase === 'menu' || d.phase === 'done';
  document.body.classList.toggle('resting', resting);
  $('pad').dataset.lit = d.phase === 'lights' ? d.lit : 0;
  $('gas').firstChild.textContent = resting ? 'Start' : 'Gas';
  $('laps').textContent = `${d.laps} ${d.laps === 1 ? 'lap' : 'laps'}`;
  const news = { menu: 'Pick your laps, then press Start', lights: 'Get ready', racing: d.missed ? 'You missed part of the track' : `Lap ${d.lap} of ${d.laps}`, done: `Finished! Best lap ${d.best}` }[d.phase];
  if (news !== shownNews) line(shownNews = news); // leaves short messages alone until something changes
});

(function draw() {
  $('wheel').style.transform = `rotate(${pad.x * 85}deg)`; // answers at once, before the laptop does
  requestAnimationFrame(draw);
})();
