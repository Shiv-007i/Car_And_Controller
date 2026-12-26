// A castle town in cherry blossom time: once round the moat, over the river and home through the market street.
import { makeMap } from './build.js';

const tree = (kind, x, z, size, turn = x) => ['asset.tree', [kind, size], x, z, turn, { r: size * 0.36, h: 26 }];
const lanterns = (share, out) => ['asset.lantern_01', [6.2, out], share, [-1, 1].map((s) => ({ r: 1.3, h: 12, dx: s * out }))];
const shop = (kind, x, z, turn) => ['edotown.shop', [kind], x, z, turn, { w: 24, d: 16, h: 24 }], lamp = (x, z) => ['edotown.paperLantern', [], x, z, 0, { r: 1.2, h: 12 }];

export const castle = makeMap({
  id: 'castle', world: 'shrine', theme: 'castle', mood: 'day', name: 'Castle in Bloom', about: 'Round the moat of a great white castle, past the pagoda, and home through the market street.', laps: 2, exposure: 0.86,
  size: [300, 210], walled: true, scale: 1.42, half: 9, bank: 0.14, pads: [0.045, 0.585], ponds: [[0, 4, 92, 60], [10, -98, 40, 17]], keep: [[0, 4, 116]],
  points: [
    [-130, 180], [-60, 182], [10, 182], [80, 182], [146, 184], [204, 172], [244, 138], [240, 92], [198, 70], [150, 84], [104, 112], [50, 118], [0, 112], [-50, 118], [-100, 112], [-138, 84], [-128, 40], [-150, 0], [-128, -40], [-90, -84], // the market, the pagoda, along the moat
    [-40, -102, 4], [10, -98, 8], [60, -104, 4], [110, -84], [136, -44], [150, 0], [186, 22], [232, 14], [262, -26], [256, -80], [226, -122], [180, -136], [130, -150], [80, -172], [20, -176], // over the river
    [-40, -160], [-90, -150], [-140, -172], [-196, -176], [-244, -150], [-262, -100], [-236, -54], [-200, -20], [-206, 30], [-250, 60], [-266, 108], [-250, 154], [-200, 180],
  ],
  gates: [['edo.gatehouse', [], 0.012, [-1, 1].map((s) => ({ w: 8, d: 12, h: 30, dx: s * 16.2 }))], lanterns(0.1, 14), lanterns(0.33, 14.5), lanterns(0.62, 14.5), lanterns(0.8, 14.5), lanterns(0.93, 14.5)],
  props: [
    ['edo.castle', [1.3], 0, 0, 0, { w: 74, d: 70, h: 100 }, 2],
    ...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return ['edo.wall', [32], Math.sin(a) * 42, Math.cos(a) * 42, a, null, 1.6]; }), ...[[-68, 30], [70, 24], [62, -36], [-62, -34]].map(([x, z], i) => ['edo.islandRock', [1 + (i % 2) * 0.3], x, z, i * 1.9, null, 0.05]),
    ['edo.pagoda', [], 192, 124, -0.6, { w: 28, d: 28, h: 74 }], ['edo.bridgeArch', [], -196, 96, 0.5, { w: 44, d: 9, h: 10 }],
    shop(0, -100, 160, 0), shop(1, -66, 160, 0), shop(2, -30, 160, 0), shop(3, 6, 160, 0), shop(1, 42, 160, 0), shop(2, 78, 160, 0), shop(0, 114, 160, 0), shop(3, -84, 202, Math.PI), shop(0, -48, 202, Math.PI), shop(1, -10, 202, Math.PI), shop(2, 28, 202, Math.PI), shop(3, 64, 202, Math.PI), shop(1, 100, 202, Math.PI),
    lamp(-82, 164), lamp(-12, 164), lamp(60, 164), lamp(-28, 198), lamp(46, 198),
    ['edotown.ramenCart', [], 146, 160, -0.3, { w: 12, d: 7, h: 13 }], ['edotown.umbrellas', [], -128, 158, 0.2, { w: 12, d: 8, h: 8 }], ['edotown.teaTable', [], 214, 40, 0.4, { r: 5, h: 10 }], ['edotown.sake', [], -170, 148, 0.4, { w: 14, d: 6, h: 12 }], ['edotown.drum', [], 118, 142, 2.6, { r: 5, h: 11 }],
    ['edotown.carp', ['#ff5d5d'], 170, 150, 0.4, { r: 1, h: 46 }], ['edotown.carp', ['#2f7fd8'], 186, 160, 0.2, { r: 1, h: 46 }], ['edotown.carp', ['#f0a11e'], -172, -146, 1, { r: 1, h: 46 }], ['edotown.carp', ['#ff5d5d'], 218, -52, 2, { r: 1, h: 46 }],
    ['edotown.fox', [], 152, -108, -2.4, { r: 2.2, h: 11 }], ['edotown.fox', [], -174, 62, 1.2, { r: 2.2, h: 11 }], ['edotown.fan', ['#ff8fc7'], -232, 4, 1.4, { w: 24, d: 3, h: 14 }], ['edotown.fan', ['#ffd23f'], 60, -138, 0.3, { w: 24, d: 3, h: 14 }], ['edotown.teaTable', [], -110, -120, 1, { r: 5, h: 10 }], ['edotown.sake', [], 226, -146, -0.8, { w: 14, d: 6, h: 12 }], ['edotown.umbrellas', [], -224, -120, 0.8, { w: 12, d: 8, h: 8 }],
    tree('sakura_pink', -60, 96, 7), tree('sakura_white', 30, 94, 6.6), tree('sakura_pink', 96, 84, 7), tree('sakura_pink', 172, 48, 7.2), tree('sakura_white', 200, -20, 6.6), tree('sakura_pink', 198, -84, 7.2), tree('sakura_pink', 100, -124, 7), tree('sakura_white', 30, -140, 6.6), tree('sakura_pink', -40, -132, 7), tree('sakura_pink', -110, -10, 7), tree('sakura_white', -176, -50, 6.6), tree('sakura_pink', -176, -110, 7.2), tree('sakura_pink', -226, 90, 7), tree('pine_black', -160, 120, 6.4), tree('pine_black', 120, 30, 6), tree('sakura_pink', -174, 28, 7),
    ['shrine.rock', [7, 1], 160, -52, 0.4, { r: 6, h: 9 }], ['shrine.rock', [6, 3], -60, -120, 2, { r: 5, h: 7 }], ['shrine.bamboo', [16], 276, 60, 0.2, { r: 5, h: 50 }], ['shrine.bamboo', [16], -282, 20, 0.9, { r: 5, h: 50 }],
  ],
  scatter: [['asset.tree', [['sakura_pink', 6.6], ['sakura_white', 6.2], ['sakura_pink', 7.2], ['sakura_pink', 5.8]], 54, { r: 2.4, h: 26 }, 16], ['shrine.rock', [[3, 4], [4, 5]], 10, { r: 2.6, h: 4 }, 4]],
  loose: [['shrine.daruma', ['#d8321f'], 1.9, 1.8, 0.8, [[160, 140, 0], [166, 146, 0.4], [-150, 166, 0], [120, -60, 2], [-240, -30, 1], [40, 134, 0]]], ['shrine.daruma', ['#f0b429'], 1.9, 1.8, 0.8, [[156, 148, 0.2], [-144, 160, 1.4], [126, -54, 2.2], [46, 138, 0]]]],
});
