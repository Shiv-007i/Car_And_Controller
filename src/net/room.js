// This laptop's place in an online room.
import { lineTo } from '../../kit/where.js';
import { Rival } from './rival.js';
import { pack, unpack } from './wire.js';

const KEY = 'tilt-race-room'; // this tab's seat, so a reload gets it back
const seat = { get() { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } }, set(v) { try { if (v) sessionStorage.setItem(KEY, JSON.stringify(v)); else sessionStorage.removeItem(KEY); } catch { /* not remembered */ } } };

const LAST = 'tilt-last-room', KEPT = 170_000; // the server keeps a seat for three minutes
/** The room this browser was in a moment ago, also after the tab was closed: { room, key }, or null. */
export const lastRoom = { get() { try { const r = JSON.parse(localStorage.getItem(LAST)); return r && Date.now() - r.at < KEPT ? r : null; } catch { return null; } }, set(v) { try { if (v) localStorage.setItem(LAST, JSON.stringify({ ...v, at: Date.now() })); else localStorage.removeItem(LAST); } catch { /* not remembered */ } } };

export class Room extends EventTarget {
  state = null; rivals = new Map(); offset = 0; delay = null;
  #samples = []; #asked = null; #tries = 0; #closed = false; #heard = 0; #down = 0; #full = 0; // heard: the last word from the server. down: since when the line is gone

  /** where: a room number, 'quick' or 'new'. back: return to the seat this browser had there. */
  constructor({ name, car, where, back = false }) {
    super();
    // The seat this browser had in that room. From another tab only if nobody sits there any more: soft.
    const own = back ? lastRoom.get() : seat.get(), left = lastRoom.get(), saved = own?.room === where ? own : left?.room === where ? left : null;
    this.#asked = { t: 'enter', name, car, room: where, key: saved?.key, soft: saved && saved !== own ? true : undefined };
    this.#open();
    this.clock = setInterval(() => this.#sync(), 2500);
  }

  #open() {
    const ws = this.ws = new WebSocket(lineTo(this.#asked.room, '/race'));
    ws.binaryType = 'arraybuffer';
    this.#heard = performance.now();
    ws.onopen = () => { this.#heard = performance.now(); ws.send(JSON.stringify(this.#asked)); for (const ms of [0, 250, 600]) setTimeout(() => { if (ws === this.ws) this.#sync(); }, ms); };
    ws.onmessage = (e) => { this.#heard = performance.now(); if (ws === this.ws) (typeof e.data === 'string' ? this.#read(JSON.parse(e.data)) : this.#cars(e.data)); };
    ws.onclose = (e) => {
      if (this.#closed || ws !== this.ws) return;
      if (e.code === 4001) return this.#end('elsewhere');
      this.#down ||= performance.now();
      if (e.code === 4003 || performance.now() - this.#down > KEPT) return this.#end('lost');
      this.#emit('line', { up: false });
      setTimeout(() => { if (!this.#closed) this.#open(); }, Math.min(3000, 600 * ++this.#tries));
    };
  }
  #emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  #end(why) { const back = why === 'lost' && lastRoom.get(); this.leave(); if (back) lastRoom.set(back); this.#emit('end', { why }); }

  #read(m) {
    if (m.t === 'time') {
      const back = performance.now(), rtt = back - m.c;
      this.#samples.push({ rtt, offset: m.s + rtt / 2 - back });
      if (this.#samples.length > 12) this.#samples.shift();
      const best = this.#samples.reduce((a, b) => (b.rtt < a.rtt ? b : a)); // the quickest answer had the least chance to be delayed
      this.offset = best.offset; this.delay = best.rtt;
    } else if (m.t === 'in') { this.#tries = this.#down = 0; this.#asked.key = m.key; this.far = m.far; if (!this.#samples.length) this.offset = m.now - performance.now(); this.#emit('line', { up: true }); }
    else if (m.t === 'item') this.#emit('item', m);
    else if (m.t === 'no') { if (m.why === 'busy' && this.#full++ < 3) this.ws.close(); else this.#end(m.why); } // full: the next try may find another server
    else if (m.t === 'room') {
      this.#asked.room = m.code;
      seat.set({ room: m.code, key: this.#asked.key }); lastRoom.set({ room: m.code, key: this.#asked.key });
      const was = this.state;
      this.state = m;
      for (const s of m.seats) { const r = this.rivals.get(s.id); if (!r || r.car !== s.car) this.rivals.set(s.id, new Rival(s)); else r.name = s.name; }
      for (const id of [...this.rivals.keys()]) if (!m.seats.some((s) => s.id === id)) this.rivals.delete(id);
      if (m.phase === 'loading' && was?.phase !== 'loading') for (const s of m.seats) this.rivals.set(s.id, new Rival(s)); // forget where everyone was last time
      this.#emit('state', { was });
    }
  }
  #cars(data) { const latest = this.now() + 5000; for (const n of unpack(data)) if (n.time < latest) this.rivals.get(n.id)?.hear(n); }
  #sync() {
    if (this.state && !this.#down) lastRoom.set({ room: this.#asked.room, key: this.#asked.key }); // still here
    // Without Wi-Fi a browser can take a minute to notice that the line is dead. Do not wait for it.
    if (this.ws.readyState < 2 && performance.now() - this.#heard > 7000) { const old = this.ws; this.#down ||= performance.now(); this.#emit('line', { up: false }); this.#open(); old.close(); return; }
    if (this.ws.readyState === 1) this.ws.send(JSON.stringify({ t: 'time', c: performance.now() }));
  }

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
    seat.set(null); lastRoom.set(null);
    this.#closed = true;
    clearInterval(this.clock);
    this.ws.close();
  }
}
