# Phone as a game controller: how it works and how to reuse it

For a person or an AI model adding phone control to another browser game. It covers what to copy, how the parts work, why they were built this way, and which mistakes cost the most time.

**In one sentence:** the game runs in the laptop's browser, a phone opens a web page on the same Wi-Fi, and the phone sends its complete control state about 60 times a second through a tiny server on the laptop.

Measured on a real Android phone over home Wi-Fi: 8 to 9 ms there and back, 22 ms at worst, about 60 updates a second. One phone was tested. Four at once has only been tested with pretend phones.

## Give this to an AI model

> Read `docs/PHONE-CONTROLLER.md`, then add phone control to this game. Copy `kit/` and `server/` without changing them. Put everything about my game in `play.html` and in the game's own code. Follow "Rules that must not be broken", and finish with the checklist.

## Start a new game with it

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
    "dev": "node server/index.mjs --dev"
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

  const [first] = await (await fetch('/api/join')).json(); // every address a phone could use, best first
  if (first) { document.getElementById('qr').innerHTML = first.qr; document.getElementById('link').textContent = first.link; }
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
  start.onclick = () => { start.hidden = true; gas.hidden = false; pad.start(); }; // must run inside a tap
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
| `kit/hub.mjs` | Seats: who is player 0 to 3, passes messages on | No |
| `kit/host.js` | What the game talks to | No |
| `server/network.mjs` | Finds the laptop's address, makes the certificate | No |
| `server/index.mjs` | Serves the pages, runs the hub | No |
| `play.html`, `src/play.js` | What the phone shows | Yes |

### What the game can use

| Call | Meaning |
|---|---|
| `new PhoneHost({ players })` | Open 1 to 4 seats |
| `phones.input(seat)` | `{ x, buttons, live }`, or `null` for an empty seat |
| `phones.stats(seat)` | `{ rtt, worst, rate }`: delay in ms and updates a second |
| `phones.buzz(seat, 60)` | Vibrate, with a number or a pattern like `[30, 40, 60]` |
| `phones.tell(seat, { ... })` | Send anything for the phone page to show |
| events `join`, `leave`, `shake`, `replaced` | `e.detail.seat`. `join` has `back: true` for a returning phone |

On the phone page: `pad.start()`, `pad.press(bit, down)`, `pad.steerByTouch(x)`, `pad.useTouch`, `pad.centerHere()`, `pad.useLevel()`, and the events `seat`, `host`, `full`, `lost`, `shake`, `tell`.

Read a held button with `buttons & BUTTON.A`. For "was just pressed", compare with last frame: `const pressed = now & ~before`.

### The messages

| Direction | Message |
|---|---|
| Phone to game | `{ t:'in', n, x, b, k }`: counter, steering, buttons as bits, number of shakes so far |
| Phone to server | `{ t:'phone', secret }` when joining |
| Server to phone | `{ t:'seat', seat, secret }`, or `{ t:'full' }` |
| Server to game | `{ t:'join' }`, `{ t:'gone' }`, each with a seat |
| Game to phone | `{ t:'ping' }`, `{ t:'buzz' }`, `{ t:'tell' }` |

## Why it is built this way

**Steering is the height difference between the two ends of the phone.** The browser gives `beta` and `gamma`, but they jump around when the phone is held upright. `bankDegrees()` turns them into one question: how far is the right end of the screen dipped below level? That works flat like a tray, upright like a wheel, and turned either way round.

**Level is straight.** Gravity tells us what level is, so nothing has to be learned. See the first mistake below.

**Then three small steps:** a 2° dead zone so steady hands go straight, a curve that is gentle in the middle, and full lock at 34°. Smoothing uses a One Euro filter: strong when the hand is still, almost none when it moves, so it never feels like lag.

**Every message holds everything.** Steering, all buttons and the shake count go out every time. If one is lost, the next one repairs it, so gas can never stay stuck. Shakes are a running count for the same reason: a lost message cannot lose a shake.

**Newest wins.** The game ignores messages with an older counter, and the phone skips a message if earlier ones are still waiting to leave. Old steering is worthless.

