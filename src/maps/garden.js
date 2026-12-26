import { makeMap } from './build.js';
import { along } from './extras.js';

const flower = (x, z, h, turn = 0) => ['garden.daisy', [h], x, z, turn, { r: 1.4, h }];
const tulip = (x, z, color, h, turn = 0) => ['garden.tulip', [color, h], x, z, turn, { r: 1.4, h }];
const cap = (x, z, size) => ['garden.mushroom', [size], x, z, x, { r: 5 * size, h: 20 * size }];

export const garden = makeMap({
  id: 'garden', world: 'garden', mood: 'day', scale: 1.8, name: 'Rain Garden', about: 'All curves. Swing through the flowers and over the puddle.', laps: 2, exposure: 0.9,
  size: [230, 175], walled: true, half: 8.5, bank: 0.16, pads: [0.02, 0.236, 0.545],
  beside: along('garden2', 0.07),
  points: [
    [-60, 146], [0, 148], [64, 146], [120, 150], [172, 140], [204, 106], [194, 66], [154, 50], [132, 18], [150, -16], [192, -32], [210, -70], [192, -114], // up the right side
    [154, -146], [112, -136], [90, -100], [54, -84], [20, -102], [2, -138], [-38, -156], [-78, -138], [-94, -104], [-130, -94], [-158, -122], [-196, -126], [-214, -90], [-200, -50], // along the fence
    [-160, -38], [-120, -50, 1], [-76, -58, 5], [-30, -50, 9], [16, -42, 9], [58, -28, 6], [86, 2, 2], [82, 40], [104, 72], [84, 104], [42, 104], [20, 70], [0, 32], [-38, 16], // over the bridge
    [-56, 50], [-32, 82], [-54, 112], [-94, 102], [-104, 64], [-92, 26], [-128, 2], [-170, 12], [-188, 48], [-166, 78], [-178, 102], [-206, 118], [-208, 143], [-180, 159], [-140, 160], [-100, 150],
  ],
  kickers: [[0.066, 0, 9, 13, 2.8]],
  scatter: [['garden.daisy', [[44], [34], [50]], 26, { r: 1.4, h: 40 }, 9], ['garden.tulip', [['#EE6C4D', 38], ['#F7D774', 34], ['#F08FB0', 42], ['#A98BD6', 36]], 30, { r: 1.4, h: 36 }, 6], ['garden.mushroom', [[0.7], [1], [0.5]], 16, { r: 5, h: 18 }, 11]],
  gates: [['garden.leafArch', [], 0.03, [{ w: 3, d: 4, h: 20, dx: -14 }, { w: 3, d: 4, h: 20, dx: 14 }]]],
  props: [
    ['garden.wateringCan', [], 118, 66, 0.6, { w: 40, d: 22, h: 34 }], ['garden.gnome', [], -30, 108, 2.6, { r: 9, h: 40 }], ['garden.birdHouse', [], 130, -96, 0.3, { r: 2.4, h: 62 }],
    ['garden.snail', [], -90, 78, 0.6, { w: 18, d: 9, h: 14 }], ['garden.trowel', [], -130, 94, 0.5, { w: 48, d: 12, h: 5 }],
    ['garden.flowerPot', [0], 126, 10, 0, { r: 15, h: 24 }], ['garden.flowerPot', [1], -20, 14, 0, { r: 15, h: 24 }], ['garden.flowerPot', [2], -132, -72, 0, { r: 15, h: 24 }], ['garden.flowerPot', [0], 208, 146, 2, { r: 15, h: 24 }],
    
    ['garden.picketFence', [100], -110, -168, 0, { w: 100, d: 3, h: 26 }], ['garden.picketFence', [100], 0, -168, 0, { w: 100, d: 3, h: 26 }], ['garden.picketFence', [100], 110, -168, 0, { w: 100, d: 3, h: 26 }],
    flower(-60, 110, 48), flower(-74, 104, 38, 1), flower(150, 60, 52, 2), flower(100, -60, 44, 1), flower(112, -52, 36, 2), flower(120, -66, 50, 3), flower(-160, -70, 46, 1), flower(-150, 4, 42, 2), flower(20, -84, 40, 1), flower(214, 20, 50, 3), flower(-214, 20, 46, 1), flower(-60, 6, 40, 2),
    tulip(84, 104, '#EE6C4D', 42), tulip(96, 98, '#F7D774', 36, 1), tulip(90, 88, '#F08FB0', 40, 2), tulip(-216, -110, '#A98BD6', 42, 1), tulip(-210, -122, '#F08FB0', 36, 2), tulip(144, -40, '#EE6C4D', 38, 1), tulip(134, -30, '#A98BD6', 42, 2), tulip(-90, -104, '#F7D774', 40), tulip(-80, -112, '#EE6C4D', 34, 1), tulip(216, -30, '#F7D774', 40, 2),
    cap(-110, 66, 0.8), cap(20, 112, 1), cap(36, 116, 0.6), cap(94, -96, 1.1), cap(-30, -90, 0.7), cap(-214, 142, 1.2), cap(214, 94, 0.9), cap(-150, -40, 0.7),
    ['garden.lilyPad', [], -10, -30, 0, null], ['garden.lilyPad', [], 14, -22, 2, null], ['garden.lilyPad', [], -24, -44, 4, null],
  ],
  loose: [
    ['garden.ladybug', [], 2.8, 2, 0.9, [[-60, 84, 1], [150, 28, 2], [60, -84, 0], [-150, 70, 3], [92, 40, 2]]], ['garden.acorn', [], 1.7, 2.2, 0.7, [[-6, 126], [0, 122], [6, 127], [140, 98], [146, 92], [-92, -80], [-86, -86], [110, -120]]],
    ['garden.pebble', [1], 2.2, 1.2, 1.3, [[52, 100], [-140, 118], [150, -70], [-206, -30]]], ['garden.pebble', [2], 2.2, 1.2, 1.3, [[104, 112], [-104, 6], [-60, -118], [206, -96]]],
  ],
});
