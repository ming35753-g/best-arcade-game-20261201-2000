// ORE RUSH — pure simulation. No DOM, no canvas, no audio here:
// stepWorld(world, dt, control) advances the game and returns the events
// that happened, so the main loop can play sounds and the renderer can
// draw. Given the same seed and the same control frames, a run replays
// exactly — the screenshots and the tests rely on that.

import { CFG } from "./config.js";
import { makeRng } from "./random.js";

const TAU = Math.PI * 2;
const W = CFG.view.width;
const H = CFG.view.height;

// ---------------------------------------------------------------------------
// Construction
// ---------------------------------------------------------------------------

export function createWorld(seed) {
  const world = {
    seed,
    rng: makeRng(seed),
    time: 0,
    score: 0,
    wave: 1,
    lives: CFG.lives.start,
    combo: 0,
    comboTimer: 0,
    rocksDestroyed: 0,
    oreCollected: 0,
    nextExtraLifeAt: CFG.lives.extraLifeEvery,
    over: false,
    // Seconds until the next wave spawns (0 = a wave is live).
    waveBreak: 0,
    player: freshPlayer(),
    bullets: [],
    rocks: [],
    ores: [],
    powerups: [],
    particles: [],
    floaters: [],
    power: { spread: 0, shield: 0, magnet: 0 },
    banner: null,
    shake: 0,
    hitFlash: 0,
    toastAt: 0,
    toasts: [],
  };
  queueToast(world, 0.6, "WASD / ARROWS — FLY YOUR SHIP");
  queueToast(world, 3.4, "MOUSE — AIM · CLICK / SPACE — FIRE");
  queueToast(world, 6.2, "BLAST ROCKS · GRAB ORE · CHAIN THE COMBO");
  startWave(world, 1);
  return world;
}

function freshPlayer() {
  return {
    x: W / 2,
    y: H / 2,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: CFG.ship.radius,
    invuln: 0,
    alive: true,
    thrusting: false,
    fireTimer: 0,
  };
}

// Reset an existing world to a brand-new run with the same seed.
export function resetWorld(world) {
  const seed = world.seed;
  const fresh = createWorld(seed);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function wrap(v, max) {
  if (v < 0) return v + max;
  if (v >= max) return v - max;
  return v;
}

function queueToast(world, at, text) {
  world.toasts.push({ at, text, shown: false, life: 0 });
}

export function showBanner(world, text, sub) {
  world.banner = { text, sub: sub || "", t: 2.2 };
}

function addScore(world, points, x, y, label) {
  world.score += points;
  if (label) {
    world.floaters.push({
      x,
      y,
      text: label,
      life: CFG.fx.floatLife,
      maxLife: CFG.fx.floatLife,
      color: "#ffe14d",
    });
  }
  if (world.score >= world.nextExtraLifeAt) {
    world.nextExtraLifeAt += CFG.lives.extraLifeEvery;
    if (world.lives < CFG.lives.max) {
      world.lives += 1;
      world.floaters.push({
        x: world.player.x,
        y: world.player.y - 30,
        text: "EXTRA LIFE!",
        life: 1.4,
        maxLife: 1.4,
        color: "#7dffb0",
      });
      return "extraLife";
    }
  }
  return null;
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = world.rng.angle();
    const s = speed * (0.3 + world.rng.next() * 0.7);
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.5 + world.rng.next() * 0.5,
      maxLife: 1,
      size: 2 + world.rng.next() * 3,
      color,
    });
  }
}

// ---------------------------------------------------------------------------
// Waves and rocks
// ---------------------------------------------------------------------------

function rockShape(rng, points) {
  // A jagged polygon: one radius multiplier per vertex, fixed at spawn so
  // the rock keeps its silhouette while it spins.
  const shape = [];
  for (let i = 0; i < points; i++) shape.push(0.72 + rng.next() * 0.5);
  return shape;
}

