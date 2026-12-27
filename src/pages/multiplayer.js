import { lastRoom } from '../net/room.js';
import { $, choose, pick } from './site.js';

const WHY = { room: 'There is no room with that code. Check it with your friend.', full: 'That room is full.', busy: 'All rooms are in use. Try again in a minute.', lost: 'The connection was lost.', elsewhere: 'You opened this room somewhere else.', kicked: 'The host removed you from the room.' };
const asked = new URLSearchParams(location.search), room = asked.get('room'), why = asked.get('why');
if (Object.hasOwn(WHY, why ?? '')) $('news').textContent = WHY[why];
const last = lastRoom.get();
if (last && !room && why !== 'kicked') { $('invited').hidden = false; $('invited').href = `/race?room=${last.room}&back`; $('invited').dataset.main = 'Back to your room'; $('invited').firstElementChild.textContent = 'Back to your room'; $('invited-to').textContent = `Room ${last.room.slice(0, 3)} ${last.room.slice(3)} still has your seat`; }
if (/^\d{6}(\d\d)?$/.test(room ?? '')) {
  $('invited').hidden = false; $('invited').href = `/race?room=${room}`; $('invited').dataset.main = 'Join your friend';
  $('invited-to').textContent = `Room ${room.slice(0, 3)} ${room.slice(3)}`;
  $('create').classList.remove('hot'); delete $('create').dataset.main;
}
$('name').value = pick.name;
$('name').oninput = () => choose({ name: $('name').value.trim() });
$('number').oninput = () => { const n = $('number').value.replace(/\D/g, '').slice(0, 8); $('number').value = n.length > 3 ? `${n.slice(0, 3)} ${n.slice(3)}` : n; };
$('enter').onsubmit = (e) => { e.preventDefault(); const n = $('number').value.replace(/\D/g, ''); if (n.length === 6 || n.length === 8) location.href = `/race?room=${n}`; else $('news').textContent = 'Type the whole number your friend sees.'; };
