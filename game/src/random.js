// Deterministic randomness for ORE RUSH.
// Every random choice in the game flows through one of these helpers so a
// run can be replayed exactly from its seed (screenshots, tests, replays).

// mulberry32: a tiny, fast seeded PRNG with a good distribution for games.
// Returns a function that yields a float in [0, 1) on every call.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A small convenience wrapper around one PRNG stream.
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    // Raw float in [0, 1).
    next,
    // Float in [min, max).
    range(min, max) {
      return min + (max - min) * next();
    },
    // Integer in [min, max] inclusive.
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    // True with probability p (0..1).
    chance(p) {
      return next() < p;
    },
    // One element of an array, uniformly.
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    // Angle in [0, 2*PI).
    angle() {
      return next() * Math.PI * 2;
    },
  };
}

// Turn an arbitrary seed string (from a URL, e.g. ?seed=7) into a uint32.
// The same string always yields the same number.
export function seedFromString(text) {
  let h = 2166136261 >>> 0;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