function spawnRock(world, size, x, y, vx, vy, gold, hunter) {
  const spec = CFG.rock[size];
  world.rocks.push({
    size,
    x,
    y,
    vx,
    vy,
    radius: spec.radius,
    gold: !!gold,
    hunter: !!hunter,
    angle: world.rng.angle(),
    spin: (world.rng.next() - 0.5) * 1.6,
    shape: rockShape(world.rng, size === "large" ? 11 : size === "medium" ? 9 : 7),
  });
}

export function startWave(world, n) {
  world.wave = n;
  const count = CFG.wave.baseRocks + CFG.wave.perWaveRocks * n;
  let huntersLeft = n >= CFG.wave.hunterFromWave ? CFG.wave.maxHunters : 0;
  for (let i = 0; i < count; i++) {
    // Spawn on a ring away from the player so rocks never appear on top
    // of the ship.
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 20; tries++) {
      const edge = world.rng.int(0, 3);
      if (edge === 0) { x = world.rng.range(40, W - 40); y = 40; }
      else if (edge === 1) { x = world.rng.range(40, W - 40); y = H - 40; }
      else if (edge === 2) { x = 40; y = world.rng.range(40, H - 40); }
      else { x = W - 40; y = world.rng.range(40, H - 40); }
      const d = Math.hypot(x - world.player.x, y - world.player.y);
      if (d > 300) break;
    }
    const a = world.rng.angle();
    const speed = CFG.rock.large.speed * (0.7 + world.rng.next() * 0.6);
    const gold = n >= CFG.wave.goldFromWave && world.rng.chance(CFG.wave.goldChance);
    const hunter = huntersLeft > 0 && world.rng.chance(0.5);
    if (hunter) huntersLeft -= 1;
    spawnRock(world, "large", x, y, Math.cos(a) * speed, Math.sin(a) * speed, gold, hunter);
  }
  // If the hunter lottery left slots unfilled, promote random large rocks.
  for (const rock of world.rocks) {
    if (huntersLeft <= 0) break;
    if (rock.size === "large" && !rock.hunter) {
      rock.hunter = true;
      huntersLeft -= 1;
    }
  }
  showBanner(world, "WAVE " + n, n === 1 ? "BLAST THE ROCKS — GRAB THE ORE" : "");
}

// ---------------------------------------------------------------------------
// Rock destruction: splitting, ore, power-ups
// ---------------------------------------------------------------------------

function dropOre(world, rock) {
  const count = rock.gold ? 6 : CFG.rock[rock.size].ore;
  for (let i = 0; i < count; i++) {
    const a = world.rng.angle();
    const s = CFG.ore.drift * (0.4 + world.rng.next() * 0.9);
    world.ores.push({
      x: rock.x,
      y: rock.y,
      vx: Math.cos(a) * s + rock.vx * 0.3,
      vy: Math.sin(a) * s + rock.vy * 0.3,
      gold: rock.gold,
      value: rock.gold ? CFG.ore.goldValue : CFG.ore.baseValue,
      radius: rock.gold ? CFG.ore.goldRadius : CFG.ore.radius,
      life: CFG.ore.life,
      bob: world.rng.next() * TAU,
    });
  }
}

function maybeDropPowerup(world, rock) {
  if (!world.rng.chance(CFG.powerup.dropChance)) return;
  const kind = world.rng.pick(CFG.powerup.kinds);
  const a = world.rng.angle();
  world.powerups.push({
    kind,
    x: rock.x,
    y: rock.y,
    vx: Math.cos(a) * 30,
    vy: Math.sin(a) * 30,
    radius: CFG.powerup.radius,
    life: CFG.powerup.life,
  });
}

