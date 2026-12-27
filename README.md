# TILT//RACE

Race wind-up toy cars through giant rooms and gardens. Your Android phone is the steering wheel.

**Play it:** https://tilt-race.onrender.com. The first visit after a quiet spell can take about a minute, because free hosting falls asleep.

- **Play with friends:** up to 8 people, each on their own laptop with their own phone. One friend creates a room and shares its six digit code. The others type it on their laptop, connect a phone (scan the QR code, or type the same room code on the phone and tap your name) and press Ready. Everyone sees who has a phone and who is ready, and the host can only start when all are. Points add up from race to race.
- **Quick race:** meets whoever is online. Computer drivers fill the empty places.
- **Personal best:** race the ghost of your own fastest lap. It is kept in that browser.
- **Demo drive:** any of the 15 tracks and 8 cars, with 0 to 7 computer rivals.

The tracks are 3 to 5.5 km long at toy scale, with 15 to 27 corners each, and take about a minute to a minute and a half a lap.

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
5. Hold the phone sideways and tap **Take the wheel**. It stays connected while you move between the pages, and its big button presses the main button of each page.

College and guest Wi-Fi often stop devices from seeing each other. If the page never opens, connect the laptop to the phone's hotspot and restart.

## Put it on the internet

[render.yaml](render.yaml) holds the settings for [Render](https://render.com): sign in with GitHub, choose **New**, then **Blueprint**, pick this repository and apply. Every push to `main` is then published by itself. No certificate warning there, and each game screen gets its own code.

Anywhere else that runs Node and keeps connections open: build with `npm ci --include=dev && npm run build`, start with `node server/index.mjs`, and set `PUBLIC=1`.

The server only introduces a phone to its laptop. After that they talk straight to each other, so steering stays as fast as at home and a race survives a server restart. The panel shows **Route: direct** when it works. If a network blocks it, everything goes through the server, which is slower.

To try it locally: `npm run build`, then start with `PUBLIC=1`.

### Many players at once

Measured with `node test/crowd.mjs 300 3`: 800 people racing in 270 rooms of friends take about a third of one fast processor core and 143 MB. Count on 1,500 to 2,000 racers for a full core, and on far fewer for a free plan, which gives a tenth of one. Driving alone hardly touches the server.

One server is one process. For more people start more of them, each with its own address. Every room number and laptop code then starts with two signs that name its server, so friends always meet. The site is built once with the list, and each server knows its number:

| Setting | Where | Example |
|---|---|---|
| `VITE_SERVERS` | when building the site, and on the server that serves it | `https://g0.example,https://g1.example` |
| `SERVER_NO` | each game server, counting from 0 | `0` |
| `SITES` | each game server: which site may use it | `https://game.example` |
| `SHARED_KEY` | the same long secret on all of them | from `openssl rand -hex 32` |

Put a CDN such as Cloudflare in front of the site: everything in `/assets` may be kept for a year, and the films are most of the traffic.

`node test/attack.mjs <address>` attacks your own server the way a nasty player would, and says whether an innocent room lived through it.

## Controls

| | Phone | Keyboard |
|---|---|---|
| Steer | Tilt | A / D or arrows |
| Gas | Right thumb | W |
| Brake, then reverse | Left thumb | S |
| Drift | Gas down, tilt, tap **Brake**. Or tilt fully at speed | The same with W, A / D and S, or Space |
| Nitro | **Nitro**, above the brake | Shift |
| Use an item | **Item**, above the gas | E |
| Back on the road (in Personal best: restart the lap) | Back on road | R |
| Start | The big button | Enter |

M turns sound off, H hides the numbers, Esc goes back.

**Nitro** is never set off by shaking or tilting. Driving close behind another car pulls you along, and the glowing pads on some tracks give a push.

**Items** come from the question mark boxes, one at a time. The further behind you are, the stronger they get: a bubble (blocks one hit), jam (a sticky puddle behind you), a marble (spins the first car it meets), a spring (jumps over anything), fizz (a soda rocket that knocks others aside) and a paper plane (flies to the leader; nitro shakes it off).

**Obstacles:** wind-up toys and balls cross the road, hammers swing over it, puddles make you slide. Six bowling pins in one go is a strike and fills a nitro. After a spin nothing can touch you for two seconds. Personal best has no items and no obstacles.

**Off the road:** running a little wide is fine, but beside the road a car is slow and gets no further. If you fall off, get stuck, stay away for about 3 seconds or skip a piece, the car goes back on the road about 15 metres before the spot where it left, and the lap goes on.

**Lost connections:** a player whose internet drops keeps the seat for three minutes. The page reconnects by itself, and after closing it the Multiplayer page offers **Back to your room**, also in the middle of a race. A phone that stops answering is noticed within 3 seconds: the laptop rebuilds the line, shows the code again, and the computer drives in between.

**Changing drivers:** tap **Hand over** twice on the phone, or press P on the laptop, and the next person scans the code. A second phone can also scan it first and tap **Take over**. In a race against others the computer drives in between.

**Drifting** has no button of its own. As in the Forza Horizon games, the tail lets go when the car is upset in a turn: tap the brake with the gas down, or hold full lock at speed. Steer into the corner to tighten the slide and out to widen it. Straighten up or lift off the gas to end it. Flick the wheel hard the other way to swing straight into the next corner. A long slide gives a bigger push and more nitro: the sparks go from blue to gold to pink. Points are angle times speed, linked slides multiply them up to 5 times, and a hard crash loses the chain.

**Flying start:** press the gas just before the lights turn green.

## Slow computers

Low, Medium, High or Ultra. The game times a few pictures behind the loading screen and picks the level for this computer (`fitComputer` in `src/engine.js`, `src/quality.js`). It remembers the choice, and draws fewer pixels or goes a level down when the frame rate drops. High and Ultra have reflecting roads, Ultra adds light shafts, more scenery and sharper pictures. You can also choose on the How to play page. `?graphics=0` to `3` in the address forces a level.

The toys are drawn by one hand-written shader (`src/shader.js`) with one shared texture. Lamps are baked into the models once and unmoving things are merged. In developer mode, `/test/bench.html` measures the cost of a picture.

## Where things are

Every page is its own HTML file: `index.html`, `tracks.html`, `multiplayer.html`, `records.html`, `garage.html`, `how-to-play.html` and `race.html`, plus `play.html` for the phone. What they share is in `src/pages/`. Only the race loads the whole game, so the other pages open at once.

- `kit/`: the phone controller. It knows nothing about cars, so other games can use it.
- `/test` page: up to four phones as dots, with their delay. Shows whether a problem is the phone or the game.
- `src/car.js`: how the car drives, slides included. `src/drift-score.js`: the points. All the numbers to tune are in `TUNE`.
- `src/suspension.js`: the four springs.
- `src/track.js`: the shape of the road. `src/race.js`: laps and times.
- `src/world/loose.js`: pins, toy blocks and everything else that can be knocked over, with real physics (Rapier). `src/maps/extras.js`: the big things beside the older roads.
- **Hunting bugs:** `node test/pipeline.mjs` runs a tester and a judge. The tester runs all tests, tries to cheat on every map and lets computers race with all obstacles. The judge (Gemini) reads the code that changed since the last push and explains what the tester saw. Both write into `.gemini-team/report.md`. `--no-judge` leaves Gemini out.
- `node test/turns.mjs popup` checks every turn of a track with three kinds of players, `node test/turn-photos.mjs popup turns.jpg` takes a picture of each.
- `node test/cheat.mjs` drives every track honestly, then beside the road, and says where that pays. `/test/gallery.html?file=edo` shows all models of a file.
- `src/maps/`: the 15 tracks, as plain data. `src/world/` and `src/props/`: how they look. Props, shaders and sounds are made in code.
- `3d/`: the cars, items, wind-up toys and rolling things, modelled in Blender by scripts. `node 3d/make.mjs cars roadster --look` builds one and makes a picture of it in `3d/.work`. It needs Blender 5.1 and the packages of the [3D Engine](https://github.com/Shiv-007i/3D-Engine) (set `ENGINE3D` to its folder). The finished files are in `public/models`, so playing needs neither. `src/models.js` loads them.
- `src/nature/`: trees, grass, petals and houses of the 3D Engine, all in one wind. They are the engine's `runtime/` files written again in Three's shader language, because this game draws with WebGPU. `node 3d/nature.mjs` takes the finished models over from the engine. The shrine garden (`src/world/shrine.js`) is built from them, and the two garden tracks use the grass.
- `src/items/`: `course.js` puts boxes and obstacles on any track, `things.js` has the rules, `show.js` draws them. Moving obstacles are worked out from the race clock, so they are never sent over the network.
- `src/field.js`: everyone on the track. `src/driver.js`: the computer drivers. `src/ghost.js`: your best lap.
- `net/race-hub.mjs`: rooms, start and results. `src/net/`: the laptop's side. Each laptop drives its own car, so steering never waits for the network.
- `node test/track-sheet.mjs tracks.svg` draws all tracks from above, with their length and corners. `node test/drivers.mjs` sends three kinds of simulated players round them.
- `test/capture.html` and `test/save-pictures.mjs` take the photos of the cars, `test/photos.mjs` those of the tracks. `/test/lineup.html` shows all cars side by side. `node test/make-film.mjs` films the home page's background in sharp, one picture at a time. Commit a new film only when it is final: every version adds about 50 MB to the repository for good.
- `npm run dev` for working on it, `npm test` for the tests, which include a computer driver racing full laps.
- `node test/fake-phone.mjs https://<laptop address>:8443 <code>` drives the game without a phone. `node test/fake-racer.mjs http://localhost:3210 <room number> 3 85` adds three pretend friends on a slow line.

## Where the models come from

Cars, items and toys are made for this game. Trees, grass, shrine, gates, lanterns and house come from the [3D Engine](https://github.com/Shiv-007i/3D-Engine): own work, with textures from [Poly Haven](https://polyhaven.com) (CC0). The meadow and the maple were grown with [ProcThreeTree](https://github.com/SamG-Coder/ProcThreeTree) (MIT).

Settings: `PORT`, `PHONE_PORT`, `PUBLIC_IP`, `PUBLIC`.
