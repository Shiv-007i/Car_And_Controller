// How a car travels over the network: 26 bytes, 20 times a second.
export const SIZE = 26;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, m) => Math.max(-m, Math.min(m, Math.round(v)));

/** cars: [{ id, time, x, y, z, heading, vx, vz, yaw, slip, steer, lap, mark, grounded, sliding, boost, braking }] */
export function pack(cars) {
  const d = new DataView(new ArrayBuffer(cars.length * SIZE));
  cars.forEach((c, i) => {
    let o = i * SIZE;
    d.setUint8(o, c.id); d.setUint8(o + 1, (c.grounded ? 1 : 0) | (c.sliding ? 2 : 0) | (c.boost > 0 ? 4 : 0) | (c.braking ? 8 : 0));
    d.setUint32(o + 2, c.time >>> 0); o += 6;
    for (const [v, k] of [[c.x, 40], [c.y, 40], [c.z, 40], [wrap(c.heading), 10000], [c.vx, 200], [c.vz, 200]]) { d.setInt16(o, clamp(v * k, 32767)); o += 2; }
    d.setInt8(o, clamp(c.yaw * 20, 127)); d.setInt8(o + 1, clamp(c.slip * 100, 127)); d.setInt8(o + 2, clamp(c.steer * 100, 100)); d.setUint8(o + 3, Math.min(255, c.lap)); d.setInt16(o + 4, clamp(c.mark, 32767)); d.setInt16(o + 6, 0);
  });
  return d.buffer;
}
export function unpack(buffer) {
  const d = new DataView(buffer.buffer ?? buffer, buffer.byteOffset ?? 0, buffer.byteLength), out = [];
  for (let i = 0; i + SIZE <= d.byteLength; i += SIZE) {
    const f = d.getUint8(i + 1), n = (o, k) => d.getInt16(i + o) / k;
    out.push({ id: d.getUint8(i), grounded: !!(f & 1), sliding: !!(f & 2), boost: f & 4 ? 1 : 0, braking: !!(f & 8), time: d.getUint32(i + 2), x: n(6, 40), y: n(8, 40), z: n(10, 40), heading: n(12, 10000), vx: n(14, 200), vz: n(16, 200), yaw: d.getInt8(i + 18) / 20, slip: d.getInt8(i + 19) / 100, steer: d.getInt8(i + 20) / 100, lap: d.getUint8(i + 21), mark: d.getInt16(i + 22) });
  }
  return out;
}
