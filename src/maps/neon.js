// Neon City: a cyberpunk town in the rain. Down in the wet streets, up over the skyway, and back through the market.
import { Track } from '../track.js';
import { makeMap } from './build.js';

const SCALE = 1.5, HALF = 9.5;
const points = [
  [-130, -206], [-111, -206], [-92, -206], [-73, -206], [-54, -206], [-35, -207], [-16, -207], [3, -206], [22, -203], [40, -199], [58, -193], [75, -185], [92, -179], [111, -178],
  [130, -182], [148, -187], [165, -195], [183, -202], [202, -204], [221, -203], [238, -196], [255, -187], [270, -176], [282, -161], [288, -143], [290, -124], [285, -106], [274, -91],
  [262, -76], [257, -58], [260, -39], [267, -21], [272, -3], [268, 15], [256, 29], [239, 36], [221, 34], [205, 24], [194, 9], [186, -9], [183, -27], [177, -45],
  [169, -63], [159, -79], [144, -89], [125, -92], [107, -86], [94, -72], [86, -55], [85, -36], [83, -17], [73, -1], [56, 8], [38, 9], [21, 1], [10, -14],
  [5, -33], [4, -52], [4, -71], [3, -88], [-7, -105], [-20, -118], [-38, -123], [-57, -122], [-73, -112], [-83, -96], [-88, -77], [-85, -59], [-77, -42], [-72, -23, 0.2],
  [-71, -4, 0.7], [-67, 14, 1.4], [-60, 32, 2.4], [-50, 48, 3.6], [-35, 58, 5], [-17, 64, 6.2], [2, 68, 7.3], [21, 70, 8], [40, 71, 8.5], [59, 74, 8.7], [77, 79, 8.9], [95, 85, 8.7], [112, 91, 8.4], [130, 97, 7.8],
  [148, 102, 6.9], [167, 101, 5.9], [186, 97, 4.7], [205, 97, 3.5], [223, 99, 2.5], [241, 105, 1.6], [258, 114, 0.8], [272, 127, 0.3], [282, 143], [284, 162], [279, 180], [268, 195], [252, 205], [233, 209],
  [214, 207], [196, 201], [181, 191], [164, 181], [148, 171], [130, 165], [112, 166], [95, 173], [79, 182], [64, 194], [48, 204], [29, 209], [10, 208], [-7, 202],
  [-22, 190], [-35, 176], [-44, 159], [-58, 147], [-76, 141], [-95, 143], [-111, 153], [-124, 166], [-135, 182], [-146, 197], [-163, 206], [-181, 210], [-200, 210], [-219, 207],
  [-237, 202], [-253, 192], [-267, 179], [-277, 164], [-279, 145], [-275, 127], [-262, 113], [-247, 102], [-229, 96], [-210, 95], [-191, 92], [-175, 82], [-163, 67], [-159, 49],
  [-164, 31], [-177, 17], [-194, 9], [-213, 5], [-232, 6], [-250, 3], [-267, -7], [-281, -20], [-289, -37], [-290, -56], [-283, -73], [-269, -86], [-252, -92], [-233, -93],
  [-216, -100], [-203, -114], [-199, -132], [-203, -150], [-205, -169], [-199, -187], [-186, -200], [-168, -207], [-149, -207],
];
const road = new Track(points.map(([x, z, y]) => [x * SCALE, z * SCALE, y]), HALF);
/** Beside the road, facing it. side: 1 left, -1 right. out: units from the middle of the road. */
const by = (share, side, out, name, args = [], shape = null, y, turn = 0) => { const p = road.get(share * road.count); return [name, args, (p.x + p.tz * side * out) / SCALE, (p.z - p.tx * side * out) / SCALE, p.heading - side * Math.PI / 2 + turn, shape, y]; };
const ring = (n, from, to, make) => Array.from({ length: n }, (_, i) => make(from + (to - from) * i / n, i, i % 2 ? 1 : -1));
const post = (r, h) => ({ r, h }), block = (w, d, h) => ({ w, d, h }), WIDE = 27, DEEP = 24;
/** The street is a canyon: houses wall to wall on both sides. The world draws them itself, all in one go. Arguments: height and a number that decides everything else. */
const houses = [1, -1].flatMap((side) => Array.from({ length: Math.floor(road.length / WIDE) }, (_, i) => {
  const n = i * 2 + (side > 0 ? 1 : 0), r = Math.abs(Math.sin(n * 127.1 + 311.7) * 43758.5) % 1, h = Math.round((34 + r * r * 92 + (n % 11 === 0 ? 34 : 0)) / 6.4) * 6.4 + 11;
  return by((i + 0.5) * WIDE / road.length, side, HALF + 1.2 + 8.6 + DEEP / 2 + (n * 7 % 5) * 0.7, 'asset.house', [h, n], block(WIDE + 0.6, DEEP, h));
}));

export const neon = makeMap({
  id: 'neon', world: 'neon', mood: 'night', name: 'Neon City', about: 'Rain, steam and neon. A race through the narrow streets of a city that never sleeps.', laps: 2, exposure: 1.5, tone: 'agx', hero: { power: 0.56, lamps: 2.4, top: '#9fdcf0', side: '#ffb27a' },
  size: [330, 246], walled: true, fenced: true, scale: SCALE, half: HALF, bank: 0.12, pads: [0.03, 0.52],
  points,
  gates: [0.014, 0.56].map((s) => ['neon.gate', [], s, [-1, 1].map((d) => ({ w: 6, d: 5, h: 24, dx: d * 18.6 }))]),
  props: [
    ...ring(30, 0.012, 1, (s, i, d) => by(s, d, 13.6, 'neon2.lamp', [], post(1.2, 17))),
    ...ring(14, 0.045, 1, (s, i, d) => by(s, d, 16.6, 'neon2.vending', [i % 3], block(5, 4, 9))),
    ...ring(9, 0.07, 1, (s, i, d) => by(s, -d, 16.4, 'neon2.noodleCart', [], block(12, 6, 13))),
    ...ring(6, 0.1, 1, (s, i, d) => by(s, -d, 16, 'neon2.robotCop', [], post(3.6, 15))),
    ...ring(8, 0.13, 1, (s, i, d) => by(s, d, 16.6, 'neon2.arcade', [], block(7, 5, 12))),
    ...ring(10, 0.025, 1, (s, i, d) => by(s, -d, 16.6, 'neon2.barrels', [], block(9, 6, 7))),
    ...ring(7, 0.16, 1, (s, i, d) => by(s, d, 16.4, 'neon2.phoneBooth', [], block(6, 6, 13))),
    ...ring(5, 0.19, 1, (s, i, d) => by(s, -d, 16.4, 'neon2.tree', [], post(4, 17))),
    ...houses,
  ],
  scatter: [['neon.tower', [[1], [3], [4]], 7, block(26, 26, 100), 19]],
  loose: [['shrine.daruma', ['#ff8a3a'], 1.9, 1.8, 0.8, [[0.12, 1], [0.24, -1], [0.62, 1], [0.86, -1]].map(([s, d]) => by(s, d, 14.4, '').slice(2, 4))]],
});
