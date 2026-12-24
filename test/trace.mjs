// Dev only: what happened just before a simulated player left the road. node test/trace.mjs map person seed
import { MAPS } from '../src/maps/index.js';
import { lap } from './lap.mjs';
const PEOPLE = { beginner: { reaction: 280, hand: 160, tremor: 2.5, drifts: false, pace: 0.8 }, average: {}, good: { reaction: 120, hand: 350, tremor: 0.8 } };
const [id, who = 'good', seed = 1] = process.argv.slice(2), past = [];
let shown = false;
lap(MAPS[id], PEOPLE[who], +seed, 2, (car, race, input) => {
  past.push(`${(race.mark / race.track.count * 100).toFixed(1)}%  at ${car.x.toFixed(0)},${car.z.toFixed(0)} y ${car.y.toFixed(1)}  off ${race.off.toFixed(1)}  v ${Math.hypot(car.vx, car.vz).toFixed(0)}  steer ${input.steer.toFixed(2)}  ${input.gas ? 'gas' : ''} ${input.brake ? 'brake' : ''} ${car.drift ? `drift ${car.drift} slip ${car.slip.toFixed(2)}` : ''} ${car.grounded ? '' : 'air'} bend ${race.track.get(race.mark).bend.toFixed(3)} rail side`);
  if (!shown && race.lost > 0.3) { shown = true; console.log(id, who); console.log(past.filter((_, i) => i % 18 === 0).slice(-22).join('\n')); }
  if (past.length > 500) past.shift();
});
