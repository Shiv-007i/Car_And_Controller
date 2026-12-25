// Pretend friends for an online race: node test/fake-racer.mjs http://localhost:3210 ROOM [how many] [delay in ms]
// ROOM is a number, or "quick". Each one drives a real car and sends it over a slow line.
import WebSocket from 'ws';
import { help } from '../src/assist.js';
import { Car } from '../src/car.js';
import { Bot } from '../src/driver.js';
import { MAPS } from '../src/maps/index.js';
import { pack, unpack } from '../src/net/wire.js';
import { Rival } from '../src/net/rival.js';
import { bump, slipstream } from '../src/contact.js';
import { Race } from '../src/race.js';

const [, , base = 'http://localhost:3210', room = 'quick', count = '1', delay = '0'] = process.argv, url = new URL(base), NAMES = ['Asha', 'Rohan', 'Mei', 'Leo', 'Zoya', 'Kabir', 'Ines'];
const late = (fn) => (+delay ? setTimeout(fn, +delay + Math.random() * 35) : fn());

function friend(name) {
  const ws = new WebSocket(`${url.protocol === 'https:' ? 'wss' : 'ws'}://${url.host}/race`, { origin: url.origin }), say = (m) => ws.send(JSON.stringify(m));
  let state, offset = 0, drive = null, heard = 0, rivals = new Map();
  const now = () => performance.now() + offset;
  ws.on('open', () => { say({ t: 'enter', name, car: 'bubble', room }); say({ t: 'time', c: performance.now() }); });
  ws.on('error', (e) => console.log(name, e.message));
  ws.on('close', (c) => { console.log(name, 'left', c); clearInterval(drive); });
  ws.on('message', (d, binary) => late(() => {
    if (binary) { for (const n of unpack(d)) { heard++; if (!rivals.has(n.id)) rivals.set(n.id, new Rival({ id: n.id })); rivals.get(n.id).hear(n); } return; }
    const m = JSON.parse(d);
    if (m.t === 'time') offset = m.s + (performance.now() - m.c) / 2 - performance.now();
    else if (m.t === 'no') { console.log(name, 'cannot join:', m.why); process.exit(1); } else if (m.t === 'room') {
      const was = state?.phase; state = m;
      const me = m.seats.find((p) => p.id === m.you);
      if (!me.wheel) say({ t: 'wheel', how: 'keys' });
      else if (m.phase === 'lobby' && !me.ready && m.seats.filter((p) => !p.bot).length > 1) say({ t: 'ready', on: true }); // never starts alone
      if (m.phase === was) return;
      if (m.phase === 'loading') { rivals = new Map(); setTimeout(() => say({ t: 'loaded' }), 400); }
      if (m.phase === 'racing') race();
      if (m.phase === 'results') { clearInterval(drive); console.log(name, 'sees:', m.results.map((r, i) => `${i + 1} ${r.name} ${r.time ?? '-'}`).join(', '), `| heard ${heard} positions`); }
    }
  }));
  function race() {
    const map = MAPS[state.map], track = map.track(), solids = map.solids(track), me = state.seats.find((s) => s.id === state.you);
    if (!me?.racing) return;
    const place = [...state.seats.filter((s) => s.racing)].sort((a, b) => b.bot - a.bot || a.id - b.id).indexOf(me);
    const r = new Race(track, state.laps, place), car = new Car(r.grid(), map), bot = new Bot(place); r.alone = false;
    r.start(); r.clock = 2.89 - (state.startAt - now()) / 1000;
    car.reset(r.grid());
    let last = now(), owed = 0, ticks = 0, done = false;
    clearInterval(drive);
    drive = setInterval(() => {
      const t = now(); owed += (t - last) / 1000; last = t;
      const others = [...rivals.values()].map((v) => v.update(t, 0.016, solids)).filter(Boolean);
      for (; owed > 1 / 120; owed -= 1 / 120) {
        const input = r.phase === 'lights' ? {} : bot.think(car, r);
        if (input.nitro) car.fireNitro();
        car.pull = slipstream(car, others) * bot.speed;
        car.step({ ...input, steer: help(input.steer ?? 0, car, r), wheel: input.steer ?? 0 }, solids, 1 / 120); bump(car, others); r.step(car, 1 / 120);
        if ([...r.events.splice(0), ...car.events.splice(0)].some((e) => ['lost', 'fell'].includes(e.type))) car.reset(r.rescue(solids));
      }
      if (++ticks % 3 === 0) late(() => ws.readyState === 1 && ws.send(pack([{ ...car, id: state.you, time: Math.round(t), lap: r.phase === 'done' ? 255 : r.lap, mark: r.mark }])));
      if (r.phase === 'done' && !done) { done = true; say({ t: 'done', id: state.you, time: r.clock, best: Math.min(...r.times) }); }
    }, 16);
  }
}
for (let i = 0; i < +count; i++) friend(NAMES[i]);
