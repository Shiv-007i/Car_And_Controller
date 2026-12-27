// The phone's side of the kit: joining, tilt, shake, buttons, reconnecting. Knows nothing about cars.
import { Direct } from './direct.js';
import { lineTo } from './where.js';
import { OneEuro, ShakeDetector, bankDegrees, shapeSteer } from './motion.js';

const KEY = 'tilt-seat-secret';
const FROM_GAME = new Set(['ping', 'buzz', 'tell', 'out']); // all a game may say on the direct line
const RETRIES = 25; // times a phone that was playing asks for its game again, three seconds apart
const store = { // private tabs can refuse storage; the seat then simply is not remembered
  get() { try { return localStorage.getItem(KEY); } catch { return null; } },
  set(v) { try { localStorage.setItem(KEY, v); } catch { /* not remembered */ } },
};

export class PhonePad extends EventTarget {
  x = 0; buttons = 0; shakes = 0; seat = null; room = ''; tiltWorks = false; useTouch = false;
  useShake = true; // set to false in games where quick tilting is normal: a fast turn and a shake look alike
  #n = 0; #center = 0; #bank = 0; #lastSend = 0; #started = false; #retries = 0; #lost = false; #direct = null; #heard = 0; #directHeard = 0; // the last word from the game, and the last on the direct line
  #filter = new OneEuro(); #shake = new ShakeDetector();

