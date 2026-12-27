// Joins phones to game screens. Every game gets a room with a short code, so many can play at once.
// Knows about rooms, seats and messages, nothing about cars.
import { createCipheriv, createDecipheriv, randomBytes, randomInt, scryptSync } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { LETTERS } from './where.js';

const RECLAIM_MS = 120_000; // how long a lost phone's seat, or a lost game's room, is kept for it
const CODE = /^[A-HJKMNP-Z2-9]{5}([A-HJKMNP-Z2-9]{2})?$/, SECRET = /^[0-9a-f]{32}$/;
const RELAYED = new Set(['in', 'pong', 'rtc']); // all a phone may say to its game
const TOLD = new Set(['ping', 'buzz', 'tell', 'rtc', 'out']); // and a game to its phones

/**
 * Who is calling. Online every visitor comes in through the hosting company, which writes their address in cf-connecting-ip (Render
 * sits behind Cloudflare). The older x-forwarded-for may start with anything a visitor made up, so it only serves where the other is missing.
 */
export const addressOf = (req, online) => (online && (req.headers['cf-connecting-ip'] ?? req.headers['x-forwarded-for']?.split(',')[0])?.trim()) || req.socket.remoteAddress;

/** online: strangers share this server, so a phone must always bring a code. */
export function createHub({ online = false, maxRooms = 1500, maxPerAddress = 800, maxWrongCodes = 600, /* a whole college shares one address */ helloMs = 30_000, sites = new Set(), letters = '', secretKey = randomBytes(32).toString('hex') } = {}) {
  const key = scryptSync(secretKey, 'tickets', 32);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8192 });
  /** A guest's way to a laptop that has no phone yet: leads there, but shows no code and can never push another phone out. Every server with the same key can read it. */
  const ticket = (code) => { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv), body = Buffer.concat([c.update(code), c.final()]); return `${code.slice(0, code.length - 5)}T${Buffer.concat([iv, c.getAuthTag(), body]).toString('hex').toUpperCase()}`; };
  const opened = (t) => { try { const b = Buffer.from(/^(?:..)?T([0-9A-F]{60,72})$/.exec(t)[1], 'hex'), d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12), { authTagLength: 16 }); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString(); } catch { return null; } };
  const drop = (room) => rooms.delete(room.code);
  const rooms = new Map(); // code -> { code, key, host, max, seats, lostAt }
  const addresses = new Map(); // address -> { open, wrong }
  const send = (ws, msg) => { if (ws?.readyState === 1) ws.send(JSON.stringify(msg)); };
  const secret = () => randomBytes(16).toString('hex');

  function newCode() {
    for (;;) { const code = letters + Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); if (!rooms.has(code)) return code; }
  }

  function setHost(ws, msg) {
    const known = typeof msg.room === 'string' && typeof msg.key === 'string' && CODE.test(msg.room) && SECRET.test(msg.key), old = known ? rooms.get(msg.room) : undefined;
    let room = old?.key === msg.key ? old : undefined;
    if (!room) {
      if (rooms.size >= maxRooms || [...rooms.values()].filter((r) => r.by === ws.address).length >= Math.max(1, maxRooms / 2)) return send(ws, { t: 'busy' }); // one visitor may not take all rooms
      // After a server restart a game asks for its old code back, so the phones find it again.
      room = { code: known && !old ? msg.room : newCode(), key: known && !old ? msg.key : secret(), host: null, max: 1, seats: [], lostAt: 0, by: ws.address };
      rooms.set(room.code, room);
    }
    if (room.host && room.host !== ws) { room.host.room = undefined; room.host.close(4002, 'another screen took over'); }
    room.host = ws;
    room.max = Math.min(4, Math.max(1, Number.isInteger(msg.players) ? msg.players : 1));
    ws.room = room;
    ws.isHost = true;
    send(ws, { t: 'room', room: room.code, key: room.key });
    room.seats.forEach((s, seat) => {
      if (!s?.socket) return;
      if (seat < room.max) { send(ws, { t: 'join', seat, back: true, direct: false }); send(s.socket, { t: 'host', on: true }); }
      else { s.socket.seat = undefined; send(s.socket, { t: 'full' }); room.seats[seat] = null; }
    });
  }

  function takeSeat({ seats, max }, mine) {
    const own = seats.findIndex((s) => s && s.secret === mine);
    if (own >= 0 && own < max) return own;
    for (let i = 0; i < max; i++) if (!seats[i] || (!seats[i].socket && Date.now() - seats[i].lostAt > RECLAIM_MS)) return i;
    // Nobody is waiting on an empty seat more than someone standing here now.
    return seats.findIndex((s, i) => i < max && !s.socket);
  }

  /** The phone in this seat stops being the wheel, and the seat is free for anyone. why: what the phone hears, if it did not ask for this itself. */
  function free(room, seat, why) {
    const s = room.seats[seat];
    if (!s) return;
    room.seats[seat] = null;
    if (s.socket) { s.socket.seat = s.socket.room = undefined; if (why) send(s.socket, { t: 'out', why }); }
    send(room.host, { t: 'gone', seat, bye: true });
  }

  function seatPhone(ws, msg) {
    const guest = typeof msg.room === 'string' ? opened(msg.room) : null, code = guest ?? (typeof msg.room === 'string' ? msg.room.toUpperCase() : '');
    const room = rooms.get(code) ?? (!online && !code && rooms.size === 1 ? [...rooms.values()][0] : undefined);
    if (!room) {
      const from = addresses.get(ws.address);
      if ((ws.wrong = (ws.wrong ?? 0) + 1) > 8 || (from && ++from.wrong > maxWrongCodes)) return ws.close(4003, 'too many wrong codes');
      return send(ws, { t: 'noroom' });
    }
    const mine = typeof msg.secret === 'string' && SECRET.test(msg.secret) ? msg.secret : secret();
    let seat = takeSeat(room, mine);
    if (seat < 0) {
      if (msg.take !== true || guest) return send(ws, { t: 'full' });
      free(room, seat = 0, 'taken'); // shortcut: always the first seat, enough while every game here has one
    }
    const old = room.seats[seat], back = old?.secret === mine;
    if (back && old.socket && old.socket !== ws) { old.socket.seat = undefined; old.socket.close(4001, 'replaced'); }
    room.seats[seat] = { secret: mine, socket: ws, lostAt: 0 };
    Object.assign(ws, { seat, room });
    send(ws, { t: 'seat', seat, secret: mine, room: guest ? msg.room : room.code, host: room.host?.readyState === 1 });
    send(room.host, { t: 'join', seat, back, direct: msg.direct === true });
  }

  wss.on('connection', (ws, address) => {
    Object.assign(ws, { alive: true, address, said: 0 });
    setTimeout(() => { if (!ws.room) ws.terminate(); }, helloMs).unref(); // a line that never says what it wants only takes up room
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    ws.on('message', (raw) => {
      if (++ws.said > 300) return ws.terminate(); // counted per second; a phone needs about 65
      try { hear(ws, JSON.parse(raw)); } catch { /* not JSON, or made to trip us: never worth the other players' game */ }
    });
    function hear(ws, msg) {
      if (!msg || typeof msg !== 'object') return;
      if (ws.isHost) {
        // The game may talk to one of its own seats: ping, buzz, status, direct link.
        if (msg.t === 'free') { if (ws.room && Number.isInteger(msg.seat)) free(ws.room, msg.seat, 'freed'); } else if (Number.isInteger(msg.to) && TOLD.has(msg.t)) send(ws.room?.seats[msg.to]?.socket, msg);
      } else if (ws.seat !== undefined) { if (msg.t === 'bye') free(ws.room, ws.seat); else if (RELAYED.has(msg.t)) send(ws.room.host, { ...msg, seat: ws.seat }); }
      else if (msg.t === 'host') setHost(ws, msg);
      else if (msg.t === 'phone') seatPhone(ws, msg);
    }
    ws.on('close', () => {
      const from = addresses.get(address);
      if (from) from.open--;
      const { room } = ws;
      if (!room) return;
      if (ws === room.host) {
        if (!room.seats.some((s) => s?.socket)) return drop(room); // nobody waits here; the game asks for its code again when it is back
        Object.assign(room, { host: null, lostAt: Date.now() });
        room.seats.forEach((s) => send(s?.socket, { t: 'host', on: false }));
      } else if (ws.seat !== undefined && room.seats[ws.seat]?.socket === ws) {
        Object.assign(room.seats[ws.seat], { socket: null, lostAt: Date.now() });
        send(room.host, { t: 'gone', seat: ws.seat });
      }
    });
  });

  const second = setInterval(() => { for (const ws of wss.clients) ws.said = 0; }, 1000);
  // A phone that walks out of Wi-Fi never says goodbye, so ask. Clear out rooms nobody came back to.
  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      ws.ping();
    }
    for (const room of rooms.values()) {
      if (room.host || Date.now() - room.lostAt < RECLAIM_MS) continue;
      drop(room);
      room.seats.forEach((s) => { if (s?.socket) { s.socket.seat = s.socket.room = undefined; send(s.socket, { t: 'noroom' }); } });
    }
  }, 4000);
  const minute = setInterval(() => { for (const [a, n] of addresses) { n.wrong = 0; if (n.open <= 0) addresses.delete(a); } }, 60_000);
  for (const timer of [second, beat, minute]) timer.unref();

  return {
    rooms,
    /** For the page that lists the laptops of a room. */
    ticket,
    upgrade(req, socket, head) {
      // Only pages we served may connect, not any other website.
      let origin;
      try { origin = sites.has(req.headers.origin) ? req.headers.host : new URL(req.headers.origin).host; } catch { /* no origin: not a browser page */ }
      const address = addressOf(req, online);
      const from = addresses.get(address) ?? { open: 0, wrong: 0 };
      if (origin !== req.headers.host || from.open >= maxPerAddress) return socket.destroy();
      from.open++;
      addresses.set(address, from);
      wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, address));
    },
    close() { [second, beat, minute].forEach(clearInterval); wss.clients.forEach((c) => c.terminate()); wss.close(); },
  };
}
