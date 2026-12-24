import sharp from '../film-4k.webm?url';
import light from '../film.mp4?url';
import { $ } from './site.js';

const old = new URLSearchParams(location.search).get('race'); // invitations sent before the pages were split
if (/^\d{6}$/.test(old ?? '')) location.replace(`/multiplayer?room=${old}`);

/** 4K is for screens that show the difference and chips that play it without effort. */
async function canSharp() {
  if (Math.max(screen.width, screen.height) * devicePixelRatio < 1900) return false;
  try {
    const can = await navigator.mediaCapabilities.decodingInfo({ type: 'file', video: { contentType: 'video/webm; codecs="av01.0.12M.10"', width: 3840, height: 2160, bitrate: 14e6, framerate: 30 } });
    return can.supported && can.smooth && can.powerEfficient;
  } catch { return false; }
}
const once = (el, type) => new Promise((done) => el.addEventListener(type, done, { once: true }));
/** The light film starts at once. The 4K one loads out of sight and takes over at the same moment of the story, so a slow line never freezes the page. */
async function show() {
  const now = $('film');
  now.src = light;
  await now.play();
  if (!await canSharp()) return;
  const next = now.cloneNode();
  next.removeAttribute('poster');
  next.preload = 'auto';
  next.style.opacity = 0;
  next.src = sharp;
  now.after(next);
  await once(next, 'canplaythrough');
  next.currentTime = (now.currentTime + 0.15) % next.duration;
  await once(next, 'seeked');
  await next.play();
  next.style.opacity = '';
  setTimeout(() => { now.remove(); now.removeAttribute('src'); now.load(); }, 700);
}
if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData) show().catch(() => { /* what is on screen stays */ });
