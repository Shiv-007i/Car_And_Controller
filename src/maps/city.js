import { streets } from '../track.js';
import { makeMap } from './build.js';
import { along } from './extras.js';

const tower = (x, z, floors, seed, turn = 0) => ['playroom.blockTower', [floors, seed], x, z, turn, { w: 16, d: 16, h: floors * 14 }];
const lamp = (x, z, turn) => ['playroom.streetLamp', [], x, z, turn, { r: 1.6, h: 24 }];

export const city = makeMap({
  id: 'city', world: 'playroom', mood: 'day', name: 'Block City', about: 'A street circuit: square corners, tall towers and a skyway.', laps: 2, exposure: 0.56, scale: 1.6,
  size: [285, 208], half: 9.5, walled: true, bank: 0.05, pads: [0.02, 0.3, 0.95],
  beside: along('playroom2', 0.12), points: streets([
    [-60, 170], [243, 170], [243, 112], [180, 112], [180, 54], [243, 54], [243, -16], [150, -16], [150, -80], [234, -80], [234, -176], // downtown
    [150, -176, 4], [90, -176, 11], [0, -176, 12], [-100, -176, 11], [-170, -176, 5], [-243, -176], // the skyway
    [-243, -112], [-172, -112], [-172, -48], [-243, -48], [-243, 18], [-104, 18], [-104, -108], [90, -108], [90, -44], [-20, -44], [-20, 34], // the old town
    [112, 34], [112, 108], [-54, 108], [-54, 58], [-172, 58], [-172, 118], [-243, 118], [-243, 170],
  ], 22),
  kickers: [[0.618, 0, 10, 14, 3]],
  gates: [['playroom.gantry', [], 0.05, [{ w: 2, d: 2, h: 20, dx: -14 }, { w: 2, d: 2, h: 20, dx: 14 }]]],
  props: [
    tower(215, 137, 3, 31, 0.2), tower(215, 40, 4, 32, 0.4), tower(150, 40, 5, 33, 0.1), tower(170, 70, 3, 34), tower(130, 74, 6, 35, 0.3), tower(120, -48, 4, 36), tower(140, -70, 2, 37, 0.5), tower(50, -40, 5, 38, 0.2), tower(20, -70, 3, 39), tower(56, -90, 6, 40, 0.4),
    tower(40, 20, 4, 41, 0.1), tower(0, -10, 6, 42, 0.5), tower(-30, 40, 3, 43), tower(10, 70, 5, 44, 0.3), tower(60, 100, 3, 45, 0.6), tower(-50, 100, 4, 46), tower(-60, -60, 5, 47, 0.2), tower(-20, -110, 3, 48, 0.4), tower(-110, -90, 6, 49, 0.1), tower(-160, -100, 3, 50), tower(-200, 10, 4, 51, 0.5), tower(-160, 24, 2, 52), tower(-140, 118, 3, 53, 0.2),
    ['playroom.dino', [], 100, 126, 0.4, { w: 46, d: 14, h: 40 }], ['playroom.teddy', [], -60, 10, 0.4, { r: 20, h: 52 }], ['playroom.rocketLamp', [], 100, 50, 0, { r: 12, h: 58 }], ['playroom.ringStack', [], -200, -100, 0, { r: 13, h: 34 }],
    ['playroom.trainEngine', [], 200, -60, 0.4, { w: 26, d: 13, h: 17 }], ['playroom.trainCar', ['#F2B632'], 176, -48, 0.4, { w: 20, d: 12, h: 11 }], ['playroom.archBlock', [], 20, 196, 0, { w: 34, d: 10, h: 24 }], ['playroom.xylophone', [], -120, 196, 0.02, { w: 60, d: 22, h: 3.4 }],
    
    lamp(0, 150, 1.57), lamp(228, 80, 3.1), lamp(80, -10, 0), lamp(-88, 10, 3.1), lamp(-228, -90, 0), lamp(160, 26, 1.57),
  ],
  scatter: [['playroom.toyTree', [[0], [1], [2]], 40, { r: 5.5, h: 20 }, 6], ['playroom.blockTower', [[1, 61], [2, 62], [3, 63]], 10, { w: 16, d: 16, h: 14 }, 12]],
  loose: [
    ['playroom.bowlingPin', [], 1.3, 4, 0.8, [[130, 146], [135, 150], [135, 142], [140, 146], [-80, 66], [-76, 70], [-80, 74]]],
    ['playroom.toyBall', ['#D9503B'], 2.4, 2.5, 0.7, [[70, -60], [190, 100], [-180, 40]]], ['playroom.toyBall', ['#F2B632'], 2.4, 2.5, 0.7, [[-20, 130], [120, -140], [-120, -60]]],
  ],
});
