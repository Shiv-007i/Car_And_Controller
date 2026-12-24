// What every page except the race itself shares: the phone, which stays connected from page to page,
// and works as a remote control here. Its big button presses the page's main button.
import { BUTTON, PhoneHost } from '../../kit/host.js';
import { CARS, CAR_IDS } from '../cars/list.js';
import { choose, pick } from '../choice.js';
import { phoneCard } from '../phone-card.js';
import { clockText } from '../race.js';

export { CARS, CAR_IDS, choose, clockText, pick };
export const $ = (id) => document.getElementById(id);
export const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

const phones = new PhoneHost({ players: 1 }), chip = $('phone-chip'), SEAT = 0;
const open = (on) => { document.body.classList.toggle('show-phone', on); chip.setAttribute('aria-expanded', on); };
open(document.body.classList.contains('show-phone'));
chip.onclick = () => open(!document.body.classList.contains('show-phone'));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.body.classList.contains('home')) open(false); });
phoneCard(phones, (on) => { chip.lastElementChild.textContent = on ? 'Phone connected' : 'Connect phone'; });
phones.addEventListener('join', () => phones.buzz(SEAT, [30, 40, 60]));
phones.addEventListener('replaced', () => { $('link').textContent = 'The phone moved to another tab of this game.'; });

/** Pages that show the car hear about a change here. */
export const news = new EventTarget();
export function setCar(car) { choose({ car }); news.dispatchEvent(new Event('car')); }
let held = 0;
setInterval(() => {
  const now = phones.input(SEAT)?.buttons ?? 0, pressed = now & ~held;
  held = now;
  if (pressed & BUTTON.A) document.querySelector('[data-main]')?.click();
  for (const [b, by] of [[BUTTON.D, -1], [BUTTON.E, 1]]) if (pressed & b) setCar(CAR_IDS[(CAR_IDS.indexOf(pick.car) + by + CAR_IDS.length) % CAR_IDS.length]);
}, 30);
setInterval(() => phones.tell(SEAT, { phase: 'menu', tint: CARS[pick.car].tint, car: CARS[pick.car].name, action: document.querySelector('[data-main]')?.dataset.main ?? 'Start', nitro: 0, text: '' }), 200);

/** Steppers: data-laps="1", data-laps="-1" and so on. */
export const steps = (what, change) => { for (const b of document.querySelectorAll(`[data-${what}]`)) b.onclick = () => change(Number(b.dataset[what])); };
