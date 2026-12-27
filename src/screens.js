// Everything on the page that is not the 3D view. Knows no rules: it shows what it is told and reports clicks.
import { Vector3 } from 'three/webgpu';
import { CARS } from './cars/index.js';
import { MAPS } from './maps/index.js';
import { clockText } from './race.js';
import { KMH } from './track-facts.js';

export const $ = (id) => document.getElementById(id);
const all = (q) => [...document.querySelectorAll(q)];
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const tint = (el, car) => { el.style.setProperty('--tint', CARS[car].tint); return el; };
export const nth = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;

export function goTo(screen) { document.body.dataset.screen = screen; document.activeElement?.blur(); }
export const screen = () => document.body.dataset.screen;

let toastTimer;
export function toast(text, ms = 1300) {
  const t = $('toast');
  t.textContent = text; t.classList.remove('on'); t.style.animationDuration = `${ms}ms`; void t.offsetWidth; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}

/** What the host picked, in the room. */
export function showSetup({ map, car, laps, rivals }) {
  for (const e of all('.car-name')) { e.textContent = CARS[car].name; tint(e, car); }
  for (const e of all('output.laps')) e.textContent = laps;
  for (const e of all('output.rivals')) e.textContent = rivals;
  for (const e of all('output.map')) e.textContent = MAPS[map].name;
}

/** Who the room is waiting for. The same rule as in net/race-hub.mjs: a wheel for everyone, and everyone but the host ready. */
const waitingFor = (s) => s.seats.filter((p) => !p.bot && p.here && (!p.wheel || (!p.ready && p.id !== s.leader)));
const stateOf = (p, s) => (!p.here ? ['off', 'Lost connection'] : p.bot ? ['bot', 'Computer'] : !p.wheel ? ['wait', 'Needs a phone'] : p.ready || p.id === s.leader ? ['set', 'Ready'] : [p.wheel === 'phone' ? 'phone' : 'keys', p.wheel === 'phone' ? 'Phone connected' : 'Keyboard']);

/** do: { car(by), kick(id) }: what the buttons on the cards do. */
export function showLobby(room, leads, now, act) {
  const s = room.state, me = room.me, people = s.seats.filter((p) => !p.bot), busy = s.phase !== 'lobby', best = Math.max(1, ...s.seats.map((p) => p.points));
  document.body.classList.toggle('public', s.open);
  $('room-label').textContent = s.open ? 'Public room' : 'Room code';
  $('room-number').textContent = `${s.code.slice(0, 3)} ${s.code.slice(3)}`;
  $('room-help').textContent = s.open ? '' : `Friends open ${location.host}, choose Multiplayer and type this code.`;
  const cards = s.seats.map((p) => {
    const [kind, words] = stateOf(p, s), mine = p.id === s.you;
    const card = tint(make('li', { className: `${kind}${mine ? ' me' : ''}` }, make('img', { src: `/cars/${p.car}.webp`, alt: CARS[p.car].name }), make('b', { textContent: p.name }), make('em', { textContent: words })), p.car);
    if (p.id === s.leader && !s.open) card.append(make('small', { textContent: 'Host' }));
    if (p.points) card.append(make('strong', { className: p.points === best ? 'top' : '', textContent: `${p.points} pts` }));
    if (mine && !busy) card.append(...[[-1, '◀', 'Previous car'], [1, '▶', 'Next car']].map(([by, textContent, label]) => { const b = make('button', { type: 'button', className: by < 0 ? 'before' : 'after', textContent, onclick: () => act.car(by) }); b.ariaLabel = label; return b; }));
    else if (leads && !p.bot && !s.open) { const b = make('button', { type: 'button', className: 'kick', textContent: '×', title: `Remove ${p.name}`, onclick: () => act.kick(p.id) }); b.ariaLabel = b.title; card.append(b); }
    return card;
  });
  while (cards.length < 8) cards.push(make('li', { className: 'free' }, make('b', { textContent: 'Free seat' })));
  // Rebuilt only when something changed, so a button never vanishes under the mouse.
  const key = JSON.stringify([s.seats, s.leader, busy, leads]);
  if ($('players').dataset.key !== key) { $('players').dataset.key = key; $('players').replaceChildren(...cards); }
  if (!$('track-photo').src.endsWith(`/maps/${s.map}.jpg`)) $('track-photo').src = `/maps/${s.map}.jpg`;
  $('track-name').textContent = `${MAPS[s.map].name}, ${s.laps} ${s.laps === 1 ? 'lap' : 'laps'}`;
  $('track-about').textContent = MAPS[s.map].about;
  $('leader-rows').hidden = !leads || busy;
  const late = s.open ? [] : waitingFor(s), others = late.filter((p) => p !== me), names = others.map((p) => p.name).join(' and '), go = $('ready');
  go.hidden = busy;
  go.disabled = !s.open && (!me?.wheel || (leads && late.length > 0));
  go.textContent = !s.open && !me?.wheel ? 'Connect your phone' : leads ? (late.length ? 'Waiting for friends' : 'Start race') : me?.ready ? 'Ready!' : 'I am ready';
  go.classList.toggle('on', !leads && !!me?.ready);
  const auto = s.autoAt ? Math.max(0, Math.ceil((s.autoAt - now) / 1000)) : 0;
  $('lobby-news').textContent = busy ? (s.phase === 'results' ? 'The last race just ended. The next one starts soon.' : 'A race is on. You are in the next one.')
    : s.open ? (auto ? `Starts by itself in ${auto} s` : people.length === 1 ? 'Looking for others. You can start with computer rivals any time.' : '')
    : !me?.wheel ? 'Scan the code with your phone. It becomes your steering wheel.'
    : others.length ? `Waiting for ${names}` : leads ? (people.length === 1 ? 'Share the code with your friends, or start against the computer.' : 'Everyone is ready.') : me.ready ? 'The host starts the race.' : 'Press the button when you are ready.';
}

