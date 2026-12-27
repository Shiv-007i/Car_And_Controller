// Rails, edges and seams of every map: no car is thrown across the road, shot into the air, dropped through or stuck. More runs: node test/bumps.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { MAPS } from '../src/maps/index.js';
import { bumps } from './bumps.mjs';
for (const id of Object.keys(MAPS)) test(`${id}: rails and seams are smooth`, () => { const { bad, where } = bumps(id, 47); assert.deepEqual([bad.jump, bad.pop, bad.through, bad.stuck], [0, 0, 0, 0], JSON.stringify(where)); });
