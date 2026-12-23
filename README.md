# TILT//RACE

Race a wind-up toy car around a giant desk at sunset: over a book jump, across a keyboard and round a coffee mug. Your Android phone is the steering wheel.

**Stage 1:** one car, one phone, one world. Four players and more worlds come later.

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
5. Hold the phone sideways and tap **Take the wheel**. Pick your laps, then press **Start**.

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
| Drift | Gas and brake while turning | W, Space and turn |
| Nitro | Shake | Shift |
| Restart the lap | Restart lap | R |
| Start | Gas | Enter or W |

M turns sound off, H hides the numbers, Esc quits the race.

**Laps:** a lap only counts if you drive the whole track. Running a little wide is fine, but if you skip a piece, go back for it or the lap is void. Fall off the desk and you start that lap again from the line.

**Drifting:** turn, then tap the brake while holding the gas. Steer into the corner to tighten the slide and out to widen it. Straighten up to end it. The longer you hold it, the bigger the boost and the more nitro you get. Keep the brake held and flick the wheel the other way to swing straight into the next corner.

## Where things are

- `kit/`: the phone controller. It knows nothing about cars, so other games can use it.
- `/test` page: up to four phones as dots, with their delay. Shows whether a problem is the phone or the game.
- `src/car.js`: how the car drives. All the numbers to tune are in `TUNE`.
- `src/suspension.js`: the four springs.
- `src/track.js`: the shape of the road. `src/race.js`: laps and times.
- `src/world/`: the desk. `layout.js` says where solid things stand. All models, shaders and sounds are made in code.
- `npm run dev` for working on it, `npm test` for the tests, which include a computer driver racing full laps.
- `node test/fake-phone.mjs https://<laptop address>:8443 <code>` drives the game without a phone.

Settings: `PORT`, `PHONE_PORT`, `PUBLIC_IP`, `PUBLIC`.
