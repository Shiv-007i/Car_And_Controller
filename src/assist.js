// Steering help: a light hand on the wheel that nudges the car along the road. The player always wins.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const HELP = 0.4, HELP_SLIDING = 0.55; // 0 = none, 1 = drives itself

export function help(steer, car, race, strength = car.sliding ? HELP_SLIDING : HELP) {
  const v = Math.hypot(car.vx, car.vz);
  if (race.phase !== 'racing' || !car.grounded || car.speed < 8 || race.off > race.track.half + 8) return steer;
  const { track, mark } = race, aim = track.get(mark + (7 + v * 0.3) / track.gap);
  const course = car.sliding ? Math.atan2(car.vx, car.vz) : car.heading;
  const turn = -wrap(Math.atan2(aim.x - car.x, aim.z - car.z) - course); // + = the road is to the right
  if (Math.abs(turn) > 1.4) return steer; // going somewhere else on purpose, or the wrong way
  // In a drift "straight on" already bends, so ask for less.
  const want = clamp(car.drift ? (turn * car.drift * 2.6 - 0.35) * car.drift : turn * 2.6, -1, 1);
  return clamp(steer + (want - steer) * strength, -1, 1);
}
