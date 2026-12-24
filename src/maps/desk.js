// Where solid things stand. Kept apart from the models so the whole circuit can be driven in tests.
import { Track, arc } from '../track.js';
import { Solids } from '../world/solids.js';
import { aside, wide } from './build.js';
import { guardRails } from './rails.js';

const deskTrack = () => new Track([
  [20, 140], [70, 140], [130, 140], [176, 140], ...arc(208, 96, 44, 90, 0),            // start straight, under the headphones
  [252, 66], [252, 36], [252, 6], [252, -30], [252, -70], [250, -104], ...arc(208, -108, 42, 0, -90), // up the book, jump, down again
  [168, -150], [100, -150], [40, -149], [6, -140], [-22, -122], [-22, -94], [10, -77], [58, -74], [104, -88], [150, -96], [190, -74], [200, -30], // flat out along the ruler, into the esses
  [170, 0], [126, 0], [88, -24], [46, -30], [12, -8], [16, 30], [52, 46], [96, 40], [142, 36], [176, 60], [168, 96], [128, 106], [82, 98], [36, 94], // round the puzzle cube
  [-4, 78], [-30, 44], [-34, 0], [-46, -44], [-72, -82], [-110, -102], [-160, -110], [-212, -114], [-254, -92], [-268, -46], [-248, -4], [-204, 10], // across the keys
  [-156, -4], [-116, -11], [-84, 6], [-82, 36], [-114, 54], [-160, 52], [-214, 52], [-252, 78], [-256, 120], [-226, 152], [-180, 154], [-144, 134], [-104, 124], [-64, 142], [-22, 144], // round the mug and home
], 8.5);

export const DESK = { hw: 300, hd: 176 };
const BOX = [DESK.hw, DESK.hd], SHIFT = 32; // SHIFT: the ramp, the book and the way down stand this much nearer the first corner than on the first, small desk
export const KEYS = { x: -186, z: -108, w: 131, d: 50, base: 0.8, top: 1.25 };
export const RAMP = { x: 252, z: 28 + SHIFT, w: 28, d: 34, h: 8 };
export const BOOK = { x: 252, z: -26 + SHIFT, w: 36, d: 50, h: 5 };
export const DOWN = { x: 252, z: -59.5 + SHIFT, w: 28, d: 17, h: 5 };
export const STEP = { x: 252, z: 5 + SHIFT, w: 26, d: 13, h: 4.2 }; // fills the gap, so a slow car rolls across instead of falling in
export const RULER = { x: 104, z: -150, w: 136, d: 20, h: 0.5 };
export const MUG = { x: -200, z: 103, turn: -0.7 };
export const GATE = { x: 112, z: 140 };
export const POSTS = { x: 20, z: 140, reach: 13 }; // the start gate straddles the road

const track = deskTrack(), taken = [[MUG.x, MUG.z, 26], [KEYS.x, KEYS.z, 74], [GATE.x, GATE.z, 30], [RULER.x, RULER.z, 20], [BOOK.x, BOOK.z, 34], [RAMP.x, RAMP.z, 26], [POSTS.x, POSTS.z, 16]];
/** Finds each thing the free spot nearest to where it was wanted. */
function put(x, z, turn, shape) { const at = aside(track, BOX, taken, x, z, turn, shape); if (at) taken.push([...at, wide(shape)]); return at; }
const stand = (x, z, turn, shape) => { const at = put(x, z, turn, shape); if (!at) throw new Error(`no room on the desk near ${x}, ${z}`); return { x: at[0], z: at[1], turn }; };
const row = (list, shape) => list.map(([a, x, z, len, turn]) => { const at = put(x, z, turn, shape(len)); return at && [a, ...at, len, turn]; }).filter(Boolean);

export const NOTE = stand(-172, -46, 0, { w: 84, d: 38, h: 0.55 });
export const LAMP = stand(284, -140, 0, { r: 12.2, h: 90 }), PLANT = stand(-284, 158, 0, { r: 12.4, h: 70 }), CUP = stand(284, 150, 0, { r: 9, h: 40 }), CUBE = stand(140, 70, 0.5, { w: 15, d: 15, h: 15 });
export const NOTES = stand(214, 104, 0.2, { w: 18, d: 18, h: 2.4 }), TAPE = stand(-20, 20, 0.35, { w: 26, d: 14, h: 24 });
export const PENCILS = row([['#E69B3A', 150, -168, 70, 0.01], ['#3E7C82', 60, -168, 66, -0.01], ['#C85B48', -40, -165, 74, 0.01], ['#7FA07A', 40, 118, 40, 0.02], ['#7759A8', 60, 10, 50, 0.1], ['#E69B3A', -130, 90, 50, 1.2], ['#3E7C82', 120, -50, 60, 0.2], ['#C85B48', -60, 60, 44, 1.4]], (len) => ({ w: len, d: 3.6, h: 3.6 }));
export const CRAYONS = row([['#C85B48', -34, 166, 26, 0.02], ['#F6C66D', -4, 165, 26, -0.03], ['#7FA07A', 60, 166, 26, 0.03], ['#7759A8', -90, 166, 26, 0.02], ['#E69B3A', -60, 100, 26, 0.7], ['#3E7C82', 100, 70, 26, -0.3], ['#C85B48', 220, -40, 26, 1.2], ['#F6C66D', 160, -40, 26, 0.5], ['#7FA07A', -130, 30, 26, 0.4], ['#7759A8', 0, -40, 26, 1.1]], (len) => ({ w: len, d: 4, h: 4 }));
export const SPOOLS = [[-284, -20], [-286, 6], [-286, 34], [-284, 62], [-284, 90], [-276, 116], [-120, 166], [-60, -120], [-40, -130], [60, -120], [220, -60], [226, 40], [-60, -10], [40, 6], [0, 110]].map(([x, z]) => put(x, z, 0, { r: 3, h: 6 })).filter(Boolean);

