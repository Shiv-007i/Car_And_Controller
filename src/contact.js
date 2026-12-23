// What cars do to each other: bumping, and the pull of the air behind a car in front.
const REACH = 1.15, HALF = 1.35; // each car is two circles, nose and tail

/**
 * Push `car` out of the others and pass on the blow. Every computer does this for its own cars only,
 * so each side moves half the way and takes half the speed.
 * others: anything with x, y, z, heading, vx, vz.
 */
export function bump(car, others) {
  let hardest = 0;
  const s = Math.sin(car.heading), c = Math.cos(car.heading);
  for (const o of others) {
    if (o === car || Math.abs(o.x - car.x) > 7 || Math.abs(o.z - car.z) > 7 || Math.abs(o.y - car.y) > 2) continue;
    const os = Math.sin(o.heading), oc = Math.cos(o.heading);
    let deep = 0, nx = 0, nz = 0, at = 0;
    for (const a of [HALF, -HALF]) for (const b of [HALF, -HALF]) {
      const dx = car.x + s * a - o.x - os * b, dz = car.z + c * a - o.z - oc * b, d = Math.hypot(dx, dz) || 1e-6;
      if (REACH * 2 - d > deep) { deep = REACH * 2 - d; nx = dx / d; nz = dz / d; at = Math.sign(a); }
    }
    if (!deep) continue;
    car.x += nx * deep * 0.5; car.z += nz * deep * 0.5;
    const into = (car.vx - o.vx) * nx + (car.vz - o.vz) * nz;
    if (into >= 0) continue;
    car.vx -= nx * into * 0.62; car.vz -= nz * into * 0.62;
    car.heading += (nx * c - nz * s) * at * Math.min(0.05, -into * 0.0025);
    hardest = Math.max(hardest, -into);
  }
  if (hardest > 4) car.emit('bump', Math.min(1, hardest / 30));
}

/** 1 in clear air, up to 1.07 close behind another car. */
export function slipstream(car, others) {
  const s = Math.sin(car.heading), c = Math.cos(car.heading);
  let best = 0;
  for (const o of others) {
    if (o === car) continue;
    const dx = o.x - car.x, dz = o.z - car.z, ahead = dx * s + dz * c, side = Math.abs(dx * c - dz * s);
    if (ahead < 3 || ahead > 26 || side > 3.2 || Math.hypot(o.vx, o.vz) < 20) continue;
    best = Math.max(best, (1 - ahead / 26) * (1 - side / 3.2));
  }
  return 1 + Math.min(0.07, best * 0.16);
}
