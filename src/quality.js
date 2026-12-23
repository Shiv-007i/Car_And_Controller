// How much the computer has to do. Picked by itself, changed by watching the frame rate, or set by the player.
export const LEVELS = [
  // pixels: most pixels drawn, in millions. live: redraw shadows every frame, cars included. samples: edge smoothing.
  { name: 'Low', pixels: 0.75, shadow: 1024, live: false, samples: 0, bloom: false, ao: false, dof: false, bits: 0.35 },
  { name: 'Medium', pixels: 1.35, shadow: 2048, live: false, samples: 4, bloom: true, ao: false, dof: false, bits: 0.7 },
  { name: 'High', pixels: 2.6, shadow: 4096, live: true, samples: 4, bloom: true, ao: true, dof: true, bits: 1 },
];
const KEY = 'tilt-graphics';
export const Q = { level: 1, auto: true, ...LEVELS[1] };
export function setLevel(level) { Object.assign(Q, { level }, LEVELS[level]); }

/** A first guess from the name of the graphics chip. The frame rate has the last word. */
export function guess(name = '', cores = 4) {
  const n = name.toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(n)) return 0;
  if (/rtx|radeon rx|rx [5-9]\d{3}|gtx 1[0-9]{3}|arc\(tm\) [ab]\d|apple m\d (pro|max|ultra)|nvidia/.test(n)) return 2;
  if (/iris|apple|radeon|780m|680m|arc/.test(n)) return 1;
  return cores >= 12 && !/intel|uhd|hd graphics|mali|adreno/.test(n) ? 1 : 0;
}
export function chipName() {
  const gl = document.createElement('canvas').getContext('webgl2'), info = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return name;
}
/** what: 'auto' or a level number. */
export function choose(what) {
  try { localStorage.setItem(KEY, what); } catch { /* not remembered */ }
  Q.auto = what === 'auto';
  setLevel(Q.auto ? guess(chipName(), navigator.hardwareConcurrency) : Number(what));
}
export function restore() {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* not remembered */ }
  const asked = new URLSearchParams(location.search).get('graphics');
  if (asked && LEVELS[asked]) { Q.auto = false; setLevel(Number(asked)); } else choose(saved && (saved === 'auto' || LEVELS[saved]) ? saved : 'auto');
}
