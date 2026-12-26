import { arc } from '../track.js';
import { makeMap } from './build.js';
import { along } from './extras.js';

const jar = (x, z, seed) => ['kitchen.spiceJar', [seed], x, z, seed, { r: 4.5, h: 13 }];

export const kitchen = makeMap({
  id: 'kitchen', world: 'kitchen', mood: 'night', scale: 1.75, name: 'Midnight Kitchen', about: 'One endless straight, the bends round the stove, then a tangle between the jars.', laps: 2, exposure: 1.35,
  size: [280, 100], half: 8.5, bank: 0.12, pads: [0.02, 0.312, 0.95],
  beside: along('kitchen2', 0.07),
  points: [
    [-90, 80], [-10, 80], [70, 80], [140, 80], [196, 82], [240, 72], [262, 36], [250, 0], [262, -38], [238, -74], [192, -84], // front edge, round the stove
    [150, -66], [112, -64], [76, -82], [20, -84], [-50, -84], [-110, -84], [-156, -76], [-186, -54], [-226, -62], [-260, -36], [-254, 0], // the long wall
    [-216, 12], [-180, -12], [-142, -32], [-110, -6], [-76, 14], [-42, -6], [-10, -34], [28, -36], [56, -8], [90, 0], [122, -20], [152, -4], [148, 32], // slalom between the jars
    [110, 46], [70, 30], [30, 40], [-10, 48], [-50, 36], [-86, 52], [-124, 44], [-158, 26], [-198, 40], [-236, 40], [-262, 57], [-250, 82], [-212, 88], [-150, 82],
  ],
  kickers: [[0.352, 0, 9, 14, 3]],
  scatter: [['kitchen.spiceJar', [[11], [12], [13], [14], [15]], 12, { r: 4.5, h: 13 }, 5], ['kitchen.shaker', [['#7FA07A'], ['#4B3A66']], 6, { r: 4, h: 19 }, 5], ['kitchen.lemonHalf', [[]], 8, { r: 5, h: 4.5 }, 6], ['kitchen.plateStack', [[]], 3, { r: 17, h: 9 }, 18]],
  props: [
    ['kitchen.stove', [], 200, 0, 0, { w: 60, d: 60, h: 4.4 }], ['kitchen.pot', [], 200, 0, 0.4, { r: 18, h: 24 }, 5],
    ['kitchen.kettle', [], -216, -32, 0.5, { r: 15, h: 34 }],
    jar(-140, -16, 1), jar(-96, 20, 2), jar(-40, -26, 3), jar(-40, 16, 4), jar(20, -20, 5), jar(20, 14, 6), jar(76, -24, 7), jar(72, 14, 8), jar(-150, 22, 9), jar(120, 20, 10),
    ['kitchen.shaker', ['#D9472F'], -10, -36, 0, { r: 4, h: 19 }], ['kitchen.shaker', ['#F5EAD6'], 2, -40, 0, { r: 4, h: 19 }],
    ['kitchen.cheeseWedge', [], 150, -40, 0.4, { w: 26, d: 16, h: 11 }], ['kitchen.plateStack', [], 84, -48, 0, { r: 17, h: 9 }],
    ['kitchen.whiskJar', [], -90, -44, 0, { r: 9, h: 52 }], ['kitchen.knifeBlock', [], 40, -48, 0.2, { w: 16, d: 22, h: 30 }], ['kitchen.toaster', [], -144, -46, -0.2, { w: 34, d: 18, h: 24 }],
    ['kitchen.bananas', [], -200, 50, 0.4, { w: 24, d: 10, h: 8 }], ['kitchen.rollingPin', [], 60, 94, 0.01, { w: 52, d: 7, h: 7 }], ['kitchen.lemonHalf', [], 158, 50, 0, { r: 5, h: 4.5 }], ['kitchen.lemonHalf', [], 112, 58, 1, { r: 5, h: 4.5 }],
    ['kitchen.cuttingBoard', [], -230, 78, 0.5, { w: 50, d: 34, h: 2.4 }],
  ],
  loose: [
    ['kitchen.egg', [], 1.9, 2.4, 0.8, [[-236, 50, 1], [-246, 44, 2], [-242, 56, 0], [170, 40, 1], [172, 60, 2]]], ['kitchen.tomato', [], 3.2, 3, 1.4, [[-20, 58], [40, 58], [-110, -58], [262, 86]]],
    ['kitchen.cookie', [], 3, 0.6, 0.6, [[-70, 60, 0], [-60, 57, 1], [150, 90, 2], [262, -88, 0], [-262, 20, 1], [-184, 26, 2]]],
  ],
});
