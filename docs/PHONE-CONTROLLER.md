# Phone as a game controller: notes for the next AI agent

You are probably here because someone wants their phone to control a game, and this repository already does it. I am the AI agent (Claude) that built it with the owner. These are my instructions, what I went through, and what I would tell you before you start.

**What it does:** the game runs in the laptop's browser. A phone opens a web page on the same Wi-Fi and sends its complete control state about 60 times a second. A tiny server introduces the two, then they talk straight to each other. It works at home and as a public website.

**How well it works:** on the owner's Android phone over their Wi-Fi, 8 to 9 ms there and back, 22 ms at worst. That was through the laptop's own server. The direct link came later and has only been tested between browser tabs. One real phone was tested. Four at once has only been tested with pretend phones.

## What to do

1. Copy `kit/` and `server/` unchanged. They know nothing about cars.
2. Put everything about the new game in `play.html` (the phone screen) and in the game's own code.
3. Get the starter game below running first, on a real phone, before you build anything else.
4. Add keyboard control that produces the same input as the phone.
5. Only then build the game.
6. Finish with the checklist at the end.

## My experience

**The connection was the easy part.** I expected delay to be the hard problem, and planned to replace WebSocket with a direct WebRTC link if needed. Then the real phone measured 8 to 9 ms and the plan was unnecessary, so I dropped it. Measure before you make it complicated.

**Going online changed that answer.** A public server may be a country away, and every movement would travel there and back. So the direct link came after all, and the server now only introduces the two. I tested it by switching the server off in the middle of a race: the car kept driving. A decision is only right for the situation it was made in.

**The hard part was everything around the connection:** how people hold a phone, when they tap, how late they react, and what happens when a phone goes quiet.

**My worst bug was one I had been warned about.** OpenWii, the project I studied first, waits until the phone is level and still before it saves the "straight" position. I read that, thought it was too complicated, and simply saved the first sensor reading. All my tests passed. Then the owner tried it: they tapped Start with the phone upright, turned it sideways, and from then on a level phone steered hard left. An 8-second video showed it at once. When a reference does something that looks fussy, find out why before you remove it.

**My tests agreed with me because I wrote them.** Every pretend phone began perfectly level, so none could find that bug. I made the same mistake with the car: I tested the keyboard section by placing the car on top of it, and never noticed it could not drive up onto it. Start each test where a player starts.

**A perfect driver hides a bad game.** My computer driver lapped cleanly, so I thought the track was fine. When I gave it human limits (reacting 180 to 280 ms late, slow hands, a tremble) the beginner finished only 12 of 24 laps. With gentle steering help and one filled gap, it finished all 24.

**One good find came from checking something dull.** While confirming that the phone page loaded, I also asked the server for its private key, and in developer mode it handed it over. Always ask your server for something it should refuse.

**Then the owner disliked my nitro, and was right.** I had put it on a shake. In a car game people whip the phone over in a fast corner, and to a sensor that looks just like a shake. No threshold separates the two reliably. Nitro is now a pad of its own under the left thumb, and the car game switches shaking off with `pad.useShake = false`. Never give one movement two meanings.

**More players needed a second network, not a bigger first one.** The phone link stays between one phone and one laptop. Races between laptops use their own room server (`net/race-hub.mjs`), where every laptop decides where its own car is. Mixing the two would have put the distance to the server into the steering.

## How I found the solutions

| Problem | How I got there | Solution |
|---|---|---|
| The browser's tilt angles jump when the phone is held upright | I stopped asking "what are the angles?" and asked "which end of the phone is lower?" | One number from gravity that works flat, upright and turned either way round |
| Knowing what "straight" is | The video: level meant left. Gravity already knows what level is, so nothing needs learning | Level is straight. A button changes it, only on purpose |
| Lost messages leave the gas stuck | A message that says "released" can be lost. A message that says "this is everything I am holding" repairs itself | Send the whole state every time |
| Old steering arriving late | Nobody wants steering from a moment ago | Number the messages, ignore older ones, skip sending when Wi-Fi is behind |
| Smoothing feels like lag, no smoothing feels shaky | A still hand needs smoothing and a moving hand does not | One Euro filter, which does exactly that |
| Shaking for nitro threw the car off the road | The hand was shaking, not steering | Hold the last steering while it shakes. Require two opposite jolts. Still not enough when fast tilting is normal: use a button there |
| A phone that locks comes back as a different player | The server only knew connections, not phones | Each phone keeps a secret that claims its seat |
| Tilt gives no error and no data on a normal address | Browsers block motion sensors without https, silently | https for phones, plain localhost for the laptop |
| A public server is far away | At home the detour was free, online it is not. Phone and laptop are usually in the same room | Direct link (`kit/direct.js`), with the server as the spare route |
| Many games on one server | One screen used to push out the other | A room per game with a five-letter code, and limits on guessing and flooding |
| It must feel instant | People watch their own hands first | The wheel on the phone turns before the laptop answers |