function breakRock(world, rock, events) {
  const spec = CFG.rock[rock.size];
  world.rocksDestroyed += 1;
  const extra = addScore(world, spec.score, rock.x, rock.y, "+" + spec.score);
  if (extra === "extraLife") events.push({ type: "extraLife" });
  burst(world, rock.x, rock.y, rock.gold ? "#ffd94d" : "#ff7a59", rock.size === "large" ? 22 : rock.size === "medium" ? 14 : 8, 240);
  events.push({ type: "break", size: rock.size, x: rock.x, y: rock.y, gold: rock.gold });
  dropOre(world, rock);
  maybeDropPowerup(world, rock);
  world.shake = Math.max(world.shake, CFG.fx.shakeOnBreak);

  // Splitting: a large rock becomes two mediums, a medium two smalls.
  if (rock.size === "large" || rock.size === "medium") {
    const childSize = rock.size === "large" ? "medium" : "small";
    const childSpec = CFG.rock[childSize];
    for (let i = 0; i < CFG.rock.splitCount; i++) {
      const a = world.rng.angle();
      const kick = CFG.rock.splitKick * (0.6 + world.rng.next() * 0.8);
      spawnRock(
        world,
        childSize,
        rock.x + Math.cos(a) * 10,
        rock.y + Math.sin(a) * 10,
        rock.vx * 0.4 + Math.cos(a) * kick,
        rock.vy * 0.4 + Math.sin(a) * kick,
        rock.gold && world.rng.chance(0.5),
        false,
      );
      void childSpec;
    }
  }
}

function hitPlayer(world, events) {
  const p = world.player;
  // A shield absorbs one hit outright.
  if (world.power.shield > 0) {
    world.power.shield = 0;
    p.invuln = 1.2;
    world.shake = Math.max(world.shake, CFG.fx.shakeOnHit);
    burst(world, p.x, p.y, "#7d8cff", 18, 260);
    events.push({ type: "shieldBlock", x: p.x, y: p.y });
    return;
  }
  world.lives -= 1;
  world.combo = 0;
  world.comboTimer = 0;
  world.shake = Math.max(world.shake, CFG.fx.shakeOnHit);
  world.hitFlash = CFG.fx.hitFlashSeconds;
  burst(world, p.x, p.y, "#4df3ff", 30, 320);
  events.push({ type: "hit", lives: world.lives });
  if (world.lives <= 0) {
    p.alive = false;
    world.over = true;
    events.push({
      type: "gameOver",
      score: world.score,
      wave: world.wave,
      rocks: world.rocksDestroyed,
      ore: world.oreCollected,
    });
    return;
  }
  // Survived: respawn in the middle with a fresh shield of invulnerability.
  p.x = W / 2;
  p.y = H / 2;
  p.vx = 0;
  p.vy = 0;
  p.invuln = CFG.ship.invulnSeconds;
}

function collectOre(world, ore, events) {
  world.oreCollected += 1;
  // Chain pickups inside the window: each one raises the multiplier.
  if (world.comboTimer > 0) world.combo += 1;
  else world.combo = 1;
  world.combo = Math.min(world.combo, CFG.combo.maxMult);
  world.comboTimer = CFG.combo.windowSeconds;
  const mult = Math.max(1, world.combo);
  const points = ore.value * mult;
  const extra = addScore(world, points, ore.x, ore.y, "+" + points + (mult > 1 ? " x" + mult : ""));
  if (extra === "extraLife") events.push({ type: "extraLife" });
  burst(world, ore.x, ore.y, ore.gold ? "#ffd94d" : "#7dffb0", 6, 140);
  events.push({ type: "pickup", mult, gold: ore.gold, x: ore.x, y: ore.y });
}

function collectPowerup(world, item, events) {
  world.power[item.kind] = CFG.powerup.durations[item.kind];
  world.floaters.push({
    x: item.x,
    y: item.y - 18,
    text:
      item.kind === "spread" ? "SPREAD SHOT!" : item.kind === "shield" ? "SHIELD UP!" : "ORE MAGNET!",
    life: 1.2,
    maxLife: 1.2,
    color: "#eaf6ff",
  });
  events.push({ type: "powerup", kind: item.kind });
}

// ---------------------------------------------------------------------------
// The step: one fixed slice of simulation.
// `control` is { thrustX, thrustY, aimX, aimY, firing }.
// Returns the events that happened this step, in order.
// ---------------------------------------------------------------------------

