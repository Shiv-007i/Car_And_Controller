// This laptop's place in an online room.
import { Rival } from './rival.js';
import { pack, unpack } from './wire.js';

const KEY = 'tilt-race-room'; // this tab's seat, so a reload gets it back
const seat = { get() { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } }, set(v) { try { if (v) sessionStorage.setItem(KEY, JSON.stringify(v)); else sessionStorage.removeItem(KEY); } catch { /* not remembered */ } } };

export class Room extends EventTarget {
  state = null; rivals = new Map(); offset = 0; delay = null;
  #samples = []; #asked = null; #tries = 0; #closed = false;

  /** where: a room number, 'quick' or 'new'. */
  constructor({ name, car, where }) {
    super();
    const saved = seat.get();
    this.#asked = { t: 'enter', name, car, room: where, key: saved?.room === where ? saved.key : undefined };
    this.#open();
    this.clock = setInterval(() => this.#sync(), 2500);
  }

  #open() {
    const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/race`);
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => { this.#tries = 0; ws.send(JSON.stringify(this.#asked)); this.#sync(); setTimeout(() => this.#sync(), 250); setTimeout(() => this.#sync(), 600); };
    ws.onmessage = (e) => (typeof e.data === 'string' ? this.#read(JSON.parse(e.data)) : this.#cars(e.data));
    ws.onclose = (e) => {
      if (this.#closed) return;
      if (e.code === 4001) return this.#end('elsewhere');
      if (e.code === 4003 || ++this.#tries > 8) return this.#end('lost');
      this.#emit('line', { up: false });
      setTimeout(() => { if (!this.#closed) this.#open(); }, 600 * this.#tries);
    };
  }
  #emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  #end(why) { this.leave(); this.#emit('end', { why }); }

  #read(m) {
    if (m.t === 'time') {
      const back = performance.now(), rtt = back - m.c;
      this.#samples.push({ rtt, offset: m.s + rtt / 2 - back });
      if (this.#samples.length > 12) this.#samples.shift();
      const best = this.#samples.reduce((a, b) => (b.rtt < a.rtt ? b : a)); // the quickest answer had the least chance to be delayed
      this.offset = best.offset; this.delay = best.rtt;
    } else if (m.t === 'in') { this.#asked.key = m.key; if (!this.#samples.length) this.offset = m.now - performance.now(); this.#emit('line', { up: true }); }
    else if (m.t === 'item') this.#emit('item', m);
    else if (m.t === 'no') this.#end(m.why);
    else if (m.t === 'room') {
      this.#asked.room = m.code;
      seat.set({ room: m.code, key: this.#asked.key });
      const was = this.state;
      this.state = m;
      for (const s of m.seats) { const r = this.rivals.get(s.id); if (!r || r.car !== s.car) this.rivals.set(s.id, new Rival(s)); else r.name = s.name; }
      for (const id of [...this.rivals.keys()]) if (!m.seats.some((s) => s.id === id)) this.rivals.delete(id);
      if (m.phase === 'loading' && was?.phase !== 'loading') for (const s of m.seats) this.rivals.set(s.id, new Rival(s)); // forget where everyone was last time
      this.#emit('state', { was });
    }
  }
  #cars(data) { for (const n of unpack(data)) this.rivals.get(n.id)?.hear(n); }
  #sync() { if (this.ws.readyState === 1) this.ws.send(JSON.stringify({ t: 'time', c: performance.now() })); }

  /** The server's clock, in ms. */
  now() { return performance.now() + this.offset; }
  get me() { return this.state?.seats.find((s) => s.id === this.state.you); }
  get leads() { return this.state?.you === this.state?.leader; }
  say(msg) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(msg)); }
  /** cars: what wire.pack takes, without the time. */
  send(cars) { if (this.ws.readyState === 1 && this.ws.bufferedAmount < 2000) { const time = Math.max(0, Math.round(this.now())); this.ws.send(pack(cars.map((c) => ({ ...c, time })))); } }
  leave() {
    if (this.#closed) return;
    this.say({ t: 'leave' });
    seat.set(null);
    this.#closed = true;
    clearInterval(this.clock);
    this.ws.close();
  }
}
