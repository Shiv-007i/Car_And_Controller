// The choice of graphics on the pages before the race.
import { Q, choose, restore } from '../quality.js';

restore();
const box = document.getElementById('graphics');
box.value = Q.auto ? 'auto' : String(Q.at);
if (Q.auto) box.options[0].textContent = `Auto (${Q.name})`;
box.onchange = () => { choose(box.value === 'auto' ? 'auto' : Number(box.value)); box.options[0].textContent = Q.auto ? `Auto (${Q.name})` : 'Auto'; };
