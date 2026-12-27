// The car you picked on a turning stand. Drawn with the real models, but without a whole world around them.
import * as THREE from 'three/webgpu';
import { buildCar } from '../car-model.js';
import { fetchCars } from '../cars/index.js';
import { Q, restore } from '../quality.js';
import { cyl, mesh, paint } from '../shapes.js';
import { light } from '../world/stage.js';
import { $, CARS, CAR_IDS, make, news, pick, setCar } from './site.js';

$('cars').append(...CAR_IDS.map((id) => { const b = make('button', { type: 'button', onclick: () => setCar(id) }, make('img', { src: `/cars/${id}.webp`, alt: '' }), make('span', { textContent: CARS[id].name })); b.setAttribute('role', 'radio'); b.dataset.id = id; b.style.setProperty('--tint', CARS[id].tint); return b; }));
function label() {
  $('car-name').textContent = CARS[pick.car].name;
  document.body.style.setProperty('--tint', CARS[pick.car].tint);
  for (const b of $('cars').children) b.setAttribute('aria-checked', b.dataset.id === pick.car);
}
label();
news.addEventListener('car', label);
addEventListener('keydown', (e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by) setCar(CAR_IDS[(CAR_IDS.indexOf(pick.car) + by + CAR_IDS.length) % CAR_IDS.length]); });

const canvas = $('stage'), renderer = new THREE.WebGPURenderer({ canvas, antialias: true, alpha: true, forceWebGL: new URLSearchParams(location.search).has('webgl') });
restore();
await Promise.all([renderer.init(), fetchCars()]);
renderer.setClearColor(0, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100), stand = new THREE.Group();
const sun = light(scene, { tint: '#FFD2A0', power: 4.5, from: [-0.5, 0.8, 0.55], sky: '#C9C4FF', ground: '#9A5A3A', soft: 1.9, reach: 8 });
scene.background = null; scene.fogNode = null;
stand.add(mesh(cyl(4.1, 4.4, 0.5, 64), paint('#FFF1D6', { rough: 0.6 }), 0, -0.25, 0), mesh(cyl(4.55, 4.7, 0.3, 64), paint('#1F2440', { rough: 0.5 }), 0, -0.5, 0));
scene.add(stand);

const still = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, speed: 0, side: 0, steer: 0, slip: 0, lateral: 0, forward: 0, boost: 0, yaw: 0, grounded: true };
let car = null, turn = 0.75, drag = null, spin = 0.35;
function change() { car?.dispose(); car = buildCar(pick.car); car.root.removeFromParent(); stand.add(car.root); car.springs.kick(-2.2); }
change();
news.addEventListener('car', change);
canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { if (drag !== null) { spin = (e.clientX - drag) * 0.6; turn += (e.clientX - drag) * 0.01; drag = e.clientX; } });
for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { drag = null; });
function fit() {
  const { clientWidth: w, clientHeight: h } = canvas;
  renderer.setPixelRatio(Math.min(devicePixelRatio, Q.level ? 1.5 : 1));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const far = 15.5 * Math.max(1, 1.25 / camera.aspect);
  camera.position.set(0, far * 0.3, far); camera.lookAt(0, 0.75, 0);
  camera.updateProjectionMatrix();
}
new ResizeObserver(fit).observe(canvas);
fit();
let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (drag === null) { spin += (0.35 - spin) * (1 - Math.exp(-2.5 * dt)); turn += spin * dt; }
  still.steer = Math.sin(now / 900) * 0.6;
  stand.rotation.y = turn;
  car.update(still, {}, dt);
  sun.follow(0, 0);
  renderer.render(scene, camera);
});