export function stepWorld(world, dt, control) {
  const events = [];
  if (world.over) {
    // The field keeps drifting behind the game-over panel.
    driftField(world, dt);
    decayFx(world, dt);
    return events;
  }
  world.time += dt;
  const p = world.player;

  // Tutorial toasts, on schedule.
  for (const toast of world.toasts) {
    if (!toast.shown && world.time >= toast.at) {
      toast.shown = true;
      toast.life = 3;
    }
    if (toast.shown && toast.life > 0) toast.life -= dt;
  }
  if (world.banner) {
    world.banner.t -= dt;
    if (world.banner.t <= 0) world.banner = null;
  }

  // --- player --------------------------------------------------------------
  if (p.alive) {
    p.angle = Math.atan2(control.aimY - p.y, control.aimX - p.x);
    const mag = Math.hypot(control.thrustX, control.thrustY);
    p.thrusting = mag > 0.05;
    if (p.thrusting) {
      p.vx += (control.thrustX / Math.max(1, mag)) * CFG.ship.accel * dt;
      p.vy += (control.thrustY / Math.max(1, mag)) * CFG.ship.accel * dt;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > CFG.ship.maxSpeed) {
        p.vx = (p.vx / speed) * CFG.ship.maxSpeed;
        p.vy = (p.vy / speed) * CFG.ship.maxSpeed;
      }
    }
    const drag = Math.exp(-CFG.ship.drag * dt);
    p.vx *= drag;
    p.vy *= drag;
    p.x = wrap(p.x + p.vx * dt, W);
    p.y = wrap(p.y + p.vy * dt, H);
    if (p.invuln > 0) p.invuln -= dt;

    // Firing.
    p.fireTimer -= dt;
    if (control.firing && p.fireTimer <= 0) {
      p.fireTimer = CFG.ship.fireCooldown;
      const spread = world.power.spread > 0;
      const angles = spread
        ? [p.angle - CFG.bullet.spreadAngle, p.angle, p.angle + CFG.bullet.spreadAngle]
        : [p.angle];
      for (const a of angles) {
        world.bullets.push({
          x: p.x + Math.cos(a) * (p.radius + 6),
          y: p.y + Math.sin(a) * (p.radius + 6),
          vx: Math.cos(a) * CFG.bullet.speed + p.vx * 0.4,
          vy: Math.sin(a) * CFG.bullet.speed + p.vy * 0.4,
          life: CFG.bullet.life,
          radius: CFG.bullet.radius,
        });
      }
      events.push({ type: "shoot" });
    }
  }

  // --- bullets --------------------------------------------------------------
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) {
      world.bullets.splice(i, 1);
      continue;
    }
    for (let j = world.rocks.length - 1; j >= 0; j--) {
      const rock = world.rocks[j];
      const dx = b.x - rock.x;
      const dy = b.y - rock.y;
      const rr = rock.radius + b.radius;
      if (dx * dx + dy * dy < rr * rr) {
        world.bullets.splice(i, 1);
        world.rocks.splice(j, 1);
        breakRock(world, rock, events);
        break;
      }
    }
  }

  // --- rocks -----------------------------------------------------------------
  for (const rock of world.rocks) {
    rock.angle += rock.spin * dt;
    if (rock.hunter && p.alive) {
      // Hunters steer toward the ship, up to their top speed.
      const dx = p.x - rock.x;
      const dy = p.y - rock.y;
      const d = Math.hypot(dx, dy) || 1;
      const want = CFG.wave.hunterSpeed;
      rock.vx += ((dx / d) * want - rock.vx) * CFG.wave.hunterTurn * dt;
      rock.vy += ((dy / d) * want - rock.vy) * CFG.wave.hunterTurn * dt;
    }
    rock.x = wrap(rock.x + rock.vx * dt, W);
    rock.y = wrap(rock.y + rock.vy * dt, H);
  }

  // --- ore -------------------------------------------------------------------
  for (let i = world.ores.length - 1; i >= 0; i--) {
    const ore = world.ores[i];
    ore.life -= dt;
    ore.bob += dt * 3;
    if (world.power.magnet > 0 && p.alive) {
      const dx = p.x - ore.x;
      const dy = p.y - ore.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < CFG.ore.magnetRadius) {
        ore.vx += (dx / d) * CFG.ore.magnetPull * dt;
        ore.vy += (dy / d) * CFG.ore.magnetPull * dt;
      }
    }
    ore.vx *= Math.exp(-1.2 * dt);
    ore.vy *= Math.exp(-1.2 * dt);
    ore.x = wrap(ore.x + ore.vx * dt, W);
    ore.y = wrap(ore.y + ore.vy * dt, H);
    if (ore.life <= 0) {
      world.ores.splice(i, 1);
      continue;
    }
    if (p.alive) {
      const dx = p.x - ore.x;
      const dy = p.y - ore.y;
      const rr = CFG.ore.collectRadius;
      if (dx * dx + dy * dy < rr * rr) {
        world.ores.splice(i, 1);
        collectOre(world, ore, events);
      }
    }
  }

  // --- power-ups ---------------------------------------------------------------
  for (let i = world.powerups.length - 1; i >= 0; i--) {
    const item = world.powerups[i];
    item.life -= dt;
    item.x = wrap(item.x + item.vx * dt, W);
    item.y = wrap(item.y + item.vy * dt, H);
    if (item.life <= 0) {
      world.powerups.splice(i, 1);
      continue;
    }
    if (p.alive) {
      const dx = p.x - item.x;
      const dy = p.y - item.y;
      const rr = p.radius + item.radius;
      if (dx * dx + dy * dy < rr * rr) {
        world.powerups.splice(i, 1);
        collectPowerup(world, item, events);
      }
    }
  }

  // --- ship vs rocks -----------------------------------------------------------
  if (p.alive && p.invuln <= 0) {
    for (const rock of world.rocks) {
      const dx = p.x - rock.x;
      const dy = p.y - rock.y;
      const rr = p.radius + rock.radius * 0.85;
      if (dx * dx + dy * dy < rr * rr) {
        hitPlayer(world, events);
        break;
      }
    }
  }

  // --- timers ------------------------------------------------------------------
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
  }
  for (const key of Object.keys(world.power)) {
    if (world.power[key] > 0) world.power[key] -= dt;
  }

  // --- wave clear ----------------------------------------------------------------
  if (!world.over && world.rocks.length === 0) {
    if (world.waveBreak <= 0) {
      const bonus = CFG.wave.clearBonusPerWave * world.wave;
      const extra = addScore(world, bonus, W / 2, H / 2 - 60, "WAVE BONUS +" + bonus);
      if (extra === "extraLife") events.push({ type: "extraLife" });
      events.push({ type: "waveClear", wave: world.wave, bonus });
      world.waveBreak = CFG.wave.betweenSeconds;
      showBanner(world, "WAVE " + world.wave + " CLEAR", "+" + bonus + " BONUS");
    } else {
      world.waveBreak -= dt;
      if (world.waveBreak <= 0) {
        const next = world.wave + 1;
        startWave(world, next);
        events.push({ type: "wave", wave: next });
      }
    }
  }

  driftField(world, dt);
  decayFx(world, dt);
  return events;
}

function driftField(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= Math.exp(-2 * dt);
    pt.vy *= Math.exp(-2 * dt);
  }
  for (let i = world.floaters.length - 1; i >= 0; i--) {
    const f = world.floaters[i];
    f.life -= dt;
    f.y -= CFG.fx.floatRise * dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
}

function decayFx(world, dt) {
  if (world.shake > 0) world.shake = Math.max(0, world.shake - CFG.fx.shakeDecay * dt);
  if (world.hitFlash > 0) world.hitFlash -= dt;
}

// A compact snapshot for the HUD, the test hook and the screenshots.
export function snapshot(world) {
  return {
    score: world.score,
    wave: world.wave,
    lives: world.lives,
    combo: world.combo,
    comboMult: Math.max(1, world.combo),
    comboTimer: Math.max(0, world.comboTimer),
    rocks: world.rocksDestroyed,
    ore: world.oreCollected,
    over: world.over,
    rocksLeft: world.rocks.length,
    power: {
      spread: Math.max(0, world.power.spread),
      shield: Math.max(0, world.power.shield),
      magnet: Math.max(0, world.power.magnet),
    },
  };
}
