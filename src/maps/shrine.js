// The shrine garden, with trees, gates and houses of the 3D Engine. 'asset.' stands for one of its models; src/world/shrine.js draws them.
import { makeMap } from './build.js';

const tree = (kind, x, z, size, turn = x) => ['asset.tree', [kind, size], x, z, turn, { r: size * 0.36, h: 26 }];
const torii = (share, size = 6.6) => ['asset.torii_01', [size], share, [-1, 1].map((s) => ({ w: size * 0.62, d: size * 0.56, h: size * 5, dx: s * size * 1.99 }))];
const lanterns = (share, out) => ['asset.lantern_01', [6.2, out], share, [-1, 1].map((s) => ({ r: 1.3, h: 12, dx: s * out }))];
const row = (from, to, count, make) => Array.from({ length: count }, (_, i) => make(from + (to - from) * i / (count - 1)));

export const shrine = makeMap({
  id: 'shrine', world: 'shrine', mood: 'day', name: 'Blossom Shrine', about: 'Through a tunnel of red gates and under the cherry trees, while the petals fall.', laps: 2, exposure: 0.95,
  size: [300, 210], walled: true, scale: 1.42, half: 9, bank: 0.16, pads: [0.03, 0.62],
  points: [
    [-120, 178], [-50, 180], [20, 180], [90, 178], [150, 182], [206, 170], [246, 138], [252, 92], [224, 56], [186, 36], [176, 0], [200, -34], [240, -58], [262, -100], [244, -146], [200, -168], // along the wall
    [150, -156], [122, -118], [88, -92], [46, -100], [22, -138], [-16, -166], [-66, -174], [-120, -174], [-176, -172], [-228, -154], [-262, -110], [-250, -62], [-212, -36], [-166, -40], [-120, -58], [-76, -46], // the tunnel of gates
    [-36, -26, 4], [10, -16, 8], [56, -14, 8], [98, 4, 4], [128, 38], [138, 78], [110, 112], [66, 118], [30, 96], [0, 64], [-40, 44], [-86, 32], [-132, 22], [-178, 26], [-216, 50], [-244, 86], [-264, 128], [-246, 168], [-200, 184], [-160, 180], // over the red bridge, round the hall
  ],
  gates: [torii(0.012, 7.2), ...row(0.442, 0.488, 14, (s) => torii(s)), lanterns(0.06, 14), lanterns(0.1, 14), lanterns(0.29, 14.5), lanterns(0.83, 14), lanterns(0.95, 14)],
  props: [
    ['asset.shrine_01', [5.6], -112, 106, 0, { w: 37, d: 42, h: 38 }], ['asset.house_01', [5.4], 196, 104, -1.9, { w: 36, d: 44, h: 30 }], ['asset.house_01', [5], -160, -106, 0.5, { w: 33, d: 40, h: 28 }],
    tree('sakura_pink', -164, 128, 7), tree('sakura_pink', -62, 122, 7), tree('sakura_white', -170, 70, 6.4), tree('pine_black', -60, 78, 6.6), tree('sakura_pink', 24, 142, 7.4), tree('sakura_white', 170, 140, 6.4), tree('sakura_pink', 60, 60, 7), tree('sakura_pink', 214, 0, 7), tree('sakura_white', 150, -90, 7), tree('sakura_pink', 86, -140, 6.6),
    tree('sakura_pink', -60, -130, 7), tree('sakura_pink', -110, -138, 6.4), tree('sakura_white', -200, -92, 7), tree('pine_black', -30, -76, 6.6), tree('pine_black', 40, -52, 6), tree('sakura_pink', -206, 6, 6.6),
    ['shrine.rock', [7, 1], 74, 26, 0.4, { r: 6, h: 9 }], ['shrine.rock', [5, 2], -22, 14, 1, { r: 4.4, h: 6 }], ['shrine.rock', [6, 3], 26, -66, 2, { r: 5, h: 7 }], ['shrine.bamboo', [16], 262, -8, 0.2, { r: 5, h: 50 }], ['shrine.bamboo', [16], -276, -20, 0.9, { r: 5, h: 50 }], ['shrine.bamboo', [12], 160, 70, 2, { r: 4, h: 46 }],
  ],
  scatter: [['asset.tree', [['sakura_pink', 6.4], ['sakura_white', 6], ['sakura_pink', 7], ['pine_black', 6], ['sakura_pink', 5.6]], 62, { r: 2.4, h: 26 }, 17], ['shrine.rock', [[3, 4], [4, 5], [2.4, 6]], 14, { r: 2.6, h: 4 }, 4]],
  loose: [['shrine.daruma', ['#d8321f'], 1.9, 1.8, 0.8, [[-90, 150, 0], [-84, 156, 0.4], [-136, 150, -0.3], [110, 60, 2], [104, 66, 2.4], [-20, -110, 1], [230, 20, 3], [190, -110, 0.5]]], ['shrine.daruma', ['#f0b429'], 1.9, 1.8, 0.8, [[-130, 156, 0.2], [100, 58, 1.6], [-14, -116, 0.6], [184, -104, 0]]]],
});

