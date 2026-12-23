// Everything on the page that is not the 3D view. Knows no rules: it shows what it is told and reports clicks.
import { CARS } from './cars/index.js';
import { MAPS } from './maps/index.js';
import { clockText } from './race.js';

export const $ = (id) => document.getElementById(id);
const all = (q) => [...document.querySelectorAll(q)];
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const tint = (el, car) => { el.style.setProperty('--tint', CARS[car].tint); return el; };
const nth = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;

export function goTo(screen) { document.body.dataset.screen = screen; document.activeElement?.blur(); }
export const screen = () => document.body.dataset.screen;

let toastTimer;
export function toast(text, ms = 1300) {
  const t = $('toast');
  t.textContent = text; t.classList.remove('on'); t.style.animationDuration = `${ms}ms`; void t.offsetWidth; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}

/** The track cards. pick(id) is called on a click. */
export function buildTracks(pick) {
  $('tracks').replaceChildren(...Object.values(MAPS).map((m) => {
    const b = make('button', { type: 'button', className: 'track', title: m.about, onclick: () => pick(m.id) }, make('img', { src: `/maps/${m.id}.jpg`, alt: '', loading: 'lazy' }), make('span', { textContent: m.name }), make('small'));
    b.dataset.id = m.id; b.setAttribute('role', 'radio');
    return b;
  }));
}
export function showSetup({ map, car, laps, rivals, bests }) {
  for (const b of $('tracks').children) { b.setAttribute('aria-checked', b.dataset.id === map); const best = bests?.(b.dataset.id); b.lastChild.textContent = best ? clockText(best) : ''; b.lastChild.hidden = !best; }
  for (const e of all('.car-name')) { e.textContent = CARS[car].name; tint(e, car); }
  for (const e of all('output.laps')) e.textContent = laps;
  for (const e of all('output.rivals')) e.textContent = rivals;
  for (const e of all('output.map')) e.textContent = MAPS[map].name;
}

export function showLobby(room, leads, now) {
  const s = room.state;
  $('room-label').textContent = s.open ? 'Public room' : 'Private room. Friends join with this number';
  $('room-number').textContent = `${s.code.slice(0, 3)} ${s.code.slice(3)}`;
  const seats = s.seats.map((p) => tint(make('li', { className: `${p.id === s.you ? 'me ' : ''}${p.ready ? 'set' : ''}` }, make('i', { textContent: CARS[p.car].number }), make('span', { textContent: p.name }), make('em', { textContent: !p.here ? 'lost' : p.bot ? 'computer' : p.ready ? 'ready' : p.id === s.leader ? 'host' : '' })), p.car));
  while (seats.length < 8) seats.push(make('li', { className: 'free' }, make('span', { textContent: 'Free seat' })));
  $('players').replaceChildren(...seats);
  $('track-photo').src = `/maps/${s.map}.jpg`;
  $('track-name').textContent = `${MAPS[s.map].name}, ${s.laps} ${s.laps === 1 ? 'lap' : 'laps'}`;
  $('track-about').textContent = MAPS[s.map].about;
  $('leader-rows').hidden = !leads;
  const people = s.seats.filter((p) => !p.bot).length, busy = s.phase !== 'lobby', me = room.me;
  $('ready').hidden = busy;
  $('ready').textContent = leads && people === 1 ? 'Start race' : leads ? 'Start for everyone' : me?.ready ? 'Ready!' : 'Ready';
  $('ready').classList.toggle('on', !leads && !!me?.ready);
  const auto = s.autoAt ? Math.max(0, Math.ceil((s.autoAt - now) / 1000)) : 0;
  $('lobby-news').textContent = busy ? (s.phase === 'results' ? 'The last race just ended. The next one starts soon.' : 'A race is on. You are in the next one.') : auto ? `Starts by itself in ${auto} s` : people === 1 ? (s.open ? 'Looking for others. You can start with computer rivals any time.' : 'Share the number, or start with computer rivals.') : leads ? '' : 'Waiting for the host. Press Ready when you are.';
}

const line = (n, { name, car, time, best, mine, top, note }) => tint(make('li', { className: mine ? 'me' : '' }, make('b', { textContent: n }), make('i'), make('span', { textContent: name }), make('small', { textContent: best ? `best lap ${clockText(best)}` : '' , className: top ? 'top' : '' }), make('span', { textContent: time ? clockText(time) : note ?? 'still driving' })), car);
export function showTable(rows) {
  const top = Math.min(...rows.map((r) => r.best || Infinity));
  $('table').className = '';
  $('table').replaceChildren(...rows.map((r, i) => line(i + 1, { ...r, top: r.best === top })));
}
export function showLaps(times, record) {
  $('table').className = 'lapse';
  $('table').replaceChildren(...times.map((t, i) => make('li', { className: t === Math.min(...times) ? 'me' : '' }, make('span', { textContent: `Lap ${i + 1}${t === record ? ', new record' : ''}` }), make('span', { textContent: clockText(t) }))));
}

const cells = [...$('cells').children], lights = [...$('lights').children];
export function lightsUp(n) { $('lights').className = 'on'; lights.forEach((l, i) => { l.className = i < n ? 'red' : ''; }); }
export function lightsGo() { for (const l of lights) l.className = 'green'; $('lights').className = ''; }
export function lightsOut() { $('lights').className = ''; for (const l of lights) l.className = ''; }

