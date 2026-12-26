// Dev only: one picture of every turn of a map, as a driver sees it, on one sheet. Needs `npm run dev`, Chrome and ffmpeg. node test/turn-photos.mjs popup out.jpg
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

const [, , map, out] = process.argv, port = 9400 + (process.pid % 200), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'turns-')), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--force_high_performance_gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
try {
  let tab; for (let i = 0; !tab && i < 60; i++) { await wait(200); tab = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json()).catch(() => null); }
  const ws = new WebSocket(tab.webSocketDebuggerUrl), waits = new Map(); let n = 0; await new Promise((r) => ws.on('open', r)); ws.on('message', (d) => { const m = JSON.parse(d); waits.get(m.id)?.(m.result); });
  const say = (method, params = {}) => new Promise((r) => { waits.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); }), run = async (code) => (await say('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true })).result?.value;
  await say('Emulation.setDeviceMetricsOverride', { width: 640, height: 360, deviceScaleFactor: 1, mobile: false }); await say('Page.navigate', { url: `http://localhost:3210/race?track=${map}&graphics=2` });
  for (let i = 0; !(await run("return window.game?.race?.phase === 'racing'").catch(() => false)); i++) { if (i > 400) throw new Error('the race never began'); await wait(100); }
  const { turns } = await import('./turns.mjs'), { MAPS } = await import('../src/maps/index.js'), list = turns(MAPS[map].track());
  await run("document.body.append(Object.assign(document.createElement('b'),{id:'no',style:'position:fixed;left:8px;top:4px;font:700 30px sans-serif;color:#fff;text-shadow:0 0 6px #000,0 0 6px #000;z-index:99'})); for (const id of ['hud','tags']) document.getElementById(id).style.display='none'; game.engine.renderer.setAnimationLoop(null)");
  for (const [k, t] of list.entries()) {
    await run(`const e=game.engine,t=e.world.track,c=e.camera,a=t.get(${t.from - 8}),b=t.get(${Math.round(t.from * 0.45 + t.to * 0.55)}); c.clearViewOffset(); c.fov=66; c.updateProjectionMatrix(); c.position.set(a.x,t.surface(a)+8,a.z); c.lookAt(b.x,t.surface(b)+1,b.z); c.updateMatrixWorld(); e.lens.focus.value=60; e.lens.depth.value=900; e.lens.rush.value=0; for(let i=0;i<3;i++){e.renderer._nodes.nodeFrame.update(); e.draw(performance.now(),(a.x+b.x)/2,(a.z+b.z)/2,[]);} document.getElementById('no').textContent='${k + 1}  ${Math.round(t.from / MAPS[map].track().count * 100)}%'; await new Promise(r=>setTimeout(r,120))`);
    fs.writeFileSync(path.join(dir, `${String(k).padStart(2, '0')}.png`), Buffer.from((await say('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  }
  const cols = 5; spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(dir, '%02d.png'), '-vf', `scale=400:-1,tile=${cols}x${Math.ceil(list.length / cols)}`, '-frames:v', '1', out], { stdio: 'inherit' }); console.log(map, list.length, 'turns');
} finally { chrome.kill(); }
