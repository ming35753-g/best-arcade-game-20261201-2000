// A small seeded random generator (mulberry32). A staged screenshot with
// ?shot=play&seed=1 always renders the same frame, and a live game can be
// replayed from its seed. The simulation never calls Math.random.
export function makeRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random float in [min, max). */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** One item from the array, chosen uniformly. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}

/** A random direction, in radians. */
export function angle(random) {
  return random() * Math.PI * 2;
}
