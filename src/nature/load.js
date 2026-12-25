// Trees, grass and buildings made by the 3D Engine (github.com/Shiv-007i/3D-Engine), kept once they are here.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/* global BUILD */
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), files = new Map();
export function file(name) {
  if (!files.has(name)) files.set(name, loader.loadAsync(`/models/nature/${name}.glb?v=${BUILD}`).then((g) => { g.scene.updateMatrixWorld(true); return g; }).catch((e) => { files.delete(name); throw e; }));
  return files.get(name);
}
/** A mesh's shape in ordinary numbers, with its place in the model worked in. */
export function shape(mesh) {
  const g = new THREE.BufferGeometry(), { attributes, index } = mesh.geometry;
  for (const [k, a] of Object.entries(attributes)) { const n = a.itemSize, out = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) out[i * n + j] = a.getComponent(i, j); g.setAttribute(k, new THREE.BufferAttribute(out, n)); }
  g.setIndex(index);
  return g.applyMatrix4(mesh.matrixWorld);
}
