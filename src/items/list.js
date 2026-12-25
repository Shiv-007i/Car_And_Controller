// The things one can find in an item box. Plain facts, also read by the server.
export const ITEMS = {
  bubble: { name: 'Bubble', about: 'Blocks one hit' },
  jam: { name: 'Jam', about: 'Leaves a sticky puddle behind you' },
  marble: { name: 'Marble', about: 'Rolls ahead and spins the first car it meets' },
  spring: { name: 'Spring', about: 'Jumps over anything' },
  fizz: { name: 'Fizz', about: 'A soda rocket that knocks others aside' },
  plane: { name: 'Paper plane', about: 'Flies to whoever is first' },
};
export const KINDS = Object.keys(ITEMS);

// How often each one comes, from the front of the race to the back.
const FRONT = { bubble: 4, jam: 5, marble: 1, spring: 1, fizz: 0, plane: 0 }, BACK = { bubble: 1, jam: 0, marble: 3, spring: 2, fizz: 4, plane: 2 };
/** place: 0 for the leader, 1 for the last car. luck: 0 to 1. Whoever leads never gets a plane or fizz. */
export function roll(place, luck = Math.random()) {
  const share = KINDS.map((k) => FRONT[k] + (BACK[k] - FRONT[k]) * place);
  let left = luck * share.reduce((a, b) => a + b);
  return KINDS[share.findIndex((s) => (left -= s) < 0)] ?? 'bubble';
}
