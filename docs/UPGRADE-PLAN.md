# The party update: plan and reference book

What we built, why, and which games taught us so. All of it is done; the ideas at the end are not.

## 1. Playing with friends (the selling point)

**What was wrong.** The race server worked, the way in did not. There were two codes that had nothing to do with each other
(one for the room, one for the phone), the phone card sat in a corner, nobody could see who had a phone, the host could start
before anyone was ready, and an invite link opened on a phone threw the room number away.

**How it works now**

1. One friend opens the site and presses **Create room**. A big six digit code appears.
2. Everyone else, on their own laptop, types the code (or opens the invite link).
3. Everyone connects their own phone: scan the QR code on their own screen, **or** type the *same* room code on the phone and tap their name.
   One code for everything.
4. Every player card shows who has a phone, who is still connecting and who is ready.
5. The host's Start button stays closed, and says who it is waiting for, until every player has a wheel and is ready.
6. After the race everybody returns to the same room with the same phones. Points add up from race to race.

| Rule | Learned from |
|---|---|
| Room code plus link, player cards, host picks the track | Smash Karts, Mario Kart World |
| Phone pairing with a QR code or a short code on the screen | AirConsole |
| "Waiting for..." is always spelled out | Fall Guys |
| The host can remove someone; when the host goes the next player leads | Jackbox, Among Us |
| A reload keeps your seat; a rematch keeps the room | what players miss in Kahoot and Rocket League |

Quick race keeps its own flow, as asked.

## 2. Fun on the road

Item boxes in rows of four, one item at a time, one new button on the phone. The further behind, the stronger the item (Mario Kart 8).

| Item | Does | Way out | Mostly for |
|---|---|---|---|
| Bubble | blocks one hit, 7 s | wait | front |
| Jam | sticky puddle behind you | steer round it | front |
| Marble | rolls down the road, spins the first car it meets | change lane, bubble | middle |
| Spring | jump over anything, small push | - | middle |
| Fizz | soda rocket, knocks others aside | get out of the way | back |
| Paper plane | flies to whoever leads | bubble, spring or nitro when it dives | back |

Obstacles depend on the world: puddles (slip), rolling things and wind-up toys that cross the road, swinging mallets, and stacks to smash through.

**Fair play.** A spin lasts 1.1 s, then 2 s nobody can touch you. No items in the first seconds. Two obstacles are never closer than a few
seconds of driving. Moving ones slow down before they turn round, and always leave a free lane. Personal best has no items and no
obstacles, so old ghosts stay fair.

**Network.** Everything that moves is worked out from the shared race clock, so nothing has to be sent. A thrown item is one message. Each
computer decides only whether *its own* car was hit: what you see is what hits you.

## 3. Our own 3D models

Made in Blender by scripts in `3d/`, with rounded edges and baked soft shadows, saved as GLB files: the eight cars, the items, the obstacles.
In the game they use one shared material, so a car is one draw.

## 4. Graphics, by gain per millisecond

1. Reflections of the real world in paint and chrome: each world is photographed once, in all directions, when it loads.
2. Baked shade in every crease of the new models.
3. Car paint with a clear coat and fine flakes.
4. Colour grading for each world.
5. More detail in roads and floors.

Left out on purpose: screen space reflections and light shafts through fog (4 to 12 ms on a laptop chip), and ray marching of any kind.

## 5. What the 3D Engine gave us

Read again on 25 December 2026, after its update. Used: forests that thin out with distance, the meadow, one wind for everything, petals, the shrine,
gates, lanterns and house with their baked evening light, and the rule that a failed build may never pass as a good one. Not used: characters, cloth and
sword movement, which a racing game has no place for. The engine has no vehicles, water or sound yet; this game has its own (`3d/kit.py`, `3d/models/cars.py`).

## 6. Ideas for later

- A vote for the next track, a team mode, and watching the others while you wait for the next race.
- A battle arena, as in Smash Karts, with the same items.
- Props modelled in Blender too. Today only cars, items and obstacles are.
