// Builds a whole world from a map: its props, road, things to knock over, and its own light and air.
import * as THREE from 'three/webgpu';
import { isPaint, scenery, shy } from '../shader.js';
import { bake } from '../shapes.js';
import { MAPS } from '../maps/index.js';
import { Loose, startPhysics } from './loose.js';
import { ROAD, buildPads, buildRails, buildRoad, startGate, wedge } from './road.js';

const PROPS = { neon: () => import('../props/neon.js'), playroom: () => import('../props/playroom.js'), kitchen: () => import('../props/kitchen.js'), garden: () => import('../props/garden.js'), beach: () => import('../props/beach.js'), winter: () => import('../props/winter.js'), shrine: () => import('../props/shrine.js'), popup: () => import('../props/toonland.js') };
const MORE = { neon2: () => import('../props/neon2.js'), shrine: () => import('../props/shrine.js'), edo: () => import('../props/edo.js'), edotown: () => import('../props/edotown.js'), toontown: () => import('../props/toontown.js'), kitchen2: () => import('../props/kitchen2.js'), playroom2: () => import('../props/playroom2.js'), beach2: () => import('../props/beach2.js'), garden2: () => import('../props/garden2.js'), winter2: () => import('../props/winter2.js'), playroom: () => import('../props/playroom.js') }; // sets that only some maps use
const DRESS = { neon: () => import('./neon.js'), playroom: () => import('./playroom.js'), kitchen: () => import('./kitchen.js'), garden: () => import('./garden.js'), beach: () => import('./beach.js'), winter: () => import('./winter.js'), shrine: () => import('./shrine.js'), popup: () => import('./popup.js') };
const CHUNK = 170; // props are merged in squares of this size, so what is out of sight is not drawn

/** Says whether a spot stays `gap` away from the road. Asked a quarter of a million times for a meadow, so the road is sorted into squares first. */
export function clearOf(track) {
  const S = 16, squares = new Map(), key = (i, j) => i * 4096 + j;
  for (const p of track.at) { const k = key(Math.floor(p.x / S), Math.floor(p.z / S)); if (!squares.has(k)) squares.set(k, []); squares.get(k).push(p); }
  return (x, z, gap) => {
    const r = track.edge + gap;
    for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++) for (let j = Math.floor((z - r) / S); j <= Math.floor((z + r) / S); j++) if (squares.get(key(i, j))?.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < r * r)) return false;
    return true;
  };
}

/** { scene, map, track, solids, sun, screens, update(cars, dt, now, hear, bump) } */
export async function loadWorld(id) {
  const map = MAPS[id], track = map.track(), solids = map.solids(track), scene = new THREE.Scene();
  await startPhysics();
  if (id === 'desk') {
    const { buildDesk } = await import('./desk.js'), desk = buildDesk(scene, track, solids);
    return { scene, map, track, solids, sun: desk.sun, wet: desk.road.wet, dry: desk.road.dry, screens: desk.dominoes, loose: desk.loose, update: desk.update };
  }
  const sets = new Set([...map.placed(track), ...map.loose(track)].map(([name]) => name.split('.')[0]).filter((set) => set !== map.world && MORE[set]));
  const [props, { dress }, ...more] = await Promise.all([PROPS[map.world](), DRESS[map.world](), ...[...sets].map((set) => MORE[set]().then((m) => [set, m]))]), others = Object.fromEntries(more);
  const model = (name, args) => { const [set, what] = name.split('.'); return (others[set] ?? props)[what](...args); };
  const clear = clearOf(track);
  const { sun, road = {}, lamps = [], tick, look: watch } = await dress({ scene, map, track, solids, clear, night: map.mood === 'night' });
  const look = { ...ROAD, ...road };

  // Most props stand here many times: each kind is built once, and then only copied.
  const built = new Map(), copy = (name, args) => { const key = name + JSON.stringify(args); if (!built.has(key)) built.set(key, bake(model(name, args))); return built.get(key).clone(); };
  const chunks = new Map();
  for (const [name, args, x, z, turn = 0, , y = 0] of map.placed(track)) {
    if (name.startsWith('asset.')) continue; // a model of the 3D Engine: the world draws those itself
    const key = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`, m = copy(name, args);
    if (!chunks.has(key)) chunks.set(key, new THREE.Group());
    m.position.set(x, y, z);
    m.rotation.y = turn;
    chunks.get(key).add(m);
  }
  for (const group of chunks.values()) { const out = bake(group, lamps); for (const m of out.children) if (!isPaint(m.material)) shy(m.material); scene.add(out); }
  for (const b of built.values()) b.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  scene.traverse((o) => { if (o.isMesh && isPaint(o.material)) o.material = scenery(o.material); }); // before the road comes: that must stay whole under the camera
  const paved = buildRoad(track, solids, look);
  scene.add(paved, buildPads(track), startGate(track, look));
  for (let i = 0; i < solids.rails.length; i += 40) scene.add(buildRails(solids.rails.slice(i, i + 40), look));
  for (const k of map.kicks(track)) {
    const w = wedge(k.w, k.len, k.h, look.curbs[1]);
    w.position.set(k.x, k.y, k.z);
    w.rotation.y = k.turn;
    scene.add(w);
  }
  const loose = new Loose(scene, solids);
  for (const [name, args, radius, half, weight, spots] of map.loose(track)) loose.add(model(name, args), spots, radius, half, weight);
  return { scene, map, track, solids, sun, wet: paved.wet, dry: paved.dry, screens: [], loose, look: watch, update(cars, dt, now, hear) { loose.update(cars, dt, (it, power) => hear('knock', power)); tick?.(cars, dt, now); } };
}

/** Give everything a world used back to the graphics card. */
export function dropWorld({ scene, sun, dry, loose }) {
  dry?.(); loose.dispose();
  scene.traverse((o) => { o.geometry?.dispose(); o.isInstancedMesh && o.dispose(); });
  sun.shadow.map?.dispose();
}
