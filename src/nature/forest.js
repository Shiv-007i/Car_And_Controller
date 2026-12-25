// Many trees, cheaply. After runtime/forest.js of the 3D Engine, written again in Three's shader language.
//   near    all leaves; with distance they drop out one by one and those that stay grow, so a crown keeps its fullness
//   middle  the first part of the same leaves and a simple trunk
//   far     one card with a picture of the tree, taken from sixteen sides
import * as THREE from 'three/webgpu';
import { atan, attribute, cameraPosition, clamp, dot, float, floor, fract, max, mix, mod, normalGeometry, normalize, positionGeometry, positionWorld, pow, screenCoordinate, sin, smoothstep, step, texture, transformNormalToView, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { Q } from '../quality.js';
import { ROOM, ToyMaterial, apart, speckle } from '../shader.js';
import { file, shape } from './load.js';
import { along, gust, seconds } from './wind.js';

const MIDDLE = 0.4; // the part of the leaves that the middle version has
const REACH = [[60, 130, 230], [80, 180, 330], [110, 230, 440], [170, 330, 620]]; // where near, middle and pictures end or begin, for each graphics level

export async function fetchTrees(kinds) { await Promise.all(kinds.flatMap((k) => [file(k), file(`${k}.far`)])); }

/** places: [{ x, y, z, turn, size }], size in units for a metre of the model. */
export async function createForest(name, places) {
  const [near, far] = await Promise.all([file(name), file(`${name}.far`)]), part = (n) => near.scene.getObjectByName(n), card = far.scene.getObjectByName('far');
  const [full, middle, gone] = REACH[Q.level], count = places.length;
  const at = attribute('spot', 'vec4'), turned = attribute('turned', 'vec2'); // place and size; sine and cosine of the turn
  const round = (v) => vec3(v.x.mul(turned.y).add(v.z.mul(turned.x)), v.y, v.z.mul(turned.y).sub(v.x.mul(turned.x)));
  const away = cameraPosition.xz.distance(at.xz), leave = varying(clamp(away.sub(gone - 40).div(40), 0, 1));
  const g = varying(gust(at.xz));
  /** From the model to the world, bent by the wind: the higher, the more. */
  const stand = (p) => { const h = p.y, push = gust(at.xz).mul(0.9).add(sin(seconds.mul(1.6).add(at.x.mul(0.17))).mul(0.16)).mul(h).mul(h).mul(0.0052); const w = along(push); return round(p).add(vec3(w.x, 0, w.y)).mul(at.w).add(at.xyz); };
  const own = attribute('card', 'vec4');
  const keep = mix(float(1), MIDDLE, smoothstep(full, middle, away)).mul(mix(1, 0.5, smoothstep(middle, gone, away)));
  const stay = clamp(keep.mul(1.06).sub(own.w).div(0.06), 0, 1), flutter = sin(seconds.mul(3.1).add(own.w.mul(91)).add(own.x.mul(2))).mul(gust(at.xz).mul(0.05).add(0.02));
  const leafAt = own.xyz.add(positionGeometry.sub(own.xyz).mul(stay).div(keep.sqrt())).add(normalGeometry.mul(flutter));

  const still = speckle(screenCoordinate.xy).greaterThanEqual(leave).and(apart()); // dissolves into its picture far away, and out of the way close by
  const facing = transformNormalToView(varying(round(normalGeometry)));
  /** Light shining through leaves towards the eye. */
  const through = (c) => { const eye = normalize(positionWorld.sub(cameraPosition)); return c.mul(ROOM.glow).mul(pow(max(dot(eye, ROOM.sun), 0), 4).mul(0.55).add(0.05)); };
  const bark = part('trunk').material.map, leaf = part('leaves').material.map, grey = attribute('color', 'vec4').rgb;
  const wood = new ToyMaterial({ color: texture(bark, uv()).rgb.mul(grey), rough: 0.9, positionNode: stand(positionGeometry), normalNode: facing, maskNode: still, maskShadowNode: float(1).greaterThan(0) });
  const pick = texture(leaf, uv()), green = pick.rgb.mul(grey).mul(g.mul(0.16).add(1));
  const leaves = new ToyMaterial({ color: vec4(green, pick.a.mul(1.25)), rough: 0.85, side: THREE.DoubleSide, glow: through(green), positionNode: stand(leafAt), normalNode: facing, maskNode: still, maskShadowNode: float(1).greaterThan(0), alphaTest: 0.42 });

  const group = new THREE.Group(), stages = [];
  const many = (geometry, material, shadow) => {
    const i = new THREE.InstancedBufferGeometry();
    i.setIndex(geometry.index); for (const [k, a] of Object.entries(geometry.attributes)) i.setAttribute(k, a);
    i.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage)); i.setAttribute('turned', new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2).setUsage(THREE.DynamicDrawUsage));
    i.drawRange = { ...geometry.drawRange }; i.instanceCount = 0;
    const m = new THREE.Mesh(i, material);
    m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = shadow;
    group.add(m);
    return m;
  };
  const crown = shape(part('leaves')), few = shape(part('leaves'));
  for (const c of [crown, few]) { c.setAttribute('card', c.attributes._card); c.deleteAttribute('_card'); }
  few.setDrawRange(0, Math.ceil(crown.index.count / 6 * Math.min(1, MIDDLE * 1.06)) * 6);
  stages.push([many(shape(part(Q.level >= 2 ? 'trunk' : 'trunk_simple')), wood, true), many(crown, leaves, true)], [many(shape(part('trunk_simple')), wood, true), many(few, leaves, true)], [many(shape(card), picture(card, { at, turned, leave }), false)]);

  const box = new THREE.Box3().setFromObject(card), tall = box.max.y, wide = Math.max(tall, box.max.x), cone = new THREE.Frustum(), look = new THREE.Matrix4(), last = new THREE.Matrix4().makeScale(0, 0, 0), ball = new THREE.Sphere(), n = [0, 0, 0];
  const put = (stage, p) => { for (const m of stages[stage]) { m.geometry.attributes.spot.setXYZW(n[stage], p.x, p.y ?? 0, p.z, p.size); m.geometry.attributes.turned.setXY(n[stage], Math.sin(p.turn), Math.cos(p.turn)); } n[stage]++; };
  return {
    group,
    /** Every picture: choose a version for every tree in sight. camera may also be just { position }: then all round it. */
    update(camera) {
      const round = !camera.isCamera;
      if (!round) { look.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (look.equals(last)) return; last.copy(look); cone.setFromProjectionMatrix(look); }
      n.fill(0);
      const { x: ex, z: ez } = round ? camera.position : { x: camera.matrixWorld.elements[12], z: camera.matrixWorld.elements[14] };
      for (const p of places) {
        const d = Math.hypot(p.x - ex, p.z - ez);
        ball.center.set(p.x, (p.y ?? 0) + tall / 2 * p.size, p.z); ball.radius = wide * p.size;
        if (!round && !cone.intersectsSphere(ball) && d > full * 1.6) continue; // one just outside may still throw its shadow into the picture
        if (d < gone) put(d < middle ? 0 : 1, p);
        if (d > gone - 40) put(2, p);
      }
      stages.forEach((all, s) => all.forEach((m) => { m.geometry.instanceCount = n[s]; m.visible = n[s] > 0; for (const k of ['spot', 'turned']) m.geometry.attributes[k].needsUpdate = true; }));
    },
  };
}

