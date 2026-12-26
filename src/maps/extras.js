// Big things that stand beside the road, for the maps of one world. [model, shape]: see build.js. The models are in src/props/<set>.js.
const r = (radius, h) => ({ r: radius, h }), b = (w, d, h) => ({ w, d, h });
const SETS = {
  kitchen2: [['toaster', b(32, 18, 30)], ['cupcake', r(7, 20)], ['cookbook', b(32, 12, 26)], ['milkBottle', r(5.2, 32)], ['pancakes', r(12, 17)], ['whiskJar', r(6.5, 38)], ['fruitBowl', r(14, 20)], ['moka', b(14, 12, 26)]],
  playroom2: [['robotToy', b(17, 11, 32)], ['cups', b(21, 8, 23)], ['dollhouse', b(38, 21, 42)], ['giraffe', b(13, 23, 38)], ['rocketToy', r(6, 36)], ['drumKit', r(9, 14)], ['crane', b(10, 9, 48)], ['xylophone', b(38, 18, 7)]],
  beach2: [['flamingo', r(12, 24)], ['surfboards', b(20, 8, 36)], ['iceStand', b(24, 15, 32)], ['octopus', r(11, 19)], ['lifeguard', b(16, 13, 34)], ['treasure', b(18, 12, 16)], ['cocktail', r(5.5, 22)], ['boat', b(34, 13, 10)]],
  garden2: [['toadHouse', r(11, 30)], ['snail', b(25, 9, 21)], ['birdhouse', r(3, 42)], ['frog', b(18, 13, 16)], ['fairyDoor', r(11.5, 28)], ['butterfly', r(3, 28)], ['wheelbarrow', b(17, 30, 17)], ['beehive', r(6, 22)]],
  winter2: [['snowGlobe', r(10.5, 28)], ['nutcracker', r(5, 40)], ['giftPile', b(30, 20, 25)], ['sleigh', b(34, 13, 22)], ['cocoa', r(8, 20)], ['reindeer', b(10, 22, 32)], ['penguinFamily', b(21, 10, 19)], ['wreathArch', b(30, 4, 30)]],
};
/** For makeMap's `beside`: all things of a set, evenly round the lap from share `start`, left and right in turn. */
export const along = (set, start = 0.07) => SETS[set].map(([name, shape], i, all) => [(start + i / all.length) % 1, i % 2 ? 1 : -1, 17 + (shape.r ?? Math.max(shape.w, shape.d) / 2), `${set}.${name}`, shape]);
