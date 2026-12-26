// How much the computer has to do. Picked by itself, changed by watching the frame rate, or set by the player.
export const LEVELS = [
  // pixels: most pixels drawn, in millions. live: redraw shadows every frame, cars included. samples: edge smoothing.
  // sharp: most pixels drawn for each pixel of the screen, along a side. mirror: size of the reflections in the road. rays: steps of the light shafts.
  { name: 'Low', pixels: 0.75, sharp: 1, shadow: 1024, live: false, samples: 0, bloom: false, ao: false, dof: false, bits: 0.35, mirror: 0, rays: 0 },
  { name: 'Medium', pixels: 1.35, sharp: 1, shadow: 2048, live: false, samples: 4, bloom: true, ao: false, dof: false, bits: 0.7, mirror: 0, rays: 0 },
  { name: 'High', pixels: 3.7, sharp: 1, shadow: 4096, live: true, samples: 4, bloom: true, ao: true, dof: true, bits: 1, mirror: 0.35, rays: 0 },
  { name: 'Ultra', pixels: 6.5, sharp: 1.5, shadow: 4096, live: true, samples: 4, bloom: true, ao: true, dof: true, bits: 1.7, mirror: 0.5, rays: 32 },
];
const TOP = LEVELS.length - 1, SLOW = 22, QUICK = 10, CAP = 2 * 864e5; // milliseconds for a picture: too much for this level, and little enough to try the next. CAP: how long we remember that a level was too much
const KEY = 'tilt-graphics', FIT = 'tilt-graphics-fit';
export const Q = { level: 1, auto: true, ...LEVELS[1] };
export function setLevel(level) { Object.assign(Q, { level }, LEVELS[level]); }

/** A first guess from the name of the graphics chip. Measuring has the last word. */
export function guess(name = '', cores = 4) {
  const n = name.toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(n)) return 0;
  if (/rtx [2-9]\d{3}|rx [67-9]\d{3}|arc\(tm\) b\d|apple m\d (max|ultra)/.test(n)) return 3;
  if (/rtx|radeon rx|rx 5\d{2,3}|gtx 1[0-9]{3}|arc\(tm\) a\d|apple m\d pro|nvidia/.test(n)) return 2;
  if (/iris|apple|radeon|780m|680m|arc/.test(n)) return 1;
  return cores >= 12 && !/intel|uhd|hd graphics|mali|adreno/.test(n) ? 1 : 0;
}
export function chipName() {
  const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' }), info = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return name;
}
/** The level for a computer that needs ms for one picture. top: never higher, because that proved too much while driving. */
export function fitting(level, ms, top = TOP) {
  if (ms > SLOW && level > 0) return Math.max(0, level - (ms > SLOW * 3 ? 2 : 1)); // a little slow is solved by drawing fewer pixels
  return ms < QUICK && level < top ? level + 1 : level;
}
let chip = '';
const known = () => { try { const f = JSON.parse(localStorage.getItem(FIT)); return f?.chip === chip && LEVELS[f.level] ? { ...f, top: Date.now() - f.at < CAP ? f.top : TOP } : null; } catch { return null; } };
/** Remember what suits this computer, so the next visit starts right. */
export function learn(level, top = known()?.top ?? TOP) { try { localStorage.setItem(FIT, JSON.stringify({ chip, level, top, at: Date.now() })); } catch { /* measured again next time */ } }
/** The graphics chip gave up. Start the page again, one level lower; if that happens again soon, on the older and calmer WebGL. The race waits: see lastRoom. */
export function startAgain() {
  const url = new URL(location.href), before = Number(sessionStorage.getItem('tilt-lost') ?? 0);
  if (Date.now() - before < 60_000) url.searchParams.set('webgl', '');
  sessionStorage.setItem('tilt-lost', Date.now());
  if (Q.auto) learn(Math.max(0, Q.level - 1), Math.max(0, Q.level - 1));
  location.replace(url);
}
export const highest = () => known()?.top ?? TOP;
/** what: 'auto' or a level number. */
export function choose(what) {
  try { localStorage.setItem(KEY, what); } catch { /* not remembered */ }
  Q.auto = what === 'auto';
  if (Q.auto) chip ||= chipName();
  setLevel(Q.auto ? known()?.level ?? guess(chip, navigator.hardwareConcurrency) : Number(what));
}
export function restore() {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* not remembered */ }
  const asked = new URLSearchParams(location.search).get('graphics');
  if (asked && LEVELS[asked]) { Q.auto = false; setLevel(Number(asked)); } else choose(saved && (saved === 'auto' || LEVELS[saved]) ? saved : 'auto');
}
