// Our own shader. It gives painted toys their look at a fraction of the cost of a physical one:
// no environment maps, no per-pixel noise, and every paint shares one program.
import * as THREE from 'three/webgpu';
import { Q } from './quality.js';
import { attribute, cameraPosition, cubeTexture, diffuseColor, dot, exp2, float, fract, fwidth, length, max, mix, normalView, normalWorld, normalize, positionLocal, positionViewDirection, positionWorld, pow, reflect, screenCoordinate, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';

/** What shiny things see around them. Each world sets these. */
export const ROOM = { sky: uniform(new THREE.Color('#8E86D8')), ground: uniform(new THREE.Color('#6B4032')), glow: uniform(new THREE.Color('#FFB877')), sun: uniform(new THREE.Vector3(0, 1, 0)), rim: uniform(0.16), bounce: uniform(0.3) };

// A photograph of the world in all directions, taken once when it loads. Shiny things mirror it, rough things a blurred copy.
const blank = new THREE.CubeRenderTarget(4, { type: THREE.HalfFloatType });
const around = cubeTexture(blank.texture), seenIt = uniform(0);
/** scene: without cars. at: where to stand. */
export async function photograph(renderer, scene, at, size = 256) {
  forget();
  const target = new THREE.CubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), eye = new THREE.CubeCamera(1, 1600, target);
  eye.position.copy(at);
  const kept = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  const ready = renderer.compileAsync(scene, eye.children[0]); // many shaders at once instead of one after the other
  renderer.setRenderTarget(kept);
  await ready;
  eye.update(renderer, scene);
  around.value = target.texture; around.target = target; seenIt.value = 1;
}
/** What the photograph shows in a direction. blur: 0 is sharp, 5 is a smear. */
export const surroundings = (way, blur) => mix(mix(ROOM.ground, ROOM.sky, smoothstep(-0.3, 0.4, way.y)), around.sample(way).level(blur).rgb.min(5), seenIt);
/** Before a photograph the mirrors go blank: a picture cannot show itself. */
export function forget() { around.target?.dispose(); around.target = null; around.value = blank.texture; seenIt.value = 0; }

/** The light that falls on cars, items and obstacles from the place they are in. power: how much, top: from the sky or the lamps above, side: from the walls and windows beside the road. Each world sets it. */
export const HERO = { power: uniform(0), top: uniform(new THREE.Color()), side: uniform(new THREE.Color()), lamps: uniform(0) };

class ToyLight extends THREE.LightingModel {
  constructor({ rough, metal, coat, baked, hero }) { super(); Object.assign(this, { rough, metal, coat, baked, hero }); }

  direct({ lightDirection, lightColor, reflectedLight }) {
    const { rough, metal, coat } = this, base = mix(vec3(0.04), diffuseColor.rgb, metal);
    const facing = dot(normalView, lightDirection).clamp(0, 1), half = dot(normalView, normalize(lightDirection.add(positionViewDirection))).clamp(0, 1);
    reflectedLight.directDiffuse.addAssign(lightColor.mul(facing).mul(diffuseColor.rgb).mul(metal.mul(0.75).oneMinus()).mul(1 / Math.PI));
    const tight = exp2(rough.oneMinus().mul(8).add(1.5)); // how small the highlight is
    const shine = pow(half, tight).mul(tight.mul(0.045).add(0.12)).mul(base).add(pow(half, 380).mul(coat).mul(0.6));
    reflectedLight.directSpecular.addAssign(lightColor.mul(facing).mul(shine));
  }

