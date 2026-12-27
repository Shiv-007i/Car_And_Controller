// The game's side of the phone kit. Games only hear: joined, left, and the current input of a seat.
import { Direct } from './direct.js';
import { lineTo } from './where.js';

export const BUTTON = { A: 1, B: 2, C: 4, D: 8, E: 16, F: 32, G: 64 }; // right thumb, left thumb, then small ones

const QUIET_MS = 3000; // a phone silent for so long has a problem its player should know about
const FROM_PHONE = new Set(['in', 'pong', 'bye']); // all a phone may say on the direct line; the rest is the server's to say
const SILENT_MS = 250; // no news for this long means let go of everything
const KEY = 'tilt-room';

export class PhoneHost extends EventTarget {
  room = null; connected = false; seats = new Map();
  #links = 0; #failed = 0;

  constructor({ players = 1 } = {}) {
    super();
    this.players = players;
    try { this.saved = JSON.parse(sessionStorage.getItem(KEY)) ?? {}; } catch { this.saved = {}; } // a reload keeps its code
    this.#open();
    setInterval(() => this.#ping(), 500);
    setInterval(() => this.#send({ t: 'alive' }), 30_000); // free hosting falls asleep when nobody talks to it
  }

  #open() {
    const ws = this.ws = new WebSocket(lineTo(this.saved.room, '/ws'));
    ws.onopen = () => { this.connected = true; this.#failed = 0; this.#send({ t: 'host', players: this.players, ...this.saved }); };
    ws.onmessage = (e) => this.#read(JSON.parse(e.data));
    ws.onclose = (e) => {
      this.connected = false;
      // Phones on a direct line do not need the server any more.
      for (const [seat, s] of [...this.seats]) if (!s.direct?.open || e.code === 4002) this.#leave(seat);
      if (e.code === 4002) this.#emit('replaced');
      else { if (++this.#failed > 8 && !this.seats.size) this.saved = {}; setTimeout(() => this.#open(), 1500); } // that server is gone for good: any other will do
    };
  }

  #send(msg) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(msg)); }
  #sendTo(seat, msg) { const d = this.seats.get(seat)?.direct; if (d?.open) d.send(msg); else this.#send({ ...msg, to: seat }); }
  #emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  #leave(seat, bye = false) { const s = this.seats.get(seat); if (this.seats.delete(seat)) { s.direct?.close(); this.#emit('leave', { seat, bye }); } }

  #link(seat, s) {
    if (!Direct.possible) return;
    const id = ++this.#links;
    s.direct = new Direct({
      id, offers: true,
      signal: (d) => this.#send({ t: 'rtc', to: seat, d }),
      message: (msg) => { if (!FROM_PHONE.has(msg?.t)) return; s.tries = 0; this.#read({ ...msg, seat }); }, // only a line that really carries something deserves new tries
      change: (open) => {
        s.rtts.length = 0;
        s.sent.clear();
        if (open || this.seats.get(seat) !== s || s.direct?.id !== id) return;
        if (s.gone) this.#leave(seat); // the server had already lost this phone, now the line is dead too
        else if (++s.tries < 4) setTimeout(() => { if (this.seats.get(seat) === s) this.#link(seat, s); }, 4000);
      },
    });
  }

  #read(msg) {
    if (msg.t === 'room') {
      this.room = msg.room;
      this.saved = { room: msg.room, key: msg.key };
      try { sessionStorage.setItem(KEY, JSON.stringify(this.saved)); } catch { /* a reload gets a new code */ }
      this.#emit('room', { room: msg.room });
    } else if (msg.t === 'busy') this.#emit('busy');
    else if (msg.t === 'join') {
      const known = this.seats.get(msg.seat);
      if (msg.direct && known?.direct?.open) { known.gone = false; return; } // never really left
      const s = { n: -1, x: 0, buttons: 0, shakes: null, at: -1e9, rtts: [], sent: new Map(), rate: 0, count: 0, tries: 0, gone: false, since: performance.now(), quiet: false };
      this.seats.set(msg.seat, s);
      known?.direct?.close(); // after the new one took its place, or its end would look like a phone leaving
      this.#link(msg.seat, s);
      this.#emit('join', { seat: msg.seat, back: msg.back });
    }
    const s = this.seats.get(msg.seat);
    if (!s) return;
    if (msg.t === 'bye') this.#leave(msg.seat, true); // said on the direct line
    else if (msg.t === 'gone') { if (msg.bye) this.#leave(msg.seat, true); else if (s.direct?.open) s.gone = true; else this.#leave(msg.seat); }
    else if (msg.t === 'rtc') { if (msg.d?.id === s.direct?.id) s.direct?.hear(msg.d); }
    else if (msg.t === 'in' && msg.n > s.n) {
      const shaken = s.shakes !== null && msg.k > s.shakes;
      Object.assign(s, { n: msg.n, x: Math.max(-1, Math.min(1, +msg.x || 0)), buttons: msg.b | 0, shakes: msg.k | 0, at: performance.now() });
      s.count++;
      if (shaken) this.#emit('shake', { seat: msg.seat });
    } else if (msg.t === 'pong' && s.sent.has(msg.id)) {
      s.rtts.push(performance.now() - s.sent.get(msg.id));
      s.sent.delete(msg.id);
      if (s.rtts.length > 40) s.rtts.shift();
    }
  }

  // Each seat is timed on its own, so one slow phone cannot hide behind a fast one.
  #ping() {
    const now = performance.now();
    for (const [seat, s] of this.seats) {
      const silent = now - Math.max(s.at, s.since);
      if (silent > 1500 && s.direct?.open) s.direct.close(); // a line can look open and be dead: talk through the server, and build a new one
      if (!this.seats.has(seat)) continue;
      if (silent > QUIET_MS !== s.quiet) { s.quiet = !s.quiet; this.#emit(s.quiet ? 'quiet' : 'back', { seat }); }
      s.rate = s.count * 2;
      s.count = 0;
      const id = Math.random().toString(36).slice(2, 8);
      s.sent.set(id, now);
      if (s.sent.size > 10) s.sent.delete(s.sent.keys().next().value);
      this.#sendTo(seat, { t: 'ping', id });
    }
  }

  /** { x: -1..1, buttons } for a seat, or null. Buttons release by themselves when the phone goes quiet. */
  input(seat) {
    const s = this.seats.get(seat);
    if (!s) return null;
    const live = performance.now() - s.at < SILENT_MS;
    return { x: live ? s.x : 0, buttons: live ? s.buttons : 0, live };
  }

  /** direct: true when the phone talks straight to this page, false when it goes through the server. */
  stats(seat) {
    const s = this.seats.get(seat);
    if (!s) return null;
    const sorted = [...s.rtts].sort((a, b) => a - b);
    return { rate: s.rate, rtt: sorted[sorted.length >> 1] ?? null, worst: sorted.at(-1) ?? null, direct: !!s.direct?.open };
  }

  buzz(seat, pattern) { this.#sendTo(seat, { t: 'buzz', p: pattern }); }
  /** Send the phone in a seat away, so another one can take its place. */
  free(seat) { const s = this.seats.get(seat); if (!s) return; this.#sendTo(seat, { t: 'out', why: 'freed' }); this.#send({ t: 'free', seat }); setTimeout(() => { if (this.seats.get(seat) === s) this.#leave(seat, true); }, 60); } // a moment for the news to get out on the direct line
  /** Anything the phone page wants to show. The kit passes it along unread. Repeat it: a note can get lost. */
  tell(seat, data) { this.#sendTo(seat, { t: 'tell', data }); }
}
