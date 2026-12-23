import * as THREE from 'three/webgpu';
import { bake } from '../shapes.js';

/** Many copies of one model, drawn together. */
export class Crowd extends THREE.Group {
  constructor(model, count) {
    super();
    for (const part of bake(model).children) {
      const m = new THREE.InstancedMesh(part.geometry, part.material, count);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false; // copies move, so the first bounds would go stale
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.add(m);
    }
  }
  place(i, matrix) { for (const m of this.children) { m.setMatrixAt(i, matrix); m.instanceMatrix.needsUpdate = true; } }
}