const line = (n, { name, car, time, best, mine, top, note, won, points }) => tint(make('li', { className: mine ? 'me' : '' }, make('b', { textContent: n }), make('i'), make('span', { textContent: name }), make('small', { textContent: points ? `+${won} = ${points} pts` : best ? `best lap ${clockText(best)}` : '' , className: top ? 'top' : '' }), make('span', { textContent: time ? clockText(time) : note ?? 'still driving' })), car);
/** won, points: from this race, and in all since the room opened. */
export function showTable(rows) {
  const top = Math.min(...rows.map((r) => r.best || Infinity));
  $('table').className = '';
  $('table').replaceChildren(...rows.map((r, i) => line(i + 1, { ...r, top: r.best === top })));
}
export function showLaps(times) {
  $('table').className = 'lapse';
  $('table').replaceChildren(...times.map((t, i) => make('li', { className: t === Math.min(...times) ? 'me' : '' }, make('span', { textContent: `Lap ${i + 1}` }), make('span', { textContent: clockText(t) }))));
}

const cells = [...$('cells').children], lights = [...$('lights').children];
export function lightsUp(n) { $('lights').className = 'on'; lights.forEach((l, i) => { l.className = i < n ? 'red' : ''; }); }
export function lightsGo() { for (const l of lights) l.className = 'green'; $('lights').className = ''; }
export function lightsOut() { $('lights').className = ''; for (const l of lights) l.className = ''; }

/** What changes all the time during a race. Called ten times a second. */
export function showHud({ race, car, laps, order, me, best, gap, finished }) {
  $('lap').textContent = laps === Infinity ? `Lap ${race.lap}` : `Lap ${Math.min(race.lap, laps)}/${laps}`;
  $('clock').textContent = race.phase === 'lights' ? '0:00.00' : race.phase === 'done' ? clockText(race.clock) : clockText(race.clock - race.lapStart);
  $('last').textContent = best ? `Best ${clockText(best)}` : '';
  document.body.classList.toggle('boosting', car.boost > 0);
  cells.forEach((el, i) => { const f = Math.min(1, Math.max(0, car.nitro - i)); el.style.setProperty('--full', `${f * 100}%`); el.classList.toggle('ready', f === 1); });
  $('gap').textContent = gap === null ? '' : `${gap < 0 ? '−' : '+'}${Math.abs(gap).toFixed(2)}`;
  $('gap').className = gap < 0 ? 'ahead' : 'behind';
  document.body.classList.toggle('alone', order.length < 2);
  $('pace').style.setProperty('--full', `${Math.min(1, car.nitro / 3) * 100}%`);
  if (order.length < 2) return;
  const n = order.indexOf(me) + 1, text = nth(n);
  if ($('place').dataset.n !== String(n)) { $('place').dataset.n = n; $('place').replaceChildren(String(n), make('sup', { textContent: text.slice(String(n).length) })); $('pace-place').textContent = n; }
  const key = order.map((r) => r.id).join() + finished.length;
  if ($('order').dataset.key !== key) { $('order').dataset.key = key; $('order').replaceChildren(...order.map((r) => tint(make('li', { className: r === me ? 'me' : '' }, make('i'), make('span', { textContent: `${finished.includes(r.id) ? '⚑ ' : ''}${r.name}` })), r.car))); }
}
/** The speed stands beside the car, where your eyes are. */
const beside = new Vector3(), right = new Vector3();
export function showSpeed(car, root, camera) {
  $('speed').textContent = Math.round(Math.hypot(car.vx, car.vz) * KMH);
  beside.copy(root.position).addScaledVector(right.setFromMatrixColumn(camera.matrixWorld, 0), -3.3); beside.y += 2.3; beside.project(camera);
  const x = Math.max(130, (beside.x + 1) / 2 * innerWidth), y = Math.min(innerHeight - 90, Math.max(150, (1 - beside.y) / 2 * innerHeight)); $('pace').style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-100%, -50%)`;
}
/** The drift counter: shown while sliding, and until the chain is banked or lost. */
export function showDrift(score, car) {
  const on = score.points > 60;
  $('drift').classList.toggle('on', on);
  if (!on) return;
  $('drift-name').textContent = score.name;
  $('drift-points').textContent = (Math.round(score.points / 10) * 10).toLocaleString('en');
  $('drift-times').textContent = `× ${score.times}`;
  $('drift').style.setProperty('--full', `${car.drift ? car.charge * 100 : 0}%`);
  $('drift').style.setProperty('--heat', car.charge > 0.95 ? '#ff4fa0' : car.charge > 0.65 ? '#ffc53d' : '#7fe3ff');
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
