# TILT//RACE

Drive a wind-up toy car around a giant desk at sunset. Your Android phone is the steering wheel.

**Stage 1:** one car, one phone, one world. Four players and more worlds come later.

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
5. Hold the phone sideways and tap **Take the wheel**.

College and guest Wi-Fi often stop devices from seeing each other. If the page never opens, connect the laptop to the phone's hotspot and restart.

## Controls

| | Phone | Keyboard |
|---|---|---|
| Steer | Tilt | A / D or arrows |
| Gas | Right thumb | W |
| Brake, then reverse | Left thumb | S |
| Drift (refills nitro) | Gas and brake while turning | Space |
| Nitro | Shake | Shift |
| Reset | Reset car | R |

M turns sound off, H hides the numbers.

## Where things are

- `kit/`: the phone controller. It knows nothing about cars, so other games can use it.
- `/test` page: up to four phones as dots, with their delay. Shows whether a problem is the phone or the game.
- `src/car.js`: how the car drives. All the numbers to tune are in `TUNE`.
- `src/world/`: the desk. All models, shaders and sounds are made in code.
- `npm run dev` for working on it, `npm test` for the tests.
- `node test/fake-phone.mjs https://<laptop address>:8443` drives the game without a phone.

Settings: `PORT`, `PHONE_PORT`, `PUBLIC_IP`.
