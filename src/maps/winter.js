import { arc } from '../track.js';
import { makeMap } from './build.js';

const house = (x, z, turn, seed) => ['winter.gingerHouse', [seed], x, z, turn, { w: 32, d: 28, h: 38 }];
const pine = (x, z, size = 1) => ['winter.pine', [size], x, z, x, { r: 5 * size, h: 40 * size }];
const candle = (x, z, h) => ['winter.candle', [h], x, z, 0, { r: 8.4, h }];

export const winter = makeMap({
  id: 'winter', world: 'winter', mood: 'night', scale: 1.5, name: 'Frosted Table', about: 'Slippery sugar snow. Climb the presents, then hold on for the long slide.', laps: 2, exposure: 1.1,
  size: [235, 165], half: 7.5, bank: 0.14, pads: [0.03, 0.27], grip: 0.72,
  points: [
    [-60, 130], [10, 130], [80, 130], ...arc(130, 90, 40, 90, 0), [172, 50, 0.5], [178, 6, 4], [172, -40, 8], ...arc(134, -84, 40, 15, -90, 4, 11, 14), // climb
    [84, -128, 14], [30, -118, 14], [-24, -130, 14], [-80, -128, 13], ...arc(-124, -86, 42, -90, -180, 4, 12, 11), [-168, -44, 9], // the ridge
    ...arc(-132, -30, 34, 180, 90, 3, 8, 7), [-84, 0, 6], [-36, -24, 5], [16, -34, 4], [64, -18, 3], ...arc(82, 16, 30, -60, 90, 5, 2.4, 0), // the slide
    [36, 50], [-14, 66], [-66, 46], [-116, 58], ...arc(-150, 95, 36, 270, 90, 6),
  ],
  scatter: [['winter.pine', [[1], [0.7], [1.2], [0.8]], 26, { r: 5, h: 40 }, 12], ['winter.gift', [['#C8324B', 22, 12, 22], ['#2E6B57', 20, 14, 20], ['#E0B04C', 21, 11, 21]], 9, { w: 21, d: 21, h: 13 }, 14], ['winter.candyCane', [[]], 9, { r: 2.6, h: 30 }, 9], ['winter.candle', [[34]], 5, { r: 8.4, h: 34 }, 10], ['winter.snowman', [[]], 4, { r: 10, h: 36 }, 12]],
  props: [
    house(142, 36, 0, 1), house(-70, 88, 2.8, 2), house(-40, -80, 0.2, 3), house(206, 110, 4, 4), house(-206, 20, 1.6, 5),
    pine(20, 96), pine(36, 88, 0.7), pine(130, 92, 1.2), pine(-20, 26), pine(-120, 16, 0.8), pine(206, -60, 1.1), pine(120, -40, 0.9), pine(-206, -130, 1.2), pine(-150, 96, 1.1), pine(216, 30, 0.8), pine(20, 8, 0.8), pine(80, 16, 1),
    ['winter.snowman', [], 84, 84, 3.4, { r: 10, h: 36 }], ['winter.snowman', [], -100, -44, 0.6, { r: 10, h: 36 }], ['winter.nutcracker', [], 40, 154, 3.1, { r: 7.5, h: 46 }], ['winter.nutcracker', [], -30, 154, 3.2, { r: 7.5, h: 46 }],
    ['winter.gift', ['#C8324B', 34, 20, 34], 40, -76, 0.3, { w: 34, d: 34, h: 20 }], ['winter.gift', ['#2E6B57', 26, 14, 26], 74, -78, 0.8, { w: 26, d: 26, h: 14 }], ['winter.gift', ['#5B3B66', 28, 26, 28], -128, -84, 0.2, { w: 28, d: 28, h: 26 }], ['winter.gift', ['#E0B04C', 20, 12, 20], -60, 20, 0.5, { w: 20, d: 20, h: 12 }], ['winter.gift', ['#BFE3F2', 24, 16, 24], 206, -120, 0.4, { w: 24, d: 24, h: 16 }],
    candle(134, -62, 46), candle(-24, -52, 30), candle(-214, 90, 52), candle(214, 74, 38), candle(140, 150, 34),
    ['winter.snowGlobe', [], -14, 100, 0, { r: 15, h: 34 }], ['winter.cocoa', [], -200, -60, 0, { r: 12, h: 24 }], ['winter.sugarTrain', [], -180, 150, 0.1, { w: 24, d: 11, h: 15 }], ['winter.pretzel', [], 60, 74, 0.4, { w: 18, d: 14, h: 2.8 }],
    ['winter.caneArch', [], 45, 130, Math.PI / 2, [{ w: 3, d: 3, h: 19, dx: -13.2 }, { w: 3, d: 3, h: 19, dx: 13.2 }]],
    ['winter.candyCane', [], 110, 106, 1, { r: 2.6, h: 30 }], ['winter.candyCane', [], -110, 104, 2, { r: 2.6, h: 30 }], ['winter.candyCane', [], 6, 40, 0, { r: 2.6, h: 30 }],
  ],
  loose: [
    ['winter.bauble', ['#C8324B'], 2.8, 3, 0.7, [[60, 106], [100, 60], [-60, 66], [30, 24], [186, 142]]], ['winter.bauble', ['#E0B04C'], 2.8, 3, 0.7, [[-30, 84], [140, 10], [-100, 34], [54, -48], [200, -20]]],
    ['winter.marshmallow', [], 1.7, 1.7, 0.6, [[-6, 46], [0, 48], [-4, 52], [100, 100], [104, 96], [-140, 40], [-136, 36], [-40, 108]]], ['winter.gingerMan', [], 4, 8, 1, [[56, 28, 1], [-34, 28, 2], [186, 126, 3], [-200, 128, 1]]],
  ],
});
