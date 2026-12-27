// Everyone on the track: you, computer drivers, people far away and the ghost. One step moves them all.
import { help } from './assist.js';
import { Car, NITRO_CELLS } from './car.js';
import { buildCar } from './car-model.js';
import { bump, slipstream } from './contact.js';
import { Bot } from './driver.js';
import { Q } from './quality.js';
import { Race } from './race.js';

export const STEP = 1 / 120;
const PERFECT = 0.4; // pressing the gas this many seconds before green gives a flying start
const POSE = ['x', 'y', 'z', 'heading'], pose = (c) => Object.fromEntries(POSE.map((k) => [k, c[k]]));

export class Field {
  racers = []; me = null; time = -9; auto = false; things = null; home = []; #owed = 0; // time: seconds since the start. auto: the computer drives your car for a while. things: items and obstacles, if any. home: ids of those who finished, in order
  constructor(world, laps) { Object.assign(this, { world, laps }); }

  /** kind: 'me', 'bot' (driven here), 'far' (someone else's), 'ghost'. rival: where news of a far car arrives. */
  add({ id, name, car, kind, place = 0, rival = null, alone = false }) {
    const model = buildCar(car, { ghost: kind === 'ghost', shadow: Q.live, mine: kind === 'me' }), r = { id, name, car, kind, place, rival, model, seen: { grounded: true, pitch: 0, roll: 0, boost: 0 }, was: {}, input: {}, done: false };
    this.world.scene.add(model.root);
    if (kind === 'me' || kind === 'bot') this.#drive(r, place, alone);
    this.racers.push(r);
    if (kind === 'me') this.me = r;
    return r;
  }
  #drive(r, place, alone) {
    r.race = new Race(this.world.track, this.laps, place);
    r.race.alone = alone;
    r.race.restartLap();
    r.body = new Car(r.race.grid(), this.world.map);
    r.was = pose(r.body);
    r.bot = new Bot(place + (r.id ?? 0));
    if (this.things) this.things.guide(r);
  }
  /** Take over a car that another laptop was driving. */
  adopt(r, laps) {
    const s = r.rival?.shown;
    r.kind = 'bot';
    this.#drive(r, r.place, false);
    if (this.time < 0) { r.race.start(); r.race.clock = this.time + 2.89; } else r.race.resume(this.time, Math.min(laps, Math.max(1, s?.lap ?? 1)), s?.mark ?? r.race.behind);
    if (!s) return;
    Object.assign(r.body, { x: s.x, y: s.y, z: s.z, heading: s.heading, vx: s.vx, vz: s.vz, grounded: true });
    r.was = pose(r.body);
  }
  /** The other way round: this car is driven by another laptop from now on. rival: where news of it arrives. */
  release(r, rival) { Object.assign(r, { kind: 'far', rival, race: null, body: null, bot: null }); }
  /** Back on the road, a little before the spot where the car left it. */
  putBack(r) { r.body.reset(r.race.rescue(this.world.solids), 2.5); r.safeUntil = this.time + 3; } // or the ball that knocked it off is back to do it again
  drop(r) { r.model.dispose(); this.racers.splice(this.racers.indexOf(r), 1); }
  clear() { for (const r of this.racers) r.model.dispose(); this.racers.length = 0; this.me = null; }

  /** Put everyone driven here on the grid. wait: seconds until the lights may begin. */
  start(wait = 0) {
    this.time = -wait - 2.89;
    for (const r of this.racers) if (r.race) { r.done = false; r.race.start(); r.race.clock = -wait; r.body.nitro = NITRO_CELLS; r.body.reset(r.race.grid()); r.was = pose(r.body); }
  }

  /** The race began `late` seconds ago. far: { id: [lap, mark] }, how far each car had come. */
  resume(late, far = {}) { this.time = late; for (const r of this.racers) if (r.race) { r.race.resume(late, ...(far[r.id] ?? [])); r.body.reset(far[r.id] ? r.race.rescue(this.world.solids) : r.race.grid(), 2.5); r.was = pose(r.body); } }

  /**
   * input: the player's. think(racer): news from the race of a car driven here.
   * clock: the server's time, for far cars. time: seconds since the start, when the server knows better.
   */
  step(dt, input, { clock = 0, time, onStep, onRace, onCar } = {}) {
    const { solids, track } = this.world;
    this.#owed = Math.min(0.1, this.#owed + dt);
    if (time !== undefined) this.time = time - this.#owed;
    const bodies = () => this.racers.filter((r) => r.kind !== 'ghost' && (r.body || r.rival?.shown)).map((r) => r.body ?? r.rival.shown);
    while (this.#owed >= STEP) {
      this.#owed -= STEP;
      this.time += STEP;
      const all = bodies();
      for (const r of this.racers) {
        if (!r.race) continue;
        const { body, race } = r;
        for (const k of POSE) r.was[k] = body[k];
        const others = race.phase === 'done' ? [] : all.filter((c) => c !== body && !c.home && c.lap !== 255); // nobody runs into a car that has finished
        const mine = r === this.me && race.phase !== 'done' && !this.auto, racing = race.phase === 'racing' || race.phase === 'done';
        r.input = mine ? input : racing ? r.bot.think(body, race) : {};
        body.home = race.phase === 'done';
        if (body.home && r === this.me && !this.auto) { r.input = { steer: body.speed > 6 ? r.input.steer : 0, gas: false, brake: body.speed > 4 }; if (body.speed <= 4) { body.vx *= 0.94; body.vz *= 0.94; } } // your race is over: roll to a stop
        if (!mine && r.input.nitro && race.phase === 'racing') body.fireNitro();
        body.pull = slipstream(body, others) * (mine ? 1 : r.bot.speed);
        const pedals = racing ? r.input : { steer: r.input.steer ?? 0 };
        body.step({ ...pedals, steer: help(pedals.steer ?? 0, body, race), wheel: pedals.steer ?? 0 }, solids, STEP);
        r.gasFor = r.input.gas ? (r.gasFor ?? 0) + STEP : 0;
        bump(body, others);
        race.step(body, STEP);
        body.onRoad = race.phase !== 'racing' || race.off < track.half + 1.5;
        for (const e of body.events.splice(0)) { if (e.type === 'fell') race.events.push({ type: 'lost' }); onCar?.(r, e); }
        for (const e of race.events.splice(0)) {
          if (e.type === 'lost') this.putBack(r);
          if (e.type === 'go' && mine && r.gasFor > 0 && r.gasFor < PERFECT) { body.boost = 0.9; body.emit('start'); }
          onRace?.(r, e);
        }
      }
      this.things?.step(STEP);
      onStep?.(all);
    }
    const k = this.#owed / STEP;
    for (const r of this.racers) {
      if (r.kind === 'far') { const s = r.rival.update(clock, dt, solids); if (s) r.seen = s; r.model.root.visible = !!s && !r.rival.quiet; if (s) r.input = { brake: s.braking }; } else if (r.body) {
        // Draw between the last two steps, so motion is smooth at any refresh rate.
        const b = r.body, jumped = Math.hypot(b.x - r.was.x, b.z - r.was.z) > 3 || Math.abs(b.y - r.was.y) > 3;
        r.seen = Object.create(b);
        for (const p of POSE) r.seen[p] = jumped ? b[p] : r.was[p] + (b[p] - r.was[p]) * k;
      }
      r.seen.twirl = this.things?.twirl(r) ?? 0;
      if (r.model.root.visible && r.seen.x !== undefined) r.model.update(r.seen, r.input, dt);
    }
  }

  /** Everyone in the race, first to last. finished: ids in the order they came home. */
  order(finished = []) {
    const far = (r) => (r.race ? r.race.progress : ((r.seen.lap ?? 1) - 1) * this.world.track.count + (r.seen.mark ?? -50 - r.place));
    const home = (r) => { const i = finished.indexOf(r.id); return i < 0 ? 99 : i; };
    return this.racers.filter((r) => r.kind !== 'ghost').sort((a, b) => home(a) - home(b) || far(b) - far(a));
  }
}
