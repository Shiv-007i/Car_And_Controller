import { loadBest } from '../ghost.js';
import { MAPS } from '../maps/index.js';
import './graphics.js';
import { drawing, facts } from '../track-facts.js';
import { $, CARS, choose, clockText, make, news, pick, steps } from './site.js';

$('tracks').append(...Object.values(MAPS).map((m) => {
  const { km, corners } = facts(m.id), best = loadBest(m.id)?.time;
  const card = make('button', { type: 'button', className: 'track', onclick: () => { choose({ map: m.id }); show(); } },
    make('span', { className: 'photo' }, make('img', { src: `/maps/${m.id}.jpg`, alt: '' }), drawing(m.id)),
    make('b', { textContent: m.name }), make('span', { className: 'about', textContent: m.about }),
    make('span', { className: 'facts', textContent: `${km.toFixed(1)} km, ${corners} corners${best ? `, your best ${clockText(best)}` : ''}` }));
  card.setAttribute('role', 'radio');
  card.dataset.id = m.id;
  card.ondblclick = () => $('setup').requestSubmit();
  return card;
}));
function show() {
  for (const c of $('tracks').children) c.setAttribute('aria-checked', c.dataset.id === pick.map);
  $('picked').textContent = MAPS[pick.map].name;
  $('your-car').textContent = `in the ${CARS[pick.car].name}. Change car`;
  $('your-car').style.setProperty('--tint', CARS[pick.car].tint);
  $('laps').textContent = pick.laps; $('rivals').textContent = pick.rivals;
}
steps('laps', (by) => { choose({ laps: pick.laps + by }); show(); });
steps('rivals', (by) => { choose({ rivals: pick.rivals + by }); show(); });
$('setup').onsubmit = (e) => { e.preventDefault(); location.href = `/race?track=${pick.map}`; };
news.addEventListener('car', show);
show();
