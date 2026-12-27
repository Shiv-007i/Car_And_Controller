import sharp from '../film-sharp.webm?url';
import light from '../film.mp4?url';
import { $ } from './site.js';

const old = new URLSearchParams(location.search).get('race'); // invitations sent before the pages were split
if (/^\d{6}(\d\d)?$/.test(old ?? '')) location.replace(`/multiplayer?room=${old}`);

/** The sharp film is for screens that show the difference and chips that play it without effort. */
async function canSharp() {
  if (Math.max(screen.width, screen.height) * devicePixelRatio < 1900) return false;
  try {
    const can = await navigator.mediaCapabilities.decodingInfo({ type: 'file', video: { contentType: 'video/webm; codecs="av01.0.12M.10"', width: 2560, height: 1440, bitrate: 5e6, framerate: 60 } });
    return can.supported && can.smooth && can.powerEfficient;
  } catch { return false; }
}
const PATIENCE = 12_000; // how long the sharp film may take before it can play without a stop
/** One film for each visitor: the still picture stays until it can play without a stop. If the line is too slow for the sharp one, the light one comes instead. */
async function show() {
  const film = $('film'), ready = (src) => new Promise((done) => { film.preload = 'auto'; film.src = src; film.addEventListener('canplaythrough', () => done(true), { once: true }); if (src === sharp) setTimeout(done, PATIENCE, false); });
  if (!await canSharp() || !await ready(sharp)) await ready(light);
  await film.play();
}
if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData && !/2g|3g/.test(navigator.connection?.effectiveType ?? '')) show().catch(() => { /* what is on screen stays */ });
