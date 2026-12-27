// Attacks one server the way a nasty player would, and says whether an innocent room lived through it.
// node test/attack.mjs [http://localhost:3210]   Only for servers that are yours.
import WebSocket from 'ws';
const base = new URL(process.argv[2] ?? 'http://localhost:3210'), wsAt = base.origin.replace('http', 'ws'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const open = async (path, first) => { const ws = new WebSocket(wsAt + path, { origin: base.origin }); ws.heard = []; ws.on('message', (m, bin) => { if (!bin) ws.heard.push(JSON.parse(m)); }); ws.on('error', () => {}); ws.on('close', (c) => { ws.over = c; }); await new Promise((r) => { ws.on('open', r); ws.on('close', r); }); if (first && !ws.over) ws.send(JSON.stringify(first)); return ws; };
const until = async (check) => { for (let i = 0; i < 200; i++) { if (check()) return true; await wait(50); } return false; };
const say = (what, good) => { console.log(good ? 'safe  ' : 'BROKEN', what); if (!good) process.exitCode = 1; };

const owner = await open('/race', { t: 'enter', room: 'new', name: 'Owner' }); await until(() => owner.heard.some((m) => m.t === 'room'));
const code = owner.heard.find((m) => m.t === 'room').code, game = await open('/ws', { t: 'host', players: 1 }); await until(() => game.heard.length);
const alive = async () => { owner.heard.length = 0; if (owner.over) return false; owner.send('{"t":"time","c":1}'); return until(() => owner.heard.some((m) => m.t === 'time')); };
const trap = '{"toString":null,"valueOf":null}';

for (const m of [`{"t":"host","room":${trap},"key":${trap}}`, `{"t":"host","players":${trap}}`, `{"t":"phone","room":${trap}}`, `{"t":${trap}}`]) { const w = await open('/ws'); w.send(m); await wait(60); w.terminate(); }
for (const m of [`{"t":${trap}}`, `{"t":"wheel","how":${trap},"code":${trap}}`, `{"t":"name","name":${trap}}`, `{"t":"done","id":0,"time":${trap}}`]) { const w = await open('/race', { t: 'enter', room: code, name: 'Bad' }); await wait(60); w.send(m); await wait(60); w.terminate(); }
say('messages made to crash the server', await alive());

const thief = await open('/race', { t: 'enter', room: code, name: 'Thief' }); await until(() => thief.heard.some((m) => m.t === 'room')); const me = owner.heard.concat(thief.heard).find((m) => m.t === 'room' && m.leader !== undefined);
for (const m of [{ t: 'kick', id: me.leader }, { t: 'set', laps: 9, bots: 0 }, { t: 'go' }, { t: 'again' }]) thief.send(JSON.stringify(m)); await wait(500);
const now = thief.heard.filter((m) => m.t === 'room').at(-1); say('a guest who throws out the host, changes the race or starts it', await alive() && now.leader === me.leader && now.laps !== 9 && now.phase === 'lobby');

const flood = await open('/race'); for (let i = 0; i < 3000 && !flood.over; i++) flood.send('{"t":"time","c":1}'); await until(() => flood.over); say('a flood of messages: that line is closed', !!flood.over && await alive());
const big = await open('/ws'); big.send('x'.repeat(200_000)); await until(() => big.over); say('a huge message', !!big.over && await alive());
const crowd = await Promise.all(Array.from({ length: 80 }, () => open('/race', { t: 'enter', room: 'new', name: 'Crowd' }))); await wait(400); const guest = await open('/race', { t: 'enter', room: 'new', name: 'Guest' }); say('eighty rooms at once: the next guest still gets one', await until(() => guest.heard.some((m) => m.t === 'room')) && await alive()); for (const w of crowd) w.terminate();

const page = await fetch(base), h = (n) => page.headers.get(n) ?? ''; say('strict page rules', /frame-ancestors 'none'/.test(h('content-security-policy')) && h('x-frame-options') === 'DENY' && !!h('permissions-policy'));
const codes = await Promise.all(['/package.json', '/server/index.mjs', '/.git/config', '/.env', '/%2e%2e/package.json', '/test', '/%74est.html'].map(async (p) => (await fetch(base.origin + p)).status)); say(`private files ${codes}`, codes.every((c) => c >= 400));
say('other ways of asking', (await fetch(base, { method: 'POST', body: 'x' })).status >= 400);
const list = await (await fetch(`${base.origin}/api/room?code=${code}`)).text(); say('no real phone code in the list for guests', !list.includes(game.heard[0].room));
const foreign = new WebSocket(`${wsAt}/race`, { origin: 'https://evil.example' }); say('another website talking to the game', await new Promise((r) => { foreign.on('open', () => r(false)); foreign.on('error', () => r(true)); }));
say('the innocent room at the end', await alive()); for (const w of [owner, game, thief, guest]) w.terminate(); process.exit();
