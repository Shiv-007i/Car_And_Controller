// A pretend phone, for checking the game without one: node test/fake-phone.mjs https://192.168.x.x:8443 CODE
// It always talks through the server, like a phone whose direct link is blocked.
import WebSocket from 'ws';
const base = new URL(process.argv[2] ?? 'https://localhost:8443');
const phone = { secret: null, x: 0, b: 0, k: 0, n: 0, buzzes: 0 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const connect = () => new Promise((ok, no) => {
  // The certificate is home-made, exactly what a phone is asked to accept.
  const ws = phone.ws = new WebSocket(`${base.protocol === 'http:' ? 'ws' : 'wss'}://${base.host}/ws`, { origin: base.origin, rejectUnauthorized: false });
  ws.on('open', () => ws.send(JSON.stringify({ t: 'phone', secret: phone.secret, room: process.argv[3] })));
  ws.on('error', no);
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.t === 'ping') ws.send(JSON.stringify({ t: 'pong', id: m.id }));
    if (m.t === 'buzz') phone.buzzes++;
    if (m.t === 'tell') phone.told = m.data;
    if (m.t === 'full') no(new Error('no free seat'));
    if (m.t === 'noroom') no(new Error('no game with that code'));
    if (m.t === 'seat') { phone.secret = m.secret; phone.n = 0; ok(m.seat); }
  });
});
const send = setInterval(() => { if (phone.ws?.readyState === 1 && !phone.quiet) phone.ws.send(JSON.stringify({ t: 'in', n: ++phone.n, x: phone.x, b: phone.b, k: phone.k })); }, 16);
const say = (text) => console.log(`${(performance.now() / 1000).toFixed(1)}s  ${text}`);

say(`seat ${await connect()}`);
await wait(600);
phone.b = 16; await wait(150); phone.b = 0; await wait(250); say(`next car: ${phone.told?.car}`);
phone.b = 1; say('start'); await wait(200); say(`phase ${phone.told?.phase}`);
await wait(3000); say(`phase ${phone.told?.phase}, gas`); await wait(900);
phone.x = -0.7; say('steer left'); await wait(300);
phone.b = 3; say('brake tapped with the gas down'); await wait(180); phone.b = 1; await wait(750); say(`drift points ${phone.told?.drift}`);
phone.b = 1; phone.x = 0; phone.k++; await wait(500); say(`shaken, which must do nothing: nitro ${phone.told?.nitro}`);
phone.b = 33; await wait(500); say(`Nitro: ${phone.told?.nitro}`); phone.b = 1;
phone.quiet = true; say('gone quiet with the gas held'); await wait(1600);
phone.ws.close(); await wait(400);
say(`back in seat ${await connect()}`); phone.quiet = false; phone.b = 0; await wait(700);
say(`felt ${phone.buzzes} buzzes, last news ${JSON.stringify(phone.told)}`);
clearInterval(send); phone.ws.close();
