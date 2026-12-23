# TILT//RACE

Race wind-up toy cars through giant rooms and gardens. Your Android phone is the steering wheel.

**Play it:** https://tilt-race.onrender.com. The first visit after a quiet spell can take about a minute, because free hosting falls asleep.

- **Multiplayer:** up to 8 people in a race, each on their own laptop. **Quick race** meets whoever is online. **Play with friends** opens a private room with a number and a link to share. Computer drivers fill the empty places.
- **Personal best:** race the ghost of your own fastest lap. It is kept in that browser.
- **Demo drive:** any of the 10 tracks and 8 cars, with 0 to 7 computer rivals.

**AI agents, or anyone adding phone control to another game:** start with [docs/PHONE-CONTROLLER.md](docs/PHONE-CONTROLLER.md). It has instructions, what I learned building this, and a starter game.

## Run it

You need [Node](https://nodejs.org) 22 or newer.

```
npm install
npm start
```

1. Open http://localhost:3210 on the laptop.
2. If Windows asks about the firewall, choose **Allow**.
3. Put the phone on the same Wi-Fi and scan the code.
4. Chrome warns about the home-made certificate. Tap **Advanced**, then **Proceed**. Tilt only works over https.
5. Hold the phone sideways and tap **Take the wheel**. Pick a mode on the laptop, then start from either screen.

College and guest Wi-Fi often stop devices from seeing each other. If the page never opens, connect the laptop to the phone's hotspot and restart.

## Put it on the internet

[render.yaml](render.yaml) holds the settings for [Render](https://render.com): sign in with GitHub, choose **New**, then **Blueprint**, pick this repository and apply. Every push to `main` is then published by itself. No certificate warning there, and each game screen gets its own code.

Anywhere else that runs Node and keeps connections open: build with `npm ci --include=dev && npm run build`, start with `node server/index.mjs`, and set `PUBLIC=1`.

The server only introduces a phone to its laptop. After that they talk straight to each other, so steering stays as fast as at home and a race survives a server restart. The panel shows **Route: direct** when it works. If a network blocks it, everything goes through the server, which is slower.

To try it locally: `npm run build`, then start with `PUBLIC=1`.

## Controls

| | Phone | Keyboard |
|---|---|---|
| Steer | Tilt | A / D or arrows |
| Gas | Right thumb | W |
| Brake, then reverse | Left thumb | S |
| Drift | Turn and touch **Drift**, above the brake | W, Space and turn |
| Nitro | Slide the right thumb up to **Nitro** | Shift |
| Restart the lap | Restart lap | R |
| Start | The big button | Enter |

M turns sound off, H hides the numbers, Esc goes back.

**Nitro** is never set off by shaking or tilting. Driving close behind another car pulls you along, and the glowing pads on some tracks give a push.

**Laps:** a lap only counts if you drive the whole track. Running a little wide is fine, but if you skip a piece, go back for it or the lap is void. Fall off and you start that lap again from the line.

**Drifting:** turn, then touch Drift (or tap the brake while holding the gas). Steer into the corner to tighten the slide and out to widen it. Straighten up to end it. The longer you hold it, the bigger the boost and the more nitro you get. Keep it held and flick the wheel the other way to swing straight into the next corner.

## Slow computers

The game picks Low, Medium or High by itself, and lowers it when the frame rate drops. You can also choose it at the bottom right. `?graphics=0` in the address forces Low.

The toys are drawn by one hand-written shader (`src/shader.js`) with one shared texture. Lamps are baked into the models once and unmoving things are merged. In developer mode, `/test/bench.html` measures the cost of a picture.

## Where things are

- `kit/`: the phone controller. It knows nothing about cars, so other games can use it.
- `/test` page: up to four phones as dots, with their delay. Shows whether a problem is the phone or the game.
- `src/car.js`: how the car drives. All the numbers to tune are in `TUNE`.
- `src/suspension.js`: the four springs.
- `src/track.js`: the shape of the road. `src/race.js`: laps and times.
- `src/maps/`: the 10 tracks, as plain data. `src/world/` and `src/props/`: how they look. `src/cars/`: the 8 cars. All models, shaders and sounds are made in code.
- `src/field.js`: everyone on the track. `src/driver.js`: the computer drivers. `src/ghost.js`: your best lap.
- `net/race-hub.mjs`: rooms, start and results. `src/net/`: the laptop's side. Each laptop drives its own car, so steering never waits for the network.
- `npm run dev` for working on it, `npm test` for the tests, which include a computer driver racing full laps.
- `node test/fake-phone.mjs https://<laptop address>:8443 <code>` drives the game without a phone. `node test/fake-racer.mjs http://localhost:3210 <room number> 3 85` adds three pretend friends on a slow line.

Settings: `PORT`, `PHONE_PORT`, `PUBLIC_IP`, `PUBLIC`.
