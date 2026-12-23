// Where solid things stand. Kept apart from the models so the whole circuit can be driven in tests.
import { deskTrack } from '../track.js';
import { Solids } from './solids.js';

export const DESK = { hw: 170, hd: 100 };
export const KEYS = { x: -99, z: -64, w: 131, d: 50, base: 0.8, top: 1.25 };
export const RAMP = { x: 124, z: 28, w: 28, d: 34, h: 8 };
export const BOOK = { x: 124, z: -26, w: 36, d: 50, h: 5 };
export const DOWN = { x: 124, z: -59.5, w: 28, d: 17, h: 5 };
export const STEP = { x: 124, z: 5, w: 26, d: 13, h: 4.2 }; // fills the gap, so a slow car rolls across instead of falling in
export const RULER = { x: 34, z: -84, w: 136, d: 16, h: 0.5 };
export const NOTE = { x: 38, z: -51, w: 84, d: 38, h: 0.55 };
export const MUG = { x: -84, z: 30, turn: -0.7 };
export const GATE = { x: 66, z: 74 };
export const LAMP = { x: 157, z: -26 }, PLANT = { x: -153, z: 83 }, CUP = { x: 157, z: 86 }, CUBE = { x: 70, z: 8, turn: 0.5 };
export const NOTES = { x: 99, z: 51, turn: 0.2 }, TAPE = { x: -152, z: -20, turn: 0.35 };
export const PENCILS = [['#E69B3A', -2, -97, 70, 0.01], ['#3E7C82', 72, -97, 66, -0.01], ['#C85B48', -78, -95.5, 74, 0.01], ['#7FA07A', 16, 52, 40, 0.02]];
export const CRAYONS = [['#C85B48', -34, 96, 0.02], ['#F6C66D', -4, 95.5, -0.03], ['#7FA07A', 26, 96, 0.03], ['#7759A8', -66, 96, 0.02]];
export const SPOOLS = [[-144, -4], [-146, 14], [-147, 32], [-144, 50], [-135, 66], [-121, 80], [-103, 88]];
export const POSTS = { x: 20, z: 74, reach: 10.5 }; // the start gate straddles the road

/** Guardrails: short straight pieces along the outside of every corner. */
export function cornerRails(track, solids) {
  const REACH = track.half + 2.3, bendNear = (i) => { for (let k = -5; k <= 5; k++) { const b = track.get(i + k).bend; if (Math.abs(b) > 0.017) return Math.sign(b); } return 0; };
  const post = (i, side) => { const p = track.get(i); return { x: p.x + p.tz * side * REACH, z: p.z - p.tx * side * REACH }; };
  const rails = [];
  for (let i = 0; i < track.count; i += 2) {
    const side = bendNear(i); // a right-hand bend needs its rail on the left
    if (!side) continue;
    const a = post(i, side), b = post(i + 2, side), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, y = solids.height(x, z, 20);
    // Not on the ramps, and never across another piece of road.
    if (y > 2 || y < 0 || track.at.some((p) => Math.hypot(p.x - x, p.z - z) < track.half + 1.4)) continue;
    rails.push({ x, z, y, length: Math.hypot(b.x - a.x, b.z - a.z), turn: Math.atan2(b.x - a.x, b.z - a.z) });
  }
  return rails;
}

export function buildSolids(track = deskTrack()) {
  const s = new Solids(DESK.hw, DESK.hd);
  s.box(KEYS.x, KEYS.z, KEYS.w, KEYS.d, KEYS.base);
  s.box(KEYS.x, KEYS.z, KEYS.w - 5, KEYS.d - 5, KEYS.top, { tag: 'keys' });
  s.box(RAMP.x, RAMP.z, RAMP.w, RAMP.d, 0, { rot: Math.PI, h2: RAMP.h, tag: 'book' });
  s.box(BOOK.x, BOOK.z, BOOK.w, BOOK.d, BOOK.h, { tag: 'book' });
  s.box(STEP.x, STEP.z, STEP.w, STEP.d, STEP.h, { tag: 'book' });
  s.box(DOWN.x, DOWN.z, DOWN.w, DOWN.d, 0, { h2: DOWN.h, tag: 'book' });
  s.box(RULER.x, RULER.z, RULER.w, RULER.d, RULER.h, { tag: 'ruler' });
  s.box(NOTE.x, NOTE.z, NOTE.w, NOTE.d, NOTE.h);
  s.post(MUG.x, MUG.z, 20, 0.5);
  s.post(MUG.x, MUG.z, 13, 24);
  s.box(MUG.x + Math.cos(MUG.turn) * 17, MUG.z - Math.sin(MUG.turn) * 17, 12, 4, 20, { rot: MUG.turn });
  for (const d of [-19, 19]) s.box(GATE.x, GATE.z + d, 18, 11, 18);
  s.post(LAMP.x, LAMP.z, 12.2, 90); s.post(PLANT.x, PLANT.z, 12.4, 70); s.post(CUP.x, CUP.z, 9, 40);
  s.box(CUBE.x, CUBE.z, 15, 15, 15, { rot: CUBE.turn });
  s.box(NOTES.x, NOTES.z, 18, 18, 2.4, { rot: NOTES.turn });
  s.box(TAPE.x, TAPE.z, 26, 14, 24, { rot: TAPE.turn });
  for (const [, x, z, len, rot] of PENCILS) s.box(x, z, len, 3.6, 3.6, { rot });
  for (const [, x, z, rot] of CRAYONS) s.box(x, z, 26, 4, 4, { rot });
  for (const [x, z] of SPOOLS) s.post(x, z, 3, 6);
  for (const d of [-1, 1]) s.post(POSTS.x, POSTS.z + d * POSTS.reach, 1.9, 30);
  s.rails = cornerRails(track, s);
  for (const r of s.rails) s.box(r.x, r.z, 0.8, r.length + 0.3, r.y + 3.6, { rot: r.turn, tag: 'rail' });
  return s;
}

/** Things to knock over: [x, z, turn]. Beside the road, where a wide drift catches them. */
export const LOOSE = {
  pinRed: [[111, 91], [121, 87], [130, 79], [135, 69], [-34, -26], [-24, -27], [4, -30], [100, -12], [107, 3], [108, 18]],
  pinGold: [[-26, 24], [-62, -12], [-108, -10], [-138, -34], [-32, 88], [92, 40], [58, 6], [12, 2]],
  sugar: [[-62, 6, 0.3], [-59, 8, 1], [-61, 10, 0.7], [20, 4, 0.5], [23, 3, 1.1], [21, 7, 0.1], [24, 6, 0.4]],
  dieRed: [[0, 44, 0.4], [40, 12, 0.9]], dieCream: [[6, 48, 1.2], [96, -30, 0.4]],
  eraser: [[-8, 56, 0.4], [108, -96, 1.4], [30, -8 + 22, 0.7]],
  clipViolet: [[8, 12, 0.6], [46, 10, 1.2], [100, 28, 2]], clipBrass: [[-106, 92, 1.6], [44, 18, 2.6]],
};
export const DOMINOES = Array.from({ length: 23 }, (_, i) => [22 + i * 2.7, 47 + Math.sin(i * 0.3) * 1.2, Math.PI / 2 - Math.cos(i * 0.3) * 0.13]);