  /** Call from a tap: fullscreen, wake lock and vibration all need one. room: the code on the game's screen. take: also when another phone has the seat. */
  async start(room = '', take = false) {
    Object.assign(this, { room, take });
    if (this.#started) { this.#goodbye(); this.seat = null; this.buttons = this.#retries = 0; const line = this.#direct; this.#direct = null; line?.close(); return this.#open(); } // trying another code
    this.#started = true;
    // iPhones ask the player first, and only listen during the tap itself.
    const asked = [globalThis.DeviceOrientationEvent, this.useShake && globalThis.DeviceMotionEvent].map((e) => e && e.requestPermission?.().catch(() => {}));
    this.#open(); // before asking for fullscreen: some browsers never answer that
    setInterval(() => this.#check(), 500);
    setInterval(() => this.#send(), 16); // keeps held buttons alive even if the sensor pauses
    // Not waited for: some browsers never answer. Turning the page needs the full screen first.
    this.#fill();
    // A trip to the phone's own home screen ends full screen, and only a tap may ask for it again. So every tap does, until it is back.
    for (const tap of ['pointerup', 'touchend']) addEventListener(tap, () => { if (this.#lost) return; if (!document.fullscreenElement) this.#fill(); if (!this.tiltWorks) globalThis.DeviceOrientationEvent?.requestPermission?.().catch(() => {}); }, { passive: true });
    this.#stayAwake();
    await Promise.all(asked);
    addEventListener('deviceorientation', (e) => this.#onTilt(e));
    if (this.useShake) addEventListener('devicemotion', (e) => this.#onMotion(e));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') { this.#stayAwake(); if (this.ws?.readyState > 1 && !this.#lost) this.#open(); }
      else { this.buttons = 0; this.#send(true); }
    });
    screen.orientation?.addEventListener('change', () => this.useLevel());
  }

  // Straight ahead is a level phone. Never learn it from the first reading: people tap Start while still
  // holding the phone upright, and that angle would become "straight" for the whole game.
  useLevel() { this.#center = 0; this.#filter.reset(); }
  /** Only for a button the player presses on purpose: the way they hold it now is straight. */
  centerHere() { this.#center = this.#bank; this.#filter.reset(); }

  #goodbye() { if (this.seat === null) return; const bye = { t: 'bye' }; if (this.#direct?.open) this.#direct.send(bye); if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(bye)); }
  /** Give the seat up, for good or for the next player. */
  leave(why = 'left') {
    if (why === 'left') this.#goodbye();
    this.seat = null; this.buttons = 0; this.#lost = true; this.#retries = 0;
    const { ws } = this, line = this.#direct;
    this.ws = this.#direct = null;
    setTimeout(() => { line?.close(); ws?.close(); }, 200); // the goodbye goes first
    this.#emit('out', { why });
  }

  press(bit, down) {
    const next = down ? this.buttons | bit : this.buttons & ~bit;
    if (next === this.buttons) return;
    this.buttons = next;
    this.#send(true);
  }

  steerByTouch(x) { this.x = x; this.#send(true); }

  #onTilt(e) {
    if (e.beta === null || e.gamma === null) return;
    if (!this.tiltWorks) { this.tiltWorks = true; this.#emit('tilt'); }
    this.#bank = bankDegrees(e.beta, e.gamma, screen.orientation?.angle ?? 90);
    const now = performance.now();
    if (this.useTouch || (this.useShake && this.#shake.isRough(now))) return;
    this.x = shapeSteer(this.#filter.next(this.#bank - this.#center, now));
    this.#send();
  }

  #onMotion(e) {
    const a = e.acceleration;
    if (!a || a.x === null) return;
    if (this.#shake.next(a.x, a.y, a.z, performance.now())) {
      this.shakes++;
      this.#emit('shake');
      this.#send(true);
    }
  }

  async #fill() { try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { /* still playable */ } try { await screen.orientation.lock('landscape'); } catch { /* the page asks them to turn it */ } }
  async #stayAwake() { try { this.lock = await navigator.wakeLock.request('screen'); } catch { /* low battery */ } }
  #emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  #gone(replaced = false) { this.seat = null; this.#emit('lost', { replaced }); }

  #open() {
    this.#lost = false;
    const old = this.ws;
    const ws = this.ws = new WebSocket(lineTo(this.room, '/ws'));
    ws.onopen = () => ws.send(JSON.stringify({ t: 'phone', secret: store.get(), room: this.room, direct: !!this.#direct?.open, ...(this.take && { take: true }) }));
    ws.onmessage = (e) => { if (ws === this.ws) this.#read(JSON.parse(e.data)); };
    ws.onclose = (e) => {
      if (ws !== this.ws) return;
      const replaced = e.code === 4001;
      if (replaced) { this.#lost = true; this.#direct?.close(); }
      if (!this.#direct?.open) this.#gone(replaced); // on a direct line the game goes on without the server
      if (!replaced && !this.#lost) setTimeout(() => { if (ws === this.ws) this.#open(); }, 1000);
    };
    old?.close(); // a second attempt never leaves the first one hanging
  }

  /** The game asks twice a second. When it falls silent the line is dead, whatever the browser says: first leave the direct line, then dial again. */
  #check() {
    if (this.seat === null || document.visibilityState !== 'visible') return;
    const silent = performance.now() - this.#heard;
    if (this.#direct?.open && performance.now() - this.#directHeard > 2500) this.#direct.close(); // the server's line may be fine while this one is dead
    if (silent > 5000) { this.#heard = performance.now(); this.#emit('lost', { replaced: false }); this.#open(); }
  }

  #read(msg, direct = false) {
    if (!msg || typeof msg.t !== 'string' || (direct && !FROM_GAME.has(msg.t))) return;
    this.#heard = performance.now();
    if (direct) this.#directHeard = this.#heard;
    if (msg.t === 'ping') this.#out({ t: 'pong', id: msg.id });
    else if (msg.t === 'rtc') this.#meet(msg.d);
    else if (msg.t === 'buzz') navigator.vibrate?.([msg.p].flat().slice(0, 10).map((ms) => Math.min(400, Number(ms) || 0)));
    else if (msg.t === 'tell') this.#emit('tell', msg.data);
    else if (msg.t === 'seat') {
      this.take = false; // only the first time: a phone that lost its line must not push out whoever came after it
      store.set(msg.secret);
      this.seat = msg.seat;
      this.room = msg.room;
      this.#retries = RETRIES;
      this.#emit('seat', msg);
    } else if (msg.t === 'out') { if (this.seat !== null) this.leave(msg.why === 'taken' ? 'taken' : 'freed'); } else if (msg.t === 'full') { this.seat = null; this.#lost = true; this.#direct?.close(); this.#emit('full'); } else if (msg.t === 'noroom') {
      // The game may only be reloading, so a phone that was playing keeps asking for a while.
      const playing = this.#direct?.open; // the server restarted and the game is not back yet: play on
      if (!playing) this.seat = null;
      if (playing || this.#retries-- > 0) { if (!playing) this.#gone(); const { ws } = this; setTimeout(() => { if (!this.#lost && ws === this.ws) this.#open(); }, 3000); }
      else { this.#lost = true; this.#retries = 0; this.#emit('noroom'); }
    } else this.#emit(msg.t, msg);
  }

  #meet(d) {
    if (!d || !Direct.possible) return;
    if (d.sdp?.type === 'offer') {
      this.#direct?.close();
      const link = this.#direct = new Direct({
        id: d.id, offers: false,
        signal: (back) => { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ t: 'rtc', d: back })); },
        message: (msg) => this.#read(msg, true),
        change: (open) => { if (open) this.#directHeard = performance.now(); if (!open && link === this.#direct && this.ws?.readyState !== 1) this.#gone(); },
      });
    }
    if (d.id === this.#direct?.id) this.#direct.hear(d);
  }

  #out(msg) { if (this.#direct?.open) this.#direct.send(msg); else if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(msg)); }

  // The whole state every time, so a lost or skipped message fixes itself with the next one.
  #send(now = false) {
    const t = performance.now();
    if (!this.#started || this.seat === null) return;
    if (!now && t - this.#lastSend < 14) return;
    if ((this.#direct?.open ? this.#direct.waiting : this.ws.bufferedAmount) > 400) return; // Wi-Fi is behind: old steering is worthless, skip it
    this.#lastSend = t;
    this.#out({ t: 'in', n: ++this.#n, x: +this.x.toFixed(3), b: this.buttons, k: this.shakes });
  }
}
