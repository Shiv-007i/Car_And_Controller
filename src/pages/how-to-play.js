import { choose, restore, Q } from '../quality.js';
import { $ } from './site.js';

restore();
$('graphics').value = Q.auto ? 'auto' : String(Q.level);
$('graphics').onchange = () => choose($('graphics').value === 'auto' ? 'auto' : Number($('graphics').value));
