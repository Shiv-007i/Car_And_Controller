// Online races: rooms of up to eight cars. The server keeps the room, the clock, the start and the result,
// and passes positions along. Each laptop drives its own car, so steering never waits for the network.
import { randomBytes, randomInt } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { addressOf } from '../kit/hub.mjs';
import { CAR_IDS } from '../src/cars/list.js';
import { Bot } from '../src/driver.js';
import { KINDS } from '../src/items/list.js';
import { MAPS } from '../src/maps/index.js';
import { SIZE } from '../src/net/wire.js';

const SEATS = 8, MAP_IDS = Object.keys(MAPS), POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
const lengths = new Map(), SPRINT = 92; // SPRINT: units a second with nitro, the fastest a car can go
/** The least time a race can take, in seconds. */
const least = (map, laps) => { if (!lengths.has(map)) lengths.set(map, MAPS[map].track().length); return lengths.get(map) / SPRINT * laps; };
const PHONE = /^[A-HJKMNP-Z2-9]{5}([A-HJKMNP-Z2-9]{2})?$/; // a laptop's code in the phone hub
const clean = (name) => (typeof name === 'string' ? name.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim() : '') || 'Racer';

export function createRaceHub({ online = false, tick = 50, maxRooms = 1000, maxPerAddress = 800, maxWrong = 600, /* a whole college shares one address */ loadMs = 25_000, leadMs = 4500, lateMs = 45_000, keepMs = 180_000, graceMs = 30_000, lapMs = 180_000, helloMs = 15_000, autoMs = 25_000, sites = new Set(), digits = '' } = {}) {
  const newCode = () => { for (;;) { const code = digits + randomInt(100_000, 1_000_000); if (!rooms.has(code)) return code; } };
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048 });
  const rooms = new Map(), addresses = new Map(), now = () => Math.round(performance.now());
  const say = (ws, msg) => { if (ws?.readyState === 1) ws.send(JSON.stringify(msg)); };
  const people = (r) => r.seats.filter((s) => s && !s.bot), here = (r) => people(r).filter((s) => s.ws);

  /** How long a lost player's seat waits. Among strangers not long. */
  const keep = (r) => (r.open ? Math.min(20_000, keepMs) : r.phase === 'lobby' ? Math.min(25_000, keepMs) : keepMs); // before a race an empty car is only in the way
  /** Is somebody in this race, or gone for so short a time that they may be back in a moment? */
  const underway = (r) => people(r).some((s) => s.racing && (s.ws || now() - s.goneAt < graceMs));
  function open(isPublic, by) {
    if (rooms.size >= maxRooms || [...rooms.values()].filter((r) => r.by === by).length >= maxRooms / 2) return null; // one visitor may not take all rooms
    const code = newCode();
    const room = { code, by, boxes: new Map(), open: isPublic, phase: 'lobby', map: isPublic ? MAP_IDS[randomInt(MAP_IDS.length)] : 'desk', laps: 2, things: 0, bots: isPublic ? 5 : 3, seats: Array(SEATS).fill(null), leader: null, owner: null, was: new Set(), startAt: 0, autoAt: 0, results: [], dirty: new Set(), timer: null };
    rooms.set(code, room);
    return room;
  }

  const picture = (r) => ({
    t: 'room', code: r.code, open: r.open, phase: r.phase, map: r.map, laps: r.laps, bots: r.bots, leader: r.leader, startAt: r.startAt, autoAt: r.autoAt, results: r.results,
    seats: r.seats.map((s, id) => s && { id, name: s.name, car: s.car, bot: !!s.bot, ready: s.ready, wheel: s.wheel ?? null, points: s.points ?? 0, here: !!(s.bot || s.ws), racing: s.racing, loaded: s.loaded }).filter(Boolean),
  });
  const tell = (r) => { const p = picture(r); r.seats.forEach((s, id) => s?.ws && say(s.ws, { ...p, you: id })); };

  const freeCar = (r, wish) => { const used = new Set(r.seats.filter(Boolean).map((s) => s.car)); return CAR_IDS.includes(wish) && !used.has(wish) ? wish : CAR_IDS.find((c) => !used.has(c)); };
  /** Computer drivers fill what people leave free. Only between races. */
  function fill(r) {
    if (r.phase !== 'lobby') return;
    const want = Math.min(r.bots, SEATS - people(r).length);
    let have = r.seats.filter((s) => s?.bot).length;
    for (let i = SEATS - 1; i >= 0 && have > want; i--) if (r.seats[i]?.bot) { r.seats[i] = null; have--; }
    for (let i = 0; i < SEATS && have < want; i++) if (!r.seats[i]) { r.seats[i] = { bot: true, name: Bot.name(Number(r.code) + i), car: freeCar(r), ready: true, loaded: true, racing: false }; have++; }
  }
  function lead(r) {
    // Whoever made the room stays its host: nobody gets it by waiting for a bad moment.
    const maker = r.phase === 'lobby' && r.owner ? r.seats.findIndex((s) => s?.ws && s.key === r.owner) : -1;
    if (maker >= 0) { r.leader = maker; return; }
    // During a race the leader's laptop also drives the computers, so it has to be someone in that race.
    const racing = r.phase === 'lobby' ? -1 : r.seats.findIndex((s) => s?.ws && s.racing);
    if (r.seats[r.leader]?.ws && (racing < 0 || r.seats[r.leader].racing)) return;
    const next = racing < 0 ? r.seats.findIndex((s) => s?.ws) : racing;
    r.leader = next < 0 ? null : next;
  }
  /** Friends race when everyone has a wheel and is ready. The leader is ready by pressing Start. */
  const waitingFor = (r) => here(r).filter((s) => !s.wheel || (!s.ready && s !== r.seats[r.leader]));
  /** Public rooms do not wait for ever once two people are in. */
  function clockwork(r) {
    const n = here(r).length;
    if (r.phase === 'lobby' && r.open && n >= 2) { r.autoAt ||= now() + autoMs; } else r.autoAt = 0;
    if (r.open && r.phase === 'lobby' && n && here(r).every((s) => s.ready)) begin(r);
  }

  function enter(ws, msg) {
    const name = clean(msg.name);
    let room, seat = -1;
    if (typeof msg.room === 'string' && /^\d{6}(\d\d)?$/.test(msg.room)) {
      room = rooms.get(msg.room) ?? (typeof msg.key === 'string' ? [...rooms.values()].find((r) => r.was.has(msg.room) && r.seats.some((s) => s && !s.bot && s.key === msg.key)) : undefined); // the number changed while this player was away
      if (!room) {
        const from = addresses.get(ws.address);
        if ((ws.wrong = (ws.wrong ?? 0) + 1) > Math.min(8, maxWrong)) return ws.close(4003, 'too many wrong numbers');
        if (from && ++from.wrong > maxWrong) return ws.close(4003, 'too many wrong numbers');
        return say(ws, { t: 'no', why: 'room' });
      }
      if (typeof msg.key === 'string') seat = room.seats.findIndex((s) => s && !s.bot && s.key === msg.key && !(msg.soft === true && s.ws)); // back after a lost line
    } else if (msg.room === 'quick') room = [...rooms.values()].filter((r) => r.open && (r.seats.includes(null) || (r.phase === 'lobby' && people(r).length < SEATS))).sort((a, b) => (a.phase === 'lobby' ? 0 : 1) - (b.phase === 'lobby' ? 0 : 1) || people(b).length - people(a).length)[0] ?? open(true, ws.address);
    else room = open(false, ws.address);
    if (!room) return say(ws, { t: 'no', why: 'busy' });
    if (seat < 0) {
      seat = room.seats.findIndex((s) => !s);
      if (seat < 0 && room.phase === 'lobby') { seat = room.seats.findLastIndex((s) => s.bot); room.seats[seat] = null; } // a person replaces a computer
      if (seat < 0) return say(ws, { t: 'no', why: 'full' });
      room.seats[seat] = { key: msg.key === room.owner && room.owner ? room.owner : randomBytes(12).toString('hex'), name, car: freeCar(room, msg.car), wheel: null, points: 0, ready: false, racing: false, loaded: false };
    }
    const s = room.seats[seat];
    if (room.phase === 'lobby') { s.name = name; if (msg.car !== s.car && typeof msg.car === 'string') { const old = s.car; s.car = null; s.car = freeCar(room, msg.car) === msg.car ? msg.car : old; } } // they may have changed both on the way
    if (s.ws && s.ws !== ws) { s.ws.room = undefined; s.ws.close(4001, 'opened somewhere else'); }
    Object.assign(s, { ws, goneAt: 0 });
    Object.assign(ws, { room, seat });
    if (!room.open) room.owner ??= s.key;
    // Back in a race that is on: how far everybody had come, so they carry on from there.
    const far = room.phase === 'racing' ? Object.fromEntries(room.seats.flatMap((p, id) => (p?.racing && p.last ? [[id, [p.last.data[21], p.last.data.readInt16BE(22)]]] : []))) : undefined;
    say(ws, { t: 'in', key: s.key, now: now(), far });
    if (room.phase !== 'lobby' && !underway(room)) { room.phase = 'results'; return lobby(room); } // everyone left that race: start afresh
    lead(room);
    fill(room);
    clockwork(room);
    tell(room);
  }

  function begin(r) {
    if (r.phase !== 'lobby') return;
    Object.assign(r, { phase: 'loading', results: [], things: 0, autoAt: 0, startAt: 0 }); r.boxes.clear();
    r.seats.forEach((s) => { if (s) Object.assign(s, { racing: !!(s.bot || s.ws), loaded: !!s.bot, last: null, done: false, ready: !!s.bot, holding: false }); });
    clearTimeout(r.timer);
    r.timer = setTimeout(() => grid(r), loadMs); // a very slow computer joins when it is ready
    r.timer.unref();
    tell(r);
  }
  function grid(r) {
    if (r.phase !== 'loading') return;
    clearTimeout(r.timer);
    Object.assign(r, { phase: 'racing', startAt: now() + leadMs });
    r.timer = setTimeout(() => finish(r), leadMs + r.laps * lapMs); // even if nobody ever gets home
    r.timer.unref();
    tell(r);
  }
  function finish(r) {
    if (r.phase !== 'racing') return;
    clearTimeout(r.timer);
    r.phase = 'results';
    // Whoever is still driving is placed by how far they got.
    const left = r.seats.map((s, id) => ({ s, id })).filter(({ s }) => s?.racing && !s.done).sort((a, b) => (b.s.last?.far ?? -1) - (a.s.last?.far ?? -1));
    for (const { id, s } of left) r.results.push({ id, name: s.name, car: s.car, time: null, best: null });
    r.results.forEach((x, i) => { x.won = POINTS[i]; const s = r.seats[x.id]; if (s) s.points = (s.points ?? 0) + x.won; });
    r.timer = setTimeout(() => lobby(r), 14_000);
    r.timer.unref();
    tell(r);
  }
  function lobby(r) {
    if (r.phase !== 'results') return;
    clearTimeout(r.timer);
    r.phase = 'lobby';
    if (r.open) r.map = MAP_IDS[(MAP_IDS.indexOf(r.map) + 1 + randomInt(MAP_IDS.length - 1)) % MAP_IDS.length];
    r.seats.forEach((s, i) => { if (!s) return; if (!s.bot && !s.ws && now() - s.goneAt > keep(r)) r.seats[i] = null; else Object.assign(s, { racing: false, loaded: !!s.bot, ready: !!s.bot, done: false }); });
    lead(r); fill(r); clockwork(r); tell(r);
  }
  const waiting = (r) => r.seats.some((s) => s?.racing && s.ws && !s.loaded);
  const driving = (r) => r.seats.some((s) => s?.racing && s.ws && !s.done);

  function ended(r, id, msg) {
    const s = r.seats[id], raced = (now() - r.startAt) / 1000, floor = least(r.map, r.laps);
    const time = Number.isFinite(msg.time) ? Math.max(msg.time, raced - 1.5) : NaN; // news may be late, but nobody drives a second faster by saying so
    // The lap clock belongs to the laptop, but it cannot be faster than the real one, nor faster than the car.
    if (r.phase !== 'racing' || !s?.racing || s.done || !(time >= floor) || raced < floor || time - raced > 4 || !(s.last?.data[21] >= r.laps)) return; // and its car must have been seen in the last lap
    s.done = true;
    r.results.push({ id, name: s.name, car: s.car, time: Math.round(time * 1000) / 1000, best: Number.isFinite(msg.best) && msg.best >= least(r.map, 1) ? Math.round(msg.best * 1000) / 1000 : null });
    r.results.sort((a, b) => a.time - b.time);
    if (!driving(r)) return finish(r);
    if (r.results.length === 1 || !s.bot) { clearTimeout(r.timer); r.timer = setTimeout(() => finish(r), lateMs); r.timer.unref(); }
    tell(r);
  }

  const orders = {
    car(r, id, m) { if (r.phase === 'lobby') { const s = r.seats[id], old = s.car; s.car = null; const bot = r.seats.find((b) => b?.bot && b.car === m.car); if (bot) bot.car = old; s.car = freeCar(r, m.car) === m.car ? m.car : old; } },
    name(r, id, m) { if (r.phase === 'lobby') r.seats[id].name = clean(m.name); },
    ready(r, id, m) { const s = r.seats[id]; if (r.phase === 'lobby' && (s.wheel || r.open)) { s.ready = m.on === true; clockwork(r); } },
    /** How this player steers: 'phone' or 'keys'. code: where a phone can find this laptop. */
    wheel(r, id, m) {
      const s = r.seats[id];
      s.wheel = m.how === 'phone' || m.how === 'keys' ? m.how : null;
      s.code = typeof m.code === 'string' && PHONE.test(m.code) ? m.code : null;
      if (!s.wheel && !r.open) s.ready = false;
    },
    kick(r, id, m) {
      const s = Number.isInteger(m.id) ? r.seats[m.id] : null;
      if (id !== r.leader || m.id === id || r.open || !s || s.bot || s.key === r.owner) return 'told';
      const { ws } = s;
      // A new number for the room, or whoever is thrown out walks straight back in.
      rooms.delete(r.code); r.was.add(r.code); r.code = newCode(); rooms.set(r.code, r);
      if (ws) ws.room = undefined;
      gone(r, m.id, true);
      say(ws, { t: 'no', why: 'kicked' });
      tell(r);
      return 'told';
    },
    /** Something thrown, used or run into. Each laptop speaks for the cars it drives; the server gives the number and the time. */
    item(r, id, m) {
      if (r.phase !== 'racing' || now() < r.startAt || !Number.isInteger(m.id) || !owns(r, id, m.id) || !r.seats[m.id]?.racing) return 'told';
      const news = { t: 'item', do: m.do, id: m.id, at: now() };
      const s = r.seats[m.id], t = now();
      if (m.do === 'use') {
        if (!s.holding) return 'told'; // nobody uses what he never picked up
        s.holding = false;
        if (!KINDS.includes(m.kind) || !Number.isFinite(m.mark) || !Number.isFinite(m.lane) || Math.abs(m.mark) > 1e5 || Math.abs(m.lane) > 30) return 'told';
        Object.assign(news, { kind: m.kind, mark: m.mark, lane: m.lane, to: Number.isInteger(m.to) && r.seats[m.to]?.racing ? m.to : null, n: ++r.things });
      } else if (['box', 'hit', 'pop', 'dodge', 'splash'].includes(m.do)) { if (!Number.isInteger(m.n) || m.n < 0 || m.n > Math.max(r.things, 400)) return 'told'; news.n = m.n; if (m.do === 'box') { const gone = t - (r.boxes.get(m.n) ?? -1e9); if (t - (s.pickedAt ?? -1e9) < 1200 || (gone > 800 && gone < 3500)) return 'told'; if (gone > 800) r.boxes.set(m.n, t); /* two cars may reach a box together */ Object.assign(s, { holding: true, pickedAt: t }); } } else return 'told';
      for (const s of r.seats) say(s?.ws, news);
      return 'told';
    },
    set(r, id, m) {
      if (id !== r.leader || r.phase !== 'lobby') return;
      if (MAP_IDS.includes(m.map)) r.map = m.map;
      if (Number.isInteger(m.laps)) r.laps = Math.min(9, Math.max(1, m.laps));
      if (Number.isInteger(m.bots)) { r.bots = Math.min(SEATS - 1, Math.max(0, m.bots)); fill(r); }
    },
    go(r, id) { if (id === r.leader && (r.open || !waitingFor(r).length)) begin(r); },
    loaded(r, id) { if (r.seats[id].racing) { r.seats[id].loaded = true; if (r.phase === 'loading' && !waiting(r)) grid(r); } },
    done(r, id, m) { if (Number.isInteger(m.id) && owns(r, id, m.id)) ended(r, m.id, m); return 'told'; },
    again(r, id) { if (id === r.leader) lobby(r); },
    leave(r, id) { r.seats[id].ws.room = undefined; gone(r, id, true); return 'told'; },
  };
  const owns = (r, id, car) => car === id || (id === r.leader && !!r.seats[car]?.bot);

  function gone(r, id, forGood) {
    const s = r.seats[id];
    Object.assign(s, { ws: null, goneAt: now(), ready: false });
    if (forGood && r.phase !== 'racing') r.seats[id] = null; else if (forGood) Object.assign(s, { key: null, racing: false, goneAt: -1e9 });
    if (!people(r).length) { clearTimeout(r.timer); rooms.delete(r.code); return; }
    lead(r);
    if (r.phase === 'loading' && !waiting(r)) grid(r);
    if (r.phase === 'racing' && here(r).length && !driving(r) && (here(r).some((s) => s.racing) || !underway(r))) finish(r);
    fill(r); clockwork(r); tell(r);
  }

  wss.on('connection', (ws, address) => {
    Object.assign(ws, { alive: true, address, said: 0 });
    setTimeout(() => { if (!ws.room) ws.terminate(); }, helloMs).unref();
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    ws.on('message', (raw, binary) => {
      if (++ws.said > 90) return ws.terminate(); // per second; a race needs about 25
      const { room, seat } = ws;
      if (binary) {
        if (!room || room.phase !== 'racing' || !raw.length || raw.length % SIZE || raw.length > SIZE * SEATS) return;
        for (let o = 0; o < raw.length; o += SIZE) {
          const id = raw[o], s = room.seats[id], lap = raw[o + 21];
          if (!s?.racing || !owns(room, seat, id) || (lap !== 255 && lap > 1 + Math.max(0, now() - room.startAt) / 1000 / least(room.map, 1))) continue; // nobody can have driven that many laps yet; 255 is a car that is home
          s.last = { data: raw.subarray(o, o + SIZE), far: raw[o + 21] * 40_000 + raw.readInt16BE(o + 22) };
          room.dirty.add(id);
        }
        return;
      }
      try { hear(ws, room, seat, JSON.parse(raw)); } catch { /* not JSON, or made to trip us: never worth the other players' race */ }
    });
    function hear(ws, room, seat, msg) {
      if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
      if (msg.t === 'time') return say(ws, { t: 'time', c: msg.c, s: now() });
      if (msg.t === 'enter') { if (!room) enter(ws, msg); return; }
      if (room && Object.hasOwn(orders, msg.t) && orders[msg.t](room, seat, msg) !== 'told') tell(room);
    }
    ws.on('close', () => {
      const from = addresses.get(address);
      if (from) from.open--;
      if (ws.room?.seats[ws.seat]?.ws === ws) gone(ws.room, ws.seat, false);
    });
  });

  // Everyone hears about everyone else's car, never their own.
  const beat = setInterval(() => {
    for (const r of rooms.values()) {
      if (!r.dirty.size) continue;
      const fresh = [...r.dirty].filter((id) => r.seats[id]?.last);
      r.dirty.clear();
      r.seats.forEach((s, id) => {
        if (!s?.ws || s.ws.readyState !== 1 || s.ws.bufferedAmount > 4000) return; // a slow line gets newer news instead of all of it
        const parts = fresh.filter((c) => !owns(r, id, c)).map((c) => r.seats[c].last.data);
        if (parts.length) s.ws.send(Buffer.concat(parts));
      });
    }
  }, tick);
  const second = setInterval(() => {
    const t = now();
    for (const ws of wss.clients) ws.said = 0;
    for (const r of rooms.values()) {
      if (r.autoAt && t >= r.autoAt) begin(r);
      r.seats.forEach((s, id) => { if (s && !s.bot && !s.ws && t - s.goneAt > keep(r) && r.phase !== 'racing') { r.seats[id] = null; fill(r); tell(r); } });
      if (r.phase === 'racing' && here(r).length && !underway(r)) finish(r);
      if (!here(r).length) { r.emptyAt ||= t; if (t - r.emptyAt > keepMs) { clearTimeout(r.timer); rooms.delete(r.code); } } else r.emptyAt = 0;
    }
  }, 1000);
  const pulse = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping(); } } }, 5000);
  const minute = setInterval(() => { for (const [a, n] of addresses) { n.wrong = Math.max(0, n.wrong - 100); if (n.open <= 0 && !n.wrong) addresses.delete(a); } }, 60_000);
  for (const timer of [beat, second, pulse, minute]) timer.unref();

  return {
    rooms,
    /** For a phone that only knows the room's number: the laptops in it, those without a phone first. Null when there is no such private room. */
    laptops(code, req) { // the code of a laptop with a phone stays on its own screen, or any guest could take the wheel
      const r = rooms.get(code), address = addressOf(req, online);
      if (r && !r.open) return here(r).filter((s) => s.code).map(({ name, car, code, wheel }) => (wheel === 'phone' ? { name, car, taken: true } : { name, car, phone: code, taken: false })).sort((a, b) => a.taken - b.taken);
      const from = addresses.get(address) ?? { open: 0, wrong: 0 };
      addresses.set(address, from);
      return ++from.wrong > maxWrong ? undefined : null; // undefined: guessing too much
    },
    upgrade(req, socket, head) {
      let origin;
      try { origin = sites.has(req.headers.origin) ? req.headers.host : new URL(req.headers.origin).host; } catch { /* not a browser page */ }
      const address = addressOf(req, online), from = addresses.get(address) ?? { open: 0, wrong: 0 };
      if (origin !== req.headers.host || from.open >= maxPerAddress) return socket.destroy();
      from.open++;
      addresses.set(address, from);
      wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, address));
    },
    close() { [beat, second, pulse, minute].forEach(clearInterval); for (const r of rooms.values()) clearTimeout(r.timer); wss.clients.forEach((c) => c.terminate()); wss.close(); },
  };
}