/** What changes all the time during a race. Called ten times a second. */
export function showHud({ race, car, laps, order, me, best, gap, finished }) {
  $('lap').textContent = laps === Infinity ? `Lap ${race.lap}` : `Lap ${Math.min(race.lap, laps)}/${laps}`;
  $('clock').textContent = race.phase === 'lights' ? '0:00.00' : race.phase === 'done' ? clockText(race.clock) : clockText(race.clock - race.lapStart);
  $('clock').classList.toggle('void', race.missed);
  $('last').textContent = best ? `Best ${clockText(best)}` : '';
  document.body.classList.toggle('boosting', car.boost > 0);
  cells.forEach((el, i) => { const f = Math.min(1, Math.max(0, car.nitro - i)); el.style.setProperty('--full', `${f * 100}%`); el.classList.toggle('ready', f === 1); });
  $('gap').textContent = gap === null ? '' : `${gap < 0 ? '−' : '+'}${Math.abs(gap).toFixed(2)}`;
  $('gap').className = gap < 0 ? 'ahead' : 'behind';
  document.body.classList.toggle('alone', order.length < 2);
  if (order.length < 2) return;
  const n = order.indexOf(me) + 1, text = nth(n);
  if ($('place').dataset.n !== String(n)) { $('place').dataset.n = n; $('place').replaceChildren(String(n), make('sup', { textContent: text.slice(String(n).length) })); }
  const key = order.map((r) => r.id).join() + finished.length;
  if ($('order').dataset.key !== key) { $('order').dataset.key = key; $('order').replaceChildren(...order.map((r) => tint(make('li', { className: r === me ? 'me' : '' }, make('i'), make('span', { textContent: `${finished.includes(r.id) ? '⚑ ' : ''}${r.name}` })), r.car))); }
}
export function showSpeed(car) {
  $('speed').textContent = Math.round(Math.hypot(car.vx, car.vz) * 2);
  $('drift').classList.toggle('on', car.drift !== 0);
  if (!car.drift) return;
  $('drift').firstChild.textContent = `Drift ${car.driftTime.toFixed(1)}s`;
  $('drift').style.setProperty('--full', `${car.charge * 100}%`);
  $('drift').style.setProperty('--heat', car.charge > 0.8 ? '#ff4fa0' : '#7fe3ff');
}

/** The little map: the road is drawn once, the cars again and again. */
export class MiniMap {
  constructor(track) {
    const xs = track.at.map((p) => p.x), zs = track.at.map((p) => p.z), [a, b, c, d] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const { width: W, height: H } = $('map'), k = Math.min((W - 36) / (b - a), (H - 36) / (d - c));
    this.spot = (x, z) => [W / 2 + (x - (a + b) / 2) * k, H / 2 + (z - (c + d) / 2) * k];
    this.road = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const g = this.road.getContext('2d');
    g.lineJoin = 'round';
    for (const [w, ink] of [[19, '#1f2440cc'], [10, '#fff1d6']]) { g.beginPath(); track.at.forEach((p, i) => { if (i % 3 === 0) g.lineTo(...this.spot(p.x, p.z)); }); g.closePath(); g.lineWidth = w; g.strokeStyle = ink; g.stroke(); }
    const s = track.get(0), [x, y] = this.spot(s.x, s.z);
    g.fillStyle = '#ff6b4a'; g.fillRect(x - 3, y - 9, 6, 18);
  }
  draw(racers, me) {
    const g = $('map').getContext('2d');
    g.clearRect(0, 0, 360, 260);
    g.drawImage(this.road, 0, 0);
    for (const r of [...racers.filter((r) => r !== me), me]) {
      if (!r || r.seen.x === undefined) continue;
      const [x, y] = this.spot(r.seen.x, r.seen.z);
      g.beginPath(); g.arc(x, y, r === me ? 11 : 8, 0, 7);
      g.fillStyle = r.kind === 'ghost' ? '#7fe3ff99' : CARS[r.car].tint; g.fill();
      g.lineWidth = r === me ? 4 : 2; g.strokeStyle = r === me ? '#fff' : '#1f2440'; g.stroke();
    }
  }
}

/** Names floating over the other cars. */
export class Tags {
  #pool = [];
  draw(racers, me, camera) {
    let n = 0;
    for (const r of racers) {
      if (r === me || r.kind === 'ghost' || r.seen.x === undefined || !r.model.root.visible) continue;
      const v = r.model.root.position.clone(), far = v.distanceTo(camera.position);
      if (far > 130) continue;
      v.y += 3.6;
      v.project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) continue;
      const el = this.#pool[n] ??= $('tags').appendChild(document.createElement('span')), size = Math.max(0.55, Math.min(1, 26 / far));
      if (el.textContent !== r.name) el.textContent = r.name;
      tint(el, r.car);
      el.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px, ${((1 - v.y) / 2) * innerHeight}px) translate(-50%, -100%) scale(${size})`;
      el.style.opacity = Math.min(1, (130 - far) / 50);
      el.hidden = false;
      n++;
    }
    for (; n < this.#pool.length; n++) this.#pool[n].hidden = true;
  }
}
