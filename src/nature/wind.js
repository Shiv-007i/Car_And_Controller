// One wind for everything that grows or drifts, so grass, trees and petals always agree. After runtime/wind.js of the 3D Engine.
import { smoothstep, uniform, vec2 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { grain } from '../shader.js';

export const breeze = uniform(new THREE.Vector2(0.83, 0.55)), blown = uniform(0), seconds = uniform(0);
const SPEED = 42; // units a second that a gust travels
export function blow(t) { seconds.value = t; blown.value = t * SPEED; }
/** How hard it blows at a place on the ground, 0 to 1. */
export const gust = (xz) => { const at = xz.sub(breeze.mul(blown)); return smoothstep(0.34, 0.68, grain(at.mul(0.0024)).level(0).r.mul(0.72).add(grain(at.mul(0.0071)).level(0).r.mul(0.28))); };
export const along = (k) => vec2(breeze.x, breeze.y).mul(k);
