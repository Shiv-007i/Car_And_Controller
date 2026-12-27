// The card with the QR code. The same on every page: it says how to connect a phone, or that one is connected.
import { serverOf } from '../kit/where.js';
const $ = (id) => document.getElementById(id);

/** changed(on): a phone joined or left. */
export function phoneCard(phones, changed = () => {}) {
  const set = (on) => { document.body.classList.toggle('with-phone', on); changed(on); };
  phones.addEventListener('join', () => set(true));
  phones.addEventListener('leave', () => set(false));
  phones.addEventListener('quiet', () => set(false)); // the code shows again, for another try
  phones.addEventListener('back', () => set(true));
  phones.addEventListener('busy', () => { $('link').textContent = 'Too many phones are connected right now. You can still drive with the keyboard.'; });
  phones.addEventListener('room', (e) => show(e.detail.room).catch(() => { $('link').textContent = 'The game server is not answering. Reload the page to try again.'; }));
  $('free').onclick = () => phones.free(0);
  if (phones.seats.size) set(true); // a phone can be quicker than the page
}

/** In a room of friends its code works on the phone too, so nobody has to deal with two. */
export function roomCode(code) { $('code-name').textContent = 'type'; $('code').textContent = `${code.slice(0, 3)} ${code.slice(3)}`; $('code').dataset.room = 'yes'; }

async function show(code) {
  const { online, links } = await (await fetch(`${serverOf(code)}/api/join?room=${encodeURIComponent(code)}`)).json();
  let i = 0;
  const put = () => { $('qr').innerHTML = links[i].qr; $('link').textContent = online ? '' : links[i].link; };
  if (!links.length) { $('link').textContent = 'This computer is not on a network. Connect to Wi-Fi and reload.'; return; }
  $('warning').hidden = online; $('typed').hidden = !online;
  $('site').textContent = `${location.host}/play`; if (!$('code').dataset.room) $('code').textContent = code;
  $('other').hidden = links.length < 2;
  $('other').onclick = () => { i = (i + 1) % links.length; put(); };
  put();
}
