// Dev only: draws all tracks from above into one picture and prints how long and how curvy they are.
// node test/track-sheet.mjs out.svg [map ...]
import fs from 'node:fs';
import { MAPS } from '../src/maps/index.js';
import { lap } from './lap.mjs';

const [out, ...only] = process.argv.slice(2), W = 900, tiles = [];
let y = 0;
for (const map of Object.values(MAPS).filter((m) => !only.length || only.includes(m.id))) {
  const track = map.track(), solids = map.solids(track), [hw, hd] = map.size ?? [170, 100], k = W / (hw * 2), H = hd * 2 * k;
  let corners = 0, last = 0;
  for (const p of track.at) { const t = Math.abs(p.bend) > 0.009 ? Math.sign(p.bend) : 0; if (t && t !== last) corners++; if (t || Math.abs(p.bend) < 0.004) last = t; }
  const { race } = lap(map, {}, 1, 1), time = race.times[0];
  console.log(`${map.id.padEnd(10)} ${track.length.toFixed(0).padStart(5)} long  ${String(corners).padStart(2)} corners  tightest ${(1 / Math.max(...track.at.map((p) => Math.abs(p.bend)))).toFixed(0)}  lap ${time?.toFixed(1)} s  ${(track.length / time).toFixed(0)} on average`);
  // Straight pieces, for ramps and boost pads: where they begin and how long they are.
  const straight = [];
  for (let i = 0; i < track.count; i++) { let n = 0; while (i + n < track.count && Math.abs(track.get(i + n).bend) < 0.0055) n++; if (n * track.gap > 70) straight.push(`${(i / track.count).toFixed(3)}+${(n * track.gap).toFixed(0)}${track.get(i).y > 1 ? '^' : ''}`); i += n; }
  const sharp = track.at.map((p, i) => [i, p]).filter(([, p]) => Math.abs(p.bend) > 1 / 26).map(([i, p]) => `${(i / track.count * 100).toFixed(0)}% ${(p.x / (map.scale ?? 1)).toFixed(0)},${(p.z / (map.scale ?? 1)).toFixed(0)} r${(1 / Math.abs(p.bend)).toFixed(0)}`);
  if (sharp.length) console.log('           sharp', sharp.filter((_, i) => i % 4 === 0).join('  '));
  console.log('           straights', straight.join('  '));
  const at = (p) => `${((p.x + hw) * k).toFixed(1)},${((p.z + hd) * k).toFixed(1)}`, s = track.at[0];
  const shapes = solids.list.map((b) => (b.tag === 'rail' ? '' : b.r ? `<circle cx="${(b.x + hw) * k}" cy="${(b.z + hd) * k}" r="${b.r * k}" fill="#c66a"/>` : `<rect x="${-b.hw * k}" y="${-b.hd * k}" width="${b.hw * 2 * k}" height="${b.hd * 2 * k}" fill="${b.tag ? '#69c6' : '#c66a'}" transform="translate(${(b.x + hw) * k} ${(b.z + hd) * k}) rotate(${-Math.atan2(b.sin, b.cos) * 57.3})"/>`)).join('');
  const marks = Array.from({ length: 20 }, (_, i) => { const p = track.get(i / 20 * track.count); return `<text x="${(p.x + hw) * k}" y="${(p.z + hd) * k + 4}" font-size="12" text-anchor="middle">${(i * 5)}${p.y > 1 ? `<tspan fill="#a00">↑${p.y.toFixed(0)}</tspan>` : ''}</text>`; }).join('');
  const pads = track.pads.map((i) => { const p = track.get(i); return `<circle cx="${(p.x + hw) * k}" cy="${(p.z + hd) * k}" r="6" fill="#0a8"/>`; }).join('');
  tiles.push(`<g transform="translate(${tiles.length % 2 * (W + 20)} ${y})"><rect width="${W}" height="${H}" fill="#f3e9d8"/>${shapes}<polyline points="${[...track.at, s].map(at).join(' ')}" fill="none" stroke="#8a93b5" stroke-width="${track.half * 2 * k}" stroke-linejoin="round" opacity=".8"/><circle cx="${(s.x + hw) * k}" cy="${(s.z + hd) * k}" r="8" fill="#e33"/>${pads}${marks}<text x="10" y="24" font-size="22">${map.id} ${track.length.toFixed(0)}</text></g>`);
  tiles.high = Math.max(tiles.high ?? 0, H);
  if (tiles.length % 2 === 0) { y += tiles.high + 20; tiles.high = 0; }
}
if (out) fs.writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2 + 20}" height="${y + (tiles.high ?? 0)}" font-family="sans-serif">${tiles.join('')}</svg>`);
