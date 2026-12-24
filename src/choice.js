// What the player picked: name, car, track, laps, rivals. Kept in the browser, so every page knows it.
import { CARS } from './cars/list.js';
import { MAPS } from './maps/index.js';

const KEY = 'tilt-choice', between = (v, lo, hi, other) => (Number.isInteger(v) ? Math.min(hi, Math.max(lo, v)) : other);
export const pick = { name: '', car: 'roadster', map: 'desk', laps: 2, rivals: 5 };
try { Object.assign(pick, JSON.parse(localStorage.getItem(KEY))); } catch { /* first visit */ }
if (!Object.hasOwn(CARS, pick.car)) pick.car = 'roadster';
if (!Object.hasOwn(MAPS, pick.map)) pick.map = 'desk';
/** Change something and remember it. */
export function choose(what) {
  Object.assign(pick, what);
  pick.laps = between(pick.laps, 1, 9, 2); pick.rivals = between(pick.rivals, 0, 7, 5);
  try { localStorage.setItem(KEY, JSON.stringify(pick)); } catch { /* not remembered */ }
}
choose();
