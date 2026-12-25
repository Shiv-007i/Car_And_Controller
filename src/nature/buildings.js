// Houses, gates and lanterns of the 3D Engine: painted textures, and soft light baked in Blender for a low evening sun.
import * as THREE from 'three/webgpu';
import { normalMap, texture, uv, vec3 } from 'three/tsl';
import { Q } from '../quality.js';
import { ToyMaterial } from '../shader.js';
import { file, shape } from './load.js';

/** places: [{ x, y, z, turn, size }]. soft: tints the baked light, for other times of day. lamps: how bright paper windows and lanterns shine. */
export async function createBuildings(name, places, { soft = [1, 1, 1], lamps = 2.4 } = {}) {
  const { scene, asset } = await file(Q.level ? name : `${name}.far`), group = new THREE.Group(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), parts = [];
  scene.traverse((o) => { if (o.isMesh && o.material.name !== 'earth') parts.push(o); }); // they stand on our own ground
  for (const o of parts) {
    const { map, normalMap: bumps, aoMap: light, color, emissive, roughness, side } = o.material, paint = vec3(color.r, color.g, color.b);
    if (light) light.colorSpace = THREE.SRGBColorSpace; // the baked light travels in the place of the shade picture
    const mat = new ToyMaterial({
      color: map ? texture(map, uv()).rgb.mul(paint) : paint, rough: roughness, side, glow: emissive.r > 0 ? vec3(emissive.r, emissive.g, emissive.b).mul(lamps) : null,
      baked: light ? texture(light, uv(1)).rgb.mul(asset.extras.lightScale).mul(vec3(...soft)) : null, ...(bumps && Q.level === 2 && { normalNode: normalMap(texture(bumps, uv())) }),
    });
    const m = new THREE.InstancedMesh(shape(o), mat, places.length);
    places.forEach((p, i) => m.setMatrixAt(i, M.compose(new THREE.Vector3(p.x, p.y ?? 0, p.z), q.setFromAxisAngle(UP, p.turn ?? 0), new THREE.Vector3().setScalar(p.size))));
    m.castShadow = m.receiveShadow = true; m.frustumCulled = places.length === 1;
    group.add(m);
  }
  return group;
}
