// Dev only: films the home page's background. Needs `npm run dev`, Chrome and ffmpeg.
// node test/make-film.mjs shot <name> <width> <folder> <port>   draws one shot, picture by picture, into <folder>/<name>.mkv
// node test/make-film.mjs cut <folder> <name> <name> ...        joins the shots into the films the page uses
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import WebSocket from 'ws';

// A photograph and a film mix their colours differently. Say so, or the browser shows them a little wrong.
const COLOUR = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709'];
const [, , what, ...rest] = process.argv, ff = (args) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] }); if (r.status) throw new Error('ffmpeg failed'); };
if (what === 'shot') {
  const [name, width, folder, port] = rest, chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const out = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=limited', ...COLOUR, '-c:v', 'libx264', '-preset', 'ultrafast', '-threads', '3', '-crf', '6', '-pix_fmt', 'yuv444p10le', path.join(folder, `${name}.mkv`)], { stdio: ['pipe', 'inherit', 'inherit'] });
  const post = http.createServer((q, r) => { r.setHeader('Access-Control-Allow-Origin', '*'); q.pipe(out.stdin, { end: false }); q.on('end', () => r.end()); }).listen(+port + 1000, '127.0.0.1');
  const browser = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${path.join(folder, `chrome-${port}`)}`, '--no-first-run', '--force_high_performance_gpu', '--disable-background-timer-throttling', 'about:blank'], { stdio: 'ignore' }), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    let tab; for (let i = 0; !tab && i < 60; i++) { await wait(200); tab = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json()).catch(() => null); }
    const ws = new WebSocket(tab.webSocketDebuggerUrl), waits = new Map(); let n = 0;
    await new Promise((r) => ws.on('open', r)); ws.on('message', (d) => { const m = JSON.parse(d); waits.get(m.id)?.(m.result); });
    const say = (method, params) => new Promise((r) => { waits.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); }), run = async (code) => { const r = await say('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
    await say('Page.navigate', { url: `http://localhost:3210/test/film.html?shot=${name}&w=${width}${process.env.FRAMES ? `&frames=${process.env.FRAMES}` : ""}` });
    for (let i = 0; !(await run('return window.ready').catch(() => false)); i++) { if (i > 150) throw new Error('the page never got ready'); await wait(300); }
    const frames = await run('return frames'), t = Date.now();
    for (let i = 0; i < frames; i++) await run(`await draw(${i}, 8); return send('http://127.0.0.1:${+port + 1000}/')`);
    console.log(`${name}: ${frames} pictures in ${((Date.now() - t) / 1000).toFixed(0)} s`);
  } finally { out.stdin.end(); await new Promise((r) => out.on('close', r)); browser.kill(); post.close(); }
} else if (what === 'cut') {
  const [folder, ...names] = rest, FADE = 0.4, list = names.map((n) => path.join(folder, `${n}.mkv`));
  const long = (f) => +spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).stdout;
  // Shots melt into each other, and the last one into the first, so the loop has no seam.
  const parts = [...list, list[0]], graph = parts.map((_, i) => `[${i}:v]${i === parts.length - 1 ? `trim=0:${FADE},` : i === 0 ? `trim=${FADE},` : ''}setpts=PTS-STARTPTS,settb=1/60,fps=60[v${i}]`); let last = 'v0', at = long(list[0]) - FADE;
  for (let i = 1; i < parts.length; i++) { graph.push(`[${last}][v${i}]xfade=transition=fade:duration=${FADE}:offset=${(at - FADE).toFixed(3)}[x${i}]`); last = `x${i}`; at += (i === parts.length - 1 ? FADE : long(list[i])) - FADE; }
  const all = path.join(folder, 'film.mkv');
  ff([...parts.flatMap((f) => ['-i', f]), '-filter_complex', graph.join(';'), '-map', `[${last}]`, ...COLOUR, '-c:v', 'libx264', '-preset', 'ultrafast', '-threads', '4', '-crf', '6', '-pix_fmt', 'yuv444p10le', all]);
  // A sharp one for those who can see and play it, a light one for everyone else, and a still to show first. Small on purpose: with many visitors the film is most of the traffic.
  ff(['-i', all, '-c:v', 'libsvtav1', '-preset', '5', '-crf', process.env.CRF ?? '46', '-svtav1-params', 'tune=0', '-g', '300', ...COLOUR, '-pix_fmt', 'yuv420p10le', 'src/film-sharp.webm']);
  ff(['-i', all, '-vf', 'scale=1366:-2:flags=lanczos,fps=30', '-c:v', 'libx264', '-preset', 'slow', '-crf', '29', ...COLOUR, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'src/film.mp4']);
  ff(['-i', all, '-frames:v', '1', '-vf', 'scale=2560:-2:flags=lanczos', '-quality', '82', 'public/film.webp']);
  for (const f of [all, 'src/film-sharp.webm', 'src/film.mp4', 'public/film.webp']) console.log(f, (fs.statSync(f).size / 1048576).toFixed(1), 'MB');
  console.log(long(all).toFixed(1), 's');
}
