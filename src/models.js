// Loads the models made in Blender (see 3d/). Their paint is written in the name of each material, and their baked
// shade in the points, so they use the same single material as everything made in code.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Q } from './quality.js';
import { bake, paint } from './shapes.js';

/* global BUILD */
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), ready = new Map(), asked = new Map();

/** bytes: a GLB file. */
export async function addModel(name, bytes) {
  const gltf = await loader.parseAsync(bytes, ''), group = new THREE.Group(), p = new THREE.Vector3();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const [color, rough, metal, coat, glow] = o.material.name.split(' '), g = new THREE.BufferGeometry(), from = o.geometry.attributes, turn = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
    const spot = (v) => { p.set(v.x, v.y, v.z).applyMatrix4(o.matrixWorld); v.set(p.x, p.y, p.z, 0); }, way = (v) => { p.set(v.x, v.y, v.z).applyMatrix3(turn).normalize(); v.set(p.x, p.y, p.z, 0); };
    const put = (key, a, size, change) => { const out = new Float32Array(a.count * size), v = new THREE.Vector4(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); change?.(v); for (let k = 0; k < size; k++) out[i * size + k] = v.getComponent(k); } g.setAttribute(key, new THREE.BufferAttribute(out, size)); };
    put('position', from.position, 3, spot); put('normal', from.normal, 3, way);
    if (from.color) put('shade', from.color, 1);
    g.setIndex(o.geometry.index);
    group.add(new THREE.Mesh(g, paint(color, { rough: +rough, metal: +metal, coat: +coat, glow: +glow })));
  });
  const model = bake(group);
  model.userData.facts = gltf.asset.extras ?? {};
  model.traverse((o) => { if (o.geometry) o.geometry.userData.shared = true; });
  ready.set(name, model);
}
async function fetchOne(name) {
  const res = await fetch(`/models/${name}.glb?v=${BUILD}`);
  if (!res.ok) throw new Error(`model ${name}: ${res.status}`);
  await addModel(name, await res.arrayBuffer());
}
/** Which version of a model this computer should draw: the lighter one on Low, and on Medium for everything but your own car. */
export const lod = (name, mine = false) => (Q.level === 2 || (mine && Q.level) ? name : `${name}.far`);
/** Fetch models before they are needed. names: 'cars/roadster' and so on. */
export const fetchModels = (names) => Promise.all(names.map((n) => { if (!asked.has(n)) asked.set(n, fetchOne(n).catch((e) => { asked.delete(n); throw e; })); return asked.get(n); }));
/** A model fetched before. The shapes are shared by everyone who asks, so clone what you want to change. */
export function model(name) { const m = ready.get(name); if (!m) throw new Error(`${name} was not fetched`); const copy = m.clone(); copy.userData = m.userData; return copy; }
