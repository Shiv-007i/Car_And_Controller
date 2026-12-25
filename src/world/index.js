// Builds a whole world from a map: its props, road, things to knock over, and its own light and air.
import * as THREE from 'three/webgpu';
import { isPaint, scenery, shy } from '../shader.js';
import { bake } from '../shapes.js';
import { MAPS } from '../maps/index.js';
import { Loose } from './loose.js';
import { ROAD, buildPads, buildRails, buildRoad, startGate, wedge } from './road.js';

const PROPS = { playroom: () => import('../props/playroom.js'), kitchen: () => import('../props/kitchen.js'), garden: () => import('../props/garden.js'), beach: () => import('../props/beach.js'), winter: () => import('../props/winter.js'), shrine: () => import('../props/shrine.js') };
const DRESS = { playroom: () => import('./playroom.js'), kitchen: () => import('./kitchen.js'), garden: () => import('./garden.js'), beach: () => import('./beach.js'), winter: () => import('./winter.js'), shrine: () => import('./shrine.js') };
const CHUNK = 170; // props are merged in squares of this size, so what is out of sight is not drawn

/** { scene, map, track, solids, sun, screens, update(cars, dt, now, hear, bump) } */
export async function loadWorld(id) {
  const map = MAPS[id], track = map.track(), solids = map.solids(track), scene = new THREE.Scene();
  if (id === 'desk') {
    const { buildDesk } = await import('./desk.js'), desk = buildDesk(scene, track, solids);
    return { scene, map, track, solids, sun: desk.sun, screens: desk.dominoes, update: desk.update };
  }
  const [props, { dress }] = await Promise.all([PROPS[map.world](), DRESS[map.world]()]);
  const model = (name, args) => props[name.split('.')[1]](...args);
  const clear = (x, z, gap) => !track.at.some((p) => Math.abs(p.x - x) < track.edge + gap && Math.abs(p.z - z) < track.edge + gap && Math.hypot(p.x - x, p.z - z) < track.edge + gap);
  const { sun, road = {}, lamps = [], tick, look: watch } = await dress({ scene, map, track, solids, clear, night: map.mood === 'night' });
  const look = { ...ROAD, ...road };

  const chunks = new Map();
  for (const [name, args, x, z, turn = 0, , y = 0] of map.placed(track)) {
    if (name.startsWith('asset.')) continue; // a model of the 3D Engine: the world draws those itself
    const key = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`, m = model(name, args);
    if (!chunks.has(key)) chunks.set(key, new THREE.Group());
    m.position.set(x, y, z);
    m.rotation.y = turn;
    chunks.get(key).add(m);
  }
  for (const group of chunks.values()) { const out = bake(group, lamps); for (const m of out.children) if (!isPaint(m.material)) shy(m.material); scene.add(out); }
  scene.traverse((o) => { if (o.isMesh && isPaint(o.material)) o.material = scenery(o.material); }); // before the road comes: that must stay whole under the camera
  scene.add(buildRoad(track, solids, look), buildPads(track), startGate(track, look));
  for (let i = 0; i < solids.rails.length; i += 40) scene.add(buildRails(solids.rails.slice(i, i + 40), look));
  for (const k of map.kicks(track)) {
    const w = wedge(k.w, k.len, k.h, look.curbs[1]);
    w.position.set(k.x, k.y, k.z);
    w.rotation.y = k.turn;
    scene.add(w);
  }
  const loose = new Loose(scene, solids);
  for (const [name, args, radius, half, weight, spots] of map.loose(track)) loose.add(model(name, args), spots, radius, half, weight);
  return { scene, map, track, solids, sun, screens: [], look: watch, update(cars, dt, now, hear) { loose.update(cars, dt, (it, power) => hear('knock', power)); tick?.(cars, dt, now); } };
}

/** Give everything a world used back to the graphics card. */
export function dropWorld({ scene, sun }) {
  scene.traverse((o) => { o.geometry?.dispose(); o.isInstancedMesh && o.dispose(); });
  sun.shadow.map?.dispose();
}
