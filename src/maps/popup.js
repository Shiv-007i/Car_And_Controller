// A pop-up picture book: everything beside the road is a flat drawing that stands up and faces whoever comes driving.
import { Track } from '../track.js';
import { makeMap } from './build.js';

const SCALE = 1.42, HALF = 9;
const points = [
  [-140, -180], [-70, -182], [0, -182], [70, -180], [140, -182], [200, -170], [246, -136], [256, -84], [226, -42], [176, -34], [130, -58], [88, -100], [36, -116], [-14, -92], [-24, -44], // round the cat
  [10, -8, 4], [60, 6, 8], [112, 10, 8], [160, 22, 4], [206, 40], [244, 78], [250, 126], [214, 166], [160, 180], [104, 168], [72, 130], [40, 92], [-6, 84], [-44, 112], [-66, 154], [-112, 180], // over the flyover and through the town
  [-170, 182], [-226, 166], [-258, 124], [-250, 74], [-210, 44], [-158, 52], [-112, 64], [-84, 30], [-96, -14], [-140, -34], [-190, -26], [-234, -50], [-262, -96], [-248, -146], [-202, -176],
];
const road = new Track(points.map(([x, z, y]) => [x * SCALE, z * SCALE, y]), HALF);
/** Beside the road, turned towards the cars that come. side: 1 left, -1 right. out: units from the middle of the road. */
const by = (share, side, out, name, args = [], shape = null, y) => { const p = road.get(share * road.count); return [name, args, (p.x + p.tz * side * out) / SCALE, (p.z - p.tx * side * out) / SCALE, p.heading + Math.PI + side * 0.42, shape, y]; };
const flat = (w, h) => ({ w, d: 1.8, h }), HOUSES = [0, 1, 2, 3, 4, 5];
const town = (from, to, n, out = 27) => Array.from({ length: n }, (_, i) => { const share = from + (to - from) * i / (n - 1), side = i % 2 ? 1 : -1; return i % 5 === 3 ? by(share, side, out, 'toontown.tower', [i % 3], flat(10, 50)) : i % 7 === 5 ? by(share, side, out, 'toontown.cafe', [], flat(22, 19)) : by(share, side, out, 'toontown.house', [HOUSES[(i * 5 + 1) % 6]], flat(18, 24)); });
const row = (from, to, n, out, name, kinds, shape) => Array.from({ length: n }, (_, i) => by(from + (to - from) * i / (n - 1), i % 2 ? 1 : -1, out + (i % 3) * 3, name, kinds ? [i % kinds] : [], shape));

export const popup = makeMap({
  id: 'popup', world: 'popup', mood: 'day', name: 'Pop-Up Land', about: 'A cartoon picture book comes to life: flat houses, smiling clouds and a cat as big as a tower.', laps: 2, exposure: 0.66,
  size: [300, 210], walled: true, scale: SCALE, half: HALF, bank: 0.14, pads: [0.03, 0.42, 0.77],
  points,
  gates: [['toontown.arch', [], 0.012, [-1, 1].map((s) => ({ w: 8, d: 3, h: 26, dx: s * 18 }))], ['toontown.arch', [], 0.53, [-1, 1].map((s) => ({ w: 8, d: 3, h: 26, dx: s * 18 }))]],
  props: [
    by(0.225, 1, 44, 'toonland.cat', [], flat(18, 30)), by(0.1, -1, 40, 'toonland.dino', [], flat(34, 36)), by(0.31, -1, 46, 'toonland.whale', [], flat(34, 20)), by(0.7, 1, 38, 'toontown.rocket', [], flat(12, 38)), by(0.9, -1, 42, 'toonland.dino', [], flat(34, 36)), by(0.8, 1, 42, 'toonland.cat', [], flat(18, 30)),
    ...town(0.4, 0.64, 18), ...town(0.03, 0.09, 6), ...row(0.11, 0.22, 10, 21, 'toonland.tree', 5, { r: 1.1, h: 20 }), ...row(0.24, 0.3, 6, 20, 'toonland.flower', 4, { r: 1.2, h: 14 }), ...row(0.66, 0.76, 9, 21, 'toonland.tree', 5, { r: 1.1, h: 20 }), ...row(0.78, 0.88, 9, 20, 'toonland.flower', 4, { r: 1.2, h: 14 }), ...row(0.9, 0.98, 6, 21, 'toonland.tree', 5, { r: 1.1, h: 20 }),
    ...[0.135, 0.255, 0.45, 0.6, 0.74, 0.86].map((s, i) => by(s, i % 2 ? 1 : -1, 17, 'toontown.signBoom', [i % 4], { r: 1, h: 14 })), ...[0.06, 0.17, 0.48, 0.57, 0.68, 0.95].map((s, i) => by(s, i % 2 ? -1 : 1, 15.5, 'toontown.lampPost', [], { r: 0.8, h: 14 })), by(0.28, 1, 24, 'toonland.mushroom', [], flat(6, 9)), by(0.83, -1, 24, 'toonland.mushroom', [], flat(6, 9)), by(0.72, -1, 22, 'toonland.cactus', [], { r: 0.9, h: 14 }),
    ...[[0.05, 60, 62, 0], [0.2, -60, 74, 1], [0.37, 66, 66, 2], [0.5, -56, 78, 0], [0.66, 60, 70, 1], [0.85, -64, 64, 2]].flatMap(([s, out, y, k]) => { const b = by(s, Math.sign(out), Math.abs(out), 'toontown.balloon', [k], null, y); return [b, [...b.slice(0, 4), b[4] + Math.PI / 2, ...b.slice(5)]]; }), // two crossed, because they are seen from everywhere
  ],
  loose: [['playroom.toyBall', ['#ff5d5d'], 2.4, 2.5, 0.7, [[-60, -160], [150, -70], [0, 104], [-180, 20]]], ['playroom.toyBall', ['#ffd23f'], 2.4, 2.5, 0.7, [[110, -140], [180, 120], [-120, 20]]]],
});
