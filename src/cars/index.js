// The garage. All cars drive the same; pick the one you like looking at.
import { arrow } from './arrow.js';
import { brick } from './brick.js';
import { bruiser } from './bruiser.js';
import { bubble } from './bubble.js';
import { comet } from './comet.js';
import { midnight } from './midnight.js';
import { roadster } from './roadster.js';
import { scoop } from './scoop.js';

export const CARS = {
  roadster: { name: 'Key Roadster', tint: '#1F6FEB', number: 1, make: roadster },
  scoop: { name: 'Double Scoop', tint: '#FF8FB8', number: 2, make: scoop },
  bruiser: { name: 'Bruiser', tint: '#E03A2E', number: 3, make: bruiser },
  arrow: { name: 'Golden Arrow', tint: '#FFC21F', number: 4, make: arrow },
  bubble: { name: 'Bubble', tint: '#5CC23F', number: 5, make: bubble },
  comet: { name: 'Comet', tint: '#18B7B0', number: 6, make: comet },
  brick: { name: 'Brick', tint: '#F47B20', number: 7, make: brick },
  midnight: { name: 'Midnight', tint: '#7A3FF2', number: 8, make: midnight },
};
