import { loadBest } from '../ghost.js';
import { MAPS } from '../maps/index.js';
import { drawing, facts } from '../track-facts.js';
import { $, CARS, clockText, make } from './site.js';

const bests = Object.values(MAPS).map((m) => ({ m, best: loadBest(m.id) })), set = bests.filter((b) => b.best).length;
$('sum').textContent = set ? `You have a time on ${set} of ${bests.length} tracks. Your ghost drives your best lap again, so you can chase it.` : 'Drive a lap alone and your ghost will be waiting to race you.';
$('records').append(...bests.map(({ m, best }) => {
  const go = make('a', { href: `/race?track=${m.id}&best`, className: best ? 'go hot' : 'go', textContent: best ? 'Chase your ghost' : 'Set a time' });
  return make('li', { className: best ? '' : 'empty' }, make('img', { src: `/maps/${m.id}.jpg`, alt: '' }), drawing(m.id),
    make('div', {}, make('b', { textContent: m.name }), make('span', { textContent: `${facts(m.id).km.toFixed(1)} km, ${facts(m.id).corners} corners` })),
    make('div', { className: 'time' }, make('b', { textContent: best ? clockText(best.time) : 'No time yet' }), make('span', { textContent: best ? CARS[best.car]?.name ?? '' : '' })), go);
}));
// The phone's big button starts the last track you beat, or the first one still empty.
const main = document.querySelector('#records .go.hot') ?? document.querySelector('#records .go');
main.dataset.main = main.textContent;
