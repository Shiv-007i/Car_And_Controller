import { arc } from '../track.js';
import { makeMap } from './build.js';
import { along } from './extras.js';

const GATE = [{ w: 23, d: 50, h: 40, dx: -24.4 }, { w: 23, d: 50, h: 40, dx: 24.4 }]; // the castle, either side of its gateway

export const beach = makeMap({
  id: 'beach', world: 'beach', mood: 'day', scale: 1.7, name: 'Sandcastle Bay', about: 'Wide sweeping bends at full speed, straight through the castle.', laps: 2, exposure: 0.66,
  size: [265, 172], half: 9.5, bank: 0.2, pads: [0.02, 0.383, 0.985],
  beside: along('beach2', 0.07),
  points: [
    [-90, 140], [0, 140], [80, 140], [140, 128], [180, 98], [222, 90], [240, 54], [218, 20], [182, 10], [168, -20], [196, -50], [234, -76], [230, -120], [190, -142], // along the towels
    [146, -126], [112, -100], [70, -102], [40, -118], [0, -122], [-50, -122], [-100, -134], [-150, -146], [-202, -128], [-224, -86], [-200, -50], [-156, -56], [-120, -84], // through the castle, round the palm
    [-80, -74], [-62, -36], [-20, -20], [20, -44], [62, -64], [104, -52], [124, -14], [112, 26], [128, 62], [100, 90], [62, 74], [40, 36], [4, 20], [-28, 44], [-40, 84], // little dunes
    [-80, 98], [-110, 68], [-116, 26], [-150, -8], [-196, 0], [-216, 44], [-238, 84], [-226, 126], [-180, 146], [-136, 142],
  ],
  kickers: [[0.352, 0, 10, 15, 3.2]],
  scatter: [['beach.palm', [[]], 7, { r: 4, h: 80 }, 12], ['beach.umbrella', [[]], 7, { r: 2, h: 72 }, 20], ['beach.bucket', [['#EE4B6A'], ['#FFD04A'], ['#37B7C3']], 8, { r: 11, h: 21 }, 12], ['beach.beachBall', [[]], 5, { r: 9, h: 18 }, 10], ['beach.crab', [[]], 6, { w: 13, d: 8, h: 8 }, 8], ['beach.coolBox', [[]], 3, { r: 17, h: 20 }, 18]],
  gates: [['beach.sandcastle', [], 0.395, GATE]],
  props: [
    
    ['beach.palm', [], -160, -76, 0, { r: 4, h: 80 }], ['beach.palm', [], -246, -140, 2, { r: 4, h: 80 }], ['beach.palm', [], 246, 140, 4, { r: 4, h: 80 }], ['beach.palm', [], -176, 88, 1, { r: 4, h: 80 }],
    ['beach.umbrella', [], 40, 86, 0.4, { r: 2, h: 72 }], ['beach.umbrella', [], 150, 70, 2, { r: 2, h: 72 }], ['beach.umbrella', [], -60, 4, 1, { r: 2, h: 72 }],
    ['beach.beachBall', [], 86, 92, 0, { r: 9, h: 18 }], ['beach.beachBall', [], -182, -56, 0, { r: 9, h: 18 }], ['beach.bucket', ['#EE4B6A'], -40, -84, 0.5, { r: 11, h: 21 }], ['beach.bucket', ['#FFD04A'], 116, 4, 0, { r: 11, h: 21 }], ['beach.bucket', ['#37B7C3'], 50, -84, 2, { r: 11, h: 21 }],
    ['beach.spade', [], -100, 84, 0.3, { w: 52, d: 12, h: 3.4 }], ['beach.flipFlop', ['#FF7A5C'], 0, 90, 0.4, { w: 32, d: 13, h: 5 }], ['beach.flipFlop', ['#FF7A5C'], -24, 98, 0.7, { w: 32, d: 13, h: 5 }],
    ['beach.coolBox', [], 166, 92, 0.6, { w: 30, d: 20, h: 20 }], ['beach.iceCream', [], 156, -40, 0.8, { w: 22, d: 9, h: 9 }], ['beach.crab', [], -120, 70, 0.5, { w: 13, d: 8, h: 8 }], ['beach.crab', [], 160, 20, 3, { w: 13, d: 8, h: 8 }],
    ['beach.surfboard', ['#37B7C3'], -150, 6, 0.1, { w: 66, d: 17, h: 2.2 }], ['beach.surfboard', ['#FF7A5C'], 60, 2, 0.5, { w: 66, d: 17, h: 2.2 }],
  ],
  loose: [
    ['beach.smallBall', [], 2.5, 2.6, 0.6, [[-10, 66], [100, 70], [-90, -70], [230, 100]]], ['beach.starfish', ['#FF7A5C'], 3.4, 0.8, 0.8, [[30, 64, 0], [170, 40, 1], [-100, -96, 2], [-220, 20, 0]]],
    ['beach.shell', [1], 2, 1.4, 0.8, [[-60, 60], [-66, 64], [110, 100], [236, 0], [26, -70], [-30, 12]]], ['beach.shell', [2], 2, 1.4, 0.8, [[70, 70], [130, -66], [-112, 14], [-240, 60], [-10, -4], [30, -8]]],
  ],
});
