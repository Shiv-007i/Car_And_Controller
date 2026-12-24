import film from '../film.webm?url';
import { $ } from './site.js';

const old = new URLSearchParams(location.search).get('race'); // invitations sent before the pages were split
if (/^\d{6}$/.test(old ?? '')) location.replace(`/multiplayer?room=${old}`);

if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData) {
  $('film').src = film;
  $('film').play().catch(() => { /* the still picture stays */ });
}
