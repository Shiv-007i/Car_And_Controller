// Item boxes, what comes out of them, and obstacles: who has what, what flies where, and who was hit.
// Each computer decides only about the cars it drives itself: what you see is what hits you. No graphics here.
import { across, course, laneOf, spot } from './course.js';
import { roll } from './list.js';
import { Surprise } from './surprise.js';

export const RULES = { spin: 1.1, safe: 2, boxBack: 4, wheel: 0.9, bubble: 7, fizz: 2.4, sticky: 1.7, marble: 118, marbleLife: 4, plane: 150, planeLife: 9, jamLife: 26, warn: 260 };
const FLAT = 3; // how high above the ground a car must be to clear something

export class Things {
  thrown = new Map(); events = []; #next = -1;
  /** field: everybody on the track. send: tells the other computers; without it, this one is alone. */
  constructor(field, send = null) {
    Object.assign(this, { field, track: field.world.track, send });
    Object.assign(this, course(this.track, field.world.solids));
    for (const b of this.boxes) b.goneAt = -99;
    this.surprise = Surprise.of(field.world.map ?? {}, this.track);
    for (const r of field.racers) this.guide(r);
  }
  /** Computer drivers look out for obstacles. */
  guide(r) { if (r.bot) r.bot.dodge = (car, race, lane) => this.#dodge(car, race, lane); }
  emit(type, r, more) { this.events.push({ type, r, ...more }); }
  #racer(id) { return this.field.racers.find((r) => r.id === id); }
  #tell(m) { if (this.send) this.send({ t: 'item', ...m }); else this.hear({ ...m, n: m.do === 'use' ? this.#next-- : m.n }, this.field.time); }

  /** How far round the race someone is, in samples. Works for cars of others too. */
  far(r) { return r.race ? r.race.progress : ((r.seen.lap ?? 1) - 1) * this.track.count + (r.seen.mark ?? -50); }

  /** News from the server, or from ourselves. t: when it happened, in seconds since the start. */
  hear(m, t) {
    const r = this.#racer(m.id);
    if (m.do === 'box') { const b = this.boxes[m.n]; if (b) b.goneAt = t; return; }
    if (!r || !Number.isFinite(t)) return;
    if (m.do === 'use') {
      if (!Number.isFinite(m.mark) || !Number.isFinite(m.lane) || this.thrown.size > 60) return;
      // Our own cars know already, and may have lost the bubble since.
      if (m.kind === 'bubble' && !r.body) r.bubbleUntil = t + RULES.bubble;
      if (m.kind === 'fizz' && !r.body) r.fizzUntil = t + RULES.fizz;
      if (['jam', 'marble', 'plane'].includes(m.kind)) this.thrown.set(m.n, { n: m.n, kind: m.kind, by: m.id, t, mark: m.mark, lane: m.lane, to: m.to });
      this.emit('used', r, { kind: m.kind });
    } else {
      const thing = this.thrown.get(m.n);
      this.thrown.delete(m.n);
      if (!r.body) this.#mark(r, m.do, t);
      this.emit(m.do, r, { by: thing && this.#racer(thing.by), kind: thing?.kind });
    }
  }
  #mark(r, what, t) { if (what === 'pop') r.bubbleUntil = 0; else if (what === 'hit') r.spunAt = t; }

  /** Where a thrown thing is now. Null when its time is over. */
  pose(o, t) {
    const age = Math.max(0, t - o.t), { gap, half } = this.track, lane = Math.max(1.4 - half, Math.min(half - 1.4, o.lane));
    if (o.kind === 'jam') return age > RULES.jamLife ? null : { ...spot(this.track, o.mark - 3, lane), mark: o.mark - 3 };
    if (o.kind === 'marble') { const mark = o.mark + 4 + age * RULES.marble / gap; return age > RULES.marbleLife ? null : { ...spot(this.track, mark, lane, 1.3), mark, roll: age * RULES.marble / 1.3 }; }
    const to = this.#racer(o.to), goal = to ? this.far(to) : Infinity;
    if (age > RULES.planeLife || !to) return null;
    const way = o.way ??= goal >= o.mark ? 1 : -1, fly = o.mark + way * (3 + age * RULES.plane / gap), mark = way > 0 ? Math.min(fly, goal) : Math.max(fly, goal), left = Math.abs(goal - mark); // from the front it flies back to whoever comes second
    const near = 1 - Math.min(1, left / 45), seen = to.body ?? to.seen, at = spot(this.track, mark, lane * (1 - near), 7);
    return { ...at, x: at.x + ((seen.x ?? at.x) - at.x) * near ** 2, z: at.z + ((seen.z ?? at.z) - at.z) * near ** 2, y: at.y + ((seen.y ?? 0) + 1 - at.y) * near ** 2, mark, left, near };
  }

  /** Use what this racer is holding. */
  use(r) {
    const t = this.field.time;
    if (!r.item || t < r.itemAt || r.race.phase !== 'racing' || r.body.dizzy > 0) return false;
    const kind = r.item, m = { do: 'use', id: r.id, kind, mark: this.far(r), lane: laneOf(this.track, r.race.mark, r.body), to: null };
    if (kind === 'plane') { const { home } = this.field, order = this.field.order(home).filter((o) => !home.includes(o.id)); m.to = (order[0] === r ? order[1] : order[0])?.id ?? null; }
    if (kind === 'spring' && !r.body.hop()) return false;
    if (kind === 'fizz') { r.body.fizz(RULES.fizz); r.fizzUntil = t + RULES.fizz; }
    if (kind === 'bubble') r.bubbleUntil = t + RULES.bubble;
    r.item = null;
    this.#tell(m);
    return true;
  }

  /** One step of the race, for every car driven on this computer. */
  step(dt) {
    const t = this.field.time, { racers } = this.field;
    if (t < 0) return;
    for (const [n, o] of this.thrown) { o.now = this.pose(o, t); if (!o.now) this.thrown.delete(n); }
    for (const r of racers) {
      if (!r.body || !r.race || r.race.phase !== 'racing') continue;
      const { body, race } = r, { track } = this;
      // boxes
      if (!r.item) for (const b of this.boxes) {
        if (t - b.goneAt < RULES.boxBack || Math.abs(race.mark - b.i) > 3) continue;
        const p = spot(track, b.i, b.lane);
        if (Math.hypot(p.x - body.x, p.z - body.z) > 2.6 || body.y - p.y > 4) continue;
        const order = this.field.order(this.field.home), place = order.length > 1 ? order.indexOf(r) / (order.length - 1) : 0.5;
        b.goneAt = t;
        r.item = roll(place); r.itemAt = t + RULES.wheel; r.useAt = t + RULES.wheel + 0.6 + Math.random() * 4;
        this.#tell({ do: 'box', id: r.id, n: b.n });
        this.emit('got', r, { kind: r.item });
        break;
      }
      if (r !== this.field.me && r.item && t > r.useAt) this.use(r);
      const wild = this.surprise?.touch(body, race.mark, t) ?? null;
      if (r === this.field.me && this.surprise) { const p = this.surprise.near(race.mark, t); if (p && !(p.toldAt > t - this.surprise.lasts - 4)) { p.toldAt = t; this.emit('surprise', r, { say: this.surprise.say, kind: this.surprise.kind }); } }
      if (wild?.flood) { const k = (wild.back ? -14 : 46) * dt; body.vx += wild.flood[0] * k; body.vz += wild.flood[1] * k; body.slick = Math.max(body.slick, 0.35); if (!(r.wetAt > t - 1)) { r.wetAt = t; this.emit('wet', r); } }
      else if (wild?.scan) { if (!(body.boost > 0) && !(r.scanAt > t - 2.5)) { r.scanAt = t; body.sticky = 1.1; this.emit('scan', r); } }
      else if (wild?.spring) { if (!(r.sprungAt > t - 1) && body.hop()) { r.sprungAt = t; r.safeUntil = Math.max(r.safeUntil ?? 0, t + 0.4); this.emit('boing', r); } }
      if (t < (r.safeUntil ?? 0)) continue;
      const hit = wild?.push ? { n: 0, push: wild.push } : this.#touches(r, t);
      if (!hit) continue;
      if (hit.bumper) { // like a pinball: thrown back, but not spun
        const [x, z] = hit.push, into = Math.min(0, body.vx * x + body.vz * z);
        body.vx += x * (13 - 1.7 * into); body.vz += z * (13 - 1.7 * into); hit.bumper.hitAt = t; r.safeUntil = t + 0.25; this.emit('boing', r); continue;
      }
      const spent = this.thrown.get(hit.n); // used up here and now, not when the server says so
      if (spent && hit.soft !== 'slick') spent.used = true;
      if (hit.soft) { body[hit.soft] = hit.soft === 'sticky' ? RULES.sticky : 0.7; if (hit.soft === 'sticky') { r.safeUntil = t + 1; this.#tell({ do: 'splash', id: r.id, n: hit.n }); } else if (!(r.wetAt > t - 1)) { r.wetAt = t; this.emit('wet', r); } continue; }
      if (hit.dodged) { this.#tell({ do: 'dodge', id: r.id, n: hit.n }); r.safeUntil = t + 0.5; continue; }
      if (t < (r.bubbleUntil ?? 0)) { r.bubbleUntil = 0; r.safeUntil = t + 0.8; this.#tell({ do: 'pop', id: r.id, n: hit.n }); continue; }
      r.spunAt = t; r.safeUntil = t + RULES.spin + RULES.safe;
      body.spinOut(RULES.spin, hit.push);
      this.#tell({ do: 'hit', id: r.id, n: hit.n });
    }
  }

  /** The first thing this car touches, if any. */
  #touches(r, t) {
    const { body, race } = r, { track } = this, i = race.mark;
    for (const o of this.thrown.values()) {
      const p = o.now;
      if (!p || o.used) continue;
      if (o.kind === 'plane') {
        if (o.to !== r.id || p.left > 1.5) continue;
        return body.boost > 0 ? { n: o.n, dodged: true } : { n: o.n };
      }
      if ((o.by === r.id && (o.kind === 'marble' || t - o.t < 1.2)) || Math.abs(p.x - body.x) > 6 || Math.abs(p.z - body.z) > 6) continue;
      const d = Math.hypot(p.x - body.x, p.z - body.z);
      if (body.y - p.y > (o.kind === 'jam' ? 1 : FLAT) || p.y - body.y > 4) continue;
      if (d < (o.kind === 'jam' ? 2.9 : 2.7)) return o.kind === 'jam' ? { n: o.n, soft: 'sticky' } : { n: o.n };
    }
    for (const h of this.hazards) {
      if (Math.abs((((i - h.i) % track.count) + track.count * 1.5) % track.count - track.count / 2) > 5) continue;
      const a = across(h, track.half, t), p = spot(track, h.i, a.lane, a.up), d = Math.hypot(p.x - body.x, p.z - body.z);
      if (h.kind === 'puddle') { if (d < 3 && body.grounded) return { soft: 'slick' }; continue; }
      if (h.kind === 'bumper') { if (d < 3 && body.y - p.y < FLAT) return { bumper: h, push: [(body.x - p.x) / (d || 1), (body.z - p.z) / (d || 1)] }; continue; }
      if (d > (h.kind === 'mallet' ? 3.1 : 2.9) || body.y - p.y > FLAT || (h.kind === 'mallet' && a.up > 4.6)) continue;
      const side = track.get(h.i);
      return { n: 0, push: [side.tz * a.way * 8, -side.tx * a.way * 8] };
    }
    for (const o of this.field.racers) {
      if (o === r || !(t < (o.fizzUntil ?? 0)) || t < (r.fizzUntil ?? 0)) continue;
      const c = o.body ?? o.seen;
      if (c.x === undefined || Math.hypot(c.x - body.x, c.z - body.z) > 3.6 || Math.abs(c.y - body.y) > 2) continue;
      const d = Math.hypot(body.x - c.x, body.z - c.z) || 1;
      return { n: 0, push: [(body.x - c.x) / d * 9, (body.z - c.z) / d * 9] };
    }
    return null;
  }

  /** A plane on its way to this racer: how far off it still is, in samples, or null. */
  danger(r) { let near = null; for (const o of this.thrown.values()) if (o.to === r.id && !o.used && o.now?.left < RULES.warn) near = Math.min(near ?? Infinity, o.now.left); return near; }

  /** For drawing. How far a car has turned in its spin, in radians. */
  twirl(r) { const k = (this.field.time - (r.spunAt ?? -99)) / RULES.spin; return k >= 0 && k < 1 ? Math.PI * 4 * (1 - (1 - k) ** 2) : 0; }

  /** Computer drivers: which lane to take instead, when something is in the way. */
  #dodge(car, race, lane) {
    const { track } = this, v = Math.max(20, Math.hypot(car.vx, car.vz)), t = this.field.time, { half } = track;
    const clear = (at) => { const want = at > lane ? at - 5 : at + 5; return Math.abs(want) < half - 1.5 ? want : at > 0 ? at - 5.5 : at + 5.5; };
    for (const h of this.hazards) {
      const ahead = ((h.i - race.mark) % track.count + track.count) % track.count * track.gap;
      if (ahead > 85) continue;
      const a = across(h, half, t + ahead / v);
      if (h.kind === 'mallet') { if (a.up < 5) return a.lane > 0 ? 3 - half : half - 3; continue; }
      if (Math.abs(a.lane - lane) < 5) return clear(a.lane);
    }
    for (const o of this.thrown.values()) if (o.kind === 'jam' && o.now) {
      const ahead = ((o.now.mark - race.mark) % track.count + track.count) % track.count * track.gap;
      if (ahead < 60 && Math.abs(o.lane - lane) < 4) return clear(o.lane);
    }
    return lane;
  }
}
