// ORE RUSH — Neon Salvage: every tuning number lives here.
// The simulation (world.js) and the drawing (render.js) both read this
// one table, so balancing the game means editing this file only.

export const CFG = {
  // Logical playfield. The canvas is exactly this size; CSS scales it.
  view: { width: 1280, height: 800 },

  // The salvage ship.
  ship: {
    radius: 15,
    // Thrust acceleration (px/s^2) while a move key is held.
    accel: 620,
    // Exponential drag: velocity *= exp(-drag * dt) every step.
    drag: 0.9,
    maxSpeed: 430,
    // Seconds of blinking invulnerability after a hit.
    invulnSeconds: 2.5,
    // Seconds between shots while the trigger is held.
    fireCooldown: 0.16,
  },

  // Bullets fired by the ship.
  bullet: {
    speed: 720,
    radius: 4,
    life: 0.85,
    // Extra spread-shot barrels fan out by this angle (radians).
    spreadAngle: 0.24,
  },

  // Asteroids, by size class.
  rock: {
    large: { radius: 52, score: 100, ore: 3, speed: 55 },
    medium: { radius: 30, score: 50, ore: 2, speed: 85 },
    small: { radius: 17, score: 25, ore: 1, speed: 125 },
    // A destroyed rock of this class splits into this many of the next.
    splitCount: 2,
    // How far child rocks are flung from the parent's centre.
    splitKick: 90,
  },

  // Ore chunks dropped by broken rocks.
  ore: {
    baseValue: 25,
    goldValue: 100,
    radius: 7,
    goldRadius: 10,
    // Seconds an ore chunk drifts before it fades out.
    life: 14,
    // Pixels per second an ore chunk drifts after the explosion.
    drift: 42,
    // Collection radius around the ship.
    collectRadius: 30,
    // Magnet power-up pull radius.
    magnetRadius: 280,
    magnetPull: 520,
  },

  // Combo: pickups chained inside this window raise the multiplier.
  combo: {
    windowSeconds: 2.5,
    maxMult: 8,
  },

  // Waves. Wave n opens with base + perWave * n large rocks.
  wave: {
    baseRocks: 4,
    perWaveRocks: 2,
    // Fraction of rocks that are gold, from this wave on.
    goldChance: 0.1,
    goldFromWave: 2,
    // Hunter rocks (they steer at the ship) appear from this wave on.
    hunterFromWave: 3,
    maxHunters: 3,
    hunterTurn: 1.6,
    hunterSpeed: 150,
    // Bonus points when a wave is cleared.
    clearBonusPerWave: 100,
    // Pause between waves, in seconds.
    betweenSeconds: 2.2,
  },

  // Power-ups dropped by broken rocks.
  powerup: {
    dropChance: 0.12,
    kinds: ["spread", "shield", "magnet"],
    radius: 15,
    life: 12,
    durations: { spread: 14, shield: 20, magnet: 16 },
  },

  // Lives and scoring.
  lives: {
    start: 3,
    max: 5,
    extraLifeEvery: 25000,
  },

  // Juice.
  fx: {
    shakeOnHit: 14,
    shakeOnBreak: 4,
    shakeDecay: 26,
    hitFlashSeconds: 0.25,
    // Floating score text rises this fast (px/s).
    floatRise: 46,
    floatLife: 0.9,
  },
};

// Colours for the neon look. One palette, shared by world and render.
export const PALETTE = {
  bgTop: "#070b1e",
  bgBottom: "#12082b",
  grid: "rgba(88, 140, 255, 0.07)",
  ship: "#4df3ff",
  shipCore: "#e8feff",
  bullet: "#ffe14d",
  rock: "#ff7a59",
  rockEdge: "#ffb199",
  rockCore: "#3a1620",
  hunter: "#ff3d81",
  goldRock: "#ffc93d",
  ore: "#7dffb0",
  goldOre: "#ffd94d",
  spread: "#4dc9ff",
  shield: "#7d8cff",
  magnet: "#ff9df3",
  text: "#eaf6ff",
  dimText: "#9db8d6",
  danger: "#ff5470",
  gold: "#ffd94d",
};
