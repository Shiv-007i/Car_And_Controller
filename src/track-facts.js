// What there is to say about a track before driving it: length, corners and its shape from above.
import { MAPS } from './maps/index.js';

const known = new Map();
/** { km, corners, outline }: outline is an SVG path in a box of 100 by 70, start line first. */
export function facts(id) {
  if (known.has(id)) return known.get(id);
  const { at, length } = MAPS[id].track();
  let corners = 0, last = 0;
  for (const p of at) { const turn = Math.abs(p.bend) > 0.009 ? Math.sign(p.bend) : 0; if (turn && turn !== last) corners++; if (turn || Math.abs(p.bend) < 0.004) last = turn; }
  const xs = at.map((p) => p.x), zs = at.map((p) => p.z), [a, b, c, d] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], k = Math.min(92 / (b - a), 62 / (d - c));
  const outline = `M${at.filter((_, i) => i % 8 === 0).map((p) => `${(50 + (p.x - (a + b) / 2) * k).toFixed(1)} ${(35 + (p.z - (c + d) / 2) * k).toFixed(1)}`).join('L')}Z`;
  known.set(id, { km: length * KMH / 3600, corners, outline });
  return known.get(id);
}
/** The speedometer shows the speed a real car would seem to have: one unit is a bit over a metre. */
export const KMH = 4;
export function drawing(id) {
  const box = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), [x, y] = facts(id).outline.slice(1).split('L')[0].split(' ');
  box.setAttribute('viewBox', '0 0 100 70');
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = `<path d="${facts(id).outline}"/><circle cx="${x}" cy="${y}" r="3.2"/>`;
  return box;
}
