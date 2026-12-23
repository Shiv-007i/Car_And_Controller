import { arc } from '../track.js';
import { makeMap } from './build.js';

export const shore = makeMap({
  id: 'shore', world: 'beach', mood: 'night', name: 'Last Light Shore', about: 'The fastest one. Giant omega bends as the sun goes down.', laps: 2, exposure: 1.2, scale: 1.55,
  size: [300, 184], half: 8.5, bank: 0.24, pads: [0.02, 0.2, 0.34, 0.86],
  points: [
    [-130, 150], [-40, 150], [60, 150], [140, 150], ...arc(190, 90, 60, 90, 0), [250, 40], [250, -30], [250, -80], ...arc(190, -100, 60, 0, -90), // the coast road
    [130, -160], [90, -160], ...arc(60, -110, 50, -90, -180), ...arc(-40, -60, 50, 0, 90), ...arc(-90, -60, 50, 90, 180), ...arc(-190, -110, 50, 0, -90, 5), // the omegas
    ...arc(-215, -100, 60, -90, -180), [-275, -50], [-275, 20], [-275, 60], ...arc(-205, 80, 70, 180, 90, 5),
  ],
  kickers: [[0.27, 0, 11, 15, 3.2]],
  props: [
    ['beach.palm', [], 60, -106, 0, { r: 4, h: 80 }], ['beach.palm', [], -36, -64, 2, { r: 4, h: 80 }], ['beach.palm', [], -196, -106, 4, { r: 4, h: 80 }], ['beach.palm', [], 190, 90, 1, { r: 4, h: 80 }], ['beach.palm', [], -205, 84, 3, { r: 4, h: 80 }], ['beach.palm', [], 190, -100, 5, { r: 4, h: 80 }],
    ['beach.sandcastle', [], 120, 20, 0.5, { w: 70, d: 50, h: 48 }], ['beach.sandcastle', [], -120, 70, -0.4, { w: 70, d: 50, h: 48 }],
    ['beach.umbrella', [], 20, 90, 0.4, { r: 2, h: 72 }], ['beach.umbrella', [], 160, -40, 2, { r: 2, h: 72 }], ['beach.umbrella', [], -200, -10, 1, { r: 2, h: 72 }],
    ['beach.surfboard', ['#EE4B6A'], 40, 40, 0.3, { w: 66, d: 17, h: 2.2 }], ['beach.surfboard', ['#37B7C3'], -160, 20, 0.8, { w: 66, d: 17, h: 2.2 }], ['beach.coolBox', [], 80, 80, 0.6, { w: 30, d: 20, h: 20 }], ['beach.iceCream', [], 200, 10, 0.8, { w: 22, d: 9, h: 9 }],
    ['beach.spade', [], -40, 60, 0.3, { w: 52, d: 12, h: 3.4 }], ['beach.flipFlop', ['#37B7C3'], 0, 20, 0.4, { w: 32, d: 13, h: 5 }], ['beach.flipFlop', ['#37B7C3'], -24, 28, 0.7, { w: 32, d: 13, h: 5 }],
  ],
  scatter: [['beach.palm', [[]], 14, { r: 4, h: 80 }, 12], ['beach.bucket', [['#EE4B6A'], ['#FFD04A'], ['#37B7C3']], 8, { r: 11, h: 21 }, 12], ['beach.beachBall', [[]], 6, { r: 9, h: 18 }, 10], ['beach.crab', [[]], 9, { w: 13, d: 8, h: 8 }, 8], ['beach.umbrella', [[]], 5, { r: 2, h: 72 }, 20]],
  loose: [
    ['beach.smallBall', [], 2.5, 2.6, 0.6, [[-80, 120], [100, 110], [220, -10], [-240, -20]]], ['beach.starfish', ['#FF7A5C'], 3.4, 0.8, 0.8, [[60, 120, 0], [90, -40, 1], [-60, 116, 2], [160, 60, 0]]],
    ['beach.shell', [1], 2, 1.4, 0.8, [[-20, 120], [-14, 124], [210, 60], [100, -90], [-90, -20], [-240, 60]]],
  ],
});
