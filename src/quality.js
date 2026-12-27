// How much the computer has to do. Picked by itself, changed by watching the frame rate, or set by the player.
export const LEVELS = [
  // pixels: most pixels drawn, in millions. live: redraw shadows every frame, cars included. samples: edge smoothing.
  // sharp: most pixels drawn for each pixel of the screen, along a side. mirror: size of the reflections in the road. rays: steps of the light shafts.
  { name: 'Low', pixels: 0.75, sharp: 1, shadow: 1024, live: false, samples: 0, bloom: false, ao: false, dof: false, bits: 0.35, mirror: 0, rays: 0 },
  { name: 'Medium', pixels: 1.35, sharp: 1, shadow: 2048, live: false, samples: 4, bloom: true, ao: false, dof: false, bits: 0.7, mirror: 0, rays: 0 },
  { name: 'High', pixels: 3.7, sharp: 1, shadow: 4096, live: true, samples: 4, bloom: true, ao: true, dof: true, bits: 1, mirror: 0.35, rays: 0 },
  { name: 'Ultra', pixels: 6.5, sharp: 1.5, shadow: 4096, live: true, samples: 4, bloom: true, ao: true, dof: true, bits: 1.7, mirror: 0.5, rays: 32 },
];
/** Level -1, for computers that cannot even manage Low: a third of the pixels and no cast shadows. In lists by level it counts as 0. */
const LEAST = { ...LEVELS[0], name: 'Lowest', pixels: 0.34, shadow: 512, bits: 0.12, least: true }, of = (level) => (level < 0 ? LEAST : LEVELS[level]);
const TOP = LEVELS.length - 1, SLOW = 22, QUICK = 10, CAP = 3 * 36e5; // milliseconds for a picture: too much for this level, and little enough to try the next. CAP: how long we remember that a level was too much
const KEY = 'tilt-graphics', FIT = 'tilt-graphics-fit-2';
export const Q = { level: 1, at: 1, auto: true, least: false, ...LEVELS[1] }; // at: the real level, from -1
export function setLevel(level) { Object.assign(Q, { level: Math.max(0, level), at: level, least: false }, of(level)); }

/** A first guess from the name of the graphics chip. Measuring has the last word. */
export function guess(name = '', cores = 4, modern = true) { // modern: the browser knows WebGPU
  const level = byName(name, cores);
  return modern || level > 1 ? level : Math.min(level, 0); // an old browser mostly means an old computer: start light, measuring lifts it
}
function byName(name, cores) {
  const n = name.toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(n)) return -1;
  if (/hd graphics ([2-5]\d{3}|family)?(?!\d)|gma|geforce (8|9|3[12]0m|[67]\d0m)|radeon hd/.test(n) && !/uhd/.test(n)) return -1; // ten years and older
  if (n.includes('apple gpu')) return cores > 4 ? 1 : 0; // Safari says this on every Mac, also on old Intel ones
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
/** A good chip never gets less than Medium: when such a computer is slow, something else holds it up for a while, and it gets fewer pixels instead. */
export const lowest = () => (chip && byName(chip.toLowerCase(), 8) >= 2 ? 1 : -1);
/** The level for a computer that needs ms for one picture. top: never higher, because that proved too much while driving. */
export function fitting(level, ms, top = TOP) {
  if (ms > SLOW && level > -1) return Math.max(-1, level - (ms > SLOW * 3 ? 2 : 1)); // a little slow is solved by drawing fewer pixels
  return ms < QUICK && level < top ? level + 1 : level;
}
let chip = '';
const known = () => { try { const f = JSON.parse(localStorage.getItem(FIT)); return f?.chip === chip && of(f.level) ? { ...f, top: Date.now() - f.at < CAP ? f.top : TOP } : null; } catch { return null; } };
/** Remember what suits this computer, so the next visit starts right. */
export function learn(level, top = known()?.top ?? TOP) { try { localStorage.setItem(FIT, JSON.stringify({ chip, level, top, at: Date.now() })); } catch { /* measured again next time */ } }
/** The graphics chip gave up. Start the page again, one level lower; if that happens again soon, on the older and calmer WebGL. The race waits: see lastRoom. */
export function startAgain() {
  const url = new URL(location.href), before = Number(sessionStorage.getItem('tilt-lost') ?? 0);
  if (Date.now() - before < 60_000 || Q.at <= 0) url.searchParams.set('webgl', '');
  sessionStorage.setItem('tilt-lost', Date.now());
  if (Q.auto) learn(Math.max(-1, Q.at - 1), Math.max(-1, Q.at - 1));
  location.replace(url);
}
export const highest = () => known()?.top ?? TOP;
/** what: 'auto' or a level number. */
export function choose(what) {
  try { localStorage.setItem(KEY, what); } catch { /* not remembered */ }
  Q.auto = what === 'auto';
  if (Q.auto) chip ||= chipName();
  setLevel(Q.auto ? known()?.level ?? guess(chip, navigator.hardwareConcurrency, !!navigator.gpu) : Number(what));
}
export function restore() {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* not remembered */ }
  const asked = new URLSearchParams(location.search).get('graphics');
  if (asked && of(asked)) { Q.auto = false; setLevel(Number(asked)); } else choose(saved && (saved === 'auto' || of(saved)) ? saved : 'auto');
}
