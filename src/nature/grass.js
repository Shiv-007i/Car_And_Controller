// A meadow that goes with the camera: tiles of real blades, thinner with distance, bending in the wind and under the car.
// After runtime/grass.js of the 3D Engine. Neighbours form clumps that share height and lean, which makes it a meadow and not a carpet.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, color, cos, dot, exp, floor, fract, max, mix, normalGeometry, normalize, positionGeometry, positionWorld, pow, sin, smoothstep, step, texture, transformNormalToView, uniform, uv, varying, vec2, vec3 } from 'three/tsl';
import { Q } from '../quality.js';
import { ROOM, ToyMaterial, grain } from '../shader.js';
import { file, shape } from './load.js';
import { along, gust, seconds } from './wind.js';

// [how far, share of the blades], for each graphics level
const RINGS = [[[26, 0.35], [70, 0.14]], [[30, 0.7], [66, 0.32], [130, 0.12]], [[36, 1], [80, 0.5], [170, 0.2]], [[56, 1], [110, 0.6], [230, 0.24]]];

/** free(x, z): 0 to 1, how thick it stands there. size: units for a metre of the model. colours: root, tip and dry. */
export async function createGrass([hw, hd], free, { size = 3.4, height = 1, colours = ['#34501a', '#b2b846', '#e2b660'] } = {}) {
  const kind = (await file('meadow')).scene, tile = 4 * size, D = 512, map = new Uint8Array(D * D);
  for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) map[j * D + i] = 255 * Math.min(1, Math.max(0, free(((i + 0.5) / D * 2 - 1) * hw, ((j + 0.5) / D * 2 - 1) * hd)));
  const where = new THREE.DataTexture(map, D, D, THREE.RedFormat); where.magFilter = where.minFilter = THREE.LinearFilter; where.needsUpdate = true;
  const feet = uniform(new THREE.Vector3(1e6, 0, 0)), group = new THREE.Group(), most = Q.level > 2 ? 900 : 420, foot4 = attribute('foot', 'vec4'), at = attribute('spot', 'vec2');
  const rings = RINGS[Q.level], layers = rings.map(([to, share], ring) => {
    const from = shape(kind.getObjectByName(ring ? 'grass_far' : 'grass')), g = new THREE.InstancedBufferGeometry();
    g.setIndex(from.index); for (const [k, a] of Object.entries(from.attributes)) g.setAttribute(k === '_foot' ? 'foot' : k, a);
    g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, Math.floor(from.index.count * share / 3) * 3); g.instanceCount = 0;
    const root = at.add(foot4.xy.mul(size)), away = root.distance(cameraPosition.xz), tall = uv().x, curl = tall.mul(tall);
    const thick = texture(where, root.div(vec2(hw, hd)).mul(0.5).add(0.5)).level(0).r;
    // blades leave one by one towards the edge of a ring; those that stay are wider, so the meadow keeps its cover
    const part = foot4.z.div(share), keep = mix(1, (rings[ring + 1]?.[1] ?? 0) / share, smoothstep(to * 0.5, to, away));
    const cell = floor(root.mul(0.5)), clump = grain(cell.mul(0.0137)).level(0);
    const up = smoothstep(part.mul(0.8), part.mul(0.8).add(0.2), thick).mul(smoothstep(0, 0.08, keep.sub(part).add(0.08))).mul(clump.a.mul(0.62).add(0.62)).mul(fract(foot4.z.mul(97)).mul(0.5).add(0.75)).mul(height);
    const wide = mix(1.35, 2.6, smoothstep(20, 130, away)), g1 = gust(root), angle = clump.a.mul(37);
    const lean = vec2(cos(angle), sin(angle)).mul(curl.mul(0.09)).add(along(g1.mul(0.3).add(sin(seconds.mul(4.6).add(root.x.mul(0.5)).add(foot4.z.mul(40))).mul(0.05).mul(g1.add(0.35)))).mul(curl));
    const off = root.sub(feet.xz), press = exp(dot(off, off).mul(-0.11)).mul(step(feet.y, 1.5)); // it lies down under the car
    const bend = lean.add(normalize(off.add(0.001)).mul(press.mul(curl).mul(0.4))), h = positionGeometry.y.mul(up).mul(press.mul(0.7).oneMinus());
    const flat = positionGeometry.xz.sub(foot4.xy).mul(wide).add(bend.mul(up)).mul(size), hidden = up.lessThan(0.05);
    const place = vec3(root.x.add(flat.x), h.mul(size).sub(dot(bend, bend).mul(up).mul(size)), root.y.add(flat.y)), sunny = varying(g1), tip = varying(tall), own = varying(uv().y);
    const blade = mix(color(colours[0]), mix(color(colours[1]), color(colours[2]), smoothstep(0.62, 1, own).mul(0.7)), pow(tip.clamp(0, 1), 1.3).mul(0.85).add(0.15)).mul(own.mul(0.28).add(0.86)).mul(sunny.mul(tip).mul(0.34).add(1));
    const eye = normalize(positionWorld.sub(cameraPosition)), glow = blade.mul(ROOM.glow).mul(pow(max(dot(eye, ROOM.sun), 0), 3).mul(tip).mul(0.45));
    const m = new THREE.Mesh(g, new ToyMaterial({ color: blade, rough: 0.9, side: THREE.DoubleSide, glow, positionNode: hidden.select(vec3(root.x, -3, root.y), place), normalNode: transformNormalToView(varying(normalize(mix(normalGeometry, vec3(0, 1, 0), 0.75)))) }));
    m.frustumCulled = false; m.receiveShadow = true;
    group.add(m);
    return { m, to };
  });
  const cone = new THREE.Frustum(), look = new THREE.Matrix4(), box = new THREE.Box3(), far = rings.at(-1)[0];
  return {
    group,
    update(camera, car) {
      if (car) feet.value.set(car.x, car.y, car.z);
      const round = !camera.isCamera;
      if (!round) cone.setFromProjectionMatrix(look.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const { x: ex, z: ez } = round ? camera.position : { x: camera.matrixWorld.elements[12], z: camera.matrixWorld.elements[14] }, ci = Math.round(ex / tile), cj = Math.round(ez / tile), n = Math.ceil(far / tile);
      for (const l of layers) l.m.geometry.instanceCount = 0;
      for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) {
        const x = i * tile, z = j * tile, d = Math.hypot(Math.max(0, Math.abs(x - ex) - tile / 2), Math.max(0, Math.abs(z - ez) - tile / 2));
        if (d > far || Math.abs(x) > hw + tile / 2 || Math.abs(z) > hd + tile / 2) continue;
        const g = layers.find((q) => d < q.to)?.m.geometry;
        if (!g || g.instanceCount >= most) continue;
        box.min.set(x - tile * 0.6, -0.5, z - tile * 0.6); box.max.set(x + tile * 0.6, 3, z + tile * 0.6);
        if (round || cone.intersectsBox(box)) g.attributes.spot.setXY(g.instanceCount++, x, z);
      }
      for (const { m } of layers) { m.visible = m.geometry.instanceCount > 0; m.geometry.attributes.spot.needsUpdate = true; }
    },
  };
}