  indirect(builder) {
    const { ambientOcclusion, irradiance, reflectedLight } = builder.context, { metal, coat } = this;
    const rough = this.hero ? this.rough.add(length(fwidth(normalWorld)).mul(0.55).min(0.45)).min(1) : this.rough; // where a surface bends within a pixel, as on springs far away, it mirrors softly instead of glittering
    if (this.baked) { reflectedLight.indirectDiffuse.addAssign(this.baked.mul(ambientOcclusion).mul(diffuseColor.rgb).mul(1 / Math.PI)); return; } // its soft light was worked out in Blender
    reflectedLight.indirectDiffuse.addAssign(irradiance.mul(ambientOcclusion).mul(diffuseColor.rgb).mul(metal.mul(0.6).oneMinus()).mul(1 / Math.PI));
    // Light bounced around the room: from above it has the colour of the sky, from below that of the floor.
    reflectedLight.indirectDiffuse.addAssign(mix(ROOM.ground, ROOM.sky, normalWorld.y.mul(0.5).add(0.5)).mul(ROOM.bounce).mul(diffuseColor.rgb).mul(ambientOcclusion));
    const eye = normalize(positionWorld.sub(cameraPosition)), away = reflect(eye, normalWorld);
    const graze = pow(dot(normalWorld, eye).negate().clamp(0, 1).oneMinus(), 4);
    const guess = mix(ROOM.ground, ROOM.sky, smoothstep(-0.3, 0.4, away.y)), glow = ROOM.glow.mul(pow(max(dot(away, ROOM.sun), 0), 14).mul(1.6));
    // Large flat tops would show that the photograph was taken somewhere else, so they get a blurred one.
    const seen = mix(guess, around.sample(away).level(rough.mul(5.5)).rgb.min(6).mul(1.15), seenIt).add(glow), coated = mix(guess, around.sample(away).level(smoothstep(0.93, 1, normalWorld.y).mul(3).add(0.6)).rgb.min(6).mul(1.15), seenIt).add(glow);
    if (this.hero) return this.#polished({ rough, ambientOcclusion, reflectedLight, eye, away, seen, coated });
    const base = mix(vec3(0.05), diffuseColor.rgb, metal), smooth = rough.oneMinus();
    reflectedLight.indirectSpecular.addAssign(seen.mul(base.add(graze.mul(smooth).mul(0.55))).mul(smooth.mul(0.8).add(0.1)).add(coated.mul(coat).mul(graze.mul(0.75).add(0.075))).mul(ambientOcclusion));
    reflectedLight.indirectDiffuse.addAssign(ROOM.sky.mul(graze).mul(ROOM.rim).mul(diffuseColor.rgb.add(0.15)));
  }

  /** Lacquer over paint, and bare metal. What makes them look real is not brightness but what they mirror: the place, and the lamps they drive under. */
  #polished({ rough, ambientOcclusion, reflectedLight, eye, away, seen, coated }) {
    const { metal, coat } = this, N = normalWorld, facing = dot(N, eye).negate().clamp(0, 1), fresnel = pow(facing.oneMinus(), 5), smooth = rough.oneMinus();
    // Soft light: cool from above, warm from the walls on both sides, and little from the ground.
    const soft = HERO.top.mul(N.y.mul(0.5).add(0.5).pow(1.6)).add(HERO.side.mul(N.y.abs().oneMinus().pow(1.3)).mul(0.6)).mul(HERO.power);
    // Under lacquer the colour is deeper than it looks when dry.
    const deep = mix(diffuseColor.rgb, diffuseColor.rgb.pow(1.35), coat);
    reflectedLight.indirectDiffuse.addAssign(soft.mul(deep).mul(metal.mul(0.85).oneMinus()).mul(ambientOcclusion));
    // Lamps in rows over the road. Where the mirrored ray meets their height decides what is seen, so they glide over bonnet and roof while driving.
    const up = max(away.y, 0.06), at = positionWorld.xz.add(away.xz.mul(float(11).div(up))).div(vec2(13, 13)), cell = at.floor(), q = fract(at).sub(0.5).abs(), blur = rough.mul(0.22).add(0.015);
    const tube = smoothstep(blur.add(0.36), float(0.36).sub(blur), q.x).mul(smoothstep(blur.add(0.055), float(0.055).sub(blur).max(0), q.y)).mul(smoothstep(0.06, 0.3, away.y)).mul(smooth.mul(0.9).add(0.1));
    const pick = fract(cell.x.mul(0.37).add(cell.y.mul(0.61))), lamp = mix(HERO.top, HERO.side, smoothstep(0.35, 0.65, pick)).mul(tube).mul(HERO.lamps);
    // The walls beside the road: a soft bright band just over the horizon.
    const wall = HERO.side.mul(smoothstep(-0.08, 0.06, away.y)).mul(smoothstep(0.6, 0.12, away.y)).mul(HERO.power).mul(0.55), world = seen.mul(1.25).add(wall), clear = coated.mul(1.25).add(wall.mul(0.8));
    const flake = Q.level ? smoothstep(0.93, 1, grain(positionLocal.xz.add(positionLocal.y).mul(1.9)).a).mul(pow(facing, 3)).mul(coat).mul(metal.oneMinus()).mul(0.5) : float(0);
    const bare = diffuseColor.rgb.mul(1.15).add(fresnel.mul(0.4)), body = mix(vec3(0.045).add(fresnel.mul(smooth).mul(0.5)), bare, metal);
    reflectedLight.indirectSpecular.addAssign(world.add(lamp.mul(2.2)).mul(body).mul(mix(smooth.mul(0.8).add(0.1), float(1), metal)).add(clear.add(lamp.mul(5)).mul(coat).mul(fresnel.mul(0.86).add(0.14))).add(soft.mul(flake).mul(diffuseColor.rgb.add(0.2))).mul(ambientOcclusion));
  }
}