function buildSolids(track) {
  const s = new Solids(DESK.hw, DESK.hd);
  s.box(KEYS.x, KEYS.z, KEYS.w, KEYS.d, KEYS.base);
  s.box(KEYS.x, KEYS.z, KEYS.w - 5, KEYS.d - 5, KEYS.top, { tag: 'keys' });
  s.box(RAMP.x, RAMP.z, RAMP.w, RAMP.d, 0, { rot: Math.PI, h2: RAMP.h, tag: 'book' });
  s.box(BOOK.x, BOOK.z, BOOK.w, BOOK.d, BOOK.h, { tag: 'book' });
  s.box(STEP.x, STEP.z, STEP.w, STEP.d, STEP.h, { tag: 'book' });
  s.box(DOWN.x, DOWN.z, DOWN.w, DOWN.d, 0, { h2: DOWN.h, tag: 'book' });
  s.box(RULER.x, RULER.z, RULER.w, RULER.d, RULER.h, { tag: 'ruler' });
  s.box(NOTE.x, NOTE.z, 84, 38, 0.55);
  s.post(MUG.x, MUG.z, 20, 0.5);
  s.post(MUG.x, MUG.z, 13, 24);
  s.box(MUG.x + Math.cos(MUG.turn) * 17, MUG.z - Math.sin(MUG.turn) * 17, 12, 4, 20, { rot: MUG.turn });
  for (const d of [-19, 19]) s.box(GATE.x, GATE.z + d, 18, 11, 18);
  s.post(LAMP.x, LAMP.z, 12.2, 90); s.post(PLANT.x, PLANT.z, 12.4, 70); s.post(CUP.x, CUP.z, 9, 40);
  s.box(CUBE.x, CUBE.z, 15, 15, 15, { rot: CUBE.turn });
  s.box(NOTES.x, NOTES.z, 18, 18, 2.4, { rot: NOTES.turn });
  s.box(TAPE.x, TAPE.z, 26, 14, 24, { rot: TAPE.turn });
  for (const [, x, z, len, rot] of PENCILS) s.box(x, z, len, 3.6, 3.6, { rot });
  for (const [, x, z, len, rot] of CRAYONS) s.box(x, z, len, 4, 4, { rot });
  for (const [x, z] of SPOOLS) s.post(x, z, 3, 6);
  for (const d of [-1, 1]) s.post(POSTS.x, POSTS.z + d * POSTS.reach, 1.9, 30);
  s.rails = guardRails(track, s);
  return s;
}

export const DOMINOES = Array.from({ length: 23 }, (_, i) => [60 + i * 2.7, 119 + Math.sin(i * 0.3) * 1.2, Math.PI / 2 - Math.cos(i * 0.3) * 0.13]);
for (const [x, z] of DOMINOES) taken.push([x, z, 3]);
/** Things to knock over: [x, z, turn]. Beside the road, where a wide drift catches them. */
const beside = (spots, r) => spots.map(([share, side, turn = share * 40]) => { const p = track.get(share * track.count), d = side * (track.edge + r + 5), at = put(p.x + p.tz * d, p.z - p.tx * d, 0, { r: r + 1 }); return at && [...at, turn]; }).filter(Boolean);
export const LOOSE = {
  pinRed: beside([[0.1, 1], [0.105, 1], [0.11, 1], [0.27, -1], [0.33, 1], [0.335, 1], [0.44, -1], [0.5, 1], [0.66, 1], [0.665, 1], [0.8, -1], [0.93, 1]], 1.4),
  pinGold: beside([[0.115, 1], [0.24, 1], [0.3, 1], [0.47, 1], [0.56, -1], [0.62, 1], [0.83, 1], [0.95, -1]], 1.4),
  sugar: beside([[0.86, -1], [0.863, -1], [0.866, -1], [0.41, 1], [0.413, 1], [0.416, 1], [0.6, -1], [0.603, -1]], 1.5),
  dieRed: beside([[0.36, -1], [0.7, -1], [0.98, 1]], 2), dieCream: beside([[0.38, -1], [0.53, -1], [0.76, -1]], 2),
  eraser: beside([[0.35, 1], [0.58, 1], [0.9, 1]], 2.7),
  clipViolet: beside([[0.31, -1], [0.49, -1], [0.78, 1]], 2.1), clipBrass: beside([[0.45, 1], [0.64, -1], [0.97, -1]], 2.1),
};

export const desk = { id: 'desk', size: BOX, name: 'Sunset Desk', about: 'Over the book, along the ruler, across the keyboard and round the mug.', laps: 3, track: deskTrack, solids: buildSolids };
