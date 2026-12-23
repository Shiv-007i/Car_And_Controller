import { arc } from '../track.js';
import { makeMap } from './build.js';

const T = 7; // half a building block
const tower = (x, z, floors, seed, turn = 0) => ['playroom.blockTower', [floors, seed], x, z, turn, { w: T * 2 + 2, d: T * 2 + 2, h: floors * 14 }];
const tree = (x, z, kind) => ['playroom.toyTree', [kind], x, z, 0, { r: 5.5, h: 20 }];
const lamp = (x, z, turn) => ['playroom.streetLamp', [], x, z, turn, { r: 1.6, h: 24 }];

export const playroom = makeMap({
  id: 'playroom', world: 'playroom', mood: 'night', name: 'Rug City Highway', about: 'A long, fast highway with banked bends and a flyover.', laps: 2, exposure: 0.95, scale: 1.35,
  size: [320, 210], walled: true, half: 9, bank: 0.26, pads: [0.035, 0.33, 0.45],
  points: [
    [-20, 170], [60, 170], [130, 170], ...arc(200, 110, 60, 90, 0),              // front straight, first banked bend
    [260, 60, 1], [260, 10, 5], [260, -40, 10], ...arc(205, -98, 55, 0, -90, 4, 13, 14), // climb to the highway
    [130, -153, 14], [50, -153, 14], [-40, -153, 14], [-130, -153, 14],          // flat out, high above the city
    ...arc(-210, -93, 60, -90, -180, 4, 14, 14), [-270, -50, 14], ...arc(-215, -20, 55, 180, 90, 4, 14, 13), // round the rocket
    [-160, 35, 13], [-110, 35, 13], [-60, 35, 11], [0, 35, 5], [40, 35, 1],       // flyover, then down into town
    ...arc(70, -20, 55, 90, -90, 6), [20, -75], [-20, -75],                       // round the block
    ...arc(-60, -20, 55, -90, -180), [-115, 20], [-115, 70],                      // and under the flyover
    ...arc(-60, 115, 55, 180, 90),
  ],
  kickers: [[0.2, 0, 11, 15, 3.4]],
  scatter: [['playroom.blockTower', [[1, 21], [2, 22], [1, 23], [3, 24]], 16, { w: 16, d: 16, h: 14 }, 12], ['playroom.toyTree', [[0], [1], [2]], 26, { r: 5.5, h: 20 }, 6]],
  props: [
    tower(70, -20, 5, 1, 0.3), tower(48, -34, 3, 2), tower(92, -6, 2, 3, 0.5), tower(-60, -22, 4, 4, 0.2), tower(-40, -6, 2, 5), tower(-78, -40, 3, 6, 0.6),
    tower(150, 60, 4, 7, 0.1), tower(176, 84, 6, 8, 0.4), tower(132, 92, 2, 9), tower(160, -40, 5, 10, 0.2), tower(190, 10, 3, 11, 0.7), tower(196, -70, 2, 12),
    tower(-190, -104, 3, 13, 0.3), tower(20, -112, 4, 14, 0.2), tower(-96, -114, 5, 15, 0.5), tower(100, -112, 2, 16), tower(-30, 100, 3, 17, 0.4), tower(30, 112, 2, 18, 0.1), tower(90, 104, 4, 19, 0.6),
    ['playroom.rocketLamp', [], -214, -22, 0, { r: 12, h: 58 }],
    ['playroom.teddy', [], -230, 110, 2.2, { r: 20, h: 52 }], ['playroom.dino', [], -180, 160, 0.5, { w: 46, d: 14, h: 40 }],
    ['playroom.ringStack', [], 296, 160, 0, { r: 13, h: 34 }], ['playroom.archBlock', [], 130, 196, 0, { w: 34, d: 10, h: 24 }],
    ['playroom.trainEngine', [], -262, 66, 0.9, { w: 26, d: 13, h: 17 }], ['playroom.trainCar', ['#2F9C95'], -276, 88, 1.1, { w: 20, d: 12, h: 11 }],
    ['playroom.gantry', [], 95, 170, Math.PI / 2, [{ w: 2, d: 2, h: 20, dx: -13 }, { w: 2, d: 2, h: 20, dx: 13 }]],
    ['playroom.xylophone', [], 30, 196, 0.05, { w: 60, d: 22, h: 3.4 }],
    tree(-150, 80, 0), tree(-150, 100, 1), tree(230, 40, 2), tree(228, 120, 0), tree(150, 130, 1), tree(-20, -30, 1), tree(20, -10, 2), tree(-140, -60, 0), tree(-150, -90, 2), tree(60, 130, 0), tree(0, 132, 1), tree(-300, -170, 0), tree(290, -170, 1),
    lamp(0, 156, Math.PI / 2), lamp(190, 184, 2), lamp(-95, 60, 0.2), lamp(115, 40, 3), lamp(-10, -60, 1.6),
  ],
  loose: [
    ['playroom.bowlingPin', [], 1.3, 4, 0.8, [[-134, 132], [-129, 139], [-141, 139], [-124, 146], [-136, 146], [-148, 146], [126, 40], [132, 36], [132, 44]]],
    ['playroom.toyBall', ['#D9503B'], 2.4, 2.5, 0.7, [[-6, 60], [110, 130], [220, -10]]], ['playroom.toyBall', ['#2F9C95'], 2.4, 2.5, 0.7, [[-90, 12], [40, -100], [16, 60]]],
  ],
});