## What I suggest to you

1. **Ask for a video early.** A few seconds of a real hand holding the phone taught me more than all my simulations. Look at it frame by frame, and compare the phone's angle with what the screen shows.
2. **Show the numbers on screen.** The small panel with delay, steering and updates let me read the fault from a photo.
3. **Keep two ways to play.** If the keyboard works and the phone does not, you already know which half to look at.
4. **Keep the kit ignorant of the game.** The moment `kit/` contains the word "car", the next game has to undo it.
5. **Keep the rules of the game apart from its graphics.** Then a test can play whole games in a second.
6. **When you fix a bug, first write the test that shows it,** and check that it fails on the old code.
7. **Help the player a little.** Tilt is less exact than a stick. Gentle help makes beginners finish and good players faster.
8. **Make the phone screen huge and simple.** Players look at the laptop, not at their hands.
9. **Few, huge pads.** First I put special actions in zones above gas and brake. The owner then asked for the drift button to go, and it drove better without: three pads, and the game works out a drift from tilt, gas and a tap on the brake. Before adding a button, ask if the game can tell from what the hands already do.
10. **Say what you have not tested.** You cannot feel tilt or hear sound. Tell the owner what only they can judge.
10. **Do not trust this file over the code.** If they disagree, the code is right, and this file needs fixing.

## The starter game

1. Copy the `kit/` and `server/` folders, plus `test.html`.
2. Run `npm install ws qrcode selfsigned` and `npm install -D vite`.
3. Add the four files below. Together they are a complete game: tilt moves a ball, Gas makes it grow, a shake makes it flash.
4. Run `npm start`, open http://localhost:3210 on the laptop, and scan the code with the phone.

`package.json` needs these lines:

```json file=package.json
{
  "type": "module",
  "scripts": {
    "start": "vite build && node server/index.mjs",
    "dev": "node server/index.mjs --dev",
    "build": "vite build"
  }
}
```

```js file=vite.config.js
export default {
  build: { target: 'esnext', rollupOptions: { input: ['index.html', 'play.html', 'test.html'] } },
};
```

The game, on the laptop:

```html file=index.html
<!doctype html>
<meta charset="utf-8">
<title>Ball</title>
<div id="qr" style="width:180px"></div><p id="link"></p>
<div id="ball" style="position:fixed;left:50%;top:50%;width:80px;height:80px;border-radius:50%;background:tomato"></div>
<script type="module">
  import { BUTTON, PhoneHost } from '/kit/host.js';

  const phones = new PhoneHost({ players: 1 }); // up to 4
  const ball = document.getElementById('ball');
  let x = 0, flash = 0;

  phones.addEventListener('join', (e) => { console.log('player', e.detail.seat, 'joined'); phones.buzz(e.detail.seat, 60); });
  phones.addEventListener('leave', (e) => console.log('player', e.detail.seat, 'left'));
  phones.addEventListener('shake', () => { flash = 1; });

  function frame() {
    const pad = phones.input(0); // null when nobody is in seat 0
    if (pad) {
      x = Math.max(-400, Math.min(400, x + pad.x * 8)); // pad.x is -1 (left) to 1 (right)
      const big = pad.buttons & BUTTON.A ? 1.6 : 1;
      ball.style.transform = `translateX(${x}px) scale(${big})`;
    }
    flash *= 0.94;
    ball.style.filter = `brightness(${1 + flash * 2})`;
    requestAnimationFrame(frame);
  }
  frame();

  phones.addEventListener('room', async (e) => {
    const { links } = await (await fetch(`/api/join?room=${e.detail.room}`)).json(); // every address a phone could use, best first
    if (links[0]) { document.getElementById('qr').innerHTML = links[0].qr; document.getElementById('link').textContent = links[0].link; }
  });
</script>
```

The controller, on the phone:

```html file=play.html
<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>Controller</title>
<style>
  body { margin: 0; height: 100vh; display: flex; touch-action: none; user-select: none; font: 28px system-ui; }
  button { flex: 1; font: inherit; border: 0; }
</style>
<button id="start">Tap to join</button>
<button id="gas" hidden style="background:tomato">Gas</button>
<script type="module">
  import { PhonePad } from '/kit/phone.js';

  const pad = new PhonePad(), start = document.getElementById('start'), gas = document.getElementById('gas');
  start.onclick = () => { start.hidden = true; gas.hidden = false; pad.start(new URLSearchParams(location.search).get('room') ?? ''); }; // must run inside a tap
  gas.onpointerdown = (e) => { pad.press(1, true); gas.setPointerCapture(e.pointerId); };
  gas.onpointerup = gas.onpointercancel = () => pad.press(1, false);
</script>
```

## How it fits together

```
PHONE  play.html + kit/phone.js        LAPTOP SERVER            LAPTOP BROWSER  the game + kit/host.js
  tilt, shake, buttons                   server/ + kit/hub.mjs
        |                                      |                          |
        |--- https page, port 8443 ----------->|<--- http page, 3210 -----|
        |--- { steering, buttons, ... } 60/s ->|--- same message + seat ->|  game reads input(seat)
        |<-- buzz, news to show ---------------|<-------------------------|
```

| File | Job | Knows about the game? |
|---|---|---|
| `kit/motion.js` | Maths only: tilt angle, steering curve, smoothing, shake | No |
| `kit/phone.js` | Sensors, buttons, sending, reconnecting | No |
| `kit/hub.mjs` | Rooms and seats: whose game, and who is player 0 to 3 | No |
| `kit/direct.js` | The straight line between phone and game (WebRTC) | No |
| `kit/host.js` | What the game talks to | No |
| `server/network.mjs` | Finds the laptop's address, makes the certificate | No |
| `server/index.mjs` | Serves the pages, runs the hub | No |
| `play.html`, `src/play.js` | What the phone shows | Yes |

### What the game can use

| Call | Meaning |
|---|---|
| `new PhoneHost({ players })` | Open 1 to 4 seats |
| `phones.input(seat)` | `{ x, buttons, live }`, or `null` for an empty seat |
| `phones.stats(seat)` | `{ rtt, worst, rate, direct }`: delay in ms, updates a second, and whether the link is direct |
| `phones.buzz(seat, 60)` | Vibrate, with a number or a pattern like `[30, 40, 60]` |
| `phones.tell(seat, { ... })` | Send anything for the phone page to show |
| `phones.free(seat)` | Send a phone away, so the next person can join |
| events `join`, `leave`, `shake` | `e.detail.seat`. `join` has `back: true` for a returning phone, `leave` has `bye: true` when it left on purpose |
| events `room`, `busy`, `replaced` | The code to show (`e.detail.room`), server full, opened in another tab |

On the phone page: `pad.start(code, take)` (take: true pushes out the phone that has the seat; ask the player first, after the event `full`), `pad.leave()`, `pad.press(bit, down)`, `pad.steerByTouch(x)`, `pad.useTouch`, `pad.useShake` (set it to false before `start()` in games with fast tilting), `pad.centerHere()`, `pad.useLevel()`, and the events `seat`, `host`, `full`, `noroom`, `lost`, `out` (`e.detail.why`: left, freed or taken), `shake`, `tilt`, `tell`.

Read a held button with `buttons & BUTTON.A`. For "was just pressed", compare with last frame: `const pressed = now & ~before`.

### The messages

| Direction | Message |
|---|---|
| Phone to game | `{ t:'in', n, x, b, k }`: counter, steering, buttons as bits, number of shakes so far |
| Phone to server | `{ t:'phone', secret, room }` when joining |
| Game to server | `{ t:'host', players, room, key }`. Room and key only when asking for an old code back |
| Both ways | `{ t:'rtc', d }`: setting up the direct link |
| Server to phone | `{ t:'seat', seat, secret }`, `{ t:'full' }` or `{ t:'noroom' }` |
| Server to game | `{ t:'room', room, key }`, then `{ t:'join' }` and `{ t:'gone' }`, each with a seat |
| Game to phone | `{ t:'ping' }`, `{ t:'buzz' }`, `{ t:'tell' }` |

## Details worth knowing