/** The far tree: a card that faces the eye and shows the side one would see. */
function picture(card, { at, turned, leave }) {
  const { views = 16, columns = 8 } = { ...card.userData, ...card.geometry.userData }, rows = views / columns, map = card.material.map, bent = card.material.emissiveMap;
  bent.colorSpace = THREE.NoColorSpace; bent.needsUpdate = true;
  const see = normalize(cameraPosition.xz.sub(at.xz)), p = positionGeometry;
  const side = varying(fract(atan(see.x, see.y).sub(atan(turned.x, turned.y)).div(Math.PI * 2).add(1)).mul(views)), way = varying(turned);
  const which = mod(floor(side).add(step(speckle(screenCoordinate.xy.add(17)), smoothstep(0.3, 0.7, fract(side)))), views);
  const sheet = vec2(mod(which, columns), floor(which.div(columns))).add(clamp(uv(), 0.004, 0.996)).div(vec2(columns, rows)), dx = uv().dFdx().div(vec2(columns, rows)), dy = uv().dFdy().div(vec2(columns, rows));
  const seen = texture(map, sheet).grad(dx, dy), n = texture(bent, sheet).grad(dx, dy).xyz.mul(2).sub(1);
  const world = vec3(n.x.mul(way.y).add(n.z.mul(way.x)), n.y, n.z.mul(way.y).sub(n.x.mul(way.x)));
  return new ToyMaterial({
    color: vec4(seen.rgb, seen.a.mul(1.25)), rough: 1, alphaTest: 0.5, side: THREE.DoubleSide,
    positionNode: vec3(see.y.mul(p.x), p.y, see.x.negate().mul(p.x)).mul(at.w).add(at.xyz),
    normalNode: transformNormalToView(world), maskNode: speckle(screenCoordinate.xy).lessThan(leave),
  });
}
