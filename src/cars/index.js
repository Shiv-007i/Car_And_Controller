// The garage. All cars drive the same; pick the one you like looking at.
import { arrow } from './arrow.js';
import { brick } from './brick.js';
import { bruiser } from './bruiser.js';
import { bubble } from './bubble.js';
import { CARS as LIST } from './list.js';
import { comet } from './comet.js';
import { midnight } from './midnight.js';
import { roadster } from './roadster.js';
import { scoop } from './scoop.js';

const MAKE = { roadster, scoop, bruiser, arrow, bubble, comet, brick, midnight };
export const CARS = Object.fromEntries(Object.entries(LIST).map(([id, car]) => [id, { ...car, make: MAKE[id] }]));
