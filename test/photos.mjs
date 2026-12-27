// Dev only: takes the pictures of the tracks from the real race page: a few cars heading for something fun, the words hidden.
// Needs `npm run dev`, Chrome and ffmpeg.   node test/photos.mjs track:what ...   what: box, pins, roller, walker, mallet, puddle, or a share of the lap
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

/** Puts four cars on the road before it, already moving. */
const PLACE = (what) => `const {field:f,engine:e}=game, t=e.world.track, h=f.things, sup=/^s(\\d)@(.*)/.exec('${what}'), i=sup?h.surprise.at[sup[1]].i:${Number(what) || 0}?Math.round(${Number(what) || 0}*t.count):'${what}'==='box'?h.boxes[0].i:'${what}'==='pins'?h.pins[0].i:h.hazards.find(x=>x.kind==='${what}').i;
  document.head.append(Object.assign(document.createElement('style'),{textContent:'#hud,#tags{display:none!important}'}));
  const put=(r,back,lane,v)=>{const q=t.get(i-back); r.body.reset({x:q.x+q.tz*lane,z:q.z-q.tx*lane,y:t.surface(q,lane),heading:q.heading},0.05); Object.assign(r.race,{mark:i-back,phase:'racing'}); r.body.vx=q.tx*v; r.body.vz=q.tz*v; r.safeUntil=0;};
  const others=f.racers.filter(r=>r!==f.me); put(f.me,30,-2.2,46); put(others[0],25,3,46); put(others[1],20,-3.8,46); put(others[2],33,4.6,46); others.slice(3).forEach((r,k)=>put(r,-20-k*8,k*3-2,46)); e.chase.reset(); if(sup){ const u=h.surprise; f.time=9+u.at[sup[1]].late+u.every*2+Number(sup[2])-0.42; }
  dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));`;
const [first, ...rest] = process.argv.slice(2), port = 9700 + (process.pid % 200), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'photos-')), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--force_high_performance_gpu', '--disable-background-timer-throttling', 'about:blank'], { stdio: 'ignore' });
try {
  let tab; for (let i = 0; !tab && i < 60; i++) { await wait(200); tab = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json()).catch(() => null); }
  const ws = new WebSocket(tab.webSocketDebuggerUrl), waits = new Map(); let n = 0;
  await new Promise((r) => ws.on('open', r)); ws.on('message', (d) => { const m = JSON.parse(d); waits.get(m.id)?.(m.result); });
  const say = (method, params = {}) => new Promise((r) => { waits.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); }), run = async (code) => (await say('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true })).result?.value;
  const until = async (code) => { for (let i = 0; i < 700; i++) { if (await run(`return !!(${code})`).catch(() => false)) return; await wait(100); } throw new Error(`never: ${code}`); };
  await say('Emulation.setDeviceMetricsOverride', { width: 960, height: 600, deviceScaleFactor: 1.5, mobile: false });
  for (const job of [first, ...rest]) {
    const [track, what] = job.split(':');
    await say('Page.navigate', { url: `http://localhost:3210/race?track=${track}&graphics=${process.env.GRAPHICS ?? 3}` });
    await until(`window.game?.race?.phase === 'racing' && document.body.dataset.screen === 'race' && game.engine.world.map.id === '${track}'`);
    await wait(1500); await run(PLACE(what)); await wait(420);
    const png = path.join(dir, `${track}.png`); fs.writeFileSync(png, Buffer.from((await say('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-vf', 'scale=960:-1:flags=lanczos', '-q:v', '4', process.env.OUT ? `${process.env.OUT}/${track}-${process.env.GRAPHICS ?? 3}-${what.replace('@', '-')}.jpg` : `public/maps/${track}.jpg`], { stdio: 'inherit' }); console.log(track, 'done');
  }
} finally { chrome.kill(); }