**Silence means let go.** After 250 ms without news, `input()` returns zero for everything and `live: false`. The game decides what else to do. This one brakes the car.

**A phone gets its own seat back.** On joining it receives a random secret and stores it. Showing the secret again returns the same seat, after a locked screen or a lost connection. Seats are held for two minutes.

**The phone reacts first.** The wheel on its screen turns immediately, without waiting for the laptop. That hides much of the delay.

**A shake is two hard jolts in opposite directions** within 450 ms. One knock does nothing. Steering is frozen while the hand is shaking, or every nitro would throw the car off the road.

**Two addresses.** Phones only allow motion sensors on https pages, and fail silently otherwise. The laptop opens `http://localhost`, which browsers already trust, so only the phone sees a certificate warning.

**Plain WebSocket.** It was going to be replaced by a direct WebRTC link if the delay was poor. At 8 to 9 ms there was no reason to.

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

## How it was built, in order

1. **Read before writing.** OpenWii's code gave two ideas: measure tilt against how the phone is held, and send held buttons with every tilt message.
2. **Maths first, without a phone.** `motion.js` has no browser code, so every way of holding a phone is an ordinary test.
3. **Server and seats,** tested with several pretend phones, including one that lies about its seat.
4. **Keyboard second.** It produces the same input as a phone. When something breaks, try the keyboard: if that works, the fault is on the phone side.
5. **The game,** with its physics separate from its graphics, so whole laps can be driven in a test within a second.
6. **A pretend phone:** `test/fake-phone.mjs` speaks the real protocol over the real network address.
7. **Pretend people:** `Person` in `test/driver.mjs` reacts late, moves its hands at a limited speed and trembles. A perfect computer driver had hidden that beginners could not finish a lap.
8. **Two screens at once:** one agent worked the phone page while another watched the game.
9. **A real phone in a real hand.** It found in 8 seconds what everything above had missed.

## Mistakes, and what they taught

| What went wrong | Why | What to do |
|---|---|---|
| Phone held level steered hard left | "Straight" was saved from the first reading, when the player had tapped Start but not yet turned the phone | Use gravity's level. Change it only when the player presses a button for it |
| Tests passed but the phone was wrong | Every pretend phone started out level | Replay what hands really do, including the messy first second |
| The private key could be downloaded in developer mode | The development server serves the whole project folder | Block private files and test many ways of asking for them |
| Car could not drive onto the keyboard | The test began with the car already on it | Test the way a player arrives |
| Normal players could not hold the road | It was tuned with a driver that had no reaction time | Tune with late, trembling hands, and help a little |
| Phone went silent during a test | The browser slows down hidden tabs | Not a fault. Keep the test tab awake |

## Numbers to start from

| Setting | Value | Where |
|---|---|---|
| Dead zone, full lock, curve | 2°, 34°, 1.35 | `shapeSteer()` |
| Smoothing: `minCutoff`, `beta` | 1.6, 0.06 | `OneEuro` |
| Shake: strength, window, pause | 14 m/s², 450 ms, 700 ms | `ShakeDetector` |
| Let go after silence | 250 ms | `SILENT_MS` in `host.js` |
| Seat held for a lost phone | 2 minutes | `RECLAIM_MS` in `hub.mjs` |
| Steering help | 0.4, and 0.55 in a drift | this game's `src/assist.js` |

Too twitchy: raise full lock. Too lazy: lower it. Shakes fire by accident: raise the strength.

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

## Checklist

- [ ] Start the phone page while holding the phone upright, then turn it: level goes straight
- [ ] Tipping right goes right, with the phone turned either way round
- [ ] Holding still does not drift, and full lock is easy to reach
- [ ] Lock the phone while holding Gas: the game lets go within half a second
- [ ] Unlock it: the same player gets the same seat
- [ ] A shake fires once, and hard steering never fires it
- [ ] A person who has never seen it can play without help
- [ ] Delay on `/test` is usually under 20 ms

**Not tested yet:** four real phones together, iPhones (they need an extra permission request), and more than one Android model.
