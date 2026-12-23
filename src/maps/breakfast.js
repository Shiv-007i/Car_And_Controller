import { arc } from '../track.js';
import { makeMap } from './build.js';

const jar = (x, z, seed) => ['kitchen.spiceJar', [seed], x, z, seed, { r: 4.5, h: 13 }];

export const breakfast = makeMap({
  id: 'breakfast', world: 'kitchen', mood: 'day', name: 'Breakfast Rush', about: 'Weave along the counter edge, then fly over the whole kitchen.', laps: 2, exposure: 0.78, scale: 1.5,
  size: [285, 106], half: 7.5, bank: 0.16, pads: [0.03, 0.12, 0.8],
  points: [
    [-60, -84], [-120, -84], [-180, -84], ...arc(-212, -44, 40, -90, -180), [-252, -10], ...arc(-212, 26, 40, 180, 90), // round the toaster
    [-150, 80], [-90, 60], [-30, 82], [30, 60], [90, 80], [150, 72], ...arc(206, 36, 40, 90, 0), // the wave
    [246, 14], ...arc(206, 4, 40, 0, -90), [150, -30], [90, -42], [40, -36], ...arc(14, -14, 22, -90, -270, 6), // back through the jars
    [60, 14, 2], [110, 6, 7], ...arc(150, -14, 28, 90, 0, 3, 11, 13), ...arc(150, -56, 28, 0, -90, 3, 13, 12), [90, -84, 8], [30, -84, 3], [-10, -84, 0.5], // over the top
  ],
  kickers: [[0.42, 0, 9, 14, 3]],
  props: [
    ['kitchen.toaster', [], -206, -20, 0.3, { w: 34, d: 18, h: 24 }], ['kitchen.kettle', [], -196, 34, 0.6, { r: 15, h: 34 }], ['kitchen.stove', [], 212, 20, 0, { w: 60, d: 60, h: 4.4 }], ['kitchen.pot', [], 212, 20, 0.4, { r: 18, h: 24 }, 5],
    ['kitchen.cuttingBoard', [], -100, 6, 0.2, { w: 50, d: 34, h: 2.4 }], ['kitchen.cheeseWedge', [], -60, -30, 0.4, { w: 26, d: 16, h: 11 }], ['kitchen.plateStack', [], -140, 30, 0, { r: 17, h: 9 }], ['kitchen.bananas', [], -20, 24, 0.4, { w: 24, d: 10, h: 8 }],
    ['kitchen.knifeBlock', [], -150, -40, 0.2, { w: 16, d: 22, h: 30 }], ['kitchen.whiskJar', [], 60, 34, 0, { r: 9, h: 52 }], ['kitchen.rollingPin', [], -40, 96, 0.02, { w: 52, d: 7, h: 7 }], ['kitchen.rollingPin', [], 110, 98, -0.02, { w: 52, d: 7, h: 7 }],
    jar(-90, 86, 1), jar(-30, 56, 2), jar(30, 86, 3), jar(90, 58, 4), jar(-150, 54, 5), jar(66, -20, 6), jar(110, -22, 7), jar(94, 32, 8), jar(16, -14, 9),
    ['kitchen.shaker', ['#D9472F'], -20, -52, 0, { r: 4, h: 19 }], ['kitchen.shaker', ['#F5EAD6'], -30, -58, 0, { r: 4, h: 19 }], ['kitchen.lemonHalf', [], 150, 36, 0, { r: 5, h: 4.5 }],
  ],
  scatter: [['kitchen.spiceJar', [[21], [22], [23], [24]], 10, { r: 4.5, h: 13 }, 5], ['kitchen.lemonHalf', [[]], 10, { r: 5, h: 4.5 }, 6], ['kitchen.shaker', [['#7FA07A'], ['#4B3A66']], 6, { r: 4, h: 19 }, 5]],
  loose: [
    ['kitchen.egg', [], 1.9, 2.4, 0.8, [[-160, 6, 1], [-150, 0, 2], [-154, 10, 0], [130, 34, 1], [28, 40, 2], [-90, -50, 1]]], ['kitchen.tomato', [], 3.2, 3, 1.4, [[-60, 40], [160, 20], [-20, -4], [268, 80]]],
    ['kitchen.cookie', [], 3, 0.6, 0.6, [[-120, -60, 0], [20, 34, 1], [-270, -80, 2], [250, 78, 0], [-60, 14, 1]]],
  ],
});
