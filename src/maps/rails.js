// Guardrails: short straight pieces along the outside of every corner, from a little before it to well after it
// (that is where a fast car runs wide), and along both sides of raised road.
/** fenced: along both sides all the way, for streets with no room beside them. */
export function guardRails(track, solids, fenced = false) {
  const bendNear = (i, from, to) => { for (let k = from; k <= to; k++) { const b = track.get(i + k).bend; if (Math.abs(b) > 0.01) return Math.sign(b); } return 0; };
  const rails = [];
  for (let i = 0; i < track.count; i += 2) {
    const mid = track.get(i + 1), high = mid.y > 0.3 || track.surface(mid, 0) > 1.2, turn = bendNear(i, -14, 10), over = bendNear(i, -24, -8); // over: the side a car swings to when it catches its slide too hard
    for (const side of [1, -1]) { // a right-hand bend needs its rail on the left
      if (!high && !fenced && side !== turn && side !== -over) continue;
      const reach = high || mid.lean ? track.edge - 0.35 : track.half + 2.3;
      const post = (k) => { const p = track.get(k), r = side * reach; return { x: p.x + p.tz * r, z: p.z - p.tx * r, y: high || mid.lean ? track.surface(p, r) : 0 }; };
      const a = post(i), b = post(i + 2), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
      const y = high || mid.lean ? (a.y + b.y) / 2 : solids.height(x, z, 20);
      // Not on ramps, and never across another piece of road on the same level.
      if (!high && !mid.lean && (y > 2 || y < 0)) continue;
      if (track.at.some((p, k) => Math.min(Math.abs(k - i), track.count - Math.abs(k - i)) > 12 && Math.abs(track.surface(p) - y) < 5 && Math.hypot(p.x - x, p.z - z) < track.half + 1.4)) continue;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      rails.push({ x, z, y, length, turn: Math.atan2(b.x - a.x, b.z - a.z), rise: Math.atan2(b.y - a.y, length) });
      solids.box(x, z, 0.8, length + 0.3, y + 3.6, { rot: rails.at(-1).turn, tag: 'rail', road: -side, under: high ? y - 1.5 : -1 });
    }
  }
  return rails;
}