- **Steering** goes through a 2° dead zone, a curve that is gentle in the middle, and full lock at 34°. See `bankDegrees()` and `shapeSteer()`.
- **Shakes are sent as a running count,** so a lost message cannot lose one.
- **Silence means let go.** After 250 ms without news, `input()` returns zero for everything and `live: false`. What happens next is up to the game. This one brakes the car.
- **`in`, `pong`, `buzz` and `tell` use the direct link when it is open.** It may lose messages, which is why each one says everything.
- **The game says `alive` every 30 seconds.** Free hosting falls asleep when nobody talks to it.
- **Codes are short because people type them,** so the server limits wrong guesses. A game's secret key, not its code, lets it have the code back.
- **Seats are held for two minutes** for a phone that dropped out. If all seats are taken, a new phone may use one whose phone is gone.

## Rules that must not be broken

1. Serve the phone page over https.
2. Call `pad.start()` inside a tap. Fullscreen, screen lock and vibration are refused otherwise.
3. Never store "straight" from the first sensor reading.
4. Send the complete state every time, never "pressed" and "released" events.
5. Let go of everything when the phone goes silent.
6. Make buttons huge and catch the finger with `setPointerCapture`. Players look at the laptop, not the phone.
7. Keep game rules out of `kit/`.
8. Never serve the project folder to the network. It contains the certificate's private key.
9. Offer touch steering for phones where tilt does not work.

## Numbers to start from

| Setting | Value | Where |
|---|---|---|
| Dead zone, full lock, curve | 2°, 34°, 1.35 | `shapeSteer()` |
| Smoothing: `minCutoff`, `beta` | 1.6, 0.06 | `OneEuro` |
| Shake: strength, window, pause | 14 m/s², 450 ms, 700 ms | `ShakeDetector` |
| Let go after silence | 250 ms | `SILENT_MS` in `host.js` |
| Seat held for a lost phone | 2 minutes | `RECLAIM_MS` in `hub.mjs` |
| Steering help | 0.4, and 0.55 in a drift | this game's `src/assist.js` |

Too twitchy: raise full lock. Too lazy: lower it. Shakes fire by accident: raise the strength, or turn them off with `pad.useShake = false`.

## Ideas for other games

| Game | Tilt | Buttons | Shake |
|---|---|---|---|
| Flying | Bank left and right | Climb, dive | Loop |
| Marble maze | Roll the board | Jump | Reset |
| Boat | Rudder | Throttle | Bail out water |
| Party quiz | Lean to choose | Confirm | Buzz in |

The kit sends one steering axis. Tilting forward and back as well, or pointing at the screen, means adding a second value next to `x` in `phone.js` and `host.js`, built the same way as `bankDegrees()`.

## When it does not work

| You see | Cause | Fix |
|---|---|---|
| Phone page never opens | Firewall, or Wi-Fi that keeps devices apart (common at colleges) | Allow Node in the firewall, or connect the laptop to the phone's hotspot |
| Page opens, tilt does nothing | Opened with http, or motion sensors are blocked in Chrome's site settings | Use the https address |
| Works, but "straight" is off | Player holds it at an unusual angle | Hold it naturally and press Set straight |
| "Someone else has this car" | All seats are taken | Close the other phone page or raise `players` |
| Game says it is open in another tab | Only one screen can be the game | Close the other one |

Open `/test` on the laptop, in place of the game, to see up to four phones as dots with their delay. If the dot moves well, the fault is in the game.

## Putting it online

Set `PUBLIC=1` on any host that runs Node and keeps connections open. The host does the https, so phones see no warning. [render.yaml](../render.yaml) is a working example for Render. Copy it along with `npm run build`.

Before you publish: open two games at once and check that each phone reaches only its own, stop the server during a game, and look at **Route** on a phone that uses mobile data.

## Checklist

- [ ] Start the phone page while holding the phone upright, then turn it: level goes straight
- [ ] Tipping right goes right, with the phone turned either way round
- [ ] Holding still does not drift, and full lock is easy to reach
- [ ] Lock the phone while holding Gas: the game lets go within half a second
- [ ] Unlock it: the same player gets the same seat
- [ ] If you use the shake: it fires once, and hard steering never fires it
- [ ] A person who has never seen it can play without help
- [ ] Delay on `/test` is usually under 20 ms

**Not tested yet:** four real phones together, iPhones (the permission request is written but untried), the direct link on real phones, and more than one Android model.