const node = (v) => (v?.isNode ? v : float(v));
/** color, rough, metal, coat, glow: numbers, colours or shader nodes. glow is added light. baked: soft light from a lightmap, instead of that of the room. */
export class ToyMaterial extends THREE.NodeMaterial {
  constructor({ color, rough = 0.6, metal = 0, coat = 0, glow = null, baked = null, hero = false, side = THREE.FrontSide, ...rest } = {}) {
    super();
    this.lights = true;
    this.side = side;
    if (color !== undefined) this.colorNode = color?.isNode ? color : uniform(new THREE.Color(color));
    if (glow) this.emissiveNode = glow;
    this.surface = { rough: node(rough), metal: node(metal), coat: node(coat), baked, hero };
    Object.assign(this, rest);
  }
  setupLightingModel() { return new ToyLight(this.surface); }
}

const tone = attribute('tone', 'vec4'), skin = attribute('skin', 'vec4'), paintColor = pow(tone.rgb, vec3(2.2));
// skin.w is shade baked into a model's creases: it holds back light from all around, and a little of the direct light.
const vertexPaint = (side, hero = false) => new ToyMaterial({ side, aoNode: skin.w, color: vec4(paintColor.mul(skin.w.mul(0.3).add(0.7)), 1), rough: skin.x, metal: skin.y, coat: skin.z, glow: paintColor.mul(tone.a.mul(8)).add(paintColor.mul(attribute('lit', 'vec4').rgb).mul(4)), hero });
/** An even scatter of dots over the screen, 0 to 1: things dissolve through it. */
export const speckle = (p) => fract(fract(dot(p, vec2(0.06711056, 0.00583715))).mul(52.9829189));
/** Scenery between the lens and the car melts away instead of filling the screen. */
export const apart = () => speckle(screenCoordinate.xy).lessThanEqual(smoothstep(6.5, 12.5, positionWorld.distance(cameraPosition)));
/** Baked models: colour, shine and lamp light are stored in their points, so one material paints them all. */
export const PAINTED = { [THREE.FrontSide]: vertexPaint(THREE.FrontSide, true), [THREE.DoubleSide]: vertexPaint(THREE.DoubleSide, true) };
export const shy = (m) => Object.assign(m, { maskNode: apart(), maskShadowNode: float(1).greaterThan(0) }), PAINTED_FAR = { [THREE.FrontSide]: shy(vertexPaint(THREE.FrontSide)), [THREE.DoubleSide]: shy(vertexPaint(THREE.DoubleSide)) };
/** The version of a material for scenery. Cars and items use the shared paint too, and must not melt away. */
export const isPaint = (m) => m === PAINTED[m.side], scenery = (m) => PAINTED_FAR[m.side];

// Four kinds of natural noise in one small repeating picture, made once. Reading it costs almost nothing.
const N = 256;
const noisePicture = (() => {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const layer = (cells) => { const g = Array.from({ length: cells * cells }, rand), at = (x, y) => g[(y % cells) * cells + (x % cells)], ease = (t) => t * t * (3 - 2 * t); return (u, v) => { const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y), a = ease(x - i), b = ease(y - j); return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; };
  const sum = (from, n) => { const l = Array.from({ length: n }, (_, k) => layer(from * 2 ** k)), total = 2 - 2 ** (1 - n); return (u, v) => l.reduce((s, f, k) => s + f(u, v) / 2 ** k, 0) / total; };
  const broad = sum(4, 5), fine = sum(16, 4), cells = 12, dots = Array.from({ length: cells * cells }, () => [rand(), rand()]);
  const data = new Uint8Array(N * N * 4);
  for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, cx = Math.floor(u * cells), cy = Math.floor(v * cells);
    let near = 1; // distance to the closest of many scattered dots: pebbles, chips, bubbles
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const d = dots[((cy + j + cells) % cells) * cells + (cx + i + cells) % cells]; near = Math.min(near, Math.hypot(cx + i + d[0] - u * cells, cy + j + d[1] - v * cells)); }
    data[o++] = broad(u, v) * 255; data[o++] = fine(u, v) * 255; data[o++] = near * 255; data[o++] = rand() * 255;
  }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
})();
/** r: broad clouds, g: fine grain, b: distance to scattered dots, a: speckle. All 0 to 1. Repeats every 1. */
export const grain = (at) => texture(noisePicture, at);
