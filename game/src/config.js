// ORE RUSH — Neon Salvage: every tunable number in one place.
//
// The simulation and the renderer both read from here, so rebalancing the
// game means editing constants, never logic. Speeds are units per second,
// sizes are pixels inside the logical 960 x 600 arena.
export const FIELD = { width: 960, height: 600 };

// The salvage ship the player flies.
export const PLAYER = {
  radius: 14,
  accel: 1500, // thrust acceleration (units/s^2)
  maxSpeed: 340,
  drag: 2.6, // how fast velocity decays each second when not thrusting
  fireCooldown: 0.16, // seconds between shots
  bulletSpeed: 620,
  invulnerableSeconds: 2.5, // grace period after taking a hit
  startLives: 3,
};

// Asteroids, by size. A large rock breaks into two medium rocks, a medium
// into two small ones, a small one just shatters. `ore` is how many ore
// chunks spill out when the rock breaks; each chunk is worth ORE.value
// points times the current combo multiplier.
export const ROCK = {
  large: { radius: 36, speed: 55, ore: 3, score: 50, hp: 1 },
  medium: { radius: 23, speed: 85, ore: 2, score: 100, hp: 1 },
  small: { radius: 13, speed: 130, ore: 1, score: 150, hp: 1 },
};

// Gold rocks: rare, tougher, and they drop six chunks worth four times as
// much each. Hunters: they slowly steer toward the ship instead of
// drifting in a straight line.
export const GOLD = { radius: 26, speed: 70, ore: 6, score: 500, hp: 3, chance: 0.1 };
export const HUNTER = { radius: 24, speed: 95, ore: 2, score: 250, hp: 2, steer: 90 };

export const ORE = {
  value: 25, // base points per chunk, times the combo multiplier
  radius: 8,
  magnetRadius: 130, // ore this close drifts toward the ship on its own
  lifeSeconds: 9, // an uncollected chunk fades away after this long
  comboWindow: 2.5, // seconds between pickups before the combo resets
  maxCombo: 8,
};

// Power-ups: a broken rock sometimes drops one; fly over it to grab it.
export const POWERUP = {
  dropChance: 0.12,
  lifeSeconds: 10,
  spreadSeconds: 14, // three-way shot
  shieldSeconds: 20, // absorbs one hit, free
  magnetSeconds: 16, // ore anywhere on the field flies to the ship
};

// Waves: wave n opens with this many large rocks; hunters join from wave 3.
export const WAVE = {
  baseRocks: 4,
  rocksPerWave: 2,
  huntersFromWave: 3,
  speedBonusPerWave: 6, // extra drift speed for every rock, per wave
  clearBonusPerWave: 100, // points for clearing a wave, times the wave
  bannerSeconds: 2.2, // how long the "WAVE N" banner stays up
};

export const SCORE = {
  extraLifeAt: 25000, // a bonus life each time the score passes a multiple
  maxLives: 5, // lives never stack past this, however high the score gets
};

// Juice: screen shake, burst particles, floating score text.
export const JUICE = {
  shakeOnHit: 14,
  shakeOnBreak: 4,
  shakeDecay: 34,
  particlesOnBreak: 14,
  particlesOnHit: 26,
};

// The simulation advances in fixed steps, so a staged screenshot and a
// live game move through the same states.
export const STEP = 1 / 60;