export const maple = makeMap({
  id: 'maple', world: 'shrine', mood: 'night', name: 'Maple Moon', about: 'Autumn by lantern light. Red leaves, a full moon and two long slides round the pond.', laps: 2, exposure: 1.55,
  size: [300, 210], walled: true, scale: 1.42, half: 9, bank: 0.12, pads: [0.025, 0.36, 0.86],
  points: [
    [140, 184], [70, 182], [0, 182], [-70, 184], [-140, 178], [-196, 160], [-228, 122], [-222, 78], [-184, 52], [-140, 60], [-100, 86], [-58, 96], [-18, 78], [-8, 36], [-34, 4], [-80, -8], [-130, -4], [-178, 6], [-226, -4], [-262, -36], [-258, -82], // down the west side
    [-250, -130], [-214, -174], [-160, -186], [-100, -188], [-40, -188], [20, -186], [70, -170], [92, -130], [62, -96], [10, -94], [-40, -110], [-90, -106], [-130, -82], [-122, -46], [-72, -40], [-22, -50], [30, -44], // through the gates and back past the bamboo
    [68, -8], [116, 24], [156, 4], [166, -40], [148, -84], [150, -130], [184, -164], [230, -160], [260, -122], [258, -72], [232, -30], [222, 14], [240, 54], [262, 96], [250, 142], [204, 172],
  ],
  gates: [torii(0.012, 7.2), ...row(0.4, 0.44, 12, (s) => torii(s)), lanterns(0.05, 14), lanterns(0.09, 14), lanterns(0.3, 14.5), lanterns(0.36, 14.5), lanterns(0.72, 14.5), lanterns(0.9, 14.5), lanterns(0.95, 14.5)],
  props: [
    ['asset.shrine_01', [5.8], 120, 104, 0, { w: 38, d: 43, h: 39 }], ['asset.house_01', [5.4], -120, 128, 2.8, { w: 36, d: 44, h: 30 }], ['asset.house_01', [5.2], 116, -46, 0.4, { w: 34, d: 42, h: 29 }],
    tree('maple_red', 172, 126, 8), tree('maple_red', 66, 128, 8), tree('ginkgo_gold', 180, 72, 5.6), tree('ginkgo_gold', 56, 68, 5.6), tree('maple_red', -40, 140, 8), tree('ginkgo_gold', -180, 104, 5.4), tree('maple_red', -80, 40, 8), tree('maple_red', -200, -56, 8), tree('ginkgo_gold', 0, -110, 5.6), tree('maple_red', 110, -110, 8), tree('maple_red', 210, -100, 8), tree('pine_black', -100, -120, 6.4), tree('pine_black', 0, -40, 6), tree('ginkgo_gold', 190, 20, 5.4),
    ['shrine.rock', [7, 1], 100, -10, 0.4, { r: 6, h: 9 }], ['shrine.rock', [6, 3], -60, 60, 2, { r: 5, h: 7 }], ['shrine.bamboo', [16], -20, -156, 0.2, { r: 5, h: 50 }], ['shrine.bamboo', [16], -196, -150, 0.9, { r: 5, h: 50 }], ['shrine.bamboo', [12], 24, -146, 2, { r: 4, h: 46 }],
  ],
  scatter: [['asset.tree', [['maple_red', 7.4], ['ginkgo_gold', 5.2], ['maple_red', 8], ['pine_black', 6], ['maple_red', 6.6]], 58, { r: 2.4, h: 26 }, 16], ['shrine.rock', [[3, 4], [4, 5], [2.4, 6]], 14, { r: 2.6, h: 4 }, 4]],
  loose: [['shrine.daruma', ['#d8321f'], 1.9, 1.8, 0.8, [[90, 150, 0], [96, 156, 0.4], [150, 150, 0], [-150, 90, 1], [10, 0, 2], [200, -130, 0]]], ['shrine.daruma', ['#f0b429'], 1.9, 1.8, 0.8, [[144, 156, 0.2], [-144, 96, 1.4], [16, 6, 2.2], [194, -124, 0]]]],
});
