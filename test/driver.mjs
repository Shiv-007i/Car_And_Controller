// A simple computer driver: looks ahead along the road, brakes for bends, drifts the tight ones.
export function drive(car, track, mark, { drifts = true, pace = 1 } = {}) {
  const v = Math.max(8, Math.hypot(car.vx, car.vz)), aim = track.get(mark + Math.round((5 + v * 0.27) / track.gap));
  const travel = car.sliding && v > 10 ? Math.atan2(car.vx, car.vz) : car.heading;
  const turn = -Math.atan2(Math.sin(Math.atan2(aim.x - car.x, aim.z - car.z) - travel), Math.cos(Math.atan2(aim.x - car.x, aim.z - car.z) - travel));
  let bend = 0;
  for (let d = 0; d < v * 0.5; d += 3) bend = Math.max(bend, Math.abs(track.get(mark + d / track.gap).bend));
  const here = track.get(mark + 5 / track.gap).bend;
  const safe = Math.max(17, Math.min(46, 1.5 / Math.max(bend, 0.001))) * pace;
  const drift = drifts && Math.abs(here) > 0.02 && v > 18 && turn * here > 0;
  const steer = car.drift ? Math.max(-1, Math.min(1, (turn * car.drift - 0.3) * 3)) * car.drift : Math.max(-1, Math.min(1, turn * 3));
  return { steer, gas: v < safe || drift, brake: v > safe + 5 && !drift && !car.drift, drift };
}
