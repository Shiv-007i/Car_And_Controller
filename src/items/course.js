// What stands on the road: rows of item boxes and obstacles. Worked out from the track, the same on every computer.
// Everything that moves is a function of the race clock, so nothing about it ever has to be sent.
const STEP = 120; // samples between two things (180 units): about three seconds at full speed
const CYCLE = ['box', 'roller', 'pins', 'bumper', 'box', 'walker', 'stack', 'puddle', 'box', 'mallet', 'pins', 'roller', 'box', 'bumper', 'stack', 'walker'];
export const HANG = 11, ARM = 9.4, SWING = 0.95; // the hammer: height it hangs at, length of the arm, widest angle

const WORLDS = { // what crosses the road in each world. puddle: colour, and how shiny
  desk: { walker: 'robot', roller: 'marbleball', puddle: '#0a0c24' },
  playroom: { walker: 'duck', roller: 'toyball', puddle: '#e8462f' },
  beach: { walker: 'crab', roller: 'beachball', puddle: '#58c7d8' },
  garden: { walker: 'ladybird', roller: 'orange', puddle: '#6aa9d8' },
  kitchen: { walker: 'mouse', roller: 'cheese', puddle: '#fff6e4' },
  shrine: { walker: 'cat', roller: 'temari', puddle: '#9fd3dd' },
  neon: { walker: 'robot', roller: 'marbleball', puddle: '#1b2a6a' },
  popup: { walker: 'duck', roller: 'beachball', puddle: '#4cc9f0' },
  winter: { walker: 'penguin', roller: 'bauble', puddle: '#bfe8ff' },
};
export const themeOf = (map) => WORLDS[map.world ?? map.id] ?? WORLDS.desk;

/** { boxes: [{ n, i, lane }], hazards: [{ kind, i, lane, phase, period }], pins: [{ i, lane }], stacks: [{ i, lane }] } with i in track samples. */
export function course(track, solids) {
  const out = { boxes: [], hazards: [], pins: [], stacks: [] }, { count } = track;
  const near = (a, b) => Math.abs(((a - b) % count + count * 1.5) % count - count / 2);
  const kicks = solids.list.filter((s) => s.tag === 'kick' || s.tag === 'book').map((k) => track.at.reduce((best, p, i) => (Math.hypot(p.x - k.x, p.z - k.z) < Math.hypot(track.at[best].x - k.x, track.at[best].z - k.z) ? i : best), 0));
  const busy = [...track.pads.map((i) => [i, 22]), ...kicks.map((i) => [i, 45]), [0, 55]]; // [where, how much room it needs]
  /** How bad a spot is: 0 is a straight, flat, free piece of road. */
  const cost = (i) => {
    if (busy.some(([at, room]) => near(i, at) < room)) return Infinity;
    let bad = 0;
    for (let k = -26; k <= 12; k += 2) { const p = track.get(i + k); if (p.y > 4 || Math.abs(p.grade) > 0.06) return Infinity; bad = Math.max(bad, Math.abs(p.bend) * 40 + Math.abs(p.lean) * 2); } // seen in time: what matters lies before it
    return bad;
  };
  const steps = Math.floor((count - 90) / STEP);
  for (let s = 0, turn = 0; s < steps; s++) {
    const about = 100 + Math.round((s + 0.5) * (count - 90) / steps) - STEP / 2;
    let best = null, least = 1.1;
    for (let k = -50; k <= 50; k += 2) { const c = cost(about + k) + Math.abs(k) * 0.002; if (c < least) { least = c; best = about + k; } }
    if (best === null) continue;
    const kind = CYCLE[turn++ % CYCLE.length], side = turn % 2 ? 1 : -1;
    busy.push([best, 70]);
    if (kind === 'box') for (let b = 0; b < 4; b++) out.boxes.push({ n: out.boxes.length, i: best, lane: (b - 1.5) * track.half * 0.5 });
    else if (kind === 'pins') out.pins.push({ i: best, lane: side * track.half * 0.42 });
    else if (kind === 'stack') out.stacks.push({ i: best, lane: side * track.half * 0.36 });
    else if (kind === 'bumper') for (const s of [-1, 1]) out.hazards.push({ kind, i: best, lane: s * track.half * 0.4, phase: 0, period: 1 }); // room for a car between them, and outside
    else out.hazards.push({ kind, i: best, lane: kind === 'puddle' ? side * track.half * 0.45 : 0, phase: s * 1.7, period: { roller: 5.6, walker: 8.5, mallet: 3.6, puddle: 1 }[kind] });
  }
  return out;
}

/** Where on the road something is: units left of the middle, and how high above it. t: seconds since the start. */
export function across(h, half, t) {
  if (h.kind === 'puddle' || h.kind === 'bumper') return { lane: h.lane, up: 0, way: 1, speed: 0 };
  const a = (t / h.period) * Math.PI * 2 + h.phase, s = Math.sin(a);
  if (h.kind === 'mallet') { const tilt = SWING * s; return { lane: Math.sin(tilt) * ARM, up: HANG - Math.cos(tilt) * ARM, tilt, way: Math.sign(Math.cos(a)), speed: 0 }; }
  const reach = half - 2.2, soft = Math.max(-1, Math.min(1, s * 1.12)); // rests a moment at each side
  return { lane: soft * reach, up: 0, way: Math.sign(Math.cos(a)) || 1, speed: Math.abs(s * 1.12) < 1 ? Math.cos(a) * 1.12 * reach * Math.PI * 2 / h.period : 0 };
}
/** From road to world: sample i, lane units left of the middle. */
export function spot(track, i, lane = 0, up = 0) {
  const p = track.get(i), over = (i - Math.round(i)) * track.gap;
  return { x: p.x + p.tz * lane + p.tx * over, z: p.z - p.tx * lane + p.tz * over, y: track.surface(p, lane) + up, heading: p.heading };
}
/** The lane a car is in. */
export const laneOf = (track, i, car) => { const p = track.get(i); return (car.x - p.x) * p.tz - (car.z - p.z) * p.tx; };
